const axios = require('axios');
const FormData = require('form-data');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';

async function callGroq(systemPrompt, userPrompt, maxTokens = 600, { jsonMode = false } = {}) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured');
  }

  const configuredModel = process.env.GROQ_MODEL;
  const model = configuredModel === 'llama-3.3-70b-versatile' ? DEFAULT_MODEL : configuredModel || DEFAULT_MODEL;
  const response = await axios.post(
    GROQ_API_URL,
    {
      model,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 110000,
    }
  );

  return response.data.choices?.[0]?.message?.content?.trim() || '';
}

async function transcribeAudio({ buffer, filename, mimeType, language }) {
  if (!process.env.GROQ_API_KEY) throw new Error('GROQ_API_KEY is not configured');
  const form = new FormData();
  form.append('file', buffer, { filename, contentType: mimeType });
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'json');
  if (language) form.append('language', language);
  const response = await axios.post('https://api.groq.com/openai/v1/audio/transcriptions', form, {
    headers: { ...form.getHeaders(), Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    maxBodyLength: 11 * 1024 * 1024,
    timeout: 120000,
  });
  return response.data.text?.trim() || '';
}

module.exports = { callGroq, transcribeAudio };
