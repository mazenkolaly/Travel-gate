'use strict';
// Travelgate E-Business store – web server
//   Shop:   /shop  /product/<slug>  /cart  /checkout  /order/<no>  /account
//   Staff:  /admin   (admin accounts only)
//   Campaign landing page: /offer/pilot
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');

const DATA_DIR = path.resolve(process.env.TG_DATA_DIR || path.join(__dirname, 'data'));
const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '127.0.0.1';
const PUB = path.join(__dirname, 'public');

const D = require('./src/db');
D.open(DATA_DIR, { reset: process.argv.includes('--reset') });
if (require('./src/seed').seed()) console.log('  Database created with the catalog, test accounts and labelled sample data.');
const S = require('./src/security');

const app = express();
app.disable('x-powered-by');
// Behind a hosting proxy (Render etc.) set TG_TRUST_PROXY=1 so rate limits and logs see the visitor's address
app.set('trust proxy', process.env.TG_TRUST_PROXY === '1' ? 1 : false);

// Content-Security-Policy: allow our own scripts, the three.js CDN and the exact inline scripts that ship with the pages.
const inlineHashes = new Set();
for (const f of fs.readdirSync(PUB).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(PUB, f), 'utf8');
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g))
    inlineHashes.add(`'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
}
const CSP = ["default-src 'self'", `script-src 'self' ${[...inlineHashes].join(' ')}`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "connect-src 'self'", "font-src 'self' data:", "frame-ancestors " + (process.env.TG_FRAME_ANCESTORS || "'none'"), "base-uri 'none'",
  "form-action 'self'", "object-src 'none'"].join('; ');
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!process.env.TG_FRAME_ANCESTORS) res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.json({ limit: '50kb' }));
app.use(S.visitor);
app.use('/api', S.csrfCheck);
app.use('/api/admin', S.requireAdmin, require('./src/admin'));
app.use('/api', require('./src/api'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Clean page addresses
const page = f => (req, res) => res.sendFile(path.join(PUB, f));
app.get('/', page('index.html'));
app.get('/shop', page('shop.html'));
app.get('/product/:slug', page('product.html'));
app.get('/cart', page('cart.html'));
app.get('/checkout', page('checkout.html'));
app.get('/pay/:no', page('pay.html'));
app.get('/order/:no', page('order.html'));
app.get('/account', page('account.html'));
app.get('/offer/pilot', page('offer.html'));
// The admin page itself is only sent to signed-in staff
app.get('/admin', (req, res) => {
  if (!req.user) return res.redirect('/account?next=/admin');
  if (req.user.role !== 'admin') { S.audit(req, 'ACCESS_DENIED', 'Customer tried to open /admin'); return res.status(403).sendFile(path.join(PUB, '403.html')); }
  res.sendFile(path.join(PUB, 'admin.html'));
});
// three.js is served from node_modules, so the 3D models also work without internet
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three'), { maxAge: '7d' }));
app.use(express.static(PUB, { extensions: ['html'], index: false }));
app.use((req, res) => res.status(404).sendFile(path.join(PUB, '404.html')));
app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ error: err.type === 'entity.parse.failed' ? 'Invalid request.' : 'Something went wrong.' }); });

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`\n  ✈  Travelgate E-Business store is running\n`);
    console.log(`  Shop         http://localhost:${PORT}/shop`);
    console.log(`  Home         http://localhost:${PORT}/`);
    console.log(`  My account   http://localhost:${PORT}/account`);
    console.log(`  Staff admin  http://localhost:${PORT}/admin`);
    console.log(`  Campaign     http://localhost:${PORT}/offer/pilot?utm_campaign=pilot-launch\n`);
    console.log('  Test accounts (test data only):');
    console.log('    Staff    admin@travelgate.test     /  ' + (process.env.ADMIN_PASSWORD ? '(password from ADMIN_PASSWORD)' : process.env.TG_PUBLIC === '1' ? '(see the staff password above)' : 'Admin#2026test'));
    console.log('    Customer buyer@cairo-airport.test  /  Buyer#2026test\n');
  });
}
module.exports = app;
