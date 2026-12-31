/* 训练日志 · Service Worker
   策略：缓存优先，离线可用；后台静默更新缓存 */

const CACHE = 'fitlog-v2';

const ASSETS = [
  './fitness-tracker.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        // 命中缓存的同时，后台拉取新版本更新缓存
        fetch(event.request).then(res => {
          if (res && res.ok) {
            caches.open(CACHE).then(c => c.put(event.request, res.clone()));
          }
        }).catch(() => {});
        return cached;
      }

      return fetch(event.request).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(event.request, copy));
        }
        return res;
      }).catch(() => caches.match('./fitness-tracker.html'));
    })
  );
});
