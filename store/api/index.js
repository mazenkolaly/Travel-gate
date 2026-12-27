// Vercel serverless entry: the whole Express store runs as one function.
// The database lives in /tmp and is rebuilt (catalog + test data) when a new instance starts.
// Online settings: secure cookies, real visitor IP behind Vercel's proxy, and no test password for staff
// (set ADMIN_PASSWORD in Vercel → Project → Settings → Environment Variables to sign in to /admin).
const defaults = { TG_DATA_DIR: '/tmp/travelgate-data', TG_PUBLIC: '1', TG_SECURE_COOKIES: '1', TG_TRUST_PROXY: '1' };
for (const [k, v] of Object.entries(defaults)) if (!process.env[k]) process.env[k] = v;
// The team closed the online store: it runs on localhost only. To open it again, set TG_ONLINE=1 in Vercel and redeploy.
module.exports = process.env.TG_ONLINE === '1' ? require('../server.js') : (req, res) => {
  res.statusCode = 503; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Travelgate</title><body style="font:18px Arial;text-align:center;padding:18vh 20px;color:#0f2c4c"><h1>This store is closed</h1><p>The Travelgate store now runs only on the team\u2019s own computer.</p>');
};
