const SW_VERSION = 'tivo-sw-admin-gated-v1';
const FROZEN_CACHE = 'tivo-app-frozen-v1';
const PRECACHE_URLS = [
  '/',
  '/manifest.json?v=251',
  '/assets/images/tivo-logo.png?v=251',
  '/assets/images/icon-192.png?v=251',
  '/assets/images/icon-512.png?v=251',
  '/css/user.css?v=251',
  '/js/i18n.js?v=251',
  '/js/config.js?v=251',
  '/js/motion-engine.js?v=251',
];

self.addEventListener('install', (event) => {
  if (!self.registration.active) {
    self.skipWaiting();
  }
  event.waitUntil(
    caches.open(FROZEN_CACHE).then((c) => c.addAll(PRECACHE_URLS).catch(() => {})).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== FROZEN_CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (msg.type === 'CLEAR_CACHES' || msg.type === 'APPLY_ADMIN_UPDATE') {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.skipWaiting())
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Always live Network-Only for API, Socket.IO, APK downloads & Admin Panel
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname === '/admin' ||
    url.pathname === '/admin.html' ||
    url.pathname.includes('/admin.')
  ) {
    return;
  }

  // Only bypass frozen snapshot when user explicitly clicks Admin Update (?_upd=...)
  const forceFresh = url.searchParams.has('_upd');
  const cleanKey = new Request(url.origin + url.pathname, { method: 'GET' });

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      caches.open(FROZEN_CACHE).then((cache) => {
        if (forceFresh) {
          return fetch(req, { cache: 'no-store' }).then((res) => {
            if (res && res.ok) cache.put(cleanKey, res.clone()).catch(() => {});
            return res;
          }).catch(() => cache.match(cleanKey).then((c) => c || cache.match('/')));
        }
        return cache.match(cleanKey).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(cleanKey, res.clone()).catch(() => {});
            return res;
          }).catch(() => cache.match('/'));
        });
      })
    );
    return;
  }

  // Strict Cache-First for CSS/JS/Images (no silent background auto-update)
  const isStaticAsset = /\.(css|js|png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname);
  if (isStaticAsset) {
    event.respondWith(
      caches.open(FROZEN_CACHE).then((cache) =>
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
    icon: '/assets/images/icon-192.png?v=251',
    badge: '/assets/images/icon-192.png?v=251',
    requireInteraction: true,
    actions: [{ action: 'open', title: 'Open' }],
  };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (_) {
    try { if (event.data) data.body = event.data.text(); } catch (__) {}
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'TIVO SHOP', {
      body: data.body || '',
      icon: data.icon || '/assets/images/icon-192.png?v=251',
      badge: data.badge || '/assets/images/icon-192.png?v=251',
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
      for (const c of clients) {
        if (c.url === fullUrl && 'focus' in c) return c.focus();
      }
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
