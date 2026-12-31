/* Smart IE - penghubung situs GitHub Pages ke Google Apps Script (API /exec) + penyimpanan data di perangkat.
 * Dimuat sebelum app.js. Menyediakan google.script.run tiruan sehingga app.js sama dengan versi di Apps Script. */
(function () {
  'use strict';
  var URL_API = String((window.SMARTIE_CONFIG || {}).API_URL || '').trim();
  var SIAP = /^https:\/\/script\.google\.com\/(a\/macros\/[^\/]+|macros)\/s\/[\w-]+\/exec$/.test(URL_API) || /^http:\/\/(localhost|127\.0\.0\.1)[:\/]/.test(URL_API);
  var BACA = /^(checkSession|get[A-Z]\w*|spmRunGet|spmRunDates|rwGetConfig|\w+Init)$/;   // boleh diulang otomatis
  var jeda = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };

  /* ---------- panggilan server ---------- */
  function kirim(fn, args, rid, coba) {
    var bolehUlang = coba < 2 && (rid || BACA.test(fn));
    return fetch(URL_API, {
      method: 'POST', redirect: 'follow', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // tanpa preflight CORS
      body: JSON.stringify({ fn: fn, args: args, rid: rid || undefined })
    }).then(function (r) { return r.text(); }, function () { throw new Error('NetworkError: tidak dapat terhubung ke server.'); })
      .then(function (t) {
        var o = null;
        try { o = JSON.parse(t); } catch (e) {}
        if (!o || o.ok === undefined) {
          var er = new Error('Server Google sedang sibuk atau akses deployment bukan "Siapa saja". Coba lagi sebentar.');
          er.bukanJson = true; throw er;
        }
        if (!o.ok) throw new Error(o.message || 'Server menolak permintaan.');
        W.ms = o.ms; W.v = o.v;
        return o.r;
      })
      .catch(function (err) {
        if (bolehUlang && (err.bukanJson || /NetworkError/.test(err.message)) && navigator.onLine !== false) return jeda(700 * (coba + 1)).then(function () { return kirim(fn, args, rid, coba + 1); });
        throw err;
      });
  }
  function jalan(fn, args) {
    if (!SIAP) return Promise.reject(new Error('Alamat server belum diisi. Buka js/config.js lalu isi API_URL dengan URL /exec.'));
    var rid = W.ridBerikut; W.ridBerikut = null;
    if (!BACA.test(fn) && !/^(login|logout|masuk|catatLogin)$/.test(fn)) { W.nTulis++; W.kotor = true; }
    return kirim(fn, args, rid, 0);
  }
  function runner(ok, gagal) {
    return new Proxy({}, { get: function (_, nama) {
      if (nama === 'withSuccessHandler') return function (f) { return runner(f, gagal); };
      if (nama === 'withFailureHandler') return function (f) { return runner(ok, f); };
      return function () { jalan(nama, JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments)))).then(function (r) { if (ok) ok(r); }, function (e) { if (gagal) gagal(e); }); };
    } });
  }
  window.google = { script: { run: runner(null, null) } };

  /* ---------- penyimpanan di perangkat (IndexedDB, tanpa batas 5 MB localStorage) ---------- */
  var dbP = null;
  function idb() {
    return dbP || (dbP = new Promise(function (ok, no) {
      var q = indexedDB.open('smartie', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('kv'); };
      q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); };
    }));
  }
  function ambil(k) { return idb().then(function (d) { return new Promise(function (ok, no) { var r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }).catch(function () { return undefined; }); }
  function taruh(o) { return idb().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('kv', 'readwrite'), s = t.objectStore('kv'); Object.keys(o).forEach(function (k) { s.put(o[k], k); }); t.oncomplete = function () { ok(); }; t.onerror = function () { no(t.error); }; }); }).catch(function (e) { console.warn('penyimpanan perangkat', e); }); }

  var TABEL = ['lines', 'processes', 'layout', 'raw', 'mutasi', 'styles', 'mesin', 'ctreport', 'supStyles', 'supProcesses', 'supRaw', 'supMp'];
  var asli = {}, snapT = null, snapDb = null;   // asli[tabel] = { v: versi, j: JSON dari server }
  var W = window.SMARTIE_WEB = {
    siap: SIAP, ridBerikut: null, nTulis: 0, kotor: false, adaSnap: false, ms: 0, v: '',
    /** Versi tabel yang sudah ada di perangkat; server hanya mengirim tabel yang berbeda */
    punya: function () { var o = {}; Object.keys(asli).forEach(function (k) { o[k] = asli[k].v; }); return o; },
    /** Gabungkan balasan server dengan tabel yang tersimpan -> data lengkap. sama = true bila tidak ada tabel yang berubah */
    gabung: function (d) {
      if (!d || !d.ver) return { db: d, sama: false };
      var out = { users: d.users, supDepts: d.supDepts, settings: d.settings }, tulis = {}, baru = 0;
      Object.keys(d.ver).forEach(function (k) {
        if (d[k]) { asli[k] = { v: d.ver[k], j: JSON.stringify(d[k]) }; tulis['t_' + k] = asli[k]; out[k] = d[k]; baru++; }
      });
      if (baru) taruh(tulis);
      var sama = !baru && W.adaSnap && !W.kotor;
      if (!sama) (d.sama || []).forEach(function (k) { out[k] = JSON.parse(asli[k].j); });
      return { db: out, sama: sama };
    },
    simpan: function (db) {
      snapDb = db; clearTimeout(snapT);
      snapT = setTimeout(W.simpanSekarang, 400);
    },
    simpanSekarang: function () { clearTimeout(snapT); if (!snapDb) return; var x = snapDb; snapDb = null; W.adaSnap = true; taruh({ snap: JSON.stringify(x), kotor: W.kotor, akun: { users: x.users, supDepts: x.supDepts } }); },
    /** Daftar user terbaru, disimpan walau tabel lain tidak berubah (role & menu benar saat aplikasi dibuka lagi) */
    simpanAkun: function (users, supDepts) { taruh({ akun: { users: users, supDepts: supDepts } }); },
    /** Semua tabel sudah pernah diunduh ke perangkat ini? */
    lengkap: function () { return TABEL.every(function (k) { return asli[k]; }); },
    /** Susun data dari tabel server yang tersimpan di perangkat */
    susun: function (lain) {
      var o = lain || {}; TABEL.forEach(function (k) { o[k] = asli[k] ? JSON.parse(asli[k].j) : []; });
      W.adaSnap = true; W.kotor = false;
      return o;
    },
    /** Perangkat baru: unduh tabel dalam beberapa permintaan sekaligus */
    unduh: function (token, kabar) {
      var grup = [['lines', 'layout', 'mutasi', 'styles', 'mesin', 'ctreport', 'supStyles', 'supMp', 'supDepts'], ['processes'], ['raw'], ['supRaw'], ['supProcesses']];
      grup = grup.filter(function (g) { return g.length > 1 || !asli[g[0]]; });
      var n = 0, hasil = {}; kabar(0, grup.length);
      return Promise.all(grup.map(function (g) {
        return jalan('getTabel', [token, g]).then(function (r) {
          if (!r || !r.success) throw new Error((r && r.message) || 'Gagal memuat data');
          var tulis = {};
          Object.keys(r.tabel).forEach(function (k) {
            var H = r.tabel[k].k;
            asli[k] = { v: r.ver[k], j: JSON.stringify(r.tabel[k].r.map(function (b) { var o = {}; for (var i = 0; i < H.length; i++) o[H[i]] = b[i]; return o; })) };
            tulis['t_' + k] = asli[k];
          });
          if (r.supDepts) hasil.supDepts = r.supDepts;
          taruh(tulis); kabar(++n, grup.length);
        });
      })).then(function () { return hasil; });
    },
    /** Data terakhir di perangkat (untuk tampil seketika / offline) */
    muat: function () {
      var tabel = TABEL;
      return Promise.all([ambil('snap'), ambil('kotor'), ambil('akun')].concat(tabel.map(function (k) { return ambil('t_' + k); }))).then(function (r) {
        tabel.forEach(function (k, i) { var x = r[i + 3]; if (x && x.v && x.j) asli[k] = x; });
        W.kotor = !!r[1];
        if (!r[0]) return null;
        try { var db = JSON.parse(r[0]), ak = r[2]; W.adaSnap = true; if (ak && Array.isArray(ak.users) && ak.users.length) { db.users = ak.users; if (Array.isArray(ak.supDepts)) db.supDepts = ak.supDepts; } return db; } catch (e) { return null; }
      });
    }
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) W.simpanSekarang(); });
  if (SIAP) fetch(URL_API + '?w=1', { mode: 'no-cors', credentials: 'omit' }).catch(function () {});   // bangunkan server selagi halaman dimuat
  W.awal = W.muat();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  /* ---------- service worker: aplikasi tetap terbuka saat sinyal putus, pembaruan diberi tahu ---------- */
  if ('serviceWorker' in navigator && /^https:$|^http:$/.test(location.protocol)) window.addEventListener('load', function () {
    var minta = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (minta) location.reload(); });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      var bar = function () {
        if (!reg.waiting || !navigator.serviceWorker.controller || document.getElementById('versi-baru')) return;
        var d = document.createElement('div'); d.id = 'versi-baru';
        d.innerHTML = '<span>Versi baru Smart IE siap.</span><button type="button">Muat ulang</button>';
        d.querySelector('button').onclick = function () { minta = true; W.simpanSekarang(); reg.waiting.postMessage('PAKAI'); };
        document.body.appendChild(d);
      };
      bar();
      reg.addEventListener('updatefound', function () { var n = reg.installing; if (n) n.addEventListener('statechange', function () { if (n.state === 'installed') bar(); }); });
      setInterval(function () { reg.update().catch(function () {}); }, 1800000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
    }).catch(function (e) { console.warn('service worker', e); });
  });
})();
