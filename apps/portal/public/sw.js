/* 羊驼学习机安全离线缓存 Service Worker（双桶隔离，绝不缓存 /api/ 或流式音视频） */
const SHELL_HTML_CACHE = 'star-island-pages-v16';
const STATIC_ASSET_CACHE = 'star-island-assets-v16';
const ACTIVE_CACHES = [SHELL_HTML_CACHE, STATIC_ASSET_CACHE];
const MAX_STATIC_ENTRIES = 160;

const HASHED_ASSET_RE = /^\/(?:english\/|math-paper\/)?assets\/.+/;
const SAFE_STATIC_RE =
  /^\/(?:icon\.svg|icon-192\.png|icon-512\.png|apple-touch-icon\.png|manifest\.webmanifest|english\/(?:favicon\.svg|images\/.+|audio\/.+\.json))$/;
const MEDIA_STREAM_RE = /\.(?:m4a|mp3|mp4|webm|ogg|wav|aac|flac|mov|m3u8)$/i;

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
  if (MEDIA_STREAM_RE.test(url.pathname)) return 'bypass';

  if (request.mode === 'navigate') return 'network-first';
  if (HASHED_ASSET_RE.test(url.pathname) || SAFE_STATIC_RE.test(url.pathname)) {
    return 'cache-first';
  }
  return 'bypass';
}

function resolveShellPath(input) {
  let pathname = '/';
  try {
    const raw =
      typeof input === 'string'
        ? input
        : input && typeof input.url === 'string'
          ? input.url
          : '/';
    pathname = new URL(raw, 'https://star-island.local').pathname;
  } catch {
    return '/';
  }
  if (pathname === '/english' || pathname.startsWith('/english/')) {
    return '/english/';
  }
  if (pathname === '/math-paper' || pathname.startsWith('/math-paper/')) {
    return '/math-paper/';
  }
  return '/';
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

async function prewarmRootShell() {
  try {
    const response = await fetch('/');
    if (response && response.ok && response.type === 'basic') {
      const cache = await caches.open(SHELL_HTML_CACHE);
      await cache.put('/', response.clone());
    }
  } catch {
    // 软预热失败不阻塞 Service Worker 安装
  }
}

async function cleanupOldCaches() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => !ACTIVE_CACHES.includes(name))
      .map((name) => caches.delete(name)),
  );
}

async function handleNavigateRequest(request, event) {
  const shellPath = resolveShellPath(request);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic') {
      const copy = response.clone();
      const writeTask = caches
        .open(SHELL_HTML_CACHE)
        .then((cache) => cache.put(shellPath, copy))
        .catch(() => {});
      if (event && typeof event.waitUntil === 'function') {
        event.waitUntil(writeTask);
      }
    }
    return response;
  } catch {
    const shellCache = await caches.open(SHELL_HTML_CACHE);
    const fallback = await shellCache.match(shellPath, { ignoreSearch: true });
    if (fallback) return fallback;
    return new Response('当前离线，请恢复联网后重试。', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function handleStaticRequest(request, event) {
  const staticCache = await caches.open(STATIC_ASSET_CACHE);
  const cached = await staticCache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    const writeTask = staticCache
      .put(request, copy)
      .then(() => trimCache(STATIC_ASSET_CACHE, MAX_STATIC_ENTRIES))
      .catch(() => {});
    if (event && typeof event.waitUntil === 'function') {
      event.waitUntil(writeTask);
    }
  }
  return response;
}

if (
  typeof self !== 'undefined' &&
  typeof self.addEventListener === 'function'
) {
  self.addEventListener('install', (event) => {
    event.waitUntil(prewarmRootShell());
  });

  self.addEventListener('message', (event) => {
    if (event && event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(cleanupOldCaches().then(() => self.clients.claim()));
  });

  self.addEventListener('fetch', (event) => {
    const strategy = classifyRequest(event.request, self.location.origin);
    if (strategy === 'bypass') return;

    if (strategy === 'network-first') {
      event.respondWith(handleNavigateRequest(event.request, event));
      return;
    }

    if (strategy === 'cache-first') {
      event.respondWith(handleStaticRequest(event.request, event));
    }
  });
}
