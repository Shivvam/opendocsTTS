/* Offline-first service worker (v5).
 *
 * Cache tiers:
 * - SHELL_CACHE  (opendoctts-shell-v5): HTML routes & mutable manifests (network-first, offline fallback).
 * - ASSET_CACHE  (opendoctts-assets-v1): immutable hashed /_next/static/*, /wasm/*, /fonts/*, /icons/*, /audio/* (cache-first).
 * - Model packs (*.gz) stay exclusively in OPFS / opendoctts-models-v1 after SHA-256 verification.
 *
 * Updates activate ONLY after the user accepts (SKIP_WAITING message).
 */
const SHELL_CACHE = 'opendoctts-shell-v5';
const ASSET_CACHE = 'opendoctts-assets-v1';

const SHELL_ASSETS = [
  '/',
  '/help/',
  '/faq/',
  '/compare/',
  '/about/',
  '/download/',
  '/privacy/',
  '/licenses/',
  '/guides/getting-started/',
  '/guides/voice-commands/',
  '/guides/languages/',
  '/guides/offline-setup/',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.webmanifest',
  '/audio/pcm-processor.js',
  '/models/manifest.json',
];

function isImmutableAsset(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/wasm/') ||
    pathname.startsWith('/fonts/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/audio/')
  );
}

async function cacheUrls(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const existing = await cache.match(url);
      if (existing) return;
      const res = await fetch(url, { credentials: 'same-origin' });
      if (res.ok && res.type === 'basic') {
        await cache.put(url, res);
      }
    }),
  );
  return results.filter((r) => r.status === 'fulfilled').length;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      await shell.addAll(SHELL_ASSETS);
      // Warm critical editor/CSS/JS chunks best-effort so the app works offline
      // immediately after the first visit.
      try {
        const res = await fetch('/sw-manifest.json', { cache: 'no-cache' });
        if (res.ok) {
          const manifest = await res.clone().json();
          await shell.put('/sw-manifest.json', res);
          const core = [
            ...(Array.isArray(manifest.editorAssets) ? manifest.editorAssets : []),
            ...(Array.isArray(manifest.offlineFonts) ? manifest.offlineFonts : []),
          ];
          await cacheUrls(ASSET_CACHE, core);
        }
      } catch {
        // Non-fatal: runtime caching still captures visited assets.
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (k) =>
              k.startsWith('opendoctts-shell-') && k !== SHELL_CACHE,
          )
          .map((k) => caches.delete(k)),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'WARM_CACHE' && Array.isArray(data.urls)) {
    const safeUrls = data.urls.filter(
      (u) => typeof u === 'string' && u.startsWith('/') && !u.startsWith('//'),
    );
    event.waitUntil(
      cacheUrls(ASSET_CACHE, safeUrls).then((cachedCount) => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ type: 'WARM_CACHE_DONE', cachedCount });
        }
      }),
    );
  }
});

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res && res.status === 200 && res.type === 'basic') {
      void cache.put(req, res.clone());
    }
    return res;
  } catch {
    const exact = await cache.match(req);
    if (exact) return exact;
    if (fallbackUrl) {
      const fallback = await cache.match(fallbackUrl);
      if (fallback) return fallback;
    }
    return new Response('Offline — this page is not cached yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res && res.status === 200 && res.type === 'basic') {
    void cache.put(req, res.clone());
  }
  return res;
}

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

  // Mutable manifests must stay fresh online while still working offline.
  if (url.pathname === '/models/manifest.json' || url.pathname === '/sw-manifest.json') {
    event.respondWith(networkFirst(req));
    return;
  }

  // HTML navigations: network-first so updates land cleanly, with offline fallback to cache/home.
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirst(req, '/'));
    return;
  }

  // Content-hashed chunks, WASM runtimes, fonts, icons, audio worklet: cache-first forever.
  if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirst(req, ASSET_CACHE));
    return;
  }

  // Everything else same-origin (e.g. Next.js RSC .txt payloads): network-first with cache fallback.
  event.respondWith(networkFirst(req));
});
