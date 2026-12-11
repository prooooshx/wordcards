/* 字卡 · 梦角 — Service Worker
 * 只缓存同源静态资源；用户数据在 IndexedDB，不经过这里。
 */
const VERSION = 'm9-1';
const CACHE_PREFIX = 'wordcards-';
const CACHE = `${CACHE_PREFIX}${VERSION}`;
const SCOPE = self.registration.scope;
const APP_SHELL = new URL('./index.html', SCOPE).href;

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/app.js',
  './src/config.js',
  './src/router.js',
  './src/components/icons.js',
  './src/components/avatar.js',
  './src/components/toast.js',
  './src/components/sheet.js',
  './src/components/message.js',
  './src/components/page.js',
  './src/data/card-modules.js',
  './src/data/default-cards.js',
  './src/data/emoji.js',
  './src/data/stickers.js',
  './src/data/tarot.js',
  './src/utils/date.js',
  './src/utils/format.js',
  './src/utils/html.js',
  './src/store/db.js',
  './src/store/backup.js',
  './src/store/backup-logic.js',
  './src/store/contacts.js',
  './src/store/checkins.js',
  './src/store/entries.js',
  './src/store/favorites.js',
  './src/store/letters.js',
  './src/store/media.js',
  './src/store/messages.js',
  './src/store/preferences.js',
  './src/store/repos.js',
  './src/store/seed.js',
  './src/store/storage.js',
  './src/services/letter-engine.js',
  './src/services/letter-logic.js',
  './src/services/pat-logic.js',
  './src/services/reply-engine.js',
  './src/services/reply-logic.js',
  './src/services/sound.js',
  './src/services/tarot-logic.js',
  './src/views/home.js',
  './src/views/cards.js',
  './src/views/settings.js',
  './src/views/contacts.js',
  './src/views/chat.js',
  './src/views/data.js',
  './src/views/mail.js',
  './src/views/group.js',
  './src/views/moments.js',
  './src/views/calendar.js',
  './src/views/anniversary.js',
  './src/views/tarot.js',
  './src/views/favorites.js',
  './src/views/more.js',
  './src/styles/tokens.css',
  './src/styles/base.css',
  './src/styles/components.css',
  './src/styles/views.css',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/splash/splash-1179x2556.png',
  './assets/splash/splash-1170x2532.png',
  './assets/splash/splash-1290x2796.png',
  './assets/splash/splash-1284x2778.png',
  './assets/splash/splash-1242x2688.png',
  './assets/splash/splash-1320x2868.png',
  './assets/splash/splash-1206x2622.png',
  './assets/splash/splash-1125x2436.png',
  './assets/splash/splash-828x1792.png',
  './assets/splash/splash-750x1334.png',
  './assets/splash/splash-1242x2208.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((path) => new URL(path, SCOPE).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => (key.startsWith(CACHE_PREFIX) || key.startsWith('mochi-')) && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(APP_SHELL, copy));
          }
          return response;
        })
        .catch(() => caches.match(APP_SHELL))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(APP_SHELL));
    })
  );
});
