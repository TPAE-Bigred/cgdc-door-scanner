// CGDC Door Scanner — service worker.
// Caches the page + jsQR so the scanner opens with no signal at the gate.
// The Apps Script API is never cached: list/sync/check-in calls always hit the
// network (and only run when there IS signal — at the house and back home).

var CACHE = 'cgdc-scanner-v6';
var ASSETS = ['./', './index.html', './jsQR.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = e.request.url;
  // Let the Apps Script API (and any other cross-origin call) go straight to
  // the network — never serve it from cache.
  if (url.indexOf('script.google') !== -1 || url.indexOf('googleusercontent') !== -1) return;

  // Cache-first for our own static assets, so the page opens offline. Fall back
  // to network and cache fresh copies when online.
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (resp) {
        if (e.request.method === 'GET' && resp && resp.status === 200 && resp.type === 'basic') {
          var copy = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return resp;
      }).catch(function () { return hit; });
    })
  );
});
