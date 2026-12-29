/* Xl7 — messenger layer: WhatsApp-style replies, swipe-to-reply, double-tap heart,
   expanded emoji reactions, context menu with link actions, search, ticks,
   unread divider, voice notes, and full WhatsApp-style sticker system + studio. */
(function () {
  'use strict';

  var M = {};
  var S = null;
  var replyTo = null;
  var editing = null;
  var reads = {};
  var atBottom = true;

  var LOCAL_REC_KEY = 'xl7.st.recent';
  var LOCAL_FAV_KEY = 'xl7.st.favs';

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
  function haptic(ms) { if (app().haptic) app().haptic(ms); }

  function loadJson(k, fallback) {
    try {
      var raw = localStorage.getItem(k);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) { return fallback; }
  }
  function saveJson(k, val) {
    try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) {}
  }

  /* ---------------- URL helper ---------------- */
  var MSG_LINK_RE = /((?:https?:\/\/|www\.)[^\s<]+|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]{2,})+\.(?:com|net|org|io|app|dev|me|ai|co|eg|sa|ae|tv|gg|ly|be|info|edu|gov|xyz|site|online|shop|page|link)(?:\/[^\s<]*)?|\b(?:github\.com|youtu\.be|youtube\.com|google\.com|t\.me|wa\.me|x\.com|twitter\.com|instagram\.com|facebook\.com|tiktok\.com|reddit\.com|discord\.gg|docs\.google\.com|drive\.google\.com|open\.spotify\.com|maps\.google\.com)(?:\/[^\s<]*)?)/i;

  function extractFirstUrl(text) {
    if (!text) return '';
    var m = String(text).match(MSG_LINK_RE);
    if (!m) return '';
    var raw = m[0].replace(/[)\]}>.,!?;:،؛؟»”’"'…]+$/g, '');
    if (/^www\./i.test(raw)) raw = 'https://' + raw;
    else if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    try {
      var u = new URL(raw);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.toString();
    } catch (e) { return ''; }
  }

  /* ---------------- init ---------------- */
  M.init = function (state) {
    S = state;
    wireMenu();
    wireComposerModes();
    wireJump();
    wireSearch();
    try { if (typeof wireVoice === 'function') wireVoice(); else if (window.XL7Errors) XL7Errors.report(new Error('wireVoice missing'), 'init'); }
    catch (e) { if (window.XL7Errors) XL7Errors.report(e, 'wireVoice'); }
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

  /* ---------------- message summary ---------------- */
  function msgSummary(m) {
    if (!m) return '…';
    if (m.deleted_all) return 'رسالة متمسوحة';
    if (m.body && m.kind !== 'sticker') return String(m.body).slice(0, 90);
    if (m.kind === 'image') return '📷 صورة';
    if (m.kind === 'video') return '🎬 فيديو';
    if (m.kind === 'voice') return '🎤 رسالة صوتية';
    if (m.kind === 'sticker') return 'ستيكر';
    if (m.kind === 'file') return '📎 ' + (m.media_name || 'ملف');
    return String(m.body || 'رسالة').slice(0, 90);
  }

  /* ---------------- decorate a rendered message ---------------- */
  function findMsg(id) {
    var c = window.XL7 && window.XL7.msgCache ? window.XL7.msgCache : [];
    for (var i = 0; i < c.length; i++) if (c[i].id === id) return c[i];
    return null;
  }

  function showHeartBurst(row) {
    var b = el('div', 'heart-burst', '❤️');
    row.appendChild(b);
    setTimeout(function () { b.remove(); }, 760);
  }

  function attachSwipeToReply(row, bubble, m) {
    if (m.deleted_all) return;
    var startX = 0, startY = 0, dx = 0, active = false, locked = false, crossed = false;
    var indicator = null;
    var THRESHOLD = 52;
    var MAX_PULL = 78;

    function cleanup() {
      bubble.style.transition = 'transform .2s cubic-bezier(.16,1,.3,1)';
      bubble.style.transform = '';
      if (indicator) {
        indicator.classList.remove('ready');
        var ind = indicator;
        ind.style.opacity = '0';
        ind.style.transform = 'scale(.5)';
        setTimeout(function () { ind.remove(); }, 180);
        indicator = null;
      }
      active = false; locked = false; crossed = false; dx = 0;
    }

    bubble.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      if (e.target && e.target.closest && e.target.closest('a,button,video,audio,input,textarea')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      active = true;
      locked = false;
      crossed = false;
      dx = 0;
    }, { passive: true });

    bubble.addEventListener('touchmove', function (e) {
      if (!active || !e.touches || e.touches.length !== 1) return;
      var cx = e.touches[0].clientX;
      var cy = e.touches[0].clientY;
      var mx = cx - startX;
      var my = cy - startY;

      if (!locked) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { active = false; return; }
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) {
          locked = true;
          bubble.style.transition = 'none';
          indicator = el('div', 'swipe-reply-ind', '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 00-4-4H4"/></svg>');
          row.appendChild(indicator);
        } else {
          return;
        }
      }
      // Allow pulling toward center (either left or right works comfortably for RTL/LTR)
      var raw = Math.abs(mx);
      var sign = mx >= 0 ? 1 : -1;
      dx = Math.min(MAX_PULL, raw * 0.72) * sign;
      bubble.style.transform = 'translateX(' + dx + 'px)';
      if (indicator) {
        var progress = Math.min(1, Math.abs(dx) / THRESHOLD);
        indicator.style.opacity = String(progress);
        indicator.style.transform = 'translateY(-50%) scale(' + (0.55 + progress * 0.45) + ')';
        indicator.classList.toggle('ready', progress >= 1);
        indicator.style.left = sign > 0 ? '-42px' : 'auto';
        indicator.style.right = sign < 0 ? '-42px' : 'auto';
      }
      if (!crossed && Math.abs(dx) >= THRESHOLD) {
        crossed = true;
        haptic(12);
      }
    }, { passive: true });

    bubble.addEventListener('touchend', function () {
      if (!active) return;
      var shouldReply = locked && Math.abs(dx) >= THRESHOLD;
      cleanup();
      if (shouldReply) setReply(m);
    }, { passive: true });

    bubble.addEventListener('touchcancel', cleanup, { passive: true });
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
        var qtext = q ? msgSummary(q) : '…';
        qb.innerHTML = '<b>' + esc(qname) + '</b><span>' + esc(String(qtext).slice(0, 90)) + '</span>';
        if (q) qb.addEventListener('click', function (e) { e.stopPropagation(); jumpTo(m.reply_to); });
        bubble.insertBefore(qb, bubble.firstChild);
      }
      if (m.kind === 'sticker' && m.media_type !== 'url' && !m.media_path) {
        var svg = stickerNode(m.body);
        if (svg) {
          var sw = el('div', 'sticker-wrap');
          sw.appendChild(svg);
          // Hide the raw sticker ID text node if app.js created one
          var rawText = bubble.querySelector('.body-text');
          if (rawText) rawText.remove();
          bubble.insertBefore(sw, bubble.firstChild);
        }
      } else if (m.kind === 'sticker' && (m.media_path || m.media_type === 'url')) {
        var rawTxt2 = bubble.querySelector('.body-text');
        if (rawTxt2 && (rawTxt2.textContent === 'own' || /^https?:\/\//i.test(rawTxt2.textContent))) {
          rawTxt2.remove();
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
        var mineReact = seenBy[emo].indexOf(S.seat) >= 0;
        var p = el('button', 'react-pill' + (mineReact ? ' mine' : ''));
        p.type = 'button';
        p.innerHTML = '<span>' + esc(emo) + '</span>' + (seenBy[emo].length > 1 ? '<b>' + seenBy[emo].length + '</b>' : '');
        p.addEventListener('click', function (e) {
          e.stopPropagation();
          haptic(8);
          act(m.id, 'react', mineReact ? null : emo);
        });
        bar.appendChild(p);
      });
    }

    // ticks + edited + star
    var meta = bubble.querySelector('.meta');
    if (meta) {
      if (m.edited_at && !m.deleted_all && !meta.querySelector('.edited')) {
        meta.insertAdjacentHTML('afterbegin', '<span class="edited">اتعدلت</span>');
      }
      if (m.seat === S.seat && !meta.querySelector('.ticks')) {
        var t = el('span', 'ticks');
        meta.appendChild(t);
        paintTicks(row, m);
      }
    }
    if (m.starred_by && m.starred_by.indexOf(S.seat) >= 0) row.classList.add('starred');
    if (m.pinned_at) row.classList.add('pinned-msg');

    // swipe to reply (mobile touch)
    attachSwipeToReply(row, bubble, m);

    // double-tap to heart react
    if (!m.deleted_all && !bubble.dataset.xl7Dbl) {
      bubble.dataset.xl7Dbl = '1';
      var lastTap = 0;
      bubble.addEventListener('touchend', function (e) {
        if (e.target && e.target.closest && e.target.closest('a,button,video,audio,input,textarea')) return;
        var now = Date.now();
        if (now - lastTap > 40 && now - lastTap < 280) {
          lastTap = 0;
          var cur = (m.reactions || {})[String(S.seat)];
          haptic(12);
          showHeartBurst(row);
          act(m.id, 'react', cur === '❤️' ? null : '❤️');
        } else {
          lastTap = now;
        }
      }, { passive: true });
      bubble.addEventListener('dblclick', function (e) {
        if (e.target && e.target.closest && e.target.closest('a,button,video,audio,input,textarea')) return;
        var cur = (m.reactions || {})[String(S.seat)];
        showHeartBurst(row);
        act(m.id, 'react', cur === '❤️' ? null : '❤️');
      });
    }

    // long press / right click -> combined WhatsApp reaction + context popover
    var open = function (e) {
      if (e && e.type === 'contextmenu') e.preventDefault();
      haptic(14);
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

  /* ---------------- WhatsApp-style combined reaction + context menu ---------------- */
  var REACT_QUICK = ['❤️', '😂', '😮', '😢', '👍', '🔥', '🙏'];
  var REACT_MORE = [
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '🖤',
    '😍', '🥰', '😘', '😂', '🤣', '😅', '😊', '😉',
    '😎', '🥳', '😮', '🤯', '😢', '😭', '😡', '🤔',
    '👍', '👎', '👏', '🙌', '🙏', '🤝', '💪', '🔥',
    '✨', '💯', '🎉', '💔', '🌹', '☕', '👑', '⭐'
  ];

  var popEl = null;
  function wireMenu() {
    document.addEventListener('click', function (e) {
      if (popEl && !popEl.contains(e.target)) closeMenu();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && popEl) closeMenu();
    });
  }
  function closeMenu() {
    if (popEl) { popEl.remove(); popEl = null; }
  }

  function openMenu(m, row) {
    closeMenu();
    var mine = m.seat === S.seat;
    var linkUrl = (!m.deleted_all && m.kind !== 'sticker') ? extractFirstUrl(m.body) : '';
    var curReact = (m.reactions || {})[String(S.seat)];

    var wrap = el('div', 'msg-pop-wrap');
    popEl = wrap;

    // 1. Reaction pill bar directly above the menu (WhatsApp-style)
    if (!m.deleted_all) {
      var rbar = el('div', 'react-picker');
      REACT_QUICK.forEach(function (emo) {
        var b = el('button', 'rp' + (curReact === emo ? ' active' : ''), emo);
        b.type = 'button';
        b.addEventListener('click', function () {
          haptic(10);
          act(m.id, 'react', curReact === emo ? null : emo);
          closeMenu();
        });
        rbar.appendChild(b);
      });
      var plus = el('button', 'rp rp-more', '+');
      plus.type = 'button';
      plus.setAttribute('aria-label', 'تفاعلات أكتر');
      plus.addEventListener('click', function (e) {
        e.stopPropagation();
        closeMenu();
        openFullEmojiTray(m, row);
      });
      rbar.appendChild(plus);
      wrap.appendChild(rbar);
    }

    // 2. Context menu card
    var items = [];
    if (!m.deleted_all) items.push({ k: 'reply', t: 'رد', i: '↩' });
    if (linkUrl) items.push({ k: 'open_link', t: 'فتح الرابط', i: '↗', href: linkUrl });
    if (linkUrl) items.push({ k: 'copy_link', t: 'نسخ الرابط', i: '🔗', url: linkUrl });
    if (!m.deleted_all && m.body && m.kind !== 'sticker') items.push({ k: 'copy', t: 'نسخ النص', i: '⧉' });
    items.push({ k: 'star', t: (m.starred_by || []).indexOf(S.seat) >= 0 ? 'شيل النجمة' : 'نجمة', i: '★' });
    items.push({ k: 'pin', t: m.pinned_at ? 'شيل التثبيت' : 'ثبّت', i: '📌' });
    if (mine && !m.deleted_all && m.kind === 'text') items.push({ k: 'edit', t: 'تعديل', i: '✎' });
    items.push({ k: 'hide', t: 'امسح عندي', i: '⌫' });
    if (mine && !m.deleted_all) items.push({ k: 'delete_all', t: 'امسح للطرفين', i: '✕', danger: true });

    var menu = el('div', 'ctx-menu');
    items.forEach(function (it) {
      if (it.k === 'open_link') {
        var a = el('a', 'ctx-item', '<i>' + it.i + '</i><span>' + it.t + '</span>');
        a.href = it.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.addEventListener('click', function () { closeMenu(); });
        menu.appendChild(a);
        return;
      }
      var b = el('button', 'ctx-item' + (it.danger ? ' danger' : ''), '<i>' + it.i + '</i><span>' + it.t + '</span>');
      b.type = 'button';
      b.addEventListener('click', function () { closeMenu(); run(it.k, m, row, it.url); });
      menu.appendChild(b);
    });
    wrap.appendChild(menu);

    // Subtle scrim for focus
    var scrim = el('div', 'pop-scrim');
    scrim.addEventListener('click', closeMenu);
    wrap.insertBefore(scrim, wrap.firstChild);

    document.body.appendChild(wrap);

    // Smart positioning inside viewport
    var r = row.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var rbarH = m.deleted_all ? 0 : 52;
    var menuW = Math.min(200, vw - 24);
    menu.style.width = menuW + 'px';
    var menuH = menu.offsetHeight || 220;
    var totalH = rbarH + menuH + 10;

    var left = r.left;
    if (left + menuW > vw - 12) left = vw - menuW - 12;
    if (left < 12) left = 12;
    var top = r.top - rbarH - 8;
    if (top + totalH > vh - 16) top = Math.max(16, vh - totalH - 16);
    if (top < 16) top = 16;

    var rbarEl = wrap.querySelector('.react-picker');
    if (rbarEl) {
      var rw = rbarEl.offsetWidth || 290;
      var rLeft = Math.max(10, Math.min(vw - rw - 10, r.left + r.width / 2 - rw / 2));
      rbarEl.style.left = rLeft + 'px';
      rbarEl.style.top = top + 'px';
    }
    menu.style.left = left + 'px';
    menu.style.top = (top + rbarH + (rbarH ? 6 : 0)) + 'px';
  }

  function openFullEmojiTray(m, row) {
    var curReact = (m.reactions || {})[String(S.seat)];
    var w = el('div', 'confirm-wrap');
    var card = el('div', 'confirm-card emoji-tray-card');
    var head = el('div', 'emoji-tray-head');
    head.innerHTML = '<b>اختار تفاعل</b>';
    var x = el('button', 'icon-btn', '✕');
    x.type = 'button';
    x.addEventListener('click', function () { w.remove(); });
    head.appendChild(x);
    card.appendChild(head);

    var grid = el('div', 'emoji-tray-grid');
    REACT_MORE.forEach(function (emo) {
      var b = el('button', 'et-btn' + (curReact === emo ? ' active' : ''), emo);
      b.type = 'button';
      b.addEventListener('click', function () {
        haptic(10);
        act(m.id, 'react', curReact === emo ? null : emo);
        w.remove();
      });
      grid.appendChild(b);
    });
    card.appendChild(grid);
    w.appendChild(card);
    w.addEventListener('click', function (e) { if (e.target === w) w.remove(); });
    document.body.appendChild(w);
  }

  function run(k, m, row, extraUrl) {
    if (k === 'reply') { setReply(m); return; }
    if (k === 'copy_link' && extraUrl) {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(extraUrl).then(function () { toast('اتنسخ الرابط'); }, function () { toast('مش قادر أنسخ'); });
      else toast('النسخ مش متاح على المتصفح ده');
      return;
    }
    if (k === 'copy') {
      var txt = m.body || '';
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('اتنسخت'); }, function () { toast('مش قادر أنسخ'); });
      else toast('النسخ مش متاح على المتصفح ده');
      return;
    }
    if (k === 'edit') { startEdit(m); return; }
    if (k === 'delete_all') { confirmDelete(m); return; }
    act(m.id, k);
  }

  function confirmDelete(m) {
    glassConfirm('تمسح الرسالة دي للطرفين؟', 'امسح').then(function (ok) {
      if (ok) act(m.id, 'delete_all');
    });
  }

  /* ---------------- reply / edit ---------------- */
  function setReply(m) {
    replyTo = m;
    editing = null;
    var bar = $('reply-bar');
    var who = m.seat === S.seat ? 'نفسك' : (m.author_name || 'الطرف التاني');
    bar.innerHTML = '<div class="rb-main"><b>↩ ' + esc(who) + '</b><span>' + esc(msgSummary(m).slice(0, 75)) + '</span></div>';
    var x = el('button', 'rb-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'إلغاء الرد');
    x.addEventListener('click', clearReply);
    bar.appendChild(x);
    bar.classList.remove('hidden');
    var input = $('msg-input');
    if (input) input.focus();
    var send = $('btn-send');
    if (send) send.classList.add('armed');
  }
  function clearReply() {
    replyTo = null;
    var bar = $('reply-bar');
    if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
    var send = $('btn-send');
    if (send) send.classList.remove('armed');
  }
  M.setReply = setReply;
  M.replyTarget = function () { return replyTo; };
  M.editing = function () { return editing; };
  M.clearReply = clearReply;

  function startEdit(m) {
    editing = m;
    replyTo = null;
    var bar = $('reply-bar');
    bar.innerHTML = '<div class="rb-main"><b>✎ تعديل الرسالة</b><span>' + esc(String(m.body || '').slice(0, 70)) + '</span></div>';
    var x = el('button', 'rb-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'إلغاء التعديل');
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

  function wireComposerModes() {}

  /* ---------------- jump to latest ---------------- */
  function wireJump() {
    var box = $('messages');
    var btn = $('jump-btn');
    box.addEventListener('scroll', function () {
      var d = box.scrollHeight - box.scrollTop - box.clientHeight;
      var nowBottom = d < 60;
      if (nowBottom !== atBottom) {
        atBottom = nowBottom;
        if (btn) btn.classList.toggle('hidden', atBottom);
        if (atBottom) markRead();
      }
    }, { passive: true });
    if (btn) btn.addEventListener('click', function () { scrollLatest(); });
  }
  function watchScroll() {
    var box = $('messages');
    atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  }
  function scrollLatest() {
    if (window.__xl7JumpUntil && Date.now() < window.__xl7JumpUntil) return;
    var box = $('messages');
    box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    markRead();
  }
  M.scrollLatest = scrollLatest;
  M.atBottom = function () { return atBottom; };

  function jumpTo(id) {
    var box = $('messages');
    if (!box) return;
    var row = box.querySelector('.row[data-id="' + id + '"]');
    if (!row) { toast('الرسالة دي مش في التحميل الحالي'); return; }
    window.__xl7JumpUntil = Date.now() + 2200;
    var place = function () {
      var rb = row.getBoundingClientRect();
      var bb = box.getBoundingClientRect();
      var target = box.scrollTop + (rb.top - bb.top) - (bb.height / 2 - rb.height / 2);
      var max = box.scrollHeight - box.clientHeight;
      box.scrollTop = Math.max(0, Math.min(target, max));
    };
    box.style.setProperty('scroll-behavior', 'auto', 'important');
    place();
    setTimeout(place, 90);
    setTimeout(place, 340);
    setTimeout(function () { box.style.removeProperty('scroll-behavior'); window.__xl7JumpUntil = 0; }, 1600);
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
    setTimeout(function () { row.classList.remove('flash'); }, 2200);
  }

  M.jumpTo = jumpTo;

  /* ---------------- unread divider + pinned bar ---------------- */
  M.afterRender = function () {
    var box = $('messages');
    var cache = window.XL7.msgCache || [];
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
      esc(msgSummary(m).slice(0, 80)) + '</span>';
    main.addEventListener('click', function () { jumpTo(m.id); });
    bar.appendChild(main);
    var x = el('button', 'pb-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'إلغاء التثبيت');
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
      t = setTimeout(function () { doSearch(q); }, 280);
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

  var searchSeq = 0;
  async function doSearch(q) {
    var mySeq = ++searchSeq;
    var out = $('search-results');
    var r = await S.sb.rpc('search_msgs', { p_q: q, p_limit: 40 });
    if (mySeq !== searchSeq) return;
    if (r.error) { out.innerHTML = '<p class="sr-empty">البحث مش شغال دلوقتي</p>'; return; }
    var rows = (r.data || []).filter(function (m) {
      return !Array.isArray(m.hidden_for) || m.hidden_for.indexOf(S.seat) < 0;
    });
    if (!rows.length) { out.innerHTML = '<p class="sr-empty">مفيش نتائج</p>'; return; }
    out.innerHTML = '';
    var __i = 0;
    var renderChunk = function () {
      var __slice = rows.slice(__i, __i + 30);
      __i += 30;
      __slice.forEach(function (m) {
      var b = el('button', 'sr-item');
      b.type = 'button';
      var when = new Date(m.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
      var body = msgSummary(m);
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
      frag.appendChild(b);
    });
    out.appendChild(frag);
  }

  /* ---------------- WhatsApp-style Sticker Packs ---------------- */
  function bubbleSticker(bg, fg, text, sub, fs) {
    return '<rect x="6" y="18" width="88" height="62" rx="22" fill="' + bg + '"/>' +
      '<path d="M26 78l-6 14 20-12z" fill="' + bg + '"/>' +
      '<text x="50" y="' + (sub ? 48 : 56) + '" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-weight="800" font-size="' + (fs || 18) + '" fill="' + fg + '">' + text + '</text>' +
      (sub ? '<text x="50" y="67" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-weight="600" font-size="11" fill="' + fg + '" opacity=".82">' + sub + '</text>' : '');
  }

  /* no ready-made stickers: every sticker here is one he makes himself */
  function faceSticker(bg, fg, eyes, mouth) {
    var e = eyes === 'happy' ? '<path d="M33 42q5-7 10 0" stroke="' + fg + '" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M57 42q5-7 10 0" stroke="' + fg + '" stroke-width="4" fill="none" stroke-linecap="round"/>'
      : eyes === 'closed' ? '<path d="M33 44h10M57 44h10" stroke="' + fg + '" stroke-width="4" stroke-linecap="round"/>'
      : eyes === 'wink' ? '<circle cx="38" cy="43" r="4.6" fill="' + fg + '"/><path d="M57 44h10" stroke="' + fg + '" stroke-width="4" stroke-linecap="round"/>'
      : '<circle cx="38" cy="43" r="5" fill="' + fg + '"/><circle cx="62" cy="43" r="5" fill="' + fg + '"/>';
    var m = mouth === 'smile' ? '<path d="M34 60q16 16 32 0" stroke="' + fg + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
      : mouth === 'laugh' ? '<path d="M31 57q19 25 38 0z" fill="' + fg + '"/>'
      : mouth === 'sad' ? '<path d="M34 70q16-14 32 0" stroke="' + fg + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
      : mouth === 'flat' ? '<path d="M36 64h28" stroke="' + fg + '" stroke-width="4.5" stroke-linecap="round"/>'
      : '<ellipse cx="50" cy="64" rx="7" ry="8" fill="' + fg + '"/>';
    return '<circle cx="50" cy="50" r="42" fill="' + bg + '"/>' + e + m;
  }
  function iconSticker(paths, bg) {
    return (bg ? '<circle cx="50" cy="50" r="42" fill="' + bg + '"/>' : '') + paths;
  }
  var GOLD = '#e2bf7a', GOLD_D = '#c9a25a', INK = '#31261a', CREAM = '#f6efe2', ROSE = '#d98a8a', SKY = '#8ab6d9', MINT = '#9fd3b5';
  var PACKS = [{
    id: 'base',
    name: 'أساسي',
    icon: '★',
    items: [
      { id: 'b1', name: 'ابتسامة', svg: faceSticker(GOLD, INK, 'open', 'smile') },
      { id: 'b2', name: 'ضحك', svg: faceSticker(GOLD, INK, 'happy', 'laugh') },
      { id: 'b3', name: 'غمزة', svg: faceSticker(CREAM, INK, 'wink', 'smile') },
      { id: 'b4', name: 'حب', svg: faceSticker(ROSE, '#4a1f1f', 'happy', 'smile') + '<path d="M50 22c4-6 13-4 13 3 0 6-13 14-13 14s-13-8-13-14c0-7 9-9 13-3z" fill="' + CREAM + '"/>' },
      { id: 'b5', name: 'زعل', svg: faceSticker(CREAM, INK, 'closed', 'sad') },
      { id: 'b6', name: 'غضب', svg: faceSticker(ROSE, '#4a1f1f', 'open', 'flat') + '<path d="M28 26l14 8M72 26l-14 8" stroke="#4a1f1f" stroke-width="4" stroke-linecap="round"/>' },
      { id: 'b7', name: 'كوول', svg: '<circle cx="50" cy="50" r="42" fill="' + SKY + '"/><rect x="24" y="38" width="24" height="13" rx="4" fill="' + INK + '"/><rect x="52" y="38" width="24" height="13" rx="4" fill="' + INK + '"/><path d="M48 43h4" stroke="' + INK + '" stroke-width="3"/><path d="M36 64q14 10 28 0" stroke="' + INK + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>' },
      { id: 'b8', name: 'نعسان', svg: faceSticker(CREAM, INK, 'closed', 'o') + '<text x="74" y="26" font-family="system-ui" font-size="15" font-weight="700" fill="' + INK + '">z</text>' },
      { id: 'b9', name: 'متفاجئ', svg: faceSticker(GOLD, INK, 'open', 'o') },
      { id: 'b10', name: 'بكاء', svg: faceSticker(SKY, '#1f3446', 'closed', 'sad') + '<path d="M40 52q-3 10 0 14M60 52q3 10 0 14" stroke="' + CREAM + '" stroke-width="4" stroke-linecap="round" fill="none"/>' },
      { id: 'b11', name: 'خجل', svg: faceSticker(ROSE, '#4a1f1f', 'happy', 'smile') + '<circle cx="30" cy="58" r="6" fill="' + CREAM + '" opacity=".55"/><circle cx="70" cy="58" r="6" fill="' + CREAM + '" opacity=".55"/>' },
      { id: 'b12', name: 'فكر', svg: faceSticker(CREAM, INK, 'open', 'flat') + '<circle cx="76" cy="24" r="9" fill="' + GOLD + '"/><circle cx="86" cy="12" r="4" fill="' + GOLD_D + '"/>' },
      { id: 'b13', name: 'تمام', svg: faceSticker(MINT, '#1f4634', 'happy', 'smile') },
      { id: 'b14', name: 'قلب', svg: iconSticker('<path d="M50 78C30 62 16 50 16 36c0-10 8-17 18-17 7 0 13 4 16 9 3-5 9-9 16-9 10 0 18 7 18 17 0 14-14 26-34 42z" fill="' + ROSE + '"/>') },
      { id: 'b15', name: 'نجمة', svg: iconSticker('<path d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="' + GOLD + '"/>') },
      { id: 'b16', name: 'شعلة', svg: iconSticker('<path d="M50 10c12 16 22 24 22 38 0 15-10 26-22 26S28 63 28 48c0-8 4-14 10-22 2 8 6 12 10 14 0-10 0-20 2-30z" fill="#e08a3c"/>') },
      { id: 'b17', name: 'إعجاب', svg: iconSticker('<path d="M34 46h-8a4 4 0 00-4 4v24a4 4 0 004 4h8z" fill="' + GOLD_D + '"/><path d="M38 46l14-26c6 0 10 5 10 11l-2 11h16c6 0 10 5 9 11l-5 20c-1 4-4 6-8 6H38z" fill="' + GOLD + '"/>') },
      { id: 'b18', name: 'تصفيق', svg: iconSticker('<path d="M36 62c-6-8-6-18 0-24 4-4 9-3 12 1 2-8 9-12 15-8 5 3 6 9 4 14 5-2 10 1 11 6 2 8-4 17-13 22-10 6-22 4-29-11z" fill="' + CREAM + '"/><path d="M30 34l-8-8M66 26l6-9M78 40l10-3" stroke="' + GOLD + '" stroke-width="4" stroke-linecap="round"/>') },
      { id: 'b19', name: 'سلام', svg: iconSticker('<path d="M40 30v26M50 26v30M60 30v26" stroke="' + CREAM + '" stroke-width="7" stroke-linecap="round"/><path d="M34 52c0 16 7 26 18 26s18-10 18-26" fill="' + GOLD + '"/>') },
      { id: 'b20', name: 'قمر', svg: iconSticker('<path d="M62 16a34 34 0 100 68 28 28 0 010-68z" fill="' + GOLD + '"/>') },
      { id: 'b21', name: 'قهوة', svg: iconSticker('<path d="M26 40h40v22a18 18 0 01-18 18h-4a18 18 0 01-18-18z" fill="' + CREAM + '"/><path d="M66 44h8a8 8 0 010 16h-8" stroke="' + CREAM + '" stroke-width="5" fill="none"/><path d="M38 30q4-6 0-12M52 30q4-6 0-12" stroke="' + GOLD + '" stroke-width="4" fill="none" stroke-linecap="round"/>') },
      { id: 'b22', name: 'وردة', svg: iconSticker('<circle cx="50" cy="40" r="14" fill="' + ROSE + '"/><circle cx="50" cy="40" r="6" fill="' + CREAM + '"/><path d="M50 54v30M50 66c-8 0-14-4-16-10 8-2 14 2 16 10zM50 72c8 0 14-4 16-10-8-2-14 2-16 10z" fill="' + MINT + '"/>') },
      { id: 'b23', name: 'بريق', svg: iconSticker('<path d="M50 14l7 20 20 7-20 7-7 20-7-20-20-7 20-7z" fill="' + GOLD + '"/><path d="M74 60l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="' + CREAM + '"/>') },
      { id: 'b24', name: 'صح', svg: iconSticker('<path d="M22 52l18 18 38-38" stroke="' + MINT + '" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>') },
      { id: 'b25', name: 'شكراً', svg: faceSticker(GOLD_D, CREAM, 'happy', 'smile') },
      { id: 'b26', name: 'ورق', svg: iconSticker('<rect x="26" y="18" width="48" height="64" rx="6" fill="' + CREAM + '"/><path d="M36 34h28M36 46h28M36 58h18" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>') }
    ]
  }];


  function builtinAsStorePacks() {
    return PACKS.map(function (p) {
      return {
        id: 'bi-' + p.id,
        name: p.name,
        icon: p.icon,
        kind: 'builtin',
        mine: false,
        items: p.items.map(function (it) {
          return { id: it.id, name: it.name, body: it.id, _pack: p.name };
        })
      };
    });
  }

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

  /* ---------- server + local merged sticker store ---------- */
  var stCache = null;
  var stPerms = { owner: false, seat: null };
  var stMarks = { recent: [], favs: [] };
  var stQuery = '';
  var stTab = 'all';

  function mergeLocalMarks(serverMarks) {
    var lr = loadJson(LOCAL_REC_KEY, []);
    var lf = loadJson(LOCAL_FAV_KEY, []);
    var rec = [];
    (lr || []).concat((serverMarks && serverMarks.recent) || []).forEach(function (id) {
      if (id && rec.indexOf(id) < 0) rec.push(id);
    });
    var favs = [];
    (lf || []).concat((serverMarks && serverMarks.favs) || []).forEach(function (id) {
      if (id && favs.indexOf(id) < 0) favs.push(id);
    });
    return { recent: rec.slice(0, 24), favs: favs };
  }

  async function loadStickers(force) {
    if (stCache && !force) return stCache;
    var serverPacks = [];
    var serverMarks = { recent: [], favs: [] };
    try {
      var r = await S.sb.rpc('stickers_all');
      if (Array.isArray(r.data)) serverPacks = r.data;
    } catch (e) {}
    try {
      var m = await S.sb.rpc('sticker_marks');
      if (m.data && typeof m.data === 'object') serverMarks = m.data;
    } catch (e) {}

    // Merge rich built-in packs + server custom/imported packs cleanly (avoid duplicates)
    var seenBuiltin = {};
    var customPacks = [];
    serverPacks.forEach(function (p) {
      if (p.kind === 'builtin') {
        // Keep any server builtin items not already in our richer packs
        (p.items || []).forEach(function (it) { if (it.body) seenBuiltin[it.body] = it.id; });
      } else {
        customPacks.push(p);
      }
    });
    var bi = builtinAsStorePacks();
    bi.forEach(function (p) {
      p.items.forEach(function (it) {
        if (seenBuiltin[it.body]) it._serverId = seenBuiltin[it.body];
      });
    });
    stCache = customPacks.concat(bi);
    stMarks = mergeLocalMarks(serverMarks);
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
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id || all[i]._serverId === id || all[i].body === id) return all[i];
    }
    return null;
  }
  function isFav(s) {
    var id = typeof s === 'string' ? s : (s.id || s.body);
    var sid = typeof s === 'object' ? s._serverId : null;
    return stMarks.favs.indexOf(id) >= 0 || (sid && stMarks.favs.indexOf(sid) >= 0);
  }

  function fillCell(cell, s) {
    cell.innerHTML = '';
    if (s.body) {
      var node = stickerNode(s.body);
      if (node) { cell.appendChild(node.firstChild); return; }
    }
    var img = new Image();
    img.alt = s.name || '';
    img.className = 'st-img';
    img.loading = 'lazy';
    cell.appendChild(img);
    if (s.path) app().signedUrl(s.path).then(function (u) { if (u) img.src = u; });
    else if (s.url) img.src = s.url;
  }

  function stRow(title, list, opts) {
    opts = opts || {};
    if (!list.length && !opts.always) return null;
    var wrap = el('div', 'st-block');
    var head = el('div', 'st-pack-name');
    var label = document.createElement('span');
    label.textContent = title;
    head.appendChild(label);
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
      var fav = isFav(s);
      var cell = el('button', 'st-cell' + (fav ? ' fav' : ''));
      cell.type = 'button';
      cell.title = s.name || '';
      fillCell(cell, s);
      if (fav) {
        var star = el('span', 'st-fav-dot', '★');
        cell.appendChild(star);
      }
      if (opts.pack && !opts.mine && opts.pack.kind !== 'builtin') {
        var take = el('button', 'st-take', '+');
        take.type = 'button';
        take.setAttribute('aria-label', 'خدها عندك');
        take.title = 'خدها عندك';
        take.addEventListener('click', function (e) { e.stopPropagation(); copySticker(s); });
        cell.appendChild(take);
      }
      cell.addEventListener('click', function () {
        haptic(8);
        sendSticker(s);
      });
      var hold = null;
      cell.addEventListener('touchstart', function () {
        hold = setTimeout(function () { haptic(12); toggleFav(s); }, 520);
      }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) {
        cell.addEventListener(ev, function () { clearTimeout(hold); }, { passive: true });
      });
      cell.addEventListener('contextmenu', function (e) { e.preventDefault(); toggleFav(s); });
      g.appendChild(cell);
    });
    wrap.appendChild(g);
    return wrap;
  }

  async function copySticker(s) {
    var r = await S.sb.rpc('sticker_copy', { p_id: s.id });
    if (r.error || !r.data || !r.data.ok) { toast('مش قادر آخدها دلوقتي'); return; }
    toast(r.data.already ? 'دي بتاعتك أصلاً' : 'اتضافت عندك');
    haptic(8);
    await loadStickers(true);
    var body = $('sticker-body');
    if (body) M.buildStickers(body);
  }

  async function toggleFav(s) {
    var key = s._serverId || s.id;
    var on = !isFav(s);
    var lf = loadJson(LOCAL_FAV_KEY, []);
    if (on) {
      if (lf.indexOf(key) < 0) lf.unshift(key);
    } else {
      lf = lf.filter(function (x) { return x !== key && x !== s.id && x !== s._serverId; });
    }
    saveJson(LOCAL_FAV_KEY, lf);
    stMarks.favs = lf.slice();
    if (s._serverId || (typeof s.id === 'string' && s.id.indexOf('bi-') !== 0 && s.id.indexOf('.') < 0)) {
      try { await S.sb.rpc('sticker_fav', { p_id: s._serverId || s.id, p_on: on }); } catch (e) {}
    }
    toast(on ? 'اتضاف للمفضلة ★' : 'اتشال من المفضلة');
    var body = $('sticker-body');
    if (body) renderStickerBody(body);
  }

  function recordRecent(s) {
    var key = s._serverId || s.id;
    var lr = loadJson(LOCAL_REC_KEY, []);
    lr = [key].concat(lr.filter(function (x) { return x !== key; })).slice(0, 24);
    saveJson(LOCAL_REC_KEY, lr);
    stMarks.recent = lr.slice();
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
    if (body) renderStickerBody(body);
    toast('الباك اتحذف');
  }

  M.buildStickers = async function (body) {
    if (!body) return;
    body.innerHTML = '<div class="st-loading">جارٍ التحميل…</div>';
    try {
      var pr = await S.sb.rpc('sticker_perms');
      if (pr && pr.data) stPerms = { owner: !!pr.data.owner, seat: pr.data.seat };
    } catch (e) { /* ignore */ }
    await loadStickers(true);
    body.innerHTML = '';

    // WhatsApp-style top category/pack tab bar
    var tabs = el('div', 'st-tabs');
    var tabDefs = [
      { id: 'all', label: 'الكل' },
      { id: 'recent', label: 'الأخيرة' },
      { id: 'favs', label: 'المفضلة' },
      { id: 'mine', label: 'بتوعي' }
    ];
    (stCache || []).forEach(function (p) {
      if (p.icon) tabDefs.push({ id: 'pack:' + p.id, label: p.icon, title: p.name });
    });
    tabDefs.forEach(function (t) {
      var b = el('button', 'st-tab' + (stTab === t.id ? ' active' : ''));
      b.type = 'button';
      b.textContent = t.label;
      if (t.title) b.title = t.title;
      b.addEventListener('click', function () {
        stTab = t.id;
        tabs.querySelectorAll('.st-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        renderStickerBody(body);
      });
      tabs.appendChild(b);
    });
    body.appendChild(tabs);

    // Quick search bar + sticker studio CTA row
    var bar = el('div', 'st-top-bar');
    var search = el('input', 'st-search');
    search.type = 'search';
    search.placeholder = 'دوّر على ستيكر أو كلمة…';
    search.value = stQuery;
    var stSearchT = null;
    search.addEventListener('input', function () {
      clearTimeout(stSearchT);
      stSearchT = setTimeout(function () {
        stQuery = search.value.trim();
        renderStickerBody(body);
      }, 120);
    });
    var mkBtn = el('button', 'st-make-btn', '+ اصنع');
    if (!stPerms.owner) mkBtn.classList.add('hidden');
    mkBtn.type = 'button';
    mkBtn.addEventListener('click', pickForMaker);
    bar.appendChild(search);
    bar.appendChild(mkBtn);
    body.appendChild(bar);

    renderStickerBody(body);
  };

  function renderStickerBody(body) {
    Array.prototype.slice.call(body.querySelectorAll('.st-block, .st-tools, .sr-empty, .st-hint')).forEach(function (n) { n.remove(); });
    var q = stQuery.toLowerCase();

    var addHint = function () {
      body.appendChild(el('p', 'st-hint', 'دوسة مطوّلة على أي ستيكر تضيفه للمفضلة ★'));
    };

    if (q) {
      var hits = [];
      (stCache || []).forEach(function (p) {
        (p.items || []).forEach(function (s) {
          if ((s.name || '').toLowerCase().indexOf(q) >= 0 || (p.name || '').toLowerCase().indexOf(q) >= 0) {
            hits.push(s);
          }
        });
      });
      if (hits.length) body.appendChild(stRow('النتائج (' + hits.length + ')', hits));
      else body.appendChild(el('p', 'sr-empty', 'مفيش ستيكر بالاسم ده'));
      return;
    }

    if (stTab === 'recent') {
      var recs = (stMarks.recent || []).map(stById).filter(Boolean);
      if (recs.length) body.appendChild(stRow('الأحدث استخداماً', recs));
      else body.appendChild(el('p', 'sr-empty', 'لسه مبعتتش ستيكرات'));
      return;
    }

    if (stTab === 'favs') {
      var favs = (stMarks.favs || []).map(stById).filter(Boolean);
      if (favs.length) body.appendChild(stRow('المفضلة ★', favs));
      else body.appendChild(el('p', 'sr-empty', 'اضغط مطوّل على أي ستيكر عشان تضيفه للمفضلة'));
      return;
    }

    if (stTab === 'mine') {
      var minePacks = (stCache || []).filter(function (p) { return p.kind !== 'builtin'; });
      if (minePacks.length) {
        minePacks.forEach(function (p) {
          var row = stRow(p.name, p.items || [], { mine: p.mine, pack: p });
          if (row) body.appendChild(row);
        });
      } else {
        body.appendChild(el('p', 'sr-empty', 'اصنع ستيكر من أي صورة أو ضيف باك من لينك'));
      }
      if (!stPerms.owner) {
        body.appendChild(el('p', 'st-hint', 'الستيكرات هنا من صاحبك. تقدر تاخد أي واحدة عندك بالزرار + وتستخدمها عادي.'));
        return;
      }
      var tOnly = el('div', 'st-tools');
      var mk1 = el('button', 'btn primary wide', 'استوديو الستيكرز (من صورة)');
      mk1.type = 'button';
      mk1.addEventListener('click', pickForMaker);
      var add1 = el('button', 'btn ghost wide', 'ضيف باك من لينك JSON');
      add1.type = 'button';
      add1.addEventListener('click', addPackFromLink);
      tOnly.appendChild(mk1);
      tOnly.appendChild(add1);
      body.appendChild(tOnly);
      return;
    }

    if (stTab.indexOf('pack:') === 0) {
      var pid = stTab.slice(5);
      var found = (stCache || []).filter(function (p) { return p.id === pid; })[0];
      if (found) {
        var prow = stRow(found.name, found.items || [], { mine: found.mine && found.kind !== 'builtin', pack: found });
        if (prow) body.appendChild(prow);
      }
      addHint();
      return;
    }

    // All tab
    var recents = (stMarks.recent || []).map(stById).filter(Boolean).slice(0, 8);
    if (recents.length) body.appendChild(stRow('الأحدث', recents));
    var fList = (stMarks.favs || []).map(stById).filter(Boolean).slice(0, 8);
    if (fList.length) body.appendChild(stRow('المفضلة ★', fList));

    (stCache || []).forEach(function (p) {
      var row = stRow((p.icon ? p.icon + ' ' : '') + p.name, p.items || [], { mine: p.mine && p.kind !== 'builtin', pack: p });
      if (row) body.appendChild(row);
    });

    addHint();

    if (!stPerms.owner) {
      body.appendChild(el('p', 'st-hint', 'الستيكرات هنا من صاحبك. تقدر تاخد أي واحدة عندك بالزرار + وتستخدمها عادي.'));
      return;
    }
    var tools = el('div', 'st-tools');
    var mk = el('button', 'btn primary wide', 'اصنع ستيكر من صورة');
    mk.type = 'button';
    mk.addEventListener('click', pickForMaker);
    var add = el('button', 'btn ghost wide', 'ضيف باك من لينك');
    add.type = 'button';
    add.addEventListener('click', addPackFromLink);
    tools.appendChild(mk);
    tools.appendChild(add);
    body.appendChild(tools);
  }

  /* ---------- WhatsApp-Style Sticker Studio (shape, cutout, border, text!) ---------- */
  function pickForMaker() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      inp.remove();
      if (!f) return;
      openStickerStudio(f);
    });
    inp.click();
  }

  function openStickerStudio(file) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onerror = function () {
      URL.revokeObjectURL(url);
      toast('مش قادر أفتح الصورة');
    };
    img.onload = function () {
      var state = {
        cutout: true,
        tol: 48,
        shape: 'rounded', // 'full' | 'rounded' | 'circle' | 'heart'
        border: true,
        text: '',
        textColor: '#ffffff',
        textPos: 'bottom',
        name: 'ستيكر',
        tool: 'none',      // 'none' | 'pen' | 'erase' | 'crop'
        strokes: [],       // {mode:'pen'|'erase', color, size, pts:[[x,y],…]}
        crop: null,        // {sx,sy,sw,sh} in image pixels
        packName: ''
      };
      try { window.__st = state; } catch (e) {}

      var w = el('div', 'confirm-wrap studio-wrap');
      var card = el('div', 'confirm-card studio-card');
      card.innerHTML =
        '<div class="studio-head"><b>استوديو الستيكرز</b><button type="button" class="icon-btn" id="st-x" aria-label="إغلاق">✕</button></div>' +
        '<div class="studio-preview"><canvas id="st-canvas" width="512" height="512"></canvas>' +
          '<canvas id="st-overlay" width="512" height="512"></canvas></div>' +
        '<div class="studio-controls">' +
          '<div class="studio-row" id="st-shapes">' +
            '<button type="button" class="st-chip" data-shape="full">كامل</button>' +
            '<button type="button" class="st-chip active" data-shape="rounded">مدوّر</button>' +
            '<button type="button" class="st-chip" data-shape="circle">دائرة</button>' +
            '<button type="button" class="st-chip" data-shape="heart">قلب</button>' +
          '</div>' +
          '<div class="studio-row">' +
            '<label class="st-toggle"><input type="checkbox" id="st-cut" checked><span>شيل الخلفية</span></label>' +
            '<label class="st-toggle"><input type="checkbox" id="st-brd" checked><span>إطار أبيض</span></label>' +
          '</div>' +
          '<div class="studio-slider" id="st-tol-row"><span>حساسية القص</span><input type="range" id="st-tol" min="15" max="110" value="48"></div>' +
          '<div class="studio-row" id="st-tools-row">' +
            '<button type="button" class="st-chip" data-tool="crop">قص</button>' +
            '<button type="button" class="st-chip" data-tool="pen">قلم</button>' +
            '<button type="button" class="st-chip" data-tool="erase">مسّاحة</button>' +
            '<button type="button" class="st-chip" id="st-undo">تراجع</button>' +
            '<button type="button" class="st-chip" id="st-reset-crop">الصورة كاملة</button>' +
          '</div>' +
          '<input type="text" class="dialog-input st-cap-inp" id="st-text" maxlength="28" placeholder="اكتب جملة على الستيكر (اختياري)…">' +
          '<input type="text" class="dialog-input" id="st-pack" maxlength="20" placeholder="اسم الباك (اختياري — سيبه فاضي للباك الأساسي)…">' +
          '<div class="studio-row" id="st-colors">' +
            '<button type="button" class="st-col active" data-col="#ffffff" style="background:#ffffff"></button>' +
            '<button type="button" class="st-col" data-col="#ffd166" style="background:#ffd166"></button>' +
            '<button type="button" class="st-col" data-col="#ff5c77" style="background:#ff5c77"></button>' +
            '<button type="button" class="st-col" data-col="#2ec4b6" style="background:#2ec4b6"></button>' +
            '<button type="button" class="st-col" data-col="#111111" style="background:#111111"></button>' +
            '<button type="button" class="st-chip active" id="st-pos">تحت</button>' +
          '</div>' +
        '</div>' +
        '<div class="confirm-row">' +
          '<button type="button" class="btn ghost" id="st-cancel">إلغاء</button>' +
          '<button type="button" class="btn primary" id="st-save">حفظ وإرسال</button>' +
        '</div>';

      w.appendChild(card);
      document.body.appendChild(w);

      var cv = card.querySelector('#st-canvas');
      var ctx = cv.getContext('2d');

      function applyShapePath(c, size, pad) {
        c.beginPath();
        if (state.shape === 'circle') {
          c.arc(size / 2, size / 2, (size - pad * 2) / 2, 0, Math.PI * 2);
        } else if (state.shape === 'heart') {
          var s = size - pad * 2;
          var cx = size / 2, topY = pad + s * 0.28;
          c.moveTo(cx, pad + s * 0.94);
          c.bezierCurveTo(pad, pad + s * 0.65, pad, pad + s * 0.08, cx, topY);
          c.bezierCurveTo(size - pad, pad + s * 0.08, size - pad, pad + s * 0.65, cx, pad + s * 0.94);
        } else if (state.shape === 'rounded') {
          var r = 82, x = pad, y = pad, wh = size - pad * 2;
          c.moveTo(x + r, y);
          c.arcTo(x + wh, y, x + wh, y + wh, r);
          c.arcTo(x + wh, y + wh, x, y + wh, r);
          c.arcTo(x, y + wh, x, y, r);
          c.arcTo(x, y, x + wh, y, r);
        } else {
          c.rect(pad, pad, size - pad * 2, size - pad * 2);
        }
        c.closePath();
      }

      function renderPreview() {
        var size = 512, pad = 28;
        ctx.clearRect(0, 0, size, size);

        // Draw fitted image onto temp canvas so cutout works cleanly
        var tmp = document.createElement('canvas');
        tmp.width = size; tmp.height = size;
        var tx = tmp.getContext('2d');

        var inner = size - pad * 2;
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        var crop = state.crop || { sx: 0, sy: 0, sw: iw, sh: ih };
        var sc = Math.min(inner / crop.sw, inner / crop.sh);
        var dw = Math.round(crop.sw * sc), dh = Math.round(crop.sh * sc);
        var dx = Math.round((size - dw) / 2), dy = Math.round((size - dh) / 2);

        tx.save();
        if (state.shape !== 'full') {
          applyShapePath(tx, size, pad);
          tx.clip();
        }
        tx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, dw, dh);
        tx.restore();

        if (state.cutout) {
          var data = tx.getImageData(0, 0, size, size);
          var px = data.data;
          var corners = [
            (dy * size + dx) * 4,
            (dy * size + Math.min(size - 1, dx + dw - 1)) * 4,
            (Math.min(size - 1, dy + dh - 1) * size + dx) * 4,
            (Math.min(size - 1, dy + dh - 1) * size + Math.min(size - 1, dx + dw - 1)) * 4
          ];
          var br = 0, bg = 0, bb = 0, cnt = 0;
          corners.forEach(function (o) {
            if (px[o + 3] > 20) { br += px[o]; bg += px[o + 1]; bb += px[o + 2]; cnt++; }
          });
          if (cnt > 0) {
            br /= cnt; bg /= cnt; bb /= cnt;
            var tol = state.tol;
            var seen = new Uint8Array(size * size);
            var stack = [];
            for (var i = 0; i < size; i += 1) { stack.push(i, 0); stack.push(i, size - 1); }
            for (var j = 0; j < size; j += 1) { stack.push(0, j); stack.push(size - 1, j); }
            while (stack.length) {
              var jj = stack.pop(), ii = stack.pop();
              if (ii < 0 || jj < 0 || ii >= size || jj >= size) continue;
              var k = jj * size + ii;
              if (seen[k]) continue;
              var o = k * 4;
              if (px[o + 3] < 20) {
                seen[k] = 1;
                stack.push(ii + 1, jj, ii - 1, jj, ii, jj + 1, ii, jj - 1);
                continue;
              }
              var d = Math.abs(px[o] - br) + Math.abs(px[o + 1] - bg) + Math.abs(px[o + 2] - bb);
              if (d > tol) continue;
              seen[k] = 1;
              px[o + 3] = 0;
              stack.push(ii + 1, jj, ii - 1, jj, ii, jj + 1, ii, jj - 1);
            }
            tx.putImageData(data, 0, 0);
          }
        }

        // Classic WhatsApp white sticker border!
        if (state.border) {
          var sil = document.createElement('canvas');
          sil.width = size; sil.height = size;
          var sx = sil.getContext('2d');
          sx.drawImage(tmp, 0, 0);
          sx.globalCompositeOperation = 'source-in';
          sx.fillStyle = '#ffffff';
          sx.fillRect(0, 0, size, size);
          var R = 10;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.28)';
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 4;
          for (var a = 0; a < 12; a++) {
            var ang = (a / 12) * Math.PI * 2;
            ctx.drawImage(sil, Math.cos(ang) * R, Math.sin(ang) * R);
          }
          ctx.restore();
        }

        ctx.drawImage(tmp, 0, 0);

        // Pen / eraser strokes, replayed in canvas space
        if (state.strokes.length) {
          ctx.save();
          state.strokes.forEach(function (st) {
            if (!st.pts || st.pts.length < 2) return;
            ctx.globalCompositeOperation = st.mode === 'erase' ? 'destination-out' : 'source-over';
            ctx.strokeStyle = st.color || '#ffffff';
            ctx.lineWidth = st.size || 14;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(st.pts[0][0], st.pts[0][1]);
            for (var pi = 1; pi < st.pts.length; pi++) ctx.lineTo(st.pts[pi][0], st.pts[pi][1]);
            ctx.stroke();
          });
          ctx.restore();
        }

        // Optional bold Arabic/English caption with outline
        if (state.text.trim()) {
          var txt = state.text.trim();
          var y = state.textPos === 'top' ? 76 : size - 54;
          ctx.save();
          ctx.font = '800 54px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 14;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = state.textColor === '#111111' ? '#ffffff' : 'rgba(10,12,18,0.92)';
          ctx.fillStyle = state.textColor;
          ctx.strokeText(txt, size / 2, y, size - 48);
          ctx.fillText(txt, size / 2, y, size - 48);
          ctx.restore();
        }
      }

      renderPreview();

      /* crop / pen / eraser work directly on the preview canvas */
      var ov = card.querySelector('#st-overlay');
      var octx = ov.getContext('2d');
      function canvasPt(e) {
        var r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) * 512 / r.width, (e.clientY - r.top) * 512 / r.height];
      }
      var drawing = null, cropStart = null;
      cv.addEventListener('pointerdown', function (e) {
        if (state.tool === 'pen' || state.tool === 'erase') {
          drawing = { mode: state.tool, color: state.textColor, size: 16, pts: [canvasPt(e)] };
          try { cv.setPointerCapture(e.pointerId); } catch (err) {}
          e.preventDefault();
        } else if (state.tool === 'crop') {
          cropStart = canvasPt(e);
          e.preventDefault();
        }
      });
      cv.addEventListener('pointermove', function (e) {
        if (drawing) {
          var p = canvasPt(e), last = drawing.pts[drawing.pts.length - 1];
          if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 2) return;
          drawing.pts.push(p);
          ctx.save();
          ctx.globalCompositeOperation = drawing.mode === 'erase' ? 'destination-out' : 'source-over';
          ctx.strokeStyle = drawing.color;
          ctx.lineWidth = drawing.size;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(last[0], last[1]);
          ctx.lineTo(p[0], p[1]);
          ctx.stroke();
          ctx.restore();
          e.preventDefault();
        } else if (cropStart) {
          var q = canvasPt(e);
          octx.clearRect(0, 0, 512, 512);
          octx.save();
          octx.strokeStyle = 'rgba(255,255,255,.92)';
          octx.lineWidth = 2;
          octx.setLineDash([9, 7]);
          octx.strokeRect(Math.min(cropStart[0], q[0]), Math.min(cropStart[1], q[1]), Math.abs(q[0] - cropStart[0]), Math.abs(q[1] - cropStart[1]));
          octx.restore();
          e.preventDefault();
        }
      });
      function endStroke(e) {
        if (drawing) {
          state.strokes.push(drawing);
          drawing = null;
          renderPreview();
        }
        if (cropStart) {
          var q = canvasPt(e);
          var x = Math.min(cropStart[0], q[0]), y = Math.min(cropStart[1], q[1]);
          var ww = Math.abs(q[0] - cropStart[0]), hh = Math.abs(q[1] - cropStart[1]);
          cropStart = null;
          octx.clearRect(0, 0, 512, 512);
          if (ww > 24 && hh > 24) {
            var iw2 = img.naturalWidth || img.width, ih2 = img.naturalHeight || img.height;
            var cur = state.crop || { sx: 0, sy: 0, sw: iw2, sh: ih2 };
            var inner = 512 - 56;
            var sc = Math.min(inner / cur.sw, inner / cur.sh);
            var dw = Math.round(cur.sw * sc), dh = Math.round(cur.sh * sc);
            var dx = Math.round((512 - dw) / 2), dy = Math.round((512 - dh) / 2);
            var sx = cur.sx + (Math.max(0, x - dx) / dw) * cur.sw;
            var sy = cur.sy + (Math.max(0, y - dy) / dh) * cur.sh;
            var sw = (Math.min(dw, ww) / dw) * cur.sw;
            var sh = (Math.min(dh, hh) / dh) * cur.sh;
            var box = {
              sx: Math.max(0, Math.min(sx, iw2 - 8)),
              sy: Math.max(0, Math.min(sy, ih2 - 8)),
              sw: Math.max(16, Math.min(sw, iw2 - sx)),
              sh: Math.max(16, Math.min(sh, ih2 - sy))
            };
            /* bake the crop into a new source image: the drawn rectangle becomes
               the picture, so every later redraw starts from the cropped pixels */
            var cut = document.createElement('canvas');
            cut.width = Math.round(box.sw);
            cut.height = Math.round(box.sh);
            cut.getContext('2d').drawImage(img, box.sx, box.sy, box.sw, box.sh, 0, 0, cut.width, cut.height);
            var next = new Image();
            next.onload = function () {
              img = next;
              state.crop = null;
              state.strokes = [];
              renderPreview();
            };
            next.src = cut.toDataURL('image/png');
            haptic(8);
          }
        }
      }
      cv.addEventListener('pointerup', endStroke);
      cv.addEventListener('pointercancel', endStroke);
      card.querySelectorAll('[data-tool]').forEach(function (b) {
        b.addEventListener('click', function () {
          var want = b.getAttribute('data-tool');
          state.tool = state.tool === want ? 'none' : want;
          card.querySelectorAll('[data-tool]').forEach(function (x) {
            x.classList.toggle('active', x.getAttribute('data-tool') === state.tool);
          });
          cv.style.touchAction = state.tool === 'none' ? '' : 'none';
          cv.style.cursor = state.tool === 'none' ? 'default' : 'crosshair';
        });
      });
      card.querySelector('#st-undo').addEventListener('click', function () {
        if (state.strokes.length) { state.strokes.pop(); renderPreview(); return; }
        if (state.crop) { state.crop = null; renderPreview(); }
      });
      card.querySelector('#st-reset-crop').addEventListener('click', function () { state.crop = null; renderPreview(); });
      card.querySelector('#st-pack').addEventListener('input', function (e) { state.packName = e.target.value.trim(); });

      card.querySelectorAll('[data-shape]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.shape = b.getAttribute('data-shape');
          card.querySelectorAll('[data-shape]').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          renderPreview();
        });
      });
      var cutEl = card.querySelector('#st-cut');
      var tolRow = card.querySelector('#st-tol-row');
      cutEl.addEventListener('change', function () {
        state.cutout = cutEl.checked;
        tolRow.style.opacity = state.cutout ? '1' : '.4';
        renderPreview();
      });
      var brdEl = card.querySelector('#st-brd');
      brdEl.addEventListener('change', function () {
        state.border = brdEl.checked;
        renderPreview();
      });
      var tolEl = card.querySelector('#st-tol');
      tolEl.addEventListener('input', function () {
        state.tol = Number(tolEl.value);
        renderPreview();
      });
      var txtEl = card.querySelector('#st-text');
      txtEl.addEventListener('input', function () {
        state.text = txtEl.value;
        state.name = state.text.trim() || 'ستيكر';
        renderPreview();
      });
      card.querySelectorAll('[data-col]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.textColor = b.getAttribute('data-col');
          card.querySelectorAll('[data-col]').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          renderPreview();
        });
      });
      var posEl = card.querySelector('#st-pos');
      posEl.addEventListener('click', function () {
        state.textPos = state.textPos === 'bottom' ? 'top' : 'bottom';
        posEl.textContent = state.textPos === 'bottom' ? 'تحت' : 'فوق';
        renderPreview();
      });

      var close = function () { URL.revokeObjectURL(url); w.remove(); };
      card.querySelector('#st-x').addEventListener('click', close);
      card.querySelector('#st-cancel').addEventListener('click', close);
      w.addEventListener('click', function (e) { if (e.target === w) close(); });

      var saveBtn = card.querySelector('#st-save');
      saveBtn.addEventListener('click', function () {
        saveBtn.disabled = true;
        saveBtn.textContent = 'بنجهّز…';
        cv.toBlob(async function (blob) {
          if (!blob) { toast('مش قادر أحفظ الستيكر'); saveBtn.disabled = false; saveBtn.textContent = 'حفظ وإرسال'; return; }
          try {
            var fileObj = new File([blob], 'sticker.webp', { type: 'image/webp' });
            var path = 'stickers/' + Date.now() + '.webp';
            var up = await S.sb.storage.from('media').upload(path, fileObj, { upsert: true, contentType: 'image/webp' });
            if (up.error) throw new Error('upload');
            var r = null;
            if (state.packName) {
              var pub = '';
              try { pub = S.sb.storage.from('media').getPublicUrl(path).data.publicUrl; } catch (err) {}
              if (pub) {
                r = await S.sb.rpc('sticker_pack_new', {
                  p_name: state.packName.slice(0, 20),
                  p_kind: 'own',
                  p_items: [{ name: state.name.slice(0, 24), url: pub, animated: false }],
                  p_source: null
                });
              }
              if (!r || r.error || (r.data && r.data.ok === false)) r = null;
            }
            if (!r) r = await S.sb.rpc('sticker_add', { p_pack: null, p_name: state.name.slice(0, 24), p_path: path, p_animated: false });
            if (r.error || (r.data && r.data.ok === false)) throw new Error('rpc');
            close();
            // Send immediately to chat like WhatsApp!
            await S.sb.from('messages').insert({
              seat: S.seat, author_uid: S.session.user.id, author_name: S.name,
              kind: 'sticker', body: 'own', media_path: path, media_type: 'image/webp'
            });
            var sh = $('sticker-sheet');
            if (sh) sh.classList.add('hidden');
            await loadStickers(true);
            toast('الستيكر اتعمل واتبعت ✨');
            scrollLatest();
          } catch (err) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'حفظ وإرسال';
            toast('الرفع فشل، جرّب تاني');
          }
        }, 'image/webp', 0.92);
      });
    };
    img.src = url;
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
      stTab = 'mine';
      var body = $('sticker-body');
      if (body) M.buildStickers(body);
      toast('الباك اتضاف');
    } catch (e) { toast('مش قادر أقرا اللينك'); }
  }

  async function sendSticker(s) {
    var sh = $('sticker-sheet');
    if (sh) sh.classList.add('hidden');
    var payload = { seat: S.seat, author_uid: S.session.user.id, author_name: S.name, kind: 'sticker' };
    if (replyTo && replyTo.id) payload.reply_to = replyTo.id;
    if (s.body) { payload.body = s.body; }
    else if (s.path) { payload.body = 'own'; payload.media_path = s.path; payload.media_type = 'image/webp'; }
    else if (s.url) { payload.body = s.url; payload.media_type = 'url'; }
    else { toast('الستيكر مش جاهز'); return; }
    clearReply();
    recordRecent(s);
    var r = await S.sb.from('messages').insert(payload);
    if (r.error) { toast('الستيكر مبعتش'); return; }
    if (s._serverId || (typeof s.id === 'string' && s.id.indexOf('bi-') !== 0 && s.id.indexOf('.') < 0)) {
      try {
        Promise.resolve(S.sb.rpc('sticker_use', { p_id: s._serverId || s.id })).catch(function () {});
      } catch (e) {}
    }
    scrollLatest();
  }

  /* ---------------- voice notes ---------------- */
  var rec = null, recChunks = [], recStream = null, recPeaks = [], recStart = 0, recCtx = null, analyser = null, rafId = 0;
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
    haptic(10);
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
      if (tick++ % 6 === 0) {
        recPeaks.push(Math.min(1, Math.max(0.06, rms * 3.4)));
        var live = $('rec-wave');
        if (live) {
          live.innerHTML = recPeaks.slice(-28).map(function (p) {
            return '<i style="height:' + Math.round(6 + p * 26) + 'px"></i>';
          }).join('');
        }
      }
      var secs = Math.floor((Date.now() - recStart) / 1000);
      var tEl = $('rec-time');
      if (tEl && tEl._lastS !== secs) {
        tEl._lastS = secs;
        tEl.textContent = Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2);
      }
      if (secs >= 180) { stopRec(true); return; }
      rafId = requestAnimationFrame(loop);
    })();
    $('rec-stop').onclick = function () { stopRec(true); };
    $('rec-cancel').onclick = function () { stopRec(false); };
  }
  function stopRec(send) {
    if (!rec) return;
    rec._send = send;
    try { rec.stop(); } catch (e) {}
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
        play.innerHTML = PAUSE_SVG;
        clearInterval(timer);
        timer = setInterval(function () {
          var p = audio.duration ? audio.currentTime / audio.duration : 0;
          bars.forEach(function (b, idx) { b.classList.toggle('on', idx / n <= p); });
          var sec = Math.round(audio.currentTime);
          if (dur._lastS !== sec) { dur._lastS = sec; dur.textContent = fmt(sec); }
        }, 120);
        activeAudioTimer = timer;
        audio.play().catch(function () {
          clearInterval(timer);
          if (activeAudioTimer === timer) activeAudioTimer = null;
          if (activeAudio === audio) activeAudio = null;
          toast('مش قادر أشغل الصوت');
          play.innerHTML = PLAY_SVG;
        });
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
    audio.addEventListener('error', function () {
      clearInterval(timer);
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
      .select('id,seat,kind,media_path,media_name,media_type,media_size,created_at,deleted_all,hidden_for,author_name,meta')
      .in('kind', ['image', 'video'])
      .order('created_at', { ascending: false })
      .limit(300);
    if (r.error && /meta|column|schema/i.test(String(r.error.message || ''))) {
      r = await S.sb.from('messages')
        .select('id,seat,kind,media_path,media_name,media_type,media_size,created_at,deleted_all,hidden_for,author_name')
        .in('kind', ['image', 'video'])
        .order('created_at', { ascending: false })
        .limit(300);
    }
    if (r.error) { grid.innerHTML = '<p class="sr-empty">مش قادر أجيب الصور</p>'; return; }
    var rows = (r.data || []).filter(function (m) {
      return !m.deleted_all && !((m.hidden_for || []).indexOf(S.seat) >= 0) && m.media_path;
    });
    var __kind = (window.XL7Gal && XL7Gal.kind()) || 'image';
    rows = rows.filter(function (m) { return m.kind === __kind; });
    if (!rows.length) { grid.innerHTML = '<p class="sr-empty">لسه مفيش صور ولا فيديوهات</p>'; return; }
    grid.innerHTML = '';
    var galPaths = [];
    rows.forEach(function (m) {
      if (m.media_path) galPaths.push(m.media_path);
      if (m.meta && m.meta.thumb) galPaths.push(m.meta.thumb);
    });
    var batchPromise = (app().signedUrls && galPaths.length) ? app().signedUrls(galPaths) : Promise.resolve({});
    var frag = document.createDocumentFragment();
    rows.forEach(function (m) {
      var tile = el('div', 'gal-tile');
      tile.innerHTML = '<span class="gal-ph">…</span>';
      grid.appendChild(tile);
      batchPromise.then(function (map) {
        return (map && map[m.media_path]) || app().signedUrl(m.media_path);
      }).then(function (u) {
        if (!u) { tile.innerHTML = '<span class="gal-ph">تعذر</span>'; return; }
        tile.innerHTML = '';
        if (m.kind === 'video') {
          var v = document.createElement('video');
          v.src = u; v.preload = 'metadata'; v.muted = true; v.playsInline = true;
          if (m.meta && m.meta.thumb) {
            batchPromise.then(function (map) {
              var pu = (map && map[m.meta.thumb]);
              if (pu) { v.poster = pu; return; }
              app().signedUrl(m.meta.thumb).then(function (fu) { if (fu) v.poster = fu; });
            });
          }
          tile.appendChild(v);
          tile.appendChild(el('span', 'gal-play', '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'));
          v.addEventListener('loadedmetadata', function () {
            if (!isFinite(v.duration) || !v.duration) return;
            if (tile.querySelector('.gal-dur')) return;
            var __mm = Math.floor(v.duration / 60), __ss = ('0' + Math.round(v.duration % 60)).slice(-2);
            tile.appendChild(el('span', 'gal-dur', __mm + ':' + __ss));
          });
        } else {
          var img = new Image();
          img.src = u; img.loading = 'lazy'; img.decoding = 'async'; img.alt = '';
          tile.appendChild(img);
        }
        var open = function () {
          if (app().openLightbox) app().openLightbox(u, m.kind, app().dlName ? app().dlName(m, u) : (m.media_name || 'file'), m, rows);
        };
        tile.addEventListener('click', open);
        var dl = app().dlButton(u, app().dlName ? app().dlName(m, u) : (m.media_name || 'file'), m);
        dl.classList.add('gal-dl');
        dl.addEventListener('click', function (e) { e.stopPropagation(); });
        tile.appendChild(dl);
        tile.appendChild(el('span', 'gal-meta', new Date(m.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })));
      });
      });
      if (__i < rows.length) setTimeout(renderChunk, 40);
    };
    renderChunk();
  }

  window.XL7Msg = M;
})();
