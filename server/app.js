/**
 * The Express app + refresh logic, shared by two entry points:
 *  - index.js     — long-running server (local/VPS): timer-based refresh
 *  - ../api/index.js — Vercel serverless function: lazy refresh on request
 */
const express = require('express');
const { fetchListings } = require('./refresh');
const { state, setJobs } = require('./store');

const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

// Single in-flight refresh shared by all callers
let inflight = null;
function refresh(reason) {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      console.log(`[refresh] fetching listings (${reason})...`);
      const jobs = await fetchListings();
      const changed = setJobs(jobs);
      console.log(
        `[refresh] ok: ${jobs.length} jobs, ${jobs.filter((j) => j.active).length} active` +
          (changed ? ' (data changed)' : ' (no change)')
      );
      return { ok: true, changed, total: jobs.length };
    } catch (err) {
      state.lastError = err.message;
      console.error('[refresh] failed:', err.message);
      return { ok: false, error: err.message };
    }
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

const app = express();
app.use(express.json());

// Lazy freshness guard: serverless has no background timer, so check on each
// API hit. Empty store blocks until data arrives; stale store refreshes in
// the background while serving the current data.
app.use('/api', async (_req, _res, next) => {
  if (state.jobs.length === 0) {
    await refresh('cold-start');
  } else if (Date.now() - state.fetchedAt > REFRESH_INTERVAL_MS) {
    refresh('stale'); // fire and forget
  }
  next();
});

function filterJobs(query) {
  const {
    cycle, // fall_winter | spring_summer
    category, // swe | embedded | research | other
    q, // free-text search
    term, // exact term, e.g. "Summer 2026"
    includeInactive, // "true" to include closed listings
    offset = 0,
    limit = 50,
  } = query;

  const needle = (q || '').trim().toLowerCase();
  let jobs = state.jobs;

  if (includeInactive !== 'true') jobs = jobs.filter((j) => j.active);
  if (cycle) jobs = jobs.filter((j) => j.cycles.includes(cycle));
  if (category) jobs = jobs.filter((j) => j.category === category);
  if (term) jobs = jobs.filter((j) => j.terms.includes(term));
  if (needle) {
    jobs = jobs.filter(
      (j) =>
        j.company.toLowerCase().includes(needle) ||
        j.title.toLowerCase().includes(needle) ||
        j.locations.some((l) => l.toLowerCase().includes(needle))
    );
  }

  const total = jobs.length;
  const off = Math.max(0, parseInt(offset, 10) || 0);
  const lim = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  return { total, jobs: jobs.slice(off, off + lim) };
}

function buildMeta() {
  const active = state.jobs.filter((j) => j.active);
  const counts = {
    total: active.length,
    byCycle: { fall_winter: 0, spring_summer: 0 },
    byCategory: { swe: 0, embedded: 0, research: 0, other: 0 },
  };
  const termCounts = {};
  for (const j of active) {
    for (const c of j.cycles) counts.byCycle[c] += 1;
    counts.byCategory[j.category] += 1;
    for (const t of j.terms) termCounts[t] = (termCounts[t] || 0) + 1;
  }
  const terms = Object.entries(termCounts)
    .filter(([, n]) => n >= 5)
    .sort((a, b) => {
      const year = (t) => parseInt(t.match(/\d{4}/)?.[0] || '0', 10);
      const seasonOrder = { Winter: 0, Spring: 1, Summer: 2, Fall: 3 };
      const season = (t) => seasonOrder[t.split(' ')[0]] ?? 9;
      return year(a[0]) - year(b[0]) || season(a[0]) - season(b[0]);
    })
    .map(([term, count]) => ({ term, count }));

  return {
    fetchedAt: state.fetchedAt,
    nextRefreshAt: state.fetchedAt + REFRESH_INTERVAL_MS,
    dataVersion: state.dataVersion,
    lastError: state.lastError,
    counts,
    terms,
  };
}

app.get('/api/jobs', (req, res) => {
  const { total, jobs } = filterJobs(req.query);
  res.json({ total, jobs, dataVersion: state.dataVersion });
});

app.get('/api/meta', (_req, res) => res.json(buildMeta()));

app.post('/api/refresh', async (_req, res) => {
  const result = await refresh('manual');
  res.json({ ...result, meta: buildMeta() });
});

// GET variant for Vercel Cron (cron jobs issue GET requests)
app.get('/api/refresh-cron', async (_req, res) => {
  const result = await refresh('cron');
  res.json(result);
});

module.exports = { app, refresh, buildMeta, REFRESH_INTERVAL_MS };
