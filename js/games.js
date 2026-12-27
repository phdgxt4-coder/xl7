/* Xl7 — games hub: Draw & Guess, XO, 3D Flight Simulator, 3D War Shooter.
   Includes live Supabase Realtime Broadcast + Presence relay so all 4 games
   support real 2-player multiplayer across both seats with zero auth conflicts. */
(function () {
  'use strict';

  var G = {
    current: null,
    rows: {},
    busy: false,
    localMode: {},
    sound: true,
    mpChannel: null,
    mpRoom: null,
    mpFrame: null
  };
  try {
    if (localStorage.getItem('xl7.gsound') === '0') G.sound = false;
  } catch (e) {}
  window.XL7Games = G;

  function sb() { return window.XL7 && window.XL7.sb; }
  function seat() { return (window.XL7 && window.XL7.seat) || 1; }
  function myName() {
    if (window.XL7 && window.XL7.name) return window.XL7.name;
    var mem = (window.XL7 && window.XL7.members) || [];
    for (var i = 0; i < mem.length; i++) {
      if (mem[i] && mem[i].seat === seat() && mem[i].name) return mem[i].name;
    }
    return 'لاعب ' + seat();
  }
  function peerName() {
    var mem = (window.XL7 && window.XL7.members) || [];
    for (var i = 0; i < mem.length; i++) {
      if (mem[i] && mem[i].seat !== seat() && mem[i].name) return mem[i].name;
    }
    return 'اللاعب التاني';
  }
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

  /* ---------------- Multiplayer Realtime Relay for 3D Game Iframes ---------------- */
  var SAME_ORIGIN = (window.location && window.location.origin && window.location.origin !== 'null') ? window.location.origin : '*';
  function postToFrame(msg) {
    try {
      if (G.mpFrame && G.mpFrame.contentWindow) {
        G.mpFrame.contentWindow.postMessage(msg, SAME_ORIGIN);
      }
    } catch (e) {}
  }

  function closeMpChannel() {
    if (G.mpChannel && sb()) {
      try { sb().removeChannel(G.mpChannel); } catch (e) {}
    }
    G.mpChannel = null;
    G.mpRoom = null;
    G.mpFrame = null;
  }

  function openMpChannel(room, frameEl) {
    closeMpChannel();
    G.mpRoom = room;
    G.mpFrame = frameEl;
    if (!sb() || !room) {
      postToFrame({ xl7mp: 'status', online: false, peer: false });
      return;
    }
    try {
      var chName = 'xl7-mp-' + room;
      var ch = sb().channel(chName, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: 's' + seat() }
        }
      });

      function pushPresence() {
        var state = ch.presenceState ? ch.presenceState() : {};
        var peers = [];
        Object.keys(state).forEach(function (k) {
          var arr = state[k] || [];
          if (arr.length && arr[0].seat !== seat()) peers.push(arr[0]);
        });
        postToFrame({
          xl7mp: 'presence',
          online: true,
          peerCount: peers.length,
          peer: peers[0] || null
        });
      }

      ch.on('presence', { event: 'sync' }, pushPresence);
      ch.on('presence', { event: 'join' }, pushPresence);
      ch.on('presence', { event: 'leave' }, pushPresence);
      ch.on('broadcast', { event: 'state' }, function (msg) {
        if (!msg || !msg.payload || msg.payload.seat === seat()) return;
        postToFrame({ xl7mp: 'event', event: 'state', payload: msg.payload });
      });
      ch.on('broadcast', { event: 'action' }, function (msg) {
        if (!msg || !msg.payload || msg.payload.seat === seat()) return;
        postToFrame({ xl7mp: 'event', event: 'action', payload: msg.payload });
      });
      ch.subscribe(function (status) {
        if (status === 'SUBSCRIBED') {
          try {
            ch.track({ seat: seat(), name: myName(), ts: Date.now() });
          } catch (e) {}
          postToFrame({ xl7mp: 'status', online: true, seat: seat(), name: myName(), peerName: peerName() });
        }
      });
      G.mpChannel = ch;
    } catch (e) {
      postToFrame({ xl7mp: 'status', online: false, peer: false });
    }
  }

  function closeEmbeddedFrames() {
    closeMpChannel();
    var dg = $('dg-frame-wrap');
    if (dg) dg.remove();
    var g3d = $('g3d-frame-wrap');
    if (g3d) g3d.remove();
  }

  /* ---------------- Listen for embedded game iframe messages ---------------- */
  window.addEventListener('message', function (e) {
    if (!e || !e.data) return;
    if (SAME_ORIGIN !== '*' && e.origin !== SAME_ORIGIN && e.origin !== 'null') return;
    var activeWin = (G.mpFrame && G.mpFrame.contentWindow) || null;
    var d = e.data;
    if (d.xl7 === 'dg-close' || d.xl7 === 'game-close') {
      closeEmbeddedFrames();
      G.current = null;
      if ($('game-stage')) $('game-stage').classList.add('hidden');
      if ($('games-hub')) $('games-hub').classList.remove('hidden');
      return;
    }
    if (activeWin && e.source !== activeWin) return;
    if (d.xl7mp === 'ready' && d.room && G.mpFrame) {
      openMpChannel(String(d.room), G.mpFrame);
      return;
    }
    if (d.xl7mp === 'send' && G.mpChannel) {
      try {
        var payload = Object.assign({}, d.payload || {}, { seat: seat(), name: myName() });
        G.mpChannel.send({ type: 'broadcast', event: d.event === 'action' ? 'action' : 'state', payload: payload });
      } catch (err) {}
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

  /* ---------------- Games catalog (ALL 4 games support 2 players!) ---------------- */
  var GAMES = [
    {
      id: 'draw',
      name: 'ارسم وخمّن',
      emoji: '🎨',
      tag: 'لاعبين لايف — واحد يرسم والتاني يخمّن',
      badge: '2 لاعبين لايف',
      cls: 'g-card-draw'
    },
    {
      id: 'xo',
      name: 'إكس أو',
      emoji: '✨',
      tag: 'تحدي ٣×٣ أونلاين بينكم أو نفس الموبايل',
      badge: '2 لاعبين',
      cls: 'g-card-xo'
    },
    {
      id: 'flight',
      name: 'محاكي الطيران الواقعي 3D',
      emoji: '✈️',
      tag: 'سيسنا، F-16، A320 — فيزياء جوية، طقس، قمرة، ١٣ تحدي ولاعبين لايف!',
      badge: '3D · 2 لاعبين',
      cls: 'g-card-flight'
    },
    {
      id: 'duel',
      name: 'قتال 1 ضد 1 واقعي',
      emoji: '🥊',
      tag: 'مواجهة فردية حادة — صدّ احترافي، لياقة، ٧ ساحات، 4 مستويات AI ولايف!',
      badge: '3D · 1v1 لايف',
      cls: 'g-card-duel'
    },
    {
      id: 'shooter',
      name: 'حرب وضرب نار 3D',
      emoji: '🎯',
      tag: 'معركة تكتيكية بجنود حقيقيين — تعاوني أو 1v1 ضد بعض!',
      badge: '3D · 2 لاعبين',
      cls: 'g-card-shooter'
    }
  ];

  async function refreshMembers() {
    try {
      if (!sb()) return;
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
    var stage = $('game-stage');
    var hub = $('games-hub');
    if (stage) stage.classList.add('hidden');
    if (hub) hub.classList.remove('hidden');
    if (!hub) return;
    hub.innerHTML = '';

    var ctrl = el('div', 'games-ctrl-row');
    ctrl.innerHTML = '<span class="games-ctrl-title">كل الألعاب شغالة للاعبين اتنين لايف 🔥</span>';
    var sBtn = el('button', 'g-sound-btn' + (G.sound ? ' on' : ''), G.sound ? '🔊 الصوت شغال' : '🔇 الصوت مقفول');
    sBtn.type = 'button';
    sBtn.addEventListener('click', function () {
      G.sound = !G.sound;
      try { localStorage.setItem('xl7.gsound', G.sound ? '1' : '0'); } catch (e) {}
      sBtn.classList.toggle('on', G.sound);
      sBtn.textContent = G.sound ? '🔊 الصوت شغال' : '🔇 الصوت مقفول';
      if (G.sound) sfxTap();
    });
    ctrl.appendChild(sBtn);
    hub.appendChild(ctrl);

    var grid = el('div', 'games-grid');
    GAMES.forEach(function (g) {
      var c = el('button', 'game-card ' + (g.cls || ''));
      c.type = 'button';
      c.innerHTML =
        '<div class="g-emoji">' + g.emoji + '</div>' +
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
    if (window.XL7App && window.XL7App.show) window.XL7App.show('games');
  }

  function back() {
    var hasFrame = $('dg-frame-wrap') || $('g3d-frame-wrap');
    if (hasFrame) {
      closeEmbeddedFrames();
      G.current = null;
      if ($('game-stage')) $('game-stage').classList.add('hidden');
      if ($('games-hub')) $('games-hub').classList.remove('hidden');
      return;
    }
    if (G.current) {
      G.current = null;
      if ($('game-stage')) $('game-stage').classList.add('hidden');
      if ($('games-hub')) $('games-hub').classList.remove('hidden');
    } else if (window.XL7App && window.XL7App.show) {
      window.XL7App.show('chat');
    }
  }

  /* ---------------- Realtime row helpers with graceful local fallback ---------------- */
  async function loadRow(id, initState) {
    if (G.localMode[id] || !sb()) {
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
    if (G.localMode[id] || !sb()) {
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
    if (!stage) return;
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
    var sc = $('xo-score');
    if (sc) sc.innerHTML = '<span class="sc-pill x">X ' + (st.score.X || 0) + '</span><span class="sc-pill o">O ' + (st.score.O || 0) + '</span>';
    var turnEl = $('xo-turn');
    if (!turnEl) return;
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
    fr.src = 'games/dg/index.html?v=12';
    fr.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0b0d12';
    fr.setAttribute('allow', 'fullscreen');
    wrap.appendChild(fr);
    document.body.appendChild(wrap);
    G.render = null;
    G.current = 'draw';
  }

  /* ---------------- 3 & 4. Full-screen 3D multiplayer game launcher ---------------- */
  function open3D(id, url, bg) {
    closeEmbeddedFrames();
    var wrap = el('div');
    wrap.id = 'g3d-frame-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:' + (bg || '#070a10') + ';';
    var fr = document.createElement('iframe');
    var q = new URLSearchParams({
      v: '6',
      sound: G.sound ? '1' : '0',
      seat: String(seat()),
      name: myName(),
      peer: peerName()
    });
    fr.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + q.toString();
    fr.style.cssText = 'width:100%;height:100%;border:0;display:block;background:' + (bg || '#070a10');
    fr.setAttribute('allow', 'fullscreen; autoplay; pointer-lock');
    wrap.appendChild(fr);
    document.body.appendChild(wrap);
    G.render = null;
    G.current = id;
    openMpChannel(id, fr);
  }

  function openFlight() {
    open3D('flight', 'games/flight/index.html', '#071324');
  }

  function openDuel() {
    open3D('duel', 'games/duel/index.html', '#0d0e12');
  }

  function openShooter() {
    open3D('shooter', 'games/shooter/index.html', '#1c130b');
  }

  /* ---------------- router ---------------- */
  async function openGame(id) {
    G.current = id;
    if ($('games-hub')) $('games-hub').classList.add('hidden');
    if ($('game-stage')) $('game-stage').classList.remove('hidden');
    if (id === 'draw') { openDg(); return; }
    if (id === 'flight') { openFlight(); return; }
    if (id === 'duel') { openDuel(); return; }
    if (id === 'shooter') { openShooter(); return; }
    if (id === 'xo') {
      var r1 = await loadRow('xo', xoInit());
      xoMount(); G.render = xoRender; xoRender(r1.state);
      return;
    }
  }

  G.openDg = openDg;
  G.openFlight = openFlight;
  G.openDuel = openDuel;
  G.openShooter = openShooter;
  G.openHub = openHub;
  G.back = back;
})();
