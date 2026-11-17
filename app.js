/* Kokpit uygulaması (2026-12-11). Kaynak: alef-deneyim/kokpit/app.js · üretim: kokpit_topla.py.
   Bu dosyada kişisel bilgi yoktur; herkes görebilir. Veriler:
     veri.json  → ana parolayla şifreli (Gösterge, Ev, Garaj)
     ozel.json  → özel parolayla şifreli (Para, Sağlık)
   Çözme yalnız bu cihazda olur. Hiçbir dış adrese bağlanmaz; sayfanın güvenlik
   kuralı (CSP) yalnız kendi dosyalarını açmaya izin verir.
   Mac'te yerel kopya (cikti/Kokpit.html) window.KOKPIT_YEREL ile kilitsiz açılır. */
(function () {
  'use strict';
  var YEREL = window.KOKPIT_YEREL || null;
  var $ = function (id) { return document.getElementById(id); };
  var GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var ANAHTAR = 'alef-anahtar', OZEL_ANAHTAR = 'alef-ozel-anahtar', PIN_K = 'kokpit-pin', PARMAK_K = 'kokpit-parmak';
  var PIN_TUR = 300000, PIN_HAK = 5, KILIT_DK = 5;

  /* ================= yardımcılar ================= */
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kisalt(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function iki(n) { return String(n).padStart(2, '0'); }
  function dk(hhmm) { var p = String(hhmm || '').split(':'); return p.length > 1 ? (+p[0]) * 60 + (+p[1]) : null; }
  // Yalnız telefonda açılabilen bağlantılar; Obsidian (Mac) bağlantıları telefonda çalışmadığı için düz satır olur.
  function link(u) { u = String(u || ''); return /^(https:|tg:)/.test(u) ? u : ''; }
  function a(u, sinif, ic) { var h = link(u); return h ? '<a class="' + sinif + '" href="' + e(h) + '" rel="noopener noreferrer">' + ic + '</a>' : '<div class="' + sinif + '">' + ic + '</div>'; }
  function tl(n, isaretli) {
    if (n == null || isNaN(n)) return '—';
    var s = Math.round(Math.abs(n)).toLocaleString('tr-TR') + ' ₺';
    return (n < 0 ? '−' : isaretli && n > 0 ? '+' : '') + s;
  }
  function gun(iso) { if (!iso) return ''; var d = new Date(String(iso).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? String(iso) : d.getDate() + ' ' + AYLAR[d.getMonth()].slice(0, 3); }
  function kalanGun(iso) { var d = new Date(String(iso).slice(0, 10) + 'T00:00:00'), b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((d - b) / 864e5); }
  function saat(m) { m = Math.round(m); return iki(Math.floor(m / 60)) + ':' + iki(m % 60); }
  var IK = {
    s: '<svg class="ic s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
    c: '<svg class="ic c" viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/></svg>',
    r: '<svg class="ic r" viewBox="0 0 24 24"><path d="M7 15h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 15z"/><path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2"/></svg>',
    m: '<svg class="ic m" viewBox="0 0 24 24"><path d="M15 4a7 7 0 1 0 5 12A8 8 0 0 1 15 4z"/></svg>',
    kilit: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    parmak: '<svg viewBox="0 0 24 24"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 7.5A5 5 0 0 1 17 11v2M7 11a5 5 0 0 1 .3-1.7M7 14.5a11 11 0 0 1-.6 3M14.5 14a11 11 0 0 1-1 5M17 16.5c-.1.8-.3 1.6-.5 2.3"/></svg>'
  };
  function kutu(renk, ust, buyuk, alt, hedef) {
    return '<a class="box ' + renk + '" href="' + e(hedef || '#') + '"><span>' + e(ust) + '</span><b class="num">' + e(buyuk) + '</b><i>' + e(alt) + '</i></a>';
  }
  function bolum(id, sinif, baslik, sag, ic) {
    return '<div class="sec ' + sinif + '" id="' + id + '"><h2>' + e(baslik) + ' <span>' + e(sag || '') + '</span></h2>' + ic + '</div>';
  }
  function bos(m) { return '<p class="bos">' + e(m) + '</p>'; }
  function acilir(baslik, sag, ic, acik) { return '<details class="acc"' + (acik ? ' open' : '') + '><summary><b>' + baslik + '</b><span>' + e(sag) + '</span></summary>' + ic + '</details>'; }

  /* Gün doğumu/batımı (NOAA yaklaşık formülü). Konum veriden gelir; kodda yer bilgisi yok. */
  function gunes(t, lat, lon) {
    var rad = Math.PI / 180, bas = new Date(t.getFullYear(), 0, 0), n = Math.floor((t - bas) / 864e5);
    var g = 2 * Math.PI / 365 * (n - 1);
    var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var d = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(d)) - Math.tan(lat * rad) * Math.tan(d)) / rad;
    var tz = -t.getTimezoneOffset();
    return { dogus: 720 - 4 * (lon + ha) - eqt + tz, batis: 720 - 4 * (lon - ha) - eqt + tz };
  }

  /* ================= şifre ================= */
  var S = window.crypto && window.crypto.subtle;
  function b64d(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function b64e(u) { u = new Uint8Array(u); var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function rastgele(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  async function turet(parola, tuz, tur) {
    var k = await S.importKey('raw', new TextEncoder().encode(parola), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', salt: tuz, iterations: tur, hash: 'SHA-256' }, k, 256));
  }
  async function aesCoz(ham, iv, veri) {
    var k = await S.importKey('raw', ham, 'AES-GCM', false, ['decrypt']);
    return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: iv }, k, veri));
  }
  async function aesSifrele(ham, duz) {
    var k = await S.importKey('raw', ham, 'AES-GCM', false, ['encrypt']), iv = rastgele(12);
    return { iv: b64e(iv), veri: b64e(await S.encrypt({ name: 'AES-GCM', iv: iv }, k, duz)) };
  }
  async function paketCoz(paket, ham) { return JSON.parse(new TextDecoder().decode(await aesCoz(ham, b64d(paket.iv), b64d(paket.veri)))); }
  async function getir(ad) {
    var r = await fetch(ad, { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) throw new Error(ad + ' ' + r.status);
    return r.json();
  }
  function al(k) { try { return localStorage.getItem(k); } catch (x) { return null; } }
  function koy(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (x) { } }

  /* ================= durum ================= */
  var V = null, P = null, paketV = null, paketP = null, yuklenme = 0, gizlendi = 0, AKTIF = '0';

  async function basla() {
    if (YEREL) { V = YEREL.veri; P = YEREL.ozel; return ciz(); }
    if (!S) { $('giris').classList.remove('gizli'); $('girisHata').textContent = 'Bu tarayıcı şifre çözmeyi desteklemiyor.'; return; }
    try { paketV = await getir('veri.json'); }
    catch (x) { $('giris').classList.remove('gizli'); $('girisHata').textContent = 'Veri alınamadı. İnternet bağlantını kontrol et.'; return; }
    var s = al(ANAHTAR);
    if (s) { try { V = await paketCoz(paketV, b64d(s)); yuklenme = Date.now(); return ciz(); } catch (x) { koy(ANAHTAR, null); } }
    $('giris').classList.remove('gizli');
  }
  $('girisForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var h = $('girisHata'); h.textContent = 'Açılıyor…';
    try {
      if (!paketV) paketV = await getir('veri.json');
      var ham = await turet($('girisParola').value, b64d(paketV.tuz), paketV.tur);
      V = await paketCoz(paketV, ham);
      if ($('girisHatirla').checked) koy(ANAHTAR, b64e(ham));
      $('girisParola').value = ''; yuklenme = Date.now();
      ciz();
    } catch (x) { h.textContent = 'Parola yanlış.'; }
  });

  /* Arka planda uzun kalınca: veri yenilenir, Para/Sağlık kilitlenir. */
  document.addEventListener('visibilitychange', async function () {
    if (document.hidden) { gizlendi = Date.now(); return; }
    if (YEREL || !V) return;
    if (P && pinVar() && gizlendi && Date.now() - gizlendi > KILIT_DK * 6e4) { P = null; paketP = null; ozelCiz(); }
    if (Date.now() - yuklenme > 10 * 6e4) {
      try {
        var yeni = await getir('veri.json'), s = al(ANAHTAR);
        if (s) { V = await paketCoz(yeni, b64d(s)); paketV = yeni; yuklenme = Date.now(); ciz(true); }
      } catch (x) { }
    }
  });

  /* ================= çizim ================= */
  function ciz(yenileme) {
    $('giris').classList.add('gizli'); $('uygulama').classList.remove('gizli');
    var sy = V.sistem || {};
    $('durum').innerHTML = '<span class="led ' + e(sy.durum || '') + '"></span>' + (sy.durum === 'kirmizi' ? 'Sistemde sorun' : sy.durum === 'sari' ? 'Sistem: dikkat' : 'Sistem tamam');
    [gosterge, ev, garaj].forEach(function (f) { try { f(); } catch (x) { console.error(x); } });
    ozelCiz();
    tick();
    if (!yenileme) {
      setInterval(tick, 20000);
      var hatirla = null; try { hatirla = sessionStorage.getItem('kokpit-sekme'); } catch (x) { }
      if (hatirla) ac(hatirla);
    }
  }
  function ac(t) {
    AKTIF = t;
    document.body.dataset.t = t;
    document.querySelectorAll('nav button').forEach(function (x) { x.classList.toggle('on', x.dataset.t === t); });
    document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x.id === 't' + t); });
    try { sessionStorage.setItem('kokpit-sekme', t); } catch (x) { }
  }
  $('nav').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return; ac(b.dataset.t); window.scrollTo(0, 0);
  });
  document.addEventListener('click', function (ev) {
    var x = ev.target.closest('a[href^="#"]'); if (!x) return;
    ev.preventDefault();
    var hedef = x.getAttribute('href').slice(1); if (!hedef) return;
    var t = hedef.match(/^t(\d)$/); if (t) { ac(t[1]); window.scrollTo(0, 0); return; }
    var el = document.getElementById(hedef); if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function tick() {
    var n = new Date(), hh = n.getHours(), mm = n.getMinutes();
    if ($('clock')) $('clock').textContent = iki(hh) + ':' + iki(mm);
    if ($('date')) $('date').innerHTML = GUNLER[n.getDay()] + '<br>' + n.getDate() + ' ' + AYLAR[n.getMonth()];
    var g = hh < 5 ? 'İyi geceler' : hh < 11 ? 'Günaydın' : hh < 17 ? 'İyi günler' : hh < 22 ? 'İyi akşamlar' : 'İyi geceler';
    if ($('hi')) $('hi').innerHTML = g + (V && V.hitap ? ', <b>' + e(V.hitap) + '</b>' : '');
    var p = Math.round((hh * 60 + mm) / 14.4);
    if ($('prog')) { $('prog').style.width = p + '%'; $('left').textContent = '%' + p + ' geçti'; }
  }

  /* ---------- GÖSTERGE ---------- */
  function gosterge() {
    var SIMDI = new Date(), SIMDI_DK = SIMDI.getHours() * 60 + SIMDI.getMinutes();
    var b = V.bugun || {}, takvim = (b.takvim || []).slice(), gorev = (b.gorevler || []).filter(function (g) { return !g.bitti; });
    var bitti = function (x) { var b = dk(x.bit), s = dk(x.bas); return b != null ? b < SIMDI_DK : s != null && s < SIMDI_DK - 60; };
    var gecen = takvim.filter(bitti).map(function (x) { return String(x.ad); });
    takvim = takvim.filter(function (x) { return !bitti(x); });
    var gelecek = takvim; // bitmemiş olaylar; süren olay "Şimdi" olarak gösterilir
    var sira = gelecek[0] ? { t: dk(gelecek[0].bas) != null && dk(gelecek[0].bas) <= SIMDI_DK ? 'Şimdi' : gelecek[0].bas || 'Bugün', ad: gelecek[0].ad } : (gorev[0] ? { t: 'Bugün', ad: gorev[0].metin } : null);

    var hv = V.hava || {}, saatler = hv.saatler || [], yarin = hv.yarin || {};
    var kalanSaat = saatler.filter(function (h) { return +String(h.saat).slice(0, 2) >= SIMDI.getHours(); });
    var yag = kalanSaat.filter(function (h) { return (h.olasilik || 0) >= 50 || (h.mm || 0) >= 0.3; })[0];

    var sayim = (V.geri_sayim || []).slice().sort(function (x, y) { return x.kalan - y.kalan; })
      .filter(function (x) { return x.kalan >= 0 && !(sira && String(x.ad).indexOf(String(sira.ad).slice(0, 20)) === 0) && !(x.kalan === 0 && gecen.some(function (g) { return g.indexOf(String(x.ad).replace(/…$/, '').slice(0, 20)) === 0; })); });
    var acil = sayim[0], gm = V.gorev_merkezi || {};

    var h = '<div class="hero"><div class="hi" id="hi"></div><div class="top"><div class="time num" id="clock"></div><div class="date" id="date"></div></div>';
    if ((V.alef || {}).cumle) h += '<p class="brief"><span class="from">Alef</span>' + e(V.alef.cumle) + '</p>';
    h += '</div><div class="boxes">';
    h += sira ? kutu('c-sky', 'Sıradaki', sira.t, sira.ad, '#k-bugun') : kutu('c-dim', 'Sıradaki', 'Boş', 'bugün plan yok', '#k-bugun');
    h += yag ? kutu('c-rain', 'Yağmur', yag.saat, '%' + yag.olasilik + ' · şemsiye al', '#k-hava')
      : kutu('c-mint', 'Yağmur', 'Yok', yarin.yagmur ? 'yarın yağmurlu' : 'bugün beklenmiyor', '#k-hava');
    h += acil ? kutu(acil.kalan <= 2 ? 'c-red' : 'c-sand', 'Yaklaşan', acil.kalan === 0 ? 'Bugün' : acil.kalan + ' gün', acil.ad, '#k-yakin') : kutu('c-dim', 'Yaklaşan', '—', 'yakın tarih yok', '#k-yakin');
    h += kutu('c-lav', 'Açık iş', String(gm.acik || 0), (gm.onemli ? gm.onemli + ' önemli · ' : '') + (gm.bitti || 0) + ' bitti', '#k-is');
    h += '</div>';

    // Hava (açılır)
    var su = kalanSaat[0] || saatler[0], kn = V.konum || {};
    if (su) {
      var dereceler = saatler.map(function (x) { return x.derece; });
      var g = kn.lat != null ? gunes(SIMDI, kn.lat, kn.lon) : { dogus: 420, batis: 1050 };
      var gece = SIMDI_DK < g.dogus || SIMDI_DK > g.batis;
      h += '<details class="wxd" id="k-hava"><summary>' + (yag && yag.saat === su.saat ? IK.r : gece ? IK.m : IK.s) + '<b class="num">' + su.derece + '°</b><span class="hl num">↑' + Math.max.apply(null, dereceler) + '° ↓' + Math.min.apply(null, dereceler) + '°</span><span class="wr">' + e(kn.ad || '') + ' · saatlik</span><span class="chev">›</span></summary>';
      (hv.uyari || []).forEach(function (u) { h += '<p class="bos" style="color:var(--rain);padding:0 0 10px">' + e(u) + '</p>'; });
      h += '<div class="hrs">';
      var sec = [];
      for (var i = 0; i < kalanSaat.length && sec.length < 5; i += Math.max(1, Math.floor(kalanSaat.length / 5))) sec.push(kalanSaat[i]);
      sec.forEach(function (x, j) {
        var m = dk(x.saat), w = (x.olasilik || 0) >= 50;
        var ik = w ? IK.r : (x.olasilik || 0) >= 25 ? IK.c : (m < g.dogus || m > g.batis) ? IK.m : IK.s;
        h += '<div class="' + (w ? 'wet' : '') + '">' + (j === 0 ? 'Şimdi' : e(x.saat)) + ik + '<b>' + x.derece + '°</b><em>%' + (x.olasilik || 0) + '</em></div>';
      });
      var p = Math.round(SIMDI_DK / 14.4);
      h += '</div><div class="day"><div class="bar"><u style="left:' + (g.dogus / 14.4) + '%"></u><u style="left:' + (g.batis / 14.4) + '%"></u><i id="prog" style="width:' + p + '%"></i></div>' +
        '<div class="lbl"><span>doğuş <b class="num">' + saat(g.dogus) + '</b></span><span id="left">%' + p + ' geçti</span><span>batış <b class="num">' + saat(g.batis) + '</b></span></div></div>' +
        '<div class="wmeta"><span>Rüzgâr <b>' + (su.ruzgar || 0) + ' km/s</b></span><span>Hamle <b>' + (su.hamle || 0) + ' km/s</b></span><span>Yarın <b>' + (yarin.min != null ? yarin.min + '–' + yarin.max + '°' : '—') + '</b>' + (yarin.yagmur ? ' · yağmur ' + e(yarin.yagmur) : '') + '</span></div></details>';
    }

    // Bugün sonra (kutudaki hariç)
    var liste = [];
    takvim.forEach(function (x) { if (!sira || x.ad !== sira.ad) liste.push({ t: x.bas || '—', ad: x.ad, alt: x.yer || (x.bit ? x.bas + '–' + x.bit : '') }); });
    gorev.forEach(function (x) { if (!sira || x.metin !== sira.ad) liste.push({ t: x.onemli ? 'Önemli' : 'Görev', ad: x.metin }); });
    h += bolum('k-bugun', 'h-sky', 'Bugün sonra', liste.length ? liste.length + ' şey' : '', liste.length ? liste.map(function (x) {
      return '<div class="row"><div class="t">' + e(x.t) + '</div><div><div class="x2">' + e(x.ad) + '</div>' + (x.alt ? '<i>' + e(kisalt(x.alt, 60)) + '</i>' : '') + '</div></div>';
    }).join('') : bos('Bugün için başka bir şey yok.'));

    // Bu hafta (takvim şeridi + günlerin olayları)
    var hf = (V.hafta || {}).gunler || [];
    if (hf.length) {
      var olaylar = [];
      hf.forEach(function (d) { if (!d.gecti && !d.bugun) (d.olay || []).forEach(function (o) { olaylar.push({ t: d.ad + ' ' + d.gun, ad: o.ad || o.metin || o, alt: o.bas || o.saat || '' }); }); });
      h += bolum('k-hafta', 'h-sky', 'Bu hafta', olaylar.length ? olaylar.length + ' olay' : 'sakin', '<div class="hft">' + hf.map(function (d) {
        return '<div class="' + (d.bugun ? 'bu' : d.gecti ? 'gecti' : '') + '">' + e(d.ad) + '<b class="num">' + e(d.gun) + '</b><em class="' + ((d.olay || []).length ? '' : 'yok') + '"></em></div>';
      }).join('') + '</div>' + olaylar.map(function (x) {
        return '<div class="row"><div class="t">' + e(x.t) + '</div><div><div class="x2">' + e(x.ad) + '</div>' + (x.alt ? '<i>' + e(x.alt) + '</i>' : '') + '</div></div>';
      }).join(''));
    }

    // Yaklaşanlar (kutudaki hariç)
    var yakin = sayim.filter(function (x) { return x !== acil; }).slice(0, 6);
    h += bolum('k-yakin', 'h-rose', 'Yaklaşanlar', 'gün', yakin.length ? '<div class="cd">' + yakin.map(function (x) {
      return '<div><div class="n num">' + (x.kalan === 0 ? 'Bugün' : x.kalan + '<small>g</small>') + '</div><div class="l">' + e(x.ad) + '</div></div>';
    }).join('') + '</div>' : bos('Yakın tarihli başka bir şey yok.'));

    // İşler (görev merkezi; gruplar açılır)
    var GR = [['geciken', 'Geciken'], ['bugun', 'Bugün'], ['hafta', 'Bu hafta'], ['sonra', 'Sonra'], ['tarihsiz', 'Tarihsiz']];
    var gr = gm.gruplar || {}, isIc = '';
    GR.forEach(function (k) {
      var l = gr[k[0]] || []; if (!l.length) return;
      isIc += acilir(e(k[1]) + (k[0] === 'geciken' ? '<span class="rozet kirmizi">' + l.length + '</span>' : ''), l.length + ' iş', l.map(function (x) {
        return '<div class="msg"><div class="x">' + (x.onemli ? '<b class="f-sand">!</b> ' : '') + e(x.metin) + '</div><span class="w">' + e(x.gun || (x.tarih ? gun(x.tarih) : '')) + '</span></div>';
      }).join(''), k[0] === 'geciken' || k[0] === 'bugun');
    });
    var gelen = ((V.gelen || {}).liste) || [];
    if (gelen.length) isIc += acilir('Gelen kutusu', gelen.length + ' not', gelen.map(function (x) { return '<div class="msg"><div class="x">' + e(x.ad || x) + '</div><span class="w"></span></div>'; }).join(''));
    h += bolum('k-is', '', 'İşler', (gm.acik || 0) + ' açık', isIc || bos('Açık iş yok.'));

    // Alef ve Zeynep'ten son notlar
    var msj = [];
    ((V.alef || {}).son || []).slice(0, 2).forEach(function (s) { var p2 = String(s).split(':'); msj.push({ k: 'Alef', r: 'f-sky', m: p2.length > 1 ? p2.slice(1).join(':').trim() : s, w: p2.length > 1 ? p2[0] : '' }); });
    var z = V.zeynep; if (z && z.son) msj.push({ k: 'Zeynep', r: 'f-sand', m: String(z.son).replace(/^\S+ \S+ /, ''), w: String(z.son).split(' ')[0] });
    h += bolum('k-msj', 'h-mint', 'Son notlar', msj.length ? String(msj.length) : '', msj.length ? msj.map(function (x) {
      return '<div class="msg"><div class="x"><b class="' + x.r + '">' + e(x.k) + '</b> ' + e(x.m) + '</div><span class="w">' + e(kisalt(x.w, 14)) + '</span></div>';
    }).join('') : bos('Yeni not yok.'));
    h += '<p class="note">Güncellendi ' + e(String(V.uretildi || '').slice(11)) + ' · her 15 dakikada yenilenir</p>';
    $('t0').innerHTML = h;
  }

  /* ---------- EV ---------- */
  function ev() {
    var z = V.zeynep || {}, alis = z.alis || [], az = z.az || [], son = String(z.son || '');
    var h = '<div class="hero ev"><div class="zh"><span class="av">Z</span><div><b>Zeynep</b><i>ev idaresi' + (son ? ' · ' + e(son.split(' ').slice(0, 2).join(' ')) : '') + '</i></div></div>' +
      '<p class="zq">' + e(son ? son.replace(/^\S+ \S+ /, '') : 'Bugün sessiz.') + '</p>' +
      (link(z.bot) ? '<a class="zin" href="' + e(z.bot) + '" rel="noopener noreferrer"><span>Zeynep’e yaz…</span><b>›</b></a>' : '') + '</div>';
    h += '<div class="boxes">' +
      kutu('c-sand', 'Alınacak', String(alis.length), alis.slice(0, 3).map(function (x) { return x.metin; }).join(', ') || 'liste boş', '#e-list') +
      kutu(az.length ? 'c-red' : 'c-mint', 'Azalan', String(az.length), az.length ? az.slice(0, 3).map(function (x) { return x.metin || x; }).join(', ') : 'her şey yerinde', '#e-list') +
      kutu('c-ink', 'Evde var', String(z.var || 0), 'ürün kayıtlı', '#e-urun') +
      kutu('c-lav', 'Eşyalar', String((V.urunler || []).length), 'son eklenenler', '#e-urun') + '</div>';
    var gruplar = {};
    alis.forEach(function (x) { (gruplar[x.bolum || 'Diğer'] = gruplar[x.bolum || 'Diğer'] || []).push(x.metin); });
    var ic = '';
    Object.keys(gruplar).forEach(function (g) {
      ic += '<div class="grp">' + e(g) + '</div>' + gruplar[g].map(function (m) { return '<label class="it"><input type="checkbox" data-k="' + e(m) + '"><span>' + e(m) + '</span></label>'; }).join('');
    });
    h += bolum('e-list', '', 'Alışveriş listesi', alis.length + ' ürün', ic ? ic + '<p class="bos" style="padding-top:10px">İşaretler yalnız bu telefonda durur; bitince Zeynep’e "aldım" yaz.</p>' : bos('Liste boş.'));
    if (az.length) h += bolum('e-az', 'h-rose', 'Azalanlar', az.length + ' ürün', az.map(function (x) { return '<div class="msg"><div class="x">' + e(x.metin || x) + '</div><span class="w"></span></div>'; }).join(''));
    var ur = V.urunler || [];
    h += bolum('e-urun', '', 'Son eklenen eşyalar', ur.length ? 'son ' + Math.min(ur.length, 8) : '', ur.length ? ur.slice(0, 8).map(function (x) {
      return '<div class="msg"><div class="x"><b>' + e(x.ad) + '</b></div><span class="w">' + e(x.kategori || '') + '</span></div>';
    }).join('') : bos('Kayıtlı eşya yok.'));
    h += '<p class="note">Kaynak: Zeynep’in listesi ve ürün notları</p>';
    $('t3').innerHTML = h;
    var KEY = 'kokpit-alis', isaret = {};
    try { isaret = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (x) { }
    // Listede artık olmayan ürünlerin işaretleri temizlenir.
    var simdiki = {}; alis.forEach(function (x) { simdiki[x.metin] = 1; });
    Object.keys(isaret).forEach(function (k) { if (!simdiki[k]) delete isaret[k]; });
    $('t3').querySelectorAll('input[data-k]').forEach(function (c) {
      c.checked = !!isaret[c.dataset.k];
      c.addEventListener('change', function () { isaret[c.dataset.k] = c.checked; try { localStorage.setItem(KEY, JSON.stringify(isaret)); } catch (x) { } });
    });
  }

  /* ---------- GARAJ ---------- */
  function garaj() {
    var pr = V.projeler || [], md = V.medya || [], sy = V.sistem || {}, og = V.ogrenme || {};
    var h = '<div class="hero gj"><div class="hi">Garaj</div>' + ((V.alef || {}).soru ? '<p class="zq"><span class="from" style="color:var(--g4)">Alef soruyor</span>' + e(V.alef.soru) + '</p>' : '') + '</div>';
    var syRenk = sy.durum === 'kirmizi' ? 'c-red' : sy.durum === 'sari' ? 'c-sand' : 'c-mint';
    h += '<div class="boxes">' +
      kutu('c-steel', 'Projeler', pr.length + ' aktif', pr.slice(0, 2).map(function (p) { return p.ad; }).join(', '), '#g-pr') +
      kutu('c-lav', 'Devam eden', md.length + ' yapım', md.slice(0, 3).map(function (m) { return m.ad; }).join(', '), '#g-md') +
      kutu('c-sky', 'Öğrenme', String(og.islenmemis || 0), 'işlenmemiş kaynak · ' + (og.yeni || 0) + ' yeni not', '#g-og') +
      kutu(syRenk, 'Sistem', sy.durum === 'kirmizi' ? 'Sorun' : sy.durum === 'sari' ? 'Dikkat' : 'Tamam', kisalt(sy.metin, 40), '#g-sy') + '</div>';
    var onc = ((V.oncelikler || {}).liste) || [];
    if (onc.length) h += bolum('g-onc', 'h-sky', 'Haftanın öncelikleri', onc.length + ' iş', onc.map(function (x, i) {
      return '<div class="row"><div class="t">' + (i + 1) + '</div><div><div class="x2">' + e(x) + '</div></div></div>';
    }).join(''));
    h += bolum('g-pr', '', 'Projeler', 'ilerleme', pr.length ? pr.map(function (p) {
      return '<div class="pr"><div><b>' + e(p.ad) + '</b><i>' + e(p.siradaki || p.etiket || '') + '</i></div><div class="pb"><i style="width:' + Math.max(3, +p.oran || 0) + '%"></i></div></div>';
    }).join('') : bos('Aktif proje yok.'));
    var ok = V.okul || {}, okIc = '';
    (ok.sayaclar || []).forEach(function (x) { okIc += '<div class="msg"><div class="x">' + e(x.ad || x) + '</div><span class="w">' + e(x.kalan != null ? x.kalan + ' gün' : '') + '</span></div>'; });
    (ok.odevler || []).forEach(function (x) { okIc += '<div class="msg"><div class="x">' + e(x.ad || x.metin || x) + '</div><span class="w">' + e(x.tarih ? gun(x.tarih) : '') + '</span></div>'; });
    h += bolum('g-okul', '', 'Okul', V.okul_durum || '', okIc || bos(V.okul_durum ? 'Okul ' + V.okul_durum + '; yaklaşan sınav ya da ödev yok.' : 'Yaklaşan sınav ya da ödev yok.'));
    var ogIc = '';
    if ((og.notlar || []).length) ogIc += acilir('Son öğrendiklerim', og.notlar.length + ' not', og.notlar.map(function (x) { return '<div class="msg"><div class="x">' + e(x.ad || x) + '</div><span class="w"></span></div>'; }).join(''));
    if ((og.kaynaklar || []).length) ogIc += acilir('İşlenmeyi bekleyen', og.kaynaklar.length + ' kaynak', og.kaynaklar.map(function (x) { return '<div class="msg"><div class="x">' + e(x.ad || x) + '</div><span class="w"></span></div>'; }).join(''));
    h += bolum('g-og', '', 'Öğrenme', (og.toplam || 0) + ' bilgi notu', ogIc || bos('Bekleyen kaynak yok.'));
    h += bolum('g-md', '', 'Devam eden', 'nerede kaldım', md.length ? md.map(function (m) {
      return '<div class="msg"><div class="x"><b class="f-steel">' + e(m.ad) + '</b> ' + e(m.ilerleme || m.sayfa || '') + '</div><span class="w">' + e(m.tur || '') + '</span></div>';
    }).join('') : bos('Devam eden yapım yok.'));
    var hd = V.hedefler || {};
    if ((hd.hedefler || []).length || (hd.istek || []).length) {
      h += bolum('g-hd', '', 'Hedefler', '', (hd.hedefler || []).map(function (x) { return '<div class="msg"><div class="x">' + e(x) + '</div><span class="w"></span></div>'; }).join('') +
        ((hd.istek || []).length ? acilir('İstek listesi', hd.istek.length + ' şey', hd.istek.map(function (x) { return '<div class="msg"><div class="x">' + e(x.ad) + '</div><span class="w">' + (x.oran != null ? '%' + x.oran : '') + '</span></div>'; }).join('')) : ''));
    }
    var ny = V.niyet || {}, soc = '';
    Object.keys(ny).forEach(function (k) { (ny[k] || []).slice(0, 2).forEach(function (n) { if (link(n.url)) soc += '<a href="' + e(n.url) + '" rel="noopener noreferrer">' + e(k) + '<br><b>' + e(n.ad) + '</b></a>'; }); });
    if (soc) h += bolum('g-so', '', 'Sosyal', 'niyetle aç', '<div class="soc">' + soc + '</div>');
    (V.rehberler || []).forEach(function (r, i) {
      if (i === 0) h += '<div class="sec" id="g-rh"><h2>Rehberler <span></span></h2>';
      h += '<a class="msg" href="' + e(r.yol) + '"><div class="x">' + e(r.ad) + '</div><span class="w">›</span></a>';
      if (i === V.rehberler.length - 1) h += '</div>';
    });
    var oto = ((V.otomasyon || {}).liste) || [];
    h += bolum('g-sy', '', 'Sistem', String(sy.zaman || '').slice(11), '<div class="msg"><div class="x">' + e(sy.metin || 'Bilgi yok') + '</div><span class="w"></span></div>' +
      (oto.length ? acilir('Otomatik işler', oto.length + ' iş', oto.map(function (x) {
        return '<div class="msg"><div class="x">' + e(x.ad) + '</div><span class="w"><span class="rozet ' + (x.durum === 'kirmizi' ? 'kirmizi' : x.durum === 'sari' ? 'sari' : 'yesil') + '">' + e(x.ne || '') + '</span></span></div>';
      }).join('')) : ''));
    h += '<p class="note">Kaynak: proje, okul, öğrenme, medya ve sistem notları</p>';
    $('t4').innerHTML = h;
  }

  /* ================= PARA ve SAĞLIK (özel parola) ================= */
  function pinVar() { return !!al(PIN_K); }
  function parmakVar() { return !!al(PARMAK_K); }
  function ozelCiz() {
    if (P) { try { para(); } catch (x) { console.error(x); $('t1').innerHTML = bos('Para bölümü çizilemedi.'); } try { saglik(); } catch (x) { console.error(x); $('t2').innerHTML = bos('Sağlık bölümü çizilemedi.'); } return; }
    kilitEkrani();
  }
  function kilitEkrani(mesaj) {
    var h;
    if (al(OZEL_ANAHTAR) && !pinVar()) { ozelSessizAc(); h = '<div class="kilit" style="min-height:60vh"><p>Açılıyor…</p></div>'; }
    else if (pinVar()) h = pinEkrani('Şifreni gir', mesaj, true);
    else h = '<div class="kilit" style="min-height:70vh"><div class="logo">' + IK.kilit + '</div><h1 style="font-size:24px">Para ve Sağlık</h1>' +
      '<p>Özel parolayla şifreli. Bu cihazda bir kez yaz; sonra 4 haneli şifreyle ya da parmak izinle açarsın.</p>' +
      '<form class="kform" data-ozel-form><input type="text" name="username" value="Kokpit özel" autocomplete="username" hidden>' +
      '<input type="password" autocomplete="current-password" placeholder="Özel parola" required data-ozel-parola>' +
      '<button class="btn">Aç</button><p class="hata">' + e(mesaj || '') + '</p></form></div>';
    $('t1').innerHTML = h; $('t2').innerHTML = h;
    baglaKilit();
  }
  function pinEkrani(baslik, mesaj, acma) {
    return '<div class="kilit" style="min-height:70vh" data-pin-ekran="' + (acma ? 'ac' : 'kur') + '"><div class="logo">' + IK.kilit + '</div><h1 style="font-size:24px">' + e(baslik) + '</h1>' +
      '<p class="hata" data-pin-mesaj>' + e(mesaj || '') + '</p><div class="pin" data-pin-nokta><i></i><i></i><i></i><i></i></div><div class="pad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-rakam="' + n + '">' + n + '</button>'; }).join('') +
      (acma && parmakVar() ? '<button type="button" class="ufak" data-parmak title="Parmak izi">' + IK.parmak.replace('<svg', '<svg style="width:30px;height:30px;stroke:var(--acc);fill:none;stroke-width:1.6;stroke-linecap:round"') + '</button>' : '<button type="button" class="bos"></button>') +
      '<button type="button" data-rakam="0">0</button><button type="button" class="ufak" data-sil>Sil</button></div>' +
      (acma ? '<button type="button" class="kucuk" data-parolayla>Parolayla aç</button>' : '<button type="button" class="kucuk" data-pin-gec>Şimdilik geç</button>') + '</div>';
  }
  var pinGirdi = '', pinIlk = null, bekleyenHam = null;
  function baglaKilit() { pinGirdi = ''; noktalar(); }
  // Kilit düğmeleri tek yerden dinlenir (Para ve Sağlık aynı ekranı paylaşır; çift tetiklenmez).
  document.addEventListener('submit', async function (ev) {
    var f = ev.target.closest('[data-ozel-form]'); if (!f) return;
    ev.preventDefault();
    var h = f.querySelector('.hata'); h.textContent = 'Açılıyor…';
    try {
      if (!paketP) paketP = await getir('ozel.json');
      var ham = await turet(f.querySelector('[data-ozel-parola]').value, b64d(paketP.tuz), paketP.tur);
      P = await paketCoz(paketP, ham);
      bekleyenHam = ham; pinIlk = null;
      var ekran = pinEkrani('Hızlı açılış için 4 haneli şifre belirle', 'Parolayı bir daha yazmazsın.', false);
      $('t1').innerHTML = ekran; $('t2').innerHTML = ekran; baglaKilit();
    } catch (x) { h.textContent = 'Parola yanlış.'; }
  });
  var mesgul = false;
  document.addEventListener('click', async function (ev) {
    var b = ev.target.closest('[data-rakam],[data-sil],[data-parolayla],[data-pin-gec],[data-parmak],[data-parmak-kur],[data-kilitle]');
    if (!b || mesgul) return;
    if (b.dataset.rakam != null) {
      if (pinGirdi.length >= 4) return;
      pinGirdi += b.dataset.rakam; noktalar();
      if (pinGirdi.length === 4) { mesgul = true; try { await pinBitti(b.closest('[data-pin-ekran]').dataset.pinEkran); } finally { mesgul = false; } }
    } else if (b.hasAttribute('data-sil')) { pinGirdi = pinGirdi.slice(0, -1); noktalar(); }
    else if (b.hasAttribute('data-parolayla')) { koy(PIN_K, null); koy(PARMAK_K, null); koy(OZEL_ANAHTAR, null); kilitEkrani(); }
    else if (b.hasAttribute('data-pin-gec')) { if (bekleyenHam) koy(OZEL_ANAHTAR, b64e(bekleyenHam)); bekleyenHam = null; ozelCiz(); }
    else if (b.hasAttribute('data-parmak')) { mesgul = true; try { await parmakAc(); } finally { mesgul = false; } }
    else if (b.hasAttribute('data-parmak-kur')) { mesgul = true; try { await parmakKur(b); } finally { mesgul = false; } }
    else if (b.hasAttribute('data-kilitle')) { P = null; paketP = null; ozelCiz(); window.scrollTo(0, 0); }
  });
  function noktalar() { document.querySelectorAll('[data-pin-nokta]').forEach(function (d) { d.querySelectorAll('i').forEach(function (i, j) { i.classList.toggle('on', j < pinGirdi.length); }); }); }
  function pinMesaj(m) { document.querySelectorAll('[data-pin-mesaj]').forEach(function (x) { x.textContent = m; }); }
  async function pinBitti(tur) {
    var pin = pinGirdi;
    if (tur === 'kur') {
      if (!pinIlk) { pinIlk = pin; pinGirdi = ''; noktalar(); pinMesaj('Aynı şifreyi bir kez daha gir.'); return; }
      if (pin !== pinIlk) { pinIlk = null; pinGirdi = ''; noktalar(); pinMesaj('Şifreler aynı değil, baştan gir.'); return; }
      pinMesaj('Kaydediliyor…');
      var tuz = rastgele(16), k = await turet(pin, tuz, PIN_TUR), s = await aesSifrele(k, bekleyenHam);
      koy(PIN_K, JSON.stringify({ tuz: b64e(tuz), iv: s.iv, veri: s.veri, hata: 0 }));
      koy(OZEL_ANAHTAR, null);
      pinIlk = null;
      ozelCiz();
      return;
    }
    pinMesaj('Açılıyor…');
    var kayit = JSON.parse(al(PIN_K) || 'null');
    if (!kayit) return kilitEkrani();
    try {
      var k2 = await turet(pin, b64d(kayit.tuz), PIN_TUR);
      var ham = await aesCoz(k2, b64d(kayit.iv), b64d(kayit.veri));
      kayit.hata = 0; koy(PIN_K, JSON.stringify(kayit));
      await ozelYukle(ham);
    } catch (x) {
      kayit.hata = (kayit.hata || 0) + 1;
      if (kayit.hata >= PIN_HAK) { koy(PIN_K, null); koy(PARMAK_K, null); return kilitEkrani('5 kez yanlış girildi; güvenlik için şifre silindi. Özel parolayı yaz.'); }
      koy(PIN_K, JSON.stringify(kayit));
      pinGirdi = ''; noktalar(); pinMesaj('Yanlış şifre · ' + (PIN_HAK - kayit.hata) + ' hakkın kaldı');
    }
  }
  async function ozelYukle(ham) {
    if (!paketP) paketP = await getir('ozel.json');
    P = await paketCoz(paketP, ham);
    ozelCiz();
  }
  async function ozelSessizAc() {
    try { await ozelYukle(b64d(al(OZEL_ANAHTAR))); }
    catch (x) { if (x instanceof TypeError || /ozel\.json/.test(String(x.message))) { $('t1').innerHTML = $('t2').innerHTML = bos('Bağlantı yok; tekrar dene.'); return; } koy(OZEL_ANAHTAR, null); kilitEkrani('Parola değişmiş; yenisini yaz.'); }
  }

  /* Parmak izi: WebAuthn "prf" ile parmak izinden şifre anahtarı türetilir. Telefon parmak
     izini doğrulamadan anahtar oluşmaz; yalnız bir "izin kapısı" değildir. Desteklenmeyen
     tarayıcıda seçenek hiç gösterilmez. */
  function prfDestek() { return !!(window.PublicKeyCredential && navigator.credentials && location.protocol === 'https:'); }
  async function prfAl(kimlik, tuz) {
    var r = await navigator.credentials.get({ publicKey: { challenge: rastgele(32), allowCredentials: [{ type: 'public-key', id: kimlik }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: tuz } } } } });
    var x = r.getClientExtensionResults(); if (!x.prf || !x.prf.results || !x.prf.results.first) throw new Error('prf yok');
    return new Uint8Array(await S.digest('SHA-256', x.prf.results.first));
  }
  async function parmakKur(b) {
    var m = b.parentNode.querySelector('.hata');
    if (!P || !bekleyenParmak) return;
    try {
      m.textContent = 'Telefonun parmak izini soracak…';
      var tuz = rastgele(32);
      var c = await navigator.credentials.create({ publicKey: { rp: { name: 'Kokpit' }, user: { id: rastgele(16), name: 'Kokpit', displayName: 'Kokpit' }, challenge: rastgele(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, extensions: { prf: {} } } });
      var x = c.getClientExtensionResults();
      if (!x.prf || !x.prf.enabled) { m.textContent = 'Bu tarayıcı parmak iziyle şifrelemeyi desteklemiyor; 4 haneli şifre kullan.'; return; }
      var kimlik = new Uint8Array(c.rawId), k = await prfAl(kimlik, tuz), s = await aesSifrele(k, bekleyenParmak);
      koy(PARMAK_K, JSON.stringify({ kimlik: b64e(kimlik), tuz: b64e(tuz), iv: s.iv, veri: s.veri }));
      bekleyenParmak = null; m.textContent = 'Parmak izi eklendi.'; b.remove();
    } catch (y) { m.textContent = 'Parmak izi eklenemedi: ' + (y.name === 'NotAllowedError' ? 'iptal edildi.' : 'bu tarayıcı desteklemiyor.'); }
  }
  async function parmakAc() {
    var kayit = JSON.parse(al(PARMAK_K) || 'null'); if (!kayit) return;
    try {
      pinMesaj('Parmak izini okut…');
      var k = await prfAl(b64d(kayit.kimlik), b64d(kayit.tuz));
      await ozelYukle(await aesCoz(k, b64d(kayit.iv), b64d(kayit.veri)));
    } catch (x) { pinMesaj('Parmak izi olmadı; şifreyi gir.'); }
  }
  var bekleyenParmak = null;
  function ozelAlt() {
    // Para/Sağlık altında: kilitle + (PIN yeni kurulduysa) parmak izi ekleme
    var h = '<div class="kilit" style="min-height:0;padding:10px 0 0">';
    if (!YEREL && pinVar() && !parmakVar() && prfDestek() && bekleyenHam) {
      bekleyenParmak = bekleyenHam;
      h += '<button type="button" class="btn ikinci" data-parmak-kur>Parmak izini de ekle</button><p class="hata"></p>';
    }
    if (pinVar()) bekleyenHam = null;
    if (!YEREL) h += '<button type="button" class="kilitle" data-kilitle>Kilitle</button>';
    return h + '</div>';
  }

  /* ---------- PARA ---------- */
  function para() {
    var F = P.finans; if (!F) { $('t1').innerHTML = bos('Finans verisi yok.'); return; }
    var kartlar = F.kartlar || [], benim = kartlar.filter(function (k) { return k.sahip === F.ben; }), diger = kartlar.filter(function (k) { return k.sahip !== F.ben; });
    var top = function (l, a) { return l.reduce(function (s, k) { return s + (+k[a] || 0); }, 0); };
    var olay = ((F.takvim || {}).olaylar || []).filter(function (o) { return !o.odendi && kalanGun(o.tarih) >= 0; });
    var gider = olay.filter(function (o) { return o.tur === 'gider'; }), siradaki = gider[0];
    var buAy = ((F.takvim || {}).aylar || [])[0] || {};
    var vr = F.varlik || {}, kr = F.kredi, mu = F.murat;
    var h = '<div class="hero para"><div class="hi">Varlık · ' + e(gun(vr.tarih)) + '</div><div class="buyuk num">' + tl(vr.toplam) + '</div>' +
      '<div class="alt">' + (vr.parcalar || []).map(function (p) { return e(p.ad) + ' ' + tl(p.tutar); }).join(' · ') + '</div></div>';
    h += '<div class="boxes">' +
      (siradaki ? kutu(kalanGun(siradaki.tarih) <= 3 ? 'c-red' : 'c-sand', 'Sıradaki ödeme', siradaki.tutar == null ? (kalanGun(siradaki.tarih) === 0 ? 'Bugün' : kalanGun(siradaki.tarih) + ' gün') : tl(siradaki.tutar), siradaki.ad + (siradaki.tutar == null ? ' · tutar belli değil' : ' · ' + (kalanGun(siradaki.tarih) === 0 ? 'bugün' : kalanGun(siradaki.tarih) + ' gün')), '#p-takvim') : kutu('c-mint', 'Sıradaki ödeme', 'Yok', 'yakın ödeme yok', '#p-takvim')) +
      kutu('c-mint', buAy.ad || 'Bu ay', buAy.gelir_min != null ? tl(buAy.gelir_min - (buAy.gider || 0), true) : '—', 'beklenen gelir − planlı gider', '#p-takvim') +
      kutu('c-red', 'Kart borcum', tl(top(benim, 'borc')), benim.length + ' kart', '#p-kart') +
      (mu ? kutu('c-lav', 'Alacak', tl(mu.kalan), mu.kalan_not || 'kalan', '#p-alacak') : kutu('c-dim', 'Alacak', '—', '', '#p-alacak')) + '</div>';
    // Yaklaşan ödeme ve gelirler
    h += bolum('p-takvim', '', 'Yaklaşan 45 gün', gider.length + ' ödeme', olay.length ? olay.slice(0, 14).map(function (o) {
      var kg = kalanGun(o.tarih);
      var tutar = o.tutar == null ? '<span style="color:var(--dim);font-size:14px">tutar belli değil</span>' : (o.tur === 'gelir' ? '+' : '−') + tl(o.tutar).replace('−', '');
      return '<div class="tut"><div><b>' + e(o.ad) + '</b><i>' + e(gun(o.tarih)) + ' · ' + (kg === 0 ? 'bugün' : kg + ' gün') + '</i></div><div class="m ' + (o.tur === 'gelir' ? 'arti' : 'eksi') + '">' + tutar + (o.aralik && o.ust ? '<i>–' + tl(o.ust) + '</i>' : '') + '</div></div>';
    }).join('') : bos('Yakın ödeme ya da gelir yok.'));
    // Kartlar
    var kartSatir = function (k) {
      var dol = k.limit ? Math.min(100, Math.round((+k.borc || 0) / k.limit * 100)) : null;
      return '<div class="tut"><div><b>' + e(k.ad) + '</b><i>son ödeme ' + e(gun(k.son_odeme)) + (k.en_az ? ' · asgari ' + tl(k.en_az) : '') + (dol != null ? ' · limitin %' + dol + '’i' : '') + '</i></div><div class="m eksi">' + tl(k.borc) + '</div></div>';
    };
    h += bolum('p-kart', 'h-rose', 'Kartlarım', tl(top(benim, 'borc')), benim.map(kartSatir).join('') +
      (diger.length ? acilir('Diğer kartlar', diger.length + ' kart · ' + tl(top(diger, 'borc')), diger.map(kartSatir).join('')) : ''));
    // Kredi
    if (kr) {
      var oran = kr.toplam_taksit ? Math.round(kr.odenen_taksit / kr.toplam_taksit * 100) : 0;
      h += bolum('p-kredi', '', 'Kredi', kr.odenen_taksit + '/' + kr.toplam_taksit + ' taksit', '<div class="tut"><div><b>' + e(kr.ad) + '</b><i>bitiş ' + e(gun(kr.bitis)) + '</i></div><div class="m eksi">' + tl(kr.borc) + '<i>kalan</i></div></div>' +
        '<div class="ilerle"><i style="width:' + oran + '%"></i></div>' +
        (kr.siradaki ? '<p class="bos">Sıradaki taksit ' + e(gun(kr.siradaki.tarih)) + ' · ' + tl(kr.siradaki.tutar) + '</p>' : ''));
    }
    // Alacak
    if (mu) {
      var oran2 = mu.toplam ? Math.round(mu.odenen / mu.toplam * 100) : 0;
      h += bolum('p-alacak', '', 'Alacak', '%' + oran2 + ' ödendi', '<div class="tut"><div><b>Kalan</b><i>toplam ' + tl(mu.toplam) + ' · ödenen ' + tl(mu.odenen) + '</i></div><div class="m arti">' + tl(mu.kalan) + '</div></div>' +
        '<div class="ilerle"><i style="width:' + oran2 + '%"></i></div>' +
        '<a class="msg" href="' + (location.protocol === 'file:' ? 'Murat.html' : 'murat/') + '"><div class="x">Murat’ın sayfası</div><span class="w">›</span></a>' +
        ((mu.odemeler || []).length ? acilir('Ödemeler', mu.odemeler.length + ' ödeme', mu.odemeler.slice().reverse().map(function (o) { return '<div class="tut"><div><b>' + e(o.tarih) + '</b><i>' + e(o.hesap || '') + '</i></div><div class="m arti">' + tl(o.tutar) + '</div></div>'; }).join('')) : ''));
    }
    // Harcama
    var hr = F.harcama || {}, an = hr.analiz || {}, aylar = (an.aylar || []).slice(-6);
    if (aylar.length) {
      var en = Math.max.apply(null, aylar.map(function (x) { return x.toplam || 0; })) || 1;
      h += bolum('p-harcama', '', 'Harcama · son ' + aylar.length + ' ay', 'ort. ' + tl(an.aylik_ort), '<div class="sut">' + aylar.map(function (x) {
        return '<div><i style="height:' + Math.max(4, Math.round((x.toplam || 0) / en * 100)) + '%"></i>' + e(String(x.ad || x.ay).slice(0, 3)) + '</div>';
      }).join('') + '</div>' +
        ((an.kategoriler || []).length ? acilir('Nereye gidiyor', 'aylık ortalama', an.kategoriler.slice(0, 8).map(function (c) { return '<div class="tut"><div><b>' + e(c.ad) + '</b><i>' + (c.adet || 0) + ' işlem</i></div><div class="m">' + tl(c.aylik) + '</div></div>'; }).join('')) : '') +
        ((an.oneriler || []).length ? acilir('Alef’in önerileri', an.oneriler.length + ' öneri', an.oneriler.map(function (o) { return '<p class="oneri">' + e(o) + '</p>'; }).join('')) : ''));
    }
    // Kazanç (haftalık)
    var ku = F.kurye || {}, hk = (ku.son_hakedis || [])[0], hf = (ku.haftalar || []).slice(-1)[0];
    if (hk || hf) {
      h += bolum('p-kazanc', '', 'Kazanç', '', (hk ? '<div class="tut"><div><b>Son hakediş</b><i>' + e(gun(hk.bas)) + ' haftası · ' + (hk.siparis || 0) + ' sipariş</i></div><div class="m arti">' + tl(hk.toplam) + '</div></div>' : '') +
        (hf ? '<div class="tut"><div><b>Bu hafta</b><i>' + (hf.gun || 0) + ' gün · ' + (hf.saat || 0) + ' saat</i></div><div class="m">' + (hf.paket || 0) + ' paket</div></div>' : ''));
    }
    // Hesaplar
    if ((F.hesaplar || []).length) h += bolum('p-hesap', '', 'Hesaplar', '', F.hesaplar.map(function (x) { return '<div class="tut"><div><b>' + e(x.ad) + '</b><i>' + e(gun(x.tarih)) + '</i></div><div class="m ' + (x.bakiye < 0 ? 'eksi' : '') + '">' + tl(x.bakiye) + '</div></div>'; }).join(''));
    h += ozelAlt() + '<p class="note">Güncellendi ' + e(String(P.uretildi || '').slice(11)) + ' · özel parolayla şifreli</p>';
    $('t1').innerHTML = h; baglaKilit();
  }

  /* ---------- SAĞLIK ---------- */
  function saglik() {
    var G = P.saglik; if (!G) { $('t2').innerHTML = bos('Sağlık verisi yok.'); return; }
    var sor = G.sorunlar || [], th = G.tahliller || [], il = G.ilaclar || [], rd = (G.randevular || []).filter(function (r) { return kalanGun(r.tarih) >= 0; });
    var disi = th.reduce(function (s, t) { return s + (t.disi || []).length; }, 0);
    var h = '<div class="hero sag"><div class="hi">Sağlık</div><div class="buyuk num">' + (G.kilo != null ? e(G.kilo) + '<small>kg</small>' : '—') + '</div>' +
      '<div class="alt">' + (G.kilo_tarihi ? e(gun(G.kilo_tarihi)) + ' ölçümü' : '') + (G.boy ? ' · boy ' + e(G.boy) + ' cm' : '') + '</div>' +
      (G.plan_durum ? '<p class="zq"><span class="from" style="color:var(--rose)">Plan</span>' + e(G.plan_durum) + '</p>' : '') + '</div>';
    h += '<div class="boxes">' +
      kutu(sor.length ? 'c-sand' : 'c-mint', 'Açık sorun', String(sor.length), sor[0] ? sor[0].ad : 'yok', '#s-sorun') +
      kutu(rd.length ? 'c-sky' : 'c-dim', 'Randevu', rd[0] ? gun(rd[0].tarih) : 'Yok', rd[0] ? rd[0].ad || '' : 'yakında yok', '#s-randevu') +
      kutu(disi ? 'c-red' : 'c-mint', 'Tahlil', disi ? disi + ' dışı' : 'Normal', th[0] ? th[0].ad + ' · ' + gun(th[0].tarih) : 'kayıt yok', '#s-tahlil') +
      kutu('c-lav', 'İlaç', String(il.length), il.length ? il.slice(0, 2).map(function (x) { return x.ad || x; }).join(', ') : 'kullanmıyor', '#s-ilac') + '</div>';
    h += bolum('s-sorun', 'h-rose', 'Açık sorunlar', sor.length ? sor.length + ' konu' : '', sor.length ? sor.map(function (s) {
      var d = String(s.durum || ''), dk2 = { open: 'açık', closed: 'kapandı', active: 'devam ediyor' }[d.toLowerCase()] || d;
      return acilir(e(s.ad), s.gun != null ? s.gun + ' gün' : '', '<p class="oneri"><b style="font-weight:500;color:var(--sand)">Durum:</b> ' + e(dk2) + '</p>' + (s.ozet ? '<p class="oneri">' + e(s.ozet) + '</p>' : ''));
    }).join('') : bos('Açık sağlık sorunu yok.'));
    h += bolum('s-randevu', '', 'Randevular', '', rd.length ? rd.map(function (r) { return '<div class="tut"><div><b>' + e(r.ad || '') + '</b><i>' + e(r.yer || '') + '</i></div><div class="m">' + e(gun(r.tarih)) + (r.saat ? '<i>' + e(r.saat) + '</i>' : '') + '</div></div>'; }).join('') : bos('Yaklaşan randevu yok.'));
    h += bolum('s-tahlil', '', 'Tahliller', th.length + ' kayıt', th.length ? th.map(function (t) {
      var ic = (t.disi || []).map(function (d) { return '<div class="tut"><div><b>' + e(d.ad) + '</b><i>referans ' + e(d.referans || '') + '</i></div><div class="m eksi">' + e(d.sonuc) + '<i>' + e(d.yon || '') + '</i></div></div>'; }).join('') +
        (t.ozet ? '<p class="oneri">' + e(t.ozet) + '</p>' : '') + (t.yorum || []).map(function (y) { return '<p class="oneri">' + e(y) + '</p>'; }).join('');
      return acilir(e(t.ad) + ((t.disi || []).length ? '<span class="rozet kirmizi">' + t.disi.length + ' dışı</span>' : ''), gun(t.tarih), ic);
    }).join('') : bos('Tahlil kaydı yok.'));
    h += bolum('s-ilac', '', 'İlaçlar', '', il.length ? il.map(function (x) { return '<div class="msg"><div class="x">' + e(x.ad || x) + '</div><span class="w">' + e(x.doz || '') + '</span></div>'; }).join('') : bos('Düzenli ilaç yok.'));
    if ((G.hedefler || []).length || (G.plan || []).length) h += bolum('s-plan', '', 'Hedefler ve plan', '', (G.hedefler || []).map(function (x) { return '<p class="oneri">' + e(x) + '</p>'; }).join('') +
      ((G.plan || []).length ? acilir('Plan', G.plan.length + ' madde', G.plan.map(function (x) { return '<p class="oneri">' + e(x) + '</p>'; }).join('')) : ''));
    h += ozelAlt() + '<p class="note">Güncellendi ' + e(String(P.uretildi || '').slice(11)) + ' · özel parolayla şifreli</p>';
    $('t2').innerHTML = h; baglaKilit();
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
  basla();
})();
