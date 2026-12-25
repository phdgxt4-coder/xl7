// Xl7 draw & guess net adapter — Wasla's client, our two-seat backend.
// The game UI (draw.js) and the rules vocabulary are Wasla's; this file replaces its
// WebSocket rooms with Supabase: state lives in public.dg2, drawing ops fly over a
// broadcast channel for instant strokes and are snapshotted to the row for reconnects.
(function () {
  'use strict';
  if (window.WaslaDgNet) return;

  var NET = { open: false, me: null, code: 'XL7', host: '', phase: '', busy: false };
  var sb = null, channel = null, timer = null;
  var prev = { phase: '', round: 0, drawer: 0, revealed: 0, chat: 0, scores: '', guessed: 0 };
  var pending = {};   // stroke id -> op (debounced flush)

  function C() { return window.WaslaDrawCore; }
  function Snd() { return window.WaslaDgSound || { correct: function () {}, wrong: function () {}, close: function () {}, tick: function () {}, end: function () {} }; }
  function T() { return C().T(); }

  function client() {
    if (sb) return sb;
    var cfg = window.XL7_SB_CONFIG || {};
    sb = window.supabase.createClient(cfg.url, cfg.key, cfg.options || {});
    return sb;
  }

  function me() { return window.XL7_ME || { seat: 1, name: '1' }; }
  function nameOf(seat) {
    var both = window.XL7_SEATS || {};
    return both[seat] || (seat === me().seat ? me().name : String(seat));
  }
  function seatOfName(n) {
    var both = window.XL7_SEATS || {};
    for (var k in both) if (both[k] === n) return Number(k);
    return n === me().name ? me().seat : 0;
  }
  function mapHistory(hist) {
    return (hist || []).map(function (h) {
      return {
        round: h.round, word: h.word,
        drawerName: nameOf(h.drawer),
        guessers: (h.guessed || []).map(function (s) { return { name: nameOf(s) }; })
      };
    });
  }

  function playersFrom(view) {
    var out = [];
    var seats = window.XL7_SEATS || {};
    var keys = Object.keys(seats).length ? Object.keys(seats) : ['1', '2'];
    keys.forEach(function (k) {
      var s = Number(k);
      var nm = seats[k];
      out.push({
        username: nm, name: nm, score: Number((view.scores || {})[s] || 0),
        ready: true, connected: true, seat: s, drawer: view.drawer === s
      });
    });
    return out;
  }

  function say(obj) {
    try { if (channel) channel.send({ type: 'broadcast', event: 'dg', payload: obj }); } catch (e) {}
  }

  function rpc(fn, args) {
    return client().rpc(fn, args || {}).then(function (r) { return r.data || { ok: false, error: (r.error && r.error.message) || 'rpc' }; });
  }

  // ---- the wire: what draw.js sends ----
  function send(obj) {
    if (!obj || !obj.type) return;
    var t = obj.type;
    if (t === 'dg:ready') { poll(true); return; }
    if (t === 'dg:create' || t === 'dg:join' || t === 'dg:start' || t === 'dg:again') {
      rpc('dg2_start').then(function () { poll(true); });
      return;
    }
    if (t === 'dg:pick') { rpc('dg2_pick', { p_word: obj.word }).then(function () { poll(true); }); return; }
    if (t === 'dg:guess') {
      rpc('dg2_guess', { p_text: obj.text }).then(function (d) {
        if (d && d.error === 'already_right') route({ type: 'dg:err', code: 'already_right' });
        if (d && d.error === 'drawer_cant_guess') route({ type: 'dg:err', code: 'drawerCantGuess' });
        poll(true);
      });
      return;
    }
    if (t === 'dg:say') {
      rpc('dg2_say', { p_text: obj.text }).then(function (d) {
        if (d && d.error === 'no_word') route({ type: 'dg:err', code: 'no_word' });
      });
      return;
    }
    if (t === 'dg:stroke') {
      say(obj);
      if (obj.k === 'new') {
        pending[obj.id] = { t: 's', id: obj.id, w: obj.w, c: obj.c, e: obj.e ? 1 : 0, pts: (obj.pts || []).slice() };
      } else if (pending[obj.id]) {
        for (var i = 0; i < (obj.pts || []).length; i++) pending[obj.id].pts.push(obj.pts[i]);
      }
      return;
    }
    if (t === 'dg:fill') {
      say(obj);
      rpc('dg2_op_upsert', { p_op: { t: 'f', id: obj.id, x: obj.x, y: obj.y, c: obj.c } });
      return;
    }
    if (t === 'dg:undo') { say(obj); rpc('dg2_undo', { p_id: obj.id }); return; }
    if (t === 'dg:redo') { say(obj); rpc('dg2_redo'); return; }
    if (t === 'dg:clear') { say(obj); rpc('dg2_clear'); return; }
    if (t === 'dg:leave') { rpc('dg2_leave'); return; }
  }

  // flush the stroke the drawer is currently drawing, twice a second at most
  setInterval(function () {
    var ids = Object.keys(pending);
    if (!ids.length) return;
    ids.forEach(function (id) {
      var op = pending[id];
      if (!op || !op.pts || !op.pts.length) { delete pending[id]; return; }
      rpc('dg2_op_upsert', { p_op: op });
      delete pending[id];
    });
  }, 1200);

  // ---- the state pump: turn the row into the messages draw.js expects ----
  function view2msgs(v, force) {
    var msgs = [];
    var mySeat = me().seat;
    var myName = me().name;
    var drawerName = v.drawer ? nameOf(v.drawer) : '';
    var revealed = (v.revealed || []).length || 0;
    var chatLen = (v.chat || []).length;
    var guessed = (v.guessed || []).length;
    var scoresKey = JSON.stringify(v.scores || {});

    if (v.phase === 'idle') {
      if (force || prev.phase !== 'idle') {
        msgs.push({ type: 'dg:room', code: 'XL7', phase: 'lobby', host: myName, round: 0, rounds: v.rounds,
          players: playersFrom(v) });
      }
      prev = { phase: 'idle', round: 0, drawer: 0, revealed: 0, chat: chatLen, scores: scoresKey, guessed: 0 };
      return msgs;
    }

    var newRound = force || v.phase !== prev.phase || v.round !== prev.round || v.drawer !== prev.drawer;

    if (newRound) {
      msgs.push({ type: 'dg:room', code: 'XL7', phase: v.phase, host: myName, round: v.round, rounds: v.rounds,
        players: playersFrom(v) });
      if (v.phase === 'choose' || v.phase === 'draw') {
        msgs.push({ type: 'dg:start' });
        if (v.phase === 'draw') msgs.push({ type: 'dg:board', ops: v.ops || [] });
        msgs.push({ type: 'dg:turn', phase: v.phase, round: v.round, rounds: v.rounds, drawer: drawerName,
          category: v.cat || '', mask: v.mask || '', left: v.left || 0, duration: v.duration || 60000 });
        if (v.phase === 'choose' && v.drawer === mySeat) {
          msgs.push({ type: 'dg:choose', words: v.choices || [], left: v.left || 0, round: v.round, rounds: v.rounds });
        }
        if (v.phase === 'draw' && v.drawer === mySeat) {
          msgs.push({ type: 'dg:word', word: v.word || '', category: v.cat || '' });
        }
      } else if (v.phase === 'reveal') {
        var last = (v.history || [])[(v.history || []).length - 1] || {};
        msgs.push({ type: 'dg:roundend', word: last.word || v.word || '', why: last.why === 'all' ? 'all' : 'time',
          scores: playersFrom(v).map(function (p) { return { username: p.username, score: p.score }; }), gains: [] });
      } else if (v.phase === 'over') {
        msgs.push({ type: 'dg:over', scores: playersFrom(v).map(function (p) { return { username: p.username, score: p.score }; }),
          rounds: v.rounds, history: mapHistory(v.history) });
      }
    } else {
      if (v.phase === 'draw') {
        msgs.push({ type: 'dg:tick', left: v.left || 0 });
        if (revealed > prev.revealed) msgs.push({ type: 'dg:hint', mask: v.mask || '' });
      }
      if (chatLen > prev.chat) {
        (v.chat || []).slice(prev.chat).forEach(function (line) {
          var nm = nameOf(line.seat);
          if (line.ok) msgs.push({ type: 'dg:correct', username: nm, points: line.points || 0,
            scores: playersFrom(v).map(function (p) { return { username: p.username, score: p.score }; }) });
          else msgs.push({ type: 'dg:chat', username: nm, text: line.text });
        });
      }
      if (scoresKey !== prev.scores) {
        msgs.push({ type: 'dg:room', code: 'XL7', phase: v.phase, host: myName, round: v.round, rounds: v.rounds,
          players: playersFrom(v) });
      }
    }

    prev = { phase: v.phase, round: v.round, drawer: v.drawer || 0, revealed: revealed,
             chat: chatLen, scores: scoresKey, guessed: guessed };
    return msgs;
  }

  function poll(force) {
    if (!NET.open || NET.busy) { window.XL7_DG_LAST = 'skip open=' + NET.open + ' busy=' + NET.busy; return; }
    NET.busy = true;
    rpc('dg2_tick').then(function () {
      return rpc('dg2_view');
    }).then(function (v) {
      NET.busy = false;
      if (!v || !v.ok) { window.XL7_DG_LAST = 'view bad ' + JSON.stringify(v && v.error); return; }
      var list = view2msgs(v, !!force);
      window.XL7_DG_LAST = 'phase=' + v.phase + ' msgs=' + list.length;
      for (var i = 0; i < list.length; i++) {
        try { route(list[i]); } catch (e) { (window.XL7_DG_ERRS = window.XL7_DG_ERRS || []).push(list[i].type + ': ' + String(e && e.message || e)); }
      }
      NET.phase = v.phase;
    }).catch(function (e) { NET.busy = false; window.XL7_DG_LAST = 'err ' + String(e && e.message || e); });
  }

  function open() {
    if (NET.open) return Promise.resolve(true);
    NET.me = me().name;
    return new Promise(function (resolve) {
      channel = client().channel('xl7-draw', { config: { broadcast: { self: false } } });
      channel.on('broadcast', { event: 'dg' }, function (p) {
        if (p && p.payload) route(p.payload);
      }).subscribe(function (st) {
        if (st === 'SUBSCRIBED') {
          NET.open = true;
          if (!timer) timer = setInterval(function () { poll(false); }, 550);
          poll(true);
          resolve(true);
        }
      });
      setTimeout(function () { if (!NET.open) { NET.open = true; poll(true); resolve(true); } }, 2500);
    });
  }

  function close() {
    NET.open = false;
    if (timer) { clearInterval(timer); timer = null; }
    try { if (channel) client().removeChannel(channel); } catch (e) {}
    channel = null;
  }

  function errText(code) {
    const t = T();
    const map = {
      no_room: t.noRoom, full: t.roomFull, busy: t.netErr, not_host: t.hostOnly,
      need_players: t.needPlayers, already_started: t.alreadyStarted, not_drawer: t.notDrawer,
      bad_word: t.badWord, not_now: t.notNow, already_right: t.alreadyRight, drawer_cannot_guess: t.drawerCantGuess,
      rate_limited: t.slowDown, no_word: t.noWord,
    };
    return map[code] || t.netErr;
  }

  function updateScores(list) {
    if (!Array.isArray(list)) return;
    const S = C().S;
    for (const row of list) {
      const p = S.players.find(x => x.username === row.username);
      if (p) p.score = row.score;
      S.scores[row.username] = row.score;
    }
    C().renderPlayers();
  }

  function renderLobby() {
    const S = C().S, ui = C().ui(), t = T();
    if (ui.code) ui.code.textContent = S.code || '';
    if (ui.lobbyList) {
      ui.lobbyList.replaceChildren(...(S.players || []).map(p => C().h('div', { class: 'dg-lobby-row' }, [
        C().h('span', { class: 'dg-av', style: 'background:' + C().avatarFor(p.name || p.username), text: String(p.name || p.username).slice(0, 1) }),
        C().h('span', { text: (p.name || p.username) + (p.mine ? ' (' + t.you + ')' : '') }),
        C().h('span', {
          class: 'dg-tag' + (p.username === S.host ? ' host' : p.ready ? '' : ' wait'),
          text: p.username === S.host ? t.host : (p.ready ? t.ready : t.notReady),
        }),
      ])));
    }
    const mine = (S.players || []).find(p => p.mine);
    const isHost = S.host === NET.me;
    if (ui.ready) ui.ready.textContent = mine && mine.ready ? t.notReady : t.ready;
    if (ui.start) {
      ui.start.classList.toggle('hidden', !isHost);
      ui.start.disabled = (S.players || []).length < 2;
    }
    if (ui.lobbyNote) ui.lobbyNote.textContent = isHost ? (S.players.length < 2 ? t.needPlayers : '') : t.waitingStart;
  }

  function showResults(list, rounds, history) {
    const C0 = C(), ui = C0.ui(), t = T(), S = C0.S;
    S.phase = 'over';
    C0.setPhase('over');
    C0.veil(null);
    if (ui.resRows) {
      ui.resRows.replaceChildren(...(list || []).map((r, i) => C0.h('div', { class: 'dg-result-row' + (r.username === NET.me && i === 0 ? ' win' : '') }, [
        C0.h('span', { class: 'dg-place', text: String(i + 1) }),
        C0.h('span', { text: (r.name || r.username) + (r.username === NET.me ? ' (' + t.you + ')' : '') }),
        C0.h('span', { class: 'dg-pts', text: String(r.score) }),
      ])));
    }
    // مين رسم إيه ومين عرفها، جولة جولة
    if (ui.resRows && Array.isArray(history) && history.length) {
      const box = C0.h('div', { class: 'dg-hist' }, [C0.h('h4', { text: t.history })]);
      for (const h of history) {
        box.appendChild(C0.h('div', { class: 'dg-hrow' }, [
          C0.h('span', { text: String(h.round) }),
          C0.h('b', { text: h.word || '' }),
          C0.h('i', { text: t.drewIt + ': ' + (h.drawerName || h.drawer || '') }),
          C0.h('i', { text: t.knewIt + ': ' + ((h.guessers || []).map(g => g.name || g.username).join('، ') || t.nobody) }),
        ]));
      }
      ui.resRows.appendChild(box);
    }
    const first = (list || [])[0];
    if (ui.resTitle) ui.resTitle.textContent = first && first.username === NET.me ? t.won : t.results;
    if (ui.again) ui.again.classList.toggle('hidden', S.host !== NET.me);
    if (ui.resNote) ui.resNote.textContent = rounds ? (t.round + ' ' + rounds + ' ' + t.of + ' ' + rounds) : '';
  }

  function route(m) {
    const C0 = C(), S = C0.S, ui = C0.ui(), t = T();
    switch (m.type) {
      case 'hello':
        if (m.me && m.me.username) NET.me = m.me.username;
        return;
      case 'dg:room': {
        S.mode = 'online';   // من هنا الرسم بيروح على السوكيت بدل الكانفس المحلي
        NET.code = m.code || ''; NET.phase = m.phase || 'lobby'; NET.host = m.host || '';
        S.code = m.code || ''; S.host = m.host || ''; S.round = m.round || 0; S.rounds = m.rounds || 0;
        S.players = (m.players || []).map(p => ({
          username: p.username, name: p.name, score: p.score, ready: !!p.ready,
          connected: !!p.connected, drawer: !!p.drawer, mine: p.username === NET.me,
        }));
        S.scores = {};
        for (const p of S.players) S.scores[p.username] = p.score;
        C0.renderPlayers();
        renderLobby();
        C0.renderRound();
        if (m.phase === 'lobby') { S.isDrawer = false; S.mask = ''; if (ui.mask) ui.mask.textContent = ''; C0.setPhase('lobby'); C0.veil(null); }
        return;
      }
      case 'dg:info':
        if (m.code) {
          S.mode = 'online';
          if (ui.netNote) ui.netNote.textContent = t.waiting;
          S.code = m.code;
          C0.setPhase('lobby');
          renderLobby();
        }
        if (m.joined) C0.chatLine(m.joined + ' ' + t.players);
        if (m.left) C0.chatLine(m.left + ' — ' + t.leave);
        return;
      case 'dg:start':
        S.word = ''; S.mask = '';
        C0.strokes().length = 0;
        if (ui.chat) ui.chat.replaceChildren();
        if (ui.mask) ui.mask.textContent = '';
        C0.redraw();
        return;
      case 'dg:turn': {
        S.phase = m.phase; S.round = m.round; S.rounds = m.rounds; S.drawer = m.drawer || '';
        S.category = m.category || ''; S.duration = m.duration || 60000; S.mask = m.mask || '';
        S.isDrawer = m.drawer === NET.me;
        S.deadline = Date.now() + (m.left || 0);
        C0.renderRound(); C0.renderPlayers();
        if (ui.cat) ui.cat.textContent = S.category;
        if (ui.mask) ui.mask.textContent = S.isDrawer ? (S.word || '') : S.mask;
        if (m.phase === 'choose') {
          C0.setPhase('choose');
          if (!S.isDrawer) C0.veil(t.chooser, t.round + ' ' + m.round + ' ' + t.of + ' ' + m.rounds);
        } else if (m.phase === 'draw') {
          C0.setPhase('draw');
          C0.veil(null);
          C0.setTimer(m.left || 0, true);
          if (!S.isDrawer) C0.chatLine(t.guessNow);
        }
        return;
      }
      case 'dg:choose': {
        S.isDrawer = true;
        S.deadline = Date.now() + (m.left || 0);
        C0.setPhase('choose');
        C0.setTimer(m.left || 0, true);
        C0.veil(null);
        if (ui.words) {
          ui.words.replaceChildren(...(m.words || []).map(w => {
            const b = C0.h('button', { type: 'button', text: w });
            b.onclick = () => { send({ type: 'dg:pick', word: w }); C0.setPhase('draw'); };
            return b;
          }));
        }
        const sub = ui.overlay && ui.overlay.querySelector('#dgChooseSub');
        if (sub) sub.textContent = t.round + ' ' + m.round + ' ' + t.of + ' ' + m.rounds;
        return;
      }
      case 'dg:word':
        S.word = m.word || '';
        S.category = m.category || S.category;
        if (ui.mask) ui.mask.textContent = S.word;
        if (ui.cat) ui.cat.textContent = S.category;
        C0.setPhase('draw');
        C0.veil(null);
        return;
      case 'dg:board':
        C0.setStrokes((m.ops || m.strokes || []).map(op => (op.t === 'f'
          ? { id: op.id, t: 'f', x: op.x, y: op.y, c: op.c }
          : { id: op.id, t: 's', w: op.w, c: op.c, e: op.e ? 1 : 0, pts: (op.pts || []).slice() })));
        C0.redraw();
        return;
      case 'dg:stroke': {
        // الزيادة بترسم على البافر جزءها الجديد بس: مفيش مسح وإعادة رسم للشاشة كلها
        const list = C0.strokes();
        if (m.k === 'new') {
          const op = { id: m.id, t: 's', w: m.w, c: m.c, e: m.e ? 1 : 0, pts: (m.pts || []).slice() };
          list.push(op);
          C0.appendStroke(op, 0);
        } else {
          const s = list.find(x => x.id === m.id);
          if (s && Array.isArray(m.pts) && m.pts.length) {
            const from = s.pts.length;
            for (const p of m.pts) s.pts.push(p);
            C0.appendStroke(s, from);
          }
        }
        return;
      }
      case 'dg:fill': {
        C0.strokes().push({ id: m.id, t: 'f', x: m.x, y: m.y, c: m.c });
        C0.redraw();
        return;
      }
      case 'dg:undo': {
        const list = C0.strokes();
        const i = list.findIndex(x => x.id === m.id);
        if (i >= 0) C0.redoOps().push(list.splice(i, 1)[0]);
        C0.redraw();
        return;
      }
      case 'dg:redo': {
        if (m.op) C0.strokes().push(m.op.t === 'f'
          ? { id: m.op.id, t: 'f', x: m.op.x, y: m.op.y, c: m.op.c }
          : { id: m.op.id, t: 's', w: m.op.w, c: m.op.c, e: m.op.e ? 1 : 0, pts: (m.op.pts || []).slice() });
        C0.redraw();
        return;
      }
      case 'dg:clear':
        C0.setStrokes([]);
        C0.redoOps().length = 0;
        C0.redraw();
        return;
      case 'dg:hint':
        S.mask = m.mask || S.mask;
        if (!S.isDrawer && ui.mask) ui.mask.textContent = S.mask;
        C0.chatLine(t.hint + ': ' + S.mask);
        return;
      case 'dg:tick':
        if (m.left != null) { S.deadline = Date.now() + m.left; C0.setTimer(m.left, true); }
        return;
      case 'dg:correct':
        C0.chatSay(m.username, t.guessed + ' +' + m.points, 'ok');
        updateScores(m.scores);
        if (m.username === NET.me) Snd().correct();
        return;
      case 'dg:close':
        C0.chatLine((m.level >= 3 ? t.closeHot : t.close) + ' — ' + t.tryAgain, 'near');
        Snd().close();
        return;
      case 'dg:chat':
        C0.chatSay(m.username, m.text);
        if (m.username === NET.me) Snd().wrong();
        return;
      case 'dg:roundend': {
        S.phase = 'reveal';
        S.deadline = Date.now() + 6000;
        C0.setPhase('reveal');
        C0.setTimer(6000, true);
        const why = m.why === 'all' ? t.allGuessed : m.why === 'drawer_left' ? t.drawerLeft : t.timeUp;
        C0.veil(t.wordWas + ': ' + m.word, why);
        for (const g of (m.gains || [])) if (g.points) C0.chatLine(g.username + ' +' + g.points + ' ' + t.points);
        updateScores(m.scores);
        return;
      }
      case 'dg:over':
        showResults(m.scores, m.rounds, m.history);
        Snd().end();
        return;
      case 'dg:err': {
        if (m.code === 'no_word') { C0.chatLine(t.noWord, 'sys'); return; }
        const text = errText(m.code);
        if (ui.netNote && S.phase === 'menu') ui.netNote.textContent = text;
        else C0.chatLine(text, 'sys');
        if (m.code === 'no_room' || m.code === 'full') { NET.code = ''; C0.setPhase('menu'); }
        return;
      }
      default:
        return;
    }
  }

  window.WaslaDgNet = {
    open: open, send: send, close: close,
    state: function () { return { open: NET.open, me: NET.me, code: NET.code, host: NET.host, phase: NET.phase }; },
    poll: poll
  };
})();
