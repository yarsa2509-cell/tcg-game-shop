const SW_VERSION = 'tivo-sw-strict-lock-v420';
const USER_LOCK_CACHE = 'tivo-user-locked-cache';
const STUDIO_LOCK_CACHE = 'tivo-studio-locked-cache';

const USER_PRECACHE = [
  '/',
  '/manifest.json?v=420',
  '/assets/images/tivo-logo.png?v=420',
  '/assets/images/icon-192.png?v=420',
  '/css/user.css?v=420',
  '/js/i18n.js?v=420',
  '/js/config.js?v=420',
  '/js/motion-engine.js?v=420',
];

const STUDIO_PRECACHE = [
  '/studio.html',
  '/manifest-studio.json?v=420',
  '/assets/images/studio-logo.png?v=420',
  '/assets/images/studio-icon-192.png?v=420',
  '/css/studio.css?v=420',
  '/js/studio.js?v=420',
];

function isStudioPath(pathname) {
  return pathname === '/studio' || pathname === '/studio.html' || pathname === '/manifest-studio.json' || pathname.includes('/studio.') || pathname.includes('studio-logo') || pathname.includes('studio-icon');
}

self.addEventListener('install', (event) => {
  // Never force-takeover an already-active SW silently! Only auto-activate on brand-new install.
  if (!self.registration.active) self.skipWaiting();
  event.waitUntil(Promise.all([
    caches.open(USER_LOCK_CACHE).then(async (c) => {
      const existing = await c.match('/');
      if (!existing) await c.addAll(USER_PRECACHE).catch(() => {});
    }).catch(() => {}),
    caches.open(STUDIO_LOCK_CACHE).then(async (c) => {
      const existing = await c.match('/studio.html');
      if (!existing) await c.addAll(STUDIO_PRECACHE).catch(() => {});
    }).catch(() => {}),
  ]));
});

self.addEventListener('activate', (event) => {
  const keep = new Set([USER_LOCK_CACHE, STUDIO_LOCK_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (msg.type === 'APPLY_ADMIN_UPDATE' || msg.type === 'CLEAR_USER_CACHE') {
    event.waitUntil(caches.delete(USER_LOCK_CACHE).then(() => self.skipWaiting()));
    return;
  }
  if (msg.type === 'APPLY_STUDIO_UPDATE' || msg.type === 'CLEAR_STUDIO_CACHE') {
    event.waitUntil(caches.delete(STUDIO_LOCK_CACHE).then(() => self.skipWaiting()));
    return;
  }
  if (msg.type === 'CLEAR_CACHES') {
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

  // Always Network-Only for live APIs, Socket.IO, Uploads, APK Downloads, Videos & Admin Panel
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

  const studioReq = isStudioPath(url.pathname);
  const cacheName = studioReq ? STUDIO_LOCK_CACHE : USER_LOCK_CACHE;
  const forceFresh = url.searchParams.has('reset_cache') || (studioReq ? url.searchParams.has('_supd') : url.searchParams.has('_upd'));
  const cleanPath = url.pathname === '/studio' ? '/studio.html' : url.pathname;
  const cleanKey = new Request(url.origin + cleanPath, { method: 'GET' });

  // STRICT CACHE-FIRST LOCK FOR BOTH USER APP & LIVE STUDIO (ZERO SILENT AUTO-UPDATE!)
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      caches.open(cacheName).then((cache) => {
        if (forceFresh) {
          return fetch(req, { cache: 'no-store' }).then((res) => {
            if (res && res.ok) cache.put(cleanKey, res.clone()).catch(() => {});
            return res;
          }).catch(() => cache.match(cleanKey));
        }
        return cache.match(cleanKey).then((cached) => {
          if (cached) return cached;
          return fetch(req, { cache: 'no-cache' }).then((res) => {
            if (res && res.ok) cache.put(cleanKey, res.clone()).catch(() => {});
            return res;
          }).catch(() => cache.match(studioReq ? '/studio.html' : '/'));
        });
      })
    );
    return;
  }

  if (/\.(css|js|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(cacheName).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached && !forceFresh) return cached;
          return fetch(req, { cache: forceFresh ? 'no-store' : 'default' }).then((res) => {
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
    body: 'New notification received',
    url: '/',
    tag: 'tivo-general',
    icon: '/assets/images/icon-192.png?v=420',
    badge: '/assets/images/icon-192.png?v=420',
    requireInteraction: true,
    actions: [{ action: 'open', title: 'Open' }],
  };
  try { if (event.data) data = { ...data, ...event.data.json() }; } catch (_) { try { if (event.data) data.body = event.data.text(); } catch (__) {} }
  event.waitUntil(
    self.registration.showNotification(data.title || 'TIVO SHOP', {
      body: data.body || '',
      icon: data.icon || '/assets/images/icon-192.png?v=420',
      badge: data.badge || '/assets/images/icon-192.png?v=420',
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
