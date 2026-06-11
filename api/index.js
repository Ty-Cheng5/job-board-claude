/**
 * Vercel serverless entry point. Static files come from client/dist (see
 * vercel.json); this function handles /api/* with lazy refresh — the
 * middleware in server/app.js fetches the dataset on cold start and
 * re-fetches in the background once it is older than 15 minutes.
 */
const { app } = require('../server/app');
const { load } = require('../server/store');

load(); // warm from /tmp cache if this instance has served before

module.exports = app;
