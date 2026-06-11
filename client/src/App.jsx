import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CYCLES = [
  { id: '', label: 'All cycles' },
  { id: 'fall_winter', label: '🍂 Fall / Winter' },
  { id: 'spring_summer', label: '🌱 Spring / Summer' },
];

const CATEGORIES = [
  { id: '', label: 'All roles' },
  { id: 'swe', label: 'SWE' },
  { id: 'embedded', label: 'Embedded' },
  { id: 'research', label: 'CS Research' },
];

const CATEGORY_LABELS = {
  swe: 'SWE',
  embedded: 'Embedded',
  research: 'Research',
  other: 'Other',
};

const PAGE_SIZE = 50;
const META_POLL_MS = 60_000;

function timeAgo(ms) {
  if (!ms) return 'unknown';
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function isNew(job) {
  return Date.now() - job.postedAt < 72 * 3600 * 1000;
}

function cycleBadges(cycles) {
  return cycles.map((c) =>
    c === 'fall_winter' ? (
      <span key={c} className="badge cycle-fw">Fall/Winter</span>
    ) : (
      <span key={c} className="badge cycle-ss">Spring/Summer</span>
    )
  );
}

function JobCard({ job }) {
  return (
    <a className="card" href={job.url} target="_blank" rel="noreferrer">
      <div className="card-top">
        <div className="card-main">
          <div className="company-row">
            <span className="company">{job.company}</span>
            {isNew(job) && <span className="badge new">NEW</span>}
            {!job.active && <span className="badge closed">CLOSED</span>}
          </div>
          <div className="title">{job.title}</div>
          <div className="locations">
            {job.locations.slice(0, 3).join(' · ') || 'Location not listed'}
            {job.locations.length > 3 && ` +${job.locations.length - 3} more`}
          </div>
        </div>
        <div className="card-side">
          <span className={`badge cat-${job.category}`}>{CATEGORY_LABELS[job.category]}</span>
          <span className="posted">{timeAgo(job.postedAt)}</span>
        </div>
      </div>
      <div className="card-bottom">
        {cycleBadges(job.cycles)}
        {job.terms.map((t) => (
          <span key={t} className="badge term">{t}</span>
        ))}
        {job.sponsorship && job.sponsorship !== 'Other' && (
          <span className="badge sponsor">{job.sponsorship}</span>
        )}
      </div>
    </a>
  );
}

export default function App() {
  const [cycle, setCycle] = useState('');
  const [category, setCategory] = useState('');
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const dataVersionRef = useRef(0);
  const debounceRef = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search input
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (cycle) p.set('cycle', cycle);
    if (category) p.set('category', category);
    if (term) p.set('term', term);
    if (debouncedSearch) p.set('q', debouncedSearch);
    if (includeInactive) p.set('includeInactive', 'true');
    return p.toString();
  }, [cycle, category, term, debouncedSearch, includeInactive]);

  const fetchJobs = useCallback(
    async (offset = 0, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await fetch(`/api/jobs?${queryString}&offset=${offset}&limit=${PAGE_SIZE}`);
        const data = await res.json();
        dataVersionRef.current = data.dataVersion;
        setTotal(data.total);
        setJobs((prev) => (append ? [...prev, ...data.jobs] : data.jobs));
      } catch {
        setToast('Could not reach the server');
      } finally {
        setLoading(false);
      }
    },
    [queryString]
  );

  const fetchMeta = useCallback(async () => {
    try {
      const res = await fetch('/api/meta');
      const m = await res.json();
      setMeta(m);
      return m;
    } catch {
      return null;
    }
  }, []);

  // Initial + filter-change load
  useEffect(() => {
    fetchJobs(0, false);
  }, [fetchJobs]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  // Live updates: poll meta; when the server's data version changes, refetch
  useEffect(() => {
    const id = setInterval(async () => {
      const m = await fetchMeta();
      if (m && dataVersionRef.current && m.dataVersion !== dataVersionRef.current) {
        await fetchJobs(0, false);
        setToast('Board updated with fresh listings');
        setTimeout(() => setToast(''), 4000);
      }
    }, META_POLL_MS);
    return () => clearInterval(id);
  }, [fetchMeta, fetchJobs]);

  const manualRefresh = async () => {
    setToast('Refreshing from source…');
    try {
      await fetch('/api/refresh', { method: 'POST' });
      await fetchMeta();
      await fetchJobs(0, false);
      setToast('Refreshed');
    } catch {
      setToast('Refresh failed');
    }
    setTimeout(() => setToast(''), 3000);
  };

  const counts = meta?.counts;

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="logo">⬢</span>
            <div>
              <h1>InternBoard</h1>
              <p className="tagline">
                Live internship tracker · SWE, Embedded &amp; CS Research · auto-updates every 15 min
              </p>
            </div>
          </div>
          <div className="header-meta">
            {meta && (
              <span className="updated">
                {counts?.total?.toLocaleString()} open roles · updated {timeAgo(meta.fetchedAt)}
              </span>
            )}
            <button className="refresh-btn" onClick={manualRefresh}>↻ Refresh now</button>
          </div>
        </div>
      </header>

      <div className="controls">
        <div className="tabs">
          {CYCLES.map((c) => (
            <button
              key={c.id}
              className={`tab ${cycle === c.id ? 'active' : ''}`}
              onClick={() => setCycle(c.id)}
            >
              {c.label}
              {counts && c.id && (
                <span className="count">{counts.byCycle[c.id]?.toLocaleString()}</span>
              )}
            </button>
          ))}
        </div>

        <div className="filter-row">
          <div className="chips">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                className={`chip ${c.id ? `chip-${c.id}` : ''} ${category === c.id ? 'active' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
                {counts && c.id && (
                  <span className="count">{counts.byCategory[c.id]?.toLocaleString()}</span>
                )}
              </button>
            ))}
          </div>

          <select className="term-select" value={term} onChange={(e) => setTerm(e.target.value)}>
            <option value="">All terms</option>
            {meta?.terms?.map((t) => (
              <option key={t.term} value={t.term}>
                {t.term} ({t.count})
              </option>
            ))}
          </select>

          <input
            className="search"
            type="search"
            placeholder="Search company, title, or location…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <label className="toggle">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            Include closed
          </label>
        </div>
      </div>

      <main className="results">
        <div className="results-bar">
          {loading ? 'Loading…' : `${total.toLocaleString()} result${total === 1 ? '' : 's'}`}
        </div>

        {!loading && jobs.length === 0 && (
          <div className="empty">No matching internships. Try widening your filters.</div>
        )}

        <div className="cards">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>

        {jobs.length < total && (
          <button className="load-more" onClick={() => fetchJobs(jobs.length, true)}>
            Load more ({(total - jobs.length).toLocaleString()} remaining)
          </button>
        )}
      </main>

      <footer className="footer">
        Data: SimplifyJobs community internship dataset · refreshed automatically by the server
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
