/* Xl7 — optimistic text send + XSS-safe link opener & compact link cards */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var READY = false;

  function waitReady(cb) {
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (window.XL7 && window.XL7.sb && window.XL7.seat) {
        clearInterval(t);
        cb();
      } else if (n > 300) {
        clearInterval(t);
      }
    }, 40);
  }

  function safeUrl(raw) {
    var url = String(raw || '').trim();
    if (!url) return '';
    url = url.replace(/[)\]}>.,!?;:،؛؟»”’"'…]+$/g, '');
    if (/^(javascript|data|vbscript):/i.test(url)) return '';
    if (/^www\./i.test(url)) url = 'https://' + url;
    else if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.toString();
    } catch (e) {
      return '';
    }
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, '');
    } catch (e) {
      return url;
    }
  }

  function pathOf(url) {
    try {
      var u = new URL(url);
      var p = (u.pathname || '/').replace(/\/$/, '');
      if (p === '/') p = '';
      var out = p + (u.search || '');
      return out.length > 52 ? out.slice(0, 51) + '…' : out;
    } catch (e) {
      return '';
    }
  }

  function displayUrl(url) {
    var h = hostOf(url);
    var p = pathOf(url);
    var short = h + p;
    return short.length > 48 ? short.slice(0, 47) + '…' : short;
  }

  function stopBubble(el) {
    ['touchstart', 'touchend', 'touchmove', 'click', 'dblclick'].forEach(function (ev) {
      el.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: ev.indexOf('touch') === 0 });
    });
  }

  function makeLink(url, label) {
    var a = document.createElement('a');
    a.className = 'xl7-link';
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'فتح الرابط: ' + displayUrl(url));
    a.innerHTML =
      '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M14 5h5v5"/><path d="M10 14L19 5"/>' +
        '<path d="M19 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>' +
      '</svg>';
    var span = document.createElement('span');
    span.textContent = label ? String(label) : displayUrl(url);
    a.appendChild(span);
    stopBubble(a);
    return a;
  }

  function makeLinkCard(url) {
    var card = document.createElement('div');
    card.className = 'xl7-link-card';
    card.setAttribute('dir', 'ltr');

    var main = document.createElement('a');
    main.className = 'xlc-main';
    main.href = url;
    main.target = '_blank';
    main.rel = 'noopener noreferrer';
    main.setAttribute('aria-label', 'فتح الرابط: ' + hostOf(url));

    var icon = document.createElement('span');
    icon.className = 'xlc-ico';
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>' +
      '</svg>';

    var info = document.createElement('span');
    info.className = 'xlc-info';
    var host = document.createElement('b');
    host.textContent = hostOf(url);
    var sub = document.createElement('small');
    sub.textContent = pathOf(url) || url.replace(/^https?:\/\//i, '');
    info.appendChild(host);
    info.appendChild(sub);

    var openTag = document.createElement('span');
    openTag.className = 'xlc-open';
    openTag.textContent = 'فتح ↗';

    main.appendChild(icon);
    main.appendChild(info);
    main.appendChild(openTag);

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'xlc-copy';
    copyBtn.setAttribute('aria-label', 'نسخ الرابط');
    copyBtn.title = 'نسخ الرابط';
    copyBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>' +
      '</svg>';
    copyBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          if (window.XL7App && XL7App.toast) XL7App.toast('اتنسخ الرابط');
        }, function () {
          if (window.XL7App && XL7App.toast) XL7App.toast('مش قادر أنسخ الرابط');
        });
      } else if (window.XL7App && XL7App.toast) {
        XL7App.toast('النسخ مش متاح على المتصفح ده');
      }
    });

    card.appendChild(main);
    card.appendChild(copyBtn);
    stopBubble(card);
    return card;
  }

  var LINK_RE = /((?:https?:\/\/|www\.)[^\s<]+|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]{2,})+\.(?:com|net|org|io|app|dev|me|ai|co|eg|sa|ae|tv|gg|ly|be|info|edu|gov|xyz|site|online|shop|page|link)(?:\/[^\s<]*)?|\b(?:github\.com|youtu\.be|youtube\.com|google\.com|t\.me|wa\.me|x\.com|twitter\.com|instagram\.com|facebook\.com|tiktok\.com|reddit\.com|discord\.gg|docs\.google\.com|drive\.google\.com|open\.spotify\.com|maps\.google\.com)(?:\/[^\s<]*)?)/gi;

  function linkifyElement(el) {
    if (!el || el.dataset.xl7Linked === '1') return;
    // Skip sticker messages
    var row = el.closest && el.closest('.row');
    if (row && row.classList.contains('sticker-row')) {
      el.dataset.xl7Linked = '1';
      return;
    }
    var text = el.textContent || '';
    if (!text) { el.dataset.xl7Linked = '1'; return; }
    LINK_RE.lastIndex = 0;
    if (!LINK_RE.test(text)) { el.dataset.xl7Linked = '1'; return; }

    // If the entire message is a single clean link, render a sleek compact link card
    var trimmed = text.trim();
    LINK_RE.lastIndex = 0;
    var single = LINK_RE.exec(trimmed);
    if (single && single[0] === trimmed && !/\s/.test(trimmed)) {
      var soloUrl = safeUrl(trimmed);
      if (soloUrl) {
        el.textContent = '';
        el.appendChild(makeLinkCard(soloUrl));
        el.dataset.xl7Linked = '1';
        return;
      }
    }

    LINK_RE.lastIndex = 0;
    var frag = document.createDocumentFragment();
    var last = 0;
    var m;
    while ((m = LINK_RE.exec(text))) {
      var start = m.index;
      var raw = m[0];
      var stripped = raw.replace(/[)\]}>.,!?;:،؛؟»”’"'…]+$/g, '');
      var tail = raw.slice(stripped.length);
      var clean = safeUrl(stripped);
      if (!clean) continue;
      if (start > last) frag.appendChild(document.createTextNode(text.slice(last, start)));
      frag.appendChild(makeLink(clean));
      if (tail) frag.appendChild(document.createTextNode(tail));
      last = start + raw.length;
    }
    if (last === 0) { el.dataset.xl7Linked = '1'; return; }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    el.textContent = '';
    el.appendChild(frag);
    el.dataset.xl7Linked = '1';
  }

  function linkifyIn(root) {
    if (!root) return;
    if (root.classList && root.classList.contains('body-text')) {
      linkifyElement(root);
      return;
    }
    if (root.querySelectorAll) {
      root.querySelectorAll('.body-text:not([data-xl7-linked="1"])').forEach(linkifyElement);
    }
  }

  function watchMessages() {
    var box = $('messages');
    if (!box || box.dataset.xl7Watch === '1') return;
    box.dataset.xl7Watch = '1';
    var obs = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) linkifyIn(added[j]);
        }
      }
    });
    obs.observe(box, { childList: true, subtree: true });
  }

  function init() {
    if (READY) return;
    READY = true;
    document.body.classList.add('xl7-launch-ready');
    linkifyIn($('messages'));
    watchMessages();
    wire();
  }

  function wire() {
    var btn = $('btn-send');
    var input = $('msg-input');
    if (!btn || !input || btn.dataset.opt) return;
    btn.dataset.opt = '1';

    function optimisticSend() {
      if (window.XL7Msg && XL7Msg.editing && XL7Msg.editing()) return false;
      var text = input.value.trim();
      if (!text) return true;
      var S = window.XL7;
      if (!S || !S.sb || !S.seat || !S.session) return false;

      var reply = window.XL7Msg && XL7Msg.replyTarget ? XL7Msg.replyTarget() : null;
      input.value = '';
      input.style.height = 'auto';

      var tempId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      var box = $('messages');
      var row = document.createElement('div');
      row.className = 'row mine pending';
      row.dataset.temp = tempId;
      var bubble = document.createElement('div');
      bubble.className = 'bubble';
      var body = document.createElement('span');
      body.className = 'body-text';
      body.textContent = text;
      bubble.appendChild(body);
      var meta = document.createElement('span');
      meta.className = 'meta';
      try {
        meta.textContent = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      } catch (e) { meta.textContent = ''; }
      bubble.appendChild(meta);
      row.appendChild(bubble);
      if (box) {
        var empty = box.querySelector('.empty');
        if (empty) empty.remove();
        box.appendChild(row);
        box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
      }

      if (window.XL7Msg && XL7Msg.clearReply) XL7Msg.clearReply();
      linkifyElement(body);
      if (window.XL7App && XL7App.haptic) XL7App.haptic(8);

      var payload = {
        seat: S.seat,
        author_uid: S.session.user.id,
        author_name: S.name,
        kind: 'text',
        body: text
      };
      if (reply && reply.id) payload.reply_to = reply.id;

      function sendAttempt() {
        row.classList.remove('failed');
        row.classList.add('pending');
        var oldActs = row.querySelector('.fail-actions');
        if (oldActs) oldActs.remove();

        S.sb.from('messages').insert(payload).select('*').single().then(function (r) {
          if (r.error) {
            row.classList.remove('pending');
            row.classList.add('failed');
            if (!row.querySelector('.fail-actions')) {
              var acts = document.createElement('div');
              acts.className = 'fail-actions';
              var retryBtn = document.createElement('button');
              retryBtn.type = 'button';
              retryBtn.className = 'fail-btn retry';
              retryBtn.textContent = 'إعادة المحاولة';
              retryBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                sendAttempt();
              });
              var delBtn = document.createElement('button');
              delBtn.type = 'button';
              delBtn.className = 'fail-btn dismiss';
              delBtn.textContent = 'حذف';
              delBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                row.remove();
              });
              acts.appendChild(retryBtn);
              acts.appendChild(delBtn);
              row.appendChild(acts);
            }
            if (window.XL7App && XL7App.toast) XL7App.toast('الرسالة مبعتتش');
            return;
          }
          if (r.data) {
            var id = r.data.id;
            var existing = document.querySelector('.row[data-id="' + id + '"]');
            if (existing && existing !== row) {
              row.remove();
            } else {
              row.dataset.id = id;
              row.dataset.temp = '';
              row.classList.remove('pending');
              if (window.XL7Msg && XL7Msg.decorate) XL7Msg.decorate(row, bubble, r.data);
              linkifyIn(bubble);
            }
            if (Array.isArray(S.msgCache) && !S.msgCache.some(function (x) { return x.id === id; })) {
              S.msgCache.push(r.data);
            }
            try {
              var cnt = Number(localStorage.getItem('xl7.msgs') || '0') + 1;
              localStorage.setItem('xl7.msgs', String(cnt));
            } catch (e) {}
            if (window.XL7Push) setTimeout(function () { XL7Push.maybeAsk(S); }, 900);
          }
        }).catch(function () {
          row.classList.remove('pending');
          row.classList.add('failed');
          if (window.XL7App && XL7App.toast) XL7App.toast('مفيش اتصال بالإنترنت');
        });
      }

      sendAttempt();
      return true;
    }

    btn.addEventListener('click', function (e) {
      if (optimisticSend()) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 720) {
        e.preventDefault();
        e.stopImmediatePropagation();
        optimisticSend();
      }
    }, true);
  }

  waitReady(init);
})();