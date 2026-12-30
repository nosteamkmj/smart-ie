/* ===== Copyright terkunci: teks & tautan email tidak dapat diubah (terjemahan, skrip lain, maupun edit DevTools dipulihkan otomatis) ===== */
(function () {
  var MAIL = 'azka.latif@ptkmj.com';
  var TEXT = '\u00a9 2026 Azka Latif Noor - Industrial Engineering PT Kanindo Makmur Jaya';
  var HTML = '\u00a9 2026 <a href="mailto:' + MAIL + '" target="_blank" rel="noopener" class="cr-author" title="' + MAIL + '">Azka Latif Noor</a> - Industrial Engineering PT Kanindo Makmur Jaya';
  var slots = [];
  var ok = function (el) {
    var a = el.querySelector('a.cr-author');
    return el.childNodes.length === 3 && a && a.getAttribute('href') === 'mailto:' + MAIL && a.getAttribute('target') === '_blank' && el.textContent === TEXT;
  };
  var paint = function (el) {
    if (!ok(el)) el.innerHTML = HTML;
    if (!el.hasAttribute('data-no-i18n')) el.setAttribute('data-no-i18n', '');
    if (el.getAttribute('translate') !== 'no') el.setAttribute('translate', 'no');
    if (el.hasAttribute('contenteditable')) el.removeAttribute('contenteditable');
    if (el.style.display === 'none' || el.style.visibility === 'hidden' || el.style.opacity === '0') { el.style.display = ''; el.style.visibility = ''; el.style.opacity = ''; }
  };
  var guard = function () {
    slots.forEach(function (s) {
      if (!s.el.isConnected && s.parent && s.parent.isConnected) s.parent.insertBefore(s.el, s.next && s.next.parentNode === s.parent ? s.next : null);
      paint(s.el);
    });
  };
  var init = function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-copyright]'), function (el) {
      slots.push({ el: el, parent: el.parentNode, next: el.nextSibling });
      paint(el);
      new MutationObserver(function () { setTimeout(guard, 0); }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
    });
    slots.forEach(function (s) { if (s.parent) new MutationObserver(function () { setTimeout(guard, 0); }).observe(s.parent, { childList: true }); });
    setInterval(guard, 2000);
    // Klik: aplikasi email default perangkat (Thunderbird / Outlook / Gmail) dibuka lebih dulu oleh tautan mailto.
    // Baru bila setelah 8 detik halaman ini tidak pernah ditinggalkan, pilihan lain ditawarkan.
    var tm = null, left = false, gone = function () { left = true; clearTimeout(tm); };
    window.addEventListener('blur', gone);
    document.addEventListener('visibilitychange', function () { if (document.hidden) gone(); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a.cr-author, a[data-cr-mail]');
      if (!a) return;
      left = false; clearTimeout(tm);
      if (a.hasAttribute('data-cr-mail')) setTimeout(window.closeModal, 50);   // setelah tautannya dijalankan
      window.toast('info', 'Membuka aplikasi email default...');
      tm = setTimeout(function () { if (!left && document.hasFocus() && !window.$id('modal-root').children.length) ask(); }, 8000);
    });
    var ask = function () {
      var to = encodeURIComponent(MAIL), L = function (href, ic, t, extra) { return '<a class="btn btn-secondary w-full" target="_blank" rel="noopener" href="' + href + '"' + (extra || ' onclick="setTimeout(window.closeModal,50)"') + '><i data-lucide="' + ic + '" class="i-sm"></i><span>' + t + '</span></a>'; };
      window.openModal('<div class="modal-head"><div class="flex-1"><h2 class="h2">Aplikasi email belum terbuka?</h2><p class="text-[13px] muted" data-no-i18n>' + MAIL + '</p></div><button class="btn btn-ghost btn-icon" onclick="window.closeModal()" aria-label="Tutup"><i data-lucide="x"></i></button></div>' +
        '<div class="modal-body space-y-2">' + L('mailto:' + MAIL, 'mail', 'Coba lagi aplikasi email default', ' data-cr-mail') +
        L('https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=' + to, 'external-link', 'Tulis lewat Gmail di browser') + L('https://outlook.office.com/mail/deeplink/compose?to=' + to, 'external-link', 'Tulis lewat Outlook di browser') +
        '<button type="button" class="btn btn-soft w-full" id="cr-copy"><i data-lucide="copy" class="i-sm"></i><span>Salin alamat email</span></button></div>', { width: 420 });
      window.icons();
      window.$id('cr-copy').onclick = function () {
        var t = document.createElement('textarea'), done = false;
        t.value = MAIL; t.style.cssText = 'position:fixed;opacity:0'; this.parentNode.appendChild(t); t.select();
        try { done = document.execCommand('copy'); } catch (x) {}
        t.remove(); window.closeModal();
        window.toast(done ? 'success' : 'warn', done ? 'Alamat email disalin.' : 'Gagal menyalin alamat email.');
      };
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
