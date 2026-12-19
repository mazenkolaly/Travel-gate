'use strict';
// Sign-in, sessions, CSRF, input validation and access control.
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const D = require('./db');

const SESSION_HOURS = 8;
const MAX_FAILED = 5, LOCK_MINUTES = 15;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const plusMin = m => new Date(Date.now() + m * 60e3).toISOString().slice(0, 19).replace('T', ' ');

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function setCookie(res, name, value, { maxAge, httpOnly = true } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'SameSite=Lax'];
  if (process.env.TG_SECURE_COOKIES === '1') parts.push('Secure');
  if (httpOnly) parts.push('HttpOnly');
  if (maxAge !== undefined) parts.push('Max-Age=' + maxAge);
  const prev = res.getHeader('Set-Cookie'); const list = prev ? [].concat(prev) : [];
  list.push(parts.filter(Boolean).join('; ')); res.setHeader('Set-Cookie', list);
}

// Every browser gets an anonymous visitor id (for the cart and analytics) and a CSRF token.
function visitor(req, res, next) {
  const c = parseCookies(req);
  let vid = c.tg_vid;
  if (!vid || !/^[a-f0-9]{32}$/.test(vid)) { vid = crypto.randomBytes(16).toString('hex'); setCookie(res, 'tg_vid', vid, { maxAge: 60 * 60 * 24 * 90 }); }
  let csrf = c.tg_csrf;
  if (!csrf || !/^[a-f0-9]{32}$/.test(csrf)) { csrf = crypto.randomBytes(16).toString('hex'); setCookie(res, 'tg_csrf', csrf, { httpOnly: false, maxAge: 60 * 60 * 24 * 90 }); }
  req.visitorId = vid; req.csrf = csrf;
  // Session
  req.user = null;
  if (c.tg_sid) {
    const s = D.one(`SELECT s.token_hash, s.expires_at, u.id, u.email, u.full_name, u.organization, u.role
                     FROM session s JOIN customer u ON u.id = s.customer_id WHERE s.token_hash = ?`, sha(c.tg_sid));
    if (s && s.expires_at > now()) req.user = { id: s.id, email: s.email, full_name: s.full_name, organization: s.organization, role: s.role, tokenHash: s.token_hash };
    else if (s) D.run('DELETE FROM session WHERE token_hash = ?', s.token_hash);
  }
  next();
}

// Double-submit CSRF check for every state-changing API call.
function csrfCheck(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const h = req.get('X-CSRF-Token');
  if (!h || !req.csrf || !crypto.timingSafeEqual(Buffer.from(h.padEnd(32).slice(0, 32)), Buffer.from(req.csrf)))
    return res.status(403).json({ error: 'Security check failed. Refresh the page and try again.' });
  next();
}

function requireLogin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in first.' });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in first.' });
  if (req.user.role !== 'admin') {
    audit(req, 'ACCESS_DENIED', 'Customer account tried to open ' + req.originalUrl);
    return res.status(403).json({ error: 'Only authorized Travelgate staff can open the admin area.' });
  }
  next();
}

async function login(req, res, email, password) {
  const u = D.one('SELECT * FROM customer WHERE email = ? AND is_sample = 0', email);
  const fail = msg => ({ ok: false, error: msg || 'Wrong e-mail or password.' });
  if (!u) { await bcrypt.compare(password, '$2b$12$0000000000000000000000.0000000000000000000000000000000'); return fail(); }
  if (u.locked_until && u.locked_until > now()) return fail(`Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
  const ok = await bcrypt.compare(password, u.password_hash);
  if (!ok) {
    const n = u.failed_attempts + 1;
    D.run('UPDATE customer SET failed_attempts = ?, locked_until = ? WHERE id = ?', n >= MAX_FAILED ? 0 : n, n >= MAX_FAILED ? plusMin(LOCK_MINUTES) : null, u.id);
    audit(req, 'LOGIN_FAILED', u.email, u.id);
    return fail(n >= MAX_FAILED ? `Too many failed attempts. The account is locked for ${LOCK_MINUTES} minutes.` : undefined);
  }
  D.run('UPDATE customer SET failed_attempts = 0, locked_until = NULL WHERE id = ?', u.id);
  startSession(res, u.id);
  // Move the anonymous cart to the customer
  mergeCart(req.visitorId, u.id);
  audit(req, 'LOGIN', u.email, u.id);
  return { ok: true, user: { id: u.id, email: u.email, full_name: u.full_name, organization: u.organization, role: u.role } };
}
function startSession(res, customerId) {
  const token = crypto.randomBytes(32).toString('hex');
  D.run('INSERT INTO session(token_hash, customer_id, csrf, expires_at) VALUES (?,?,?,?)', sha(token), customerId, '-', plusMin(SESSION_HOURS * 60));
  setCookie(res, 'tg_sid', token, { maxAge: SESSION_HOURS * 3600 });
}
function logout(req, res) {
  if (req.user) { D.run('DELETE FROM session WHERE token_hash = ?', req.user.tokenHash); audit(req, 'LOGOUT', req.user.email); }
  setCookie(res, 'tg_sid', '', { maxAge: 0 });
}
function mergeCart(visitorId, customerId) {
  // items saved earlier by this customer (other device) + this browser's items
  const mine = D.all('SELECT * FROM cart_item WHERE customer_id = ? AND visitor_id <> ?', customerId, visitorId);
  for (const it of mine) {
    const here = D.one('SELECT id, qty FROM cart_item WHERE visitor_id = ? AND product_id = ?', visitorId, it.product_id);
    if (here) { D.run('UPDATE cart_item SET qty = ? WHERE id = ?', Math.min(99, here.qty + it.qty), here.id); D.run('DELETE FROM cart_item WHERE id = ?', it.id); }
    else D.run('UPDATE cart_item SET visitor_id = ? WHERE id = ?', visitorId, it.id);
  }
  D.run('UPDATE cart_item SET customer_id = ? WHERE visitor_id = ?', customerId, visitorId);
}

// ---- validation ----
const V = {
  email: s => typeof s === 'string' && s.length <= 120 && /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(s.trim()),
  text: (s, min = 1, max = 120) => typeof s === 'string' && s.trim().length >= min && s.trim().length <= max && !/[<>]/.test(s),
  phone: s => typeof s === 'string' && /^[+\d][\d\s-]{6,19}$/.test(s.trim()),
  int: (n, min, max) => Number.isInteger(n) && n >= min && n <= max,
  num: (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max,
  password: s => {
    if (typeof s !== 'string' || s.length < 10 || s.length > 72) return 'Password must be 10–72 characters.';
    if (!/[a-z]/.test(s) || !/[A-Z]/.test(s) || !/\d/.test(s)) return 'Password must contain upper-case, lower-case letters and a number.';
    return '';
  },
};

function audit(req, action, details = '', customerId) {
  D.run('INSERT INTO audit_log(customer_id, action, details, ip) VALUES (?,?,?,?)', customerId ?? req.user?.id ?? null, action, String(details).slice(0, 300), (req.ip || '').slice(0, 45));
}

// Very small in-memory rate limit for sign-in / registration
const hits = new Map();
function rateLimit(max, windowMs) {
  return (req, res, next) => {
    const key = req.ip + req.path; const t = Date.now();
    const arr = (hits.get(key) || []).filter(x => t - x < windowMs); arr.push(t); hits.set(key, arr);
    if (arr.length > max) return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
    next();
  };
}

module.exports = { visitor, csrfCheck, requireLogin, requireAdmin, login, logout, startSession, mergeCart, V, audit, rateLimit, sha, now };
