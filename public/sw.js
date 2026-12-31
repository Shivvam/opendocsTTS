/* Offline-first service worker (spec §6.5).
 * - Precaches core app shell for offline use after one visit.
 * - Updates activate ONLY after the user accepts (SKIP_WAITING message).
 */
const SHELL_CACHE = 'opendoctts-shell-v2';
const SHELL_ASSETS = [
  '/',
  '/about/',
  '/download/',
  '/privacy/',
  '/licenses/',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.webmanifest',
  '/audio/pcm-processor.js',
  '/models/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('opendoctts-shell-') && k !== SHELL_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Enforce same-origin only (spec §8).
  if (url.origin !== self.location.origin) return;

  // Models are cached explicitly in OPFS / opendoctts-models-v1 after checksum verification.
  if (url.pathname.startsWith('/models/') && url.pathname.endsWith('.gz')) {
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    }),
  );
});
