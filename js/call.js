/* Xl7 — voice & video calls (Messenger-class WebRTC).
   Filters applied via canvas.captureStream so the peer sees them. */
(function () {
  'use strict';
  var C = {};
  var S = null, chan = null, cid = 'c-' + Math.random().toString(36).slice(2, 9);
  var pc = null, local = null, remote = null, kind = 'audio';
  var pending = null, ringing = false, outbound = false;
  var iceQ = [], timer = null, timerStart = 0, ringTimer = null, vibTimer = null;
  var filterId = 'none', filterStream = null, filterRaf = 0;
  var rawVideo = null, filterCanvas = null, filterCtx = null;
  var facing = 'user';
  var ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  var RING_TIMEOUT = 45000;

  var FILTERS = [
    { id: 'none',  name: 'عادي',   css: 'none' },
    { id: 'soft',  name: 'ناعم',   css: 'brightness(1.06) contrast(0.96) saturate(1.08) blur(0.3px)' },
    { id: 'warm',  name: 'دافئ',   css: 'sepia(0.22) saturate(1.15) brightness(1.04)' },
    { id: 'cool',  name: 'بارد',   css: 'hue-rotate(18deg) saturate(1.05) brightness(1.03)' },
    { id: 'vivid', name: 'حيوي',   css: 'saturate(1.45) contrast(1.08) brightness(1.02)' },
    { id: 'glow',  name: 'توهج',   css: 'brightness(1.1) contrast(0.92) saturate(1.2)' },
    { id: 'mono',  name: 'أبيض',   css: 'grayscale(1) contrast(1.08)' },
    { id: 'noir',  name: 'سينما',  css: 'grayscale(0.85) contrast(1.25) brightness(0.95)' }
  ];

  function $(id) { return document.getElementById(id); }

  C.init = function (state) {
    S = state;
    var chName = 'xl7-calls' + (/[?&]callchan=([a-z0-9]+)/.test(location.search) ? '-' + RegExp.$1 : '');
    chan = S.sb.channel(chName, { config: { broadcast: { self: false } } });
    chan.on('broadcast', { event: 'sig' }, function (p) { onSig(p.payload || {}); }).subscribe();
    wire();
    buildFilterStrip();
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
      mute.setAttribute('aria-label', t.enabled ? 'كتم' : 'إلغاء الكتم');
    });
    var cam = $('call-cam');
    if (cam) cam.addEventListener('click', function () {
      if (!local) return;
      var tracks = getVideoTracks();
      tracks.forEach(function (t) { t.enabled = !t.enabled; });
      var on = tracks.length && tracks[0].enabled;
      cam.classList.toggle('off', !on);
      cam.setAttribute('aria-label', on ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا');
    });
    var flip = $('call-flip');
    if (flip) flip.addEventListener('click', function () { flipCamera(); });
    var filt = $('call-filter');
    if (filt) filt.addEventListener('click', function () { toggleFilterBar(); });
    var rem = $('call-remote');
    if (rem) rem.addEventListener('dblclick', swapFocus);
    var localV = $('call-local');
    if (localV) localV.addEventListener('click', swapFocus);
  }

  function getVideoTracks() {
    var out = [];
    if (filterStream) filterStream.getVideoTracks().forEach(function (t) { out.push(t); });
    if (local) local.getVideoTracks().forEach(function (t) { out.push(t); });
    return out;
  }

  function buildFilterStrip() {
    var bar = $('filter-strip');
    if (!bar) return;
    bar.innerHTML = '';
    FILTERS.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'filter-chip' + (f.id === filterId ? ' on' : '');
      b.dataset.fid = f.id;
      b.innerHTML = '<span class="fc-preview" style="filter:' + f.css + '"></span><span class="fc-name">' + f.name + '</span>';
      b.addEventListener('click', function () { setFilter(f.id); });
      bar.appendChild(b);
    });
  }

  function toggleFilterBar() {
    var bar = $('filter-strip');
    if (!bar) return;
    bar.classList.toggle('hidden');
  }

  function setFilter(id) {
    filterId = id || 'none';
    var bar = $('filter-strip');
    if (bar) {
      bar.querySelectorAll('.filter-chip').forEach(function (c) {
        c.classList.toggle('on', c.dataset.fid === filterId);
      });
    }
    applyFilterToLocal();
  }

  function filterCss() {
    for (var i = 0; i < FILTERS.length; i++) if (FILTERS[i].id === filterId) return FILTERS[i].css;
    return 'none';
  }

  function stopFilterLoop() {
    if (filterRaf) { cancelAnimationFrame(filterRaf); filterRaf = 0; }
    if (filterStream) {
      filterStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      filterStream = null;
    }
    filterCanvas = null;
    filterCtx = null;
    rawVideo = null;
  }

  function applyFilterToLocal() {
    if (kind !== 'video' || !local) return;
    var css = filterCss();
    var lv = $('call-local');
    if (lv) lv.style.filter = css === 'none' ? '' : css;

    if (css === 'none') {
      stopFilterLoop();
      var vt = local.getVideoTracks()[0];
      if (vt && pc) {
        var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; });
        if (sender) sender.replaceTrack(vt).catch(function () {});
      }
      return;
    }
    startFilterLoop();
  }

  function startFilterLoop() {
    if (!local) return;
    var vt = local.getVideoTracks()[0];
    if (!vt) return;

    if (!rawVideo) {
      rawVideo = document.createElement('video');
      rawVideo.playsInline = true;
      rawVideo.muted = true;
      rawVideo.autoplay = true;
      rawVideo.srcObject = new MediaStream([vt]);
      rawVideo.play().catch(function () {});
    }

    if (!filterCanvas) {
      filterCanvas = document.createElement('canvas');
      filterCtx = filterCanvas.getContext('2d', { alpha: false });
    }

    function tick() {
      if (!rawVideo || !filterCtx || !local) return;
      var w = rawVideo.videoWidth || 640;
      var h = rawVideo.videoHeight || 480;
      if (w && h) {
        if (filterCanvas.width !== w) filterCanvas.width = w;
        if (filterCanvas.height !== h) filterCanvas.height = h;
        filterCtx.filter = filterCss();
        filterCtx.drawImage(rawVideo, 0, 0, w, h);
        filterCtx.filter = 'none';
      }
      filterRaf = requestAnimationFrame(tick);
    }

    if (!filterStream) {
      filterStream = filterCanvas.captureStream(24);
      var ft = filterStream.getVideoTracks()[0];
      if (ft && pc) {
        var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; });
        if (sender) sender.replaceTrack(ft).catch(function () {});
      }
    }
    if (filterRaf) cancelAnimationFrame(filterRaf);
    tick();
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
      stopFilterLoop();
      applyFilterToLocal();
      var sendTrack = (filterStream && filterStream.getVideoTracks()[0]) || nt;
      var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; });
      if (sender) await sender.replaceTrack(sendTrack);
      paintLocal();
    } catch (e) {
      facing = facing === 'user' ? 'environment' : 'user';
    }
  }

  async function start(k) {
    if (pc || ringing) return;
    kind = k;
    outbound = true;
    facing = 'user';
    filterId = 'none';
    showStage('بتنادي…');
    setCallAvatar(true);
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
    var v = $('call-local');
    if (v && local) {
      v.srcObject = local;
      v.muted = true;
      v.play().catch(function () {});
      v.style.filter = filterCss() === 'none' ? '' : filterCss();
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
    stopFilterLoop();
    filterId = 'none';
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
    if (mute) mute.classList.remove('off');
    if (cam) cam.classList.remove('off');
    var stage = $('call-stage');
    if (stage) { stage.classList.remove('connected'); stage.classList.remove('swapped'); }
    var bar = $('filter-strip');
    if (bar) bar.classList.add('hidden');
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
    var cam = $('call-cam'), flip = $('call-flip'), filt = $('call-filter');
    if (cam) cam.classList.toggle('hidden', kind !== 'video');
    if (flip) flip.classList.toggle('hidden', kind !== 'video');
    if (filt) filt.classList.toggle('hidden', kind !== 'video');
    setStageText(txt || '');
    buildFilterStrip();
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
    if (lv) { lv.srcObject = null; lv.style.filter = ''; }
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
