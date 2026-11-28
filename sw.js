// Service worker: the app shell works offline (the basemap still needs the network).
const VERSION = '__VERSION__';
const SHELL = `ulichnjak-shell-${VERSION}`;
const DATA = 'ulichnjak-data';
const SHELL_FILES = ['./', 'index.html', 'manifest.webmanifest', 'app/css/app.css', 'app/js/app.js', 'app/js/translit.js',
  'app/vendor/maplibre-gl.js', 'app/vendor/maplibre-gl.css', 'app/vendor/pmtiles.js', 'app/icons/icon.svg', 'app/icons/icon-192.png'];
// The scope of this worker, e.g. /ulichnjak/ or /ulichnjak/preview/<branch>/
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ulichnjak-shell-') && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Branch previews live under <scope>preview/ and must never be served by the production worker
  const rel = url.pathname.slice(SCOPE.length);
  if (rel.startsWith('preview/')) return;
  // pmtiles uses range requests; let the browser handle them directly
  if (e.request.headers.has('range')) return;
  if (rel.startsWith('data/') || rel === 'version.txt') {
    // Data: network first (so new research shows up), cache as fallback
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request)));
  } else {
    // App shell: cache first, falls back to network
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
  }
});
