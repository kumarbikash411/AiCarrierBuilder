const COMPANIES = [
  { name: 'Cloudflare', board: 'cloudflare' },
  { name: 'Databricks', board: 'databricks' },
  { name: 'Stripe', board: 'stripe' },
  { name: 'Coinbase', board: 'coinbase' },
  { name: 'GitLab', board: 'gitlab' },
  { name: 'MongoDB', board: 'mongodb' },
  { name: 'HubSpot', board: 'hubspotjobs' },
  { name: 'Razorpay', board: 'razorpaysoftwareprivatelimited' },
  { name: 'Monzo', board: 'monzo' },
  { name: 'Deliveroo', board: 'deliveroo' },
];

const IT_ROLE = /\b(software|developer|development|engineer|engineering|devops|sre|reliability|data|machine learning|artificial intelligence|ai|cloud|security|cyber|technical|technology|information technology|qa|quality assurance|product manager|programmer|architect|systems|network|infrastructure|database|IT)\b/i;
const COUNTRY_NAMES = {
  India: /\bindia\b/i,
  US: /\b(united states(?: of america)?|usa|u\.s\.a?\.?|us)\b/i,
  UK: /\b(united kingdom|u\.k\.?|uk|great britain)\b/i,
};
const COUNTRY_LOCATIONS = {
  India: /\b(bengaluru|bangalore|gurugram|gurgaon|hyderabad|mumbai|new delhi|delhi|pune|chennai|noida|kolkata|ahmedabad|jaipur)\b/i,
  US: /\b(san francisco|mountain view|palo alto|new york(?: city)?|seattle|bellevue|chicago|austin|boston|denver|atlanta|dallas|philadelphia|washington(?:,? d\.?c\.?)?|california|texas|virginia|maryland|massachusetts|colorado|illinois|florida)\b|,\s*(?:CA|NY|WA|TX|MA|CO|IL|VA|MD|FL|DC)\b/i,
  UK: /\b(london|england|scotland|wales|northern ireland|cardiff|manchester|edinburgh|bristol|birmingham)\b/i,
};
const OTHER_COUNTRIES = /\b(canada|australia|germany|spain|ireland|france|netherlands|japan|singapore|poland|portugal|brazil|mexico|south africa|new zealand)\b/i;
const CACHE_MS = 5 * 60 * 1000;
let cached;
let inFlight;

function matchesJobCountry(location, country) {
  if (country === 'All') return true;
  if (!COUNTRY_NAMES[country] || typeof location !== 'string') return false;
  return location.split(';').some((part) => {
    if (COUNTRY_NAMES[country].test(part)) return true;
    if (OTHER_COUNTRIES.test(part) || Object.entries(COUNTRY_NAMES).some(([name, pattern]) => name !== country && pattern.test(part))) return false;
    return COUNTRY_LOCATIONS[country].test(part);
  });
}

function validTimestamp(value) {
  return typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
}

function normalizeJobs(company, data) {
  if (!data || !Array.isArray(data.jobs)) throw new Error('Invalid job board response');
  return data.jobs.map((job) => {
    if (!job || !Number.isInteger(job.id) || typeof job.title !== 'string' || typeof job.location?.name !== 'string' || typeof job.absolute_url !== 'string' || !/^https:\/\//i.test(job.absolute_url)) {
      throw new Error('Invalid job board listing');
    }
    return {
      id: `${company.board}:${job.id}`,
      title: job.title,
      company: company.name,
      location: job.location.name,
      url: job.absolute_url,
      publishedAt: validTimestamp(job.first_published),
      updatedAt: validTimestamp(job.updated_at),
      deadline: validTimestamp(job.application_deadline),
    };
  }).filter((job) => IT_ROLE.test(job.title));
}

async function fetchBoard(company, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetchImpl(`https://boards-api.greenhouse.io/v1/boards/${company.board}/jobs`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Job board returned ${response.status}`);
    return normalizeJobs(company, await response.json());
  } finally {
    clearTimeout(timeout);
  }
}

async function loadGlobalJobs({ force = false, fetchImpl = fetch } = {}) {
  if (!force && cached && Date.now() - cached.loadedAt < CACHE_MS) return cached;
  if (inFlight) return inFlight;
  if (force) cached = null;
  inFlight = (async () => {
    const results = await Promise.allSettled(COMPANIES.map((company) => fetchBoard(company, fetchImpl)));
    const jobs = [];
    const unavailable = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') jobs.push(...result.value);
      else unavailable.push(COMPANIES[index].name);
    });
    jobs.sort((a, b) => (Date.parse(b.publishedAt || b.updatedAt) || 0) - (Date.parse(a.publishedAt || a.updatedAt) || 0) || a.id.localeCompare(b.id));
    const result = { jobs, unavailable, loadedAt: Date.now() };
    if (!unavailable.length) cached = result;
    return result;
  })();
  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

module.exports = { COMPANIES, normalizeJobs, loadGlobalJobs, matchesJobCountry };
