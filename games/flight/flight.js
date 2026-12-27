/* Xl7 Realistic Flight Simulator — Main Coordinator (PBR WebGL + Real Aero + Weather + Multiplayer) */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AIRCRAFT, WEATHERS, TIMES_OF_DAY, CHALLENGES, PHASE_LABELS,
  createFlightState, stepFlightPhysics
} from './physics.js';
import {
  groundHeightAt, buildAircraftMesh, updateAircraftRig, buildFlightWorld, makeNameplate
} from './world.js';
import { FlightAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const myName = params.get('name') || 'طيار';
const soundInit = params.get('sound') !== '0';

/* ---------------- Renderer & Software WebGL Guard ---------------- */
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch { return true; }
})();

const mount = document.getElementById('mount');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
} catch {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false });
  } catch (err) {
    window.__xl7ShowErr?.('تعذر تشغيل الرسومات ثلاثية الأبعاد (WebGL) على هذا المتصفح.\n' + String(err));
    throw err;
  }
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(window.innerWidth, window.innerHeight);
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 16000);
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
} catch {}

const audio = new FlightAudio();
audio.setEnabled(soundInit);

/* ---------------- Config & UI Setup ---------------- */
const cfg = {
  challenge: 'free',
  aircraft: 'c172',
  weather: 'clear',
  time: 'day',
  assist: 'realistic'
};

const selCh = document.getElementById('sel-challenge');
CHALLENGES.forEach(ch => {
  const o = document.createElement('option');
  o.value = ch.id;
  o.textContent = `${ch.name} — ${ch.desc}`;
  selCh.appendChild(o);
});
selCh.addEventListener('change', () => {
  cfg.challenge = selCh.value;
  const ch = CHALLENGES.find(c => c.id === cfg.challenge);
  if (ch) {
    cfg.aircraft = ch.aircraft;
    cfg.weather = ch.weather;
    cfg.time = ch.time;
    syncSegs();
  }
});

function buildSeg(id, items, key) {
  const box = document.getElementById(id);
  box.innerHTML = '';
  Object.values(items).forEach(it => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (cfg[key] === it.id ? ' on' : '');
    b.dataset.v = it.id;
    b.textContent = it.name;
    b.addEventListener('click', () => {
      cfg[key] = it.id;
      syncSegs();
    });
    box.appendChild(b);
  });
}
function syncSegs() {
  for (const [id, key] of [['seg-aircraft', 'aircraft'], ['seg-weather', 'weather'], ['seg-time', 'time'], ['seg-assist', 'assist']]) {
    document.querySelectorAll(`#${id} .chip`).forEach(el => el.classList.toggle('on', el.dataset.v === cfg[key]));
  }
}
buildSeg('seg-aircraft', AIRCRAFT, 'aircraft');
buildSeg('seg-weather', WEATHERS, 'weather');
buildSeg('seg-time', TIMES_OF_DAY, 'time');
document.querySelectorAll('#seg-assist .chip').forEach(el => {
  el.addEventListener('click', () => { cfg.assist = el.dataset.v; syncSegs(); });
});

/* ---------------- Runtime State ---------------- */
let sim = null;
let world = null;
let myRig = null;
let peerRig = null;
let peerNameLabel = null;
let camMode = 0; // 0: chase, 1: cockpit, 2: tower
let playing = false;
let prevTouchdownCount = 0;
let lastMpSend = 0;
let peerConnected = false;
let peerTarget = null;
const FIXED_DT = 1 / 120;
const MAX_SUBSTEPS = 6;
let physAccum = 0;

// Pre-allocated math helpers (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();

function clearSceneObjects() {
  const seenGeo = new Set();
  const seenMat = new Set();
  while (scene.children.length > 0) {
    const ch = scene.children[0];
    scene.remove(ch);
    ch.traverse?.(o => {
      if (o.geometry && !seenGeo.has(o.geometry)) {
        seenGeo.add(o.geometry);
        o.geometry.dispose?.();
      }
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (seenMat.has(m)) return;
          seenMat.add(m);
          m.map?.dispose?.();
          m.emissiveMap?.dispose?.();
          m.dispose?.();
        });
      }
    });
  }
  myRig = null;
  peerRig = null;
  peerNameLabel = null;
  world = null;
}

function startFlight() {
  clearSceneObjects();
  audio.init();
  sim = createFlightState(cfg);
  physAccum = 0;
  prevTouchdownCount = sim.touchdownCount;
  const wx = WEATHERS[sim.weatherId] || WEATHERS.clear;
  const tod = TIMES_OF_DAY[sim.timeId] || TIMES_OF_DAY.day;

  const skyCol = new THREE.Color(wx.skyHorizon).lerp(new THREE.Color(0x09111f), tod.nightFactor * 0.85);
  scene.background = skyCol;
  scene.fog = new THREE.FogExp2(skyCol.getHex(), wx.fogDensity);
  renderer.toneMappingExposure = wx.exposure * (tod.nightFactor > 0.6 ? 0.92 : 1.0);

  world = buildFlightWorld(scene, sim.rwyLen, wx, tod);
  myRig = buildAircraftMesh(sim.aircraftId, null);
  scene.add(myRig.root);
  myRig.root.position.set(sim.x, sim.y, sim.z);

  // Sync UI
  document.getElementById('thr').value = Math.round(sim.throttle * 100);
  document.getElementById('thr-val').textContent = `${Math.round(sim.throttle * 100)}%`;
  document.getElementById('start-ov').classList.add('hidden');
  document.getElementById('end-ov').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  camMode = 0;
  updateCamBtn();
  playing = true;
  if (peerTarget) ensurePeerMesh(peerTarget);
}

/* ---------------- Controls & Input ---------------- */
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!playing || !sim) return;
  if (e.code === 'KeyG') toggleGear();
  if (e.code === 'KeyF') cycleFlaps();
  if (e.code === 'KeyS' && e.shiftKey) toggleSpoilers();
  if (e.code === 'KeyC') cycleCam();
  if (e.code === 'KeyP') toggleAP();
  if (e.code === 'KeyL') toggleLights();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
let stickPid = null, stickX = 0, stickY = 0;
function moveStick(cx, cy) {
  const r = stick.getBoundingClientRect();
  const maxR = r.width * 0.36;
  let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
  stickX = dx / maxR; stickY = dy / maxR;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
stick.addEventListener('pointerdown', e => { stickPid = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e.clientX, e.clientY); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickPid) moveStick(e.clientX, e.clientY); });
const endStick = e => { if (e.pointerId !== stickPid) return; stickPid = null; stickX = stickY = 0; knob.style.transform = 'translate(-50%,-50%)'; };
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);

const thrEl = document.getElementById('thr');
const thrVal = document.getElementById('thr-val');
thrEl.addEventListener('input', () => {
  if (!sim) return;
  sim.throttle = Number(thrEl.value) / 100;
  thrVal.textContent = `${thrEl.value}%`;
});

let brakeHeld = false, rudLeft = false, rudRight = false;
function holdBtn(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); el.classList.add('on'); });
  const off = () => { fn(false); el.classList.remove('on'); };
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}
holdBtn('btn-brake', v => brakeHeld = v);
holdBtn('btn-rud-l', v => rudRight = v);
holdBtn('btn-rud-r', v => rudLeft = v);

function toggleGear() {
  if (!sim) return;
  const ac = AIRCRAFT[sim.aircraftId];
  if (!ac.gearRetractable) { sim.radioMsg = 'هذه الطائرة بعجلات ثابتة غير قابلة للطي.'; return; }
  sim.gearTarget = sim.gearTarget > 0.5 ? 0 : 1;
  audio.playServo();
}
function cycleFlaps() {
  if (!sim) return;
  const steps = [0, 0.35, 0.7, 1.0];
  const idx = steps.findIndex(v => Math.abs(v - sim.flapsTarget) < 0.08);
  sim.flapsTarget = steps[(idx + 1) % steps.length];
  audio.playServo();
}
function toggleSpoilers() {
  if (!sim) return;
  sim.spoilersTarget = sim.spoilersTarget > 0.5 ? 0 : 1;
  audio.playServo();
}
function toggleLights() {
  if (!sim) return;
  sim.landingLights = !sim.landingLights;
  sim.taxiLights = sim.landingLights;
}
function toggleAP() {
  if (!sim || sim.navFailed) return;
  sim.apEnabled = !sim.apEnabled;
  if (sim.apEnabled) { sim.apTargetAlt = Math.max(120, sim.alt); sim.apTargetHdg = sim.yaw; }
  document.getElementById('btn-ap').classList.toggle('on', sim.apEnabled);
}
function cycleCam() {
  camMode = (camMode + 1) % 3;
  updateCamBtn();
}
function updateCamBtn() {
  const names = ['خارجي', 'القمرة', 'برج المراقبة'];
  document.getElementById('btn-cam').textContent = `كاميرا: ${names[camMode]}`;
  if (myRig) myRig.cockpitGroup.visible = (camMode === 1);
}

document.getElementById('btn-gear').addEventListener('click', toggleGear);
document.getElementById('btn-flaps').addEventListener('click', cycleFlaps);
document.getElementById('btn-spoiler').addEventListener('click', toggleSpoilers);
document.getElementById('btn-lights').addEventListener('click', toggleLights);
document.getElementById('btn-elec').addEventListener('click', () => {
  if (!sim) return;
  sim.electricalOn = !sim.electricalOn;
  sim.radioMsg = sim.electricalOn ? 'تم تشغيل النظام الكهربائي.' : 'تحذير: تم فصل الكهرباء — المحرك والأجهزة متوقفة!';
  document.getElementById('btn-elec').classList.toggle('on', sim.electricalOn);
  audio.playRadioClick();
});
let sensitivity = 1.0;
const selSens = document.getElementById('sel-sens');
selSens.addEventListener('input', () => {
  sensitivity = Number(selSens.value) / 100;
  document.getElementById('sens-lbl').textContent = `${selSens.value}%`;
});
document.getElementById('btn-ap').addEventListener('click', toggleAP);
document.getElementById('btn-cam').addEventListener('click', cycleCam);
document.getElementById('btn-trim').addEventListener('click', () => {
  if (!sim) return;
  sim.trim = sim.trim > 0.35 ? -0.3 : sim.trim + 0.15;
  document.getElementById('btn-trim').textContent = `توازن: ${Math.round(sim.trim * 100)}`;
});
document.getElementById('btn-fail').addEventListener('click', () => {
  if (!sim) return;
  if (!sim.engineFailed) { sim.engineFailed = true; sim.radioMsg = 'طوارئ: تم تفعيل عطل المحرك التجريبي!'; }
  else { sim.engineFailed = false; sim.radioMsg = 'تم استعادة المحرك.'; }
  audio.playRadioClick();
});
document.getElementById('dock-toggle').addEventListener('click', () => {
  const d = document.getElementById('sys-dock');
  d.classList.toggle('collapsed');
  document.getElementById('dock-toggle').textContent = d.classList.contains('collapsed') ? '▴ إظهار الأزرار' : '▾ إخفاء الأزرار';
});
document.getElementById('btn-launch').addEventListener('click', startFlight);
document.getElementById('btn-retry').addEventListener('click', startFlight);
document.getElementById('btn-pause').addEventListener('click', () => {
  playing = false;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('start-ov').classList.remove('hidden');
});
document.getElementById('btn-end-menu').addEventListener('click', () => {
  document.getElementById('end-ov').classList.add('hidden');
  document.getElementById('start-ov').classList.remove('hidden');
});
function exitGame() {
  disposed = true;
  cancelAnimationFrame(rafId);
  clearTimeout(timerId);
  audio.dispose();
  clearSceneObjects();
  renderer.dispose();
  try { if (window.parent && window.parent !== window) { window.parent.postMessage({ xl7: 'game-close' }, '*'); return; } } catch {}
  window.history.back();
}
document.getElementById('btn-start-exit').addEventListener('click', exitGame);
const toggleSnd = () => {
  const on = !audio.enabled;
  audio.setEnabled(on);
  document.getElementById('btn-snd').textContent = on ? '🔊' : '🔇';
  document.getElementById('btn-menu-snd').textContent = on ? '🔊 صوت' : '🔇 صامت';
};
document.getElementById('btn-snd').addEventListener('click', toggleSnd);
document.getElementById('btn-menu-snd').addEventListener('click', toggleSnd);

/* ---------------- Live 2-Player Multiplayer Bridge (xl7mp) ---------------- */
function ensurePeerMesh(info) {
  const acId = info.aircraftId || 'c172';
  if (peerRig && peerRig.id === acId) return;
  if (peerRig) scene.remove(peerRig.root);
  peerRig = buildAircraftMesh(acId, 0x22c55e);
  peerNameLabel = makeNameplate(info.name || 'صديقك', '#22c55e');
  peerNameLabel.position.set(0, 7, 0);
  peerRig.root.add(peerNameLabel);
  scene.add(peerRig.root);
}

window.addEventListener('message', e => {
  const d = e.data;
  if (!d) return;
  if (d.xl7mp === 'presence') {
    peerConnected = d.peerCount > 0;
    const lbl = document.getElementById('mp-status');
    lbl.textContent = peerConnected ? `متصل: ${d.peer?.name || 'صديقك'}` : 'منفرد';
    if (!peerConnected && peerRig) peerRig.root.visible = false;
  }
  if (d.xl7mp === 'event' && d.event === 'state' && d.payload) {
    peerTarget = d.payload;
    if (playing) {
      ensurePeerMesh(d.payload);
      if (peerRig) peerRig.root.visible = true;
    }
  }
});
try { window.parent?.postMessage({ xl7mp: 'ready', room: 'flight' }, '*'); } catch {}

/* ---------------- Main Render & Physics Loop ---------------- */
let disposed = false;
let rafId = 0, timerId = 0;
let lastTime = performance.now();

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') { timerId = setTimeout(cb, 85); return; }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (disposed) { try { gl.deleteSync(sync); } catch {} return; }
    if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) timerId = setTimeout(poll, 5);
    else { gl.deleteSync(sync); timerId = setTimeout(cb, 80); }
  };
  timerId = setTimeout(poll, 5);
}

function readInput() {
  let pitch = stickY;
  let roll = stickX;
  let yaw = (rudRight ? 1 : 0) - (rudLeft ? 1 : 0);
  let throttleDelta = 0;

  if (keys['ArrowUp'] || keys['KeyW']) pitch += 0.9;
  if (keys['ArrowDown'] || keys['KeyS']) pitch -= 0.9;
  if (keys['ArrowLeft'] || keys['KeyA']) roll -= 0.9;
  if (keys['ArrowRight'] || keys['KeyD']) roll += 0.9;
  if (keys['KeyQ']) yaw -= 0.9;
  if (keys['KeyE']) yaw += 0.9;
  if (keys['ShiftLeft'] || keys['Equal']) throttleDelta += 0.7;
  if (keys['ControlLeft'] || keys['Minus']) throttleDelta -= 0.7;

  // Gamepad support
  try {
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      if (Math.abs(gp.axes[0]) > 0.1) roll = gp.axes[0];
      if (Math.abs(gp.axes[1]) > 0.1) pitch = gp.axes[1];
      if (Math.abs(gp.axes[2]) > 0.1) yaw = gp.axes[2];
    }
  } catch {}

  return {
    pitch: THREE.MathUtils.clamp(pitch * sensitivity, -1, 1),
    roll: THREE.MathUtils.clamp(roll * sensitivity, -1, 1),
    yaw: THREE.MathUtils.clamp(yaw * sensitivity, -1, 1),
    throttleDelta,
    brakes: brakeHeld || !!keys['KeyB']
  };
}

function updateHUD(s, ac) {
  document.getElementById('phase-lbl').textContent = PHASE_LABELS[s.phase] || s.phase;
  document.getElementById('v-spd').textContent = Math.round(s.ias * 1.94384);
  document.getElementById('v-alt').textContent = Math.round(s.alt * 3.28084);
  document.getElementById('v-vs').textContent = Math.round(s.vsFpm);
  const hdg = ((Math.round((-s.yaw * 180 / Math.PI) % 360)) + 360) % 360;
  document.getElementById('v-hdg').textContent = s.navFailed ? 'ERR' : String(hdg || 360).padStart(3, '0');
  document.getElementById('v-fuel').textContent = s.electricalOn ? Math.round((s.fuel / ac.fuelMax) * 100) : 'OFF';
  document.getElementById('v-g').textContent = `${s.loadG.toFixed(1)}G`;
  document.getElementById('v-egt').textContent = s.electricalOn ? Math.round(s.engineTemp) : '---';
  document.getElementById('v-brk').textContent = `${Math.round(s.brakes * 100)}%`;
  document.getElementById('radio-line').textContent = s.radioMsg;

  document.getElementById('btn-gear').textContent = `عجلات ${s.gear > 0.5 ? '✓' : 'مرفوعة'}`;
  document.getElementById('btn-gear').classList.toggle('on', s.gear > 0.5);
  document.getElementById('btn-flaps').textContent = `فلاب ${Math.round(s.flapsTarget * 100)}%`;
  document.getElementById('btn-flaps').classList.toggle('on', s.flapsTarget > 0.05);
  document.getElementById('btn-spoiler').classList.toggle('on', s.spoilersTarget > 0.5);
  document.getElementById('btn-lights').classList.toggle('on', s.landingLights);
  thrEl.value = Math.round(s.throttle * 100);
  thrVal.textContent = `${Math.round(s.throttle * 100)}%`;

  document.getElementById('w-stall').classList.toggle('hide', !s.stallWarn);
  document.getElementById('w-gpws').classList.toggle('hide', !s.gpwsPullUp);
  document.getElementById('w-gear').classList.toggle('hide', !s.gearWarn);
  document.getElementById('w-fuel').classList.toggle('hide', !s.lowFuelWarn);
  document.getElementById('w-eng').classList.toggle('hide', !s.engineFailed);
  document.getElementById('w-egt').classList.toggle('hide', !s.egtWarn);
  document.getElementById('w-aqua').classList.toggle('hide', !s.hydroplaning);
  document.getElementById('w-spd').classList.toggle('hide', !s.overspeed);

  // SVG Attitude Indicator
  const adi = document.getElementById('adi-horizon');
  const rollDeg = THREE.MathUtils.radToDeg(s.roll);
  const pitchPx = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(s.pitch) * 1.15, -34, 34);
  adi.setAttribute('transform', `translate(50 50) rotate(${rollDeg.toFixed(1)}) translate(-50 ${(-50 + pitchPx).toFixed(1)})`);
}

function showDebrief(s) {
  playing = false;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('end-ov').classList.remove('hidden');
  document.getElementById('end-title').textContent = s.crashed ? '💥 حادث أثناء الرحلة' : '✅ هبوط آمن واكتملت الرحلة';
  document.getElementById('end-sub').textContent = s.crashed ? s.crashReason : (s.hardLanding ? 'هبوط قوي نسبيًا — حاول تقليل السرعة العمودية.' : 'هبوط ناعم واحترافي!');
  document.getElementById('db-fpm').textContent = s.lastTouchdownFpm ? `${Math.round(s.lastTouchdownFpm)} fpm` : '-';
  document.getElementById('db-score').textContent = `${s.score}%`;
  document.getElementById('db-alt').textContent = `${Math.round(s.maxAlt * 3.28084)} ft`;
  document.getElementById('db-time').textContent = `${Math.floor(s.flightTime)}s`;
}

function tick() {
  if (disposed) return;
  const now = performance.now();
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (playing && sim && myRig && world) {
    const ac = AIRCRAFT[sim.aircraftId];
    const wx = WEATHERS[sim.weatherId] || WEATHERS.clear;
    const inp = readInput();
    physAccum = Math.min(physAccum + dt, FIXED_DT * MAX_SUBSTEPS);
    while (physAccum >= FIXED_DT) {
      stepFlightPhysics(sim, inp, FIXED_DT, groundHeightAt);
      physAccum -= FIXED_DT;
      if (sim.crashed || sim.parkedSuccess) { physAccum = 0; break; }
    }

    if (sim.calloutPending) {
      sim.calloutPending = 0;
      audio.playCallout();
    }
    if (sim.touchdownCount > prevTouchdownCount) {
      prevTouchdownCount = sim.touchdownCount;
      audio.playTouchdown(sim.lastTouchdownFpm);
    }
    if (sim.crashed) { audio.playCrash(); showDebrief(sim); }
    else if (sim.parkedSuccess) { showDebrief(sim); }

    // Apply transform & control surface animations
    _euler.set(sim.pitch, sim.yaw, sim.roll, 'YXZ');
    _quat.setFromEuler(_euler);
    myRig.root.position.set(sim.x, sim.y, sim.z);
    myRig.root.quaternion.copy(_quat);
    updateAircraftRig(myRig, sim);

    // Animate airport radar, wind sock, rain
    if (world.radarDish) world.radarDish.rotation.y += dt * 1.4;
    if (world.windSock) {
      world.windSock.rotation.y = Math.atan2(sim.windX, sim.windZ);
      world.windSock.rotation.z = -Math.PI * 0.48 + Math.min(0.45, Math.hypot(sim.windX, sim.windZ) * 0.02);
    }
    if (world.rainPoints) {
      world.rainPoints.position.set(sim.x, sim.y - 10, sim.z);
      const rp = world.rainPoints.geometry.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        let yy = rp.getY(i) - 55 * dt;
        if (yy < -45) yy = 45;
        rp.setY(i, yy);
      }
      rp.needsUpdate = true;
    }

    // Smart Camera with exponential damping + turbulence shake
    const shake = sim.turbulenceShake * (sim.onGround ? 0.02 : 0.09);
    const sx = Math.sin(now * 0.032) * shake;
    const sy = Math.cos(now * 0.041) * shake;
    if (camMode === 0) {
      // External chase camera
      _v1.set(0, ac.camHeight, ac.camDist).applyQuaternion(_quat).add(myRig.root.position);
      _camPos.lerp(_v1, 1 - Math.exp(-6.5 * dt));
      camera.position.set(_camPos.x + sx, Math.max(groundHeightAt(_camPos.x, _camPos.z) + 1.5, _camPos.y + sy), _camPos.z);
      _v2.set(0, 0.8, -14).applyQuaternion(_quat).add(myRig.root.position);
      _camLook.lerp(_v2, 1 - Math.exp(-9 * dt));
      camera.lookAt(_camLook);
    } else if (camMode === 1) {
      // Cockpit camera inside 3D flight deck
      const cp = ac.cockpitPos;
      _v1.set(cp[0] + sx * 0.35, cp[1] + sy * 0.35, cp[2]).applyQuaternion(_quat).add(myRig.root.position);
      camera.position.copy(_v1);
      camera.quaternion.copy(_quat);
      myRig.cockpitGroup.position.set(cp[0], cp[1], cp[2]);
    } else {
      // Control Tower cinematic view
      camera.position.set(148, 52, -96);
      camera.lookAt(myRig.root.position);
    }

    // Interpolate friend's aircraft
    if (peerRig && peerTarget && peerConnected) {
      peerRig.root.position.lerp(_v1.set(peerTarget.x, peerTarget.y, peerTarget.z), 1 - Math.exp(-10 * dt));
      _euler.set(peerTarget.pitch || 0, peerTarget.yaw || 0, peerTarget.roll || 0, 'YXZ');
      peerRig.root.quaternion.slerp(_quat.setFromEuler(_euler), 1 - Math.exp(-10 * dt));
    }

    // Broadcast telemetry to friend at ~10 Hz
    if (now - lastMpSend > 95) {
      lastMpSend = now;
      try {
        window.parent?.postMessage({
          xl7mp: 'send', event: 'state',
          payload: {
            aircraftId: sim.aircraftId, name: myName,
            x: +sim.x.toFixed(1), y: +sim.y.toFixed(1), z: +sim.z.toFixed(1),
            pitch: +sim.pitch.toFixed(3), yaw: +sim.yaw.toFixed(3), roll: +sim.roll.toFixed(3)
          }
        }, '*');
      } catch {}
    }

    audio.update(sim, ac, wx, camMode === 1);
    updateHUD(sim, ac);
  }

  renderer.render(scene, camera);
  if (isSoftwareGl) afterDraw(tick);
  else rafId = requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Pre-render live preview scene behind start screen!
(function preview() {
  const wx = WEATHERS.clear, tod = TIMES_OF_DAY.day;
  scene.background = new THREE.Color(wx.skyHorizon);
  scene.fog = new THREE.FogExp2(wx.skyHorizon, 0.00025);
  world = buildFlightWorld(scene, 1900, wx, tod);
  const demo = buildAircraftMesh('a320', null);
  demo.root.position.set(0, 3.1, 800);
  scene.add(demo.root);
  camera.position.set(42, 16, 760);
  camera.lookAt(0, 6, 800);
  tick();
})();
