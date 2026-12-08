/* 星星成长岛安全离线缓存 Service Worker（绝不缓存 /api/ 或 Range 流式音频） */
const CACHE_VERSION = 'star-island-shell-v3';
const MAX_STATIC_ENTRIES = 120;

const HASHED_ASSET_RE = /^\/(?:english\/|math-paper\/)?assets\/.+/;
const SAFE_STATIC_RE = /^\/(?:icon\.svg|icon-192\.png|icon-512\.png|apple-touch-icon\.png|manifest\.webmanifest|english\/(?:favicon\.svg|images\/.+|audio\/.+\.json))$/;

function classifyRequest(request, origin) {
  if (!request || request.method !== 'GET') return 'bypass';
  if (request.headers && request.headers.has('range')) return 'bypass';

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return 'bypass';
  }
  if (url.origin !== origin) return 'bypass';
  if (url.pathname.startsWith('/api/')) return 'bypass';
  if (url.pathname === '/sw.js') return 'bypass';

  if (request.mode === 'navigate') return 'network-first';
  if (HASHED_ASSET_RE.test(url.pathname) || SAFE_STATIC_RE.test(url.pathname)) {
    return 'cache-first';
  }
  return 'bypass';
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i += 1) {
    await cache.delete(keys[i]);
  }
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith('star-island-shell-') && name !== CACHE_VERSION)
              .map((name) => caches.delete(name))
          )
        )
        .then(() => self.clients.claim())
    );
  });

  self.addEventListener('fetch', (event) => {
    const strategy = classifyRequest(event.request, self.location.origin);
    if (strategy === 'bypass') return;

    if (strategy === 'network-first') {
      event.respondWith(
        fetch(event.request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches
                .open(CACHE_VERSION)
                .then((cache) => cache.put(event.request, copy))
                .catch(() => {});
            }
            return response;
          })
          .catch(async () => {
            const cached = await caches.match(event.request);
            if (cached) return cached;
            const fallback = await caches.match('/');
            if (fallback) return fallback;
            return new Response('当前离线，请恢复联网后重试。', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            });
          })
      );
      return;
    }

    if (strategy === 'cache-first') {
      event.respondWith(
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches
                .open(CACHE_VERSION)
                .then((cache) => cache.put(event.request, copy))
                .then(() => trimCache(CACHE_VERSION, MAX_STATIC_ENTRIES))
                .catch(() => {});
            }
            return response;
          });
        })
      );
    }
  });
}
