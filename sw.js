// Service worker: aplikacija radi i bez mreže (osim podloge mape koja se učitava sa interneta).
const VERSION = '__VERSION__';
const SHELL = `ulichnjak-shell-${VERSION}`;
const DATA = 'ulichnjak-data';
const SHELL_FILES = ['./', 'index.html', 'manifest.webmanifest', 'app/css/app.css', 'app/js/app.js', 'app/js/translit.js',
  'app/vendor/maplibre-gl.js', 'app/vendor/maplibre-gl.css', 'app/icons/icon.svg', 'app/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('ulichnjak-shell-') && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/')) {
    // podaci: prvo mreža (da se vide nove ulice), keš kao rezerva
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request)));
  } else {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
  }
});
