/* Xl7 — core app: gate, chat, media, wallpaper */
(function () {
  'use strict';

  /* production defaults; a staging build may override before app.js loads */
  var OVERRIDE = window.XL7_SUPABASE || {};
  var SUPABASE_URL = OVERRIDE.url || 'https://tmxvjezrydvuncpgeidg.supabase.co';
  var SUPABASE_KEY = OVERRIDE.key || 'sb_publishable_q_WmOkLkw02VO1jkmECnjA_uFIbsbD6';

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  /* Calls and games are not needed to read a message. They load after the
     first screen is up (or on first use), which keeps them off the critical path. */
  var lazyScripts = {};
  function loadScriptOnce(src) {
    if (!lazyScripts[src]) {
      lazyScripts[src] = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = src;
        sc.async = true;
        sc.onload = function () { res(); };
        sc.onerror = function () { lazyScripts[src] = null; rej(new Error('load ' + src)); };
        document.head.appendChild(sc);
      });
    }
    return lazyScripts[src];
  }
  function ensureCall() {
    return loadScriptOnce('js/call.js?v=106')
      .then(function () { if (window.XL7Call && S) XL7Call.init(S); })
      .catch(function () {});
  }
  function ensureGames() {
    return loadScriptOnce('js/games.js?v=106').catch(function () {});
  }

  var S = {
    sb: sb,
    seat: null,
    name: '',
    pass: '',
    members: [],
    session: null,
    wall: { type: 'preset', id: 'midnight' },
    signed: {},
    ready: false
  };
  var DEVICE = (function () {
    var k = 'xl7.dev', v = null;
    try { v = localStorage.getItem(k); } catch (e) { v = null; }
    if (!v) {
      v = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(k, v); } catch (e) { /* private mode */ }
    }
    return v;
  })();
  S.device = DEVICE;
  window.XL7 = S;

  var PRESETS = [
    { id: 'midnight', name: 'ليل', css: 'radial-gradient(130% 95% at 50% 0%,#151b2c 0%,#07080c 70%)' },
    { id: 'gold', name: 'ذهب', css: 'radial-gradient(130% 95% at 50% 0%,#2c2315 0%,#0a0906 72%)' },
    { id: 'emerald', name: 'زمرد', css: 'radial-gradient(130% 95% at 50% 0%,#0d231d 0%,#060b0a 72%)' },
    { id: 'rose', name: 'ورد', css: 'radial-gradient(130% 95% at 50% 0%,#26141f 0%,#0b060a 72%)' },
    { id: 'ocean', name: 'محيط', css: 'radial-gradient(130% 95% at 50% 0%,#0c1e2e 0%,#050a10 72%)' },
    { id: 'graphite', name: 'رمادي', css: 'radial-gradient(130% 95% at 50% 0%,#1d1f24 0%,#08090b 72%)' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  function toast(text) {
    var t = el('div', 'toast', '');
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function show(id) {
    ['boot', 'gate', 'chat', 'games'].forEach(function (s) {
      var n = $(s);
      if (n) n.classList.toggle('hidden', s !== id);
    });
  }

  /* ---------------- auth boot ---------------- */
  async function boot() {
    var res = await sb.auth.getSession();
    S.session = res.data.session;
    if (!S.session) {
      var anon = await sb.auth.signInAnonymously();
      if (anon.error) {
        show('gate');
        setErr('gate-error', 'مش قادر أفتح جلسة. جرّب تحديث الصفحة.');
        return;
      }
      S.session = anon.data.session;
    }
    var st = await sb.rpc('site_state');
    S.state = st.data || {};
    show('gate');
    if (S.state.member) {
      /* already seated on this device: ask password only */
    }
  }

  function setErr(id, msg) {
    var n = $(id);
    if (n) n.textContent = msg || '';
  }

  /* ---------------- gate ---------------- */
  async function submitPass() {
    var pw = $('pass-input').value.trim();
    if (!pw) { setErr('gate-error', 'اكتب كلمة السر'); return; }
    var btn = $('pass-btn');
    btn.disabled = true; btn.textContent = '…';
    setErr('gate-error', '');
    var r = await sb.rpc('check_pass', { p_pass: pw, p_device: DEVICE });
    btn.disabled = false; btn.textContent = 'دخول';
    if (r.error) { setErr('gate-error', 'في مشكلة في الاتصال. جرّب تاني.'); return; }
    var d = r.data || {};
    if (!d.ok) {
      if (d.error === 'rate_limited') {
        var secs = Math.ceil(d.retry_after || 60);
        setErr('gate-error', secs < 60
          ? ('محاولات كتير غلط. استنى ' + secs + ' ثانية وجرّب تاني.')
          : ('محاولات كتير غلط. استنى ' + Math.ceil(secs / 60) + ' دقيقة وجرّب تاني.'));
        return;
      }
      if (d.error === 'bad_password' && typeof d.remaining === 'number') {
        setErr('gate-error', d.remaining > 0
          ? ('كلمة السر غلط · فاضل ' + d.remaining + ' محاولة')
          : 'كلمة السر غلط');
      } else {
        setErr('gate-error', d.error === 'bad_password' ? 'كلمة السر غلط' : 'مش قادر أدخل');
      }
      $('pass-input').value = '';
      return;
    }
    S.pass = pw;
    if (d.member) { enterChat(); return; }
    if (d.locked) {
      $('gate-step-pass').classList.add('hidden');
      $('gate-step-locked').classList.remove('hidden');
      return;
    }
    $('gate-step-pass').classList.add('hidden');
    $('gate-step-register').classList.remove('hidden');
    $('reg-name').focus();
  }

  async function register() {
    var name = $('reg-name').value.trim();
    var code = $('reg-code').value.trim();
    var code2 = $('reg-code2').value.trim();
    setErr('reg-error', '');
    if (name.length < 2) { setErr('reg-error', 'اكتب اسمك'); return; }
    if (code.length < 6) { setErr('reg-error', 'الكود ٦ حروف أو أرقام على الأقل'); return; }
    if (code !== code2) { setErr('reg-error', 'الكودين مش زي بعض'); return; }
    var b = $('reg-btn'); b.disabled = true; b.textContent = '…';
    var r = await sb.rpc('claim_seat', { p_pass: S.pass, p_name: name, p_code: code, p_device: DEVICE });
    b.disabled = false; b.textContent = 'احجز مقعدي';
    if (r.error) { setErr('reg-error', 'في مشكلة في الاتصال. جرّب تاني.'); return; }
    var d = r.data || {};
    if (!d.ok) {
      var map = {
        locked: 'المكانين اتملوا قبل ما تسجل.',
        short_code: 'الكود قصير.',
        bad_name: 'اكتب اسمك.',
        bad_password: 'كلمة السر اتغيرت. ابدأ من الأول.',
        rate_limited: 'محاولات كتير. استنى ربع ساعة.',
        device_limit: 'المقعد ده على أجهزة كتير.'
      };
      setErr('reg-error', map[d.error] || 'مش قادر أسجل المقعد.');
      return;
    }
    S.seat = d.seat; S.name = name;
    enterChat();
  }

  async function releaseSeat(seat) {
    if (!S.pass) { setErr('gate-error', 'ادخل كلمة السر الأول'); return; }
    var ok = window.confirm('متأكد إنك عايز تحرّر المقعد رقم ' + seat + '؟ الاسم والكود هيتفضّوا، واللي عليه هيسجل من جديد. الرسايل والصور هتفضل.');
    if (!ok) return;
    var r = await sb.rpc('release_seat', { p_pass: S.pass, p_seat: seat, p_device: DEVICE });
    if (r.error) { setErr('gate-error', 'في مشكلة في الاتصال. جرّب تاني.'); return; }
    var d = r.data || {};
    if (!d.ok) {
      if (d.error === 'rate_limited') {
        var secs = Math.ceil(d.retry_after || 60);
        setErr('gate-error', secs < 60 ? ('محاولات كتير. استنى ' + secs + ' ثانية.') : ('محاولات كتير. استنى ' + Math.ceil(secs / 60) + ' دقيقة.'));
        return;
      }
      var map = { bad_password: 'كلمة السر غلط.', already_empty: 'المقعد ده فاضي أصلاً.', no_seat: 'مفيش مقعد بالرقم ده.' };
      setErr('gate-error', map[d.error] || 'مش قادر أحرر المقعد.');
      return;
    }
    var box = $('release-box'); if (box) box.classList.add('hidden');
    var st = await sb.rpc('site_state'); S.state = st.data || S.state;
    if (S.state && S.state.locked) {
      setErr('gate-error', 'اتحرر المقعد ' + d.seat + '. جرّب تدخل تاني.');
    } else {
      $('gate-step-locked').classList.add('hidden');
      $('gate-step-register').classList.remove('hidden');
      setErr('reg-error', 'اتحرر المقعد ' + d.seat + ' — سجّل مكانه دلوقتي.');
    }
  }

  function wireRelease() {
    var open = $('release-open'), box = $('release-box');
    if (open && box) open.addEventListener('click', function () { box.classList.toggle('hidden'); });
    Array.prototype.forEach.call(document.querySelectorAll('.release-pick'), function (b) {
      b.addEventListener('click', function () { releaseSeat(parseInt(b.getAttribute('data-seat'), 10)); });
    });
  }

  async function reclaim() {
    var name = $('rc-name').value.trim();
    var code = $('rc-code').value.trim();
    setErr('rc-error', '');
    if (!name || !code) { setErr('rc-error', 'اكتب الاسم والكود'); return; }
    var b = $('rc-btn'); b.disabled = true; b.textContent = '…';
    var r = await sb.rpc('reclaim_seat', { p_pass: S.pass, p_name: name, p_code: code, p_device: DEVICE });
    b.disabled = false; b.textContent = 'ادخل';
    if (r.error) { setErr('rc-error', 'في مشكلة في الاتصال. جرّب تاني.'); return; }
    var d = r.data || {};
    if (!d.ok) {
      var map = {
        no_seat: 'مفيش مقعد بالاسم ده.',
        bad_code: 'الكود غلط.',
        device_limit: 'المقعد ده على أجهزة كتير. اقفل واحد الأول.',
        bad_password: 'كلمة السر اتغيرت. ابدأ من الأول.',
        rate_limited: 'محاولات كتير. استنى ربع ساعة.'
      };
      setErr('rc-error', map[d.error] || 'مش قادر أدخل.');
      return;
    }
    S.seat = d.seat; S.name = d.name || name;
    enterChat();
  }

  /* ---------------- chat ---------------- */
  var msgCache = [];

  async function enterChat() {
    if (S.ready) { show('chat'); return; }
    var st = await sb.rpc('site_state');
    S.state = st.data || {};
    S.seat = S.state.seat || S.seat;
    var mem = await sb.rpc('members');
    S.members = Array.isArray(mem.data) ? mem.data : [];
    var me = S.members.filter(function (m) { return m.seat === S.seat; })[0];
    if (me && me.name) S.name = me.name;
    renderMembers();
    if (window.XL7Msg) XL7Msg.init(S);
    (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(function () { ensureCall(); });
    if (window.XL7Push) XL7Push.wire(S);
    await loadWallpaper();
    await loadMessages();
    subscribeRealtime();
    S.ready = true;
    show('chat');
    scrollBottom(true);
    if (window.XL7Msg) setTimeout(function () { XL7Msg.afterRender(); }, 200);
  }

  function renderMembers() {
    var names = S.members.map(function (m) { return m.name; }).filter(Boolean);
    $('members-line').textContent = names.length ? names.join(' · ') : 'مقعد واحد';
    var g = $('games-with');
    if (g) g.textContent = names.length === 2 ? 'العبوا مع بعض' : 'مستني التاني يسجل';
  }

  async function loadMessages() {
    var r = await sb.from('messages').select('*').order('created_at', { ascending: false }).limit(120);
    if (r.error) { toast('مش قادر أجيب الرسائل'); return; }
    msgCache = (r.data || []).filter(function (m) {
      return !(m.hidden_for && m.hidden_for.indexOf(S.seat) >= 0);
    }).reverse();
    S.msgCache = msgCache;
    var box = $('messages');
    box.innerHTML = '';
    if (!msgCache.length) {
      box.appendChild(el('div', 'empty', 'مفيش رسائل لسه.<br>ابعت أول رسالة.'));
      return;
    }
    var lastDay = '';
    var prevMsg = null;
    /* render every row in parallel, then attach once — a serial await per message
       was the reason a long chat took seconds to appear */
    var rendered = await Promise.all(msgCache.map(function (mm) { return renderMsg(mm); }));
    var frag = document.createDocumentFragment();
    for (var i = 0; i < msgCache.length; i++) {
      var m = msgCache[i];
      var day = dayKey(m.created_at);
      if (day !== lastDay) {
        frag.appendChild(el('div', 'day-sep', dayLabel(m.created_at)));
        lastDay = day;
        prevMsg = null;
      }
      var rowEl = rendered[i];
      if (prevMsg && prevMsg.seat === m.seat && (new Date(m.created_at) - new Date(prevMsg.created_at)) < 180000 && !prevMsg.deleted_all && !m.deleted_all) {
        rowEl.classList.add('grouped');
      }
      frag.appendChild(rowEl);
      prevMsg = m;
    }
    box.appendChild(frag);
  }

  function dayKey(iso) { return new Date(iso).toDateString(); }
  function dayLabel(iso) {
    var d = new Date(iso), now = new Date();
    var same = d.toDateString() === now.toDateString();
    var y = new Date(now.getTime() - 86400000).toDateString() === d.toDateString();
    if (same) return 'النهاردة';
    if (y) return 'امبارح';
    try { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) { return d.toDateString(); }
  }
  function timeLabel(iso) {
    try { return new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  async function signedUrl(path) {
    if (S.signed[path]) return S.signed[path];
    var r = await sb.storage.from('media').createSignedUrl(path, 60 * 60 * 24 * 7);
    if (r.error) return null;
    S.signed[path] = r.data.signedUrl;
    return r.data.signedUrl;
  }

  function humanSize(n) {
    if (!n) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  /* ---------------- media download ---------------- */
  function dlName(m, url) {
    var n = m.media_name || '';
    if (!n) {
      var ext = (url || '').split('?')[0].match(/\.[a-z0-9]{2,5}$/i);
      n = (m.kind === 'image' ? 'صورة' : m.kind === 'video' ? 'فيديو' : 'ملف') + (ext ? ext[0] : '');
    }
    return n;
  }

  async function saveMedia(url, name, btn) {
    if (!url) { toast('الرابط مش جاهز'); return; }
    var P = window.XL7Progress;
    if (btn) { btn.classList.add('busy'); btn.style.setProperty('--p', '2%'); }
    if (P) P.begin('بنزّل ' + (name || 'ملف'));
    try {
      var save = function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name || 'file';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      };
      if (P) {
        var out = await P.download(url, name, save);
        if (btn) { btn.classList.remove('busy'); btn.classList.add('done'); btn.style.setProperty('--p', '100%'); }
        P.end('اتحفظ: ' + (name || 'الملف'));
        toast('اتحفظ: ' + (name || 'الملف') + ' (' + humanSize(out.bytes) + ')');
        return;
      }
      var res = await fetch(url);
      if (!res.ok) throw new Error('http ' + res.status);
      var blob = await res.blob();
      save(blob);
      if (btn) { btn.classList.remove('busy'); btn.classList.add('done'); btn.style.setProperty('--p', '100%'); }
      toast('اتحفظ: ' + (name || 'الملف'));
    } catch (e) {
      if (btn) { btn.classList.remove('busy'); btn.style.setProperty('--p', '0%'); }
      if (P) P.end('التحميل فشل', true);
      toast('التحميل فشل');
    }
  }

  function dlButton(url, name, m) {
    var b = el('button', 'dl-btn');
    b.type = 'button';
    b.setAttribute('aria-label', 'تحميل');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      saveMedia(url, dlName(m, url), b);
    });
    return b;
  }

  async function renderMsg(m) {
    var mine = m.seat === S.seat;
    var row = el('div', 'row ' + (mine ? 'mine' : 'theirs'));
    if (!mine) row.appendChild(el('div', 'who', escapeHtml(m.author_name || '')));
    var b = el('div', 'bubble');
    if (m.kind === 'image' && m.media_path) {
      var mt = m.meta || {};
      var dispPath = mt.view || m.media_path;
      var u = await signedUrl(dispPath);
      if (u) {
        var img = new Image();
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        if (mt.w && mt.h) {
          img.width = mt.w;
          img.height = mt.h;
          img.style.aspectRatio = mt.w + ' / ' + mt.h;
        }
        var thumbUrl = null;
        if (mt.thumb) thumbUrl = await signedUrl(mt.thumb);
        if (thumbUrl) {
          img.src = thumbUrl;
          img.classList.add('is-thumb');
        } else {
          img.src = u;
        }
        img.addEventListener('load', function () { img.classList.remove('is-thumb'); });
        var full = new Image();
        full.decoding = 'async';
        full.addEventListener('load', function () {
          img.src = u;
          img.classList.remove('is-thumb');
        });
        full.src = u;
        img.addEventListener('click', function () { openLightbox(u, 'image', dlName(m, u), m); });
        var wrap = el('div', 'media-wrap');
        wrap.appendChild(img);
        wrap.appendChild(dlButton(u, dlName(m, u), m));
        b.appendChild(wrap);
      }
    } else if (m.kind === 'video' && m.media_path) {
      var vu = await signedUrl(m.media_path);
      if (vu) {
        var v = document.createElement('video');
        v.src = vu + '#t=0.1';
        v.controls = true;
        v.playsInline = true;
        v.setAttribute('playsinline', '');
        v.setAttribute('webkit-playsinline', '');
        v.preload = 'metadata';
        var vmeta = m.meta || {};
        if (vmeta.thumb) {
          var pv = await signedUrl(vmeta.thumb);
          if (pv) v.poster = pv;
        }
        var vwrap = el('div', 'media-wrap video-wrap');
        var play = el('button', 'video-play');
        play.type = 'button';
        play.setAttribute('aria-label', 'تشغيل');
        play.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        play.addEventListener('click', function (e) {
          e.stopPropagation();
          v.play();
        });
        v.addEventListener('play', function () { play.classList.add('hidden'); });
        v.addEventListener('pause', function () { play.classList.remove('hidden'); });
        v.addEventListener('ended', function () { play.classList.remove('hidden'); });
        v.addEventListener('click', function () {
          if (v.paused) { v.play(); } else { v.pause(); }
        });
        vwrap.appendChild(v);
        vwrap.appendChild(play);
        vwrap.appendChild(dlButton(vu, dlName(m, vu), m));
        b.appendChild(vwrap);
      }
    } else if (m.kind === 'sticker' && (m.media_path || m.media_type === 'url')) {
      var su = m.media_type === 'url' ? m.body : await signedUrl(m.media_path);
      if (su) {
        var simg = new Image();
        simg.src = su; simg.alt = ''; simg.loading = 'lazy';
        var swrap = el('div', 'sticker-wrap own');
        swrap.appendChild(simg);
        b.appendChild(swrap);
      }
    } else if (m.kind === 'voice' && m.media_path) {
      var vurl = await signedUrl(m.media_path);
      if (vurl && window.XL7Msg) b.appendChild(XL7Msg.voicePlayer(m, vurl));
    } else if (m.kind === 'file' && m.media_path) {
      var fu = await signedUrl(m.media_path);
      var a = el('a', 'file-chip');
      a.href = fu || '#';
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = '<span class="fc-name">' + escapeHtml(m.media_name || 'ملف') + '</span>' +
        '<span class="fc-size">' + humanSize(m.media_size) + '</span>';
      var frow = el('div', 'file-row');
      frow.appendChild(a);
      frow.appendChild(dlButton(fu, dlName(m, fu), m));
      b.appendChild(frow);
    }
    if (m.body) {
      var span = el('span', 'body-text');
      span.textContent = m.body;
      b.appendChild(span);
    }
    var meta = el('span', 'meta', timeLabel(m.created_at));
    b.appendChild(meta);
    row.appendChild(b);
    if (window.XL7Msg) XL7Msg.decorate(row, b, m);
    return row;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var hdrLast = 0, hdrAcc = 0;
  function wireHeaderScroll() {
    var box = $('messages');
    if (!box) return;
    box.addEventListener('scroll', function () {
      var y = box.scrollTop;
      var dy = y - hdrLast;
      hdrLast = y;
      if (y < 40) { $('chat').classList.remove('hdr-up'); hdrAcc = 0; return; }
      hdrAcc = dy > 0 ? Math.max(0, hdrAcc + dy) : 0;
      if (hdrAcc > 26) $('chat').classList.add('hdr-up');
      else if (dy < -6) $('chat').classList.remove('hdr-up');
    }, { passive: true });
  }

  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) { /* ignore */ }
  }

  function wireNet() {
    var pill = document.createElement('div');
    pill.className = 'net-pill';
    pill.textContent = 'مفيش نت — هنبعت أول ما يرجع';
    document.body.appendChild(pill);
    var upd = function () { pill.classList.toggle('on', !navigator.onLine); };
    window.addEventListener('online', upd);
    window.addEventListener('offline', upd);
    upd();
  }

  function scrollBottom(instant) {
    var box = $('messages');
    if (!box) return;
    box.scrollTo({ top: box.scrollHeight, behavior: instant ? 'auto' : 'smooth' });
  }

  /* ---------------- send ---------------- */
  async function sendText() {
    if (window.XL7Msg && XL7Msg.editing()) { await XL7Msg.submitEdit(); return; }
    var input = $('msg-input');
    var text = input.value.trim();
    if (!text) return;
    var reply = window.XL7Msg ? XL7Msg.replyTarget() : null;
    input.value = '';
    autoGrow(input);
    var payload = { seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: 'text', body: text };
    if (reply) payload.reply_to = reply.id;
    var r = await sb.from('messages').insert(payload);
    if (r.error) { toast('الرسالة مبعتتش'); input.value = text; return; }
    if (window.XL7Msg) XL7Msg.clearReply();
    haptic(8);
    scrollBottom();
    try {
      var n = Number(localStorage.getItem('xl7.msgs') || '0') + 1;
      localStorage.setItem('xl7.msgs', String(n));
    } catch (e) { /* ignore */ }
    if (window.XL7Push) setTimeout(function () { XL7Push.maybeAsk(S); }, 900);
  }

  async function compressImage(file) {
    if (!file.type || file.type.indexOf('image/') !== 0) return file;
    if (file.size < 220 * 1024) return file;
    try {
      var bmp = await createImageBitmap(file);
      var max = 1600;
      var scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.drawImage(bmp, 0, 0, w, h);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.82); });
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { return file; }
  }

  /* a small WebP twin of every photo, so a bubble never waits on the full file */
  async function makeThumb(file) {
    try {
      var bmp = await createImageBitmap(file);
      var max = 360;
      var scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/webp', 0.62); });
      return { blob: blob, w: bmp.width, h: bmp.height };
    } catch (e) { return null; }
  }

  /* a poster frame for a video, so a bubble never shows an empty black box */
  async function makeVideoPoster(file) {
    var url = null;
    try {
      url = URL.createObjectURL(file);
      var v = document.createElement('video');
      v.src = url; v.muted = true; v.playsInline = true; v.preload = 'metadata';
      v.setAttribute('playsinline', '');
      await new Promise(function (res) { v.onloadeddata = res; v.onerror = res; setTimeout(res, 3000); });
      try {
        v.currentTime = 0.1;
        await new Promise(function (res) { v.onseeked = res; setTimeout(res, 1500); });
      } catch (e) {}
      var w = v.videoWidth || 0, h = v.videoHeight || 0;
      if (!w || !h) { URL.revokeObjectURL(url); return null; }
      var sc = Math.min(1, 480 / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * sc));
      c.height = Math.max(1, Math.round(h * sc));
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/webp', 0.7); });
      URL.revokeObjectURL(url);
      return blob ? { blob: blob, w: w, h: h } : null;
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      return null;
    }
  }

  async function uploadAndSend(input) {
    var list = (Array.isArray(input) ? input : [input]).filter(Boolean);
    var P = window.XL7Progress;
    var max = 45 * 1024 * 1024;
    var total = list.length, done = 0;
    for (var i = 0; i < list.length; i++) {
      var file = list[i];
      var nm = file.name || ('ملف ' + (i + 1));
      if (file.size > max) {
        toast('«' + nm + '» أكبر من ٤٥ ميجا (' + humanSize(file.size) + ')');
        continue;
      }
      var kind = file.type.indexOf('image/') === 0 ? 'image'
        : file.type.indexOf('video/') === 0 ? 'video' : 'file';
      var thumbInfo = null;
      if (kind === 'image') {
        thumbInfo = await makeThumb(file);
        file = await compressImage(file);
      } else if (kind === 'video') {
        thumbInfo = await makeVideoPoster(file);
      }
      var ext = (file.name.match(/\.[a-z0-9]{1,6}$/i) || [''])[0] || '';
      var base = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      var path = 'chat/' + base + ext;
      var thumbPath = null;
      if (thumbInfo && thumbInfo.blob) {
        thumbPath = 'chat/t-' + base + '.webp';
        try {
          var tr = await sb.storage.from('media').upload(thumbPath, thumbInfo.blob, { cacheControl: '31536000', upsert: false, contentType: 'image/webp' });
          if (tr.error) thumbPath = null;
        } catch (e) { thumbPath = null; }
      }
      if (P) { P.begin('برفع ' + nm); P.batch(done, total); }
      var ok = false;
      if (P) {
        var up = await P.upload(file, path, function (l, t) { P.set(l, t, 'برفع ' + nm); });
        ok = up.ok;
        if (!ok) { P.end('الرفع فشل', true); toast('الرفع فشل: ' + nm); continue; }
      } else {
        var r0 = await sb.storage.from('media').upload(path, file, { cacheControl: '31536000', upsert: false });
        ok = !r0.error;
        if (!ok) { toast('الرفع فشل'); continue; }
      }
      var r = await sb.from('messages').insert({
        seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: kind,
        body: '', media_path: path, media_name: file.name || '', media_type: file.type || '',
        media_size: file.size,
        meta: (thumbPath || thumbInfo) ? {
          thumb: thumbPath || null,
          w: thumbInfo ? thumbInfo.w : null,
          h: thumbInfo ? thumbInfo.h : null
        } : {}
      });
      if (r.error) toast('الرسالة مبعتتش');
      done++;
      if (P) {
        P.batch(done, total);
        if (done === total) P.end(total > 1 ? ('اترفع ' + done + ' من ' + total) : 'اترفع');
      }
      scrollBottom();
    }
  }

  /* ---------------- realtime ---------------- */
  var typingTimer = null;
  function subscribeRealtime() {
    sb.channel('xl7-room')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async function (p) {
        var m = p.new;
        if (msgCache.some(function (x) { return x.id === m.id; }) || document.querySelector('.row[data-id="' + m.id + '"]')) return;
        msgCache.push(m);
        var box = $('messages');
        var empty = box.querySelector('.empty');
        if (empty) empty.remove();
        box.appendChild(await renderMsg(m));
        scrollBottom();
        if (window.XL7Msg) XL7Msg.onInsert(m);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, function (p) {
        if (p.new && window.XL7Msg) XL7Msg.onUpdate(p.new);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, function (p) {
        var old = p.old || {};
        var row = document.querySelector('.row[data-id="' + old.id + '"]');
        if (row) row.remove();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_settings' }, function (p) {
        if (p.new && p.new.wallpaper) { S.wall = p.new.wallpaper; applyWallpaper(); if (!$('wall-sheet').classList.contains('hidden')) buildWallGrid(); }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, function (p) {
        if (window.XL7Games && window.XL7Games.onRow) window.XL7Games.onRow(p.new);
      })
      .on('broadcast', { event: 'typing' }, function (p) {
        if (!p.payload || p.payload.seat === S.seat) return;
        var t = $('typing');
        t.textContent = (p.payload.name || 'الطرف التاني') + ' بيكتب…';
        t.classList.remove('hidden');
        clearTimeout(typingTimer);
        typingTimer = setTimeout(function () { t.classList.add('hidden'); }, 2200);
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') S.channel = sb.channel('xl7-room');
      });
  }

  var lastTyping = 0;
  function signalTyping() {
    var now = Date.now();
    if (now - lastTyping < 1200) return;
    lastTyping = now;
    try {
      var ch = S.channel || sb.channel('xl7-room');
      ch.send({ type: 'broadcast', event: 'typing', payload: { seat: S.seat, name: S.name } });
    } catch (e) { /* ignore */ }
  }

  /* ---------------- wallpaper = theme ---------------- */
  var THEMES = window.XL7Themes || { list: [], byId: function () { return {}; }, apply: function () {}, autoFromFile: function () { return Promise.resolve(null); } };

  async function resolveTheme(w) {
    w = w || { type: 'theme', id: 'midnight' };
    if (w.type === 'theme' || w.type === 'preset' || (!w.type && w.id)) return THEMES.byId(w.id || 'midnight');
    var url = w.url || (w.path ? await signedUrl(w.path) : null);
    var t = w.theme ? JSON.parse(JSON.stringify(w.theme)) : null;
    if (!t && url) {
      t = await new Promise(function (res) {
        var im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = function () { try { res(THEMES.autoFromImage(im)); } catch (e) { res(null); } };
        im.onerror = function () { res(null); };
        im.src = url;
      });
    }
    t = t || THEMES.byId('midnight');
    var veil = t.wall || 'rgba(6,7,11,.5)';
    t = JSON.parse(JSON.stringify(t));
    t.wall = 'linear-gradient(' + veil + ',' + veil + '), url("' + (url || '') + '")';
    t.id = 'photo';
    t.name = 'صورتي';
    return t;
  }

  async function applyWallpaper() {
    if (!window.XL7Themes) return;
    var t = await resolveTheme(S.wall);
    THEMES.apply(t);
    cacheTheme(t);
  }

  /* the theme must be on screen before the lock: cache it on this device */
  function cacheTheme(t) {
    try {
      var copy = t;
      if (t.id === 'photo') {
        /* keep the palette the photo gave us, drop the signed url that will expire */
        copy = JSON.parse(JSON.stringify(t));
        copy.wall = String(copy.wall || '').replace(/url\("[^"]*"\)/g, '').replace(/,\s*\)/g, ')');
        copy.id = 'photo';
      }
      localStorage.setItem('xl7.theme.cache', JSON.stringify({ id: copy.id || 'midnight', t: copy }));
    } catch (e) { /* ignore */ }
  }

  function applyCachedTheme() {
    if (!window.XL7Themes) return;
    var c = null;
    try { c = JSON.parse(localStorage.getItem('xl7.theme.cache') || 'null'); } catch (e) { c = null; }
    var t = (c && (c.t || THEMES.byId(c.id))) || THEMES.byId('midnight');
    if (t) THEMES.apply(t);
  }

  async function loadWallpaper() {
    var r = await sb.from('chat_settings').select('wallpaper,reset_at').eq('id', 1).maybeSingle();
    if (r.data && r.data.wallpaper) S.wall = r.data.wallpaper;
    if (r.data && r.data.reset_at) {
      var seen = null;
      try { seen = localStorage.getItem('xl7.reset'); } catch (e) { seen = null; }
      if (seen !== String(r.data.reset_at)) {
        try {
          localStorage.removeItem('xl7.mywalls');
          localStorage.removeItem('xl7.msgs');
          localStorage.removeItem('xl7.push.asked');
          localStorage.setItem('xl7.reset', String(r.data.reset_at));
        } catch (e) { /* ignore */ }
      }
    }
    await applyWallpaper();
  }

  async function setWallpaper(w) {
    var r = await sb.from('chat_settings').update({
      wallpaper: w, updated_at: new Date().toISOString(), updated_by: S.seat
    }).eq('id', 1);
    if (r.error) { toast('مش قادر أحفظ الشكل'); return; }
    S.wall = w;
    await applyWallpaper();
    buildWallGrid();
    toast('الشكل اتغير للطرفين');
  }

  function sendShapeRadius(shape) {
    return shape === 'circle' ? '50%' : shape === 'rect' ? '10px' : shape === 'squircle' ? '18px' : '16px';
  }

  function myWalls() {
    try { return JSON.parse(localStorage.getItem('xl7.mywalls') || '[]'); } catch (e) { return []; }
  }
  function saveMyWall(w) {
    if (!w || !w.path) return;
    var a = myWalls().filter(function (x) { return x.path !== w.path; });
    a.unshift(w);
    try { localStorage.setItem('xl7.mywalls', JSON.stringify(a.slice(0, 30))); } catch (e) { /* full */ }
  }

  var themeFilter = 'all';

  function matchesFilter(t) {
    if (themeFilter === 'all') return true;
    if (themeFilter === 'glass') return t.style !== 'classic';
    if (themeFilter === 'classic') return t.style === 'classic';
    if (themeFilter === 'dark') return t.mode !== 'light';
    if (themeFilter === 'light') return t.mode === 'light';
    return true;
  }

  function buildWallGrid() {
    var grid = $('wall-grid');
    var mine = $('my-walls');
    if (!grid || !window.XL7Themes) return;
    grid.innerHTML = '';
    var cur = S.wall || { type: 'theme', id: 'midnight' };
    var curId = (cur.type === 'photo' || cur.type === 'image') ? 'photo' : (cur.id || 'midnight');
    THEMES.list.filter(matchesFilter).forEach(function (t) {
      var chip = el('button', 'wall-chip' + (curId === t.id ? ' active' : ''));
      chip.type = 'button';
      chip.setAttribute('aria-label', t.name);
      chip.innerHTML = '<span class="wc-bg" style="background-image:' + t.wall + '"></span>' +
        '<i class="wc-me" style="background:' + t.meBg + ';border-radius:' + (t.sendShape === 'rect' ? '3px' : '50%') + '"></i>' +
        '<span class="wc-name">' + t.name + '</span>';
      chip.addEventListener('click', function () { setWallpaper({ type: 'theme', id: t.id }); });
      grid.appendChild(chip);
    });

    if (mine) {
      mine.innerHTML = '';
      var saved = myWalls();
      if (!saved.length) {
        mine.appendChild(el('p', 'strip-empty', 'لسه مفيش صور. نزّل صورة من الاستوديو وهتتحفظ هنا.'));
      }
      saved.forEach(function (w) {
        var chip = el('button', 'wall-chip' + (cur.path === w.path ? ' active' : ''));
        chip.type = 'button';
        chip.innerHTML = '<span class="wc-bg"></span><span class="wc-name">صورتي</span>';
        mine.appendChild(chip);
        signedUrl(w.path).then(function (u) {
          var bg = chip.querySelector('.wc-bg');
          if (bg && u) bg.style.backgroundImage = 'url("' + u + '")';
        });
        chip.addEventListener('click', function () { setWallpaper(w); });
      });
    }
  }

  async function compressWall(file) {
    try {
      var bmp = await createImageBitmap(file);
      var max = 2000;
      var scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.86); });
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], (file.name || 'wall').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { return file; }
  }

  async function uploadWallpaper(file) {
    if (!file) return;
    var f = await compressWall(file);
    var ext = (f.name.match(/\.[a-z0-9]{1,6}$/i) || ['.jpg'])[0];
    var path = 'wallpapers/' + Date.now() + ext;
    toast('جارٍ رفع الصورة…');
    var up = await sb.storage.from('media').upload(path, f, { cacheControl: '31536000', upsert: true });
    if (up.error) { toast('الرفع فشل'); return; }
    var theme = null;
    try { theme = await THEMES.autoFromFile(f); } catch (e) { theme = null; }
    var w = { type: 'photo', path: path, theme: theme, at: Date.now() };
    saveMyWall(w);
    await setWallpaper(w);
  }

  /* ---------------- media lightbox ---------------- */
  function closeLightbox() {
    var lb = $('lightbox');
    if (!lb) return;
    lb.classList.add('hidden');
    var st = $('lb-stage');
    if (st) st.innerHTML = '';
  }

  function openLightbox(url, kind, name, m) {
    var lb = $('lightbox');
    var st = $('lb-stage');
    if (!lb || !st || !url) return;
    st.innerHTML = '';

    var list = [{ u: url, n: name || dlName(m || {}, url), m: m }];
    if (kind !== 'video' && S && S.msgCache) {
      list = [];
      S.msgCache.forEach(function (x) {
        if (x.kind === 'image' && x.media_path && S.signed[x.media_path]) {
          list.push({ u: S.signed[x.media_path], n: dlName(x, S.signed[x.media_path]), m: x });
        }
      });
      if (!list.some(function (x) { return x.u === url; })) list.push({ u: url, n: name || '', m: m });
    }
    var idx = Math.max(0, list.findIndex(function (x) { return x.u === url; }));

    var openA = $('lb-open');
    var dl = $('lb-dl');
    var im = null, scale = 1, tx = 0, ty = 0, startX = 0, startY = 0, pinchStart = 0, pinchScale = 1, dragging = false;

    function apply() {
      if (!im) return;
      im.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
      im.style.opacity = scale <= 1 && ty > 0 ? String(Math.max(0.35, 1 - ty / 320)) : '1';
    }
    function show(i) {
      idx = (i + list.length) % list.length;
      var item = list[idx];
      st.innerHTML = '';
      im = new Image();
      im.src = item.u;
      im.alt = item.n || '';
      im.draggable = false;
      im.className = 'lb-img';
      scale = 1; tx = 0; ty = 0;
      st.appendChild(im);
      if (openA) openA.href = item.u;
      if (dl) dl.onclick = function () { saveMedia(item.u, item.n || 'media', dl); };
      if (list.length > 1) {
        var cnt = el('div', 'lb-count', (idx + 1) + ' / ' + list.length);
        st.appendChild(cnt);
      }
    }

    if (kind === 'video') {
      var v = document.createElement('video');
      v.src = url; v.controls = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
      st.appendChild(v);
      if (openA) openA.href = url;
      if (dl) dl.onclick = function () { saveMedia(url, name || dlName(m || {}, url), dl); };
    } else {
      show(idx);
      var pts = {};
      st.addEventListener('pointerdown', function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (Object.keys(pts).length === 1) { startX = e.clientX; startY = e.clientY; dragging = true; }
        if (Object.keys(pts).length === 2) {
          var k = Object.keys(pts);
          pinchStart = Math.hypot(pts[k[0]].x - pts[k[1]].x, pts[k[0]].y - pts[k[1]].y) || 1;
          pinchScale = scale;
        }
      });
      st.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId]) return;
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        var k = Object.keys(pts);
        if (k.length === 2) {
          var d = Math.hypot(pts[k[0]].x - pts[k[1]].x, pts[k[0]].y - pts[k[1]].y) || 1;
          scale = Math.min(4, Math.max(1, pinchScale * (d / pinchStart)));
          apply();
          e.preventDefault();
          return;
        }
        if (!dragging) return;
        var dx = e.clientX - startX, dy = e.clientY - startY;
        if (scale > 1) { tx += dx; ty += dy; startX = e.clientX; startY = e.clientY; apply(); }
        else if (dy > 0 && Math.abs(dy) > Math.abs(dx)) { ty = dy; apply(); }
        else { tx = dx; apply(); }
        e.preventDefault();
      });
      function endPointer(e) {
        delete pts[e.pointerId];
        if (Object.keys(pts).length) return;
        if (!dragging) return;
        dragging = false;
        var dx = e.clientX - startX, dy = e.clientY - startY;
        if (scale > 1) { tx = 0; ty = 0; scale = 1; apply(); return; }
        if (ty > 110) { closeLightbox(); return; }
        if (dx > 70 && list.length > 1) { show(idx - 1); return; }
        if (dx < -70 && list.length > 1) { show(idx + 1); return; }
        tx = 0; ty = 0; apply();
      }
      st.addEventListener('pointerup', endPointer);
      st.addEventListener('pointercancel', endPointer);
      var lastTap = 0;
      st.addEventListener('click', function () {
        var now = Date.now();
        if (now - lastTap < 300) {
          scale = scale > 1 ? 1 : 2.2;
          tx = 0; ty = 0; apply();
        }
        lastTap = now;
      });
    }

    lb.classList.remove('hidden');
  }

  /* ---------------- mobile keyboard viewport sync ---------------- */
  function wireViewport() {
    if (!window.visualViewport) return;
    var apply = function () {
      var chat = $('chat');
      if (!chat) return;
      var h = Math.round(window.visualViewport.height);
      if (h > 200 && h < window.innerHeight - 80) {
        chat.style.height = h + 'px';
        scrollBottom(true);
      } else {
        chat.style.height = '';
      }
    };
    window.visualViewport.addEventListener('resize', apply);
  }

  /* ---------------- wiring ---------------- */
  function autoGrow(t) {
    t.style.height = 'auto';
    t.style.height = Math.min(132, t.scrollHeight) + 'px';
  }

  function wire() {
    wireHeaderScroll();
    wireNet();
    wireViewport();
    var stickerBtn = $('btn-sticker');
    var stickerBody = $('sticker-body');
    function openStickers() {
      var sheet = $('sticker-sheet');
      if (!sheet) return;
      var willOpen = sheet.classList.contains('hidden');
      sheet.classList.toggle('hidden');
      if (willOpen && stickerBody && window.XL7Msg) XL7Msg.buildStickers(stickerBody);
    }
    if (stickerBtn) {
      stickerBtn.addEventListener('click', openStickers);
      stickerBtn.addEventListener('xl7:stickers', openStickers);
    }
    var stickerClose = $('sticker-close');
    if (stickerClose) stickerClose.addEventListener('click', function () { $('sticker-sheet').classList.add('hidden'); });
    $('pass-btn').addEventListener('click', submitPass);
    wireRelease();
    $('pass-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') submitPass(); });
    $('reg-btn').addEventListener('click', register);
    $('rc-btn').addEventListener('click', reclaim);
    $('reg-switch').addEventListener('click', function () {
      $('gate-step-register').classList.add('hidden');
      $('gate-step-reclaim').classList.remove('hidden');
      $('rc-name').focus();
    });
    $('rc-switch').addEventListener('click', function () {
      $('gate-step-reclaim').classList.add('hidden');
      $('gate-step-register').classList.remove('hidden');
    });
    $('locked-retry').addEventListener('click', function () {
      $('gate-step-locked').classList.add('hidden');
      $('gate-step-reclaim').classList.remove('hidden');
      $('rc-name').focus();
    });

    $('btn-send').addEventListener('click', sendText);
    var input = $('msg-input');
    input.addEventListener('input', function () { autoGrow(input); signalTyping(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 720) { e.preventDefault(); sendText(); }
    });
    input.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items ? e.clipboardData.items : [];
      var files = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'file') {
          var f = items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) { e.preventDefault(); uploadAndSend(files); }
    });
    $('btn-attach').addEventListener('click', function () { $('file-input').click(); });
    $('file-input').addEventListener('change', function (e) {
      var fs = e.target.files ? Array.prototype.slice.call(e.target.files) : [];
      e.target.value = '';
      if (fs.length) uploadAndSend(fs);
    });

    $('btn-wall').addEventListener('click', function () {
      buildWallGrid();
      $('wall-sheet').classList.remove('hidden');
    });
    $('wall-close').addEventListener('click', function () { $('wall-sheet').classList.add('hidden'); });
    $('wall-sheet').addEventListener('click', function (e) {
      if (e.target === $('wall-sheet')) $('wall-sheet').classList.add('hidden');
    });
    var tabs = $('theme-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.theme-tab');
        if (!b) return;
        themeFilter = b.getAttribute('data-filter') || 'all';
        tabs.querySelectorAll('.theme-tab').forEach(function (t) {
          t.classList.toggle('active', t === b);
        });
        buildWallGrid();
      });
    }
    $('wall-upload').addEventListener('click', function () { $('wall-input').click(); });
    $('wall-input').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) uploadWallpaper(f);
    });
    $('wall-reset').addEventListener('click', function () {
      setWallpaper({ type: 'theme', id: 'midnight' });
      buildWallGrid();
    });

    ['search-sheet', 'gallery-sheet'].forEach(function (id) {
      var sh = $(id);
      if (sh) sh.addEventListener('click', function (e) { if (e.target === sh) sh.classList.add('hidden'); });
    });
    var lbClose = $('lb-close');
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    var lb = $('lightbox');
    if (lb) lb.addEventListener('click', function (e) { if (e.target === lb || e.target === $('lb-stage')) closeLightbox(); });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('lightbox') && !$('lightbox').classList.contains('hidden')) { closeLightbox(); return; }
      ['wall-sheet', 'search-sheet', 'gallery-sheet', 'more-sheet', 'call-choose', 'sticker-sheet'].forEach(function (id) {
        var el = $(id);
        if (el) el.classList.add('hidden');
      });
    });

    /* if someone taps call before the idle loader finished, load then hand over */
    var callBtn = $('btn-call');
    if (callBtn) callBtn.addEventListener('click', function () {
      if (!window.XL7Call) { ensureCall().then(function () { if (window.XL7Call) callBtn.click(); }); }
    }, true);
    $('btn-games').addEventListener('click', function () {
      ensureGames().then(function () { if (window.XL7Games) window.XL7Games.openHub(); });
    });
    $('games-back').addEventListener('click', function () {
      if (window.XL7Games) window.XL7Games.back();
    });
  }

  async function rerender(m) {
    var row = document.querySelector('.row[data-id="' + m.id + '"]');
    if (!row) return;
    var fresh = await renderMsg(m);
    row.replaceWith(fresh);
  }

  window.XL7App = {
    toast: toast, show: show, setWallpaper: setWallpaper, signedUrl: signedUrl,
    escapeHtml: escapeHtml, PRESETS: PRESETS, dlButton: dlButton, dlName: dlName,
    rerender: rerender, scrollBottom: scrollBottom, openLightbox: openLightbox,
    haptic: haptic, config: { url: SUPABASE_URL, key: SUPABASE_KEY }
  };

  /* الارتفاع الحقيقي للشاشة: من غير شريط المتصفح ولا الكيبورد */
  function syncAppHeight() {
    var vv = window.visualViewport;
    var h = vv ? vv.height : window.innerHeight;
    if (!h) return;
    document.documentElement.style.setProperty('--app-h', Math.round(h) + 'px');
    if (window.scrollY) window.scrollTo(0, 0);
  }
  window.addEventListener('resize', syncAppHeight);
  window.addEventListener('orientationchange', syncAppHeight);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncAppHeight);
    window.visualViewport.addEventListener('scroll', syncAppHeight);
  }
  syncAppHeight();

  document.addEventListener('DOMContentLoaded', function () {
    syncAppHeight();
    applyCachedTheme();
    wire();
    boot();
  });
})();
