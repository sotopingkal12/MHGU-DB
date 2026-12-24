const CACHE_NAME = 'mhgu-desk-v14.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
];

const DB_FILES = [
  'armor', 'bow', 'cb', 'db', 'decos', 'gl', 'gs', 'guides', 'ham', 'hbg',
  'hh', 'ig', 'items', 'lan', 'lbg', 'ls', 'mon', 'sa', 'skills', 'sns',
].map((k) => `./data/${k}.gz.bin`);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        // Bypass HTTP disk cache (GitHub Pages max-age=600) so fresh HTML/manifest always win
        await Promise.all(
          CORE_ASSETS.map(async (url) => {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) {
              await cache.put(url, res);
            }
          }),
        );
        // Best-effort warm cache for all 20 compact databases (~1.45 MB total) so Android works 100% offline
        await Promise.allSettled(DB_FILES.map((url) => cache.add(url)));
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

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept sw.js itself so updates always hit the network
  if (url.pathname.endsWith('/sw.js')) return;

  // Network-first for SPA navigation so updates from GitHub Pages appear promptly
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true })),
    );
    return;
  }

  // Never cache-poison JS/CSS requests with HTML fallback
  const isCodeAsset =
    req.destination === 'script' ||
    req.destination === 'style' ||
    /\.(?:js|mjs|css)(?:\?|$)/i.test(url.pathname);

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        // Guard against any previously poisoned HTML cached under a JS/CSS URL
        const ct = (cached.headers.get('content-type') || '').toLowerCase();
        if (!isCodeAsset || !ct.includes('text/html')) {
          return cached;
        }
      }
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (!isCodeAsset || !ct.includes('text/html')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
          }
          return res;
        })
        .catch(() => Response.error());
    }),
  );
});