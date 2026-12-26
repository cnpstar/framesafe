const SHELL_CACHE = 'framesafe-shell-v4';
const REGISTRY_CACHE = 'framesafe-registry-v4';
const ACTIVE_CACHES = new Set([SHELL_CACHE, REGISTRY_CACHE]);

const STATIC_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/framesafe_mark.jpg',
  '/sample_creator_9x16.jpg',
  '/fonts/jetbrains_mono.ttf',
  '/fonts/space_grotesk.ttf',
];

function isRegistryRequest(url) {
  return (
    url.pathname.endsWith('/profiles/safe-zone-registry.json') ||
    url.pathname.endsWith('/safe-zone-registry.json')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          STATIC_SHELL_URLS.map((assetUrl) =>
            cache.add(new Request(assetUrl, { cache: 'reload' })),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((staleKey) => caches.delete(staleKey)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Network-first with cache fallback for safe-zone registry feeds (including cross-origin GitHub feeds).
  if (isRegistryRequest(url)) {
    event.respondWith(
      caches.open(REGISTRY_CACHE).then(async (cache) => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            await cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ error: 'Offline and no cached safe-zone registry available.' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            },
          );
        }
      }),
    );
    return;
  }

  // Skip unrelated cross-origin requests.
  if (url.origin !== self.location.origin) return;

  // Cache-first with network fallback for same-origin app shell assets.
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;

      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.type === 'basic') {
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        if (request.mode === 'navigate') {
          const fallback = (await cache.match('/index.html')) || (await cache.match('/'));
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      }
    }),
  );
});
