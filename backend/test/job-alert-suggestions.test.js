const test = require('node:test');
const assert = require('node:assert/strict');

const dbPath = require.resolve('../src/config/db');
let resumes = [];
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    resume: { findMany: async () => resumes },
    jobApplication: { findMany: async () => [] },
  },
};

const { getPersonalizedJobSuggestions } = require('../src/services/jobAlerts.service');

test('job suggestions use a manually created resume when no review exists', async () => {
  resumes = [{ title: 'My resume', content: { personalInfo: { title: 'Java Developer' }, skills: ['Java'] } }];
  const result = await getPersonalizedJobSuggestions('user');
  assert.equal(result.resumeName, 'My resume');
  assert.equal(result.suggestions[0].title, 'Java Developer');
});

test('an analyzed resume takes precedence over an unreviewed one', async () => {
  resumes = [
    { title: 'Unreviewed', content: { personalInfo: { title: 'Tester' } } },
    { title: 'Reviewed', content: { aiReview: { recommendedRoles: [{ title: 'Developer' }] } } },
  ];
  const result = await getPersonalizedJobSuggestions('user');
  assert.equal(result.resumeName, 'Reviewed');
  assert.equal(result.suggestions[0].title, 'Developer');
});
