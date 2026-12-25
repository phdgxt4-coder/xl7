/* Xl7 — voice and video calls over WebRTC, signalled through Supabase broadcast.
   Works peer-to-peer on the same network out of the box; a TURN relay is needed
   for calls across mobile data and strict NATs. */
(function () {
  'use strict';
  var C = {};
  var S = null, chan = null, cid = 'c-' + Math.random().toString(36).slice(2, 9);
  var pc = null, local = null, remote = null, kind = 'audio', pending = null, ringing = false;
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];

  function $(id) { return document.getElementById(id); }
  function el(t, c, h) { var n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; }

  C.init = function (state) {
    S = state;
    var chName = 'xl7-calls' + (/[?&]callchan=([a-z0-9]+)/.test(location.search) ? '-' + RegExp.$1 : '');
    chan = S.sb.channel(chName, { config: { broadcast: { self: false } } });
    chan.on('broadcast', { event: 'sig' }, function (p) { onSig(p.payload || {}); }).subscribe();
    wire();
    loadTurn();
  };

  async function loadTurn() {
    try {
      var r = await S.sb.rpc('call_ice');
      if (r.data && Array.isArray(r.data.ice) && r.data.ice.length) ICE = ICE.concat(r.data.ice);
      if (r.data && r.data.turn === false) {
        var n = $('call-note');
        if (n) n.textContent = 'المكالمات شغالة على نفس الشبكة. عبر الداتا محتاجة سيرفر TURN.';
      }
    } catch (e) { /* keep STUN */ }
  }

  function wire() {
    var a = $('btn-call-audio'), v = $('btn-call-video');
    if (a) a.addEventListener('click', function () { start('audio'); });
    if (v) v.addEventListener('click', function () { start('video'); });
    var hang = $('call-hang');
    if (hang) hang.addEventListener('click', function () { end(true); });
    var acc = $('ring-accept'), dec = $('ring-decline');
    if (acc) acc.addEventListener('click', function () { accept(); });
    if (dec) dec.addEventListener('click', function () { decline(); });
    var mute = $('call-mute');
    if (mute) mute.addEventListener('click', function () {
      if (!local) return;
      var t = local.getAudioTracks()[0];
      if (!t) return;
      t.enabled = !t.enabled;
      mute.classList.toggle('off', !t.enabled);
    });
    var cam = $('call-cam');
    if (cam) cam.addEventListener('click', function () {
      if (!local) return;
      var t = local.getVideoTracks()[0];
      if (!t) return;
      t.enabled = !t.enabled;
      cam.classList.toggle('off', !t.enabled);
    });
  }

  function send(obj) {
    obj.from = cid;
    obj.seat = S.seat;
    try { chan.send({ type: 'broadcast', event: 'sig', payload: obj }); } catch (e) { /* ignore */ }
  }

  async function getMedia(k) {
    var constraints = k === 'video'
      ? { audio: true, video: { facingMode: 'user', width: { ideal: 640 } } }
      : { audio: true, video: false };
    return navigator.mediaDevices.getUserMedia(constraints);
  }

  async function start(k) {
    if (pc) return;
    kind = k;
    showStage(k === 'video' ? 'بتنادي…' : 'بتنادي…');
    try {
      local = await getMedia(k);
    } catch (e) {
      hideStage();
      alertBox('مش قادر أوصل للمايك/الكاميرا. اسمح بالوصول وجرّب تاني.');
      return;
    }
    send({ t: 'ring', kind: k });
    await makePc();
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    var off = await pc.createOffer();
    await pc.setLocalDescription(off);
    send({ t: 'offer', kind: k, sdp: pc.localDescription });
    paintLocal();
  }

  async function makePc() {
    pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = function (e) { if (e.candidate) send({ t: 'ice', cand: e.candidate }); };
    pc.ontrack = function (e) {
      remote = e.streams[0];
      var v = $('call-remote');
      if (v) { v.srcObject = remote; v.play().catch(function () {}); }
      setStageText('متصل');
    };
    pc.onconnectionstatechange = function () {
      var st = pc.connectionState;
      if (st === 'failed' || st === 'disconnected') setStageText('الاتصال وقع');
      if (st === 'connected') setStageText('متصل');
    };
  }

  function paintLocal() {
    var v = $('call-local');
    if (v && local) { v.srcObject = local; v.muted = true; v.play().catch(function () {}); }
  }

  async function onSig(p) {
    if (!p || p.from === cid) return;
    if (p.t === 'ring') {
      if (pc) { send({ t: 'busy' }); return; }
      ringing = true;
      kind = p.kind || 'audio';
      showRing(kind);
      return;
    }
    if (p.t === 'offer') {
      pending = p;
      if (!ringing) { showRing(p.kind || 'audio'); }
      return;
    }
    if (p.t === 'answer' && pc) {
      try { await pc.setRemoteDescription(new RTCSessionDescription(p.sdp)); } catch (e) {}
      setStageText('متصل');
      return;
    }
    if (p.t === 'ice' && pc) {
      try { await pc.addIceCandidate(new RTCIceCandidate(p.cand)); } catch (e) {}
      return;
    }
    if (p.t === 'hangup' || p.t === 'busy') {
      end(false);
      if (p.t === 'busy') alertBox('الطرف التاني مشغول');
      return;
    }
  }

  async function accept() {
    hideRing();
    ringing = false;
    showStage('بنجهّز…');
    try { local = await getMedia(kind); } catch (e) { hideStage(); alertBox('مش قادر أوصل للمايك/الكاميرا'); send({ t: 'hangup' }); return; }
    await makePc();
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    paintLocal();
    if (pending) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(pending.sdp));
        var a = await pc.createAnswer();
        await pc.setLocalDescription(a);
        send({ t: 'answer', sdp: pc.localDescription });
      } catch (e) { alertBox('الاتصال فشل'); }
      pending = null;
    }
  }

  function decline() { send({ t: 'hangup' }); hideRing(); ringing = false; pending = null; }

  function end(notify) {
    if (notify) send({ t: 'hangup' });
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (local) { local.getTracks().forEach(function (t) { t.stop(); }); local = null; }
    remote = null;
    hideStage();
    hideRing();
    ringing = false;
    pending = null;
  }

  function showRing(k) {
    var r = $('ring-sheet');
    if (!r) return;
    $('ring-kind').textContent = k === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية';
    r.classList.remove('hidden');
  }
  function hideRing() { var r = $('ring-sheet'); if (r) r.classList.add('hidden'); }

  function showStage(txt) {
    var s = $('call-stage');
    if (!s) return;
    s.classList.remove('hidden');
    s.classList.toggle('video', kind === 'video');
    setStageText(txt || '');
  }
  function setStageText(t) { var n = $('call-status'); if (n) n.textContent = t || ''; }
  function hideStage() { var s = $('call-stage'); if (s) s.classList.add('hidden'); }

  function alertBox(msg) {
    var n = $('call-toast');
    if (!n) { if (window.XL7App) window.XL7App.toast(msg); return; }
    n.textContent = msg;
    n.classList.remove('hidden');
    setTimeout(function () { n.classList.add('hidden'); }, 3600);
  }

  window.XL7Call = C;
})();
