// POST /api/ask { question, level } -> a lesson the 3D viewer can play.
// Needs GEMINI_API_KEY in the Vercel project settings. GEMINI_MODEL and GEMINI_FALLBACK are optional.
import { SCHEMA, prompt, check, LEVELS } from './_lesson.mjs';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const FALLBACK = process.env.GEMINI_FALLBACK || 'gemini-3.5-flash-lite';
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

  // If the main model has not answered after 8 s, or fails sooner, a faster model starts beside it and the first good lesson wins.
  // Overload errors usually pass in seconds, so the faster model gets three tries.
  // Every answer comes back well inside the 60 s limit set in vercel.json.
  const start = Date.now(), stop = new AbortController();
  const lessonFrom = async (model, ms) => {
    try {
      const lesson = check(JSON.parse(await gemini(key, model, level, question, ms, stop.signal)));
      console.log('gemini', model, 'ok', Date.now() - start, 'ms');
      return lesson;
    } catch (e) {
      console.error('gemini', model, 'failed after', Date.now() - start, 'ms:', e.message);
      throw e;
    }
  };
  const pause = ms => new Promise(r => setTimeout(r, ms)), main = lessonFrom(MODEL, 45000);
  const backup = (async () => {
    await Promise.race([main.catch(() => {}), pause(8000)]);
    for (let left = 2; ; left--) {
      stop.signal.throwIfAborted();
      try { return await lessonFrom(FALLBACK, 12000); } catch (e) { if (!left) throw e; }
      await pause(2000);
    }
  })();
  try {
    const lesson = await Promise.any([main, backup]);
    stop.abort();
    return res.status(200).json({ ...lesson, question, level });
  } catch { /* both models failed, and both reasons are logged above */ }
  return res.status(502).json({ error: 'The AI tutor is busy. Try again in a moment.' });
}

// One call to Gemini. Thinking is kept low: a lesson needs care with names, not long reasoning,
// and the default level made answers take minutes. If a model refuses the thinking setting, ask again without it.
async function gemini(key, model, level, question, ms, stop) {
  const until = Date.now() + ms;
  for (const thinking of [true, false]) {
    const left = until - Date.now();
    if (left < 3000) throw new Error('out of time');
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.any([AbortSignal.timeout(left), stop]),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt(level) }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.4, ...(thinking && { thinkingConfig: { thinkingLevel: 'low' } }) },
      }),
    });
    if (r.ok) {
      const j = await r.json(), text = j.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('');
      if (!text) throw new Error('empty answer, finish reason ' + j.candidates?.[0]?.finishReason);
      return text;
    }
    const detail = (await r.text()).slice(0, 300);
    if (!(thinking && r.status === 400 && /think/i.test(detail))) throw new Error(`HTTP ${r.status} ${detail}`);
  }
}
