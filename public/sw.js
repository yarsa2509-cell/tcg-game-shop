// TIVO v45.5.0 — Clean Network-First SW (Zero Auto-Update + Real OS Push Notifications)
const CACHE = 'tivo-static-v455';
self.addEventListener('install', () => {});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
self.addEventListener('push', (e) => {
  let payload = { title: 'TIVO', body: 'အသိပေးချက်အသစ် ရရှိပါသည်', url: '/' };
  try { if (e.data) payload = { ...payload, ...e.data.json() }; } catch (_) {}
  e.waitUntil(self.registration.showNotification(payload.title || 'TIVO', {
    body: payload.body || '',
    icon: '/assets/images/tivo-logo.png?v=455',
    badge: '/assets/images/tivo-logo.png?v=455',
    tag: 'tivo-notif', renotify: true,
    data: { url: payload.url || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.includes(url) && 'focus' in c) return c.focus(); }
    if (clients.openWindow) return clients.openWindow(url);
  }));
});
