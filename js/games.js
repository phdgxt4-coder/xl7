/* Xl7 — games hub. Shared row in public.games, realtime synced. */
(function () {
  'use strict';

  var G = {
    current: null,
    rows: {},
    busy: false
  };
  window.XL7Games = G;

  function sb() { return window.XL7.sb; }
  function seat() { return window.XL7.seat; }
  function myName() { return window.XL7.name; }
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
  function toast(t) { if (window.XL7App) window.XL7App.toast(t); }

  var GAMES = [
    { id: 'draw', name: 'ارسم وخمّن', emoji: '🎨', tag: 'واحد يرسم والتاني يخمّن' },
    { id: 'million', name: 'تحدي المليون', emoji: '💰', tag: 'أسئلة دور بدور' },
    { id: 'xo', name: 'إكس أو', emoji: '❌', tag: '٣×٣ دور بدور' },
    { id: 'rps', name: 'حجرة ورقة مقص', emoji: '✊', tag: 'أول ٣ نقط' }
  ];

  async function refreshMembers() {
    try {
      var m = await sb().rpc('members');
      if (Array.isArray(m.data)) {
        window.XL7.members = m.data;
        var names = m.data.map(function (x) { return x.name; }).filter(Boolean);
        var g = document.getElementById('games-with');
        if (g) g.textContent = names.length === 2 ? 'العبوا مع بعض' : 'مستني التاني يسجل';
        var ml = document.getElementById('members-line');
        if (ml) ml.textContent = names.join(' · ');
      }
    } catch (e) {}
  }

  function openHub() {
    G.current = null;
    refreshMembers();
    $('game-stage').classList.add('hidden');
    $('games-hub').classList.remove('hidden');
    var hub = $('games-hub');
    hub.innerHTML = '';
    GAMES.forEach(function (g) {
      var c = el('div', 'game-card');
      c.innerHTML = '<div class="g-emoji">' + g.emoji + '</div>' +
        '<div><div class="g-name">' + esc(g.name) + '</div><div class="g-tag">' + esc(g.tag) + '</div></div>';
      c.addEventListener('click', function () { openGame(g.id); });
      hub.appendChild(c);
    });
    window.XL7App.show('games');
  }

  function back() {
    if (G.current) {
      G.current = null;
      $('game-stage').classList.add('hidden');
      $('games-hub').classList.remove('hidden');
    } else {
      window.XL7App.show('chat');
    }
  }

  async function loadRow(id, initState) {
    var r = await sb().from('games').select('*').eq('id', id).maybeSingle();
    if (r.data) { G.rows[id] = r.data; return r.data; }
    var ins = await sb().from('games').insert({ id: id, game: id, state: initState }).select().maybeSingle();
    if (ins.data) { G.rows[id] = ins.data; return ins.data; }
    var again = await sb().from('games').select('*').eq('id', id).maybeSingle();
    G.rows[id] = again.data;
    return again.data;
  }

  async function saveRow(id, state) {
    var r = await sb().from('games').update({ state: state, updated_at: new Date().toISOString() }).eq('id', id);
    if (r.error) toast('مش قادر أحفظ الحركة');
  }

  G.onRow = function (row) {
    if (!row || !row.id) return;
    G.rows[row.id] = row;
    if (G.current === row.id && G.render) G.render(row.state);
  };

  /* ---------------- XO ---------------- */
  var xoInit = function () {
    return { board: ['', '', '', '', '', '', '', '', ''], turn: 'X', win: null, line: null, score: { X: 0, O: 0 }, round: 1 };
  };
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  function xoWin(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { p: b[l[0]], line: l };
    }
    if (b.every(function (c) { return c; })) return { p: 'draw', line: null };
    return null;
  }

  function xoMount() {
    var stage = $('game-stage');
    stage.innerHTML = '<div class="xo-wrap">' +
      '<div class="xo-side">' +
      '<div class="game-head"><div class="gh-title">إكس أو</div><div class="gh-score" id="xo-score"></div></div>' +
      '<div class="gh-turn" id="xo-turn"></div>' +
      '<button class="btn ghost wide" id="xo-reset">جولة جديدة</button>' +
      '</div>' +
      '<div class="xo-board" id="xo-board"></div>' +
      '</div>';
    var board = $('xo-board');
    for (var i = 0; i < 9; i++) {
      (function (idx) {
        var c = el('button', 'xo-cell');
        c.dataset.i = idx;
        c.addEventListener('click', function () { xoPlay(idx); });
        board.appendChild(c);
      })(i);
    }
    $('xo-reset').addEventListener('click', function () {
      var row = G.rows.xo;
      var st = row.state;
      saveRow('xo', { board: ['','','','','','','','',''], turn: 'X', win: null, line: null, score: st.score || { X: 0, O: 0 }, round: (st.round || 1) + 1 });
    });
  }

  function xoSymbol() { return seat() === 1 ? 'X' : 'O'; }

  async function xoPlay(idx) {
    if (G.busy) return;
    var row = G.rows.xo;
    if (!row) return;
    var st = row.state;
    if (st.win) return;
    if (st.turn !== xoSymbol()) { toast('دور الطرف التاني'); return; }
    if (st.board[idx]) return;
    var b = st.board.slice();
    b[idx] = st.turn;
    var w = xoWin(b);
    var score = Object.assign({ X: 0, O: 0 }, st.score || {});
    var next = { board: b, turn: st.turn === 'X' ? 'O' : 'X', win: w ? w.p : null, line: w ? w.line : null, score: score, round: st.round || 1 };
    if (w && w.p !== 'draw') next.score[w.p] = (next.score[w.p] || 0) + 1;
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
      c.textContent = st.board[i] || '';
      c.className = 'xo-cell' + (st.board[i] === 'X' ? ' x' : st.board[i] === 'O' ? ' o' : '') +
        (st.line && st.line.indexOf(i) >= 0 ? ' hit' : '');
    }
    $('xo-score').textContent = 'X ' + (st.score.X || 0) + ' — ' + (st.score.O || 0) + ' O';
    var turnEl = $('xo-turn');
    if (st.win === 'draw') turnEl.textContent = 'تعادل';
    else if (st.win) turnEl.textContent = 'كسب ' + (st.win === xoSymbol() ? 'انت' : 'الطرف التاني');
    else turnEl.textContent = st.turn === xoSymbol() ? 'دورك' : 'دور الطرف التاني';
    turnEl.className = 'gh-turn' + (st.turn === xoSymbol() && !st.win ? ' mine' : '');
  }

  /* ---------------- RPS ---------------- */
  var MOVES = [
    { id: 'rock', name: 'حجرة', emoji: '✊' },
    { id: 'paper', name: 'ورقة', emoji: '✋' },
    { id: 'scissors', name: 'مقص', emoji: '✌️' }
  ];

  function rpsMount() {
    var stage = $('game-stage');
    stage.innerHTML = '<div class="rps-wrap">' +
      '<div class="rps-side">' +
      '<div class="game-head"><div class="gh-title">حجرة ورقة مقص</div><div class="gh-score" id="rps-score"></div></div>' +
      '<div class="gh-turn" id="rps-turn"></div>' +
      '<div class="rps-reveal" id="rps-reveal"></div>' +
      '<button class="btn ghost wide" id="rps-reset">تصفير النقط</button>' +
      '</div>' +
      '<div class="rps-picks" id="rps-picks"></div>' +
      '</div>';
    var picks = $('rps-picks');
    MOVES.forEach(function (m) {
      var b = el('button', 'rps-btn');
      b.innerHTML = '<span>' + m.emoji + '</span><small>' + m.name + '</small>';
      b.addEventListener('click', function () { rpsPick(m.id); });
      picks.appendChild(b);
    });
    $('rps-reset').addEventListener('click', function () {
      saveRow('rps', { round: 1, picks: {}, score: { 1: 0, 2: 0 }, reveal: null });
    });
  }

  function beats(a, b) {
    return (a === 'rock' && b === 'scissors') || (a === 'paper' && b === 'rock') || (a === 'scissors' && b === 'paper');
  }

  async function rpsPick(move) {
    var row = G.rows.rps;
    if (!row) return;
    var st = row.state;
    if (st.picks && st.picks[seat()]) { toast('اخترت خلاص، مستني التاني'); return; }
    var picks = Object.assign({}, st.picks || {});
    picks[seat()] = move;
    var next = { round: st.round || 1, picks: picks, score: Object.assign({ 1: 0, 2: 0 }, st.score || {}), reveal: null };
    var both = picks[1] && picks[2];
    if (both) {
      var r = 'tie';
      if (beats(picks[1], picks[2])) r = 1; else if (beats(picks[2], picks[1])) r = 2;
      next.reveal = { p1: picks[1], p2: picks[2], winner: r };
      if (r !== 'tie') next.score[r] = (next.score[r] || 0) + 1;
      next.round = (st.round || 1) + 1;
      next.picks = {};
    }
    await saveRow('rps', next);
  }

  function rpsRender(st) {
    if (!st) return;
    $('rps-score').textContent = 'انت ' + (st.score[seat()] || 0) + ' — ' + (st.score[seat() === 1 ? 2 : 1] || 0) + ' التاني';
    var mine = (st.picks || {})[seat()];
    $('rps-turn').textContent = mine ? 'مستني التاني يختار…' : 'اختار';
    $('rps-turn').className = 'gh-turn' + (mine ? '' : ' mine');
    var rv = $('rps-reveal');
    if (st.reveal) {
      var e1 = (MOVES.filter(function (m) { return m.id === st.reveal.p1; })[0] || {}).emoji || '';
      var e2 = (MOVES.filter(function (m) { return m.id === st.reveal.p2; })[0] || {}).emoji || '';
      var me = seat() === 1 ? st.reveal.p1 : st.reveal.p2;
      var them = seat() === 1 ? st.reveal.p2 : st.reveal.p1;
      var meE = (MOVES.filter(function (m) { return m.id === me; })[0] || {}).emoji || '';
      var themE = (MOVES.filter(function (m) { return m.id === them; })[0] || {}).emoji || '';
      var label = st.reveal.winner === 'tie' ? 'تعادل' : (st.reveal.winner === seat() ? 'كسبت الجولة' : 'كسب التاني');
      rv.innerHTML = '<div class="rv-side">' + meE + '</div><div class="rv-mid">' + label + '</div><div class="rv-side">' + themE + '</div>';
      rv.classList.add('show');
    } else {
      rv.innerHTML = '';
      rv.classList.remove('show');
    }
  }


  /* ---------------- ارسم وخمّن ---------------- */
  var DG = { st: null, drawing: false, last: null, ch: null };

  function dgMount() {
    var stage = $('game-stage');
    stage.innerHTML = '<div class="dg-wrap">' +
      '<div class="game-head"><div class="gh-title">ارسم وخمّن</div><div class="gh-score" id="dg-score"></div></div>' +
      '<div class="gh-turn" id="dg-turn"></div>' +
      '<div class="dg-mask" id="dg-mask"></div>' +
      '<div class="dg-canvas-box"><canvas id="dg-canvas" width="640" height="640"></canvas>' +
        '<div class="dg-tools">' +
          '<button class="dg-sw on" data-c="#f6e0ab" style="--c:#f6e0ab"></button>' +
          '<button class="dg-sw" data-c="#ffffff" style="--c:#ffffff"></button>' +
          '<button class="dg-sw" data-c="#e8798a" style="--c:#e8798a"></button>' +
          '<button class="dg-sw" data-c="#6fd0a8" style="--c:#6fd0a8"></button>' +
          '<button class="dg-tool" id="dg-undo" aria-label="تراجع">↶</button>' +
          '<button class="dg-tool" id="dg-clear" aria-label="مسح">مسح</button>' +
        '</div></div>' +
      '<div class="dg-guess" id="dg-guess"><input id="dg-input" type="text" maxlength="40" placeholder="اكتب تخمينك…" autocomplete="off"><button class="btn primary" id="dg-send">خمّن</button></div>' +
      '<div class="dg-list" id="dg-list"></div>' +
      '<button class="btn ghost wide" id="dg-next">ابدأ جولة</button>' +
      '</div>';
    var cv = $('dg-canvas');
    var ctx = cv.getContext('2d');
    var curColor = '#f6e0ab';
    DG.strokes = [];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = curColor;
    function pos(e) {
      var r = cv.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return { x: (t.clientX - r.left) / r.width, y: (t.clientY - r.top) / r.height };
    }
    function start(e) {
      if (!DG.st || DG.st.drawer !== seat() || DG.st.status !== 'drawing') return;
      e.preventDefault();
      DG.drawing = true;
      DG.last = pos(e);
    }
    function move(e) {
      if (!DG.drawing) return;
      e.preventDefault();
      var p = pos(e);
      seg(DG.last, p, curColor);
      DG.sendStroke([DG.last, p], curColor);
      DG.last = p;
    }
    function end() { DG.drawing = false; DG.last = null; }
    function seg(a, b, color) {
      ctx.strokeStyle = color || '#f6e0ab';
      ctx.beginPath();
      ctx.moveTo(a.x * cv.width, a.y * cv.height);
      ctx.lineTo(b.x * cv.width, b.y * cv.height);
      ctx.stroke();
    }
    cv.addEventListener('pointerdown', start);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointerleave', end);
    DG.ctx = ctx; DG.cv = cv;
    DG.seg = seg;
    DG.sendStroke = function (points, color) {
      DG.strokes.push({ color: color || '#f6e0ab', pts: points });
      if (!DG.ch) return;
      try { DG.ch.send({ type: 'broadcast', event: 'stroke', payload: { pts: points, color: color || '#f6e0ab' } }); } catch (e) {}
    };
    DG.replay = function () {
      ctx.clearRect(0, 0, cv.width, cv.height);
      DG.strokes.forEach(function (st) { if (st && st.pts) seg(st.pts[0], st.pts[1], st.color); });
    };
    DG.pushRemote = function (payload) {
      if (!payload || !payload.pts) return;
      DG.strokes.push({ color: payload.color || '#f6e0ab', pts: payload.pts });
    };
    DG.syncRedraw = function () {
      if (!DG.ch) return;
      try { DG.ch.send({ type: 'broadcast', event: 'redraw', payload: { strokes: DG.strokes } }); } catch (e) {}
    };
    if (!DG.ch) {
      DG.ch = sb().channel('xl7-draw', { config: { broadcast: { self: false } } });
      DG.ch.on('broadcast', { event: 'stroke' }, function (p) {
        if (!p.payload || !p.payload.pts) return;
        seg(p.payload.pts[0], p.payload.pts[1], p.payload.color);
        DG.pushRemote(p.payload);
      }).on('broadcast', { event: 'redraw' }, function (p) {
        if (!p.payload || !p.payload.strokes) return;
        DG.strokes = p.payload.strokes;
        DG.replay();
      }).subscribe();
    }
    [].forEach.call(document.querySelectorAll('.dg-sw'), function (b) {
      b.addEventListener('click', function () {
        curColor = b.getAttribute('data-c');
        [].forEach.call(document.querySelectorAll('.dg-sw'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    $('dg-undo').addEventListener('click', function () {
      if (!DG.strokes.length) return;
      DG.strokes.pop();
      DG.replay();
      DG.syncRedraw();
    });
    $('dg-clear').addEventListener('click', function () {
      if (!DG.strokes.length) return;
      DG.strokes = [];
      DG.replay();
      DG.syncRedraw();
    });
    $('dg-send').addEventListener('click', dgGuess);
    $('dg-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') dgGuess(); });
    $('dg-next').addEventListener('click', async function () {
      var r = await sb().rpc('dg_start');
      if (r.error) toast('مش قادر أبدأ الجولة');
      clearCanvas();
      await dgRefresh();
    });
    dgRefresh();
  }

  function clearCanvas() {
    if (!DG.ctx || !DG.cv) return;
    DG.strokes = [];
    DG.ctx.clearRect(0, 0, DG.cv.width, DG.cv.height);
    if (DG.syncRedraw) DG.syncRedraw();
  }

  async function dgGuess() {
    var inp = $('dg-input');
    if (!inp) return;
    var text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    var r = await sb().rpc('dg_guess', { p_text: text });
    if (r.error) { toast('مش قادر أبعت التخمين'); return; }
    if (r.data && r.data.correct) toast('صح! الكلمة: ' + r.data.word);
    await dgRefresh();
  }

  async function dgRefresh() {
    var r = await sb().rpc('dg_state');
    if (r.error || !r.data || !r.data.ok) return;
    DG.st = r.data.state;
    dgRender(DG.st);
  }

  function dgRender(st) {
    var maskEl = $('dg-mask'), turnEl = $('dg-turn'), scoreEl = $('dg-score'), listEl = $('dg-list'),
        guessEl = $('dg-guess'), nextEl = $('dg-next');
    if (!maskEl) return;
    if (!st) {
      turnEl.textContent = 'ابدأوا أول جولة';
      maskEl.textContent = '•••';
      guessEl.classList.add('hidden');
      listEl.innerHTML = '';
      nextEl.textContent = 'ابدأ جولة';
      return;
    }
    var mine = st.drawer === seat();
    scoreEl.textContent = 'انت ' + (st.scores[seat()] || 0) + ' — ' + (st.scores[seat() === 1 ? 2 : 1] || 0) + ' التاني';
    if (st.status === 'won') {
      turnEl.textContent = 'الكلمة كانت: ' + st.word;
      turnEl.className = 'gh-turn mine';
      maskEl.textContent = st.word;
      nextEl.textContent = 'جولة جديدة';
      guessEl.classList.add('hidden');
    } else if (mine) {
      turnEl.textContent = 'ارسم: ' + (st.word || '');
      turnEl.className = 'gh-turn mine';
      maskEl.textContent = 'انت اللي بترسم';
      guessEl.classList.add('hidden');
      nextEl.textContent = 'جولة جديدة';
    } else {
      turnEl.textContent = 'خمّن الرسمة';
      turnEl.className = 'gh-turn';
      maskEl.textContent = st.mask || '•••';
      guessEl.classList.remove('hidden');
      nextEl.textContent = 'جولة جديدة';
    }
    var g = st.guesses || [];
    listEl.innerHTML = g.map(function (x) { return '<div class="dg-line">' + esc(x.text) + '</div>'; }).join('');
  }

  /* ---------------- تحدي المليون ---------------- */
  function mqMount() {
    var stage = $('game-stage');
    stage.innerHTML = '<div class="mq-wrap">' +
      '<div class="game-head"><div class="gh-title">تحدي المليون</div><div class="gh-score" id="mq-score"></div></div>' +
      '<div class="gh-turn" id="mq-turn"></div>' +
      '<div class="mq-last" id="mq-last"></div>' +
      '<div class="mq-q" id="mq-q">…</div>' +
      '<div class="mq-opts" id="mq-opts"></div>' +
      '<button class="btn ghost wide" id="mq-start">لعبة جديدة</button>' +
      '</div>';
    $('mq-start').addEventListener('click', async function () {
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
      qEl.textContent = 'اضغط «لعبة جديدة» وابدأوا';
      optsEl.innerHTML = '';
      turnEl.textContent = '';
      scoreEl.textContent = '';
      return;
    }
    scoreEl.textContent = 'انت ' + (st.scores[seat()] || 0) + ' — ' + (st.scores[seat() === 1 ? 2 : 1] || 0) + ' التاني';
    var myTurn = st.turn === seat();
    turnEl.textContent = myTurn ? 'دورك' : 'دور الطرف التاني';
    turnEl.className = 'gh-turn' + (myTurn ? ' mine' : '');
    qEl.textContent = st.q || '';
    var lastEl = $('mq-last');
    if (lastEl) {
      if (st.last && st.last.opts) {
        var who = st.last.by === seat() ? 'انت' : 'الطرف التاني';
        var right = st.last.right ? 'جاوب صح' : 'جاوب غلط';
        lastEl.innerHTML = '<span class="' + (st.last.right ? 'ok' : 'no') + '">' + who + ' ' + right + '</span>' +
          ' — الصح: <b>' + esc((st.last.opts || [])[st.last.correct] || '') + '</b>';
      } else {
        lastEl.textContent = '';
      }
    }
    optsEl.innerHTML = '';
    (st.opts || []).forEach(function (o, i) {
      var b = el('button', 'mq-opt');
      b.textContent = o;
      b.disabled = !myTurn;
      b.addEventListener('click', async function () {
        b.disabled = true;
        var r = await sb().rpc('mq_answer', { p_choice: i });
        if (r.error) toast('مش قادر أجاوب');
        await mqRefresh();
      });
      optsEl.appendChild(b);
    });
  }

  /* ---------------- router ---------------- */
  async function openGame(id) {
    G.current = id;
    $('games-hub').classList.add('hidden');
    $('game-stage').classList.remove('hidden');
    var row = G.rows[id];
    if (id === 'xo') {
      if (!row) row = await loadRow('xo', xoInit());
      xoMount();
      G.render = xoRender;
      xoRender(row.state);
    } else if (id === 'draw') {
      openDg();
    } else if (id === 'million') {
      mqMount();
      G.render = null;
    } else if (id === 'rps') {
      if (!row) row = await loadRow('rps', { round: 1, picks: {}, score: { 1: 0, 2: 0 }, reveal: null });
      rpsMount();
      G.render = rpsRender;
      rpsRender(row.state);
    }
  }

  /* ---------------- ارسم وخمّن (نسخة وصلة) ---------------- */
  function openDg() {
    var old = document.getElementById('dg-frame-wrap');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'dg-frame-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:#0b0d12;';
    var fr = document.createElement('iframe');
    fr.src = 'games/dg/index.html?v=1';
    fr.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0b0d12';
    fr.setAttribute('allow', 'fullscreen');
    wrap.appendChild(fr);
    document.body.appendChild(wrap);
    G.render = null;
    G.current = 'draw';
  }
  G.openDg = openDg;

  G.openHub = openHub;
  G.back = back;
})();
