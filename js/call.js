/* Xl7 — voice & video calls (Messenger-class WebRTC). */
(function () {
  'use strict';
  var C = {};
  var S = null, chan = null, cid = 'c-' + Math.random().toString(36).slice(2, 9);
  var pc = null, local = null, remote = null, kind = 'audio';
  var pending = null, ringing = false, outbound = false;
  var iceQ = [], timer = null, timerStart = 0, ringTimer = null, vibTimer = null;
  var facing = 'user';
  var ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  var RING_TIMEOUT = 45000;

  function $(id) { return document.getElementById(id); }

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
        if (n) n.textContent = 'على نفس الشبكة شغّالة. عبر الداتا محتاجة TURN.';
      }
    } catch (e) { /* keep STUN */ }
  }

  function wire() {
    var one = $('btn-call');
    if (one) one.addEventListener('click', function () { openChooser(); });
    var ca = $('choose-audio'), cv = $('choose-video'), cc = $('choose-close'), csh = $('call-choose');
    if (ca) ca.addEventListener('click', function () { closeChooser(); start('audio'); });
    if (cv) cv.addEventListener('click', function () { closeChooser(); start('video'); });
    if (cc) cc.addEventListener('click', closeChooser);
    if (csh) csh.addEventListener('click', function (e) { if (e.target === csh) closeChooser(); });
    var hang = $('call-hang');
    if (hang) hang.addEventListener('click', function () { end(true); });
    var acc = $('ring-accept'), dec = $('ring-decline');
    if (acc) acc.addEventListener('click', function () { accept(); });
    if (dec) dec.addEventListener('click', function () { decline(); });
    var MIC_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>';
    var MIC_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a3 3 0 00-3 3v5"/><path d="M15 9.3V6a3 3 0 00-3-3"/><path d="M5.5 11.5a6.5 6.5 0 0011.2 4.5M12 18v3"/><path d="M3 3l18 18"/></svg>';
    var CAM_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 11l6-3.5v9L15.5 13z"/></svg>';
    var CAM_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 6H12.5a3 3 0 013 3v2.5"/><path d="M2.5 8.5v6.5a3 3 0 003 3h7"/><path d="M15.5 11l6-3.5v9l-3.2-1.9"/><path d="M3 3l18 18"/></svg>';
    var mute = $('call-mute');
    if (mute) mute.addEventListener('click', function () {
      if (!local) return;
      var t = local.getAudioTracks()[0];
      if (!t) return;
      t.enabled = !t.enabled;
      mute.classList.toggle('off', !t.enabled);
      mute.innerHTML = t.enabled ? MIC_ON : MIC_OFF;
      mute.setAttribute('aria-label', t.enabled ? 'كتم' : 'إلغاء الكتم');
    });
    var cam = $('call-cam');
    if (cam) cam.addEventListener('click', function () {
      if (!local) return;
      var tracks = getVideoTracks();
      tracks.forEach(function (t) { t.enabled = !t.enabled; });
      var on = tracks.length && tracks[0].enabled;
      cam.classList.toggle('off', !on);
      cam.innerHTML = on ? CAM_ON : CAM_OFF;
      cam.setAttribute('aria-label', on ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا');
    });
    var flip = $('call-flip');
    if (flip) flip.addEventListener('click', function () { flipCamera(); });
    var rem = $('call-remote');
    if (rem) rem.addEventListener('dblclick', swapFocus);
    var localV = $('call-local');
    if (localV) localV.addEventListener('click', swapFocus);
  }

  function openChooser() {
    var s = $('call-choose');
    if (!s) { start('audio'); return; }
    s.classList.remove('hidden');
  }
  function closeChooser() {
    var s = $('call-choose');
    if (s) s.classList.add('hidden');
  }

  function mediaError(e) {
    var n = (e && e.name) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError') {
      return 'الميكروفون/الكاميرا مرفوضين. افتح إعدادات المتصفح للموقع واسمح بالوصول، وبعدين جرّب تاني.';
    }
    if (n === 'NotFoundError' || n === 'OverconstrainedError') {
      return kind === 'video' ? 'مفيش كاميرا متاحة على الجهاز ده. جرّب مكالمة صوت.' : 'مفيش ميكروفون متاح على الجهاز ده.';
    }
    if (n === 'NotReadableError') return 'الكاميرا/المايك مشغولين في تطبيق تاني. اقفله وجرّب تاني.';
    return 'مش قادر أفتح الميكروفون/الكاميرا. جرّب تاني.';
  }

  function getVideoTracks() {
    var out = [];
    if (local) local.getVideoTracks().forEach(function (t) { out.push(t); });
    return out;
  }

  function send(obj) {
    obj.from = cid;
    obj.seat = S.seat;
    try { chan.send({ type: 'broadcast', event: 'sig', payload: obj }); } catch (e) {}
  }

  async function getMedia(k) {
    var constraints = k === 'video'
      ? {
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: {
            facingMode: facing,
            width: { ideal: 720 },
            height: { ideal: 1280 },
            frameRate: { ideal: 30, max: 30 }
          }
        }
      : { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false };
    return navigator.mediaDevices.getUserMedia(constraints);
  }

  async function flipCamera() {
    if (!local || kind !== 'video' || !pc) return;
    facing = facing === 'user' ? 'environment' : 'user';
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: false
      });
      var nt = stream.getVideoTracks()[0];
      var old = local.getVideoTracks()[0];
      if (old) { old.stop(); local.removeTrack(old); }
      local.addTrack(nt);
      var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; });
      if (sender) await sender.replaceTrack(nt);
      paintLocal();
      var lv = $('call-local');
      if (lv) { lv.classList.toggle('mirrored', facing === 'user'); lv.classList.toggle('no-mirror', facing !== 'user'); }
    } catch (e) {
      facing = facing === 'user' ? 'environment' : 'user';
    }
  }

  async function start(k) {
    if (pc || ringing) return;
    kind = k;
    outbound = true;
    facing = 'user';
    showStage('بتنادي…');
    setCallAvatar(true);
    try {
      local = await getMedia(k);
    } catch (e) {
      hideStage();
      alertBox(mediaError(e));
      return;
    }
    send({ t: 'ring', kind: k });
    await makePc();
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    var off = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: k === 'video' });
    await pc.setLocalDescription(off);
    send({ t: 'offer', kind: k, sdp: pc.localDescription });
    paintLocal();
    startRingTimeout();
  }

  async function makePc() {
    iceQ = [];
    pc = new RTCPeerConnection({ iceServers: ICE, iceCandidatePoolSize: 4 });
    pc.onicecandidate = function (e) {
      if (e.candidate) send({ t: 'ice', cand: e.candidate });
    };
    pc.ontrack = function (e) {
      remote = e.streams[0] || (e.track ? new MediaStream([e.track]) : null);
      var v = $('call-remote');
      if (v && remote) {
        v.srcObject = remote;
        v.play().catch(function () {});
      }
      onConnected();
    };
    pc.onconnectionstatechange = function () {
      if (!pc) return;
      var st = pc.connectionState;
      if (st === 'connected') onConnected();
      else if (st === 'failed') setStageText('فشل الاتصال');
      else if (st === 'disconnected') setStageText('الاتصال ضعيف…');
    };
    pc.oniceconnectionstatechange = function () {
      if (!pc) return;
      var st = pc.iceConnectionState;
      if (st === 'failed') setStageText('فشل الاتصال');
      if (st === 'disconnected') setStageText('الاتصال ضعيف…');
    };
  }

  function onConnected() {
    clearRingTimeout();
    setStageText('متصل');
    setCallAvatar(false);
    startTimer();
    var stage = $('call-stage');
    if (stage) stage.classList.add('connected');
  }

  function paintLocal() {
    var lv = $('call-local');
    if (lv) {
      lv.classList.toggle('mirrored', facing === 'user');
      lv.classList.toggle('no-mirror', facing !== 'user');
    }
    var v = $('call-local');
    if (v && local) {
      v.srcObject = local;
      v.muted = true;
      v.play().catch(function () {});
    }
  }

  async function flushIce() {
    if (!pc || !pc.remoteDescription) return;
    while (iceQ.length) {
      var c = iceQ.shift();
      try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
    }
  }

  async function onSig(p) {
    if (!p || p.from === cid) return;
    if (p.t === 'ring') {
      if (pc || ringing) { send({ t: 'busy' }); return; }
      ringing = true;
      outbound = false;
      kind = p.kind || 'audio';
      showRing(kind);
      startRingTimeout();
      return;
    }
    if (p.t === 'offer') {
      pending = p;
      kind = p.kind || kind;
      if (!ringing) {
        ringing = true;
        showRing(kind);
        startRingTimeout();
      }
      return;
    }
    if (p.t === 'answer' && pc) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        await flushIce();
        onConnected();
      } catch (e) {}
      return;
    }
    if (p.t === 'ice') {
      if (!p.cand) return;
      if (pc && pc.remoteDescription) {
        try { await pc.addIceCandidate(new RTCIceCandidate(p.cand)); } catch (e) {}
      } else {
        iceQ.push(p.cand);
      }
      return;
    }
    if (p.t === 'hangup' || p.t === 'busy') {
      var wasRinging = ringing || outbound;
      end(false);
      if (p.t === 'busy') alertBox('الطرف التاني مشغول');
      else if (wasRinging && outbound) alertBox('مفيش رد');
      return;
    }
  }

  async function accept() {
    hideRing();
    ringing = false;
    clearRingTimeout();
    showStage('بنجهّز…');
    setCallAvatar(true);
    try {
      local = await getMedia(kind);
    } catch (e) {
      hideStage();
      alertBox('مش قادر أوصل للمايك/الكاميرا');
      send({ t: 'hangup' });
      return;
    }
    await makePc();
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    paintLocal();
    if (pending) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(pending.sdp));
        await flushIce();
        var a = await pc.createAnswer();
        await pc.setLocalDescription(a);
        send({ t: 'answer', sdp: pc.localDescription });
      } catch (e) {
        alertBox('الاتصال فشل');
        end(true);
      }
      pending = null;
    }
  }

  function decline() {
    send({ t: 'hangup' });
    hideRing();
    ringing = false;
    pending = null;
    clearRingTimeout();
  }

  function end(notify) {
    if (notify) send({ t: 'hangup' });
    clearRingTimeout();
    stopTimer();
    stopVib();
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (local) {
      local.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      local = null;
    }
    remote = null;
    iceQ = [];
    pending = null;
    ringing = false;
    outbound = false;
    facing = 'user';
    var mute = $('call-mute'), cam = $('call-cam');
    if (mute) {
      mute.classList.remove('off');
      mute.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>';
    }
    if (cam) {
      cam.classList.remove('off');
      cam.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 11l6-3.5v9L15.5 13z"/></svg>';
    }
    var stage = $('call-stage');
    if (stage) { stage.classList.remove('connected'); stage.classList.remove('swapped'); }
    hideStage();
    hideRing();
    setCallAvatar(false);
  }

  function startRingTimeout() {
    clearRingTimeout();
    ringTimer = setTimeout(function () {
      if (ringing || (outbound && !timerStart)) {
        if (outbound) send({ t: 'hangup' });
        end(false);
        if (outbound) alertBox('مفيش رد');
      }
    }, RING_TIMEOUT);
  }
  function clearRingTimeout() {
    if (ringTimer) { clearTimeout(ringTimer); ringTimer = null; }
  }

  function startTimer() {
    if (timer) return;
    timerStart = Date.now();
    tickTimer();
    timer = setInterval(tickTimer, 1000);
  }
  function tickTimer() {
    var el = $('call-timer');
    if (!el || !timerStart) return;
    var s = Math.floor((Date.now() - timerStart) / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    el.textContent = m + ':' + (s < 10 ? '0' : '') + s;
    el.classList.remove('hidden');
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    timerStart = 0;
    var el = $('call-timer');
    if (el) { el.textContent = ''; el.classList.add('hidden'); }
  }

  function showRing(k) {
    var r = $('ring-sheet');
    if (!r) return;
    var label = $('ring-kind');
    if (label) label.textContent = k === 'video' ? 'مكالمة فيديو واردة' : 'مكالمة صوتية واردة';
    var sub = $('ring-from');
    if (sub) {
      var other = (S.members || []).find(function (m) { return m.seat !== S.seat; });
      sub.textContent = other && other.name ? other.name : 'الطرف التاني';
    }
    r.classList.remove('hidden');
    r.classList.add('ringing');
    startVib();
  }
  function hideRing() {
    var r = $('ring-sheet');
    if (r) { r.classList.add('hidden'); r.classList.remove('ringing'); }
    stopVib();
  }
  function startVib() {
    stopVib();
    if (!navigator.vibrate) return;
    try { navigator.vibrate([200, 120, 200, 120, 200, 600]); } catch (e) {}
    vibTimer = setInterval(function () {
      try { navigator.vibrate([200, 120, 200, 600]); } catch (e) {}
    }, 1400);
  }
  function stopVib() {
    if (vibTimer) { clearInterval(vibTimer); vibTimer = null; }
    if (navigator.vibrate) try { navigator.vibrate(0); } catch (e) {}
  }

  function showStage(txt) {
    var s = $('call-stage');
    if (!s) return;
    s.classList.remove('hidden');
    s.classList.toggle('video', kind === 'video');
    s.classList.toggle('audio-only', kind !== 'video');
    var cam = $('call-cam'), flip = $('call-flip');
    if (cam) cam.classList.toggle('hidden', kind !== 'video');
    if (flip) flip.classList.toggle('hidden', kind !== 'video');
    setStageText(txt || '');
  }
  function setStageText(t) {
    var n = $('call-status');
    if (n) n.textContent = t || '';
  }
  function hideStage() {
    var s = $('call-stage');
    if (s) s.classList.add('hidden');
    var rv = $('call-remote'), lv = $('call-local');
    if (rv) rv.srcObject = null;
    if (lv) lv.srcObject = null;
  }

  function setCallAvatar(show) {
    var a = $('call-avatar');
    if (!a) return;
    a.classList.toggle('hidden', !show || kind === 'video');
    if (show) {
      var other = (S.members || []).find(function (m) { return m.seat !== S.seat; });
      var name = (other && other.name) || '·';
      a.textContent = name.charAt(0);
      var nm = $('call-peer-name');
      if (nm) nm.textContent = name;
    }
  }

  function swapFocus() {
    if (kind !== 'video') return;
    var stage = $('call-stage');
    if (stage) stage.classList.toggle('swapped');
  }

  function alertBox(msg) {
    var n = $('call-toast');
    if (!n) {
      if (window.XL7App && window.XL7App.toast) window.XL7App.toast(msg);
      return;
    }
    n.textContent = msg;
    n.classList.remove('hidden');
    clearTimeout(n._t);
    n._t = setTimeout(function () { n.classList.add('hidden'); }, 3400);
  }

  window.XL7Call = C;
})();

