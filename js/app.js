/* Xl7 — core app: gate, chat, media, wallpaper */
(function () {
  'use strict';

  var SUPABASE_URL = (window.XL7_SUPABASE && window.XL7_SUPABASE.url) || 'https://tmxvjezrydvuncpgeidg.supabase.co';
  var SUPABASE_KEY = (window.XL7_SUPABASE && window.XL7_SUPABASE.key) || 'sb_publishable_q_WmOkLkw02VO1jkmECnjA_uFIbsbD6';

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  (function () {
    var setVh = function () {
      var vv = window.visualViewport;
      var h = vv ? Math.round(vv.height) : window.innerHeight;
      var t = vv ? Math.round(vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--vh', h + 'px');
      document.documentElement.style.setProperty('--vvt', t + 'px');
    };
    setVh();
    window.addEventListener('resize', setVh);
    window.addEventListener('orientationchange', function () { setTimeout(setVh, 120); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', setVh);
      window.visualViewport.addEventListener('scroll', setVh);
    }
    document.addEventListener('focusin', function () { setTimeout(setVh, 180); });
    document.addEventListener('focusout', function () { setTimeout(setVh, 220); });
  })();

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

  /* rooms: /r/<slug> picks the room, everything else is room 1 */
  var ROOM_SLUG = null;
  S.room = 1;
  function XL7R(fn, args) { var a = args ? Object.assign({}, args) : {}; a.p_room = S.room || 1; return sb.rpc(fn, a); }
  window.XL7R = XL7R;
  function RP(p) { return "rooms/" + (S.room || 1) + "/" + String(p || "").replace(/^\/+/, ""); }
  window.XL7RP = RP;
  async function resolveRoom() {
    if (!ROOM_SLUG) { S.room = 1; return true; }
    try {
      var q = await sb.rpc("room_by_slug", { p_slug: ROOM_SLUG });
      if (q.data && q.data.ok) { S.room = q.data.room; S.roomName = q.data.name || ""; return true; }
    } catch (e) { }
    return false;
  }

  /* ---------------- trusted device / known ip ---------------- */
  function trustToken() {
    try {
      var t = localStorage.getItem('xl7_trust_tok');
      if (!t || t.length < 24) {
        var b = new Uint8Array(24);
        (window.crypto || window.msCrypto).getRandomValues(b);
        t = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        localStorage.setItem('xl7_trust_tok', t);
      }
      return t;
    } catch (e) { return ''; }
  }
  function sha256hex(s) {
    try {
      var enc = new TextEncoder().encode(s);
      return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    } catch (e) { return Promise.resolve(''); }
  }
  function clientIp() {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(''); } }, 2500);
      fetch('https://api.ipify.org?format=json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        if (!done) { done = true; clearTimeout(t); resolve((j && j.ip) || ''); }
      }).catch(function () { if (!done) { done = true; clearTimeout(t); resolve(''); } });
    });
  }
  async function trustProbe() {
    var tok = trustToken(); if (!tok) return null;
    var th = await sha256hex('xl7t:' + tok);
    var ip = await clientIp();
    var ih = ip ? await sha256hex('xl7i:' + ip) : '';
    var r = await sb.rpc('gate_probe', { p_ip: ih, p_tok: th });
    if (r.error) return null;
    return r.data || null;
  }
  async function trustRemember() {
    try {
      var tok = trustToken(); if (!tok) return;
      var th = await sha256hex('xl7t:' + tok);
      var ip = await clientIp();
      var ih = ip ? await sha256hex('xl7i:' + ip) : '';
      await sb.rpc('gate_trust_add', { p_ip: ih, p_tok: th });
    } catch (e) { }
  }
  window.XL7Trust = { probe: trustProbe, remember: trustRemember, token: trustToken };

  /* ---------------- auth boot ---------------- */
  async function boot() {
    var roomOk = await resolveRoom();
    if (!roomOk) { show('gate'); setErr('gate-error', 'الغرفة دي مش موجودة.'); return; }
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
    var st = await XL7R('site_state');
    S.state = st.data || {};
    if (S.state.member) {
      try {
        var tr = await trustProbe();
        if (tr && tr.skip) { S.trusted = tr; enterChat(); return; }
      } catch (e) { if (window.XL7Errors) XL7Errors.report(e, 'trust'); }
    }
    show('gate');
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
    var r = await XL7R('check_pass', { p_pass: pw, p_device: DEVICE });
    btn.disabled = false; btn.textContent = 'دخول';
    if (r.error) { setErr('gate-error', 'في مشكلة في الاتصال. جرّب تاني.'); return; }
    var d = r.data || {};
    if (!d.ok) {
      if (d.error === 'rate_limited') {
        setErr('gate-error', 'محاولات كتير غلط. استنى ' + Math.ceil((d.retry_after || 60) / 60) + ' دقيقة وجرّب تاني.');
        return;
      }
      setErr('gate-error', d.error === 'bad_password' ? 'كلمة السر غلط' : 'مش قادر أدخل');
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
    var r = await XL7R('claim_seat', { p_pass: S.pass, p_name: name, p_code: code, p_device: DEVICE });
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

  async function reclaim() {
    var name = $('rc-name').value.trim();
    var code = $('rc-code').value.trim();
    setErr('rc-error', '');
    if (!name || !code) { setErr('rc-error', 'اكتب الاسم والكود'); return; }
    var b = $('rc-btn'); b.disabled = true; b.textContent = '…';
    var r = await XL7R('reclaim_seat', { p_pass: S.pass, p_name: name, p_code: code, p_device: DEVICE });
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
    if (window.XL7Trust) { try { XL7Trust.remember(); } catch (e) { } }
    if (S.ready) { show('chat'); return; }
    var st = await XL7R('site_state');
    S.state = st.data || {};
    S.seat = S.state.seat || S.seat;
    var mem = await XL7R('members');
    S.members = Array.isArray(mem.data) ? mem.data : [];
    var me = S.members.filter(function (m) { return m.seat === S.seat; })[0];
    if (me && me.name) S.name = me.name;
    renderMembers();
    if (window.XL7Msg) XL7Msg.init(S);
    if (window.XL7Call) XL7Call.init(S);
    if (window.XL7Push) XL7Push.wire(S);
    await Promise.all([loadWallpaper(), loadMessages()]);

    subscribeRealtime();
    S.ready = true;
    var listBox = $('messages');
    if (listBox) { listBox.style.visibility = 'hidden'; listBox.style.overflowAnchor = 'none'; }
    show('chat');
    if (listBox) {
      listBox.style.setProperty('scroll-behavior', 'auto', 'important');
      var stick = true;
      var pinning = false;
      var pinBottom = function () {
        if (window.__xl7JumpUntil && Date.now() < window.__xl7JumpUntil) return;
        pinning = true;
        listBox.scrollTop = listBox.scrollHeight;
        setTimeout(function () { pinning = false; }, 90);      };
      var steady = 0, ticks = 0;
      var pinTimer = setInterval(function () {
        if (stick) pinBottom();
        ticks++;
        var gap = listBox.scrollHeight - listBox.scrollTop - listBox.clientHeight;
        if (gap <= 2) steady++; else steady = 0;
        if (steady >= 3 || ticks > 60) { clearInterval(pinTimer); listBox.style.visibility = ''; }
      }, 90);
      listBox.addEventListener('scroll', function () {
        if (pinning) return;
        var g = listBox.scrollHeight - listBox.scrollTop - listBox.clientHeight;
        stick = g <= 64;
      }, { passive: true });
      var repin = function () { if (stick) pinBottom(); };
      var hookMedia = function (root) {
        var ms = root.querySelectorAll('img,video,audio');
        for (var i = 0; i < ms.length; i++) {
          var m = ms[i];
          if (m.__xl7Pin) continue;
          m.__xl7Pin = 1;
          ['load', 'loadedmetadata', 'loadeddata', 'canplay', 'resize'].forEach(function (ev) { m.addEventListener(ev, repin); });
        }
      };
      hookMedia(listBox);
      if (window.ResizeObserver) {
        var ro = new ResizeObserver(function () { repin(); });
        window.__xl7Watch = function () {
          var kids = listBox.children;
          for (var i = 0; i < kids.length; i++) { try { ro.observe(kids[i]); } catch (e) {} }
        };
        try { ro.observe(listBox); } catch (e) {}
        window.__xl7Watch();
        window.__xl7RO = ro;
      }
      if (window.MutationObserver) {
        new MutationObserver(function () {
          hookMedia(listBox);
          if (window.__xl7Watch) window.__xl7Watch();
          repin();
        }).observe(listBox, { childList: true, subtree: false });
      }
      ['focus', 'orientationchange'].forEach(function (ev) { window.addEventListener(ev, function () { setTimeout(repin, 120); }); });
      window.addEventListener('resize', function () { setTimeout(repin, 120); });
    }
    if (window.XL7Msg) setTimeout(function () { XL7Msg.afterRender(); }, 200);
  }

  function renderMembers() {
    var names = S.members.map(function (m) { return m.name; }).filter(Boolean);
    $('members-line').textContent = names.length ? names.join(' · ') : 'مقعد واحد';
    var g = $('games-with');
    if (g) g.textContent = names.length === 2 ? 'العبوا مع بعض' : 'مستني التاني يسجل';
  }

  async function loadMessages() {
    var r = await sb.from('messages').select('*').order('created_at', { ascending: false }).limit(500);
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
    var mediaPaths = [];
    for (var pIdx = 0; pIdx < msgCache.length; pIdx++) {
      var pm = msgCache[pIdx];
      if (pm.media_path && pm.media_type !== 'url') mediaPaths.push(pm.media_path);
      if (pm.meta && pm.meta.thumb) mediaPaths.push(pm.meta.thumb);
    }
    if (mediaPaths.length) await signedUrls(mediaPaths);

    var frag = document.createDocumentFragment();
    var lastDay = '';
    var prevMsg = null;
    for (var i = 0; i < msgCache.length; i++) {
      var m = msgCache[i];
      var day = dayKey(m.created_at);
      if (day !== lastDay) {
        frag.appendChild(el('div', 'day-sep', dayLabel(m.created_at)));
        lastDay = day;
        prevMsg = null;
      }
      var rowEl = await renderMsg(m);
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

  var SIGNED_TTL_MS = 1000 * 60 * 60 * 24 * 6;
  var SIGNED_MAX = 400;
  var signedMeta = {};
  var signedInflight = {};

  function getCachedSigned(path) {
    var u = S.signed[path];
    var exp = signedMeta[path];
    if (u && exp && Date.now() < exp) return u;
    if (u) { delete S.signed[path]; delete signedMeta[path]; }
    return null;
  }

  function setCachedSigned(path, url) {
    if (!path || !url) return;
    var keys = Object.keys(S.signed);
    if (keys.length >= SIGNED_MAX && !S.signed[path]) {
      delete S.signed[keys[0]];
      delete signedMeta[keys[0]];
    }
    S.signed[path] = url;
    signedMeta[path] = Date.now() + SIGNED_TTL_MS;
  }

  async function signedUrls(paths) {
    var out = {};
    var need = [];
    var seen = {};
    for (var i = 0; i < (paths || []).length; i++) {
      var p = paths[i];
      if (!p || seen[p]) continue;
      seen[p] = 1;
      var hit = getCachedSigned(p);
      if (hit) out[p] = hit;
      else need.push(p);
    }
    if (!need.length) return out;
    if (sb.storage.from('media').createSignedUrls) {
      try {
        var r = await sb.storage.from('media').createSignedUrls(need, 60 * 60 * 24 * 7);
        if (!r.error && Array.isArray(r.data)) {
          for (var j = 0; j < r.data.length; j++) {
            var item = r.data[j];
            if (item && item.path && item.signedUrl && !item.error) {
              setCachedSigned(item.path, item.signedUrl);
              out[item.path] = item.signedUrl;
            }
          }
          return out;
        }
      } catch (e) { /* fall back to individual signing */ }
    }
    await Promise.all(need.map(async function (p) {
      var u = await signedUrl(p);
      if (u) out[p] = u;
    }));
    return out;
  }

  async function signedUrl(path) {
    if (!path) return null;
    var hit = getCachedSigned(path);
    if (hit) return hit;
    if (signedInflight[path]) return signedInflight[path];
    var prom = sb.storage.from('media').createSignedUrl(path, 60 * 60 * 24 * 7).then(function (r) {
      delete signedInflight[path];
      if (r.error || !r.data || !r.data.signedUrl) return null;
      setCachedSigned(path, r.data.signedUrl);
      return r.data.signedUrl;
    }, function () {
      delete signedInflight[path];
      return null;
    });
    signedInflight[path] = prom;
    return prom;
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

  var VID_POS_KEY = 'xl7.vpos';
  var vidPosMem = null;
  function loadVidPosMap() {
    if (vidPosMem) return vidPosMem;
    try { vidPosMem = JSON.parse(sessionStorage.getItem(VID_POS_KEY) || '{}') || {}; } catch (e) { vidPosMem = {}; }
    return vidPosMem;
  }
  function getVidPos(key) {
    if (!key) return 0;
    var v = Number(loadVidPosMap()[key] || 0);
    return isFinite(v) && v > 0.5 ? v : 0;
  }
  function setVidPos(key, sec) {
    if (!key) return;
    var map = loadVidPosMap();
    if (!sec || !isFinite(sec) || sec < 0.5) delete map[key];
    else map[key] = Math.round(sec * 10) / 10;
    try {
      var keys = Object.keys(map);
      if (keys.length > 60) delete map[keys[0]];
      sessionStorage.setItem(VID_POS_KEY, JSON.stringify(map));
    } catch (e) { /* ignore quota */ }
  }
  function formatDur(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    if (h > 0) return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function applyMediaAspect(wrap, meta) {
    if (!meta || !meta.w || !meta.h) return;
    var w = Number(meta.w), h = Number(meta.h);
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return;
    var ratio = Math.max(0.55, Math.min(2.2, w / h));
    wrap.style.aspectRatio = w + ' / ' + h;
    wrap.dataset.ar = ratio.toFixed(3);
  }

  async function renderMsg(m) {
    var mine = m.seat === S.seat;
    var row = el('div', 'row ' + (mine ? 'mine' : 'theirs'));
    if (!mine) row.appendChild(el('div', 'who', escapeHtml(m.author_name || '')));
    var b = el('div', 'bubble');
    var mmeta = (m.meta && typeof m.meta === 'object') ? m.meta : {};
    if (m.kind === 'image' && m.media_path) {
      var u = await signedUrl(m.media_path);
      if (u) {
        var wrap = el('div', 'media-wrap img-frame');
        applyMediaAspect(wrap, mmeta);
        var thumbUrl = mmeta.thumb ? await signedUrl(mmeta.thumb) : '';
        if (thumbUrl) {
          var th = new Image();
          th.className = 'media-thumb';
          th.src = thumbUrl;
          th.loading = 'lazy';
          th.decoding = 'async';
          th.alt = '';
          th.setAttribute('aria-hidden', 'true');
          wrap.appendChild(th);
        }
        var img = new Image();
        img.className = 'media-full' + (thumbUrl ? ' blur-up' : '');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.alt = '';
        if (mmeta.w && mmeta.h) { img.width = mmeta.w; img.height = mmeta.h; }
        var markLoaded = function () {
          img.classList.add('is-loaded');
          wrap.classList.add('is-loaded');
        };
        img.addEventListener('load', markLoaded);
        img.addEventListener('error', markLoaded);
        img.src = u;
        if (img.complete && img.naturalWidth > 0) markLoaded();
        wrap.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('.dl-btn')) return;
          openLightbox(u, 'image', dlName(m, u), m);
        });
        wrap.appendChild(img);
        wrap.appendChild(dlButton(u, dlName(m, u), m));
        b.appendChild(wrap);
      }
    } else if (m.kind === 'video' && m.media_path) {
      var vu = await signedUrl(m.media_path);
      if (vu) {
        var posKey = m.id || m.media_path;
        var vposter = mmeta.thumb ? await signedUrl(mmeta.thumb) : '';
        var vwrap = el('div', 'media-wrap vid-wrap');
        applyMediaAspect(vwrap, mmeta);
        var v = document.createElement('video');
        v.className = 'vid-el';
        v.src = vu;
        v.playsInline = true;
        v.setAttribute('playsinline', '');
        v.setAttribute('webkit-playsinline', '');
        v.preload = 'metadata';
        if (vposter) v.poster = vposter;

        var playBtn = el('button', 'vid-play', '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>');
        playBtn.type = 'button';
        playBtn.setAttribute('aria-label', 'تشغيل الفيديو');

        var bar = el('div', 'vid-bar');
        var track = el('div', 'vid-track');
        track.setAttribute('role', 'slider');
        track.setAttribute('aria-label', 'شريط تقدم الفيديو');
        var fill = el('div', 'vid-fill');
        track.appendChild(fill);
        var timeEl = el('span', 'vid-time', mmeta.dur ? formatDur(mmeta.dur) : '0:00');
        var fsBtn = el('button', 'vid-fs', '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>');
        fsBtn.type = 'button';
        fsBtn.setAttribute('aria-label', 'ملء الشاشة');
        bar.appendChild(track);
        bar.appendChild(timeEl);
        bar.appendChild(fsBtn);

        var lastSaveAt = 0;
        var syncUi = function () {
          var dur = (isFinite(v.duration) && v.duration > 0) ? v.duration : (Number(mmeta.dur) || 0);
          var cur = v.currentTime || 0;
          var pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
          fill.style.width = pct.toFixed(1) + '%';
          if (v.paused && cur < 0.2 && dur > 0) timeEl.textContent = formatDur(dur);
          else if (dur > 0) timeEl.textContent = formatDur(cur) + ' / ' + formatDur(dur);
          else timeEl.textContent = formatDur(cur);
        };
        var restorePos = function () {
          var saved = getVidPos(posKey);
          if (saved > 0.5 && isFinite(v.duration) && saved < v.duration - 0.8) {
            try { v.currentTime = saved; } catch (e) { /* ignore */ }
          }
          syncUi();
        };
        v.addEventListener('loadedmetadata', restorePos);
        v.addEventListener('play', function () { vwrap.classList.add('is-playing'); syncUi(); });
        v.addEventListener('pause', function () {
          vwrap.classList.remove('is-playing');
          if (!v.ended) setVidPos(posKey, v.currentTime);
          syncUi();
        });
        v.addEventListener('ended', function () {
          vwrap.classList.remove('is-playing');
          setVidPos(posKey, 0);
          fill.style.width = '100%';
        });
        v.addEventListener('timeupdate', function () {
          syncUi();
          var now = Date.now();
          if (now - lastSaveAt > 900) {
            lastSaveAt = now;
            setVidPos(posKey, v.currentTime);
          }
        });
        var togglePlay = function (e) {
          e.stopPropagation();
          if (v.paused) {
            if (v.ended) { try { v.currentTime = 0; } catch (err) {} }
            v.play().catch(function () { v.controls = true; });
          } else {
            v.pause();
          }
        };
        playBtn.addEventListener('click', togglePlay);
        v.addEventListener('click', togglePlay);
        track.addEventListener('click', function (e) {
          e.stopPropagation();
          var rect = track.getBoundingClientRect();
          if (!rect.width || !isFinite(v.duration) || v.duration <= 0) return;
          var pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          try { v.currentTime = pct * v.duration; } catch (err) {}
          setVidPos(posKey, v.currentTime);
          syncUi();
        });
        fsBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (v.webkitEnterFullscreen) { try { v.webkitEnterFullscreen(); return; } catch (err) {} }
          if (v.requestFullscreen) { v.requestFullscreen().catch(function () {}); return; }
          openLightbox(vu, 'video', dlName(m, vu), m);
        });

        vwrap.appendChild(v);
        vwrap.appendChild(playBtn);
        vwrap.appendChild(bar);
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

  function canvasToBlob(canvas, mime, q) {
    return new Promise(function (res) {
      try { canvas.toBlob(res, mime, q); } catch (e) { res(null); }
    });
  }

  async function encodeWebpOrJpeg(canvas, qWebp, qJpeg) {
    var blob = await canvasToBlob(canvas, 'image/webp', qWebp);
    if (blob && blob.type === 'image/webp') return { blob: blob, ext: '.webp', type: 'image/webp' };
    blob = await canvasToBlob(canvas, 'image/jpeg', qJpeg);
    if (blob) return { blob: blob, ext: '.jpg', type: 'image/jpeg' };
    return null;
  }

  function detectLetterbox(canvas) {
    var w = canvas.width, h = canvas.height;
    if (w < 120 || h < 120) return null;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    var data;
    try { data = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    var sx = Math.max(1, Math.floor(w / 160));
    var sy = Math.max(1, Math.floor(h / 160));
    var isDarkRow = function (y) {
      var total = 0, dark = 0;
      var off = y * w * 4;
      for (var x = 0; x < w; x += sx) {
        var i = off + x * 4;
        var lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        if (lum < 16) dark++;
        total++;
      }
      return total > 0 && (dark / total) >= 0.92;
    };
    var isDarkCol = function (x) {
      var total = 0, dark = 0;
      for (var y = 0; y < h; y += sy) {
        var i = (y * w + x) * 4;
        var lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        if (lum < 16) dark++;
        total++;
      }
      return total > 0 && (dark / total) >= 0.92;
    };
    var maxT = Math.floor(h * 0.35), maxL = Math.floor(w * 0.35);
    var top = 0, bottom = h - 1, left = 0, right = w - 1;
    while (top < maxT && isDarkRow(top)) top++;
    while (bottom > h - 1 - maxT && isDarkRow(bottom)) bottom--;
    while (left < maxL && isDarkCol(left)) left++;
    while (right > w - 1 - maxL && isDarkCol(right)) right--;
    var cw = right - left + 1, ch = bottom - top + 1;
    var trimmedX = (w - cw) / w, trimmedY = (h - ch) / h;
    if ((trimmedX < 0.04 && trimmedY < 0.04) || cw < 80 || ch < 80 || (cw * ch) / (w * h) < 0.25) return null;
    return { x: left, y: top, w: cw, h: ch };
  }

  async function makeThumbFile(srcCanvas, maxDim, baseName) {
    var s = Math.min(1, maxDim / Math.max(srcCanvas.width, srcCanvas.height));
    var tw = Math.max(1, Math.round(srcCanvas.width * s));
    var th = Math.max(1, Math.round(srcCanvas.height * s));
    var tc = document.createElement('canvas');
    tc.width = tw; tc.height = th;
    tc.getContext('2d').drawImage(srcCanvas, 0, 0, tw, th);
    var enc = await encodeWebpOrJpeg(tc, 0.62, 0.62);
    if (enc && enc.blob.size > 15 * 1024 && maxDim > 260) {
      var s2 = Math.min(1, 260 / Math.max(srcCanvas.width, srcCanvas.height));
      var tc2 = document.createElement('canvas');
      tc2.width = Math.max(1, Math.round(srcCanvas.width * s2));
      tc2.height = Math.max(1, Math.round(srcCanvas.height * s2));
      tc2.getContext('2d').drawImage(srcCanvas, 0, 0, tc2.width, tc2.height);
      var enc2 = await encodeWebpOrJpeg(tc2, 0.5, 0.5);
      if (enc2 && enc2.blob.size < enc.blob.size) enc = enc2;
    }
    if (!enc) return null;
    return new File([enc.blob], baseName + enc.ext, { type: enc.type });
  }

  async function compressImage(file) {
    var empty = { file: file, thumbFile: null, viewFile: null, viewThumbFile: null, width: 0, height: 0, viewW: 0, viewH: 0 };
    if (!file || !file.type || file.type.indexOf('image/') !== 0) return empty;
    if (/gif|svg/i.test(file.type)) return empty;
    var bmp = null;
    var revokeTmp = '';
    try {
      try {
        bmp = await createImageBitmap(file);
      } catch (bmErr) {
        revokeTmp = URL.createObjectURL(file);
        bmp = await new Promise(function (resolve, reject) {
          var im = new Image();
          im.onload = function () { resolve(im); };
          im.onerror = reject;
          im.src = revokeTmp;
        });
      }
      var bw = bmp.width || bmp.naturalWidth || 0;
      var bh = bmp.height || bmp.naturalHeight || 0;
      if (!bw || !bh) return empty;
      var max = 1600;
      var scale = Math.min(1, max / Math.max(bw, bh));
      var w = Math.max(1, Math.round(bw * scale));
      var h = Math.max(1, Math.round(bh * scale));
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.drawImage(bmp, 0, 0, w, h);
      var baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
      var mainEnc = await encodeWebpOrJpeg(c, 0.68, 0.72);
      var mainFile = file;
      if (mainEnc && (mainEnc.blob.size < file.size || scale < 1 || !/webp|jpeg/i.test(file.type))) {
        mainFile = new File([mainEnc.blob], baseName + mainEnc.ext, { type: mainEnc.type });
      }
      var thumbFile = await makeThumbFile(c, 360, 't-' + baseName);
      var viewFile = null, viewThumbFile = null, viewW = w, viewH = h;
      var crop = detectLetterbox(c);
      if (crop) {
        var vc = document.createElement('canvas');
        vc.width = crop.w; vc.height = crop.h;
        vc.getContext('2d').drawImage(c, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
        var venc = await encodeWebpOrJpeg(vc, 0.68, 0.72);
        if (venc) {
          viewFile = new File([venc.blob], baseName + '-c' + venc.ext, { type: venc.type });
          viewThumbFile = await makeThumbFile(vc, 360, 't-' + baseName + '-c');
          viewW = crop.w; viewH = crop.h;
        }
      }
      return {
        file: mainFile,
        thumbFile: thumbFile,
        viewFile: viewFile,
        viewThumbFile: viewThumbFile,
        width: w,
        height: h,
        viewW: viewW,
        viewH: viewH
      };
    } catch (e) {
      return empty;
    } finally {
      if (bmp && typeof bmp.close === 'function') { try { bmp.close(); } catch (err) {} }
      if (revokeTmp) { try { URL.revokeObjectURL(revokeTmp); } catch (err) {} }
    }
  }

  function extractVideoPoster(file) {
    return new Promise(function (resolve) {
      var done = false;
      var objUrl = '';
      var v = document.createElement('video');
      var finish = function (res) {
        if (done) return;
        done = true;
        clearTimeout(tmo);
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
        if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (e) {} }
        resolve(res);
      };
      var tmo = setTimeout(function () { finish({ thumbFile: null, width: 0, height: 0, dur: 0 }); }, 4200);
      try {
        objUrl = URL.createObjectURL(file);
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.src = objUrl;
        var grab = function () {
          try {
            var vw = v.videoWidth || 0, vh = v.videoHeight || 0;
            var dur = (isFinite(v.duration) && v.duration > 0) ? Math.round(v.duration) : 0;
            if (!vw || !vh) { finish({ thumbFile: null, width: 0, height: 0, dur: dur }); return; }
            var scale = Math.min(1, 360 / Math.max(vw, vh));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(vw * scale));
            c.height = Math.max(1, Math.round(vh * scale));
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            encodeWebpOrJpeg(c, 0.62, 0.62).then(function (enc) {
              var tf = enc ? new File([enc.blob], 'poster' + enc.ext, { type: enc.type }) : null;
              finish({ thumbFile: tf, width: vw, height: vh, dur: dur });
            });
          } catch (e) { finish({ thumbFile: null, width: 0, height: 0, dur: 0 }); }
        };
        v.addEventListener('seeked', grab, { once: true });
        v.addEventListener('error', function () { finish({ thumbFile: null, width: 0, height: 0, dur: 0 }); }, { once: true });
        v.addEventListener('loadedmetadata', function () {
          var target = Math.min(0.1, isFinite(v.duration) && v.duration > 0 ? v.duration * 0.5 : 0);
          try { v.currentTime = target; } catch (e) { grab(); }
        }, { once: true });
      } catch (e) {
        finish({ thumbFile: null, width: 0, height: 0, dur: 0 });
      }
    });
  }

  async function uploadSilent(file, path) {
    if (!file || !path) return false;
    try {
      var r = await sb.storage.from('media').upload(path, file, {
        cacheControl: '31536000',
        upsert: false,
        contentType: file.type || undefined
      });
      return !r.error;
    } catch (e) { return false; }
  }

  function fileExt(f, fallback) {
    var m = (f && f.name) ? f.name.match(/\.[a-z0-9]{1,6}$/i) : null;
    return m ? m[0].toLowerCase() : (fallback || '');
  }

  async function insertMessageSafe(payload) {
    var r = await sb.from('messages').insert(payload);
    if (r.error && payload.meta && /meta|column|schema/i.test(String(r.error.message || ''))) {
      var stripped = Object.assign({}, payload);
      delete stripped.meta;
      r = await sb.from('messages').insert(stripped);
    }
    return r;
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
      var baseId = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      var meta = {};
      var uploadFile = file;
      var path = RP('chat/' + baseId + fileExt(file, ''));
      var displayName = file.name || '';
      var displayType = file.type || '';
      var displaySize = file.size;

      if (kind === 'image') {
        var pack = await compressImage(file);
        uploadFile = pack.file;
        var mainExt = fileExt(pack.file, '.jpg');
        path = RP('chat/' + baseId + mainExt);
        if (pack.width && pack.height) { meta.w = pack.width; meta.h = pack.height; }
        displayName = pack.file.name || displayName;
        displayType = pack.file.type || displayType;
        displaySize = pack.file.size;

        if (P) { P.begin('برفع ' + nm); P.batch(done, total); }
        var okImg = false;
        if (P) {
          var upImg = await P.upload(uploadFile, path, function (l, t) { P.set(l, t, 'برفع ' + nm); });
          okImg = upImg.ok;
          if (!okImg) { P.end('الرفع فشل', true); toast('الرفع فشل: ' + nm); continue; }
        } else {
          okImg = await uploadSilent(uploadFile, path);
          if (!okImg) { toast('الرفع فشل'); continue; }
        }

        if (pack.thumbFile) {
          var tPath = RP('chat/t-' + baseId + fileExt(pack.thumbFile, '.webp'));
          if (await uploadSilent(pack.thumbFile, tPath)) meta.thumb = tPath;
        }
        if (pack.viewFile) {
          var vPath = RP('chat/' + baseId + '-c' + fileExt(pack.viewFile, mainExt));
          if (await uploadSilent(pack.viewFile, vPath)) {
            meta.view_of = path;
            path = vPath;
            if (pack.viewW && pack.viewH) { meta.w = pack.viewW; meta.h = pack.viewH; }
            displayName = pack.viewFile.name || displayName;
            displayType = pack.viewFile.type || displayType;
            displaySize = pack.viewFile.size;
            if (pack.viewThumbFile) {
              var vtPath = RP('chat/t-' + baseId + '-c' + fileExt(pack.viewThumbFile, '.webp'));
              if (await uploadSilent(pack.viewThumbFile, vtPath)) meta.thumb = vtPath;
            }
          }
        }
      } else if (kind === 'video') {
        var poster = await extractVideoPoster(file);
        if (poster.width && poster.height) { meta.w = poster.width; meta.h = poster.height; }
        if (poster.dur) meta.dur = poster.dur;

        if (P) { P.begin('برفع ' + nm); P.batch(done, total); }
        var okVid = false;
        if (P) {
          var upVid = await P.upload(uploadFile, path, function (l, t) { P.set(l, t, 'برفع ' + nm); });
          okVid = upVid.ok;
          if (!okVid) { P.end('الرفع فشل', true); toast('الرفع فشل: ' + nm); continue; }
        } else {
          okVid = await uploadSilent(uploadFile, path);
          if (!okVid) { toast('الرفع فشل'); continue; }
        }
        if (poster.thumbFile) {
          var vpPath = RP('chat/t-' + baseId + fileExt(poster.thumbFile, '.webp'));
          if (await uploadSilent(poster.thumbFile, vpPath)) meta.thumb = vpPath;
        }
      } else {
        if (P) { P.begin('برفع ' + nm); P.batch(done, total); }
        var ok = false;
        if (P) {
          var up = await P.upload(uploadFile, path, function (l, t) { P.set(l, t, 'برفع ' + nm); });
          ok = up.ok;
          if (!ok) { P.end('الرفع فشل', true); toast('الرفع فشل: ' + nm); continue; }
        } else {
          ok = await uploadSilent(uploadFile, path);
          if (!ok) { toast('الرفع فشل'); continue; }
        }
      }

      var payload = {
        seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: kind,
        body: '', media_path: path, media_name: displayName, media_type: displayType,
        media_size: displaySize
      };
      if (Object.keys(meta).length) payload.meta = meta;
      var r = await insertMessageSafe(payload);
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
  var roomCh = null;
  function subscribeRealtime() {
    if (roomCh) return;
    roomCh = sb.channel('xl7-room')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async function (p) {
        var m = p.new;
        if (msgCache.some(function (x) { return x.id === m.id; }) || document.querySelector('.row[data-id="' + m.id + '"]')) return;
        var prev = msgCache.length ? msgCache[msgCache.length - 1] : null;
        msgCache.push(m);
        var box = $('messages');
        var empty = box.querySelector('.empty');
        if (empty) empty.remove();
        var prevDay = prev ? dayKey(prev.created_at) : '';
        var curDay = dayKey(m.created_at);
        if (curDay !== prevDay) {
          box.appendChild(el('div', 'day-sep', dayLabel(m.created_at)));
        }
        var rowEl = await renderMsg(m);
        if (prev && curDay === prevDay && prev.seat === m.seat && (new Date(m.created_at) - new Date(prev.created_at)) < 180000 && !prev.deleted_all && !m.deleted_all) {
          rowEl.classList.add('grouped');
        }
        box.appendChild(rowEl);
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
        var ml = $('members-line');
        if (!ml) return;
        if (!ml.dataset.base) ml.dataset.base = ml.textContent || '';
        ml.textContent = (p.payload.name || 'الطرف التاني') + ' بيكتب…';
        ml.classList.add('is-typing');
        clearTimeout(typingTimer);
        typingTimer = setTimeout(function () {
          ml.textContent = ml.dataset.base || '';
          ml.classList.remove('is-typing');
        }, 2200);
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') S.channel = roomCh;
      });
  }

  var lastTyping = 0;
  function signalTyping() {
    var now = Date.now();
    if (now - lastTyping < 1200) return;
    lastTyping = now;
    try {
      if (S.channel) {
        S.channel.send({ type: 'broadcast', event: 'typing', payload: { seat: S.seat, name: S.name } });
      }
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
    t = t || JSON.parse(JSON.stringify(THEMES.byId('midnight')));
    var veil = t.wall || 'rgba(6,7,11,.5)';
    var safeUrl = url ? String(url).replace(/["'()\\]/g, '') : '';
    t.wall = safeUrl ? ('linear-gradient(' + veil + ',' + veil + '), url("' + safeUrl + '")') : veil;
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
    var gridFrag = document.createDocumentFragment();
    THEMES.list.filter(matchesFilter).forEach(function (t) {
      var chip = el('button', 'wall-chip' + (curId === t.id ? ' active' : ''));
      chip.type = 'button';
      chip.setAttribute('aria-label', t.name);
      var bgSpan = el('span', 'wc-bg');
      bgSpan.style.backgroundImage = t.wall;
      var dot = el('i', 'wc-me');
      dot.style.background = t.meBg;
      dot.style.borderRadius = t.sendShape === 'rect' ? '3px' : '50%';
      var nm = el('span', 'wc-name');
      nm.textContent = t.name;
      chip.appendChild(bgSpan);
      chip.appendChild(dot);
      chip.appendChild(nm);
      chip.addEventListener('click', function () { setWallpaper({ type: 'theme', id: t.id }); });
      gridFrag.appendChild(chip);
    });
    grid.appendChild(gridFrag);

    if (mine) {
      mine.innerHTML = '';
      var saved = myWalls();
      if (!saved.length) {
        mine.appendChild(el('p', 'strip-empty', 'لسه مفيش صور. نزّل صورة من الاستوديو وهتتحفظ هنا.'));
      }
      var mineFrag = document.createDocumentFragment();
      var wallPaths = saved.map(function (w) { return w.path; }).filter(Boolean);
      var signedMapPromise = wallPaths.length ? signedUrls(wallPaths) : Promise.resolve({});
      saved.forEach(function (w) {
        var chip = el('button', 'wall-chip' + (cur.path === w.path ? ' active' : ''));
        chip.type = 'button';
        var bg = el('span', 'wc-bg');
        var nm = el('span', 'wc-name');
        nm.textContent = 'صورتي';
        chip.appendChild(bg);
        chip.appendChild(nm);
        signedMapPromise.then(function (map) {
          var u = map && map[w.path];
          if (u) bg.style.backgroundImage = 'url("' + String(u).replace(/["'()\\]/g, '') + '")';
        });
        chip.addEventListener('click', function () { setWallpaper(w); });
        mineFrag.appendChild(chip);
      });
      mine.appendChild(mineFrag);
    }
  }

  async function compressWall(file) {
    var bmp = null;
    try {
      bmp = await createImageBitmap(file);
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
    finally {
      if (bmp && typeof bmp.close === 'function') { try { bmp.close(); } catch (err) {} }
    }
  }

  async function uploadWallpaper(file) {
    if (!file) return;
    var f = await compressWall(file);
    var ext = (f.name.match(/\.[a-z0-9]{1,6}$/i) || ['.jpg'])[0];
    var path = RP('wallpapers/' + Date.now() + ext);
    toast('جارٍ رفع الصورة…');
    var up = await sb.storage.from('media').upload(path, f, { cacheControl: '31536000', upsert: true, contentType: f.type || undefined });
    if (up.error) { toast('الرفع فشل'); return; }
    var theme = null;
    try { theme = await THEMES.autoFromFile(f); } catch (e) { theme = null; }
    var w = { type: 'photo', path: path, theme: theme, at: Date.now() };
    saveMyWall(w);
    await setWallpaper(w);
  }

  /* ---------------- media lightbox ---------------- */
  var lbItems = [], lbIndex = -1, lbZoom = 1, lbPanX = 0, lbPanY = 0;

  function applyLbTransform(im) {
    if (!im) im = $('lb-stage') && $('lb-stage').querySelector('img');
    if (!im) return;
    im.style.transform = lbZoom > 1
      ? 'translate3d(' + lbPanX + 'px,' + lbPanY + 'px,0) scale(' + lbZoom + ')'
      : '';
    im.classList.toggle('is-zoomed', lbZoom > 1);
  }

  function resetLbZoom() {
    lbZoom = 1; lbPanX = 0; lbPanY = 0;
    applyLbTransform();
  }

  function updateLbChrome() {
    var cnt = $('lb-counter'), prev = $('lb-prev'), next = $('lb-next');
    var many = lbItems.length > 1;
    if (cnt) {
      if (many && lbIndex >= 0) {
        cnt.textContent = (lbIndex + 1) + ' / ' + lbItems.length;
        cnt.classList.remove('hidden');
      } else {
        cnt.textContent = '';
        cnt.classList.add('hidden');
      }
    }
    if (prev) prev.classList.toggle('hidden', !many || lbIndex <= 0);
    if (next) next.classList.toggle('hidden', !many || lbIndex >= lbItems.length - 1);
  }

  async function showLbAt(idx) {
    if (idx < 0 || idx >= lbItems.length) return;
    lbIndex = idx;
    resetLbZoom();
    var m = lbItems[idx];
    var url = await signedUrl(m.media_path);
    if (!url || lbIndex !== idx) return;
    renderLbMedia(url, m.kind === 'video' ? 'video' : 'image', dlName(m, url), m);
    updateLbChrome();
    [idx - 1, idx + 1].forEach(function (k) {
      var it = lbItems[k];
      if (!it || !it.media_path || it.kind === 'video') return;
      signedUrl(it.media_path).then(function (nu) { if (nu) { var pre = new Image(); pre.src = nu; } });
    });
  }

  function lbStep(delta) {
    if (lbItems.length < 2) return;
    var next = lbIndex + delta;
    if (next >= 0 && next < lbItems.length) showLbAt(next);
  }

  function closeLightbox() {
    var lb = $('lightbox');
    if (!lb) return;
    lb.classList.add('hidden');
    var st = $('lb-stage');
    if (st) st.innerHTML = '';
    lbItems = [];
    lbIndex = -1;
    resetLbZoom();
    updateLbChrome();
  }

  function attachLbGestures(im) {
    var lastTap = 0, startX = 0, startY = 0, dragX = 0, dragY = 0, basePanX = 0, basePanY = 0;
    var down = false, moved = false;
    im.addEventListener('pointerdown', function (e) {
      down = true; moved = false;
      startX = e.clientX; startY = e.clientY;
      dragX = 0; dragY = 0;
      basePanX = lbPanX; basePanY = lbPanY;
      im.style.transition = 'none';
      try { im.setPointerCapture(e.pointerId); } catch (err) {}
    });
    im.addEventListener('pointermove', function (e) {
      if (!down) return;
      dragX = e.clientX - startX;
      dragY = e.clientY - startY;
      if (Math.abs(dragX) > 8 || Math.abs(dragY) > 8) moved = true;
      if (lbZoom > 1 && moved) {
        var maxX = (window.innerWidth * (lbZoom - 1)) / 2;
        var maxY = (window.innerHeight * (lbZoom - 1)) / 2;
        lbPanX = Math.max(-maxX, Math.min(maxX, basePanX + dragX));
        lbPanY = Math.max(-maxY, Math.min(maxY, basePanY + dragY));
        applyLbTransform(im);
      }
    });
    im.addEventListener('pointerup', function (e) {
      if (!down) return;
      down = false;
      im.style.transition = '';
      if (!moved) {
        var now = Date.now();
        var rect = im.getBoundingClientRect();
        var ox = (rect.left + rect.width / 2) - e.clientX;
        var oy = (rect.top + rect.height / 2) - e.clientY;
        if (now - lastTap < 280) {
          lastTap = 0;
          if (lbZoom > 1) resetLbZoom();
          else {
            lbZoom = 2.2;
            lbPanX = Math.max(-window.innerWidth * 0.6, Math.min(window.innerWidth * 0.6, ox * 1.1));
            lbPanY = Math.max(-window.innerHeight * 0.6, Math.min(window.innerHeight * 0.6, oy * 1.1));
            applyLbTransform(im);
          }
          return;
        }
        lastTap = now;
        return;
      }
      if (lbZoom <= 1 && lbItems.length > 1 && Math.abs(dragX) > 56 && Math.abs(dragX) > Math.abs(dragY)) {
        lbStep(dragX < 0 ? 1 : -1);
      }
    });
    im.addEventListener('pointercancel', function () { down = false; im.style.transition = ''; });
  }

  function renderLbMedia(url, kind, name, m) {
    var st = $('lb-stage');
    if (!st) return;
    st.innerHTML = '';
    if (kind === 'video') {
      var v = document.createElement('video');
      v.src = url; v.controls = true; v.autoplay = true; v.playsInline = true;
      var posKey = (m && (m.id || m.media_path)) || url;
      v.addEventListener('loadedmetadata', function () {
        var saved = getVidPos(posKey);
        if (saved > 0.5 && isFinite(v.duration) && saved < v.duration - 0.8) {
          try { v.currentTime = saved; } catch (e) {}
        }
      });
      v.addEventListener('pause', function () { if (!v.ended) setVidPos(posKey, v.currentTime); });
      v.addEventListener('ended', function () { setVidPos(posKey, 0); });
      st.appendChild(v);
    } else {
      var im = new Image();
      im.src = url; im.alt = name || '';
      im.draggable = false;
      im.decoding = 'async';
      attachLbGestures(im);
      st.appendChild(im);
    }
    var openA = $('lb-open');
    if (openA) openA.href = url;
    var dl = $('lb-dl');
    if (dl) {
      dl.onclick = function () { saveMedia(url, name || dlName(m || {}, url), dl); };
    }
  }

  function openLightbox(url, kind, name, m, list) {
    var lb = $('lightbox');
    if (!lb || !url) return;
    resetLbZoom();
    if (list && list.length) {
      lbItems = list.filter(function (x) { return x && x.media_path && !x.deleted_all; });
      lbIndex = lbItems.findIndex(function (x) { return (m && m.id && x.id === m.id) || (m && m.media_path === x.media_path); });
      if (lbIndex < 0) { lbItems = [m]; lbIndex = 0; }
    } else if (kind === 'image' && m && m.media_path) {
      lbItems = msgCache.filter(function (x) {
        return x && x.kind === 'image' && x.media_path && !x.deleted_all;
      });
      lbIndex = lbItems.findIndex(function (x) {
        return (m.id && x.id === m.id) || x.media_path === m.media_path;
      });
      if (lbIndex < 0) { lbItems = [m]; lbIndex = 0; }
    } else {
      lbItems = [];
      lbIndex = -1;
    }
    renderLbMedia(url, kind, name, m);
    updateLbChrome();
    lb.classList.remove('hidden');
  }

  /* ---------------- mobile keyboard viewport sync (handled by unified syncAppHeight) ---------------- */
  function wireViewport() {}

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
    (function () {
      var inp = $('msg-input');
      var comp = document.querySelector('.composer');
      if (!inp || !comp) return;
      var sync = function () { comp.classList.toggle('has-text', !!inp.value.trim()); };
      inp.addEventListener('input', sync);
      inp.addEventListener('change', sync);
      sync();
    })();
    (function () {
      var btn = $('btn-sticker');
      if (!btn || $('xl7-sticker-sheet')) return;
      var sheet = document.createElement('div');
      sheet.id = 'xl7-sticker-sheet';
      sheet.className = 'hidden';
      sheet.innerHTML = '<div class="es-grip"></div>' +
        '<div class="es-head"><span class="es-title">ستيكرز</span><button type="button" class="es-close" aria-label="إغلاق">✕</button></div>' +
        '<div id="xl7-stk-body"></div>';
      document.body.appendChild(sheet);
      var body = sheet.querySelector('#xl7-stk-body');
      var built = false;
      var open = function () {
        sheet.classList.remove('hidden');
        if (!built && window.XL7Msg) { built = true; XL7Msg.buildStickers(body); }
      };
      var close = function () { sheet.classList.add('hidden'); };
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (sheet.classList.contains('hidden')) open(); else close();
      }, true);
      sheet.querySelector('.es-close').addEventListener('click', function (e) { e.stopPropagation(); close(); });
      sheet.addEventListener('click', function (e) { e.stopPropagation(); });
      document.addEventListener('click', function () { close(); });
      var grip = sheet.querySelector('.es-grip');
      var drag = null;
      grip.addEventListener('pointerdown', function (e) {
        drag = { y: e.clientY, h: sheet.getBoundingClientRect().height };
        try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      });
      grip.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var nh = Math.max(200, Math.min(window.innerHeight * 0.82, drag.h + (drag.y - e.clientY)));
        sheet.style.height = nh + 'px';
      });
      grip.addEventListener('pointerup', function () { drag = null; });
    })();
    $('pass-btn').addEventListener('click', submitPass);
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
    var lbPrev = $('lb-prev');
    if (lbPrev) lbPrev.addEventListener('click', function (e) { e.stopPropagation(); lbStep(-1); });
    var lbNext = $('lb-next');
    if (lbNext) lbNext.addEventListener('click', function (e) { e.stopPropagation(); lbStep(1); });
    var lb = $('lightbox');
    if (lb) lb.addEventListener('click', function (e) { if (e.target === lb || e.target === $('lb-stage')) closeLightbox(); });

    document.addEventListener('keydown', function (e) {
      var lbOpen = $('lightbox') && !$('lightbox').classList.contains('hidden');
      if (lbOpen) {
        if (e.key === 'Escape') { closeLightbox(); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); lbStep(1); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); lbStep(-1); return; }
        return;
      }
      if (e.key !== 'Escape') return;
      if (window.XL7Call && typeof window.XL7Call.closeChooser === 'function') window.XL7Call.closeChooser();
      ['wall-sheet', 'search-sheet', 'gallery-sheet', 'more-sheet', 'call-choose', 'sticker-sheet'].forEach(function (id) {
        var el = $(id);
        if (el) el.classList.add('hidden');
      });
    });

    $('btn-games').addEventListener('click', function () {
      if (window.XL7Games) window.XL7Games.openHub();
    });
    $('games-back').addEventListener('click', function () {
      if (window.XL7Games) window.XL7Games.back();
    });
  }

  async function rerender(m) {
    var row = document.querySelector('.row[data-id="' + m.id + '"]');
    if (!row) return;
    var wasGrouped = row.classList.contains('grouped');
    var fresh = await renderMsg(m);
    if (wasGrouped) fresh.classList.add('grouped');
    row.replaceWith(fresh);
  }

  window.XL7App = {
    toast: toast, show: show, setWallpaper: setWallpaper, signedUrl: signedUrl, signedUrls: signedUrls,
    escapeHtml: escapeHtml, PRESETS: PRESETS, dlButton: dlButton, dlName: dlName,
    rerender: rerender, scrollBottom: scrollBottom, openLightbox: openLightbox,
    haptic: haptic, config: { url: SUPABASE_URL, key: SUPABASE_KEY }
  };

  /* الارتفاع الحقيقي للشاشة: موحّد مع rAF لمنع التضارب وقت فتح الكيبورد */
  var vpRaf = 0;
  var prevVpH = 0;
  function syncAppHeight() {
    if (vpRaf) return;
    vpRaf = requestAnimationFrame(function () {
      vpRaf = 0;
      var vv = window.visualViewport;
      var h = Math.round(vv ? vv.height : window.innerHeight);
      if (!h) return;
      document.documentElement.style.setProperty('--app-h', h + 'px');
      if (prevVpH && h < prevVpH - 80 && S.ready) scrollBottom(true);
      prevVpH = h;
      if (window.scrollY) window.scrollTo(0, 0);
    });
  }
  window.addEventListener('resize', syncAppHeight, { passive: true });
  window.addEventListener('orientationchange', syncAppHeight, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncAppHeight, { passive: true });
    window.visualViewport.addEventListener('scroll', syncAppHeight, { passive: true });
  }
  syncAppHeight();

  document.addEventListener('DOMContentLoaded', function () {
    syncAppHeight();
    applyCachedTheme();
    wire();
    boot();
  });


  /* coming back to the tab: land on the newest message */
  window.addEventListener('pageshow', function () { if (S.ready) setTimeout(function () { scrollBottom(true); }, 120); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.ready) setTimeout(function () { scrollBottom(true); }, 200); });
  /* ---------------- error monitoring ---------------- */
  (function () {
    var sent = {}, total = 0;
    function appVer() { var s = document.querySelector('script[src*="app.js"]'); var m = s && s.src.match(/[?&]v=(\d+)/); return m ? m[1] : ''; }
    function swVer() { return window.__xl7SwVer || ''; }
    function screenId() {
      var vis = [].slice.call(document.querySelectorAll('.screen')).filter(function (e) { return !e.classList.contains('hidden') && e.offsetParent !== null; });
      var v = vis[0];
      return v ? (v.id || String(v.className).split(' ')[0]) : '';
    }
    var lastAct = '';
    document.addEventListener('click', function (e) {
      try { var t = e.target.closest && e.target.closest('button,a,[role=button],.row'); if (t) lastAct = (t.id || t.getAttribute('aria-label') || String(t.className)).slice(0, 80); } catch (err) {}
    }, true);
    function fp(m, f, l) { var s = m + '|' + f + '|' + l, h = 5381; for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) | 0; } return 'e' + Math.abs(h).toString(36); }
    function send(msg, file, line, col, stack) {
      try {
        if (!S.sb) return;
        var f = fp(String(msg), String(file || ''), line || 0);
        sent[f] = (sent[f] || 0) + 1;
        if (sent[f] > 2 || total > 25) return;
        total++;
        S.sb.rpc('log_error', {
          p_fingerprint: f, p_message: String(msg || '').slice(0, 500), p_file: String(file || '').slice(0, 200),
          p_line: line || null, p_col: col || null, p_stack: String(stack || '').slice(0, 3000),
          p_screen: screenId(), p_action: lastAct,
          p_device: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '',
          p_browser: navigator.userAgent.slice(0, 110), p_app: appVer(), p_sw: swVer(),
          p_seat: S.seat || null, p_uid: (S.session && S.session.user && S.session.user.id) || null
        }).then(function () {}, function () {});
      } catch (e) {}
    }
    window.addEventListener('error', function (e) { if (e && e.message) send(e.message, e.filename, e.lineno, e.colno, e.error && e.error.stack); });
    window.addEventListener('unhandledrejection', function (e) { var r = (e && e.reason) || {}; send(r.message || String(r), r.fileName || '', r.lineNumber || null, null, r.stack || ''); });
    var of = window.fetch;
    window.fetch = function (u, o) {
      var p = of.apply(this, arguments);
      p.then(function (res) {
        try { var s = String(u); if (res && res.status >= 400 && s.indexOf('log_error') < 0) send('HTTP ' + res.status + ' ' + (s.split('/rest/v1/')[1] || s.split('/').pop()), s.split('?')[0], null, null, ''); } catch (e) {}
      }, function (err) { try { send('fetch failed: ' + (err && err.message || ''), String(u).split('?')[0], null, null, ''); } catch (e) {} });
      return p;
    };
    function ensureTile() {
      if (S.seat !== 1 || document.getElementById('btn-errors')) return;
      var grid = document.querySelector('#more-sheet .more-grid') || document.querySelector('.more-grid');
      if (!grid) return;
      var b = document.createElement('button');
      b.id = 'btn-errors'; b.type = 'button'; b.className = 'more-tile';
      b.innerHTML = '<span class="more-ico"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3l9 16H3z"/><path d="M12 9v5M12 17h.01"/></svg></span><span class="more-label">الأخطاء</span>';
      b.addEventListener('click', openErrors);
      grid.appendChild(b);
    }
    function openErrors() {
      var sh = document.getElementById('errors-sheet');
      if (!sh) {
        sh = document.createElement('div');
        sh.id = 'errors-sheet'; sh.className = 'sheet hidden';
        sh.innerHTML = '<div class="sheet-inner glass"><div class="sheet-head"><h2>الأخطاء</h2><button id="errors-close" class="icon-btn" type="button" aria-label="إغلاق">✕</button></div><div id="errors-list" class="errors-list">جارٍ التحميل…</div></div>';
        document.body.appendChild(sh);
        sh.querySelector('#errors-close').addEventListener('click', function () { sh.classList.add('hidden'); });
      }
      sh.classList.remove('hidden');
      var list = sh.querySelector('#errors-list');
      list.textContent = 'جارٍ التحميل…';
      S.sb.rpc('errors_list', { p_pass: S.pass || '', p_seat: S.seat || 0 }).then(function (r) {
        var rows = (r && r.data) || [];
        if (!rows.length) { list.textContent = 'مفيش أخطاء مسجلة.'; return; }
        list.innerHTML = '';
        rows.forEach(function (e) {
          var d = document.createElement('div'); d.className = 'err-row';
          var head = document.createElement('div'); head.className = 'err-head';
          head.textContent = (e.count > 1 ? '×' + e.count + '  ' : '') + String(e.message || '').slice(0, 140);
          var meta = document.createElement('div'); meta.className = 'err-meta';
          meta.textContent = [
            (String(e.file || '').split('/').pop() + ':' + (e.line || '') + ':' + (e.col || '')),
            e.screen, e.action, e.app_ver ? ('v' + e.app_ver) : '',
            String(e.last_seen || '').slice(0, 16).replace('T', ' ')
          ].filter(Boolean).join(' · ');
          d.appendChild(head); d.appendChild(meta);
          if (e.stack) { var pre = document.createElement('pre'); pre.className = 'err-stack'; pre.textContent = String(e.stack).split('\n').slice(0, 4).join('\n'); d.appendChild(pre); }
          list.appendChild(d);
        });
      }, function () { list.textContent = 'مش قادر أجيب الأخطاء.'; });
    }
    document.addEventListener('click', function () { setTimeout(ensureTile, 400); }, true);
    setTimeout(ensureTile, 1500);
    window.XL7Errors = { report: send, open: openErrors };

  /* ---------------- gallery tabs ---------------- */
  (function () {
    var galKind = 'image';
    function ensureTabs() {
      if (window.__xl7Tabs) return window.__xl7Tabs;
      var grid = $('gallery-grid');
      if (!grid || !grid.parentNode) return null;
      var bar = document.createElement('div');
      bar.className = 'gal-tabs';
      [['image', 'صور'], ['video', 'فيديوهات']].forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'gal-tab' + (galKind === p[0] ? ' active' : '');
        b.textContent = p[1];
        b.setAttribute('data-k', p[0]);
        b.addEventListener('click', function () {
          if (galKind === p[0]) return;
          galKind = p[0];
          Array.prototype.forEach.call(bar.children, function (x) { x.classList.toggle('active', x.getAttribute('data-k') === galKind); });
          if (window.XL7Msg && XL7Msg.openGallery) XL7Msg.openGallery();
        });
        bar.appendChild(b);
      });
      grid.parentNode.insertBefore(bar, grid);
      window.__xl7Tabs = bar;
      return bar;
    }
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#btn-gallery') : null;
      if (t) setTimeout(ensureTabs, 30);
    }, true);
    window.XL7Gal = { kind: function () { return galKind; }, tabs: ensureTabs };
  })();

  /* ---------------- telegram pass 11: attach sheet + swipe cancel ---------------- */
  (function () {
    var attach = $('btn-attach');
    var fileInput = $('file-input');
    if (attach && fileInput) {
      var sheet = document.createElement('div');
      sheet.id = 'attach-sheet';
      sheet.className = 'attach-sheet hidden';
      sheet.innerHTML = '<div class="as-grip"></div>' +
        '<div class="as-row">' +
        '<button type="button" class="as-item" data-k="media"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg><span>صور وفيديوهات</span></button>' +
        '<button type="button" class="as-item" data-k="files"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg><span>ملفات</span></button>' +
        '<button type="button" class="as-item" data-k="stk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 12a9 9 0 10-9 9 9 9 0 009-9z"/><path d="M21 12h-5a4 4 0 00-4 4v5"/></svg><span>ستيكرز</span></button>' +
        '</div>';
      document.body.appendChild(sheet);
      var close = function () { sheet.classList.add('hidden'); };
      attach.addEventListener('click', function (e) {
        e.stopPropagation();
        e.preventDefault();
        sheet.classList.toggle('hidden');
      }, true);
      sheet.addEventListener('click', function (e) { e.stopPropagation(); });
      document.addEventListener('click', function () { close(); });
      Array.prototype.forEach.call(sheet.querySelectorAll('.as-item'), function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-k');
          close();
          if (k === 'stk') { var sb = $('btn-sticker'); if (sb) sb.click(); return; }
          if (k === 'media') fileInput.setAttribute('accept', 'image/*,video/*');
          else fileInput.removeAttribute('accept');
          fileInput.click();
        });
      });
    }
    var recBar = $('rec-bar');
    if (recBar) {
      var hint = document.createElement('span');
      hint.className = 'rec-hint';
      hint.textContent = 'اسحب لفوق للإلغاء';
      recBar.appendChild(hint);
      var startY = null;
      var arm = function (on) { recBar.classList.toggle('swipe-armed', !!on); };
      recBar.addEventListener('pointerdown', function (e) {
        if (e.target && e.target.closest && e.target.closest('#rec-stop, #rec-cancel')) return;
        startY = e.clientY;
      }, { passive: true });
      recBar.addEventListener('pointermove', function (e) {
        if (startY === null) return;
        arm(startY - e.clientY > 70);
      }, { passive: true });
      recBar.addEventListener('pointerup', function (e) {
        if (startY === null) return;
        var up = startY - e.clientY > 70;
        startY = null;
        if (up) {
          arm(false);
          var c = $('rec-cancel');
          if (c) c.click();
        } else arm(false);
      });
      recBar.addEventListener('pointercancel', function () { startY = null; arm(false); });
    }
    var errBtn = null;
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.id === 'btn-errors') {
        var more = $('more-sheet');
        if (more) more.classList.add('hidden');
      }
    }, true);
  })();

  })();

})();
