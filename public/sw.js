/* TCG Game Shop Service Worker — Background Push Notifications (Works even when closed) */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'TCG Game Shop',
    body: 'New update available',
    icon: '/assets/images/tcg-emblem-blue.png',
    badge: '/assets/images/tcg-emblem-blue.png',
    url: '/',
    tag: 'tcg-general',
  };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch (_) {
    if (event.data) data.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || '/assets/images/tcg-emblem-blue.png',
      badge: data.badge || '/assets/images/tcg-emblem-blue.png',
      tag: data.tag || 'tcg-notify',
      renotify: true,
      vibrate: [180, 80, 180],
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
