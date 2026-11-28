const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

function stub(modulePath, exports) {
  const id = require.resolve(modulePath);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

let aiResponse = '{"question":"Tell me about Java.","tip":"Use an example."}';
let aiTokens;
let aiPrompt;
let resume = { id: 'resume', userId: 'user', content: {} };
let scored = false;
let alertUpdated = false;
let transcribedAudio;

stub('../src/middleware/auth', { requireAuth: (req, res, next) => { req.userId = 'user'; next(); } });
stub('../src/services/groq.service', {
  callGroq: async (system, prompt, tokens) => { aiPrompt = prompt; aiTokens = tokens; return aiResponse; },
  transcribeAudio: async (audio) => { transcribedAudio = audio; return 'answer'; },
});
stub('../src/config/db', {
  resume: { findUnique: async () => resume },
  user: {
    findUnique: async () => ({ id: 'user', email: 'test@example.com', jobAlertsEmail: false, jobAlertsWhatsapp: false }),
    update: async () => {
      alertUpdated = true;
      return { jobAlertsEmail: false, jobAlertsWhatsapp: false, jobAlertsWhatsappPhone: null };
    },
  },
});
stub('../src/services/jobmatch.service', {
  scoreResumeAgainstJob: async () => { scored = true; return { matchScore: 80 }; },
  generateCoverLetter: async () => 'letter',
});
stub('../src/services/jobAlerts.service', {
  getPersonalizedJobSuggestions: async () => ({ suggestions: [] }),
  sendAlertToUser: async () => ['email'],
});
stub('../src/services/email.service', { isEmailConfigured: () => true });

const app = express();
app.use(express.json());
app.use('/interview', require('../src/routes/interview.routes'));
app.use('/applications', require('../src/routes/applications.routes'));
app.use('/jobmatch', require('../src/routes/jobmatch.routes'));

test('mock interview, alert routing, and pending resume regressions', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, method, body) => fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });

  await t.test('mock start returns a valid question and allows sufficient AI tokens', async () => {
    const response = await request('/interview/mock/start', 'POST', { role: 'Java developer', company: 'Cognizant' });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).question, 'Tell me about Java.');
    assert.ok(aiTokens > 500);
  });

  await t.test('banking and government selections reach the interview prompts', async () => {
    for (const [jobCategory, role, company] of [['Banking', 'Probationary Officer', 'SBI'], ['Government', 'Civil Services', 'UPSC']]) {
      aiResponse = '{"question":"Practice question","tip":"Use an example."}';
      for (const path of ['/interview/mock/start', '/interview/mock/follow-up', '/interview/mock/answer']) {
        const response = await request(path, 'POST', { role, company, jobCategory, question: 'Previous question', answer: 'My answer' });
        assert.equal(response.status, 200);
        assert.ok(aiPrompt.includes(jobCategory));
        assert.ok(aiPrompt.includes(role));
        assert.ok(aiPrompt.includes(company));
      }
    }
  });

  await t.test('invalid categories are rejected', async () => {
    const response = await request('/interview/mock/start', 'POST', { role: 'Developer', jobCategory: 'invalid' });
    assert.equal(response.status, 400);
  });

  await t.test('invalid AI output is reported as an error', async () => {
    aiResponse = '{"tip":"No question"}';
    const response = await request('/interview/mock/start', 'POST', { role: 'Java developer' });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /Could not start/);
  });

  await t.test('iOS and Android M4A recordings reach transcription with the correct MIME type', async () => {
    for (const type of ['audio/x-m4a', 'audio/mp4']) {
      const form = new FormData();
      form.append('audio', new Blob(['sample audio'], { type }), 'answer.m4a');
      form.append('language', 'en');
      const response = await fetch(`${base}/interview/mock/transcribe`, { method: 'POST', body: form });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).transcript, 'answer');
      assert.equal(transcribedAudio.mimeType, 'audio/mp4');
      assert.equal(transcribedAudio.filename, 'answer.m4a');
    }
  });

  await t.test('unsupported uploads are rejected before transcription', async () => {
    const form = new FormData();
    form.append('audio', new Blob(['not audio'], { type: 'text/plain' }), 'answer.txt');
    const response = await fetch(`${base}/interview/mock/transcribe`, { method: 'POST', body: form });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'Unsupported audio format.');
  });

  await t.test('alert preferences do not resolve as an application ID', async () => {
    const response = await request('/applications/alerts', 'PUT', { email: false, whatsapp: false });
    assert.equal(response.status, 200);
    assert.equal(alertUpdated, true);
  });

  await t.test('pending uploaded resumes cannot be scored as empty resumes', async () => {
    resume = { id: 'resume', userId: 'user', content: { pendingAnalysisText: 'resume text' } };
    const response = await request('/jobmatch/score', 'POST', { resumeId: 'resume', jobDescription: 'Java' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Analyze/);
    assert.equal(scored, false);
  });

  await t.test('analyzed resumes can be scored', async () => {
    resume.content.aiReview = {};
    const response = await request('/jobmatch/score', 'POST', { resumeId: 'resume', jobDescription: 'Java' });
    assert.equal(response.status, 200);
    assert.equal(scored, true);
  });
});
