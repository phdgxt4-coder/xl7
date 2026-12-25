/* Xl7 — optimistic text send + launch polish */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var STYLE_ID = 'xl7-launch-polish';
  var POLISH_READY = false;

  function waitReady(cb) {
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (window.XL7 && window.XL7.sb && window.XL7.seat) {
        clearInterval(t);
        cb();
      } else if (n > 200) {
        clearInterval(t);
      }
    }, 40);
  }

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
      :root{
        --xl7-shadow: 0 14px 34px -22px rgba(0,0,0,.72);
        --xl7-soft: rgba(255,255,255,.05);
        --xl7-soft-2: rgba(255,255,255,.08);
      }
      body.xl7-launch-ready .topbar,
      body.xl7-launch-ready .composer,
      body.xl7-launch-ready .gate-card,
      body.xl7-launch-ready .sheet-inner,
      body.xl7-launch-ready .pick-sheet,
      body.xl7-launch-ready .call-stage,
      body.xl7-launch-ready .game-card,
      body.xl7-launch-ready .more-tile,
      body.xl7-launch-ready .btn,
      body.xl7-launch-ready .icon-btn,
      body.xl7-launch-ready .send-btn{
        box-shadow: var(--xl7-shadow);
      }
      body.xl7-launch-ready .messages{
        padding-inline: 10px;
        gap: 8px;
      }
      body.xl7-launch-ready .row{
        max-width: min(88%, 560px);
      }
      body.xl7-launch-ready .bubble{
        padding: 11px 14px;
        border-radius: 20px;
        backdrop-filter: blur(18px);
      }
      body.xl7-launch-ready .bubble .body-text{
        white-space: pre-wrap;
        word-break: break-word;
      }
      body.xl7-launch-ready .body-text a,
      body.xl7-launch-ready a.xl7-link{
        color: var(--gold);
        text-decoration: none;
        border-bottom: 1px solid rgba(230,195,122,.32);
        padding-bottom: 1px;
      }
      body.xl7-launch-ready .body-text a:active,
      body.xl7-launch-ready a.xl7-link:active{
        opacity: .82;
      }
      body.xl7-launch-ready .composer{
        gap: 7px;
        padding: 9px 10px calc(9px + var(--safe-b));
      }
      body.xl7-launch-ready #msg-input{
        min-height: 44px;
        max-height: 132px;
        font-size: 16px;
      }
      body.xl7-launch-ready .icon-btn,
      body.xl7-launch-ready .send-btn{
        width: 42px;
        height: 42px;
      }
      body.xl7-launch-ready .send-btn{
        border-radius: 15px;
      }
      body.xl7-launch-ready .topbar{
        padding-inline: 12px;
      }
      body.xl7-launch-ready .topbar-sub{
        max-width: 42vw;
      }
      body.xl7-launch-ready .sheet-inner{
        max-height: 86vh;
      }
      body.xl7-launch-ready .sheet,
      body.xl7-launch-ready .pick-sheet{
        backdrop-filter: blur(10px);
      }
      body.xl7-launch-ready .more-grid{
        gap: 10px;
      }
      body.xl7-launch-ready .more-tile{
        padding: 13px 14px;
      }
      body.xl7-launch-ready .more-ico{
        width: 42px;
        height: 42px;
      }
      body.xl7-launch-ready .gate-card{
        border-radius: 26px;
      }
      body.xl7-launch-ready .gate-card .btn,
      body.xl7-launch-ready .sheet .btn{
        min-height: 44px;
      }
      body.xl7-launch-ready .call-stage{
        background: radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,.08) 0%, rgba(7,8,12,.95) 70%);
      }
      body.xl7-launch-ready .call-stage .call-toolbar,
      body.xl7-launch-ready .call-stage .call-filters,
      body.xl7-launch-ready .call-stage .filter-bar,
      body.xl7-launch-ready .call-stage .filters,
      body.xl7-launch-ready .call-stage .effects,
      body.xl7-launch-ready .call-stage .effect-bar,
      body.xl7-launch-ready .call-stage [data-filter],
      body.xl7-launch-ready .call-stage [class*="filter"],
      body.xl7-launch-ready .call-stage [class*="effect"]{
        display: none !important;
      }
      @media (max-width: 720px){
        body.xl7-launch-ready .topbar{
          gap: 10px;
        }
        body.xl7-launch-ready .topbar-actions{
          gap: 5px;
        }
        body.xl7-launch-ready .messages{
          padding-top: 14px;
        }
        body.xl7-launch-ready .row{
          max-width: 92%;
        }
        body.xl7-launch-ready .bubble img,
        body.xl7-launch-ready .bubble video{
          max-width: min(76vw, 320px);
        }
      }
      .xl7-link-pill{
        display:inline-flex;
        align-items:center;
        gap:6px;
        margin-top:6px;
        padding:7px 11px;
        border-radius:999px;
        background:rgba(255,255,255,.08);
        border:1px solid rgba(255,255,255,.10);
        font-size:12px;
        color:var(--ink);
        text-decoration:none;
        word-break:break-all;
      }
      .xl7-link-pill svg{flex:0 0 auto}
      .row.pending .bubble{opacity:.78}
      .row.failed .bubble{outline:1px solid rgba(255,107,122,.4)}
    `;
    document.head.appendChild(s);
  }

  function safeUrl(raw) {
    var url = String(raw || '').trim();
    if (!url) return '';
    url = url.replace(/[)\].,!?;:]+$/g, '');
    if (/^www\./i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\//i.test(url)) return '';
    try {
      return new URL(url).toString();
    } catch (e) {
      return '';
    }
  }

  function displayUrl(url) {
    try {
      var u = new URL(url);
      var path = (u.pathname || '/').replace(/\/$/, '');
      if (path === '/') path = '';
      return (u.hostname + path + (u.search || '')).replace(/\/$/, '');
    } catch (e) {
      return url;
    }
  }

  function makeLink(url, label) {
    var a = document.createElement('a');
    a.className = 'xl7-link-pill';
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer nofollow';
    a.setAttribute('aria-label', 'فتح الرابط');
    a.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/></svg><span>' +
      (label ? String(label) : displayUrl(url)) + '</span>';
    return a;
  }

  function linkifyElement(el) {
    if (!el || el.dataset.xl7Linked === '1') return;
    var text = el.textContent || '';
    if (!/(https?:\/\/|www\.)/i.test(text)) {
      el.dataset.xl7Linked = '1';
      return;
    }
    var re = /(https?:\/\/|www\.)[^\s<]+/gi;
    var frag = document.createDocumentFragment();
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      var start = m.index;
      var raw = m[0];
      var clean = safeUrl(raw);
      if (!clean) continue;
      if (start > last) frag.appendChild(document.createTextNode(text.slice(last, start)));
      frag.appendChild(makeLink(clean));
      last = start + raw.length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    el.innerHTML = '';
    el.appendChild(frag);
    el.dataset.xl7Linked = '1';
  }

  function polishExisting() {
    document.querySelectorAll('.body-text').forEach(linkifyElement);
  }

  function watchMessages() {
    var box = $('messages');
    if (!box || box.dataset.xl7Watch === '1') return;
    box.dataset.xl7Watch = '1';
    var obs = new MutationObserver(function () {
      polishExisting();
      if (window.XL7Msg && XL7Msg.afterRender) {
        try { XL7Msg.afterRender(); } catch (e) { /* ignore */ }
      }
    });
    obs.observe(box, { childList: true, subtree: true });
  }

  function addLaunchClass() {
    document.body.classList.add('xl7-launch-ready');
  }

  function polish() {
    if (POLISH_READY) return;
    POLISH_READY = true;
    injectCss();
    addLaunchClass();
    watchMessages();
    polishExisting();
    var btn = $('btn-send');
    var input = $('msg-input');
    if (btn && !btn.dataset.xl7SendHook) {
      btn.dataset.xl7SendHook = '1';
      btn.addEventListener('click', function () {
        setTimeout(polishExisting, 120);
      }, true);
    }
    if (input && !input.dataset.xl7InputHook) {
      input.dataset.xl7InputHook = '1';
      input.addEventListener('input', function () {
        if (input.value && input.value.length > 4) setTimeout(polishExisting, 80);
      }, { passive: true });
    }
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

      var tempId = 'tmp-' + Date.now();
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
        box.scrollTop = box.scrollHeight;
      }

      if (window.XL7Msg && XL7Msg.clearReply) XL7Msg.clearReply();
      linkifyElement(body);

      var payload = {
        seat: S.seat,
        author_uid: S.session.user.id,
        author_name: S.name,
        kind: 'text',
        body: text
      };
      if (reply && reply.id) payload.reply_to = reply.id;

      S.sb.from('messages').insert(payload).select('*').single().then(function (r) {
        if (r.error) {
          row.classList.add('failed');
          input.value = text;
          return;
        }
        if (r.data) {
          row.dataset.id = r.data.id;
          row.dataset.temp = '';
          row.classList.remove('pending');
          if (window.XL7Msg && XL7Msg.decorate) XL7Msg.decorate(row, bubble, r.data);
          polishExisting();
        }
      });
      return true;
    }

    btn.addEventListener('click', function (e) {
      if (optimisticSend()) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        optimisticSend();
      }
    }, true);
  }

  waitReady(function () {
    polish();
    wire();
  });
})();