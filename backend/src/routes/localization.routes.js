const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const { callGroq } = require('../services/groq.service');

const router = express.Router();
const languages = {
  as: 'Assamese', bn: 'Bengali', brx: 'Bodo', doi: 'Dogri', gu: 'Gujarati', hi: 'Hindi',
  kn: 'Kannada', ks: 'Kashmiri', kok: 'Konkani', mai: 'Maithili', ml: 'Malayalam', mni: 'Manipuri (Meitei)',
  mr: 'Marathi', ne: 'Nepali', or: 'Odia', pa: 'Punjabi', sa: 'Sanskrit', sat: 'Santali',
  sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu',
};
const cache = new Map();
const translationLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const bodySchema = z.object({
  locale: z.string().min(2).max(8),
  texts: z.array(z.string().min(1).max(220)).min(1).max(40),
});

router.post('/translate', translationLimit, async (req, res) => {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Send a supported Indian language and up to 40 short interface labels.' });
  const { locale, texts } = parsed.data;
  const language = languages[locale];
  if (!language) return res.status(400).json({ error: 'This language is not supported.' });
  if (locale === 'en') return res.json({ translations: Object.fromEntries(texts.map((text) => [text, text])) });

  const languageCache = cache.get(locale) || new Map();
  const missing = [...new Set(texts)].filter((text) => !languageCache.has(text));
  if (missing.length) {
    try {
      const prompt = `Translate every English app interface string below into ${language} (${locale}). Use the language's usual local script and natural, respectful wording. Keep AiCarrier, company names, job titles, URLs, email addresses, numbers and placeholders such as {name} unchanged. Do not summarize, omit or add advice. Return exactly a JSON object with a "translations" object whose keys are the exact English source strings and whose values are the translations.\n\n${JSON.stringify(missing)}`;
      const raw = await callGroq('You are a careful Indian-language software interface translator. Return valid JSON only.', prompt, 4000, { jsonMode: true });
      const parsedTranslation = JSON.parse(raw);
      for (const source of missing) {
        const translated = parsedTranslation.translations?.[source];
        if (typeof translated === 'string' && translated.trim()) languageCache.set(source, translated.trim());
      }
      cache.set(locale, languageCache);
    } catch (err) {
      console.error(`Interface translation failed for ${locale}:`, err.message);
      return res.status(503).json({ error: 'Translation is temporarily unavailable. English labels will remain visible.' });
    }
  }
  res.json({ translations: Object.fromEntries(texts.filter((text) => languageCache.has(text)).map((text) => [text, languageCache.get(text)])) });
});

module.exports = router;
