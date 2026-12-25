/* Xl7 — games hub: Draw & Guess, XO, 3D Flight Simulator, and 3D War Shooter.
   Removed: Connect 4, Memory Match, Rock Paper Scissors, Millionaire. */
(function () {
  'use strict';

  var G = {
    current: null,
    rows: {},
    busy: false,
    localMode: {},
    sound: true
  };
  try {
    if (localStorage.getItem('xl7.gsound') === '0') G.sound = false;
  } catch (e) {}
  window.XL7Games = G;

  /* Xl7 line icons: no emoji anywhere, and they take the theme accent */
  var ICO = {
    draw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4.2-1 9.4-9.4a2.2 2.2 0 0 0-3.1-3.1L5.1 15.9 4 20z"/><path d="M13.6 6.6l3.1 3.1"/></svg>',
    xo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/><path d="M4.6 4.6l2.2 2.2M6.8 4.6L4.6 6.8"/><circle cx="17.4" cy="17.4" r="1.8"/></svg>',
    flight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12L3.6 5.4l2.2 5.1L14 12l-8.2 1.5-2.2 5.1L21 12z"/></svg>',
    shooter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3L11.5 6v12L7 14.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3L11.5 6v12L7 14.5H4z"/><path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5"/></svg>'
  };

  function sb() { return window.XL7.sb; }
  function seat() { return window.XL7.seat || 1; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function toast(t) { if (window.XL7App && window.XL7App.toast) window.XL7App.toast(t); }
  function haptic(ms) { if (window.XL7App && window.XL7App.haptic) window.XL7App.haptic(ms); }

  function closeEmbeddedFrames() {
    var dg = $('dg-frame-wrap');
    if (dg) dg.remove();
    var g3d = $('g3d-frame-wrap');
    if (g3d) g3d.remove();
  }

  /* ---------------- Listen for embedded game iframe close ---------------- */
  window.addEventListener('message', function (e) {
    if (!e || !e.data) return;
    if (e.data.xl7 === 'dg-close' || e.data.xl7 === 'game-close') {
      closeEmbeddedFrames();
      G.current = null;
      if ($('game-stage')) $('game-stage').classList.add('hidden');
      if ($('games-hub')) $('games-hub').classList.remove('hidden');
    }
  });

  /* ---------------- Tiny Web Audio SFX (zero external files) ---------------- */
  var actx = null;
  function beep(freq, dur, type, vol, delay) {
    if (!G.sound) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!actx) actx = new Ctx();
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator();
      var g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq || 440;
      g.gain.value = vol || 0.06;
      o.connect(g);
      g.connect(actx.destination);
      var t0 = actx.currentTime + (delay || 0);
      o.start(t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.1));
      o.stop(t0 + (dur || 0.1) + 0.02);
    } catch (e) {}
  }
  function sfxTap() { beep(520, 0.06, 'triangle', 0.05); }
  function sfxWin() {
    beep(523, 0.12, 'triangle', 0.07, 0);
    beep(659, 0.12, 'triangle', 0.07, 0.09);
    beep(784, 0.16, 'triangle', 0.07, 0.18);
    beep(1046, 0.28, 'sine', 0.08, 0.28);
  }
  function sfxTie() { beep(330, 0.12, 'sine', 0.05); beep(294, 0.18, 'sine', 0.05, 0.11); }

  /* ---------------- Confetti Burst ---------------- */
  function confetti() {
    var colors = ['#e6c37a', '#ff5c77', '#2ec4b6', '#ffd166', '#8ecae6', '#a78bfa'];
    var box = el('div', 'confetti-layer');
    for (var i = 0; i < 36; i++) {
      var p = el('i', 'cf');
      p.style.left = (10 + Math.random() * 80) + '%';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', ((Math.random() - 0.5) * 160) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      p.style.animationDelay = (Math.random() * 0.25) + 's';
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 1800);
  }

  /* ---------------- Games catalog (ONLY 4 games) ---------------- */
  var GAMES = [
    {
      id: 'draw',
      name: 'ارسم وخمّن',
      emoji: '🎨',
      tag: 'واحد يرسم والتاني يخمّن لايف',
      badge: 'لايف',
      cls: 'g-card-draw'
    },
    {
      id: 'xo',
      name: 'إكس أو',
      emoji: '✨',
      tag: '٣×٣ سريع أونلاين أو نفس الموبايل',
      badge: 'ثنائي',
      cls: 'g-card-xo'
    },
    {
      id: 'flight',
      name: 'محاكي الطيران 3D',
      emoji: '✈️',
      tag: 'طيران حر فوق الجزر والمدرج والحلقات الذهبية',
      badge: '3D جديد',
      cls: 'g-card-flight'
    },
    {
      id: 'shooter',
      name: 'حرب وضرب نار 3D',
      emoji: '🎯',
      tag: 'معركة صحراوية كاملة ٣ أسلحة وموجات أعداء',
      badge: '3D أكشن',
      cls: 'g-card-shooter'
    }
  ];

  async function refreshMembers() {
    try {
      var m = await sb().rpc('members');
      if (Array.isArray(m.data)) {
        window.XL7.members = m.data;
        var names = m.data.map(function (x) { return x.name; }).filter(Boolean);
        var g = $('games-with');
        if (g) g.textContent = names.length === 2 ? 'العبوا مع بعض' : 'ألعاب Xl7';
        var ml = $('members-line');
        if (ml) ml.textContent = names.join(' · ');
      }
    } catch (e) {}
  }

  function openHub() {
    G.current = null;
    closeEmbeddedFrames();
    refreshMembers();
    $('game-stage').classList.add('hidden');
    $('games-hub').classList.remove('hidden');
    var hub = $('games-hub');
    hub.innerHTML = '';

    var ctrl = el('div', 'games-ctrl-row');
    ctrl.innerHTML = '<span class="games-ctrl-title">اختار لعبتك</span>';
    var sBtn = el('button', 'g-sound-btn' + (G.sound ? ' on' : ''), '');
    sBtn.innerHTML = (G.sound ? ICO.sound : ICO.mute) + '<span>' + (G.sound ? 'الصوت شغال' : 'الصوت مقفول') + '</span>';
    sBtn.type = 'button';
    sBtn.addEventListener('click', function () {
      G.sound = !G.sound;
      try { localStorage.setItem('xl7.gsound', G.sound ? '1' : '0'); } catch (e) {}
      sBtn.classList.toggle('on', G.sound);
      sBtn.innerHTML = (G.sound ? ICO.sound : ICO.mute) + '<span>' + (G.sound ? 'الصوت شغال' : 'الصوت مقفول') + '</span>';
      if (G.sound) sfxTap();
    });
    ctrl.appendChild(sBtn);
    hub.appendChild(ctrl);

    var grid = el('div', 'games-grid');
    GAMES.forEach(function (g) {
      var c = el('button', 'game-card ' + (g.cls || ''));
      c.type = 'button';
      c.innerHTML =
        '<div class="g-emoji">' + (ICO[g.id] || '') + '</div>' +
        '<div class="g-info">' +
          '<div class="g-name-row"><span class="g-name">' + esc(g.name) + '</span>' +
          (g.badge ? '<span class="g-badge">' + esc(g.badge) + '</span>' : '') + '</div>' +
          '<div class="g-tag">' + esc(g.tag) + '</div>' +
        '</div>' +
        '<span class="g-go" aria-hidden="true">←</span>';
      c.addEventListener('click', function () { sfxTap(); haptic(8); openGame(g.id); });
      grid.appendChild(c);
    });
    hub.appendChild(grid);
    window.XL7App.show('games');
  }

  function back() {
    var hasFrame = $('dg-frame-wrap') || $('g3d-frame-wrap');
    if (hasFrame) {
      closeEmbeddedFrames();
      G.current = null;
      $('game-stage').classList.add('hidden');
      $('games-hub').classList.remove('hidden');
      return;
    }
    if (G.current) {
      G.current = null;
      $('game-stage').classList.add('hidden');
      $('games-hub').classList.remove('hidden');
    } else {
      window.XL7App.show('chat');
    }
  }

  /* ---------------- Realtime row helpers with graceful local fallback ---------------- */
  async function loadRow(id, initState) {
    if (G.localMode[id]) {
      if (!G.rows[id]) G.rows[id] = { id: id, state: initState };
      return G.rows[id];
    }
    try {
      var r = await sb().from('games').select('*').eq('id', id).maybeSingle();
      if (r.data) { G.rows[id] = r.data; return r.data; }
      var ins = await sb().from('games').insert({ id: id, game: id, state: initState }).select().maybeSingle();
      if (ins.data) { G.rows[id] = ins.data; return ins.data; }
      var again = await sb().from('games').select('*').eq('id', id).maybeSingle();
      if (again.data) { G.rows[id] = again.data; return again.data; }
    } catch (e) {}
    G.localMode[id] = true;
    G.rows[id] = { id: id, state: initState };
    return G.rows[id];
  }

  async function saveRow(id, state) {
    if (G.localMode[id]) {
      G.rows[id] = { id: id, state: state };
      if (G.current === id && G.render) G.render(state);
      return true;
    }
    G.rows[id] = { id: id, state: state };
    if (G.current === id && G.render) G.render(state);
    try {
      var r = await sb().from('games').update({ state: state, updated_at: new Date().toISOString() }).eq('id', id);
      if (r.error) {
        G.localMode[id] = true;
        toast('وضع اللعب على نفس الموبايل شغال');
      }
      return true;
    } catch (e) {
      G.localMode[id] = true;
      return true;
    }
  }

  G.onRow = function (row) {
    if (!row || !row.id || G.localMode[row.id]) return;
    G.rows[row.id] = row;
    if (G.current === row.id && G.render) G.render(row.state);
  };

  function modeBar(id, onToggle) {
    var b = el('div', 'g-mode-bar');
    var online = el('button', 'g-mode-btn' + (!G.localMode[id] ? ' active' : ''), 'أونلاين سوا');
    var local = el('button', 'g-mode-btn' + (G.localMode[id] ? ' active' : ''), 'نفس الموبايل');
    online.type = 'button';
    local.type = 'button';
    online.addEventListener('click', async function () {
      if (!G.localMode[id]) return;
      G.localMode[id] = false;
      online.classList.add('active');
      local.classList.remove('active');
      sfxTap();
      await onToggle(false);
    });
    local.addEventListener('click', async function () {
      if (G.localMode[id]) return;
      G.localMode[id] = true;
      local.classList.add('active');
      online.classList.remove('active');
      sfxTap();
      await onToggle(true);
    });
    b.appendChild(online);
    b.appendChild(local);
    return b;
  }

  /* ================================================================
     1. إكس أو (XO) — animated SVG marks & winning glow
     ================================================================ */
  var xoInit = function () {
    return { board: ['', '', '', '', '', '', '', '', ''], turn: 'X', win: null, line: null, score: { X: 0, O: 0 }, round: 1 };
  };
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  var X_SVG = '<svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" stroke-width="7.5" stroke-linecap="round"><path d="M16 16L48 48M48 16L16 48"/></svg>';
  var O_SVG = '<svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" stroke-width="7.5"><circle cx="32" cy="32" r="19"/></svg>';

  function xoWin(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { p: b[l[0]], line: l };
    }
    if (b.every(function (c) { return c; })) return { p: 'draw', line: null };
    return null;
  }
  function xoSymbol() { return seat() === 1 ? 'X' : 'O'; }

  function xoMount() {
    var stage = $('game-stage');
    stage.innerHTML = '';
    var wrap = el('div', 'xo-wrap g-card-glass');
    wrap.appendChild(el('div', 'game-head',
      '<div class="gh-title">إكس أو</div>' +
      '<div class="gh-score" id="xo-score"></div>'
    ));
    wrap.appendChild(modeBar('xo', async function () {
      var row = await loadRow('xo', xoInit());
      xoRender(row.state);
    }));
    wrap.appendChild(el('div', 'gh-turn', ''));
    wrap.lastChild.id = 'xo-turn';
    var board = el('div', 'xo-board');
    board.id = 'xo-board';
    for (var i = 0; i < 9; i++) {
      (function (idx) {
        var c = el('button', 'xo-cell');
        c.type = 'button';
        c.dataset.i = idx;
        c.addEventListener('click', function () { xoPlay(idx); });
        board.appendChild(c);
      })(i);
    }
    wrap.appendChild(board);
    var actRow = el('div', 'g-act-row',
      '<button class="btn primary" type="button" id="xo-reset">جولة جديدة</button>' +
      '<button class="btn ghost" type="button" id="xo-zero">تصفير</button>'
    );
    wrap.appendChild(actRow);
    stage.appendChild(wrap);

    $('xo-reset').addEventListener('click', function () {
      var st = (G.rows.xo && G.rows.xo.state) || xoInit();
      sfxTap();
      saveRow('xo', {
        board: ['','','','','','','','',''],
        turn: (st.round || 1) % 2 === 0 ? 'X' : 'O',
        win: null, line: null,
        score: st.score || { X: 0, O: 0 },
        round: (st.round || 1) + 1
      });
    });
    $('xo-zero').addEventListener('click', function () {
      sfxTap();
      saveRow('xo', xoInit());
    });
  }

  async function xoPlay(idx) {
    if (G.busy) return;
    var row = G.rows.xo;
    if (!row) return;
    var st = row.state;
    if (st.win) return;
    if (!G.localMode.xo && st.turn !== xoSymbol()) { toast('دور الطرف التاني'); return; }
    if (st.board[idx]) return;
    var b = st.board.slice();
    b[idx] = st.turn;
    var w = xoWin(b);
    var score = Object.assign({ X: 0, O: 0 }, st.score || {});
    var next = { board: b, turn: st.turn === 'X' ? 'O' : 'X', win: w ? w.p : null, line: w ? w.line : null, score: score, round: st.round || 1 };
    if (w && w.p !== 'draw') {
      next.score[w.p] = (next.score[w.p] || 0) + 1;
      sfxWin();
      confetti();
      haptic(25);
    } else if (w && w.p === 'draw') {
      sfxTie();
    } else {
      sfxTap();
      haptic(8);
    }
    G.busy = true;
    await saveRow('xo', next);
    G.busy = false;
  }

  function xoRender(st) {
    if (!st) return;
    var board = $('xo-board');
    if (!board) return;
    var cells = board.children;
    for (var i = 0; i < 9; i++) {
      var c = cells[i];
      var val = st.board[i] || '';
      c.innerHTML = val === 'X' ? X_SVG : (val === 'O' ? O_SVG : '');
      c.className = 'xo-cell' + (val === 'X' ? ' x' : val === 'O' ? ' o' : '') +
        (st.line && st.line.indexOf(i) >= 0 ? ' hit' : '');
    }
    $('xo-score').innerHTML = '<span class="sc-pill x">X ' + (st.score.X || 0) + '</span><span class="sc-pill o">O ' + (st.score.O || 0) + '</span>';
    var turnEl = $('xo-turn');
    if (st.win === 'draw') turnEl.textContent = 'تعادل! جولة تانية؟';
    else if (st.win) turnEl.textContent = G.localMode.xo ? ('🎉 فاز ' + st.win + '!') : (st.win === xoSymbol() ? '🎉 كسبت الجولة!' : 'كسب الطرف التاني');
    else turnEl.textContent = G.localMode.xo ? ('دور ' + st.turn) : (st.turn === xoSymbol() ? 'دورك (' + xoSymbol() + ')' : 'دور الطرف التاني');
    turnEl.className = 'gh-turn' + ((G.localMode.xo || st.turn === xoSymbol()) && !st.win ? ' mine' : '') + (st.win && st.win !== 'draw' ? ' won' : '');
  }

  /* ---------------- 2. ارسم وخمّن ---------------- */
  function openDg() {
    closeEmbeddedFrames();
    var wrap = el('div');
    wrap.id = 'dg-frame-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:#0b0d12;';
    var fr = document.createElement('iframe');
    fr.src = 'games/dg/index.html?v=2';
    fr.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0b0d12';
    fr.setAttribute('allow', 'fullscreen');
    wrap.appendChild(fr);
    document.body.appendChild(wrap);
    G.render = null;
    G.current = 'draw';
  }

  /* ---------------- 3 & 4. Full-screen 3D game iframe launcher ---------------- */
  function open3D(id, url, bg) {
    closeEmbeddedFrames();
    var wrap = el('div');
    wrap.id = 'g3d-frame-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:' + (bg || '#070a10') + ';';
    var fr = document.createElement('iframe');
    fr.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sound=' + (G.sound ? '1' : '0');
    fr.style.cssText = 'width:100%;height:100%;border:0;display:block;background:' + (bg || '#070a10');
    fr.setAttribute('allow', 'fullscreen; autoplay; pointer-lock');
    wrap.appendChild(fr);
    document.body.appendChild(wrap);
    G.render = null;
    G.current = id;
  }

  function openFlight() {
    open3D('flight', 'games/flight/index.html?v=1', '#0e1d30');
  }

  function openShooter() {
    open3D('shooter', 'games/shooter/index.html?v=1', '#1b140d');
  }

  /* ---------------- router ---------------- */
  async function openGame(id) {
    G.current = id;
    $('games-hub').classList.add('hidden');
    $('game-stage').classList.remove('hidden');
    if (id === 'draw') { openDg(); return; }
    if (id === 'flight') { openFlight(); return; }
    if (id === 'shooter') { openShooter(); return; }
    if (id === 'xo') {
      var r1 = await loadRow('xo', xoInit());
      xoMount(); G.render = xoRender; xoRender(r1.state);
      return;
    }
  }

  G.openDg = openDg;
  G.openFlight = openFlight;
  G.openShooter = openShooter;
  G.openHub = openHub;
  G.back = back;
})();
