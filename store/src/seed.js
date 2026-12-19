'use strict';
// Seed data: the real catalog, test accounts, and clearly labelled SAMPLE activity for the analytics demo.
const bcrypt = require('bcryptjs');
const D = require('./db');

const CATEGORIES = [
  ['machines', 'Self-service machines', 'Complete Travelgate stations for airports.'],
  ['software', 'Software & licences', 'The Travelgate Platform and its add-on modules.'],
  ['services', 'Services & support', 'Installation, training and maintenance contracts.'],
  ['parts', 'Spare parts & consumables', 'Original replacement parts and printer supplies.'],
];

// [sku, slug, name, category, price, unit, stock, lead, featured, image, supplier]
// Names, descriptions, specs, prices and delivery times come from public/js/catalog.js (shared with the chatbot).
const { CATALOG } = require('../public/js/catalog.js');
const BY_SLUG = Object.fromEntries(CATALOG.map(p => [p.slug, p]));
const PRODUCTS = [
  ['TG-A-100', 'station-a', 'Station A – Self Check-in & Baggage Drop', 'machines', 1500000, 'machine', 6, 45, 1, 'station-a.svg', 'Travelgate Assembly – Cairo'],
  ['TG-B-100', 'station-b', 'Station B – Self-Immigration (no gates)', 'machines', 1000000, 'machine', 8, 40, 1, 'station-b.svg', 'Travelgate Assembly – Cairo'],
  ['TG-PILOT', 'pilot-bundle', 'Airport Pilot Bundle (1 × Station A + 1 × Station B)', 'machines', 2700000, 'bundle', 4, 50, 1, 'pilot.svg', 'Travelgate Assembly – Cairo'],
  ['TG-SW-LIC', 'platform-licence', 'Travelgate Platform Licence (1 year)', 'software', 250000, 'airport / year', 50, 7, 1, 'software.svg', 'Travelgate Software – Cairo'],
  ['TG-SW-ANL', 'analytics-module', 'Advanced Analytics Module (1 year)', 'software', 60000, 'airport / year', 50, 7, 0, 'analytics.svg', 'Travelgate Software – Cairo'],
  ['TG-SV-INST', 'installation-training', 'Installation & On-site Training (per station)', 'services', 45000, 'station', 40, 14, 0, 'install.svg', 'Travelgate Field Services'],
  ['TG-SV-MA', 'maintenance-station-a', 'Maintenance Contract – Station A (1 year)', 'services', 48000, 'station / year', 40, 3, 0, 'maintenance.svg', 'Travelgate Field Services'],
  ['TG-SV-MB', 'maintenance-station-b', 'Maintenance Contract – Station B (1 year)', 'services', 36000, 'station / year', 40, 3, 0, 'maintenance.svg', 'Travelgate Field Services'],
  ['TG-SV-TRN', 'extra-training-day', 'Extra Staff Training Day', 'services', 15000, 'day', 60, 7, 0, 'training.svg', 'Travelgate Field Services'],
  ['TG-P-BPR', 'boarding-pass-printer', 'Boarding Pass Printer Module', 'parts', 28000, 'unit', 14, 10, 0, 'printer.svg', 'PrintTech Components – Alexandria'],
  ['TG-P-TAG', 'bag-tag-printer', 'Bag Tag Printer Module', 'parts', 34000, 'unit', 9, 10, 0, 'tag.svg', 'PrintTech Components – Alexandria'],
  ['TG-P-PPR', 'passport-reader', 'Passport / ID Reader', 'parts', 38000, 'unit', 12, 10, 0, 'reader.svg', 'SecureDoc Devices – Cairo'],
  ['TG-P-CAM', 'live-face-camera', 'HD Live-Face Camera', 'parts', 13000, 'unit', 15, 10, 0, 'camera.svg', 'SecureDoc Devices – Cairo'],
  ['TG-P-SCN', 'barcode-scanner', '2D Barcode Scanner', 'parts', 6500, 'unit', 30, 5, 0, 'scanner.svg', 'PrintTech Components – Alexandria'],
  ['TG-P-SCL', 'bag-scale-module', 'Digital Bag Scale Module', 'parts', 24000, 'unit', 0, 21, 0, 'scale.svg', 'WeighRight Industries – 10th of Ramadan'],
  ['TG-P-SNS', 'conveyor-sensor', 'Conveyor Movement Sensor Kit', 'parts', 3500, 'kit', 25, 5, 0, 'sensor.svg', 'WeighRight Industries – 10th of Ramadan'],
  ['TG-C-PAP', 'boarding-pass-paper', 'Boarding Pass Paper Rolls (box of 10)', 'parts', 4800, 'box', 120, 3, 0, 'paper.svg', 'PrintTech Components – Alexandria'],
  ['TG-C-TAG', 'bag-tag-rolls', 'Bag Tag Rolls (box of 6)', 'parts', 6200, 'box', 80, 3, 0, 'tagroll.svg', 'PrintTech Components – Alexandria'],
];

const TEST_ACCOUNTS = [
  // email, password, name, organization, job, role
  ['admin@travelgate.test', 'Admin#2026test', 'Travelgate Sales Admin', 'Travelgate', 'Sales operations', 'admin'],
  ['buyer@cairo-airport.test', 'Buyer#2026test', 'Ahmed Hassan', 'Cairo International Airport (test)', 'Director of Airport Operations', 'customer'],
  ['buyer@luxor-airport.test', 'Luxor#2026test', 'Mona Adel', 'Luxor International Airport (test)', 'Procurement Manager', 'customer'],
];

function rnd(seed) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

// Online (TG_PUBLIC=1) the staff password never uses the test password that is written in the code:
// it comes from the ADMIN_PASSWORD secret, or a random one is made and printed once in the server log.
function adminPassword(testPw) {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (process.env.TG_PUBLIC !== '1') return testPw;
  const pw = 'Tg-' + require('crypto').randomBytes(9).toString('base64url');
  console.log('  Staff password for this run (admin@travelgate.test): ' + pw + '  – set the ADMIN_PASSWORD secret to choose your own.');
  return pw;
}

function seed() {
  if (D.one('SELECT COUNT(*) n FROM product').n > 0) return false;
  D.tx(() => {
    for (const [slug, name, desc] of CATEGORIES) D.run('INSERT INTO category(slug,name,description) VALUES (?,?,?)', slug, name, desc);
    const cat = Object.fromEntries(D.all('SELECT id, slug FROM category').map(c => [c.slug, c.id]));
    for (const p of PRODUCTS) {
      let [sku, slug, name, c, price, unit, stock, lead, featured, image, supplier] = p;
      const k = BY_SLUG[slug];
      if (!k) throw new Error('Product missing in catalog.js: ' + slug);
      name = k.name[0]; price = k.price; lead = k.lead;
      if (!D.STOCK_CATS.includes(c)) stock = 0;   // services and software licences have no stock
      const short = k.short[0], desc = k.desc[0], specs = k.specs.map(x => [x[0], x[2]]);
      D.run(`INSERT INTO product(sku,slug,name,category_id,short_desc,description,specs,price,unit,stock,lead_time_days,supplier,image,featured)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, sku, slug, name, cat[c], short, desc, JSON.stringify(specs), price, unit, stock, lead, supplier, '/images/products/' + image, featured);
      if (D.STOCK_CATS.includes(c)) D.run('INSERT INTO stock_movement(product_id, change, reason) VALUES ((SELECT id FROM product WHERE sku=?), ?, ?)', sku, stock, 'Opening stock');
    }
    for (const [email, pw, name, org, job, role] of TEST_ACCOUNTS)
      D.run('INSERT INTO customer(email,password_hash,full_name,organization,job_title,role) VALUES (?,?,?,?,?,?)', email,
        bcrypt.hashSync(role === 'admin' ? adminPassword(pw) : pw, 12), name, org, job, role);
    seedSample();
  });
  return true;
}

// ---- SAMPLE activity (is_sample = 1) so the dashboard has something to explain. Labelled everywhere. ----
function seedSample() {
  const r = rnd(20261219);
  const pick = a => a[Math.floor(r() * a.length)];
  const orgs = ['Hurghada Airport', 'Sharm El-Sheikh Airport', 'Aswan Airport', 'Borg El Arab Airport', 'Sphinx Airport', 'Marsa Alam Airport',
    'Amman Airport Authority', 'Riyadh Airports Co.', 'Kuwait Civil Aviation', 'Muscat Airport', 'Jeddah Airport', 'Casablanca Airport'];
  const names = ['Omar Farouk', 'Sara Nabil', 'Karim Saad', 'Dina Yousef', 'Hany Magdy', 'Nour Samir', 'Tarek Fathy', 'Laila Hamed', 'Youssef Adel', 'Rania Fouad', 'Mahmoud Ali', 'Heba Salah'];
  const hash = bcrypt.hashSync('Sample#account-disabled-' + Math.random(), 4); // sample accounts cannot sign in
  const custIds = orgs.map((o, i) => Number(D.run('INSERT INTO customer(email,password_hash,full_name,organization,job_title,is_sample,created_at) VALUES (?,?,?,?,?,1,?)',
    `sample${i + 1}@sample.test`, hash, names[i], o + ' (sample)', pick(['Operations Director', 'Procurement Manager', 'IT Manager', 'Terminal Manager']),
    ago(60 + Math.floor(r() * 40))).lastInsertRowid));
  const products = D.all('SELECT p.id, p.name, p.price, c.slug cat FROM product p JOIN category c ON c.id = p.category_id');
  const byCat = c => products.filter(p => p.cat === c);
  // realistic B2G mix: mostly spare parts and services, a licence now and then, a machine rarely
  const pickItem = () => { const x = r();
    if (x < 0.6) return [pick(byCat('parts')), 1 + Math.floor(r() * 3)];
    if (x < 0.9) return [pick(byCat('services')), 1 + Math.floor(r() * 2)];
    if (x < 0.98) return [pick(byCat('software')), 1];
    return [pick(byCat('machines')), 1]; };
  let orderSeq = 1;
  const statuses = ['PAID', 'PROCESSING', 'SHIPPED', 'INSTALLED', 'INSTALLED', 'PENDING_PAYMENT', 'CANCELLED'];
  // 60 days of visits; 1 in ~25 visitors orders (≈ 4 % conversion)
  for (let day = 59; day >= 0; day--) {
    const visitors = 8 + Math.floor(r() * 8) + (day < 14 ? 3 : 0);
    for (let v = 0; v < visitors; v++) {
      const vid = `sample-${day}-${v}`;
      const at = agoTime(day, r);
      const camp = day < 14 && r() < 0.35 ? 'pilot-launch' : '';
      D.run('INSERT INTO event(visitor_id,type,path,campaign,is_sample,at) VALUES (?,?,?,?,1,?)', vid, 'VISIT', '/', camp, at);
      if (r() < 0.55) { const p = pick(products); D.run('INSERT INTO event(visitor_id,type,path,product_id,campaign,is_sample,at) VALUES (?,?,?,?,?,1,?)', vid, 'VIEW_PRODUCT', '/product', p.id, camp, at); }
      if (r() < (camp ? 0.24 : 0.17)) {
        D.run('INSERT INTO event(visitor_id,type,campaign,is_sample,at) VALUES (?,?,?,1,?)', vid, 'ADD_TO_CART', camp, at);
        if (r() < 0.45) {
          D.run('INSERT INTO event(visitor_id,type,campaign,is_sample,at) VALUES (?,?,?,1,?)', vid, 'CHECKOUT_START', camp, at);
          if (r() < 0.65) {
            const cust = pick(custIds);
            const items = r() < 0.5 ? [pickItem()] : [pickItem(), pickItem()];
            const merged = new Map(); for (const [p, q] of items) merged.set(p.id, { p, q: (merged.get(p.id)?.q || 0) + q });
            const subtotal = [...merged.values()].reduce((s, x) => s + x.p.price * x.q, 0);
            const vat = Math.round(subtotal * 0.14 * 100) / 100;
            const st = day < 3 ? 'PENDING_PAYMENT' : pick(statuses);
            const method = pick(['CARD_TEST', 'BANK_TRANSFER', 'PURCHASE_ORDER', 'CARD_TEST']);
            const no = 'TG-S' + String(orderSeq++).padStart(4, '0');
            const oid = Number(D.run(`INSERT INTO orders(order_no,customer_id,status,delivery_airport,delivery_address,subtotal,vat,total,payment_method,campaign,is_sample,created_at,updated_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?)`, no, cust, st, 'Sample airport', 'Sample address', subtotal, vat, subtotal + vat, method, camp, at, at).lastInsertRowid);
            for (const { p, q } of merged.values()) D.run('INSERT INTO order_item(order_id,product_id,product_name,unit_price,qty,line_total) VALUES (?,?,?,?,?,?)', oid, p.id, p.name, p.price, q, p.price * q);
            const paid = !['PENDING_PAYMENT', 'CANCELLED'].includes(st);
            D.run('INSERT INTO payment(order_id,method,amount,status,provider_ref,created_at,paid_at) VALUES (?,?,?,?,?,?,?)', oid, method, subtotal + vat,
              paid ? 'PAID' : st === 'CANCELLED' ? 'FAILED' : 'PENDING', 'SAMPLE-' + no, at, paid ? at : null);
            D.run('INSERT INTO order_status_history(order_id,status,note,at) VALUES (?,?,?,?)', oid, st, 'Sample data', at);
            // sample hand-off records (CRM / ERP / SCM) so the operations screen is not empty
            D.run('INSERT INTO crm_case(customer_id,order_id,type,subject,status,created_at) VALUES (?,?,?,?,?,?)', cust, oid, paid ? 'ONBOARDING' : 'PAYMENT_FOLLOW_UP',
              (paid ? 'Plan delivery & installation – ' : 'Follow up payment – ') + no + ' (sample)', st === 'INSTALLED' || st === 'CANCELLED' ? 'CLOSED' : paid ? 'IN_PROGRESS' : 'OPEN', at);
            if (paid) {
              D.run("INSERT INTO invoice(order_id,invoice_no,subtotal,vat,total,status,issued_at) VALUES (?,?,?,?,?,'PAID',?)", oid, 'INV-' + no.slice(3), subtotal, vat, subtotal + vat, at);
              D.run('INSERT INTO shipment(order_id,status,eta,created_at) VALUES (?,?,date(?, ?),?)', oid, { PAID: 'PREPARING', PROCESSING: 'PREPARING', SHIPPED: 'IN_TRANSIT', INSTALLED: 'INSTALLED' }[st], at, '+30 days', at);
            }
            D.run('INSERT INTO event(visitor_id,type,campaign,is_sample,at) VALUES (?,?,?,1,?)', vid, 'ORDER', camp, at);
          }
        }
      }
    }
  }
}
function ago(days) { return new Date(Date.now() - days * 864e5).toISOString().slice(0, 19).replace('T', ' '); }
function agoTime(days, r) { return new Date(Date.now() - days * 864e5 - Math.floor(r() * 8 * 3600e3)).toISOString().slice(0, 19).replace('T', ' '); }

module.exports = { seed, TEST_ACCOUNTS };
