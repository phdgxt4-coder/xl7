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
    } else if (id === 'rps') {
      if (!row) row = await loadRow('rps', { round: 1, picks: {}, score: { 1: 0, 2: 0 }, reveal: null });
      rpsMount();
      G.render = rpsRender;
      rpsRender(row.state);
    }
  }

  G.openHub = openHub;
  G.back = back;
})();
