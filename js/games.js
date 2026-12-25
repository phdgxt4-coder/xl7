/* Xl7 — world-class games hub: Draw & Guess (fixed close), XO, Connect 4,
   Memory Match, Rock Paper Scissors, Millionaire. Realtime synced + local play fallback,
   sound effects, confetti celebrations, and mobile-first glass UI. */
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

  /* ---------------- Listen for Draw & Guess iframe close ---------------- */
  window.addEventListener('message', function (e) {
    if (!e || !e.data) return;
    if (e.data.xl7 === 'dg-close') {
      var wrap = document.getElementById('dg-frame-wrap');
      if (wrap) wrap.remove();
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
  function sfxDrop() { beep(300, 0.08, 'sine', 0.06); beep(210, 0.09, 'triangle', 0.04, 0.05); }
  function sfxMatch() { beep(523, 0.09, 'sine', 0.06); beep(659, 0.12, 'sine', 0.06, 0.07); }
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

  /* ---------------- Games catalog ---------------- */
  var GAMES = [
    { id: 'draw', name: 'ارسم وخمّن', emoji: '🎨', tag: 'واحد يرسم والتاني يخمّن', badge: 'لايف' },
    { id: 'xo', name: 'إكس أو', emoji: '✨', tag: '٣×٣ سريع وحماسي', badge: 'ثنائي' },
    { id: 'c4', name: 'تواصل ٤', emoji: '🔴', tag: 'وصّل ٤ دوائر ورا بعض', badge: 'جديد' },
    { id: 'mem', name: 'ذاكرة القلوب', emoji: '🃏', tag: 'اقلب الكروت وطابق الأزواج', badge: 'جديد' },
    { id: 'rps', name: 'حجرة ورقة مقص', emoji: '✊', tag: 'أول ٣ نقط يكسب التاج', badge: 'تحدي' },
    { id: 'million', name: 'تحدي المليون', emoji: '💰', tag: 'أسئلة ثقافية دور بدور', badge: 'ذكاء' }
  ];

  async function refreshMembers() {
    try {
      var m = await sb().rpc('members');
      if (Array.isArray(m.data)) {
        window.XL7.members = m.data;
        var names = m.data.map(function (x) { return x.name; }).filter(Boolean);
        var g = $('games-with');
        if (g) g.textContent = names.length === 2 ? 'العبوا مع بعض' : 'مستني التاني يسجل';
        var ml = $('members-line');
        if (ml) ml.textContent = names.join(' · ');
      }
    } catch (e) {}
  }

  function openHub() {
    G.current = null;
    var oldDg = $('dg-frame-wrap');
    if (oldDg) oldDg.remove();
    refreshMembers();
    $('game-stage').classList.add('hidden');
    $('games-hub').classList.remove('hidden');
    var hub = $('games-hub');
    hub.innerHTML = '';

    // Sound toggle strip at top of hub
    var ctrl = el('div', 'games-ctrl-row');
    ctrl.innerHTML = '<span class="games-ctrl-title">اختار لعبتك</span>';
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
      var c = el('button', 'game-card');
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
    window.XL7App.show('games');
  }

  function back() {
    var dg = $('dg-frame-wrap');
    if (dg) {
      dg.remove();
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
    // Fallback to local pass-and-play cleanly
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

  /* ================================================================
     2. تواصل ٤ (Connect Four) — 7x6 animated disc drop
     ================================================================ */
  var C4_ROWS = 6, C4_COLS = 7;
  function c4Init() {
    return { board: new Array(C4_ROWS * C4_COLS).fill(0), turn: 1, win: 0, line: null, score: { 1: 0, 2: 0 }, last: -1 };
  }
  function c4Check(b) {
    var dirs = [[1,0],[0,1],[1,1],[1,-1]];
    for (var r = 0; r < C4_ROWS; r++) {
      for (var c = 0; c < C4_COLS; c++) {
        var p = b[r * C4_COLS + c];
        if (!p) continue;
        for (var d = 0; d < dirs.length; d++) {
          var dc = dirs[d][0], dr = dirs[d][1];
          var line = [r * C4_COLS + c];
          for (var k = 1; k < 4; k++) {
            var nr = r + dr * k, nc = c + dc * k;
            if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS) break;
            if (b[nr * C4_COLS + nc] !== p) break;
            line.push(nr * C4_COLS + nc);
          }
          if (line.length === 4) return { p: p, line: line };
        }
      }
    }
    if (b.every(function (v) { return v !== 0; })) return { p: 3, line: null }; // draw
    return null;
  }

  function c4Mount() {
    var stage = $('game-stage');
    stage.innerHTML = '';
    var wrap = el('div', 'c4-wrap g-card-glass');
    wrap.appendChild(el('div', 'game-head',
      '<div class="gh-title">تواصل ٤</div>' +
      '<div class="gh-score" id="c4-score"></div>'
    ));
    wrap.appendChild(modeBar('c4', async function () {
      var row = await loadRow('c4', c4Init());
      c4Render(row.state);
    }));
    var turn = el('div', 'gh-turn', '');
    turn.id = 'c4-turn';
    wrap.appendChild(turn);

    var board = el('div', 'c4-board');
    board.id = 'c4-board';
    for (var i = 0; i < C4_ROWS * C4_COLS; i++) {
      (function (idx) {
        var col = idx % C4_COLS;
        var cell = el('button', 'c4-cell');
        cell.type = 'button';
        cell.dataset.i = idx;
        cell.setAttribute('aria-label', 'عمود ' + (col + 1));
        cell.addEventListener('click', function () { c4Drop(col); });
        board.appendChild(cell);
      })(i);
    }
    wrap.appendChild(board);
    wrap.appendChild(el('div', 'g-act-row',
      '<button class="btn primary" type="button" id="c4-reset">جولة جديدة</button>' +
      '<button class="btn ghost" type="button" id="c4-zero">تصفير</button>'
    ));
    stage.appendChild(wrap);

    $('c4-reset').addEventListener('click', function () {
      var st = (G.rows.c4 && G.rows.c4.state) || c4Init();
      sfxTap();
      saveRow('c4', { board: new Array(C4_ROWS * C4_COLS).fill(0), turn: 1, win: 0, line: null, score: st.score || { 1: 0, 2: 0 }, last: -1 });
    });
    $('c4-zero').addEventListener('click', function () {
      sfxTap();
      saveRow('c4', c4Init());
    });
  }

  async function c4Drop(col) {
    if (G.busy) return;
    var row = G.rows.c4;
    if (!row) return;
    var st = row.state;
    if (st.win) return;
    if (!G.localMode.c4 && st.turn !== seat()) { toast('دور الطرف التاني'); return; }
    var target = -1;
    for (var r = C4_ROWS - 1; r >= 0; r--) {
      if (!st.board[r * C4_COLS + col]) { target = r * C4_COLS + col; break; }
    }
    if (target < 0) return;
    var b = st.board.slice();
    b[target] = st.turn;
    var w = c4Check(b);
    var score = Object.assign({ 1: 0, 2: 0 }, st.score || {});
    var next = { board: b, turn: st.turn === 1 ? 2 : 1, win: w ? w.p : 0, line: w ? w.line : null, score: score, last: target };
    if (w && (w.p === 1 || w.p === 2)) {
      next.score[w.p] = (next.score[w.p] || 0) + 1;
      sfxWin();
      confetti();
      haptic(25);
    } else if (w && w.p === 3) {
      sfxTie();
    } else {
      sfxDrop();
      haptic(10);
    }
    G.busy = true;
    await saveRow('c4', next);
    G.busy = false;
  }

  function c4Render(st) {
    if (!st) return;
    var board = $('c4-board');
    if (!board) return;
    var cells = board.children;
    for (var i = 0; i < cells.length; i++) {
      var v = st.board[i] || 0;
      var hit = st.line && st.line.indexOf(i) >= 0;
      var isLast = st.last === i;
      cells[i].className = 'c4-cell' + (v === 1 ? ' p1' : v === 2 ? ' p2' : '') + (hit ? ' hit' : '') + (isLast ? ' drop' : '');
    }
    $('c4-score').innerHTML = '<span class="sc-pill p1">● ' + (st.score[1] || 0) + '</span><span class="sc-pill p2">● ' + (st.score[2] || 0) + '</span>';
    var t = $('c4-turn');
    if (st.win === 3) t.textContent = 'تعادل! جولة تانية؟';
    else if (st.win) t.textContent = G.localMode.c4 ? ('🎉 فاز ' + (st.win === 1 ? 'الأحمر' : 'الذهبي') + '!') : (st.win === seat() ? '🎉 كسبت!' : 'كسب التاني');
    else t.textContent = G.localMode.c4 ? ('دور ' + (st.turn === 1 ? 'الأحمر ●' : 'الذهبي ●')) : (st.turn === seat() ? 'دورك' : 'دور الطرف التاني');
    t.className = 'gh-turn' + ((G.localMode.c4 || st.turn === seat()) && !st.win ? ' mine' : '') + (st.win && st.win !== 3 ? ' won' : '');
  }

  /* ================================================================
     3. ذاكرة القلوب (Memory Match) — 4x4 card flip game
     ================================================================ */
  var MEM_ICONS = ['❤️', '🌙', '☕', '🔥', '👑', '🌹', '✨', '🎧'];
  function memInit() {
    var deck = MEM_ICONS.concat(MEM_ICONS).map(function (ic, i) { return { ic: ic, id: i }; });
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    return {
      deck: deck.map(function (d) { return d.ic; }),
      matched: new Array(16).fill(0),
      open: [],
      turn: 1,
      score: { 1: 0, 2: 0 },
      win: 0
    };
  }
  var memLock = false;

  function memMount() {
    var stage = $('game-stage');
    stage.innerHTML = '';
    var wrap = el('div', 'mem-wrap g-card-glass');
    wrap.appendChild(el('div', 'game-head',
      '<div class="gh-title">ذاكرة القلوب</div>' +
      '<div class="gh-score" id="mem-score"></div>'
    ));
    wrap.appendChild(modeBar('mem', async function () {
      var row = await loadRow('mem', memInit());
      memRender(row.state);
    }));
    var turn = el('div', 'gh-turn', '');
    turn.id = 'mem-turn';
    wrap.appendChild(turn);

    var grid = el('div', 'mem-grid');
    grid.id = 'mem-grid';
    for (var i = 0; i < 16; i++) {
      (function (idx) {
        var b = el('button', 'mem-card');
        b.type = 'button';
        b.innerHTML = '<span class="mc-inner"><span class="mc-front">?</span><span class="mc-back"></span></span>';
        b.addEventListener('click', function () { memFlip(idx); });
        grid.appendChild(b);
      })(i);
    }
    wrap.appendChild(grid);
    wrap.appendChild(el('div', 'g-act-row',
      '<button class="btn primary wide" type="button" id="mem-reset">لعبة جديدة</button>'
    ));
    stage.appendChild(wrap);
    $('mem-reset').addEventListener('click', function () { sfxTap(); memLock = false; saveRow('mem', memInit()); });
  }

  async function memFlip(idx) {
    if (memLock || G.busy) return;
    var row = G.rows.mem;
    if (!row) return;
    var st = row.state;
    if (st.win) return;
    if (!G.localMode.mem && st.turn !== seat()) { toast('دور الطرف التاني'); return; }
    if (st.matched[idx] || (st.open || []).indexOf(idx) >= 0) return;
    if ((st.open || []).length >= 2) return;

    sfxTap();
    haptic(6);
    var open = (st.open || []).concat([idx]);
    var next = Object.assign({}, st, { open: open });
    await saveRow('mem', next);

    if (open.length === 2) {
      memLock = true;
      var a = open[0], b = open[1];
      setTimeout(async function () {
        var matched = st.matched.slice();
        var score = Object.assign({ 1: 0, 2: 0 }, st.score || {});
        var turn = st.turn;
        if (st.deck[a] === st.deck[b]) {
          matched[a] = turn;
          matched[b] = turn;
          score[turn] = (score[turn] || 0) + 1;
          sfxMatch();
          haptic(14);
        } else {
          turn = turn === 1 ? 2 : 1;
        }
        var done = matched.every(function (x) { return x !== 0; });
        var win = 0;
        if (done) {
          win = score[1] > score[2] ? 1 : (score[2] > score[1] ? 2 : 3);
          if (win === 3) sfxTie();
          else { sfxWin(); confetti(); }
        }
        await saveRow('mem', { deck: st.deck, matched: matched, open: [], turn: turn, score: score, win: win });
        memLock = false;
      }, 650);
    }
  }

  function memRender(st) {
    if (!st) return;
    var grid = $('mem-grid');
    if (!grid) return;
    var cards = grid.children;
    for (var i = 0; i < 16; i++) {
      var isOpen = (st.open || []).indexOf(i) >= 0;
      var isMatch = !!st.matched[i];
      var back = cards[i].querySelector('.mc-back');
      if (back) back.textContent = st.deck[i] || '';
      cards[i].className = 'mem-card' + (isOpen || isMatch ? ' flipped' : '') + (isMatch ? ' matched p' + st.matched[i] : '');
    }
    $('mem-score').innerHTML = '<span class="sc-pill p1">لاعب ١: ' + (st.score[1] || 0) + '</span><span class="sc-pill p2">لاعب ٢: ' + (st.score[2] || 0) + '</span>';
    var t = $('mem-turn');
    if (st.win === 3) t.textContent = 'تعادل!';
    else if (st.win) t.textContent = G.localMode.mem ? ('🎉 فاز لاعب ' + st.win + '!') : (st.win === seat() ? '🎉 كسبت!' : 'كسب التاني');
    else t.textContent = G.localMode.mem ? ('دور لاعب ' + st.turn) : (st.turn === seat() ? 'دورك — اقلب كارتين' : 'دور الطرف التاني');
    t.className = 'gh-turn' + ((G.localMode.mem || st.turn === seat()) && !st.win ? ' mine' : '') + (st.win && st.win !== 3 ? ' won' : '');
  }

  /* ================================================================
     4. حجرة ورقة مقص (RPS) — clash reveal arena
     ================================================================ */
  var MOVES = [
    { id: 'rock', name: 'حجرة', emoji: '✊' },
    { id: 'paper', name: 'ورقة', emoji: '✋' },
    { id: 'scissors', name: 'مقص', emoji: '✌️' }
  ];
  function rpsInit() { return { round: 1, picks: {}, score: { 1: 0, 2: 0 }, reveal: null }; }
  function beats(a, b) {
    return (a === 'rock' && b === 'scissors') || (a === 'paper' && b === 'rock') || (a === 'scissors' && b === 'paper');
  }

  function rpsMount() {
    var stage = $('game-stage');
    stage.innerHTML = '';
    var wrap = el('div', 'rps-wrap g-card-glass');
    wrap.appendChild(el('div', 'game-head',
      '<div class="gh-title">حجرة ورقة مقص</div>' +
      '<div class="gh-score" id="rps-score"></div>'
    ));
    wrap.appendChild(modeBar('rps', async function () {
      var row = await loadRow('rps', rpsInit());
      rpsRender(row.state);
    }));
    var turn = el('div', 'gh-turn', '');
    turn.id = 'rps-turn';
    wrap.appendChild(turn);
    var rv = el('div', 'rps-reveal');
    rv.id = 'rps-reveal';
    wrap.appendChild(rv);
    var picks = el('div', 'rps-picks');
    picks.id = 'rps-picks';
    MOVES.forEach(function (m) {
      var b = el('button', 'rps-btn');
      b.type = 'button';
      b.innerHTML = '<span class="rb-em">' + m.emoji + '</span><small>' + m.name + '</small>';
      b.addEventListener('click', function () { rpsPick(m.id); });
      picks.appendChild(b);
    });
    wrap.appendChild(picks);
    wrap.appendChild(el('div', 'g-act-row',
      '<button class="btn ghost wide" type="button" id="rps-reset">تصفير النقط</button>'
    ));
    stage.appendChild(wrap);
    $('rps-reset').addEventListener('click', function () { sfxTap(); saveRow('rps', rpsInit()); });
  }

  async function rpsPick(move) {
    var row = G.rows.rps;
    if (!row) return;
    var st = row.state;
    var picks = Object.assign({}, st.picks || {});
    var actor = seat();
    if (G.localMode.rps) {
      actor = !picks[1] ? 1 : 2;
    } else if (picks[seat()]) {
      toast('اخترت خلاص، مستني التاني');
      return;
    }
    sfxTap();
    haptic(10);
    picks[actor] = move;
    var next = { round: st.round || 1, picks: picks, score: Object.assign({ 1: 0, 2: 0 }, st.score || {}), reveal: null };
    if (picks[1] && picks[2]) {
      var r = 'tie';
      if (beats(picks[1], picks[2])) r = 1;
      else if (beats(picks[2], picks[1])) r = 2;
      next.reveal = { p1: picks[1], p2: picks[2], winner: r };
      if (r !== 'tie') {
        next.score[r] = (next.score[r] || 0) + 1;
        if (next.score[r] >= 3) { sfxWin(); confetti(); }
        else sfxMatch();
      } else {
        sfxTie();
      }
      next.round = (st.round || 1) + 1;
      next.picks = {};
    }
    await saveRow('rps', next);
  }

  function rpsRender(st) {
    if (!st) return;
    var s1 = st.score[1] || 0, s2 = st.score[2] || 0;
    $('rps-score').innerHTML = G.localMode.rps
      ? ('<span class="sc-pill p1">لاعب ١: ' + s1 + '</span><span class="sc-pill p2">لاعب ٢: ' + s2 + '</span>')
      : ('<span class="sc-pill p1">انت ' + (st.score[seat()] || 0) + '</span><span class="sc-pill p2">التاني ' + (st.score[seat() === 1 ? 2 : 1] || 0) + '</span>');

    var turn = $('rps-turn');
    if (G.localMode.rps) {
      turn.textContent = !(st.picks && st.picks[1]) ? 'دور لاعب ١ (سرّي)' : 'دور لاعب ٢ (سرّي)';
      turn.className = 'gh-turn mine';
    } else {
      var mine = (st.picks || {})[seat()];
      turn.textContent = mine ? 'مستني التاني يختار…' : 'اختار حركتك!';
      turn.className = 'gh-turn' + (mine ? '' : ' mine');
    }

    var rv = $('rps-reveal');
    if (st.reveal) {
      var me = G.localMode.rps ? st.reveal.p1 : (seat() === 1 ? st.reveal.p1 : st.reveal.p2);
      var them = G.localMode.rps ? st.reveal.p2 : (seat() === 1 ? st.reveal.p2 : st.reveal.p1);
      var meE = (MOVES.filter(function (m) { return m.id === me; })[0] || {}).emoji || '';
      var themE = (MOVES.filter(function (m) { return m.id === them; })[0] || {}).emoji || '';
      var label = st.reveal.winner === 'tie'
        ? 'تعادل!'
        : G.localMode.rps
          ? ('فاز لاعب ' + st.reveal.winner)
          : (st.reveal.winner === seat() ? '🎉 كسبت الجولة!' : 'كسب التاني');
      rv.innerHTML = '<div class="rv-side">' + meE + '</div><div class="rv-mid">' + label + '</div><div class="rv-side">' + themE + '</div>';
      rv.classList.add('show');
    } else {
      rv.innerHTML = '';
      rv.classList.remove('show');
    }
  }

  /* ================================================================
     5. تحدي المليون (Millionaire Trivia)
     ================================================================ */
  function mqMount() {
    var stage = $('game-stage');
    stage.innerHTML = '';
    var wrap = el('div', 'mq-wrap g-card-glass');
    wrap.innerHTML =
      '<div class="game-head"><div class="gh-title">تحدي المليون</div><div class="gh-score" id="mq-score"></div></div>' +
      '<div class="gh-turn" id="mq-turn"></div>' +
      '<div class="mq-last" id="mq-last"></div>' +
      '<div class="mq-q" id="mq-q">…</div>' +
      '<div class="mq-opts" id="mq-opts"></div>' +
      '<div class="g-act-row"><button class="btn primary wide" type="button" id="mq-start">لعبة جديدة</button></div>';
    stage.appendChild(wrap);
    $('mq-start').addEventListener('click', async function () {
      sfxTap();
      var r = await sb().rpc('mq_start');
      if (r.error) toast('مش قادر أبدأ');
      await mqRefresh();
    });
    mqRefresh();
  }

  async function mqRefresh() {
    var r = await sb().from('games').select('*').eq('id', 'million').maybeSingle();
    if (r.data) { G.rows.million = r.data; mqRender(r.data.state); }
    else mqRender(null);
  }

  function mqRender(st) {
    var qEl = $('mq-q'), optsEl = $('mq-opts'), turnEl = $('mq-turn'), scoreEl = $('mq-score');
    if (!qEl) return;
    if (!st) {
      qEl.textContent = 'اضغط «لعبة جديدة» وابدأوا التحدي!';
      optsEl.innerHTML = '';
      turnEl.textContent = '';
      scoreEl.textContent = '';
      return;
    }
    scoreEl.innerHTML = '<span class="sc-pill p1">انت ' + (st.scores[seat()] || 0) + '</span><span class="sc-pill p2">التاني ' + (st.scores[seat() === 1 ? 2 : 1] || 0) + '</span>';
    var myTurn = st.turn === seat();
    turnEl.textContent = myTurn ? 'دورك — اختار الإجابة الصح' : 'دور الطرف التاني';
    turnEl.className = 'gh-turn' + (myTurn ? ' mine' : '');
    qEl.textContent = st.q || '';
    var lastEl = $('mq-last');
    if (lastEl) {
      if (st.last && st.last.opts) {
        var who = st.last.by === seat() ? 'انت' : 'الطرف التاني';
        var right = st.last.right ? 'جاوبت صح ✓' : 'جاوبت غلط ✗';
        lastEl.innerHTML = '<span class="' + (st.last.right ? 'ok' : 'no') + '">' + who + ' ' + right + '</span>' +
          ' — الصح: <b>' + esc((st.last.opts || [])[st.last.correct] || '') + '</b>';
      } else {
        lastEl.textContent = '';
      }
    }
    optsEl.innerHTML = '';
    var LETTERS = ['أ', 'ب', 'ج', 'د'];
    (st.opts || []).forEach(function (o, i) {
      var b = el('button', 'mq-opt');
      b.type = 'button';
      b.innerHTML = '<span class="mq-let">' + (LETTERS[i] || (i + 1)) + '</span><span>' + esc(o) + '</span>';
      b.disabled = !myTurn;
      b.addEventListener('click', async function () {
        b.disabled = true;
        sfxTap();
        haptic(8);
        var r = await sb().rpc('mq_answer', { p_choice: i });
        if (r.error) toast('مش قادر أجاوب');
        else if (r.data && r.data.right) sfxMatch();
        await mqRefresh();
      });
      optsEl.appendChild(b);
    });
  }

  /* ---------------- ارسم وخمّن ---------------- */
  function openDg() {
    var old = $('dg-frame-wrap');
    if (old) old.remove();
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

  /* ---------------- router ---------------- */
  async function openGame(id) {
    G.current = id;
    $('games-hub').classList.add('hidden');
    $('game-stage').classList.remove('hidden');
    if (id === 'draw') { openDg(); return; }
    if (id === 'million') { mqMount(); G.render = mqRender; return; }
    if (id === 'xo') {
      var r1 = await loadRow('xo', xoInit());
      xoMount(); G.render = xoRender; xoRender(r1.state);
      return;
    }
    if (id === 'c4') {
      var r2 = await loadRow('c4', c4Init());
      c4Mount(); G.render = c4Render; c4Render(r2.state);
      return;
    }
    if (id === 'mem') {
      var r3 = await loadRow('mem', memInit());
      memMount(); G.render = memRender; memRender(r3.state);
      return;
    }
    if (id === 'rps') {
      var r4 = await loadRow('rps', rpsInit());
      rpsMount(); G.render = rpsRender; rpsRender(r4.state);
      return;
    }
  }

  G.openDg = openDg;
  G.openHub = openHub;
  G.back = back;
})();
