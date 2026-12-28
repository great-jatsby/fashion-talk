/* Fashion Talk PWA Service Worker (v8)
 * - Network-first for HTML navigations (always fresh deploys, offline shell fallback)
 * - Stale-while-revalidate for static bundles, editorial looks, and brand icons
 * - Strict bypass for /api/*, /embed/*, Convex realtime endpoints, and non-GET requests
 */
const CACHE_NAME = 'fashion-talk-v25-shell';
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/icons/brand-muse-96.webp',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
];
const WARM_THUMB_URLS = [
  '/looks/thumbs/look-01-rain-trench.jpg',
  '/looks/thumbs/look-02-oat-blazer.jpg',
  '/looks/thumbs/look-03-alpine-shell.jpg',
  '/looks/thumbs/look-04-crimson-dress.jpg',
  '/looks/thumbs/look-05-indigo-coat.jpg',
  '/looks/thumbs/look-06-linen-shirt.jpg',
  '/looks/thumbs/look-07-obsidian-leather.jpg',
  '/looks/thumbs/look-08-plum-organza.jpg',
  '/looks/thumbs/look-09-moss-knit.jpg',
  '/looks/thumbs/look-10-silver-puffer.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(PRECACHE_URLS).catch(() => undefined);
        // Gently warm gallery thumbnails in background without blocking install
        Promise.allSettled(WARM_THUMB_URLS.map((u) => cache.add(u))).catch(() => undefined);
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only cache same-origin requests; never touch Convex, fonts, or external APIs
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/embed/')) return;

  // HTML navigations: Network-first with cached shell fallback for offline PWA boot
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.pathname === '/') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', clone)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/').then((cached) => cached || new Response('Offline', { status: 503 }))),
    );
    return;
  }

  // Static assets, editorial looks, and brand icons: Stale-While-Revalidate
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/looks/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/favicon') ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/manifest.webmanifest';

  if (isStaticAsset) {
    const isCodeOrStyle = /\.(?:m?js|css|wasm|map)$/i.test(url.pathname);
    const hasValidMime = (res) => {
      if (!res || !res.ok) return false;
      if (!isCodeOrStyle) return true;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      return !ct.includes('text/html');
    };

    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          const validCached = hasValidMime(cached) ? cached : null;
          if (cached && !validCached) {
            cache.delete(request).catch(() => undefined);
          }
          const networkPromise = fetch(request)
            .then((networkRes) => {
              if (hasValidMime(networkRes)) {
                cache.put(request, networkRes.clone()).catch(() => undefined);
              }
              return networkRes;
            })
            .catch(() => validCached);
          return validCached || networkPromise;
        }),
      ),
    );
  }
});
