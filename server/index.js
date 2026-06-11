/**
 * Long-running server entry point (local dev / VPS / Render-style hosts):
 * serves the API + built client and refreshes on a 15-minute timer.
 * (Vercel uses ../api/index.js instead — serverless, lazy refresh.)
 */
const path = require('path');
const fs = require('fs');
const { app, refresh, REFRESH_INTERVAL_MS } = require('./app');
const { state, load } = require('./store');

const PORT = process.env.PORT || 4000;

// Serve the production client build if present
const distDir = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  const express = require('express');
  app.use(express.static(distDir));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

load();
app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
  const stale = Date.now() - state.fetchedAt > REFRESH_INTERVAL_MS;
  if (state.jobs.length === 0 || stale) refresh('startup');
  setInterval(() => refresh('scheduled'), REFRESH_INTERVAL_MS);
});
