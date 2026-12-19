// Vercel serverless entry: the whole Express store runs as one function.
// The database lives in /tmp and is rebuilt (catalog + test data) when a new instance starts.
process.env.TG_DATA_DIR = process.env.TG_DATA_DIR || '/tmp/travelgate-data';
module.exports = require('../server.js');
