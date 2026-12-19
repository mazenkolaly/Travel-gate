'use strict';
// Customer-facing API: catalog, cart, accounts, checkout, test payment, orders, analytics events.
const express = require('express');
const bcrypt = require('bcryptjs');
const D = require('./db');
const S = require('./security');
const O = require('./orders');
const R = require('./recommend');

const r = express.Router();
const ok = (res, data) => res.json(data);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const wrap = fn => (req, res) => { try { const out = fn(req, res); if (out && out.then) out.catch(e => fail(res, e)); } catch (e) { fail(res, e); } };
function fail(res, e) { if (e.user) return bad(res, e.message); console.error(e); bad(res, 'Something went wrong. Please try again.', 500); }

const PUB = p => p && ({ id: p.id, sku: p.sku, slug: p.slug, name: p.name, category: p.category, category_slug: p.category_slug, short_desc: p.short_desc,
  description: p.description, specs: JSON.parse(p.specs || '[]'), price: p.price, unit: p.unit, tracks_stock: D.STOCK_CATS.includes(p.category_slug),
  stock: D.STOCK_CATS.includes(p.category_slug) ? p.stock : null, in_stock: D.STOCK_CATS.includes(p.category_slug) ? p.stock > 0 : true,
  lead_time_days: p.lead_time_days, image: p.image, featured: !!p.featured });
const PSQL = `SELECT p.*, c.name category, c.slug category_slug FROM product p JOIN category c ON c.id = p.category_id`;

// ---------- session info ----------
r.get('/me', (req, res) => ok(res, { user: req.user && { id: req.user.id, email: req.user.email, full_name: req.user.full_name, organization: req.user.organization, role: req.user.role },
  cart_count: O.cartFor(req.visitorId).count }));

// ---------- catalog ----------
r.get('/categories', (req, res) => ok(res, D.all(`SELECT c.slug, c.name, c.description, COUNT(p.id) n FROM category c LEFT JOIN product p ON p.category_id = c.id AND p.active = 1 GROUP BY c.id ORDER BY c.id`)));

r.get('/products', wrap((req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  const cat = String(req.query.category || '');
  const sort = { price_asc: 'p.price ASC', price_desc: 'p.price DESC', name: 'p.name ASC', newest: 'p.created_at DESC, p.id DESC' }[req.query.sort] || 'p.featured DESC, c.id, p.price DESC';
  const where = ['p.active = 1']; const params = [];
  if (q) { where.push('(p.name LIKE ? OR p.short_desc LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)'); const l = `%${q.replace(/[%_]/g, '')}%`; params.push(l, l, l, l); }
  if (cat) { where.push('c.slug = ?'); params.push(cat); }
  if (req.query.in_stock === '1') where.push(`(p.stock > 0 OR NOT ${D.STOCK_SQL})`);
  const min = Number(req.query.min), max = Number(req.query.max);
  if (Number.isFinite(min) && req.query.min !== '' && req.query.min !== undefined) { where.push('p.price >= ?'); params.push(min); }
  if (Number.isFinite(max) && req.query.max !== '' && req.query.max !== undefined) { where.push('p.price <= ?'); params.push(max); }
  ok(res, D.all(`${PSQL} WHERE ${where.join(' AND ')} ORDER BY ${sort}`, ...params).map(PUB));
}));

r.get('/products/:slug', wrap((req, res) => {
  const p = D.one(`${PSQL} WHERE p.slug = ? AND p.active = 1`, String(req.params.slug));
  if (!p) return bad(res, 'Product not found.', 404);
  const related = D.all(`${PSQL} WHERE p.category_id = ? AND p.id <> ? AND p.active = 1 ORDER BY p.featured DESC LIMIT 3`, p.category_id, p.id).map(PUB);
  D.run("INSERT INTO event(visitor_id, type, path, product_id) VALUES (?, 'VIEW_PRODUCT', ?, ?)", req.visitorId, '/product/' + p.slug, p.id);
  ok(res, { ...PUB(p), related });
}));

// ---------- AI recommendations (market-basket analysis + business rules) ----------
r.get('/recommendations', wrap((req, res) => {
  let ids = [];
  if (req.query.product) { const p = D.one('SELECT id FROM product WHERE slug = ?', String(req.query.product)); if (p) ids = [p.id]; }
  else ids = D.all('SELECT product_id FROM cart_item WHERE visitor_id = ?', req.visitorId).map(x => x.product_id);
  ok(res, R.recommend(ids, 4));
}));

// ---------- cart (kept on the server, survives page changes and sign-in) ----------
r.get('/cart', (req, res) => ok(res, O.cartFor(req.visitorId)));
r.post('/cart', wrap((req, res) => {
  const pid = Number(req.body?.product_id), qty = Number(req.body?.qty ?? 1);
  if (!S.V.int(pid, 1, 1e9) || !S.V.int(qty, 1, 99)) return bad(res, 'Choose a quantity between 1 and 99.');
  const p = D.one('SELECT id, name, stock, active FROM product WHERE id = ?', pid);
  if (!p || !p.active) return bad(res, 'Product not found.', 404);
  const cur = D.one('SELECT id, qty FROM cart_item WHERE visitor_id = ? AND product_id = ?', req.visitorId, pid);
  const want = (cur?.qty || 0) + qty;
  if (D.tracksStock(pid) && want > p.stock) return bad(res, p.stock ? `Only ${p.stock} in stock.` : 'This item is out of stock right now.');
  if (cur) D.run('UPDATE cart_item SET qty = ? WHERE id = ?', want, cur.id);
  else D.run('INSERT INTO cart_item(visitor_id, customer_id, product_id, qty) VALUES (?,?,?,?)', req.visitorId, req.user?.id ?? null, pid, qty);
  D.run("INSERT INTO event(visitor_id, type, product_id) VALUES (?, 'ADD_TO_CART', ?)", req.visitorId, pid);
  ok(res, O.cartFor(req.visitorId));
}));
r.patch('/cart/:pid', wrap((req, res) => {
  const pid = Number(req.params.pid), qty = Number(req.body?.qty);
  if (!S.V.int(qty, 1, 99)) return bad(res, 'Choose a quantity between 1 and 99.');
  const p = D.one('SELECT stock FROM product WHERE id = ?', pid);
  if (!p) return bad(res, 'Product not found.', 404);
  if (D.tracksStock(pid) && qty > p.stock) return bad(res, `Only ${p.stock} in stock.`);
  D.run('UPDATE cart_item SET qty = ? WHERE visitor_id = ? AND product_id = ?', qty, req.visitorId, pid);
  ok(res, O.cartFor(req.visitorId));
}));
r.delete('/cart/:pid', wrap((req, res) => { D.run('DELETE FROM cart_item WHERE visitor_id = ? AND product_id = ?', req.visitorId, Number(req.params.pid)); ok(res, O.cartFor(req.visitorId)); }));

// ---------- accounts ----------
r.post('/register', S.rateLimit(10, 60e3), wrap(async (req, res) => {
  const b = req.body || {};
  const email = String(b.email || '').trim().toLowerCase();
  if (!S.V.email(email)) return bad(res, 'Enter a valid work e-mail.');
  if (!S.V.text(b.full_name, 3, 80)) return bad(res, 'Enter your full name (3–80 characters).');
  if (!S.V.text(b.organization, 2, 120)) return bad(res, 'Enter your airport or organization.');
  if (b.job_title && !S.V.text(b.job_title, 0, 80)) return bad(res, 'Job title is too long or has invalid characters.');
  if (b.phone && !S.V.phone(b.phone)) return bad(res, 'Enter a valid phone number.');
  const pwErr = S.V.password(b.password); if (pwErr) return bad(res, pwErr);
  if (b.password !== b.password2) return bad(res, 'The two passwords do not match.');
  if (D.one('SELECT 1 FROM customer WHERE email = ?', email)) return bad(res, 'An account with this e-mail already exists. Sign in instead.');
  const hash = await bcrypt.hash(b.password, 12);
  const id = Number(D.run('INSERT INTO customer(email, password_hash, full_name, organization, job_title, phone, country) VALUES (?,?,?,?,?,?,?)',
    email, hash, b.full_name.trim(), b.organization.trim(), (b.job_title || '').trim(), (b.phone || '').trim(), S.V.text(b.country, 2, 60) ? b.country.trim() : 'Egypt').lastInsertRowid);
  D.run("INSERT INTO crm_case(customer_id, type, subject, status) VALUES (?, 'ENQUIRY', 'New online account – welcome call', 'OPEN')", id);
  S.audit(req, 'REGISTER', email, id);
  S.startSession(res, id); S.mergeCart(req.visitorId, id);
  ok(res, { ok: true });
}));
r.post('/login', S.rateLimit(15, 60e3), wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(), pw = String(req.body?.password || '');
  if (!S.V.email(email) || !pw) return bad(res, 'Enter your e-mail and password.');
  const out = await S.login(req, res, email, pw);
  if (!out.ok) return bad(res, out.error, 401);
  ok(res, out);
}));
r.post('/logout', (req, res) => { S.logout(req, res); ok(res, { ok: true }); });

r.get('/profile', S.requireLogin, (req, res) => ok(res, D.one('SELECT id, email, full_name, organization, job_title, phone, country, role, created_at FROM customer WHERE id = ?', req.user.id)));
r.put('/profile', S.requireLogin, wrap((req, res) => {
  const b = req.body || {};
  if (!S.V.text(b.full_name, 3, 80)) return bad(res, 'Enter your full name (3–80 characters).');
  if (!S.V.text(b.organization, 2, 120)) return bad(res, 'Enter your airport or organization.');
  if (b.job_title && !S.V.text(b.job_title, 0, 80)) return bad(res, 'Job title is too long or has invalid characters.');
  if (b.phone && !S.V.phone(b.phone)) return bad(res, 'Enter a valid phone number.');
  D.run('UPDATE customer SET full_name=?, organization=?, job_title=?, phone=?, country=? WHERE id=?', b.full_name.trim(), b.organization.trim(), (b.job_title || '').trim(), (b.phone || '').trim(), S.V.text(b.country, 2, 60) ? b.country.trim() : 'Egypt', req.user.id);
  S.audit(req, 'PROFILE_UPDATE', '');
  ok(res, { ok: true });
}));
r.post('/password', S.requireLogin, S.rateLimit(10, 60e3), wrap(async (req, res) => {
  const u = D.one('SELECT password_hash FROM customer WHERE id = ?', req.user.id);
  if (!(await bcrypt.compare(String(req.body?.current || ''), u.password_hash))) return bad(res, 'Your current password is wrong.');
  const pwErr = S.V.password(req.body?.password); if (pwErr) return bad(res, pwErr);
  D.run('UPDATE customer SET password_hash = ? WHERE id = ?', await bcrypt.hash(req.body.password, 12), req.user.id);
  D.run('DELETE FROM session WHERE customer_id = ? AND token_hash <> ?', req.user.id, req.user.tokenHash);
  S.audit(req, 'PASSWORD_CHANGE', '');
  ok(res, { ok: true });
}));

// ---------- checkout ----------
r.post('/checkout/start', (req, res) => { D.run("INSERT INTO event(visitor_id, type) VALUES (?, 'CHECKOUT_START')", req.visitorId); ok(res, { ok: true }); });
r.post('/orders', S.requireLogin, wrap((req, res) => {
  const b = req.body || {};
  if (!['CARD_TEST', 'BANK_TRANSFER', 'PURCHASE_ORDER'].includes(b.payment_method)) return bad(res, 'Choose a payment method.');
  if (!S.V.text(b.delivery_airport, 2, 120)) return bad(res, 'Enter the airport that receives the order.');
  if (!S.V.text(b.delivery_address, 5, 200)) return bad(res, 'Enter the delivery address (5–200 characters).');
  if (b.payment_method === 'PURCHASE_ORDER' && !S.V.text(b.po_number, 3, 40)) return bad(res, 'Enter your government purchase-order number.');
  if (b.notes && !S.V.text(b.notes, 0, 400)) return bad(res, 'Notes are too long or have invalid characters.');
  const campaign = /^[a-z0-9-]{0,40}$/.test(String(req.body.campaign || '')) ? String(req.body.campaign || '') : '';
  const out = O.placeOrder({ customerId: req.user.id, visitorId: req.visitorId, ...b, campaign });
  S.audit(req, 'ORDER_PLACED', out.order_no);
  ok(res, out);
}));

// Ownership check: a customer can only open his own orders (admins use /api/admin)
r.get('/orders', S.requireLogin, (req, res) => ok(res, D.all('SELECT order_no, status, total, payment_method, created_at FROM orders WHERE customer_id = ? ORDER BY id DESC', req.user.id)
  .map(o => ({ ...o, status_label: O.LABEL[o.status] }))));
r.get('/orders/:no', S.requireLogin, (req, res) => {
  const o = O.orderDetail('o.order_no = ? AND o.customer_id = ?', String(req.params.no), req.user.id);
  if (!o) { S.audit(req, 'ORDER_ACCESS_DENIED', req.params.no); return bad(res, 'Order not found.', 404); }
  delete o.next; ok(res, o);
});

// ---------- TEST payment gateway (sandbox – no real money, card numbers are never stored) ----------
const TEST_CARDS = { '4242424242424242': 'APPROVED', '4000000000000002': 'DECLINED', '5555555555554444': 'APPROVED' };
r.post('/orders/:no/pay', S.requireLogin, S.rateLimit(20, 60e3), wrap((req, res) => {
  const o = D.one('SELECT id, status, payment_method FROM orders WHERE order_no = ? AND customer_id = ?', String(req.params.no), req.user.id);
  if (!o) return bad(res, 'Order not found.', 404);
  if (o.payment_method !== 'CARD_TEST') return bad(res, 'This order is paid by bank transfer or purchase order, not by card.');
  if (o.status !== 'PENDING_PAYMENT') return bad(res, 'This order is already paid.');
  const card = String(req.body?.card || '').replace(/\D/g, ''), exp = String(req.body?.exp || ''), cvc = String(req.body?.cvc || '');
  if (!/^\d{16}$/.test(card)) return bad(res, 'Card number must have 16 digits.');
  const m = exp.match(/^(0[1-9]|1[0-2])\/(\d{2})$/); if (!m) return bad(res, 'Expiry must be MM/YY.');
  const expDate = new Date(2000 + Number(m[2]), Number(m[1]), 1); if (expDate < new Date()) return bad(res, 'The card has expired.');
  if (!/^\d{3}$/.test(cvc)) return bad(res, 'CVC must have 3 digits.');
  const result = TEST_CARDS[card];
  if (!result) return bad(res, 'Test mode: use one of the test cards shown on the page.');
  if (result === 'DECLINED') { O.paymentFailed(o.id, 'insufficient funds (test card)'); S.audit(req, 'PAYMENT_DECLINED', req.params.no); return bad(res, 'The bank declined this card (test card 4000 0000 0000 0002). Try another card.', 402); }
  O.markPaid(o.id, { ref: 'TEST-' + Date.now().toString(36).toUpperCase(), last4: card.slice(-4), byCustomerId: req.user.id, note: 'Card payment approved (test gateway)' });
  S.audit(req, 'PAYMENT_APPROVED', req.params.no);
  ok(res, { ok: true });
}));

// ---------- analytics: page visits (anonymous visitor id only) ----------
r.post('/track', (req, res) => {
  const path = String(req.body?.path || '').slice(0, 80);
  const campaign = /^[a-z0-9-]{1,40}$/.test(String(req.body?.campaign || '')) ? req.body.campaign : '';
  const last = D.one("SELECT at FROM event WHERE visitor_id = ? AND type='VISIT' ORDER BY id DESC LIMIT 1", req.visitorId);
  // one VISIT per visitor per 30 minutes
  if (!last || Date.parse(last.at.replace(' ', 'T') + 'Z') < Date.now() - 30 * 60e3 || campaign)
    D.run("INSERT INTO event(visitor_id, type, path, campaign) VALUES (?, 'VISIT', ?, ?)", req.visitorId, path, campaign);
  ok(res, { ok: true });
});

module.exports = r;
