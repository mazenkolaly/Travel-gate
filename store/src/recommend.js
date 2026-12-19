'use strict';
// AI-style product recommendations ("airports that bought this also bought…").
// 1) Market-basket analysis: counts how often two products appear in the same non-cancelled order
//    and scores each pair by lift = P(A and B) / (P(A) × P(B)).
// 2) Business rules fill the gaps: a machine needs installation, maintenance and consumables.
const D = require('./db');

const RULES = {
  'station-a': ['installation-training', 'maintenance-station-a', 'boarding-pass-paper', 'bag-tag-rolls', 'platform-licence'],
  'station-b': ['installation-training', 'maintenance-station-b', 'platform-licence', 'extra-training-day'],
  'pilot-bundle': ['maintenance-station-a', 'maintenance-station-b', 'analytics-module', 'boarding-pass-paper'],
  'platform-licence': ['analytics-module', 'extra-training-day'],
  'maintenance-station-a': ['boarding-pass-paper', 'bag-tag-rolls'], 'maintenance-station-b': ['extra-training-day'],
  'boarding-pass-paper': ['bag-tag-rolls'], 'bag-tag-rolls': ['boarding-pass-paper'],
};

function recommend(productIds, limit = 4) {
  const ids = [...new Set(productIds.map(Number))].filter(Boolean);
  if (!ids.length) return [];
  const orders = D.one("SELECT COUNT(*) n FROM orders WHERE status <> 'CANCELLED'").n || 1;
  const support = Object.fromEntries(D.all(`SELECT i.product_id id, COUNT(DISTINCT i.order_id) n FROM order_item i JOIN orders o ON o.id = i.order_id
    WHERE o.status <> 'CANCELLED' GROUP BY i.product_id`).map(r => [r.id, r.n]));
  const ph = ids.map(() => '?').join(',');
  const pairs = D.all(`SELECT b.product_id other, a.product_id base, COUNT(DISTINCT a.order_id) n FROM order_item a JOIN order_item b ON b.order_id = a.order_id AND b.product_id <> a.product_id
    JOIN orders o ON o.id = a.order_id WHERE o.status <> 'CANCELLED' AND a.product_id IN (${ph}) GROUP BY a.product_id, b.product_id`, ...ids);
  const score = new Map(), why = new Map();
  for (const p of pairs) {
    if (ids.includes(p.other) || p.n < 1) continue;
    const lift = (p.n / orders) / (((support[p.base] || 1) / orders) * ((support[p.other] || 1) / orders));
    const s = p.n * Math.min(lift, 10);
    if (s > (score.get(p.other) || 0)) { score.set(p.other, s); why.set(p.other, `Often ordered together (${p.n} orders)`); }
  }
  const slugs = Object.fromEntries(D.all(`SELECT id, slug FROM product WHERE id IN (${ph})`, ...ids).map(r => [r.id, r.slug]));
  for (const id of ids) for (const [i, slug] of (RULES[slugs[id]] || []).entries()) {
    const r = D.one('SELECT id FROM product WHERE slug = ?', slug);
    if (r && !ids.includes(r.id)) { score.set(r.id, (score.get(r.id) || 0) + 30 - i * 3); if (!why.has(r.id)) why.set(r.id, 'Needed with this product'); }
  }
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const out = [];
  for (const id of ranked) {
    const p = D.one(`SELECT p.id, p.slug, p.name, p.price, p.unit, p.stock, p.image, c.name category, (${D.STOCK_SQL}) tracks_stock FROM product p JOIN category c ON c.id = p.category_id WHERE p.id = ? AND p.active = 1`, id);
    if (p) out.push({ ...p, tracks_stock: !!p.tracks_stock, stock: p.tracks_stock ? p.stock : null, in_stock: p.tracks_stock ? p.stock > 0 : true, reason: why.get(id) });
    if (out.length >= limit) break;
  }
  return out;
}
module.exports = { recommend };
