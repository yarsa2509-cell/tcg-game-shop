const SW_VERSION = 'tivo-sw-netfirst-v600';
const RUNTIME_CACHE = 'tivo-runtime-v600';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== RUNTIME_CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (['APPLY_ADMIN_UPDATE', 'APPLY_STUDIO_UPDATE', 'CLEAR_USER_CACHE', 'CLEAR_STUDIO_CACHE', 'CLEAR_CACHES'].includes(msg.type)) {
    event.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.skipWaiting()));
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/assets/videos/') ||
    /\.(mp4|webm|mov)$/i.test(url.pathname) ||
    url.pathname === '/admin' ||
    url.pathname === '/admin.html' ||
    url.pathname.includes('/admin.')
  ) {
    return;
  }

  // NETWORK-FIRST: Always fetch fresh HTML/JS/CSS from Render when online; fallback to cache only when offline!
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'TIVO SHOP', body: 'New notification', url: '/', tag: 'tivo-general', icon: '/assets/images/icon-192.png?v=500', badge: '/assets/images/icon-192.png?v=500' };
  try { if (event.data) data = { ...data, ...event.data.json() }; } catch (_) {}
  event.waitUntil(
    self.registration.showNotification(data.title || 'TIVO SHOP', {
      body: data.body || '',
      icon: data.icon || '/assets/images/icon-192.png?v=500',
      badge: data.badge || '/assets/images/icon-192.png?v=500',
      tag: data.tag || 'tivo-general',
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 80, 200],
      data: { url: data.url || '/', externalUrl: data.externalUrl || '' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.externalUrl || event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const fullUrl = /^https?:\/\//i.test(targetUrl) ? targetUrl : new URL(targetUrl, self.location.origin).href;
      for (const c of clients) { if (c.url.startsWith(self.location.origin) && 'focus' in c) { if (c.navigate) c.navigate(fullUrl); return c.focus(); } }
      return self.clients.openWindow ? self.clients.openWindow(fullUrl) : null;
    })
  );
});
