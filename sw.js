/* 训练日志 · Service Worker
   页面走网络优先，保证每次更新后打开即是新版；离线时回退缓存 */

const CACHE = 'fitlog-v14';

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
      /* 新版接管后，把已经打开的旧页面刷新一次，用户无需手动操作 */
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(list => {
        list.forEach(client => {
          try { client.navigate(client.url); } catch (e) {}
        });
      })
      .catch(() => {})
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const req = event.request;

  // 页面本体走「网络优先」，保证更新后刷新即可看到新版本；离线时回退缓存
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req).then(hit => hit || caches.match('./fitness-tracker.html'))
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) {
        // 命中缓存的同时，后台拉取新版本更新缓存
        fetch(req).then(res => {
          if (res && res.ok) {
            caches.open(CACHE).then(c => c.put(req, res.clone()));
          }
        }).catch(() => {});
        return cached;
      }

      return fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./fitness-tracker.html'));
    })
  );
});
