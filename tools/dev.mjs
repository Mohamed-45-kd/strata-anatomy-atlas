// Local preview with the AI endpoint: GEMINI_API_KEY=... node tools/dev.mjs  (then open http://localhost:3000)
// FAKE_AI=1 answers every question with a ready lesson, to test the interface without a key.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname, types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
if (process.env.FAKE_AI) {
  const { SAMPLES } = await import('../lessons.js'); process.env.GEMINI_API_KEY ||= 'fake';
  globalThis.fetch = async (_u, o) => { const q = JSON.parse(o.body).contents[0].parts[0].text; const l = /weather|football score/i.test(q) ? { ok: false, message: 'I teach about the human body. Try asking about a part of it.', title: '', lang: 'en', intro: '', steps: [], quiz: [], followups: [] } : { ...SAMPLES[1], title: 'AI: ' + SAMPLES[1].title, steps: [...SAMPLES[1].steps, { ...SAMPLES[1].steps[0], parts: [{ system: 'bones', name: 'not a real bone', side: 1 }] }] }; await new Promise(r => setTimeout(r, 600)); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(l) }] } }] })); };
}
const { default: ask } = await import('../api/ask.mjs');
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/ask') {
    let body = ''; for await (const c of req) body += c; req.body = body ? JSON.parse(body) : {};
    res.status = c => { res.statusCode = c; return res; }; res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return ask(req, res);
  }
  const path = normalize(join(root, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!path.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try { const b = await readFile(path); res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream'); res.end(b); } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
