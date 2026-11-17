/* Kokpit servis çalışanı (2026-12-11). Önce ağ, yoksa son kopya: güncel veri hep önce
   denenir; bağlantı yokken son şifreli kopya açılır. Yalnız bu sitenin kendi dosyaları
   saklanır; başka adrese hiç dokunmaz. Sürüm: a1c6128f29 */
var KAP = 'kokpit-a1c6128f29';
var CEKIRDEK = ['./', 'index.html', 'stil.css', 'app.js?v=a1c6128f29', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-180.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(KAP).then(function (c) { return c.addAll(CEKIRDEK); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k.indexOf('kokpit-') === 0 && k !== KAP; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf(new URL('./', self.registration.scope).pathname) !== 0) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(function (r) {
    if (r.ok) { var k = r.clone(); caches.open(KAP).then(function (c) { c.put(e.request, k); }); }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: false }).then(function (r) { return r || caches.match('./'); });
  }));
});
