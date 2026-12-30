// Haelt die App auch ohne Netz bereit. Was eine Versionsnummer traegt, aendert sich nie und kommt sofort aus dem Speicher.
const V = '679d21aed31e', N = 'jarvis-' + V, B = 'bilder-d9617e6e', KERN = ['./', 'start.js?v=' + V, 'app.json?v=' + V, 'schluessel.json', 'manifest.webmanifest', 'symbol-180.png', 'symbol-192.png'], BILDER = ["bilder/erde-nacht.webp", "bilder/erde-sommer.webp", "bilder/erde-winter.webp", "bilder/europa-nacht.webp", "bilder/europa-sommer.webp", "bilder/europa-winter.webp", "bilder/milch.webp", "bilder/mond.webp", "bilder/wolken.webp"];
const frisch = f => new Request(f, { cache: 'reload' }), da = async (k, r) => (await caches.open(k)).match(r, k === B ? { ignoreSearch: true } : undefined);
const merken = async (k, r, a) => { if (a.ok) await (await caches.open(k)).put(r, a.clone()).catch(() => {}); return a; };
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(N)).addAll(KERN.map(frisch)); self.skipWaiting();
  const c = await caches.open(B); for (const f of BILDER) if (!await c.match(f)) await c.add(f).catch(() => {});
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^(jarvis|bilder)-/.test(x) && x !== N && x !== B).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || /(daten|einladung)\.json$/.test(u.pathname)) return;
  const fest = u.pathname.includes('/bilder/') ? B : u.search.startsWith('?v=') ? N : null;
  if (fest) return e.respondWith(da(fest, r).then(x => x || fetch(r).then(a => merken(fest, r, a))));
  if (u.search.startsWith('?t=') && r.mode !== 'navigate') return; // Nachfrage nach einer neuen Fassung: immer aus dem Netz
  const alt = () => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('./')), netz = fetch(r).then(a => merken(N, r, a)); netz.catch(() => {});
  e.respondWith(Promise.race([netz, new Promise(f => setTimeout(f, 1800))]).then(x => x || alt().then(y => y || netz)).catch(() => alt().then(y => y || Response.error())));
});
