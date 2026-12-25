/* Xl7 — optimistic text send (instant feel) */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }

  function waitReady(cb) {
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (window.XL7 && window.XL7.sb && window.XL7.seat) {
        clearInterval(t);
        cb();
      } else if (n > 200) clearInterval(t);
    }, 40);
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
      if (window.XL7Emoji && XL7Emoji.renderText) body.innerHTML = XL7Emoji.renderText(text);
      else body.textContent = text;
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

  waitReady(wire);
})();
