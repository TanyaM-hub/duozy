const CACHE = 'duozy-v9';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './i18n.js',
  './fx.js',
  './app.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './media/hero-hearts.webp',
  './media/gift-3d.webp',
  './media/act-shop.webp',
  './media/act-tasks.webp',
  './media/act-goals.webp',
  './media/act-rewards.webp',
  './media/rew-sushi.webp',
  './media/rew-cinema.webp',
  './media/rew-dinner.webp',
  './media/rew-cozy.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Никогда не кешируем синхронизацию и уведомления
  if (
    url.hostname.endsWith('firebaseio.com') ||
    url.hostname.endsWith('firebasedatabase.app') ||
    url.hostname.endsWith('workers.dev') ||
    url.hostname.endsWith('telegram.org')
  ) {
    return;
  }

  // Код и манифест — сначала сеть, чтобы обновления прилетали сразу
  if (
    url.origin === self.location.origin &&
    (req.mode === 'navigate' || /\.(html|css|js|json)$/.test(url.pathname) || url.pathname.endsWith('/'))
  ) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  // Иконки и шрифты — кеш + фоновое обновление
  if (url.origin === self.location.origin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
