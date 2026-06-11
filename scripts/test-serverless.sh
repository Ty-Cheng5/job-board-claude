#!/usr/bin/env bash
# Simulate the Vercel entry point: VERCEL=1, empty /tmp cache, lazy refresh.
set -e
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
cd "$(dirname "$0")/.."
rm -rf /tmp/internboard
VERCEL=1 PORT=4100 node -e "
const app = require('./api/index.js');
app.listen(4100, async () => {
  console.log('[test] serverless app on :4100, cold start (no cache)...');
  const t0 = Date.now();
  const meta = await (await fetch('http://127.0.0.1:4100/api/meta')).json();
  console.log('[test] cold /api/meta took', Date.now() - t0, 'ms; open roles:', meta.counts.total);
  const t1 = Date.now();
  const jobs = await (await fetch('http://127.0.0.1:4100/api/jobs?cycle=fall_winter&category=research&limit=1')).json();
  console.log('[test] warm filtered query took', Date.now() - t1, 'ms; fall_winter+research total:', jobs.total);
  const fs = require('fs');
  console.log('[test] /tmp cache written:', fs.existsSync('/tmp/internboard/jobs.json'));
  process.exit(0);
});
"
