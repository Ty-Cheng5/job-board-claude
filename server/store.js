/**
 * In-memory job store with JSON persistence so restarts are warm.
 */
const fs = require('fs');
const path = require('path');

// Vercel's filesystem is read-only except /tmp; /tmp survives warm
// invocations, so it still works as a cold-start cache there.
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'internboard')
  : path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'jobs.json');

const state = {
  jobs: [],
  fetchedAt: 0, // last successful refresh (ms)
  dataVersion: 0, // bumped whenever job data actually changes
  lastError: null,
};

function load() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      state.jobs = saved.jobs || [];
      state.fetchedAt = saved.fetchedAt || 0;
      state.dataVersion = saved.dataVersion || 1;
      console.log(`[store] loaded ${state.jobs.length} jobs from disk cache`);
    }
  } catch (err) {
    console.warn('[store] could not load cache:', err.message);
  }
}

function save() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify({
        jobs: state.jobs,
        fetchedAt: state.fetchedAt,
        dataVersion: state.dataVersion,
      })
    );
  } catch (err) {
    console.warn('[store] could not persist cache:', err.message);
  }
}

function setJobs(jobs) {
  const changed =
    jobs.length !== state.jobs.length ||
    JSON.stringify(jobs.slice(0, 50).map((j) => j.id + j.active)) !==
      JSON.stringify(state.jobs.slice(0, 50).map((j) => j.id + j.active));
  state.jobs = jobs;
  state.fetchedAt = Date.now();
  state.lastError = null;
  if (changed) state.dataVersion += 1;
  save();
  return changed;
}

module.exports = { state, load, setJobs };
