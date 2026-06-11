/**
 * Fetches internship listings from the SimplifyJobs open dataset (updated
 * upstream many times per day), normalizes them, and classifies each job by
 * recruiting cycle (fall_winter / spring_summer) and role category
 * (swe / embedded / research / other).
 */

const SOURCE_URL =
  'https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json';

// Embedded / firmware / hardware-adjacent software roles
const EMBEDDED_RE =
  /\b(embedded|firmware|fpga|rtos|bare[\s-]?metal|asic|soc|silicon|microcontroller|mcu|device\s+driver|kernel|bsp|verilog|vhdl|rtl|dsp|avionics|low[\s-]?level)\b/i;

// Research-track roles (research labs, applied science, PhD-targeted)
const RESEARCH_RE =
  /\b(research|researcher|applied\s+scientist|research\s+scientist|ph\.?d|postdoc|fellowship)\b/i;

// General software engineering signals in titles
const SWE_TITLE_RE =
  /\b(software|swe|developer|engineer(ing)?|devops|full[\s-]?stack|back[\s-]?end|backend|front[\s-]?end|frontend|mobile|ios|android|web|cloud|platform|infrastructure|site\s+reliability|sre|machine\s+learning|ml|ai|artificial\s+intelligence|data\s+engineer|data\s+scien|computer\s+vision|nlp|security|cyber|gameplay|graphics|compiler|quant)\b/i;

const SWE_CATEGORIES = new Set([
  'Software',
  'Software Engineering',
  'AI/ML/Data',
  'Data Science, AI & Machine Learning',
  'Quant',
  'Quantitative Finance',
]);

const HARDWARE_CATEGORIES = new Set(['Hardware', 'Hardware Engineering']);

function classifyCategory(title, sourceCategory) {
  const t = title || '';
  if (EMBEDDED_RE.test(t) || HARDWARE_CATEGORIES.has(sourceCategory)) return 'embedded';
  if (RESEARCH_RE.test(t)) return 'research';
  if (SWE_CATEGORIES.has(sourceCategory) || SWE_TITLE_RE.test(t)) return 'swe';
  return 'other';
}

// Terms look like "Fall 2026", "Winter 2027", "Spring 2026", "Summer 2026", "N/A"
function cyclesFromTerms(terms) {
  const cycles = new Set();
  for (const term of terms || []) {
    if (/^(fall|winter)/i.test(term)) cycles.add('fall_winter');
    if (/^(spring|summer)/i.test(term)) cycles.add('spring_summer');
  }
  return [...cycles];
}

function normalize(raw) {
  const jobs = [];
  for (const r of raw) {
    if (!r || r.is_visible === false || !r.url) continue;
    const terms = (r.terms || []).filter((t) => t && t !== 'N/A');
    jobs.push({
      id: r.id,
      company: r.company_name || 'Unknown',
      title: r.title || 'Untitled role',
      url: r.url,
      companyUrl: r.company_url || null,
      locations: r.locations || [],
      terms,
      cycles: cyclesFromTerms(terms),
      category: classifyCategory(r.title, r.category),
      sourceCategory: r.category || null,
      sponsorship: r.sponsorship || null,
      degrees: r.degrees || [],
      active: !!r.active,
      postedAt: (r.date_posted || 0) * 1000,
      updatedAt: (r.date_updated || 0) * 1000,
      source: r.source || 'Simplify',
    });
  }
  // Newest first
  jobs.sort((a, b) => b.postedAt - a.postedAt);
  return jobs;
}

async function fetchListings() {
  const res = await fetch(SOURCE_URL, {
    headers: { 'User-Agent': 'jobright-clone (internship board)' },
  });
  if (!res.ok) throw new Error(`Source fetch failed: HTTP ${res.status}`);
  const raw = await res.json();
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Source returned empty or malformed data');
  }
  return normalize(raw);
}

module.exports = { fetchListings, classifyCategory, cyclesFromTerms, SOURCE_URL };
