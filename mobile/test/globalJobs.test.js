const test = require('node:test');
const assert = require('node:assert/strict');
const { COMPANIES, normalizeJobs, loadGlobalJobs, matchesJobCountry } = require('../src/services/globalJobs');
const { globalJobDeadlines, globalJobOpenings } = require('../src/utils/jobCalendar');

const company = { name: 'Example', board: 'example' };
const listing = (overrides = {}) => ({
  id: 1, title: 'Software Engineer', location: { name: 'Remote - India' },
  absolute_url: 'https://example.com/job/1', first_published: '2026-03-01T00:30:00Z',
  updated_at: '2026-03-01T01:30:00Z', application_deadline: null, ...overrides,
});

test('normalizes IT jobs and preserves only explicit valid deadlines', () => {
  const jobs = normalizeJobs(company, { jobs: [
    listing({ application_deadline: '2026-03-01T00:30:00Z' }),
    listing({ id: 2, title: 'Senior AI Engineer', application_deadline: 'invalid' }),
    listing({ id: 3, title: 'Account Executive' }),
  ] });
  assert.deepEqual(jobs.map((job) => [job.id, job.deadline]), [
    ['example:1', '2026-03-01T00:30:00Z'], ['example:2', null],
  ]);
  assert.throws(() => normalizeJobs(company, { jobs: [listing({ absolute_url: 'http://example.com' })] }));
  assert.throws(() => normalizeJobs(company, {}));
});

test('global calendar uses local deadline dates and excludes jobs without deadlines', () => {
  const originalTimezone = process.env.TZ;
  try {
    for (const [timezone, expected] of [['America/Los_Angeles', '2026-02-28'], ['Asia/Kolkata', '2026-03-01']]) {
      process.env.TZ = timezone;
      const events = globalJobDeadlines([
        { id: 'without', deadline: null }, { id: 'invalid', deadline: 'bad' },
        { id: 'with', deadline: '2026-03-01T00:30:00Z' },
      ]);
      assert.deepEqual(events.map((event) => [event.id, event.date]), [['with', expected]]);
    }
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('opening dates use the published timestamp, not updates or deadlines', () => {
  const originalTimezone = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const jobs = [
      { id: 'later', publishedAt: '2026-03-02T10:00:00Z' },
      { id: 'without', publishedAt: null, updatedAt: '2026-03-02T10:00:00Z', deadline: '2026-03-03T10:00:00Z' },
      { id: 'first', publishedAt: '2026-03-01T00:30:00Z' },
      { id: 'invalid', publishedAt: 'bad' },
    ];
    assert.deepEqual(globalJobOpenings(jobs).map(({ id, date }) => [id, date]), [
      ['first', '2026-02-28'], ['later', '2026-03-02'],
    ]);
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('country filters match official location text and avoid unrelated locations', () => {
  for (const [location, country] of [
    ['Bengaluru', 'India'], ['Remote - India', 'India'],
    ['San Francisco, California', 'US'], ['Remote, United States', 'US'], ['New York, NY', 'US'],
    ['London', 'UK'], ['Cardiff, London or Remote (UK)', 'UK'],
    ['Bengaluru, India; London, United Kingdom', 'India'],
    ['Bengaluru, India; London, United Kingdom', 'UK'],
  ]) assert.equal(matchesJobCountry(location, country), true, `${location}: ${country}`);
  assert.equal(matchesJobCountry('London, Canada', 'UK'), false);
  assert.equal(matchesJobCountry('Bengaluru, India', 'US'), false);
  assert.equal(matchesJobCountry('Remote', 'India'), false);
  assert.equal(matchesJobCountry('Remote', 'All'), true);
});

test('reports individual source failures without losing other jobs, and retries them', async () => {
  let requests = 0;
  const partialFetch = async (url) => {
    requests++;
    if (url.includes('/stripe/')) return { ok: false, status: 503 };
    return { ok: true, json: async () => ({ jobs: [listing()] }) };
  };
  const first = await loadGlobalJobs({ force: true, fetchImpl: partialFetch });
  assert.deepEqual(first.unavailable, ['Stripe']);
  assert.equal(first.jobs.length, COMPANIES.length - 1);
  const second = await loadGlobalJobs({ fetchImpl: partialFetch });
  assert.deepEqual(second.unavailable, ['Stripe']);
  assert.equal(requests, COMPANIES.length * 2);
});

test('successful requests are shared and cached', async () => {
  let requests = 0;
  const fakeFetch = async () => {
    requests++;
    return { ok: true, json: async () => ({ jobs: [listing()] }) };
  };
  const [first, second] = await Promise.all([
    loadGlobalJobs({ force: true, fetchImpl: fakeFetch }),
    loadGlobalJobs({ force: true, fetchImpl: fakeFetch }),
  ]);
  assert.strictEqual(first, second);
  assert.equal(requests, COMPANIES.length);
  assert.strictEqual(await loadGlobalJobs({ fetchImpl: fakeFetch }), first);
  assert.equal(requests, COMPANIES.length);
});
