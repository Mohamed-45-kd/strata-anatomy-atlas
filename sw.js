// Keeps the whole app on the device, so it opens with no internet.
// Change DATA when you change anything in data/, vendor/ or icons/. Code files refresh by themselves when online.
const DATA = 'strata-data-2', CODE = 'strata-code';
const CODE_FILES = ["./", "index.html", "style.css", "app.js", "viewer.js", "content.js", "lessons.js", "manifest.webmanifest"];
const DATA_FILES = [ "data/arteries.json", "data/atlas.json", "data/bones.json", "data/brain.json", "data/fascia.json", "data/heart.json", "data/joints.json", "data/lymph.json", "data/muscles.json", "data/near.json", "data/nerves.json", "data/organs.json", "data/repro.json", "data/senses.json", "data/skin.json", "data/veins.json", "vendor/OrbitControls.js", "vendor/fonts/alegreya-sans-latin-400-italic.woff2", "vendor/fonts/alegreya-sans-latin-400-normal.woff2", "vendor/fonts/alegreya-sans-latin-500-normal.woff2", "vendor/fonts/alegreya-sans-latin-700-normal.woff2", "vendor/fonts/alegreya-sans-latin-800-normal.woff2", "vendor/meshopt_decoder.js", "vendor/three.core.min.js", "vendor/three.module.min.js", "icons/icon-192.png", "icons/icon-256.png", "icons/icon-512.png" ];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CODE), d = await caches.open(DATA);
  await c.addAll(CODE_FILES.map(u => new Request(u, { cache: 'no-cache' })));
  for (const u of DATA_FILES) if (!(await d.match(u))) await d.add(u);      // one by one, so a slow line can pick up where it stopped
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('strata-') && k !== DATA && k !== CODE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const heavy = /\/(data|vendor|icons)\//.test(u.pathname);
  e.respondWith((async () => {
    const key = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : e.request, saved = await caches.match(key, { ignoreSearch: true });
    if (heavy && saved) return saved;
    const net = fetch(e.request).then(async r => { if (r.ok) (await caches.open(heavy ? DATA : CODE)).put(key, r.clone()); return r; });
    if (!saved) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(r, 2500, saved))]);   // a slow line gets the saved copy
  })());
});
