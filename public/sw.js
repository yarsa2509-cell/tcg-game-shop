self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = { title: 'TIV4 Gaming Shop', body: 'သတိပေးချက်အသစ် ရောက်ရှိပါသည်', url: '/', tag: 'tiv4' };
  try { if (event.data) data = { ...data, ...event.data.json() }; } catch (_) {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/assets/images/tiv4-logo.svg',
      badge: '/assets/images/tiv4-logo.svg',
      tag: data.tag || 'tiv4',
      renotify: true,
      vibrate: [160, 70, 160],
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if (c.url.includes(url) && 'focus' in c) return c.focus();
      }
      return self.clients.openWindow && self.clients.openWindow(url);
    })
  );
});
