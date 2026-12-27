/* Xl7 — world-class voice & video calls (pure unfiltered WebRTC, orientation-aware
   camera constraints, draggable PiP with single-tap swap, auto-hide controls,
   soft Web Audio ringtones, and automatic ICE restart). */
(function () {
  'use strict';
  var C = {};
  var S = null, chan = null, cid = 'c-' + Math.random().toString(36).slice(2, 9);
  var pc = null, local = null, remote = null, kind = 'audio';
  var pending = null, ringing = false, outbound = false;
  var iceQ = [], timer = null, timerStart = 0, ringTimer = null, vibTimer = null;
  var toneTimer = null, toneCtx = null, hideTimer = null, restartTimer = null;
  var facing = 'user';
  var camEnabled = true;
  var micEnabled = true;
  var speakerOn = true;
  var flipping = false;
  var videoDevices = [];
  var deviceIdx = 0;
  var previewStream = null;
  var previewGen = 0;
  var statsTimer = null;
  var prevRxLost = 0, prevRxRecv = 0;
  var reconnTimer = null, reconnLeft = 0;
  var lastRestartAt = 0;
  var callGen = 0;

  var ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  var RING_TIMEOUT = 45000;

  var MIC_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>';
  var MIC_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a3 3 0 00-3 3v5"/><path d="M15 9.3V6a3 3 0 00-3-3"/><path d="M5.5 11.5a6.5 6.5 0 0011.2 4.5M12 18v3"/><path d="M3 3l18 18"/></svg>';
  var CAM_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 11l6-3.5v9L15.5 13z"/></svg>';
  var CAM_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 6H12.5a3 3 0 013 3v2.5"/><path d="M2.5 8.5v6.5a3 3 0 003 3h7"/><path d="M15.5 11l6-3.5v9l-3.2-1.9"/><path d="M3 3l18 18"/></svg>';
  var SPK_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/></svg>';
  var SPK_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>';

  function $(id) { return document.getElementById(id); }

  C.init = function (state) {
    S = state;
    var chName = 'xl7-calls' + (/[?&]callchan=([a-z0-9]+)/.test(location.search) ? '-' + RegExp.$1 : '');
    chan = S.sb.channel(chName, { config: { broadcast: { self: false } } });
    chan.on('broadcast', { event: 'sig' }, function (p) { onSig(p.payload || {}); }).subscribe();
    wire();
    wireDraggablePip();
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
    } catch (e) {}
  }

  /* ---------------- soft Web Audio ringback / incoming chime ---------------- */
  function startRingTone(incoming) {
    stopRingTone();
    function playChime() {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!toneCtx) toneCtx = new Ctx();
        if (toneCtx.state === 'suspended') toneCtx.resume().catch(function () {});
        var now = toneCtx.currentTime;
        var notes = incoming ? [587.33, 783.99] : [440, 480];
        notes.forEach(function (freq, idx) {
          var o = toneCtx.createOscillator();
          var g = toneCtx.createGain();
          o.type = 'sine';
          o.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, now);
          var t0 = now + (incoming ? idx * 0.16 : 0);
          g.gain.exponentialRampToValueAtTime(incoming ? 0.055 : 0.025, t0 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + (incoming ? 0.42 : 0.65));
          o.connect(g);
          g.connect(toneCtx.destination);
          o.start(t0);
          o.stop(t0 + (incoming ? 0.46 : 0.7));
        });
      } catch (e) {}
    }
    playChime();
    toneTimer = setInterval(playChime, incoming ? 1900 : 2800);
  }
  function stopRingTone() {
    if (toneTimer) { clearInterval(toneTimer); toneTimer = null; }
  }

  /* ---------------- auto-hide video controls on tap ---------------- */
  function bumpChrome() {
    var stage = $('call-stage');
    if (!stage) return;
    stage.classList.remove('chrome-hidden');
    clearTimeout(hideTimer);
    if (kind === 'video' && stage.classList.contains('connected')) {
      hideTimer = setTimeout(function () {
        if (kind === 'video' && stage.classList.contains('connected')) {
          stage.classList.add('chrome-hidden');
        }
      }, 4200);
    }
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

    var stage = $('call-stage');
    if (stage) stage.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.call-btn, .call-local')) return;
      if (kind !== 'video' || !stage.classList.contains('connected')) return;
      if (stage.classList.contains('swapped') && e.target && e.target.id === 'call-remote') {
        swapFocus();
        bumpChrome();
        return;
      }
      if (stage.classList.contains('chrome-hidden')) bumpChrome();
      else { clearTimeout(hideTimer); stage.classList.add('chrome-hidden'); }
    });

    var mute = $('call-mute');
    if (mute) mute.addEventListener('click', function () {
      if (!local) return;
      var t = local.getAudioTracks()[0];
      if (!t) return;
      micEnabled = !micEnabled;
      t.enabled = micEnabled;
      mute.classList.toggle('off', !micEnabled);
      mute.innerHTML = micEnabled ? MIC_ON : MIC_OFF;
      mute.setAttribute('aria-label', micEnabled ? 'كتم' : 'إلغاء الكتم');
      bumpChrome();
    });

    var cam = $('call-cam');
    if (cam) cam.addEventListener('click', function () {
      if (!local) return;
      camEnabled = !camEnabled;
      getVideoTracks().forEach(function (t) { t.enabled = camEnabled; });
      cam.classList.toggle('off', !camEnabled);
      cam.innerHTML = camEnabled ? CAM_ON : CAM_OFF;
      cam.setAttribute('aria-label', camEnabled ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا');
      if (stage) stage.classList.toggle('local-cam-off', !camEnabled);
      bumpChrome();
    });

    var flip = $('call-flip');
    if (flip) flip.addEventListener('click', function () { flipCamera(); bumpChrome(); });

    var spk = $('call-speaker');
    if (spk) spk.addEventListener('click', function () { toggleSpeaker(); bumpChrome(); });

    var rbtn = $('call-reconnect-btn');
    if (rbtn) rbtn.addEventListener('click', function () {
      rbtn.classList.add('hidden');
      startReconnectCountdown(10);
      tryIceRestart();
      bumpChrome();
    });
  }

  async function toggleSpeaker() {
    speakerOn = !speakerOn;
    var spk = $('call-speaker');
    if (spk) {
      spk.classList.toggle('off', !speakerOn);
      spk.innerHTML = speakerOn ? SPK_ON : SPK_OFF;
      spk.setAttribute('aria-label', speakerOn ? 'مكبر الصوت' : 'كتم الصوت الصادر');
    }
    var rem = $('call-remote');
    if (!rem) return;
    rem.muted = !speakerOn;
    if (speakerOn && typeof rem.setSinkId === 'function' && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        var devs = await navigator.mediaDevices.enumerateDevices();
        var outs = devs.filter(function (d) { return d.kind === 'audiooutput'; });
        var target = outs.find(function (d) { return /speaker|default/i.test(d.label || d.deviceId); });
        if (target) await rem.setSinkId(target.deviceId);
      } catch (e) { /* browser manages output routing */ }
    }
  }

  /* Draggable PiP with smooth corner snapping on touch & mouse */
  function wireDraggablePip() {
    var pip = $('call-local');
    if (!pip || pip.dataset.dragWired) return;
    pip.dataset.dragWired = '1';

    var startX = 0, startY = 0, origL = 0, origT = 0, moved = false, dragging = false;

    pip.addEventListener('pointerdown', function (e) {
      if (kind !== 'video') return;
      var stage = $('call-stage');
      if (stage && stage.classList.contains('swapped')) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      var r = pip.getBoundingClientRect();
      origL = r.left;
      origT = r.top;
      pip.style.transition = 'none';
      pip.style.left = origL + 'px';
      pip.style.top = origT + 'px';
      pip.style.right = 'auto';
      pip.style.bottom = 'auto';
      pip.style.insetInlineEnd = 'auto';
      try { pip.setPointerCapture(e.pointerId); } catch (err) {}
    });

    pip.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      var maxL = window.innerWidth - pip.offsetWidth - 10;
      var maxT = window.innerHeight - pip.offsetHeight - 108;
      pip.style.left = Math.max(10, Math.min(maxL, origL + dx)) + 'px';
      pip.style.top = Math.max(14, Math.min(maxT, origT + dy)) + 'px';
    });

    function finish() {
      if (!dragging) return;
      dragging = false;
      pip.style.transition = 'left .26s cubic-bezier(.16,1,.3,1), top .26s cubic-bezier(.16,1,.3,1), transform .2s ease';
      if (!moved) {
        swapFocus();
        bumpChrome();
        return;
      }
      var r = pip.getBoundingClientRect();
      var snapLeft = (r.left + r.width / 2) < window.innerWidth / 2;
      var snapTop = (r.top + r.height / 2) < window.innerHeight / 2;
      pip.style.left = (snapLeft ? 14 : window.innerWidth - pip.offsetWidth - 14) + 'px';
      pip.style.top = (snapTop ? 18 : window.innerHeight - pip.offsetHeight - 122) + 'px';
      bumpChrome();
    }
    pip.addEventListener('pointerup', finish);
    pip.addEventListener('pointercancel', finish);
    pip.addEventListener('click', function () {
      var stage = $('call-stage');
      if (stage && stage.classList.contains('swapped')) { swapFocus(); bumpChrome(); }
    });
  }

  function resetPipPosition() {
    var pip = $('call-local');
    if (!pip) return;
    pip.style.left = '';
    pip.style.top = '';
    pip.style.right = '';
    pip.style.bottom = '';
    pip.style.insetInlineEnd = '';
    pip.style.transition = '';
  }

  function stopChoosePreview() {
    previewGen++;
    if (previewStream) {
      previewStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      previewStream = null;
    }
    var pv = $('choose-preview');
    if (pv) pv.srcObject = null;
    var wrap = $('choose-preview-wrap');
    if (wrap) wrap.classList.add('hidden');
  }

  async function startChoosePreview() {
    stopChoosePreview();
    var wrap = $('choose-preview-wrap');
    var pv = $('choose-preview');
    if (!wrap || !pv || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    var myGen = previewGen;
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'user' } }, audio: false });
      if (myGen !== previewGen) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        return;
      }
      previewStream = stream;
      pv.srcObject = stream;
      pv.muted = true;
      pv.play().catch(function () {});
      wrap.classList.remove('hidden');
    } catch (e) {
      wrap.classList.add('hidden');
    }
  }

  function openChooser() {
    var s = $('call-choose');
    if (!s) { start('audio'); return; }
    s.classList.remove('hidden');
    startChoosePreview();
  }
  function closeChooser() {
    stopChoosePreview();
    var s = $('call-choose');
    if (s) s.classList.add('hidden');
  }
  C.closeChooser = closeChooser;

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

  /* Orientation-aware camera constraints so faces look crisp & never over-cropped */
  function preferredVideoConstraints(fm) {
    /* plain default of the camera: no forced resolution and no aspect ratio, so the
       phone hands over its whole field of view instead of cropping it to 9:16 */
    return {
      facingMode: { ideal: fm },
      frameRate: { ideal: 30, max: 30 }
    };
  }

  async function getMedia(k) {
    var audioCfg = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (k !== 'video') {
      return navigator.mediaDevices.getUserMedia({ audio: audioCfg, video: false });
    }
    var tries = [
      { audio: audioCfg, video: preferredVideoConstraints(facing) },
      { audio: audioCfg, video: { facingMode: { ideal: facing } } },
      { audio: audioCfg, video: true }
    ];
    var lastErr = null;
    for (var i = 0; i < tries.length; i++) {
      try {
        var stream = await navigator.mediaDevices.getUserMedia(tries[i]);
        updateVideoDevices();
        return stream;
      } catch (err) {
        lastErr = err;
        if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) throw err;
      }
    }
    throw lastErr || new Error('camera_unavailable');
  }

  async function updateVideoDevices() {
    try {
      var list = await navigator.mediaDevices.enumerateDevices();
      videoDevices = list.filter(function (d) { return d.kind === 'videoinput'; });
    } catch (e) { videoDevices = []; }
  }

  function applyMirrorFromTrack(track) {
    var lv = $('call-local');
    if (!lv) return;
    var isFront = facing === 'user';
    try {
      var st = track && track.getSettings ? track.getSettings() : {};
      if (st.facingMode === 'environment') isFront = false;
      else if (st.facingMode === 'user') isFront = true;
    } catch (e) {}
    lv.classList.toggle('mirrored', isFront);
    lv.classList.toggle('no-mirror', !isFront);
  }

  async function flipCamera() {
    if (!local || kind !== 'video' || !pc || flipping) return;
    flipping = true;
    var flipBtn = $('call-flip');
    if (flipBtn) flipBtn.classList.add('spinning');

    var nextFacing = facing === 'user' ? 'environment' : 'user';
    var stream = null;
    try {
      try {
        var exact = preferredVideoConstraints(nextFacing);
        exact.facingMode = { exact: nextFacing };
        stream = await navigator.mediaDevices.getUserMedia({ video: exact, audio: false });
      } catch (e1) {
        if (videoDevices.length > 1) {
          deviceIdx = (deviceIdx + 1) % videoDevices.length;
          stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: videoDevices[deviceIdx].deviceId } },
            audio: false
          });
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: nextFacing } },
            audio: false
          });
        }
      }
      var nt = stream.getVideoTracks()[0];
      if (!nt) throw new Error('no_track');
      nt.enabled = camEnabled;
      facing = nextFacing;

      var sender = pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; });
      if (sender) await sender.replaceTrack(nt);

      var old = local.getVideoTracks()[0];
      local.addTrack(nt);
      if (old && old !== nt) {
        try { old.stop(); } catch (e) {}
        local.removeTrack(old);
      }
      paintLocal(nt);
    } catch (e) {
      if (stream) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) {} });
      alertBox('مفيش كاميرا تانية متاحة على الجهاز ده');
    } finally {
      flipping = false;
      if (flipBtn) setTimeout(function () { flipBtn.classList.remove('spinning'); }, 280);
    }
  }

  async function start(k) {
    if (pc || ringing) return;
    kind = k;
    outbound = true;
    facing = 'user';
    camEnabled = true;
    micEnabled = true;
    speakerOn = true;
    var muteBtn = $('call-mute'), camBtn = $('call-cam'), spkBtn = $('call-speaker');
    if (muteBtn) { muteBtn.classList.remove('off'); muteBtn.innerHTML = MIC_ON; muteBtn.setAttribute('aria-label', 'كتم'); }
    if (camBtn) { camBtn.classList.remove('off'); camBtn.innerHTML = CAM_ON; camBtn.setAttribute('aria-label', 'إيقاف الكاميرا'); }
    if (spkBtn) { spkBtn.classList.remove('off'); spkBtn.innerHTML = SPK_ON; spkBtn.setAttribute('aria-label', 'مكبر الصوت'); }
    resetPipPosition();
    showStage('بتنادي…');
    setCallAvatar(true);
    var myGen = ++callGen;
    try {
      var stream = await getMedia(k);
      if (myGen !== callGen) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) {} });
        return;
      }
      local = stream;
    } catch (e) {
      if (myGen !== callGen) return;
      hideStage();
      alertBox(mediaError(e));
      return;
    }
    startRingTone(false);
    send({ t: 'ring', kind: k });
    await makePc();
    if (myGen !== callGen || !pc || !local) return;
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    try {
      var off = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: k === 'video' });
      if (myGen !== callGen || !pc) return;
      await pc.setLocalDescription(off);
      send({ t: 'offer', kind: k, sdp: pc.localDescription });
      paintLocal();
      startRingTimeout();
    } catch (e) {
      if (myGen === callGen) { alertBox('الاتصال فشل'); end(true); }
    }
  }

  function clearReconnect() {
    if (reconnTimer) { clearInterval(reconnTimer); reconnTimer = null; }
    reconnLeft = 0;
    var btn = $('call-reconnect-btn');
    if (btn) btn.classList.add('hidden');
  }

  function showReconnectButton() {
    if (reconnTimer) { clearInterval(reconnTimer); reconnTimer = null; }
    setConnState('conn-fail', 'انقطع الاتصال');
    var btn = $('call-reconnect-btn');
    if (btn) btn.classList.remove('hidden');
  }

  function startReconnectCountdown(seconds) {
    if (reconnTimer) return;
    reconnLeft = seconds || 10;
    var btn = $('call-reconnect-btn');
    if (btn) btn.classList.add('hidden');
    setConnState('conn-weak', 'بنحاول نرجع الاتصال (' + reconnLeft + 'ث)');
    reconnTimer = setInterval(function () {
      reconnLeft--;
      if (reconnLeft <= 0) {
        showReconnectButton();
        return;
      }
      setConnState('conn-weak', 'بنحاول نرجع الاتصال (' + reconnLeft + 'ث)');
    }, 1000);
  }

  function stopStats() {
    if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
    prevRxLost = 0; prevRxRecv = 0;
    var q = $('call-quality');
    if (q) {
      q.classList.add('hidden');
      q.classList.remove('q-good', 'q-mid', 'q-bad');
    }
  }

  function paintQuality(rttMs, lossPct) {
    var q = $('call-quality');
    var lbl = $('call-quality-lbl');
    if (!q || !lbl) return;
    var cls = 'q-good', text = 'ممتازة';
    if (rttMs > 300 || lossPct > 5) { cls = 'q-bad'; text = 'ضعيفة'; }
    else if (rttMs >= 150 || lossPct >= 2) { cls = 'q-mid'; text = 'متوسطة'; }
    q.classList.remove('hidden', 'q-good', 'q-mid', 'q-bad');
    q.classList.add(cls);
    lbl.textContent = text;
  }

  function startStats() {
    stopStats();
    statsTimer = setInterval(async function () {
      if (!pc || typeof pc.getStats !== 'function') return;
      if (pc.connectionState && pc.connectionState !== 'connected') return;
      try {
        var stats = await pc.getStats();
        var rttMs = 0, rxRecv = 0, rxLost = 0;
        stats.forEach(function (rep) {
          if (rep.type === 'candidate-pair' && rep.state === 'succeeded' && rep.nominated !== false) {
            if (typeof rep.currentRoundTripTime === 'number') rttMs = Math.max(rttMs, rep.currentRoundTripTime * 1000);
          } else if (rep.type === 'remote-inbound-rtp' && typeof rep.roundTripTime === 'number') {
            rttMs = Math.max(rttMs, rep.roundTripTime * 1000);
          } else if (rep.type === 'inbound-rtp' && !rep.isRemote) {
            rxRecv += Number(rep.packetsReceived || 0);
            rxLost += Number(rep.packetsLost || 0);
          }
        });
        var dRecv = Math.max(0, rxRecv - prevRxRecv);
        var dLost = Math.max(0, rxLost - prevRxLost);
        prevRxRecv = rxRecv;
        prevRxLost = rxLost;
        var lossPct = (dRecv + dLost) > 0 ? (dLost / (dRecv + dLost)) * 100 : 0;
        paintQuality(rttMs, lossPct);
      } catch (e) { /* ignore transient stats errors */ }
    }, 2000);
  }

  async function tryIceRestart() {
    if (!pc) return;
    var now = Date.now();
    if (now - lastRestartAt < 3000) return;
    lastRestartAt = now;
    if (!outbound) {
      send({ t: 'restart_req' });
      return;
    }
    try {
      var off = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(off);
      send({ t: 'offer', kind: kind, sdp: pc.localDescription, restart: true });
    } catch (e) {}
  }

  function setConnState(cls, label) {
    var stage = $('call-stage');
    if (stage) {
      stage.classList.remove('conn-weak', 'conn-fail');
      if (cls) stage.classList.add(cls);
    }
    if (label) setStageText(label);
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
        v.muted = !speakerOn;
        v.setAttribute('playsinline', '');
        v.play().catch(function () {
          alertBox('اضغط على الشاشة لتشغيل الصوت');
          document.addEventListener('click', function () {
            if (v && v.srcObject) v.play().catch(function () {});
          }, { once: true });
        });
      }
      onConnected();
    };
    pc.onconnectionstatechange = function () {
      if (!pc) return;
      var st = pc.connectionState;
      clearTimeout(restartTimer);
      if (st === 'connected') { clearReconnect(); setConnState('', 'متصل'); onConnected(); }
      else if (st === 'failed') { showReconnectButton(); tryIceRestart(); }
      else if (st === 'disconnected') {
        startReconnectCountdown(10);
        tryIceRestart();
      }
    };
    pc.oniceconnectionstatechange = function () {
      if (!pc) return;
      var st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') { clearReconnect(); setConnState('', 'متصل'); }
      else if (st === 'failed') { showReconnectButton(); tryIceRestart(); }
      else if (st === 'disconnected') {
        startReconnectCountdown(10);
        tryIceRestart();
      }
    };
  }

  function onConnected() {
    clearRingTimeout();
    clearReconnect();
    stopRingTone();
    setConnState('', 'متصل');
    setCallAvatar(false);
    startTimer();
    startStats();
    var stage = $('call-stage');
    if (stage) stage.classList.add('connected');
    bumpChrome();
  }

  function paintLocal(track) {
    var lv = $('call-local');
    if (!lv || !local) return;
    lv.srcObject = local;
    lv.muted = true;
    lv.setAttribute('playsinline', '');
    lv.setAttribute('muted', '');
    applyMirrorFromTrack(track || local.getVideoTracks()[0]);
    lv.play().catch(function () {});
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
      if (p.restart && pc) {
        if (!p.sdp) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
          await flushIce();
          var ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          send({ t: 'answer', sdp: pc.localDescription });
        } catch (e) {}
        return;
      }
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
      if (pc.signalingState !== 'have-local-offer' || !p.sdp) return;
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
    if (p.t === 'restart_req' && pc && outbound) {
      tryIceRestart();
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
    stopChoosePreview();
    hideRing();
    stopRingTone();
    ringing = false;
    camEnabled = true;
    micEnabled = true;
    speakerOn = true;
    facing = 'user';
    resetPipPosition();
    clearRingTimeout();
    showStage('بنجهّز…');
    setCallAvatar(true);
    var myGen = ++callGen;
    try {
      var stream = await getMedia(kind);
      if (myGen !== callGen) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) {} });
        return;
      }
      local = stream;
    } catch (e) {
      if (myGen !== callGen) return;
      hideStage();
      alertBox(mediaError(e));
      send({ t: 'hangup' });
      return;
    }
    await makePc();
    if (myGen !== callGen || !pc || !local) return;
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    paintLocal();
    if (pending) {
      var offerPkt = pending;
      pending = null;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offerPkt.sdp));
        await flushIce();
        var a = await pc.createAnswer();
        if (myGen !== callGen || !pc) return;
        await pc.setLocalDescription(a);
        send({ t: 'answer', sdp: pc.localDescription });
      } catch (e) {
        if (myGen === callGen) {
          alertBox('الاتصال فشل');
          end(true);
        }
      }
    }
  }

  function decline() {
    send({ t: 'hangup' });
    hideRing();
    stopRingTone();
    ringing = false;
    pending = null;
    clearRingTimeout();
  }

  function end(notify) {
    callGen++;
    if (notify) send({ t: 'hangup' });
    stopChoosePreview();
    clearRingTimeout();
    clearReconnect();
    stopStats();
    clearTimeout(hideTimer);
    clearTimeout(restartTimer);
    stopRingTone();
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
    camEnabled = true;
    micEnabled = true;
    speakerOn = true;
    var mute = $('call-mute'), cam = $('call-cam'), spk = $('call-speaker');
    if (mute) { mute.classList.remove('off'); mute.innerHTML = MIC_ON; }
    if (cam) { cam.classList.remove('off'); cam.innerHTML = CAM_ON; }
    if (spk) { spk.classList.remove('off'); spk.innerHTML = SPK_ON; }
    var stage = $('call-stage');
    if (stage) {
      stage.classList.remove('connected', 'swapped', 'local-cam-off', 'chrome-hidden', 'conn-weak', 'conn-fail');
    }
    resetPipPosition();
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
    startRingTone(true);
  }
  function hideRing() {
    var r = $('ring-sheet');
    if (r) { r.classList.add('hidden'); r.classList.remove('ringing'); }
    stopVib();
    stopRingTone();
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
    s.classList.remove('hidden', 'chrome-hidden');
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
    if (!stage) return;
    resetPipPosition();
    stage.classList.toggle('swapped');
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
