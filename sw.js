/* Smart IE - aplikasi tetap terbuka tanpa sinyal. Data API tidak pernah disimpan di sini. */
var VERSI = 'smartie-f4eb2d7ae1';
var BERKAS = ["./", "css/app.css", "img/ikon-192.png", "img/ikon-512.png", "index.html", "js/api.js", "js/app.js", "js/bahasa-cn-vn.js", "js/config.js", "js/hak-cipta.js", "lib/chart.js", "lib/exceljs.js", "lib/html2canvas.js", "lib/jspdf.js", "lib/lucide.js", "lib/xlsx.js", "manifest.json"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(BERKAS.map(function (u) { return new Request(u, { cache: 'reload' }); })); }));
});
self.addEventListener('message', function (e) { if (e.data === 'PAKAI') self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('smartie-') === 0 && k !== VERSI && k !== 'smartie-font'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open('smartie-font').then(function (c) { return c.match(q).then(function (r) { return r || fetch(q).then(function (n) { if (n.ok) c.put(q, n.clone()); return n; }); }); }));
    return;
  }
  if (u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0) return;
  if (/\/js\/config\.js$/.test(u.pathname)) {   // alamat server: jaringan dulu (maks. 2,5 detik), cadangan dari perangkat
    e.respondWith(caches.open(VERSI).then(function (c) {
      var net = fetch(q, { cache: 'no-cache' }).then(function (n) { if (n.ok) c.put('js/config.js', n.clone()); return n; });
      var batas = new Promise(function (ok) { setTimeout(function () { c.match('js/config.js').then(function (r) { if (r) ok(r); }); }, 2500); });
      return Promise.race([net, batas]).catch(function () { return c.match('js/config.js'); });
    }));
    return;
  }
  e.respondWith(caches.open(VERSI).then(function (c) { return c.match(q.mode === 'navigate' ? 'index.html' : q, { ignoreSearch: true }).then(function (r) { return r || fetch(q); }); }));
});
