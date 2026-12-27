// Vercel serverless entry: the whole Express store runs as one function.
// The database lives in /tmp and is rebuilt (catalog + test data) when a new instance starts.
// Online settings: secure cookies, real visitor IP behind Vercel's proxy, and no test password for staff
// (set ADMIN_PASSWORD in Vercel → Project → Settings → Environment Variables to sign in to /admin).
const defaults = { TG_DATA_DIR: '/tmp/travelgate-data', TG_PUBLIC: '1', TG_SECURE_COOKIES: '1', TG_TRUST_PROXY: '1' };
for (const [k, v] of Object.entries(defaults)) if (!process.env[k]) process.env[k] = v;
module.exports = require('../server.js');
