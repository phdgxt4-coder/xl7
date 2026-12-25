/* Xl7 trim: Wasla's draw & guess, two seats, no bots and no room codes.
   This keeps Wasla's screens, tools and rules untouched and only removes what does not
   exist here: the solo opponent, the difficulty row, room codes, invites and the leaderboard. */
(function () {
  'use strict';
  var started = false;

  function mk(cls, text) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    return b;
  }

  function patchMenu() {
    var menu = document.getElementById('dgMenu');
    if (!menu) return;
    ['dgSolo', 'dgLevel', 'dgBoardBtn', 'dgNetBox', 'dgBest', 'dgOnline'].forEach(function (id) {
      var n = document.getElementById(id);
      if (n) { n.classList.add('hidden'); n.style.display = 'none'; }
    });
    var rules = document.getElementById('dgRules');
    if (rules) rules.textContent = 'واحد يرسم والتاني يخمّن. اللي يخمّن أسرع ياخد نقط أكتر، والراسم بياخد نقط على كل جولة حد عرفها. أربع جولات والدور بيتبدل.';
    if (!document.getElementById('dgX7Start')) {
      var b = mk('dg-big-btn', 'ابدأ الماتش');
      b.id = 'dgX7Start';
      b.addEventListener('click', function () {
        if (window.WaslaDgNet) window.WaslaDgNet.send({ type: 'dg:start' });
      });
      var anchor = document.getElementById('dgOnline') || menu.querySelector('.dg-big-btn');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling);
      else menu.appendChild(b);
    }
  }

  function patchLobby() {
    ['dgCode', 'dgShare', 'dgReady'].forEach(function (id) {
      var n = document.getElementById(id);
      if (n) { n.classList.add('hidden'); n.style.display = 'none'; }
    });
    var note = document.getElementById('dgLobbyNote');
    if (note) note.textContent = 'لما تدوس ابدأ، الدور بيبدأ فورًا والتاني بيشوف نفس الشاشة.';
  }

  function patchBack() {
    var back = document.getElementById('dgBack');
    if (back && !back.dataset.x7) {
      back.dataset.x7 = '1';
      back.addEventListener('click', function (e) {
        e.stopPropagation();
        try { window.parent.postMessage({ xl7: 'dg-close' }, '*'); } catch (err) {}
      }, true);
    }
  }

  function tidyTools() {
    var custom = document.querySelector('#dgTools .dg-custom');
    var row2 = document.querySelector('#dgTools .dg-row2');
    if (custom && row2 && custom.parentNode !== row2) row2.appendChild(custom);
  }

  function tick() {
    tidyTools();
    patchMenu();
    patchLobby();
    patchBack();
  }

  document.addEventListener('DOMContentLoaded', tick);
  setInterval(tick, 900);
  tick();
})();
