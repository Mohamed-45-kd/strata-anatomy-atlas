// Checks that a slow or failing main model never holds up the lesson. Run: node tools/ask.test.mjs
import assert from 'node:assert/strict';
process.env.GEMINI_API_KEY = 'test';
const real = setTimeout; globalThis.setTimeout = (f, ms) => real(f, ms / 100);   // 8 s becomes 80 ms
const { default: handler } = await import('../api/ask.mjs');
const lesson = title => ({ ok: true, title, lang: 'en', intro: '', steps: [{ title: 's', text: 't', depth: 1, region: 'Chest', view: 'front', closeup: 'heart', parts: [] }], quiz: [], followups: [] });
async function run(main, backup) {
  const calls = [];
  globalThis.fetch = (url, { signal }) => { const lite = url.includes('lite'), [sec, good] = lite ? backup : main, ok = good === true || (good && calls.filter(c => c === 'backup').length >= good); calls.push(lite ? 'backup' : 'main');
    return new Promise((yes, no) => { const t = setTimeout(() => yes(ok ? Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(lesson(lite ? 'backup' : 'main')) }] } }] }) : new Response('busy', { status: 503 })), sec * 1000); signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }); }); };
  const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }, t = Date.now();
  await handler({ method: 'POST', headers: {}, body: { question: 'How does the heart beat?' } }, res); const sec = (Date.now() - t) / 10; await new Promise(r => real(r, 150));
  return { code: res.code, from: res.body.title, sec, calls: calls.join() };
}
console.log = console.error = () => {};
let r = await run([6, true], [7, true]); assert.deepEqual([r.code, r.from, r.calls], [200, 'main', 'main'], 'a normal answer uses one model');
r = await run([40, true], [7, true]); assert.deepEqual([r.code, r.from], [200, 'backup']); assert.ok(r.sec < 23, 'a stuck main model costs about 15 s, not 42: ' + r.sec);
r = await run([1, false], [7, true]); assert.deepEqual([r.code, r.from], [200, 'backup']); assert.ok(r.sec < 12, 'a failed main model starts the backup at once: ' + r.sec);
r = await run([12, true], [7, true]); assert.deepEqual([r.code, r.from], [200, 'main'], 'the first good lesson wins');
r = await run([15, true], [1, false]); assert.deepEqual([r.code, r.from], [200, 'main'], 'a failed backup does not end the main answer');
r = await run([1, false], [1, 2]); assert.deepEqual([r.code, r.from], [200, 'backup'], 'an overloaded backup is tried three times');
r = await run([1, false], [1, false]); assert.deepEqual([r.code, r.calls], [502, 'main,backup,backup,backup']);
process.stdout.write('ok\n');
