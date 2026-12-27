const SW_VERSION = 'tivo-sw-netfirst-v36';
const ACTIVE_CACHE = 'tivo-app-netfirst-v36';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(ACTIVE_CACHE).then((c) => c.addAll([
      '/manifest.json?v=360',
      '/assets/images/tivo-logo.png?v=360',
      '/assets/images/studio-logo.png?v=360',
      '/assets/images/icon-192.png?v=360',
    ]).catch(() => {})).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== ACTIVE_CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') self.skipWaiting();
  if (msg.type === 'CLEAR_CACHES' || msg.type === 'APPLY_ADMIN_UPDATE') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.skipWaiting())
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, Socket.IO, Uploads, Downloads, Videos, Admin, or Studio!
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/assets/videos/') ||
    /\.(mp4|webm|mov)$/i.test(url.pathname) ||
    url.pathname === '/admin' ||
    url.pathname === '/admin.html' ||
    url.pathname === '/studio' ||
    url.pathname === '/studio.html' ||
    url.pathname.includes('/admin.') ||
    url.pathname.includes('/studio.')
  ) {
    return;
  }

  // NETWORK-FIRST for HTML, JS, CSS so phones ALWAYS display the newest version immediately!
  if (req.mode === 'navigate' || /\.(html|css|js|json)$/i.test(url.pathname) || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(ACTIVE_CACHE).then((c) => c.put(req, clone).catch(() => {}));
        }
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match('/')))
    );
    return;
  }

  // Cache-first only for immutable images/fonts
  if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(ACTIVE_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
            return res;
          });
        })
      )
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'TIVO SHOP',
    body: 'သတိပေးချက်အသစ် ရောက်ရှိပါသည်',
    url: '/',
    tag: 'tivo-general',
    icon: '/assets/images/icon-192.png?v=360',
    badge: '/assets/images/icon-192.png?v=360',
    requireInteraction: true,
    actions: [{ action: 'open', title: 'Open' }],
  };
  try { if (event.data) data = { ...data, ...event.data.json() }; } catch (_) { try { if (event.data) data.body = event.data.text(); } catch (__) {} }
  event.waitUntil(
    self.registration.showNotification(data.title || 'TIVO SHOP', {
      body: data.body || '',
      icon: data.icon || '/assets/images/icon-192.png?v=360',
      badge: data.badge || '/assets/images/icon-192.png?v=360',
      tag: data.tag || 'tivo-general',
      renotify: true,
      requireInteraction: data.requireInteraction !== false,
      silent: false,
      vibrate: [200, 80, 200, 80, 260],
      timestamp: Date.now(),
      data: { url: data.url || '/', externalUrl: data.externalUrl || '' },
      actions: Array.isArray(data.actions) ? data.actions : [{ action: 'open', title: 'Open' }],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification?.data || {};
  const targetUrl = notifData.externalUrl || notifData.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
        if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      }
      const fullUrl = new URL(targetUrl, self.location.origin).href;
      for (const c of clients) { if (c.url === fullUrl && 'focus' in c) return c.focus(); }
      for (const c of clients) {
        if (c.url.startsWith(self.location.origin) && 'focus' in c) {
          if (c.navigate) c.navigate(fullUrl);
          return c.focus();
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(fullUrl) : null;
    })
  );
});
