const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/auth');
const { generateInterviewQuestions } = require('../services/interview.service');
const { callGroq, transcribeAudio } = require('../services/groq.service');

const router = express.Router();
router.use(requireAuth);
function logInterviewError(operation, error) {
  console.error(`Mock interview ${operation} failed:`, error.code || error.name, error.response?.status || '');
}

function parseQuestion(raw) {
  const result = JSON.parse(raw);
  if (typeof result.question !== 'string' || !result.question.trim()) {
    throw new Error('AI response did not contain a question');
  }
  return { question: result.question.trim(), tip: typeof result.tip === 'string' ? result.tip : '' };
}

function validateMockCategory(req, res, next) {
  if (req.body.jobCategory != null && !['Private', 'Banking', 'Government'].includes(req.body.jobCategory)) {
    return res.status(400).json({ error: 'Choose a valid job category.' });
  }
  next();
}

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg', 'video/mp4'].includes(file.mimetype)) {
      return callback(new Error('Unsupported audio format.'));
    }
    callback(null, true);
  },
});

router.post('/questions', async (req, res) => {
  try {
    const { jobTitle, jobDescription, experienceLevel, company } = req.body;
    if (!jobTitle) return res.status(400).json({ error: 'jobTitle is required' });

    const result = await generateInterviewQuestions({ jobTitle, jobDescription, experienceLevel, company });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: 'Could not generate interview questions right now.' });
  }
});

router.post('/mock/start', validateMockCategory, async (req, res) => {
  try {
    const { role, round, language, company, jobCategory } = req.body;
    if (!role) return res.status(400).json({ error: 'role is required' });
    const system = 'You are an Indian interview coach. Respond ONLY with valid JSON: {"question":"...","tip":"..."}.';
    const prompt = `Generate one realistic ${round || 'HR'} interview practice question for a ${role} candidate${jobCategory ? ` in the ${jobCategory} job category` : ''}${company ? ` preparing for ${company}` : ''}. Base it on common public hiring patterns for this role and organization or exam body; do not claim it is an actual or guaranteed interview question. Write it in ${language === 'hi' ? 'Hindi' : 'English'}.`;
    const raw = await callGroq(system, prompt, 2048, { jsonMode: true });
    res.json(parseQuestion(raw));
  } catch (err) {
    logInterviewError('start', err);
    res.status(502).json({ error: 'Could not start the mock interview right now.' });
  }
});

router.post('/mock/follow-up', validateMockCategory, async (req, res) => {
  try {
    const { role, company, question, answer, language, jobCategory } = req.body;
    if (!role || !question || !answer) return res.status(400).json({ error: 'role, question and answer are required' });
    const system = 'You are a realistic, supportive interview coach. Return ONLY valid JSON: {"question":"...","tip":"..."}.';
    const prompt = `Candidate role: ${role}\n${jobCategory ? `Job category: ${jobCategory}\n` : ''}${company ? `Target organization or exam body: ${company}\n` : ''}Previous question: ${question}\nCandidate answer: ${answer}\nAsk one concise follow-up question that probes a specific detail in the answer. Do not claim the question is actual or guaranteed to be asked. Write in ${language === 'hi' ? 'Hindi' : 'English'}.`;
    const raw = await callGroq(system, prompt, 2048, { jsonMode: true });
    res.json(parseQuestion(raw));
  } catch (err) {
    logInterviewError('follow-up', err);
    res.status(502).json({ error: 'Could not create a follow-up question right now.' });
  }
});

router.post('/mock/answer', validateMockCategory, async (req, res) => {
  try {
    const { question, answer, role, language, company, jobCategory } = req.body;
    if (!question || !answer) return res.status(400).json({ error: 'question and answer are required' });
    const system = 'You are an interview coach. Respond ONLY with valid JSON: {"score":0,"feedback":["..."],"strongerAnswer":"...","confidenceTip":"..."}.';
    const prompt = `Candidate role: ${role || 'professional'}${jobCategory ? `\nJob category: ${jobCategory}` : ''}${company ? `\nTarget organization or exam body: ${company}` : ''}\nQuestion: ${question}\nCandidate answer: ${answer}\nScore the answer from 0 to 100 and give 3 concise improvements plus a stronger sample answer. Do not add facts to the candidate's experience. Write the feedback in ${language === 'hi' ? 'Hindi' : 'English'}.`;
    const raw = await callGroq(system, prompt, 3072, { jsonMode: true });
    res.json(JSON.parse(raw));
  } catch (err) {
    logInterviewError('answer', err);
    res.status(502).json({ error: 'Could not evaluate the answer right now.' });
  }
});

router.post('/mock/transcribe', (req, res, next) => {
  audioUpload.single('audio')(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.message || 'Audio upload failed.' });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Record an answer first.' });
    const transcript = await transcribeAudio({
      buffer: req.file.buffer,
      filename: req.file.originalname || 'answer.m4a',
      mimeType: req.file.mimetype === 'audio/x-m4a' ? 'audio/mp4' : req.file.mimetype,
      language: req.body.language === 'hi' ? 'hi' : 'en',
    });
    if (!transcript) return res.status(400).json({ error: 'No speech was detected. Please try again.' });
    res.json({ transcript });
  } catch (err) {
    logInterviewError('transcription', err);
    res.status(502).json({ error: 'Could not transcribe the recording right now.' });
  }
});

module.exports = router;
