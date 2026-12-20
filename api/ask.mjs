// POST /api/ask { question, level } -> a lesson the 3D viewer can play.
// Needs GEMINI_API_KEY in the Vercel project settings. GEMINI_MODEL is optional.
import { SCHEMA, prompt, check, LEVELS } from './_lesson.mjs';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const seen = new Map();                       // ip -> recent request times, a light guard against abuse
const LIMIT = 30, WINDOW = 60 * 60 * 1000;

function tooMany(ip) {
  const now = Date.now(), t = (seen.get(ip) || []).filter(x => now - x < WINDOW);
  t.push(now); seen.set(ip, t); return t.length > LIMIT;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'The AI tutor is not set up on this server yet.' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const question = String(body.question || '').trim().slice(0, 300), level = body.level in LEVELS ? body.level : 'school';
  if (question.length < 3) return res.status(400).json({ error: 'Ask a question first.' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'local';
  if (tooMany(ip)) return res.status(429).json({ error: 'Too many questions for now. Try again in a little while.' });

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt(level) }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.4 },
      }),
    });
    if (!r.ok) { console.error('gemini', r.status, await r.text()); return res.status(502).json({ error: 'The AI tutor is busy. Try again in a moment.' }); }
    const j = await r.json(), text = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
    const lesson = check(JSON.parse(text));
    return res.status(200).json({ ...lesson, question, level });
  } catch (e) {
    console.error(e); return res.status(500).json({ error: 'Something went wrong while making the lesson.' });
  }
}
