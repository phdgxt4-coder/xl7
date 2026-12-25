/* Xl7 — ارسم وخمّن، وضع الفردي الحقيقي.
   البوت هو اللي بيرسم: كل كلمة عندها خطوط مرسومة بإيد، بتظهر على الكانفس بالتدريج
   بنفس أدوات اللوحة، واللاعب بيخمّن في نفس الشات، والتايمر والنقط والكشف والنتايج
   زي وضع الاتنين بالظبط. مفيش أي كتابة على السيرفر: كل حاجة جوه الفريم. */
(function () {
  'use strict';

  var core = function () { return window.WaslaDrawCore; };
  var timers = [];
  var playing = false;
  var tick = 0;
  var hintAt = 0;

  /* ---------- مكتبة الرسومات: إحداثيات 0..1 على كانفس 720 ---------- */
  function line(x1, y1, x2, y2, w, c) { return { t: 's', w: w || 6, c: c || '#2b2b2b', e: false, pts: [[x1, y1], [x2, y2]] }; }
  function poly(pts, w, c) { return { t: 's', w: w || 6, c: c || '#2b2b2b', e: false, pts: pts }; }
  function circle(cx, cy, r, w, c, steps) {
    var pts = [], n = steps || 44, i;
    for (i = 0; i <= n; i++) {
      var a = (i / n) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return { t: 's', w: w || 6, c: c || '#2b2b2b', e: false, pts: pts };
  }

  var SKETCH = {
    'بيت': { cat: 'حاجات', strokes: function () {
      return [
        poly([[0.25, 0.78], [0.25, 0.42], [0.50, 0.22], [0.75, 0.42], [0.75, 0.78], [0.25, 0.78]]),
        poly([[0.42, 0.78], [0.42, 0.58], [0.58, 0.58], [0.58, 0.78]]),
        poly([[0.33, 0.40], [0.33, 0.34], [0.40, 0.34], [0.40, 0.40], [0.33, 0.40]])
      ];
    } },
    'شمس': { cat: 'طبيعة', strokes: function () {
      var s = [circle(0.5, 0.5, 0.16)];
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2;
        s.push(line(0.5 + Math.cos(a) * 0.24, 0.5 + Math.sin(a) * 0.24, 0.5 + Math.cos(a) * 0.34, 0.5 + Math.sin(a) * 0.34));
      }
      return s;
    } },
    'قمر': { cat: 'طبيعة', strokes: function () {
      return [
        poly([[0.58, 0.22], [0.42, 0.34], [0.38, 0.50], [0.44, 0.66], [0.58, 0.78]]),
        poly([[0.58, 0.22], [0.50, 0.36], [0.48, 0.50], [0.52, 0.64], [0.58, 0.78]])
      ];
    } },
    'شجرة': { cat: 'طبيعة', strokes: function () {
      return [
        line(0.5, 0.82, 0.5, 0.52),
        poly([[0.50, 0.52], [0.36, 0.40], [0.44, 0.36]]),
        poly([[0.50, 0.52], [0.64, 0.40], [0.56, 0.36]]),
        circle(0.50, 0.32, 0.16),
        line(0.42, 0.84, 0.58, 0.84)
      ];
    } },
    'سمكة': { cat: 'طبيعة', strokes: function () {
      return [
        poly([[0.22, 0.50], [0.40, 0.34], [0.62, 0.36], [0.74, 0.50], [0.62, 0.64], [0.40, 0.66], [0.22, 0.50]]),
        poly([[0.74, 0.50], [0.86, 0.38], [0.86, 0.62], [0.74, 0.50]]),
        circle(0.34, 0.46, 0.025, 4, '#2b2b2b', 16)
      ];
    } },
    'قلم': { cat: 'حاجات', strokes: function () {
      return [
        poly([[0.30, 0.74], [0.34, 0.60], [0.66, 0.24], [0.74, 0.32], [0.42, 0.68], [0.30, 0.74]]),
        line(0.34, 0.60, 0.42, 0.68),
        line(0.66, 0.24, 0.74, 0.32)
      ];
    } },
    'كوب': { cat: 'أكل وشرب', strokes: function () {
      return [
        poly([[0.34, 0.30], [0.66, 0.30], [0.62, 0.74], [0.38, 0.74], [0.34, 0.30]]),
        poly([[0.66, 0.38], [0.76, 0.44], [0.74, 0.56], [0.63, 0.60]]),
        line(0.36, 0.42, 0.64, 0.42)
      ];
    } },
    'ساعة': { cat: 'حاجات', strokes: function () {
      return [
        circle(0.5, 0.54, 0.20),
        line(0.5, 0.54, 0.5, 0.40),
        line(0.5, 0.54, 0.60, 0.58),
        line(0.44, 0.30, 0.56, 0.30),
        line(0.44, 0.78, 0.56, 0.78)
      ];
    } },
    'مفتاح': { cat: 'حاجات', strokes: function () {
      return [
        circle(0.34, 0.40, 0.10),
        line(0.41, 0.47, 0.68, 0.74),
        line(0.62, 0.68, 0.68, 0.62),
        line(0.68, 0.74, 0.74, 0.68)
      ];
    } },
    'مركب': { cat: 'حاجات', strokes: function () {
      return [
        poly([[0.18, 0.62], [0.82, 0.62], [0.70, 0.76], [0.30, 0.76], [0.18, 0.62]]),
        line(0.50, 0.62, 0.50, 0.22),
        poly([[0.52, 0.26], [0.72, 0.52], [0.52, 0.52], [0.52, 0.26]]),
        poly([[0.48, 0.30], [0.30, 0.52], [0.48, 0.52], [0.48, 0.30]])
      ];
    } },
    'تفاحة': { cat: 'أكل وشرب', strokes: function () {
      return [
        poly([[0.50, 0.34], [0.36, 0.36], [0.30, 0.50], [0.34, 0.68], [0.46, 0.78], [0.54, 0.78], [0.66, 0.68], [0.70, 0.50], [0.64, 0.36], [0.50, 0.34]]),
        line(0.50, 0.34, 0.52, 0.22),
        poly([[0.52, 0.26], [0.60, 0.20], [0.64, 0.24], [0.56, 0.30]])
      ];
    } },
    'وردة': { cat: 'طبيعة', strokes: function () {
      return [
        circle(0.50, 0.34, 0.09),
        poly([[0.50, 0.34], [0.58, 0.26], [0.58, 0.40], [0.50, 0.34]]),
        line(0.50, 0.43, 0.50, 0.78),
        poly([[0.50, 0.58], [0.38, 0.50], [0.34, 0.58], [0.46, 0.64]]),
        poly([[0.50, 0.66], [0.62, 0.60], [0.66, 0.68], [0.54, 0.72]])
      ];
    } }
  };

  var WORDS = Object.keys(SKETCH);

  function norm(s) {
    return String(s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
  }

  function maskOf(word, shown) {
    var out = [];
    for (var i = 0; i < word.length; i++) {
      if (word[i] === ' ') { out.push(' '); continue; }
      out.push(shown.indexOf(i) >= 0 ? word[i] : '_');
    }
    return out.join(' ');
  }

  function clearTimers() {
    timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    timers = [];
  }
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }

  function setMask(word, shown) {
    var c = core(); if (!c) return;
    var u = c.ui();
    if (u && u.mask) u.mask.textContent = maskOf(word, shown);
    if (u && u.cat) u.cat.textContent = SKETCH[word].cat;
    var S = c.S;
    S.mask = maskOf(word, shown);
    S.category = SKETCH[word].cat;
  }

  /* الراسم بينعّم الخطوط: نغذّيه نقاط كثيرة على كل ضلع عشان الشكل يفضل حاد */
  function densify(pts) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var len = Math.sqrt(dx * dx + dy * dy);
      var n = Math.max(1, Math.round(len / 0.012));
      for (var k = 0; k < n; k++) out.push([a[0] + dx * (k / n), a[1] + dy * (k / n)]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function drawStroke(op, done) {
    var c = core(); if (!c) return done && done();
    var S = c.S;
    if (!S || S.phase !== 'draw') return done && done();
    /* نرسم الخط نفسه بالتدريج على نفس البافر */
    var strokes = c.strokes().slice();
    var cur = { t: 's', w: op.w, c: op.c, e: false, pts: [] };
    strokes.push(cur);
    c.setStrokes(strokes);
    var pts = densify(op.pts);
    var i = 0;
    var per = Math.max(4, Math.round(1100 / Math.max(8, pts.length)));
    var id = setInterval(function () {
      if (core().S.phase !== 'draw') { clearInterval(id); return; }
      cur.pts.push(pts[i]);
      i++;
      /* redraw كامل بعد كل نقطة: الخطوط بتيجي من بره حلقة الرسم العادية */
      if (c.redraw) c.redraw(); else c.kick();
      if (i >= pts.length) {
        clearInterval(id);
        if (done) done();
      }
    }, per);
    timers.push(id);
  }

  function playSketch(word) {
    var strokes = SKETCH[word].strokes();
    var i = 0;
    /* إيقاع إيد بني آدم: أول خطوتين بسرعة في أول ٥ ثواني، بعدها وقفات متغيرة */
    function next() {
      var c = core();
      if (!c || c.S.phase !== 'draw') return;
      if (i >= strokes.length) return;
      var op = strokes[i++];
      drawStroke(op, function () {
        var gap = i <= 2 ? 900 + Math.random() * 900 : 1400 + Math.random() * 2200;
        later(next, gap);
      });
    }
    later(next, 700);
  }

  function startRound() {
    var c = core(); if (!c) return;
    var S = c.S;
    S.round = (S.round || 0) + 1;
    if (S.round > S.rounds) return finish();
    var word = WORDS[(S.round - 1) % WORDS.length];
    S.word = word;
    S.isDrawer = false;
    S.drawer = 'البوت';
    S.deadline = Date.now() + (S.duration || 60000);
    hintAt = 0;
    c.setStrokes([]);
    c.setPhase('draw');
    c.setTimer(S.deadline - Date.now(), true);
    c.renderRound();
    setMask(word, []);
    c.chatLine('البوت بيرسم… خمّن في الشات', 'sys');
    playSketch(word);
    watch();
  }

  function watch() {
    var c = core(); if (!c) return;
    var id = setInterval(function () {
      var S = c.S;
      if (!playing || S.phase !== 'draw') { clearInterval(id); return; }
      var left = S.deadline - Date.now();
      c.setTimer(left, true);
      if (left <= 0) { clearInterval(id); reveal(false); }
    }, 250);
    timers.push(id);
  }

  function reveal(won) {
    var c = core(); if (!c) return;
    var S = c.S;
    if (S.phase !== 'draw') return;
    var word = S.word;
    setMask(word, word.split('').map(function (_, i) { return i; }));
    c.setPhase('over');
    c.chatLine(won ? 'صح! الكلمة: ' + word : 'الوقت خلص، الكلمة كانت: ' + word, won ? 'ok' : 'sys');
    var rows = c.ui() && c.ui().resRows;
    if (rows) {
      rows.replaceChildren();
      var row = document.createElement('div');
      row.className = 'dg-result-row win';
      row.innerHTML = '<span class="dg-place">1</span><span>أنت</span><span class="dg-pts">' + ((S.scores['أنت'] || 0)) + ' نقطة</span>';
      rows.appendChild(row);
      var row2 = document.createElement('div');
      row2.className = 'dg-result-row';
      row2.innerHTML = '<span class="dg-place">2</span><span>البوت</span><span class="dg-pts">' + ((S.scores['البوت'] || 0)) + ' نقطة</span>';
      rows.appendChild(row2);
    }
    var title = c.ui() && c.ui().resTitle;
    if (title) title.textContent = 'جولة ' + S.round + ' من ' + S.rounds;
    later(function () { if (S.round < S.rounds) startRound(); else finish(); }, 2200);
  }

  function finish() {
    var c = core(); if (!c) return;
    var S = c.S;
    playing = false;
    S.phase = 'over';
    c.setPhase('over');
    c.showModal('result');
    var title = c.ui() && c.ui().resTitle;
    if (title) title.textContent = 'خلصت الجولات';
  }

  function guess(text) {
    var c = core(); if (!c || !playing) return false;
    var S = c.S;
    if (S.phase !== 'draw') return false;
    var w = S.word;
    if (!w) return false;
    var said = norm(text);
    var target = norm(w);
    if (!said) return true;
    c.chatSay('أنت', text, '');
    if (said === target) {
      var left = Math.max(0, S.deadline - Date.now());
      var pts = 6 + Math.round(left / 10000);
      S.scores['أنت'] = (S.scores['أنت'] || 0) + pts;
      if (S.players && S.players[0]) S.players[0].score = S.scores['أنت'];
      if (S.players && S.players[1]) S.players[1].score = S.scores['البوت'] || 0;
      c.renderPlayers();
      reveal(true);
      return true;
    }
    /* تلميح: بعد أول تخمين غلط نكشف حرف، وبعد التالت نكشف حرفين */
    var wrong = (S.wrongs = (S.wrongs || 0) + 1);
    if (wrong === 1) { hintAt = 1; setMask(w, [0]); c.chatLine('تلميح: أول حرف ظهر', 'sys'); }
    else if (wrong === 3) { hintAt = 2; setMask(w, [0, 1]); c.chatLine('تلميح: حرفين ظهروا', 'sys'); }
    else c.chatLine('مش هي… جرّب تاني', 'sys');
    return true;
  }

  var lastStart = 0;

  function start(level) {
    var c = core(); if (!c) return;
    var S = c.S;
    /* ممكن يتنادى من زرار اللعبة ومن الزرار بتاعنا: مرة واحدة بس */
    if (Date.now() - lastStart < 900) return;
    /* جولة شغالة بالفعل؟ ما نبدأش واحدة تانية */
    if (playing && S.phase === 'draw' && S.round > 0) return;
    lastStart = Date.now();
    playing = true;
    clearTimers();
    /* الفردي مالوش علاقة بالشبكة: نقفل غرفة اللعب عشان ما تسحبش الجولة */
    try { if (window.WaslaDgNet && window.WaslaDgNet.close) window.WaslaDgNet.close(); } catch (e) {}
    S.mode = 'solo';
    S.level = level || 'normal';
    S.round = 0;
    S.rounds = 4;
    S.duration = 60000;
    S.scores = { 'أنت': 0, 'البوت': 0 };
    S.wrongs = 0;
    S.players = [{ username: 'me', name: 'أنت', score: 0 }, { username: 'bot', name: 'البوت', score: 0 }];
    c.renderPlayers();
    startRound();
  }

  function stop() {
    playing = false;
    clearTimers();
  }


  /* نربط الزرار بنفسنا كمان، عشان وضع الفردي ما يعتمدش على ترتيب تحميل الملفات */
  (function bind() {
    var tries = 0;
    var id = setInterval(function () {
      tries++;
      var b = document.getElementById('dgSolo');
      if (b && !b.__xl7SoloBound) {
        b.__xl7SoloBound = true;
        b.addEventListener('click', function () { start((core() && core().S.level) || 'normal'); });
        clearInterval(id);
      }
      if (tries > 40) clearInterval(id);
    }, 250);
  })();

  window.WaslaDgSolo = { start: start, guess: guess, expire: function () { reveal(false); }, stop: stop, state: function () { var c = core(); return c ? { round: c.S.round, phase: c.S.phase, word: c.S.word, scores: c.S.scores } : null; } };
})();
