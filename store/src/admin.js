'use strict';
// Staff-only API (every route passes requireAdmin in server.js).
const express = require('express');
const D = require('./db');
const S = require('./security');
const O = require('./orders');

const r = express.Router();
const ok = (res, d) => res.json(d);
const bad = (res, m, c = 400) => res.status(c).json({ error: m });
const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.user) return bad(res, e.message); console.error(e); bad(res, 'Something went wrong.', 500); } };

// ---------- analytics ----------
r.get('/analytics', wrap((req, res) => {
  const days = [7, 30, 60, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const sample = req.query.sample === '0' ? 0 : 1;               // include labelled sample data?
  const since = `datetime('now', '-${days} days')`;
  const sf = sample ? '' : ' AND is_sample = 0';
  const ev = t => D.one(`SELECT COUNT(DISTINCT visitor_id) n FROM event WHERE type = ? AND at >= ${since}${sf}`, t).n;
  const visitors = ev('VISIT'), carts = ev('ADD_TO_CART'), checkouts = ev('CHECKOUT_START');
  const os = D.one(`SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN status NOT IN ('CANCELLED') THEN total END),0) booked,
      COALESCE(SUM(CASE WHEN status IN ('PAID','PROCESSING','SHIPPED','INSTALLED') THEN total END),0) revenue,
      COUNT(DISTINCT customer_id) buyers FROM orders WHERE created_at >= ${since}${sf}`);
  const paidOrders = D.one(`SELECT COUNT(*) n FROM orders WHERE status IN ('PAID','PROCESSING','SHIPPED','INSTALLED') AND created_at >= ${since}${sf}`).n;
  const orderVisitors = ev('ORDER');
  const repeat = D.one(`SELECT COUNT(*) n FROM (SELECT customer_id FROM orders WHERE status <> 'CANCELLED'${sf} GROUP BY customer_id HAVING COUNT(*) > 1)`).n;
  const allBuyers = D.one(`SELECT COUNT(DISTINCT customer_id) n FROM orders WHERE status <> 'CANCELLED'${sf}`).n;
  const newCustomers = D.one(`SELECT COUNT(*) n FROM customer WHERE role='customer' AND created_at >= ${since}${sf}`).n;
  const daily = D.all(`SELECT date(at) d, COUNT(DISTINCT CASE WHEN type='VISIT' THEN visitor_id END) visitors, COUNT(DISTINCT CASE WHEN type='ORDER' THEN visitor_id END) orders
      FROM event WHERE at >= ${since}${sf} GROUP BY date(at) ORDER BY d`);
  const revDaily = D.all(`SELECT date(created_at) d, SUM(total) revenue FROM orders WHERE status IN ('PAID','PROCESSING','SHIPPED','INSTALLED') AND created_at >= ${since}${sf} GROUP BY date(created_at)`);
  const revMap = Object.fromEntries(revDaily.map(x => [x.d, x.revenue]));
  const byCategory = D.all(`SELECT c.name category, SUM(i.line_total) revenue, SUM(i.qty) units FROM order_item i JOIN orders o ON o.id = i.order_id
      JOIN product p ON p.id = i.product_id JOIN category c ON c.id = p.category_id
      WHERE o.status IN ('PAID','PROCESSING','SHIPPED','INSTALLED') AND o.created_at >= ${since}${sf.replace('is_sample', 'o.is_sample')} GROUP BY c.id ORDER BY revenue DESC`);
  const topProducts = D.all(`SELECT i.product_name name, SUM(i.qty) units, SUM(i.line_total) revenue FROM order_item i JOIN orders o ON o.id = i.order_id
      WHERE o.status <> 'CANCELLED' AND o.created_at >= ${since}${sf.replace('is_sample', 'o.is_sample')} GROUP BY i.product_id ORDER BY units DESC LIMIT 5`);
  const byStatus = D.all(`SELECT status, COUNT(*) n FROM orders WHERE created_at >= ${since}${sf} GROUP BY status`).map(x => ({ ...x, label: O.LABEL[x.status] }));
  const campaign = D.all(`SELECT CASE WHEN campaign='' THEN 'No campaign' ELSE campaign END campaign,
      COUNT(DISTINCT CASE WHEN type='VISIT' THEN visitor_id END) visitors, COUNT(DISTINCT CASE WHEN type='ORDER' THEN visitor_id END) orders
      FROM event WHERE at >= ${since}${sf} GROUP BY 1`);
  const lowStock = D.all(`SELECT p.sku, p.name, p.stock FROM product p JOIN category c ON c.id = p.category_id WHERE p.active = 1 AND p.stock <= 3 AND ${D.STOCK_SQL} ORDER BY p.stock`);
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  ok(res, {
    days, include_sample: !!sample,
    sample_rows: D.one('SELECT COUNT(*) n FROM orders WHERE is_sample = 1').n,
    kpi: {
      visitors, orders: os.n, paid_orders: paidOrders, revenue: os.revenue, booked: os.booked, buyers: os.buyers, new_customers: newCustomers,
      conversion: pct(orderVisitors, visitors), aov: os.n ? Math.round(os.booked / os.n) : 0,
      carts, checkouts, abandoned_carts: Math.max(0, carts - orderVisitors), cart_abandon_rate: pct(Math.max(0, carts - orderVisitors), carts),
      repeat_customers: repeat, repeat_rate: pct(repeat, allBuyers),
    },
    funnel: [['Visitors', visitors], ['Added to cart', carts], ['Started checkout', checkouts], ['Placed an order', orderVisitors]],
    daily: daily.map(x => ({ ...x, revenue: revMap[x.d] || 0 })), byCategory, topProducts, byStatus, campaign, lowStock,
  });
}));

// ---------- orders ----------
r.get('/orders', wrap((req, res) => {
  const st = String(req.query.status || ''); const q = String(req.query.q || '').trim().slice(0, 40);
  const w = ['1=1'], p = [];
  if (st) { w.push('o.status = ?'); p.push(st); }
  if (q) { w.push('(o.order_no LIKE ? OR c.organization LIKE ? OR c.email LIKE ?)'); p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (req.query.sample === '0') w.push('o.is_sample = 0');
  ok(res, D.all(`SELECT o.id, o.order_no, o.status, o.total, o.payment_method, o.created_at, o.is_sample, c.organization, c.full_name,
      (SELECT status FROM payment WHERE order_id = o.id ORDER BY id DESC LIMIT 1) payment_status
      FROM orders o JOIN customer c ON c.id = o.customer_id WHERE ${w.join(' AND ')} ORDER BY o.is_sample, o.id DESC LIMIT 200`, ...p)
    .map(o => ({ ...o, status_label: O.LABEL[o.status] })));
}));
r.get('/orders/:no', wrap((req, res) => {
  const o = O.orderDetail('o.order_no = ?', String(req.params.no));
  if (!o) return bad(res, 'Order not found.', 404);
  o.crm = D.all('SELECT * FROM crm_case WHERE order_id = ?', o.id);
  o.stock = D.all('SELECT m.*, p.sku FROM stock_movement m JOIN product p ON p.id = m.product_id WHERE m.order_id = ?', o.id);
  o.next_labels = o.next.map(s => ({ status: s, label: O.LABEL[s] }));
  ok(res, o);
}));
r.post('/orders/:no/status', wrap((req, res) => {
  const o = D.one('SELECT id FROM orders WHERE order_no = ?', String(req.params.no));
  if (!o) return bad(res, 'Order not found.', 404);
  const status = String(req.body?.status || ''), note = String(req.body?.note || '').slice(0, 200).replace(/[<>]/g, '');
  if (!O.LABEL[status]) return bad(res, 'Unknown status.');
  O.advance(o.id, status, req.user.id, note);
  S.audit(req, 'ORDER_STATUS', `${req.params.no} → ${status}`);
  ok(res, { ok: true });
}));

// ---------- products (create, read, update, delete) ----------
const cats = () => Object.fromEntries(D.all('SELECT id, slug FROM category').map(c => [c.slug, c.id]));
r.get('/products', (req, res) => ok(res, D.all(`SELECT p.id, p.sku, p.slug, p.name, p.price, p.stock, p.active, p.featured, p.unit, p.lead_time_days, p.supplier, p.short_desc, p.description, p.image, c.slug category, (${D.STOCK_SQL}) tracks_stock
    FROM product p JOIN category c ON c.id = p.category_id ORDER BY c.id, p.name`).map(p => ({ ...p, tracks_stock: !!p.tracks_stock }))));
function validateProduct(b) {
  if (!S.V.text(b.name, 3, 120)) return 'Name: 3–120 characters.';
  if (!/^[A-Z0-9-]{3,20}$/.test(String(b.sku || ''))) return 'SKU: 3–20 capital letters, digits or dashes.';
  if (!cats()[b.category]) return 'Choose a category.';
  if (!S.V.num(Number(b.price), 0, 1e9)) return 'Price must be a number ≥ 0.';
  if (D.STOCK_CATS.includes(b.category) && !S.V.int(Number(b.stock), 0, 100000)) return 'Stock must be a whole number ≥ 0.';
  if (!S.V.int(Number(b.lead_time_days ?? 30), 0, 365)) return 'Lead time: 0–365 days.';
  if (!S.V.text(b.short_desc, 5, 200)) return 'Short description: 5–200 characters.';
  if (!S.V.text(b.description || b.short_desc, 5, 2000)) return 'Description: 5–2000 characters.';
  return '';
}
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
r.post('/products', wrap((req, res) => {
  const b = req.body || {}; const e = validateProduct(b); if (e) return bad(res, e);
  const stocked = D.STOCK_CATS.includes(b.category); if (!stocked) b.stock = 0;   // services and licences have no stock
  if (D.one('SELECT 1 FROM product WHERE sku = ?', b.sku)) return bad(res, 'This SKU already exists.');
  let slug = slugify(b.name); if (D.one('SELECT 1 FROM product WHERE slug = ?', slug)) slug += '-' + Date.now().toString(36);
  const id = Number(D.run(`INSERT INTO product(sku, slug, name, category_id, short_desc, description, price, unit, stock, lead_time_days, supplier, image, active)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, b.sku, slug, b.name.trim(), cats()[b.category], b.short_desc.trim(), (b.description || b.short_desc).trim(), Number(b.price),
     S.V.text(b.unit, 1, 30) ? b.unit : 'unit', Number(b.stock), Number(b.lead_time_days ?? 30), S.V.text(b.supplier, 2, 80) ? b.supplier : 'Travelgate Assembly – Cairo',
     '/images/products/generic.svg', b.active === false ? 0 : 1).lastInsertRowid);
  if (stocked) D.run('INSERT INTO stock_movement(product_id, change, reason) VALUES (?,?,?)', id, Number(b.stock), 'New product – opening stock');
  S.audit(req, 'PRODUCT_CREATE', b.sku);
  ok(res, { ok: true, id });
}));
r.put('/products/:id', wrap((req, res) => {
  const p = D.one('SELECT * FROM product WHERE id = ?', Number(req.params.id)); if (!p) return bad(res, 'Product not found.', 404);
  const b = { ...p, category: Object.entries(cats()).find(([, id]) => id === p.category_id)[0], ...req.body };
  const e = validateProduct(b); if (e) return bad(res, e);
  const stocked = D.STOCK_CATS.includes(b.category); if (!stocked) b.stock = 0;
  if (b.sku !== p.sku && D.one('SELECT 1 FROM product WHERE sku = ?', b.sku)) return bad(res, 'This SKU already exists.');
  D.tx(() => {
    D.run(`UPDATE product SET sku=?, name=?, category_id=?, short_desc=?, description=?, price=?, unit=?, stock=?, lead_time_days=?, supplier=?, active=?, featured=?, updated_at=datetime('now') WHERE id=?`,
      b.sku, b.name.trim(), cats()[b.category], b.short_desc.trim(), (b.description || b.short_desc).trim(), Number(b.price), b.unit, Number(b.stock), Number(b.lead_time_days),
      b.supplier, b.active ? 1 : 0, b.featured ? 1 : 0, p.id);
    if (stocked && Number(b.stock) !== p.stock) D.run('INSERT INTO stock_movement(product_id, change, reason) VALUES (?,?,?)', p.id, Number(b.stock) - p.stock, 'Stock updated by staff');
  });
  S.audit(req, 'PRODUCT_UPDATE', `${b.sku}: price ${p.price}→${b.price}` + (stocked ? `, stock ${p.stock}→${b.stock}` : ''));
  ok(res, { ok: true });
}));
r.delete('/products/:id', wrap((req, res) => {
  const p = D.one('SELECT id, sku FROM product WHERE id = ?', Number(req.params.id)); if (!p) return bad(res, 'Product not found.', 404);
  const used = D.one('SELECT COUNT(*) n FROM order_item WHERE product_id = ?', p.id).n;
  if (used) { D.run("UPDATE product SET active = 0, updated_at = datetime('now') WHERE id = ?", p.id); S.audit(req, 'PRODUCT_HIDE', p.sku); return ok(res, { ok: true, hidden: true, message: 'This product is in past orders, so it was hidden from the shop instead of deleted.' }); }
  D.tx(() => { D.run('DELETE FROM stock_movement WHERE product_id = ?', p.id); D.run('DELETE FROM cart_item WHERE product_id = ?', p.id); D.run('DELETE FROM product WHERE id = ?', p.id); });
  S.audit(req, 'PRODUCT_DELETE', p.sku);
  ok(res, { ok: true, deleted: true });
}));

// ---------- customers ----------
r.get('/customers', (req, res) => ok(res, D.all(`SELECT c.id, c.email, c.full_name, c.organization, c.job_title, c.country, c.role, c.is_sample, c.created_at,
   COUNT(o.id) orders, COALESCE(SUM(CASE WHEN o.status <> 'CANCELLED' THEN o.total END),0) spent
   FROM customer c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY c.is_sample, c.id DESC`)));
r.get('/customers/:id', wrap((req, res) => {
  const c = D.one('SELECT id, email, full_name, organization, job_title, phone, country, role, is_sample, created_at FROM customer WHERE id = ?', Number(req.params.id));
  if (!c) return bad(res, 'Customer not found.', 404);
  c.orders = D.all('SELECT order_no, status, total, created_at FROM orders WHERE customer_id = ? ORDER BY id DESC', c.id).map(o => ({ ...o, status_label: O.LABEL[o.status] }));
  c.crm = D.all('SELECT id, type, subject, status, owner, created_at FROM crm_case WHERE customer_id = ? ORDER BY id DESC', c.id);
  ok(res, c);
}));

// ---------- operations: CRM / ERP / SCM ----------
r.get('/operations', (req, res) => ok(res, {
  crm: D.all(`SELECT k.id, k.type, k.subject, k.status, k.owner, k.created_at, c.organization, o.order_no FROM crm_case k JOIN customer c ON c.id = k.customer_id
              LEFT JOIN orders o ON o.id = k.order_id ORDER BY k.id DESC LIMIT 25`),
  invoices: D.all('SELECT v.invoice_no, v.total, v.status, v.issued_at, o.order_no FROM invoice v JOIN orders o ON o.id = v.order_id ORDER BY v.id DESC LIMIT 25'),
  shipments: D.all(`SELECT s.status, s.eta, s.carrier, s.installer_team, o.order_no, o.delivery_airport FROM shipment s JOIN orders o ON o.id = s.order_id ORDER BY s.id DESC LIMIT 25`),
  stock: D.all('SELECT m.change, m.reason, m.at, p.sku, p.name, p.stock, p.supplier FROM stock_movement m JOIN product p ON p.id = m.product_id ORDER BY m.id DESC LIMIT 30'),
  suppliers: D.all(`SELECT p.supplier, COUNT(*) products, SUM(p.stock) units, SUM(CASE WHEN p.stock <= 3 THEN 1 ELSE 0 END) low FROM product p JOIN category c ON c.id = p.category_id WHERE p.active = 1 AND ${D.STOCK_SQL} GROUP BY p.supplier`),
}));
r.post('/crm/:id', wrap((req, res) => {
  const st = String(req.body?.status || ''); if (!['OPEN', 'IN_PROGRESS', 'CLOSED'].includes(st)) return bad(res, 'Unknown status.');
  D.run('UPDATE crm_case SET status = ? WHERE id = ?', st, Number(req.params.id)); S.audit(req, 'CRM_UPDATE', `case ${req.params.id} → ${st}`); ok(res, { ok: true });
}));
r.get('/audit', (req, res) => ok(res, D.all('SELECT a.action, a.details, a.at, c.email FROM audit_log a LEFT JOIN customer c ON c.id = a.customer_id ORDER BY a.id DESC LIMIT 100')));

module.exports = r;
