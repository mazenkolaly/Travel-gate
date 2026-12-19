'use strict';
// Travelgate E-Business store – database (SQLite, built into Node.js 22+)
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

let db;

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS category (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT
);

CREATE TABLE IF NOT EXISTS product (
  id INTEGER PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES category(id),
  short_desc TEXT NOT NULL,
  description TEXT NOT NULL,
  specs TEXT NOT NULL DEFAULT '[]',          -- JSON list of [label, value]
  price REAL NOT NULL CHECK (price >= 0),    -- EGP, before VAT
  unit TEXT NOT NULL DEFAULT 'unit',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  lead_time_days INTEGER NOT NULL DEFAULT 30,
  supplier TEXT NOT NULL DEFAULT 'Travelgate Assembly – Cairo',
  image TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customer (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  organization TEXT NOT NULL,
  job_title TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Egypt',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS session (
  token_hash TEXT PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cart kept on the server, keyed by the visitor cookie (and moved to the customer at sign-in)
CREATE TABLE IF NOT EXISTS cart_item (
  id INTEGER PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  customer_id INTEGER REFERENCES customer(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty > 0),
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (visitor_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  order_no TEXT UNIQUE NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customer(id),
  status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (status IN ('PENDING_PAYMENT','PAID','PROCESSING','SHIPPED','INSTALLED','CANCELLED')),
  delivery_airport TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  po_number TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  subtotal REAL NOT NULL, vat REAL NOT NULL, total REAL NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('CARD_TEST','BANK_TRANSFER','PURCHASE_ORDER')),
  campaign TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_item (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES product(id),
  product_name TEXT NOT NULL, unit_price REAL NOT NULL, qty INTEGER NOT NULL CHECK (qty > 0), line_total REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS payment (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','FAILED','REFUNDED')),
  provider TEXT NOT NULL DEFAULT 'Travelgate test gateway',
  provider_ref TEXT NOT NULL DEFAULT '',
  card_last4 TEXT NOT NULL DEFAULT '',
  test_mode INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', by_customer_id INTEGER,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- CRM: customer & support history
CREATE TABLE IF NOT EXISTS crm_case (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customer(id),
  order_id INTEGER REFERENCES orders(id),
  type TEXT NOT NULL,            -- ONBOARDING, SUPPORT, PAYMENT_FOLLOW_UP, ENQUIRY
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','CLOSED')),
  owner TEXT NOT NULL DEFAULT 'Customer Success team',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ERP: finance records
CREATE TABLE IF NOT EXISTS invoice (
  id INTEGER PRIMARY KEY,
  order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id),
  invoice_no TEXT UNIQUE NOT NULL,
  subtotal REAL NOT NULL, vat REAL NOT NULL, total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED','PAID','VOID')),
  issued_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- SCM: stock movements and delivery
CREATE TABLE IF NOT EXISTS stock_movement (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES product(id),
  change INTEGER NOT NULL, reason TEXT NOT NULL, order_id INTEGER REFERENCES orders(id),
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS shipment (
  id INTEGER PRIMARY KEY,
  order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id),
  carrier TEXT NOT NULL DEFAULT 'Travelgate field logistics',
  status TEXT NOT NULL DEFAULT 'PREPARING' CHECK (status IN ('PREPARING','IN_TRANSIT','DELIVERED','INSTALLED','CANCELLED')),
  eta TEXT NOT NULL,
  installer_team TEXT NOT NULL DEFAULT 'Field team 1',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Analytics: what visitors do (no personal data, only a random visitor id)
CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('VISIT','VIEW_PRODUCT','ADD_TO_CART','CHECKOUT_START','ORDER')),
  path TEXT NOT NULL DEFAULT '',
  product_id INTEGER,
  campaign TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_event_at ON event(at);
CREATE INDEX IF NOT EXISTS ix_event_visitor ON event(visitor_id);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER, action TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

function open(dataDir, { reset = false } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'store.db');
  if (reset) for (const f of [file, file + '-wal', file + '-shm']) { try { fs.unlinkSync(f); } catch {} }
  db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}
function get() { return db; }

// Small helpers
const one = (sql, ...p) => db.prepare(sql).get(...p);
const all = (sql, ...p) => db.prepare(sql).all(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);
function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Only physical goods have stock: machines and consumables (category slug "parts"). Services and software licences are never "out of stock".
const STOCK_CATS = ['machines', 'parts'];
const STOCK_SQL = "c.slug IN ('machines','parts')";
const tracksStock = productId => !!one(`SELECT 1 x FROM product p JOIN category c ON c.id = p.category_id WHERE p.id = ? AND ${STOCK_SQL}`, productId);

module.exports = { open, get, one, all, run, tx, STOCK_CATS, STOCK_SQL, tracksStock };
