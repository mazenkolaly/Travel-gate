'use strict';
// End-to-end tests: starts the server on a temporary database and runs one realistic transaction + security checks.
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const PORT = 3199;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-store-test-'));
const BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, failN = 0;
const ok = (cond, name) => { if (cond) { pass++; console.log('  ✓ ' + name); } else { failN++; console.log('  ✗ ' + name); } };

class Client {
  constructor() { this.jar = {}; }
  cookie() { return Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '); }
  async req(method, url, body, extra = {}) {
    const h = { 'Content-Type': 'application/json', Cookie: this.cookie(), ...extra };
    if (this.jar.tg_csrf && !('X-CSRF-Token' in extra)) h['X-CSRF-Token'] = this.jar.tg_csrf;
    const r = await fetch(BASE + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar[kv.slice(0, i)] = kv.slice(i + 1); if (/Max-Age=0/.test(c)) delete this.jar[kv.slice(0, i)]; }
    let data = null; const t = await r.text(); try { data = JSON.parse(t); } catch { data = t; }
    return { status: r.status, data, headers: r.headers };
  }
}

(async () => {
  const srv = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, TG_DATA_DIR: DATA }, stdio: 'pipe' });
  await new Promise(res => srv.stdout.on('data', d => /running/.test(d) && res()));
  try {
    const c = new Client(), other = new Client(), staff = new Client(), anon = new Client();
    console.log('\nCatalog');
    let r = await c.req('GET', '/api/products');
    ok(r.status === 200 && r.data.length >= 10, `catalog has ${r.data.length} products (≥ 10)`);
    ok(r.data.every(p => p.name && p.image && p.price >= 0 && p.category && 'stock' in p), 'every product has name, image, price, category, stock');
    r = await c.req('GET', '/api/products?q=rolls'); ok(r.data.length >= 2 && r.data.every(p => /roll/i.test(p.name + p.short_desc)), 'search “rolls”');
    r = await c.req('GET', '/api/products?category=parts&sort=price_asc');
    ok(r.data.every(p => p.category_slug === 'parts') && r.data.every((p, i, a) => !i || a[i - 1].price <= p.price), 'filter by category + sort by price');
    r = await c.req('GET', '/api/products?in_stock=1');
    const svc = (await c.req('GET', '/api/products/maintenance-station-a')).data;
    ok(r.data.every(p => p.in_stock) && svc.tracks_stock === false && svc.stock === null, 'in-stock filter (services have no stock)');
    r = await c.req('GET', '/api/products/station-b'); ok(r.status === 200 && r.data.specs.length > 0, 'product detail page data');
    const stationB = r.data, scanner = (await c.req('GET', '/api/products/boarding-pass-paper')).data;

    r = await c.req('GET', '/api/recommendations?product=station-a');
    ok(r.status === 200 && r.data.length === 4 && r.data.every(x => x.reason && x.slug !== 'station-a'), 'AI recommendations for Station A');
    console.log('\nCart');
    r = await c.req('POST', '/api/cart', { product_id: stationB.id, qty: 1 }); ok(r.status === 200 && r.data.count === 1, 'add Station B');
    r = await c.req('POST', '/api/cart', { product_id: scanner.id, qty: 2 }); ok(r.data.count === 3, 'add 2 boxes of paper rolls');
    r = await c.req('PATCH', `/api/cart/${scanner.id}`, { qty: 4 }); ok(r.data.count === 5 && r.data.subtotal === 1000000 + 4 * 4800, 'change quantity → total updates');
    ok(Math.abs(r.data.vat - r.data.subtotal * 0.14) < 0.01 && r.data.total === r.data.subtotal + r.data.vat, '14 % VAT and total');
    r = await c.req('GET', '/api/recommendations'); ok(r.data.length > 0 && r.data.every(x => x.id !== stationB.id && x.id !== scanner.id), 'cart recommendations exclude cart items');
    r = await c.req('DELETE', `/api/cart/${scanner.id}`); ok(r.data.count === 1, 'remove item');
    const maintB = (await c.req('GET', '/api/products/maintenance-station-b')).data;
    await c.req('POST', '/api/cart', { product_id: stationB.id, qty: 2 }); r = await c.req('POST', '/api/cart', { product_id: maintB.id, qty: 3 });
    const mLine = r.data.items.find(i => i.slug === 'maintenance-station-b');
    ok(r.data.discount === 3 * 45000 * 0.25 && mLine.unit_price === 45000 * 0.75 && r.data.subtotal === 3 * 1000000 + 3 * 45000 * 0.75, 'multi-station discount: 25 % off maintenance from 3 stations');
    await c.req('DELETE', `/api/cart/${maintB.id}`); await c.req('PATCH', `/api/cart/${stationB.id}`, { qty: 1 });
    r = await c.req('GET', '/api/cart'); ok(r.data.count === 1, 'cart kept between requests (pages)');
    r = await c.req('POST', '/api/cart', { product_id: stationB.id, qty: 500 }); ok(r.status === 400, 'cannot add more than stock / 99');

    console.log('\nAccounts');
    r = await c.req('POST', '/api/orders', { payment_method: 'CARD_TEST', delivery_airport: 'X', delivery_address: 'Somewhere' }); ok(r.status === 401, 'checkout needs sign-in');
    r = await c.req('POST', '/api/register', { full_name: 'Test Buyer', organization: 'Test Airport', email: 'new@test-airport.test', password: 'weak', password2: 'weak' }); ok(r.status === 400, 'weak password refused');
    r = await c.req('POST', '/api/register', { full_name: '<script>x</script>', organization: 'Test Airport', email: 'new@test-airport.test', password: 'Strong#Pass2026', password2: 'Strong#Pass2026' }); ok(r.status === 400, 'HTML in name refused (validation)');
    r = await c.req('POST', '/api/register', { full_name: 'Test Buyer', organization: 'Test Airport', email: 'new@test-airport.test', password: 'Strong#Pass2026', password2: 'Strong#Pass2026' }); ok(r.status === 200 && c.jar.tg_sid, 'register + signed in');
    r = await c.req('GET', '/api/cart'); ok(r.data.count === 1, 'cart kept after sign-in');
    r = await c.req('GET', '/api/profile'); ok(r.data.email === 'new@test-airport.test' && !('password_hash' in r.data), 'profile (no password hash exposed)');
    r = await c.req('POST', '/api/orders', { payment_method: 'CARD_TEST', delivery_airport: 'Test Airport T1', delivery_address: '1 Airport Road, Cairo' }, { 'X-CSRF-Token': 'bad' }); ok(r.status === 403, 'CSRF token required');

    console.log('\nCheckout + test payment');
    const before = (await c.req('GET', '/api/products/station-b')).data.stock;
    await c.req('POST', '/api/checkout/start', {});
    r = await c.req('POST', '/api/orders', { payment_method: 'CARD_TEST', delivery_airport: 'Test Airport T1', delivery_address: '1 Airport Road, Cairo' });
    ok(r.status === 200 && /^TG-/.test(r.data.order_no), 'order placed ' + r.data.order_no);
    const no = r.data.order_no;
    ok((await c.req('GET', '/api/products/station-b')).data.stock === before - 1, 'stock reserved (SCM)');
    r = await c.req('GET', `/api/orders/${no}`); ok(r.data.status === 'PENDING_PAYMENT' && r.data.payments[0].status === 'PENDING', 'order + payment records linked (pending)');
    r = await c.req('POST', `/api/orders/${no}/pay`, { card: '4000 0000 0000 0002', exp: '12/29', cvc: '123' }); ok(r.status === 402, 'declined test card');
    r = await c.req('POST', `/api/orders/${no}/pay`, { card: '4242 4242 4242 4242', exp: '12/29', cvc: '123' }); ok(r.status === 200, 'approved test card');
    r = await c.req('GET', `/api/orders/${no}`);
    ok(r.data.status === 'PAID' && r.data.payments.some(p => p.status === 'PAID' && p.card_last4 === '4242'), 'order PAID, payment PAID, only last 4 digits kept');
    ok(r.data.invoice && r.data.shipment, 'ERP invoice + SCM shipment created');
    r = await c.req('GET', '/api/orders'); ok(r.data.length === 1, 'customer sees his order list');

    console.log('\nSecurity');
    await other.req('GET', '/api/me');
    r = await other.req('POST', '/api/login', { email: 'buyer@luxor-airport.test', password: 'Luxor#2026test' }); ok(r.status === 200, 'second customer signs in');
    r = await other.req('GET', `/api/orders/${no}`); ok(r.status === 404, 'ownership check: other customer cannot open the order');
    r = await other.req('GET', '/api/admin/orders'); ok(r.status === 403, 'customer blocked from admin API');
    r = await other.req('GET', '/admin'); ok(r.status === 403, 'customer blocked from /admin page');
    r = await anon.req('GET', '/api/admin/analytics'); ok(r.status === 401, 'anonymous blocked from admin API');
    await anon.req('GET', '/api/me');
    for (let i = 0; i < 5; i++) await anon.req('POST', '/api/login', { email: 'buyer@cairo-airport.test', password: 'wrong-password' });
    r = await anon.req('POST', '/api/login', { email: 'buyer@cairo-airport.test', password: 'Buyer#2026test' }); ok(r.status === 401 && /locked|Too many/i.test(r.data.error), 'account locked after 5 wrong passwords');
    r = await c.req('GET', '/'); ok(/script-src/.test(r.headers.get('content-security-policy') || '') && r.headers.get('x-frame-options') === 'DENY', 'security headers');

    r = await c.req('GET', '/privacy'); const r2 = await c.req('GET', '/refund'), r3 = await c.req('GET', '/warranty'); ok(r.status === 200 && r2.status === 200 && r3.status === 200, 'privacy, refund and warranty pages open');

    console.log('\nStaff');
    await staff.req('GET', '/api/me');
    r = await staff.req('POST', '/api/login', { email: 'admin@travelgate.test', password: 'Admin#2026test' }); ok(r.status === 200 && r.data.user.role === 'admin', 'staff signs in');
    r = await staff.req('GET', '/api/admin/orders?q=' + no); ok(r.data.length === 1 && r.data[0].order_no === no, 'staff finds the same order');
    r = await staff.req('POST', `/api/admin/orders/${no}/status`, { status: 'PROCESSING', note: 'Assembling' }); ok(r.status === 200, 'move order → PROCESSING');
    r = await staff.req('POST', `/api/admin/orders/${no}/status`, { status: 'INSTALLED' }); ok(r.status === 400, 'cannot skip a status');
    r = await staff.req('POST', `/api/admin/orders/${no}/status`, { status: 'SHIPPED' }); ok(r.status === 200, 'move order → SHIPPED');
    r = await c.req('GET', `/api/orders/${no}`); ok(r.data.status === 'SHIPPED', 'customer sees the new status');
    r = await staff.req('PUT', `/api/admin/products/${scanner.id}`, { stock: 55 }); ok(r.status === 200, 'staff updates stock');
    ok((await c.req('GET', '/api/products/boarding-pass-paper')).data.stock === 55, 'new stock visible in shop');
    r = await staff.req('POST', '/api/admin/products', { sku: 'TG-C-RCP', name: 'Receipt Paper Rolls (box of 10)', category: 'parts', price: 3900, stock: 60, lead_time_days: 3, short_desc: 'Thermal receipt paper for Station A.', description: 'Thermal receipt paper rolls for the Station A receipt printer.' });
    ok(r.status === 200, 'CRUD create product');
    const nid = r.data.id;
    r = await staff.req('PUT', `/api/admin/products/${nid}`, { price: 4200 }); ok(r.status === 200, 'CRUD update product');
    r = await c.req('GET', '/api/products?q=receipt'); ok(r.data.length === 1 && r.data[0].price === 4200, 'CRUD read product in shop');
    r = await staff.req('DELETE', `/api/admin/products/${nid}`); ok(r.status === 200 && r.data.deleted, 'CRUD delete product');
    r = await staff.req('GET', '/api/admin/analytics?days=30&sample=1'); ok(r.data.kpi.orders > 0 && r.data.kpi.conversion > 0, `analytics: ${r.data.kpi.orders} orders, conversion ${r.data.kpi.conversion} %`);
    r = await staff.req('GET', '/api/admin/analytics?days=30&sample=0'); ok(r.data.kpi.orders === 1, 'analytics without sample data shows only the real order');
    r = await staff.req('GET', '/api/admin/operations'); ok(r.data.crm.length && r.data.invoices.length && r.data.shipments.length, 'CRM / ERP / SCM records');
    r = await staff.req('GET', '/api/admin/audit'); ok(r.data.some(a => a.action === 'ACCESS_DENIED'), 'blocked admin access is in the audit log');
  } catch (e) { failN++; console.error(e); }
  srv.kill(); fs.rmSync(DATA, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${failN} failed\n`); process.exit(failN ? 1 : 0);
})();
