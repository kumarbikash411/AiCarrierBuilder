const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { callGroq } = require('../services/groq.service');

const router = express.Router();
router.use(requireAuth);

router.post('/daily', async (req, res) => {
  try {
    const language = req.body.language === 'hi' ? 'Hindi' : 'English';
    const system = `You create daily current-affairs and bank/govt exam quiz questions. Respond ONLY with valid JSON in this shape: {"questions":[{"id":"1","question":"...","options":["...","...","...","..."],"answer":0,"explanation":"...","topic":"..."}]}.`;
    const prompt = `Create 5 mixed quiz questions for Indian bank, SSC and UPSC aspirants. Use beginner-to-intermediate difficulty. Write the question, options and explanation in ${language}. Answers must be current and accurate.`;
    const raw = await callGroq(system, prompt, 1800, { jsonMode: true });
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    res.status(502).json({ error: 'Could not generate today\'s quiz right now.' });
  }
});

module.exports = router;
