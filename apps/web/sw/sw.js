/* global self, caches */
// Service worker: оболонка сайту без мережі та push-сповіщення.
// VERSION і FILES підставляє збірка (vite.config.ts).
const VERSION = '__VERSION__';
const FILES = self.__FILES__;
const CACHE = `ytb-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // API, фото й адмінка — лише з мережі: особисті дані на пристрої не зберігаються.
  if (/^\/(api|media|admin)(\/|$)/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    // Спершу мережа, щоб після деплою була нова версія.
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then((hit) => hit ?? fetch(request)));
  }
});

self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.url, self.location.origin);
  // Лише власний сайт.
  const href = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (windows) => {
      const open = windows.find((client) => !new URL(client.url).pathname.startsWith('/admin'));
      if (!open) return self.clients.openWindow(href);
      await open.focus();
      return open.navigate(href).catch(() => self.clients.openWindow(href));
    }),
  );
});
