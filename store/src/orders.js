'use strict';
// Orders, payments and the hand-off to CRM (customer history), ERP (invoice) and SCM (stock + delivery).
const crypto = require('node:crypto');
const D = require('./db');

const VAT_RATE = 0.14; // Egypt VAT
const FLOW = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'INSTALLED'];
const NEXT = { PENDING_PAYMENT: ['PAID', 'CANCELLED'], PAID: ['PROCESSING', 'CANCELLED'], PROCESSING: ['SHIPPED', 'CANCELLED'], SHIPPED: ['INSTALLED'], INSTALLED: [], CANCELLED: [] };
const LABEL = { PENDING_PAYMENT: 'Waiting for payment', PAID: 'Paid', PROCESSING: 'Being prepared', SHIPPED: 'Shipped', INSTALLED: 'Delivered & installed', CANCELLED: 'Cancelled' };
const round2 = n => Math.round(n * 100) / 100;

// Multi-station discount: 25 % off every maintenance contract when the order has 3 or more stations
// (the Pilot Bundle counts as 2) or 3 or more maintenance contracts (an airport renewing its fleet).
const MULTI = { rate: 0.25, min: 3 };
const STATIONS = { 'station-a': 1, 'station-b': 1, 'pilot-bundle': 2 };
const isMaintenance = slug => /^maintenance-/.test(slug);

function cartFor(visitorId) {
  const items = D.all(`SELECT c.product_id, c.qty, p.name, p.slug, p.price, p.stock, p.image, p.unit, p.active, p.lead_time_days, (cg.slug IN ('machines','parts')) tracks_stock
                       FROM cart_item c JOIN product p ON p.id = c.product_id JOIN category cg ON cg.id = p.category_id WHERE c.visitor_id = ? ORDER BY c.added_at`, visitorId)
    .map(i => ({ ...i, tracks_stock: !!i.tracks_stock, stock: i.tracks_stock ? i.stock : null }));
  const stations = items.reduce((s, i) => s + (STATIONS[i.slug] || 0) * i.qty, 0);
  const contracts = items.reduce((s, i) => s + (isMaintenance(i.slug) ? i.qty : 0), 0);
  const multi = stations >= MULTI.min || contracts >= MULTI.min;
  const lines = items.map(i => {
    const off = multi && isMaintenance(i.slug) ? MULTI.rate : 0;
    const unit = round2(i.price * (1 - off));
    return { ...i, list_price: i.price, unit_price: unit, discount: round2((i.price - unit) * i.qty), line_total: round2(unit * i.qty),
      ok: !!i.active && (!i.tracks_stock || i.qty <= i.stock) };
  });
  const gross = round2(lines.reduce((s, i) => s + i.list_price * i.qty, 0));
  const discount = round2(lines.reduce((s, i) => s + i.discount, 0));
  const subtotal = round2(gross - discount);
  const vat = round2(subtotal * VAT_RATE);
  return { items: lines, count: items.reduce((s, i) => s + i.qty, 0), gross, discount,
    discount_note: discount ? `Multi-station discount: ${MULTI.rate * 100} % off maintenance contracts` : '',
    subtotal, vat, total: round2(subtotal + vat), vat_rate: VAT_RATE };
}

function newOrderNo() {
  const d = new Date(); const ymd = d.toISOString().slice(2, 10).replace(/-/g, '');
  return `TG-${ymd}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

// Place an order from the customer's cart. Stock is reserved at once (SCM) so two buyers cannot take the last unit.
function placeOrder({ customerId, visitorId, delivery_airport, delivery_address, po_number, notes, payment_method, campaign }) {
  return D.tx(() => {
    const cart = cartFor(visitorId);
    if (!cart.items.length) throw userErr('Your cart is empty.');
    for (const i of cart.items) {
      if (!i.active) throw userErr(`“${i.name}” is no longer available. Remove it from the cart.`);
      if (i.tracks_stock && i.qty > i.stock) throw userErr(`Only ${i.stock} × “${i.name}” in stock. Change the quantity.`);
    }
    const no = newOrderNo();
    const oid = Number(D.run(`INSERT INTO orders(order_no, customer_id, delivery_airport, delivery_address, po_number, notes, subtotal, vat, total, payment_method, campaign)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`, no, customerId, delivery_airport, delivery_address, po_number || '', notes || '', cart.subtotal, cart.vat, cart.total, payment_method, campaign || '').lastInsertRowid);
    for (const i of cart.items) {
      D.run('INSERT INTO order_item(order_id, product_id, product_name, unit_price, qty, line_total) VALUES (?,?,?,?,?,?)', oid, i.product_id,
        i.discount ? `${i.name} (multi-station −${MULTI.rate * 100} %)` : i.name, i.unit_price, i.qty, i.line_total);
      if (i.tracks_stock) {   // services and licences have no stock
        D.run('UPDATE product SET stock = stock - ?, updated_at = datetime(\'now\') WHERE id = ?', i.qty, i.product_id);
        D.run('INSERT INTO stock_movement(product_id, change, reason, order_id) VALUES (?,?,?,?)', i.product_id, -i.qty, 'Reserved for order ' + no, oid);
      }
    }
    D.run('INSERT INTO payment(order_id, method, amount, status, provider) VALUES (?,?,?,?,?)', oid, payment_method, cart.total, 'PENDING',
      payment_method === 'CARD_TEST' ? 'Travelgate test gateway (sandbox)' : payment_method === 'BANK_TRANSFER' ? 'Bank transfer – NBE (manual check)' : 'Government purchase order (net 30)');
    D.run('INSERT INTO order_status_history(order_id, status, note, by_customer_id) VALUES (?,?,?,?)', oid, 'PENDING_PAYMENT', 'Order placed online', customerId);
    // CRM: every order opens a customer-history case
    D.run('INSERT INTO crm_case(customer_id, order_id, type, subject) VALUES (?,?,?,?)', customerId, oid,
      payment_method === 'CARD_TEST' ? 'ONBOARDING' : 'PAYMENT_FOLLOW_UP',
      payment_method === 'CARD_TEST' ? `New order ${no} – plan delivery & installation` : `New order ${no} – confirm ${payment_method === 'BANK_TRANSFER' ? 'bank transfer' : 'purchase order'}`);
    D.run('DELETE FROM cart_item WHERE visitor_id = ?', visitorId);
    D.run("INSERT INTO event(visitor_id, type, campaign) VALUES (?, 'ORDER', ?)", visitorId, campaign || '');
    return { id: oid, order_no: no, total: cart.total };
  });
}

// Payment result from the (test) gateway or confirmed by staff
function markPaid(orderId, { ref = '', last4 = '', byCustomerId = null, note = 'Payment received' } = {}) {
  return D.tx(() => {
    const o = D.one('SELECT * FROM orders WHERE id = ?', orderId);
    if (!o || o.status !== 'PENDING_PAYMENT') throw userErr('This order is not waiting for payment.');
    D.run("UPDATE payment SET status='PAID', provider_ref=?, card_last4=?, paid_at=datetime('now') WHERE order_id = ? AND status='PENDING'", ref || ('REF-' + crypto.randomBytes(4).toString('hex').toUpperCase()), last4, orderId);
    setStatus(o, 'PAID', note, byCustomerId);
    // ERP: issue the invoice; SCM: open the delivery
    const inv = 'INV-' + o.order_no.slice(3);
    D.run("INSERT OR IGNORE INTO invoice(order_id, invoice_no, subtotal, vat, total, status) VALUES (?,?,?,?,?,'PAID')", orderId, inv, o.subtotal, o.vat, o.total);
    const lead = D.one('SELECT MAX(p.lead_time_days) d FROM order_item i JOIN product p ON p.id = i.product_id WHERE i.order_id = ?', orderId).d || 7;
    D.run("INSERT OR IGNORE INTO shipment(order_id, eta) VALUES (?, date('now', ?))", orderId, `+${lead} days`);
    D.run("UPDATE crm_case SET status='IN_PROGRESS' WHERE order_id = ? AND status='OPEN'", orderId);
    return true;
  });
}
function paymentFailed(orderId, reason) {
  D.run("UPDATE payment SET status='FAILED', provider_ref=? WHERE order_id = ? AND status='PENDING'", 'DECLINED: ' + reason, orderId);
  // keep the order waiting for payment so the customer can try again: add a new pending payment row
  const o = D.one('SELECT * FROM orders WHERE id = ?', orderId);
  D.run('INSERT INTO payment(order_id, method, amount, status, provider) VALUES (?,?,?,?,?)', orderId, o.payment_method, o.total, 'PENDING', 'Travelgate test gateway (sandbox)');
  D.run('INSERT INTO order_status_history(order_id, status, note) VALUES (?,?,?)', orderId, o.status, 'Card payment declined (test): ' + reason);
}

function setStatus(o, status, note, byCustomerId) {
  D.run("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", status, o.id);
  D.run('INSERT INTO order_status_history(order_id, status, note, by_customer_id) VALUES (?,?,?,?)', o.id, status, note || '', byCustomerId);
}

// Staff move an order to the next status
function advance(orderId, status, staffId, note) {
  return D.tx(() => {
    const o = D.one('SELECT * FROM orders WHERE id = ?', orderId);
    if (!o) throw userErr('Order not found.');
    if (!NEXT[o.status].includes(status)) throw userErr(`An order that is “${LABEL[o.status]}” cannot move to “${LABEL[status]}”.`);
    if (status === 'PAID') return markPaidInner(o, staffId, note);
    setStatus(o, status, note || 'Updated by staff', staffId);
    const ship = { SHIPPED: 'IN_TRANSIT', INSTALLED: 'INSTALLED', CANCELLED: 'CANCELLED' }[status];
    if (ship) D.run('UPDATE shipment SET status = ? WHERE order_id = ?', ship, orderId);
    if (status === 'INSTALLED') D.run("UPDATE crm_case SET status='CLOSED' WHERE order_id = ?", orderId);
    if (status === 'CANCELLED') {
      for (const i of D.all('SELECT product_id, qty FROM order_item WHERE order_id = ?', orderId).filter(i => D.tracksStock(i.product_id))) {
        D.run('UPDATE product SET stock = stock + ? WHERE id = ?', i.qty, i.product_id);
        D.run('INSERT INTO stock_movement(product_id, change, reason, order_id) VALUES (?,?,?,?)', i.product_id, i.qty, 'Returned to stock – order cancelled', orderId);
      }
      D.run("UPDATE payment SET status = CASE status WHEN 'PAID' THEN 'REFUNDED' WHEN 'PENDING' THEN 'FAILED' ELSE status END WHERE order_id = ?", orderId);
      D.run("UPDATE invoice SET status='VOID' WHERE order_id = ?", orderId);
      D.run("UPDATE crm_case SET status='CLOSED' WHERE order_id = ?", orderId);
    }
    return true;
  });
}
// same as markPaid but inside an open transaction
function markPaidInner(o, staffId, note) {
  D.run("UPDATE payment SET status='PAID', provider_ref=?, paid_at=datetime('now') WHERE order_id = ? AND status='PENDING'", 'CONFIRMED-BY-STAFF', o.id);
  setStatus(o, 'PAID', note || 'Payment confirmed by staff', staffId);
  D.run("INSERT OR IGNORE INTO invoice(order_id, invoice_no, subtotal, vat, total, status) VALUES (?,?,?,?,?,'PAID')", o.id, 'INV-' + o.order_no.slice(3), o.subtotal, o.vat, o.total);
  const lead = D.one('SELECT MAX(p.lead_time_days) d FROM order_item i JOIN product p ON p.id = i.product_id WHERE i.order_id = ?', o.id).d || 7;
  D.run("INSERT OR IGNORE INTO shipment(order_id, eta) VALUES (?, date('now', ?))", o.id, `+${lead} days`);
  D.run("UPDATE crm_case SET status='IN_PROGRESS' WHERE order_id = ? AND status='OPEN'", o.id);
  return true;
}

function orderDetail(where, ...params) {
  const o = D.one(`SELECT o.*, c.full_name, c.email, c.organization, c.phone FROM orders o JOIN customer c ON c.id = o.customer_id WHERE ${where}`, ...params);
  if (!o) return null;
  o.status_label = LABEL[o.status];
  o.items = D.all('SELECT i.*, p.slug, p.image, p.sku FROM order_item i JOIN product p ON p.id = i.product_id WHERE order_id = ?', o.id);
  o.payments = D.all('SELECT id, method, amount, status, provider, provider_ref, card_last4, test_mode, created_at, paid_at FROM payment WHERE order_id = ? ORDER BY id', o.id);
  o.history = D.all('SELECT status, note, at FROM order_status_history WHERE order_id = ? ORDER BY id', o.id).map(h => ({ ...h, label: LABEL[h.status] }));
  o.invoice = D.one('SELECT * FROM invoice WHERE order_id = ?', o.id) || null;
  o.shipment = D.one('SELECT * FROM shipment WHERE order_id = ?', o.id) || null;
  o.next = NEXT[o.status];
  return o;
}

function userErr(msg) { const e = new Error(msg); e.user = true; return e; }

module.exports = { cartFor, placeOrder, markPaid, paymentFailed, advance, orderDetail, FLOW, NEXT, LABEL, VAT_RATE, userErr };
