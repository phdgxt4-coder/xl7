/* Xl7 — messenger layer: reply, edit, delete, reactions, pin, star, copy,
   forward, search, ticks, unread divider, jump-to-latest, voice notes, stickers. */
(function () {
  'use strict';

  var M = {};
  var S = null;               // app state (set in init)
  var replyTo = null;         // message being replied to
  var editing = null;         // message being edited
  var reads = {};             // seat -> last_read_at
  var atBottom = true;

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
  function app() { return window.XL7App || {}; }
  function toast(t) { if (app().toast) app().toast(t); }

  /* ---------------- init ---------------- */
  M.init = function (state) {
    S = state;
    wireMenu();
    wireComposerModes();
    wireJump();
    wireSearch();
    wireVoice();
    var gb = $('btn-gallery');
    if (gb) gb.addEventListener('click', M.openGallery);
    var gc = $('gallery-close');
    if (gc) gc.addEventListener('click', function () { $('gallery-sheet').classList.add('hidden'); });
    loadReads();
    watchReads();
    watchScroll();
  };

  /* ---------------- reads / ticks ---------------- */
  async function loadReads() {
    var r = await S.sb.from('read_state').select('*');
    if (!r.error && r.data) r.data.forEach(function (x) { reads[x.seat] = x.last_read_at; });
  }
  function watchReads() {
    S.sb.channel('xl7-reads')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'read_state' }, function (p) {
        var row = p.new || {};
        if (!row.seat) return;
        reads[row.seat] = row.last_read_at;
        document.querySelectorAll('.row.mine').forEach(function (rowEl) {
          var m = findMsg(rowEl.dataset.id);
          if (m) paintTicks(rowEl, m);
        });
      })
      .subscribe();
  }
  var lastMark = 0;
  function markRead() {
    var now = Date.now();
    if (now - lastMark < 2500) return;
    lastMark = now;
    S.sb.rpc('mark_read').then(function (r) {
      if (!r.error && r.data && r.data.at) reads[S.seat] = r.data.at;
    });
  }
  function otherSeat() {
    var n = S.members.filter(function (m) { return m.seat !== S.seat; })[0];
    return n ? n.seat : (S.seat === 1 ? 2 : 1);
  }
  function paintTicks(rowEl, m) {
    var t = rowEl.querySelector('.ticks');
    if (!t) return;
    var seen = reads[otherSeat()];
    var read = seen && new Date(seen) >= new Date(m.created_at);
    t.innerHTML = read ? tickSvg(2) : tickSvg(1);
    t.classList.toggle('seen', !!read);
    t.setAttribute('aria-label', read ? 'اتقرأت' : 'وصلت');
  }
  function tickSvg(n) {
    var one = '<svg viewBox="0 0 16 12" width="15" height="11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 6.6l3 3L11 3"/></svg>';
    var two = '<svg viewBox="0 0 22 12" width="20" height="11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 6.6l3 3L10 3"/><path d="M8 9.6L14.6 3"/></svg>';
    return n >= 2 ? two : one;
  }

  /* ---------------- decorate a rendered message ---------------- */
  function findMsg(id) {
    var c = window.XL7 && window.XL7.msgCache ? window.XL7.msgCache : [];
    for (var i = 0; i < c.length; i++) if (c[i].id === id) return c[i];
    return null;
  }

  M.decorate = function (row, bubble, m) {
    row.dataset.id = m.id;
    if (!S) return row;
    if (m.kind === 'sticker') row.classList.add('sticker-row');
    if (m.deleted_all) {
      bubble.classList.add('is-deleted');
      bubble.innerHTML = '<span class="deleted-note">اتمسحت الرسالة</span>';
    } else {
      if (m.reply_to) {
        var q = findMsg(m.reply_to);
        var qb = el('button', 'quote');
        qb.type = 'button';
        var qname = q ? (q.seat === S.seat ? 'انت' : (q.author_name || 'الطرف التاني')) : 'رسالة';
        var qtext = q ? (q.deleted_all ? 'رسالة متمسوحة' : (q.body || (q.kind === 'image' ? 'صورة' : q.kind === 'video' ? 'فيديو' : q.kind === 'voice' ? 'رسالة صوتية' : q.kind === 'sticker' ? 'ستيكر' : 'ملف'))) : '…';
        qb.innerHTML = '<b>' + esc(qname) + '</b><span>' + esc(String(qtext).slice(0, 90)) + '</span>';
        if (q) qb.addEventListener('click', function () { jumpTo(m.reply_to); });
        bubble.insertBefore(qb, bubble.firstChild);
      }
      if (m.forwarded_from) bubble.insertBefore(el('span', 'fwd-tag', 'محوّلة'), bubble.firstChild);
      if (m.kind === 'sticker') {
        var svg = stickerNode(m.body);
        if (svg) {
          var sw = el('div', 'sticker-wrap');
          sw.appendChild(svg);
          bubble.insertBefore(sw, bubble.firstChild);
        }
      }
    }
    // reactions
    var rs = m.reactions || {};
    var keys = Object.keys(rs);
    var bar = row.querySelector('.reacts');
    if (!bar) { bar = el('div', 'reacts'); row.appendChild(bar); }
    bar.innerHTML = '';
    if (keys.length) {
      var seenBy = {};
      keys.forEach(function (k) { seenBy[rs[k]] = (seenBy[rs[k]] || []).concat([Number(k)]); });
      Object.keys(seenBy).forEach(function (emo) {
        var p = el('button', 'react-pill' + (seenBy[emo].indexOf(S.seat) >= 0 ? ' mine' : ''));
        p.type = 'button';
        p.innerHTML = '<span>' + emo + '</span><b>' + seenBy[emo].length + '</b>';
        p.addEventListener('click', function () { act(m.id, 'react', emo); });
        bar.appendChild(p);
      });
    }
    // ticks + edited + star
    var meta = bubble.querySelector('.meta');
    if (meta) {
      if (m.edited_at && !m.deleted_all) meta.insertAdjacentHTML('afterbegin', '<span class="edited">اتعدلت</span>');
      if (m.seat === S.seat) {
        var t = el('span', 'ticks');
        meta.appendChild(t);
        paintTicks(row, m);
      }
    }
    if (m.starred_by && m.starred_by.indexOf(S.seat) >= 0) row.classList.add('starred');
    if (m.pinned_at) row.classList.add('pinned-msg');
    // long press / right click
    var open = function (e) {
      if (e && e.type === 'contextmenu') e.preventDefault();
      openMenu(m, row);
    };
    var timer = null;
    bubble.addEventListener('touchstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('a,button,video,audio,input,textarea')) return;
      timer = setTimeout(function () { open(e); }, 420);
    }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) {
      bubble.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true });
    });
    bubble.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      open(e);
    });
    return row;
  };

  /* ---------------- actions ---------------- */
  async function act(id, action, value) {
    var r = await S.sb.rpc('msg_action', { p_id: id, p_action: action, p_value: value == null ? null : String(value) });
    if (r.error) { toast('مش قادر أعدّل الرسالة'); return null; }
    if (r.data && r.data.ok === false) { toast(msgFor(r.data.error)); return null; }
    return r.data;
  }
  function msgFor(e) {
    return ({
      not_yours: 'الرسالة دي مش بتاعتك',
      empty: 'مفيش نص',
      deleted: 'الرسالة متمسوحة',
      rate_limited: 'محاولات كتير، استنى شوية'
    })[e] || 'حصلت مشكلة';
  }
  M.act = act;

  /* ---------------- context menu ---------------- */
  var menuEl = null, menuMsg = null;
  function wireMenu() {
    document.addEventListener('click', function (e) {
      if (menuEl && !menuEl.contains(e.target)) closeMenu();
    }, true);
  }
  function closeMenu() {
    if (menuEl) { menuEl.remove(); menuEl = null; }
  }
  function openMenu(m, row) {
    closeMenu();
    menuMsg = m;
    var mine = m.seat === S.seat;
    var items = [];
    items.push({ k: 'reply', t: 'رد', i: '↩' });
    items.push({ k: 'react', t: 'تفاعل', i: '☺' });
    if (!m.deleted_all && m.body) items.push({ k: 'copy', t: 'نسخ', i: '⧉' });
    if (!m.deleted_all) items.push({ k: 'forward', t: 'تحويل', i: '➦' });
    items.push({ k: 'star', t: (m.starred_by || []).indexOf(S.seat) >= 0 ? 'شيل النجمة' : 'نجمة', i: '★' });
    items.push({ k: 'pin', t: m.pinned_at ? 'شيل التثبيت' : 'ثبّت', i: '📌' });
    if (mine && !m.deleted_all) items.push({ k: 'edit', t: 'تعديل', i: '✎' });
    items.push({ k: 'hide', t: 'امسح عندي', i: '⌫' });
    if (mine && !m.deleted_all) items.push({ k: 'delete_all', t: 'امسح للطرفين', i: '✕', danger: true });

    menuEl = el('div', 'ctx-menu');
    items.forEach(function (it) {
      var b = el('button', 'ctx-item' + (it.danger ? ' danger' : ''), '<i>' + it.i + '</i><span>' + it.t + '</span>');
      b.type = 'button';
      b.addEventListener('click', function () { closeMenu(); run(it.k, m, row); });
      menuEl.appendChild(b);
    });
    document.body.appendChild(menuEl);
    var r = row.getBoundingClientRect();
    var w = 176, h = menuEl.offsetHeight;
    var left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left));
    var top = r.top - h - 6;
    if (top < 8) top = Math.min(window.innerHeight - h - 8, r.bottom + 6);
    menuEl.style.left = left + 'px';
    menuEl.style.top = top + 'px';
  }

  function run(k, m, row) {
    if (k === 'reply') { setReply(m); return; }
    if (k === 'react') { openReactPicker(m, row); return; }
    if (k === 'copy') {
      var txt = m.body || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('اتنسخت'); }, function () { toast('مش قادر أنسخ'); });
      return;
    }
    if (k === 'forward') { doForward(m); return; }
    if (k === 'edit') { startEdit(m); return; }
    if (k === 'delete_all') { confirmDelete(m); return; }
    act(m.id, k);
  }

  var REACT = ['❤️', '😂', '😮', '😢', '👍', '🔥', '🙏', '💔'];
  function openReactPicker(m, row) {
    closeMenu();
    var p = el('div', 'react-picker');
    REACT.forEach(function (e) {
      var b = el('button', 'rp', e);
      b.type = 'button';
      b.addEventListener('click', function () {
        var cur = (m.reactions || {})[String(S.seat)];
        act(m.id, 'react', cur === e ? null : e);
        p.remove();
      });
      p.appendChild(b);
    });
    document.body.appendChild(p);
    var r = row.getBoundingClientRect();
    p.style.left = Math.max(8, Math.min(window.innerWidth - 300, r.left)) + 'px';
    p.style.top = Math.max(8, r.top - 52) + 'px';
    setTimeout(function () {
      var off = function (ev) { if (!p.contains(ev.target)) { p.remove(); document.removeEventListener('click', off, true); } };
      document.addEventListener('click', off, true);
    }, 40);
  }

  async function doForward(m) {
    var r = await S.sb.from('messages').insert({
      seat: S.seat, author_uid: S.session.user.id, author_name: S.name,
      kind: m.kind, body: m.body, media_path: m.media_path, media_name: m.media_name,
      media_type: m.media_type, media_size: m.media_size, meta: m.meta || {},
      forwarded_from: m.seat
    });
    if (r.error) { toast('التحويل فشل'); return; }
    toast('اتحوّلت');
    scrollLatest();
  }

  function confirmDelete(m) {
    var w = el('div', 'confirm-wrap');
    w.innerHTML = '<div class="confirm-card"><p>تمسح الرسالة دي للطرفين؟</p>' +
      '<div class="confirm-row"><button class="btn ghost" data-a="no">لا</button>' +
      '<button class="btn primary" data-a="yes">امسح</button></div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a');
      if (a === 'yes') { act(m.id, 'delete_all'); w.remove(); }
      else if (a === 'no' || e.target === w) w.remove();
    });
  }

  /* ---------------- reply / edit ---------------- */
  function setReply(m) {
    replyTo = m;
    editing = null;
    var bar = $('reply-bar');
    var who = m.seat === S.seat ? 'نفسك' : (m.author_name || 'الطرف التاني');
    var txt = m.body || (m.kind === 'image' ? 'صورة' : m.kind === 'video' ? 'فيديو' : m.kind === 'voice' ? 'رسالة صوتية' : m.kind === 'sticker' ? 'ستيكر' : 'ملف');
    bar.innerHTML = '<div class="rb-main"><b>' + esc(who) + '</b><span>' + esc(String(txt).slice(0, 70)) + '</span></div>';
    var x = el('button', 'rb-x', '✕');
    x.type = 'button';
    x.addEventListener('click', clearReply);
    bar.appendChild(x);
    bar.classList.remove('hidden');
    $('msg-input').focus();
    $('btn-send').classList.add('armed');
  }
  function clearReply() {
    replyTo = null;
    var bar = $('reply-bar');
    if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
    $('btn-send').classList.remove('armed');
  }
  M.setReply = setReply;
  M.replyTarget = function () { return replyTo; };
  M.editing = function () { return editing; };
  M.clearReply = clearReply;

  function startEdit(m) {
    editing = m;
    replyTo = null;
    var bar = $('reply-bar');
    bar.innerHTML = '<div class="rb-main"><b>تعديل الرسالة</b><span>' + esc(String(m.body || '').slice(0, 70)) + '</span></div>';
    var x = el('button', 'rb-x', '✕');
    x.type = 'button';
    x.addEventListener('click', cancelEdit);
    bar.appendChild(x);
    bar.classList.remove('hidden');
    var input = $('msg-input');
    input.value = m.body || '';
    input.focus();
    input.dispatchEvent(new Event('input'));
    $('btn-send').classList.add('armed');
  }
  function cancelEdit() {
    editing = null;
    var input = $('msg-input');
    input.value = '';
    input.dispatchEvent(new Event('input'));
    clearReply();
  }
  M.cancelEdit = cancelEdit;
  M.submitEdit = async function () {
    if (!editing) return false;
    var txt = $('msg-input').value.trim();
    if (!txt) { toast('اكتب حاجة'); return true; }
    var m = editing;
    editing = null;
    var input = $('msg-input');
    input.value = '';
    input.dispatchEvent(new Event('input'));
    clearReply();
    await act(m.id, 'edit', txt);
    return true;
  };

  function wireComposerModes() {
    var bar = $('reply-bar');
    if (!bar) return;
  }

  /* ---------------- jump to latest ---------------- */
  function wireJump() {
    var box = $('messages');
    var btn = $('jump-btn');
    box.addEventListener('scroll', function () {
      var d = box.scrollHeight - box.scrollTop - box.clientHeight;
      atBottom = d < 60;
      if (btn) btn.classList.toggle('hidden', atBottom);
      if (atBottom) markRead();
    }, { passive: true });
    if (btn) btn.addEventListener('click', function () { scrollLatest(); });
  }
  function watchScroll() {
    var box = $('messages');
    atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  }
  function scrollLatest() {
    var box = $('messages');
    box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    markRead();
  }
  M.scrollLatest = scrollLatest;
  M.atBottom = function () { return atBottom; };

  function jumpTo(id) {
    var row = document.querySelector('.row[data-id="' + id + '"]');
    if (!row) { toast('الرسالة دي مش في التحميل الحالي'); return; }
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('flash');
    setTimeout(function () { row.classList.remove('flash'); }, 1400);
  }
  M.jumpTo = jumpTo;

  /* ---------------- unread divider + pinned bar ---------------- */
  M.afterRender = function () {
    var box = $('messages');
    var cache = window.XL7.msgCache || [];
    // unread divider: first incoming message after my last read
    var myLast = reads[S.seat];
    if (myLast) {
      var firstNew = null;
      for (var i = 0; i < cache.length; i++) {
        var m = cache[i];
        if (m.seat !== S.seat && new Date(m.created_at) > new Date(myLast)) { firstNew = m; break; }
      }
      if (firstNew) {
        var row = box.querySelector('.row[data-id="' + firstNew.id + '"]');
        if (row && !box.querySelector('.unread-sep')) {
          var sep = el('div', 'unread-sep', '<span>رسائل جديدة</span>');
          box.insertBefore(sep, row);
          setTimeout(function () { row.scrollIntoView({ block: 'center' }); }, 120);
        }
      }
    }
    renderPinned();
    if (atBottom) markRead();
  };

  function renderPinned() {
    var bar = $('pin-bar');
    if (!bar) return;
    var cache = window.XL7.msgCache || [];
    var pinned = cache.filter(function (m) { return m.pinned_at && !m.deleted_all; });
    pinned.sort(function (a, b) { return new Date(b.pinned_at) - new Date(a.pinned_at); });
    if (!pinned.length) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    var m = pinned[0];
    bar.innerHTML = '';
    var main = el('button', 'pb-main');
    main.type = 'button';
    main.innerHTML = '<b>📌 ' + esc(m.seat === S.seat ? 'انت' : (m.author_name || '')) + '</b><span>' +
      esc(String(m.body || (m.kind === 'image' ? 'صورة' : m.kind === 'voice' ? 'رسالة صوتية' : 'ملف')).slice(0, 80)) + '</span>';
    main.addEventListener('click', function () { jumpTo(m.id); });
    bar.appendChild(main);
    var x = el('button', 'pb-x', '✕');
    x.type = 'button';
    x.addEventListener('click', function () { act(m.id, 'pin'); });
    bar.appendChild(x);
    bar.classList.remove('hidden');
  }

  M.onUpdate = function (m) {
    var cache = window.XL7.msgCache || [];
    for (var i = 0; i < cache.length; i++) if (cache[i].id === m.id) { cache[i] = Object.assign({}, cache[i], m); break; }
    if (m.hidden_for && m.hidden_for.indexOf(S.seat) >= 0) {
      var r0 = document.querySelector('.row[data-id="' + m.id + '"]');
      if (r0) r0.remove();
      renderPinned();
      return;
    }
    var row = document.querySelector('.row[data-id="' + m.id + '"]');
    if (!row) return;
    app().rerender && app().rerender(m);
    renderPinned();
  };

  M.onInsert = function (m) {
    if (m.seat !== S.seat && atBottom) markRead();
  };

  /* ---------------- search ---------------- */
  function wireSearch() {
    var btn = $('btn-search');
    if (!btn) return;
    btn.addEventListener('click', function () {
      $('search-sheet').classList.remove('hidden');
      var i = $('search-input');
      i.value = '';
      i.focus();
      $('search-results').innerHTML = '';
    });
    $('search-close').addEventListener('click', function () { $('search-sheet').classList.add('hidden'); });
    var t = null;
    $('search-input').addEventListener('input', function (e) {
      var q = e.target.value.trim();
      clearTimeout(t);
      if (q.length < 2) { $('search-results').innerHTML = ''; return; }
      t = setTimeout(function () { doSearch(q); }, 320);
    });
  }
  function appendHighlighted(parent, text, q) {
    var src = String(text || '');
    var lower = src.toLowerCase();
    var needle = String(q || '').toLowerCase();
    if (!needle) { parent.textContent = src; return; }
    var idx = 0, pos;
    while ((pos = lower.indexOf(needle, idx)) !== -1) {
      if (pos > idx) parent.appendChild(document.createTextNode(src.slice(idx, pos)));
      var mk = document.createElement('mark');
      mk.textContent = src.slice(pos, pos + needle.length);
      parent.appendChild(mk);
      idx = pos + needle.length;
    }
    if (idx < src.length) parent.appendChild(document.createTextNode(src.slice(idx)));
  }

  async function doSearch(q) {
    var out = $('search-results');
    var r = await S.sb.rpc('search_msgs', { p_q: q, p_limit: 40 });
    if (r.error) { out.innerHTML = '<p class="sr-empty">البحث مش شغال دلوقتي</p>'; return; }
    var rows = (r.data || []).filter(function (m) {
      return !Array.isArray(m.hidden_for) || m.hidden_for.indexOf(S.seat) < 0;
    });
    if (!rows.length) { out.innerHTML = '<p class="sr-empty">مفيش نتائج</p>'; return; }
    out.innerHTML = '';
    rows.forEach(function (m) {
      var b = el('button', 'sr-item');
      b.type = 'button';
      var when = new Date(m.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
      var body = m.deleted_all ? 'رسالة متمسوحة' : (m.body || (m.kind === 'image' ? 'صورة' : m.kind === 'video' ? 'فيديو' : m.kind === 'voice' ? 'رسالة صوتية' : 'ملف'));
      var top = el('div', 'sr-top');
      var author = document.createElement('b');
      author.textContent = m.author_name || '';
      var dt = document.createElement('span');
      dt.textContent = when;
      top.appendChild(author);
      top.appendChild(dt);
      var bEl = el('div', 'sr-body');
      appendHighlighted(bEl, body, q);
      b.appendChild(top);
      b.appendChild(bEl);
      b.addEventListener('click', function () {
        $('search-sheet').classList.add('hidden');
        jumpTo(m.id);
      });
      out.appendChild(b);
    });
  }

  /* ---------------- stickers ---------------- */
  var PACKS = [
    {
      id: 'mood', name: 'مزاج', items: [
        { id: 'mood.smile', svg: '<circle cx="50" cy="50" r="40" fill="#ffd166"/><circle cx="37" cy="42" r="5" fill="#3b2b12"/><circle cx="63" cy="42" r="5" fill="#3b2b12"/><path d="M32 60q18 16 36 0" stroke="#3b2b12" stroke-width="5" fill="none" stroke-linecap="round"/>' },
        { id: 'mood.love', svg: '<path d="M50 86C22 66 12 48 22 34c9-13 26-10 28 4 2-14 19-17 28-4 10 14 0 32-28 52z" fill="#ef476f"/><circle cx="38" cy="42" r="3.4" fill="#fff" opacity=".75"/>' },
        { id: 'mood.laugh', svg: '<circle cx="50" cy="50" r="40" fill="#ffd166"/><path d="M28 38q8-8 16 0M56 38q8-8 16 0" stroke="#3b2b12" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M30 56h40q-6 24-20 24T30 56z" fill="#3b2b12"/><path d="M38 70q12 6 24 0" stroke="#ef476f" stroke-width="6" fill="none" stroke-linecap="round"/>' },
        { id: 'mood.sad', svg: '<circle cx="50" cy="50" r="40" fill="#8ecae6"/><circle cx="37" cy="44" r="4.5" fill="#123"/><circle cx="63" cy="44" r="4.5" fill="#123"/><path d="M34 70q16-14 32 0" stroke="#123" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M36 50q4 12 0 16-6-4 0-16z" fill="#219ebc"/>' },
        { id: 'mood.angry', svg: '<circle cx="50" cy="50" r="40" fill="#ef476f"/><path d="M28 34l16 8M72 34l-16 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="50" r="4" fill="#fff"/><circle cx="62" cy="50" r="4" fill="#fff"/><path d="M34 70h32" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' },
        { id: 'mood.cool', svg: '<circle cx="50" cy="50" r="40" fill="#ffd166"/><rect x="22" y="40" width="56" height="16" rx="8" fill="#0b0b0b"/><path d="M34 66q16 10 32 0" stroke="#3b2b12" stroke-width="5" fill="none" stroke-linecap="round"/>' }
      ]
    },
    {
      id: 'hand', name: 'إيد', items: [
        { id: 'hand.ok', svg: '<circle cx="50" cy="58" r="30" fill="#f4c98a"/><path d="M50 28v-10" stroke="#f4c98a" stroke-width="8" stroke-linecap="round"/><circle cx="40" cy="52" r="3" fill="#6b4a1d"/><circle cx="60" cy="52" r="3" fill="#6b4a1d"/><path d="M40 66q10 8 20 0" stroke="#6b4a1d" stroke-width="4" fill="none" stroke-linecap="round"/>' },
        { id: 'hand.clap', svg: '<path d="M30 62c-6-16 2-30 12-32l4 12 4-16 8 16 6-12c8 8 10 24 2 34-10 12-28 10-36-2z" fill="#f4c98a"/><path d="M18 30l6 6M82 30l-6 6M50 12v8" stroke="#ffb703" stroke-width="4" stroke-linecap="round"/>' },
        { id: 'hand.pray', svg: '<path d="M50 14c8 14 10 30 6 46l-6 12-6-12c-4-16-2-32 6-46z" fill="#f4c98a"/><path d="M34 40c-6 12-6 24 0 34M66 40c6 12 6 24 0 34" stroke="#e0a76a" stroke-width="6" fill="none" stroke-linecap="round"/>' },
        { id: 'hand.heart', svg: '<path d="M50 78C30 62 24 48 32 38c6-8 16-6 18 3 2-9 12-11 18-3 8 10 2 24-18 40z" fill="#f4c98a"/><path d="M50 60c-8-6-10-12-7-15 2-2 6-1 7 2 1-3 5-4 7-2 3 3 1 9-7 15z" fill="#ef476f"/>' },
        { id: 'hand.up', svg: '<path d="M40 84V46c0-4 6-4 6 0v-6c0-4 6-4 6 0v-4c0-4 6-4 6 0v6c0-4 6-4 6 0v22c0 12-8 20-12 20H40z" fill="#f4c98a"/><path d="M34 60c-4 0-6 4-4 8l6 12" stroke="#f4c98a" stroke-width="7" fill="none" stroke-linecap="round"/>' }
      ]
    },
    {
      id: 'xl7', name: 'Xl7', items: [
        { id: 'xl7.heart', svg: '<rect x="6" y="6" width="88" height="88" rx="24" fill="#0f1320"/><path d="M50 78C30 62 24 48 32 38c6-8 16-6 18 3 2-9 12-11 18-3 8 10 2 24-18 40z" fill="#e6c37a"/>' },
        { id: 'xl7.star', svg: '<rect x="6" y="6" width="88" height="88" rx="24" fill="#0f1320"/><path d="M50 22l8 18 20 2-15 14 4 20-17-10-17 10 4-20-15-14 20-2z" fill="#e6c37a"/>' },
        { id: 'xl7.moon', svg: '<rect x="6" y="6" width="88" height="88" rx="24" fill="#0f1320"/><path d="M62 24a28 28 0 100 52 34 34 0 010-52z" fill="#e6c37a"/>' },
        { id: 'xl7.fire', svg: '<rect x="6" y="6" width="88" height="88" rx="24" fill="#0f1320"/><path d="M50 20c12 16 22 24 22 38a22 22 0 01-44 0c0-10 6-16 12-24 2 8 6 10 10 12-2-10 0-18 0-26z" fill="#e6c37a"/>' },
        { id: 'xl7.tea', svg: '<rect x="6" y="6" width="88" height="88" rx="24" fill="#0f1320"/><path d="M28 42h40v18a18 18 0 01-18 18h-4a18 18 0 01-18-18V42z" fill="#e6c37a"/><path d="M68 48h6a8 8 0 010 16h-6" stroke="#e6c37a" stroke-width="5" fill="none"/><path d="M40 30q4-6 0-12M52 30q4-6 0-12" stroke="#e6c37a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>' }
      ]
    }
  ];

  function stickerById(id) {
    for (var p = 0; p < PACKS.length; p++) {
      for (var i = 0; i < PACKS[p].items.length; i++) if (PACKS[p].items[i].id === id) return PACKS[p].items[i];
    }
    return null;
  }
  function stickerNode(id) {
    var s = stickerById(id);
    if (!s) return null;
    var d = document.createElement('div');
    d.className = 'sticker';
    d.innerHTML = '<svg viewBox="0 0 100 100" width="112" height="112">' + s.svg + '</svg>';
    return d;
  }

  /* ---------- server-backed sticker store ---------- */
  var stCache = null, stMarks = { recent: [], favs: [] }, stQuery = '';

  async function loadStickers(force) {
    if (stCache && !force) return stCache;
    var r = await S.sb.rpc('stickers_all');
    var m = await S.sb.rpc('sticker_marks');
    stCache = Array.isArray(r.data) ? r.data : [];
    stMarks = (m.data && typeof m.data === 'object') ? m.data : { recent: [], favs: [] };
    return stCache;
  }
  function flatStickers() {
    var out = [];
    (stCache || []).forEach(function (p) {
      (p.items || []).forEach(function (s) { s._pack = p.name; out.push(s); });
    });
    return out;
  }
  function stById(id) {
    var all = flatStickers();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function isFav(id) { return (stMarks.favs || []).indexOf(id) >= 0; }

  function fillCell(cell, s) {
    cell.innerHTML = '';
    if (s.body) {
      var node = stickerNode(s.body);
      if (node) { cell.appendChild(node.firstChild); return; }
    }
    var img = new Image();
    img.alt = '';
    img.className = 'st-img';
    cell.appendChild(img);
    if (s.path) app().signedUrl(s.path).then(function (u) { if (u) img.src = u; });
    else if (s.url) img.src = s.url;
  }

  function stRow(title, list, opts) {
    opts = opts || {};
    if (!list.length && !opts.always) return null;
    var wrap = el('div', 'st-block');
    var head = el('div', 'st-pack-name', title);
    if (opts.mine) {
      var del = el('button', 'st-pack-del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'حذف الباك');
      del.addEventListener('click', function (e) { e.stopPropagation(); delPack(opts.pack); });
      head.appendChild(del);
    }
    wrap.appendChild(head);
    var g = el('div', 'st-grid');
    list.forEach(function (s) {
      var cell = el('button', 'st-cell' + (isFav(s.id) ? ' fav' : ''));
      cell.type = 'button';
      cell.title = s.name || '';
      fillCell(cell, s);
      cell.addEventListener('click', function () { sendSticker(s); });
      var hold = null;
      cell.addEventListener('touchstart', function () { hold = setTimeout(function () { toggleFav(s); }, 550); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) {
        cell.addEventListener(ev, function () { clearTimeout(hold); }, { passive: true });
      });
      cell.addEventListener('contextmenu', function (e) { e.preventDefault(); toggleFav(s); });
      g.appendChild(cell);
    });
    wrap.appendChild(g);
    return wrap;
  }

  async function toggleFav(s) {
    var on = !isFav(s.id);
    await S.sb.rpc('sticker_fav', { p_id: s.id, p_on: on });
    toast(on ? 'اتضاف للمفضلة' : 'اتشال من المفضلة');
    await loadStickers(true);
    var body = $('sticker-body');
    if (body) M.buildStickers(body);
  }

  function glassConfirm(text, okLabel) {
    return new Promise(function (resolve) {
      var w = el('div', 'confirm-wrap');
      var card = el('div', 'confirm-card');
      var p = document.createElement('p');
      p.textContent = text;
      var row = el('div', 'confirm-row');
      var no = el('button', 'btn ghost', 'لا');
      no.type = 'button';
      var yes = el('button', 'btn primary', okLabel || 'تأكيد');
      yes.type = 'button';
      row.appendChild(no);
      row.appendChild(yes);
      card.appendChild(p);
      card.appendChild(row);
      w.appendChild(card);
      document.body.appendChild(w);
      var done = function (val) { w.remove(); resolve(val); };
      no.addEventListener('click', function () { done(false); });
      yes.addEventListener('click', function () { done(true); });
      w.addEventListener('click', function (e) { if (e.target === w) done(false); });
    });
  }

  function glassPrompt(text, placeholder) {
    return new Promise(function (resolve) {
      var w = el('div', 'confirm-wrap');
      var card = el('div', 'confirm-card');
      var p = document.createElement('p');
      p.textContent = text;
      var inp = el('input', 'dialog-input');
      inp.type = 'url';
      inp.placeholder = placeholder || 'https://…';
      var row = el('div', 'confirm-row');
      var no = el('button', 'btn ghost', 'إلغاء');
      no.type = 'button';
      var yes = el('button', 'btn primary', 'إضافة');
      yes.type = 'button';
      row.appendChild(no);
      row.appendChild(yes);
      card.appendChild(p);
      card.appendChild(inp);
      card.appendChild(row);
      w.appendChild(card);
      document.body.appendChild(w);
      setTimeout(function () { inp.focus(); }, 40);
      var done = function (val) { w.remove(); resolve(val); };
      no.addEventListener('click', function () { done(''); });
      yes.addEventListener('click', function () { done(inp.value.trim()); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(inp.value.trim()); });
      w.addEventListener('click', function (e) { if (e.target === w) done(''); });
    });
  }

  async function delPack(pack) {
    if (!pack) return;
    var ok = await glassConfirm('تحذف باك «' + pack.name + '»؟', 'حذف');
    if (!ok) return;
    await S.sb.rpc('sticker_pack_del', { p_id: pack.id });
    await loadStickers(true);
    var body = $('sticker-body');
    if (body) M.buildStickers(body);
    toast('الباك اتحذف');
  }

  M.buildStickers = async function (body) {
    if (!body) return;
    body.innerHTML = '<div class="st-loading">جارٍ التحميل…</div>';
    await loadStickers(true);
    body.innerHTML = '';

    var search = el('input', 'st-search');
    search.type = 'search';
    search.placeholder = 'دوّر على ستيكر…';
    search.value = stQuery;
    search.addEventListener('input', function () { stQuery = search.value.trim(); renderStickerBody(body, search); });
    body.appendChild(search);

    renderStickerBody(body, search);
  };

  function renderStickerBody(body, search) {
    Array.prototype.slice.call(body.querySelectorAll('.st-block, .st-tools')).forEach(function (n) { n.remove(); });
    var all = flatStickers();
    var q = stQuery.toLowerCase();

    if (!q) {
      var recents = (stMarks.recent || []).map(stById).filter(Boolean).slice(0, 12);
      var r1 = stRow('الأحدث', recents);
      if (r1) body.appendChild(r1);
      var favs = (stMarks.favs || []).map(stById).filter(Boolean);
      var r2 = stRow('المفضلة', favs);
      if (r2) body.appendChild(r2);
    }

    (stCache || []).forEach(function (p) {
      var items = (p.items || []).filter(function (s) {
        if (!q) return true;
        return (s.name || '').toLowerCase().indexOf(q) >= 0 || (p.name || '').toLowerCase().indexOf(q) >= 0;
      });
      if (!items.length) return;
      var row = stRow(p.name, items, { mine: p.mine && p.kind !== 'builtin', pack: p });
      if (row) body.appendChild(row);
    });

    if (q && !body.querySelector('.st-block')) {
      body.appendChild(el('p', 'sr-empty', 'مفيش ستيكر بالاسم ده'));
    }

    var tools = el('div', 'st-tools');
    var mk = el('button', 'btn primary wide', 'ستيكر من صورة');
    mk.type = 'button';
    mk.addEventListener('click', pickForMaker);
    var add = el('button', 'btn ghost wide', 'ضيف باك من لينك');
    add.type = 'button';
    add.addEventListener('click', addPackFromLink);
    tools.appendChild(mk);
    tools.appendChild(add);
    body.appendChild(tools);
  }

  /* ---------- sticker maker: photo -> transparent sticker ---------- */
  function pickForMaker() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener('change', async function (e) {
      var f = e.target.files && e.target.files[0];
      inp.remove();
      if (!f) return;
      toast('بنجهّز الستيكر…');
      try {
        var blob = await cutOut(f);
        var path = 'stickers/' + Date.now() + '.webp';
        var up = await S.sb.storage.from('media').upload(path, blob, { upsert: true });
        if (up.error) { toast('الرفع فشل'); return; }
        var r = await S.sb.rpc('sticker_add', { p_pack: null, p_name: 'ستيكر', p_path: path, p_animated: false });
        if (r.error || (r.data && r.data.ok === false)) { toast('مش قادر أحفظ الستيكر'); return; }
        await loadStickers(true);
        var body = $('sticker-body');
        if (body) M.buildStickers(body);
        toast('اتضاف في «بتوعي»');
      } catch (err) { toast('مش قادر أجهّز الصورة'); }
    });
    inp.click();
  }

  function cutOut(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () {
        var max = 512;
        var sc = Math.min(1, max / Math.max(im.width, im.height));
        var w = Math.round(im.width * sc), h = Math.round(im.height * sc);
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var x = c.getContext('2d');
        x.drawImage(im, 0, 0, w, h);
        var data = x.getImageData(0, 0, w, h);
        var px = data.data;
        function at(i, j) { return (j * w + i) * 4; }
        var corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
        var br = 0, bg = 0, bb = 0;
        corners.forEach(function (o) { br += px[o]; bg += px[o + 1]; bb += px[o + 2]; });
        br /= 4; bg /= 4; bb /= 4;
        var tol = 46;
        var seen = new Uint8Array(w * h);
        var stack = [];
        for (var i = 0; i < w; i++) { stack.push(i, 0); stack.push(i, h - 1); }
        for (var j = 0; j < h; j++) { stack.push(0, j); stack.push(w - 1, j); }
        while (stack.length) {
          var jj = stack.pop(), ii = stack.pop();
          if (ii < 0 || jj < 0 || ii >= w || jj >= h) continue;
          var k = jj * w + ii;
          if (seen[k]) continue;
          var o = k * 4;
          var d = Math.abs(px[o] - br) + Math.abs(px[o + 1] - bg) + Math.abs(px[o + 2] - bb);
          if (d > tol) continue;
          seen[k] = 1;
          px[o + 3] = 0;
          stack.push(ii + 1, jj, ii - 1, jj, ii, jj + 1, ii, jj - 1);
        }
        x.putImageData(data, 0, 0);
        c.toBlob(function (b) {
          URL.revokeObjectURL(url);
          if (!b) { reject(new Error('no blob')); return; }
          resolve(new File([b], 'sticker.webp', { type: 'image/webp' }));
        }, 'image/webp', 0.92);
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('load')); };
      im.src = url;
    });
  }

  async function addPackFromLink() {
    var link = await glassPrompt('حط لينك الباك (JSON فيه اسم وستيكرز):', 'https://example.com/pack.json');
    if (!link) return;
    try {
      var r = await fetch(link);
      var j = await r.json();
      var name = j.name || j.title || 'باك';
      var list = j.stickers || j.items || (Array.isArray(j) ? j : []);
      var items = list.map(function (it, idx) {
        if (typeof it === 'string') return { name: name + ' ' + (idx + 1), url: it };
        return { name: it.name || (name + ' ' + (idx + 1)), url: it.url || it.src, animated: !!(it.animated) };
      }).filter(function (it) { return it.url; });
      if (!items.length) { toast('اللينك مفيهوش ستيكرز'); return; }
      var res = await S.sb.rpc('sticker_pack_new', { p_name: name, p_kind: 'imported', p_items: items, p_source: link });
      if (res.error || (res.data && res.data.ok === false)) { toast('مش قادر أضيف الباك'); return; }
      await loadStickers(true);
      var body = $('sticker-body');
      if (body) M.buildStickers(body);
      toast('الباك اتضاف');
    } catch (e) { toast('مش قادر أقرا اللينك'); }
  }

  async function sendSticker(s) {
    var sh = $('sticker-sheet');
    if (sh) sh.classList.add('hidden');
    var payload = { seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: 'sticker' };
    if (s.body) { payload.body = s.body; }
    else if (s.path) { payload.body = 'own'; payload.media_path = s.path; payload.media_type = 'image/webp'; }
    else if (s.url) { payload.body = s.url; payload.media_type = 'url'; }
    else { toast('الستيكر مش جاهز'); return; }
    var r = await S.sb.from('messages').insert(payload);
    if (r.error) { toast('الستيكر مبعتش'); return; }
    S.sb.rpc('sticker_use', { p_id: s.id }).then(function () {
      loadStickers(true);
    });
    scrollLatest();
  }

  /* ---------------- voice notes ---------------- */
  var rec = null, recChunks = [], recStream = null, recPeaks = [], recTimer = null, recStart = 0, recCtx = null, analyser = null, rafId = 0;
  var activeAudio = null, activePlayBtn = null, activeAudioTimer = null;
  function wireVoice() {
    var btn = $('btn-voice');
    if (!btn) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { btn.classList.add('hidden'); return; }
    btn.addEventListener('click', function () {
      if (rec && rec.state === 'recording') stopRec(true); else startRec();
    });
  }
  async function startRec() {
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) { toast('مش قادر أوصل للمايك'); return; }
    var mime = '';
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].some(function (m) {
      if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) { mime = m; return true; }
      return false;
    });
    try { rec = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream); }
    catch (e) { toast('التسجيل مش مدعوم هنا'); return; }
    recChunks = []; recPeaks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
    rec.onstop = onRecStop;
    rec.start();
    recStart = Date.now();
    var bar = $('rec-bar');
    bar.classList.remove('hidden');
    $('btn-voice').classList.add('recording');
    recCtx = new (window.AudioContext || window.webkitAudioContext)();
    var src = recCtx.createMediaStreamSource(recStream);
    analyser = recCtx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    var buf = new Uint8Array(analyser.frequencyBinCount);
    var tick = 0;
    (function loop() {
      if (!analyser) return;
      analyser.getByteTimeDomainData(buf);
      var sum = 0;
      for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
      var rms = Math.sqrt(sum / buf.length);
      if (tick++ % 6 === 0) recPeaks.push(Math.min(1, Math.max(0.06, rms * 3.4)));
      var live = $('rec-wave');
      if (live && recPeaks.length) {
        live.innerHTML = recPeaks.slice(-28).map(function (p) {
          return '<i style="height:' + Math.round(6 + p * 26) + 'px"></i>';
        }).join('');
      }
      var secs = Math.floor((Date.now() - recStart) / 1000);
      var tEl = $('rec-time');
      if (tEl) tEl.textContent = Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2);
      if (secs >= 180) { stopRec(true); return; }
      rafId = requestAnimationFrame(loop);
    })();
    $('rec-stop').onclick = function () { stopRec(true); };
    $('rec-cancel').onclick = function () { stopRec(false); };
  }
  function stopRec(send) {
    if (!rec) return;
    rec._send = send;
    try { rec.stop(); } catch (e) { /* ignore */ }
    cancelAnimationFrame(rafId);
    analyser = null;
    if (recCtx) { try { recCtx.close(); } catch (e) {} recCtx = null; }
    if (recStream) recStream.getTracks().forEach(function (t) { t.stop(); });
    $('rec-bar').classList.add('hidden');
    $('btn-voice').classList.remove('recording');
  }
  async function onRecStop() {
    var send = rec && rec._send;
    var dur = Math.max(1, Math.round((Date.now() - recStart) / 1000));
    var blob = new Blob(recChunks, { type: (rec && rec.mimeType) || 'audio/webm' });
    rec = null;
    if (!send || !blob.size) return;
    var ext = blob.type.indexOf('mp4') >= 0 ? '.m4a' : '.webm';
    var path = 'voice/' + Date.now() + ext;
    var up = await S.sb.storage.from('media').upload(path, blob, { upsert: true });
    if (up.error) { toast('الرسالة الصوتية مبعتتش'); return; }
    var r = await S.sb.from('messages').insert({
      seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: 'voice',
      body: '', media_path: path, media_name: 'رسالة صوتية' + ext, media_type: blob.type,
      media_size: blob.size, meta: { dur: dur, peaks: recPeaks.slice(0, 60) }
    });
    if (r.error) toast('الرسالة الصوتية مبعتتش');
    scrollLatest();
  }

  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

  M.voicePlayer = function (m, url) {
    var wrap = el('div', 'voice-wrap');
    var play = el('button', 'voice-play');
    play.type = 'button';
    play.innerHTML = PLAY_SVG;
    var peaks = (m.meta && m.meta.peaks) || [];
    var wave = el('div', 'wave');
    var bars = [];
    var n = Math.max(18, Math.min(48, peaks.length || 24));
    for (var i = 0; i < n; i++) {
      var p = peaks[Math.floor(i * peaks.length / n)] || 0.25;
      var b = el('i');
      b.style.height = Math.round(5 + p * 24) + 'px';
      wave.appendChild(b);
      bars.push(b);
    }
    var dur = el('span', 'voice-dur', fmt((m.meta && m.meta.dur) || 0));
    var audio = new Audio();
    audio.preload = 'metadata';
    audio.src = url;
    var timer = null;
    play.addEventListener('click', function () {
      if (audio.paused) {
        if (activeAudio && activeAudio !== audio) {
          try { activeAudio.pause(); } catch (e) {}
          if (activePlayBtn) activePlayBtn.innerHTML = PLAY_SVG;
          if (activeAudioTimer) clearInterval(activeAudioTimer);
        }
        activeAudio = audio;
        activePlayBtn = play;
        audio.play().catch(function () {
          toast('مش قادر أشغل الصوت');
          play.innerHTML = PLAY_SVG;
        });
        play.innerHTML = PAUSE_SVG;
        clearInterval(timer);
        timer = setInterval(function () {
          var p = audio.duration ? audio.currentTime / audio.duration : 0;
          bars.forEach(function (b, idx) { b.classList.toggle('on', idx / n <= p); });
          dur.textContent = fmt(Math.round(audio.currentTime));
        }, 120);
        activeAudioTimer = timer;
      } else {
        audio.pause();
        play.innerHTML = PLAY_SVG;
        clearInterval(timer);
      }
    });
    audio.addEventListener('pause', function () {
      clearInterval(timer);
      play.innerHTML = PLAY_SVG;
    });
    audio.addEventListener('ended', function () {
      clearInterval(timer);
      bars.forEach(function (b) { b.classList.remove('on'); });
      dur.textContent = fmt((m.meta && m.meta.dur) || 0);
      play.innerHTML = PLAY_SVG;
      if (activeAudio === audio) activeAudio = null;
    });
    wrap.appendChild(play);
    wrap.appendChild(wave);
    wrap.appendChild(dur);
    if (app().dlButton) wrap.appendChild(app().dlButton(url, m.media_name || 'voice' + (url.indexOf('.m4a') > 0 ? '.m4a' : '.webm'), m));
    return wrap;
  };
  function fmt(s) {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  /* ---------------- media gallery ---------------- */
  M.openGallery = function () {
    var sheet = $('gallery-sheet');
    if (!sheet) return;
    sheet.classList.remove('hidden');
    var grid = $('gallery-grid');
    grid.innerHTML = '<p class="sr-empty">جارٍ التحميل…</p>';
    loadGallery(grid);
  };

  async function loadGallery(grid) {
    var r = await S.sb.from('messages')
      .select('id,seat,kind,media_path,media_name,media_type,media_size,created_at,deleted_all,hidden_for,author_name')
      .in('kind', ['image', 'video'])
      .order('created_at', { ascending: false })
      .limit(300);
    if (r.error) { grid.innerHTML = '<p class="sr-empty">مش قادر أجيب الصور</p>'; return; }
    var rows = (r.data || []).filter(function (m) {
      return !m.deleted_all && !((m.hidden_for || []).indexOf(S.seat) >= 0) && m.media_path;
    });
    if (!rows.length) { grid.innerHTML = '<p class="sr-empty">لسه مفيش صور ولا فيديوهات</p>'; return; }
    grid.innerHTML = '';
    rows.forEach(function (m) {
      var tile = el('div', 'gal-tile');
      tile.innerHTML = '<span class="gal-ph">…</span>';
      grid.appendChild(tile);
      app().signedUrl(m.media_path).then(function (u) {
        if (!u) { tile.innerHTML = '<span class="gal-ph">تعذر</span>'; return; }
        tile.innerHTML = '';
        if (m.kind === 'video') {
          var v = document.createElement('video');
          v.src = u; v.preload = 'metadata'; v.muted = true; v.playsInline = true;
          tile.appendChild(v);
          tile.appendChild(el('span', 'gal-play', '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'));
        } else {
          var img = new Image();
          img.src = u; img.loading = 'lazy'; img.alt = '';
          tile.appendChild(img);
        }
        var open = function () {
          if (app().openLightbox) app().openLightbox(u, m.kind, app().dlName ? app().dlName(m, u) : (m.media_name || 'file'), m);
        };
        tile.addEventListener('click', open);
        var dl = app().dlButton(u, app().dlName ? app().dlName(m, u) : (m.media_name || 'file'), m);
        dl.classList.add('gal-dl');
        dl.addEventListener('click', function (e) { e.stopPropagation(); });
        tile.appendChild(dl);
        tile.appendChild(el('span', 'gal-meta', new Date(m.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })));
      });
    });
  }

  window.XL7Msg = M;
})();

