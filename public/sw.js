// TIVO v45.3.0 — Clean Network-First Service Worker (Auto-Update Disabled)
const CACHE = 'tivo-static-v453';
self.addEventListener('install', () => {});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
