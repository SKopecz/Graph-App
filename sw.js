// Bei jeder Veröffentlichung CACHE hochzählen, ebenso VERSION in js/app.js.
// Netz zuerst, damit Updates sofort ankommen; offline aus dem Cache.
const CACHE = 'graph-app-v10';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/board.js', 'js/tasks.js', 'js/analysis.js', 'js/grading.js', 'js/geometry.js', 'js/strokes.js', 'js/magnet.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('graph-app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/** Verhindert, dass der Browser die Datei am Service Worker vorbei weiterverwendet. */
function uncached(res) {
  const headers = new Headers(res.headers);
  headers.set('cache-control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // „no-cache“: beim Server nachfragen, statt bis zu 10 Minuten Altes zu zeigen
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
      }
      return uncached(res);
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => (hit ? uncached(hit) : Response.error()))));
});
