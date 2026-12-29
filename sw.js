/* Xl7 service worker — push + lightweight offline shell */
var CACHE = 'xl7-shell-v130';
var PRECACHE = [
  './',
  './index.html',
  './css/app.css?v=130',
  './css/theme.css?v=130',
  './css/msg.css?v=130',
  './css/theme-polish.css?v=130',
  './css/instant.css?v=130',
  './css/polish.css?v=130',
  './css/screens.css?v=130',
  './js/supabase.js?v=130',
  './js/themes.js?v=130',
  './js/push.js?v=130',
  './js/progress.js?v=130',
  './js/call.js?v=130',
  './js/msg.js?v=130',
  './js/app.js?v=130',
  './js/instant-send.js?v=130',
  './js/games.js?v=130',
  './manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(PRECACHE).catch(function () {});
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname === '/' || url.pathname.endsWith('/') || url.pathname.startsWith('/games/')) {
    event.respondWith(
      fetch(req, { cache: 'reload' }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('./index.html'); }); })
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(function (cached) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : '' }; }
  var title = data.title || 'Xl7';
  var body = data.body || 'رسالة جديدة';
  event.waitUntil(self.registration.showNotification(title, {
    body: body,
    dir: 'rtl',
    lang: 'ar',
    tag: data.tag || 'xl7-msg',
    renotify: true,
    data: { url: data.url || '/' }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.location.origin) === 0) { return list[i].focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
