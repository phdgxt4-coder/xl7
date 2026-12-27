/* Xl7 Realistic 1v1 Combat — Main Coordinator (PBR WebGL + Hitstop + Dynamic Camera + AI/Online) */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ARENAS, createFighter, updateFighter, createAI, computeAIInput } from './combat.js';
import { buildArena } from './arenas.js';
import { buildFighterRig, animateFighter } from './fighter.js';
import { CombatAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const myName = params.get('name') || 'مقاتل';
const peerDefaultName = params.get('peer') || 'الخصم';
const mySeat = Number(params.get('seat') || 1);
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
renderer.toneMappingExposure = 1.08;
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('mount').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 200);
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
} catch {}

const audio = new CombatAudio();
audio.setEnabled(soundInit);

/* ---------------- Config & Setup UI ---------------- */
const cfg = { mode: 'ai', aiLevel: 'normal', arenaId: 'training' };
const arenaSeg = document.getElementById('seg-arena');
ARENAS.forEach(a => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip' + (cfg.arenaId === a.id ? ' on' : '');
  b.dataset.v = a.id;
  b.textContent = a.name;
  b.title = a.desc;
  b.addEventListener('click', () => {
    cfg.arenaId = a.id;
    arenaSeg.querySelectorAll('.chip').forEach(el => el.classList.toggle('on', el.dataset.v === a.id));
  });
  arenaSeg.appendChild(b);
});
document.querySelectorAll('#seg-mode .chip').forEach(el => {
  el.addEventListener('click', () => {
    cfg.mode = el.dataset.v;
    document.querySelectorAll('#seg-mode .chip').forEach(x => x.classList.toggle('on', x === el));
    const showAi = cfg.mode === 'ai';
    document.getElementById('lbl-ai').style.display = showAi ? 'block' : 'none';
    document.getElementById('seg-ai').style.display = showAi ? 'flex' : 'none';
  });
});
document.querySelectorAll('#seg-ai .chip').forEach(el => {
  el.addEventListener('click', () => {
    cfg.aiLevel = el.dataset.v;
    document.querySelectorAll('#seg-ai .chip').forEach(x => x.classList.toggle('on', x === el));
  });
});

/* ---------------- Match State & VFX Particles ---------------- */
let arena = ARENAS[0];
let p1 = null, p2 = null;
let rig1 = null, rig2 = null;
let aiState = createAI();
let round = 1, wins1 = 0, wins2 = 0;
let roundTimer = 99;
let matchActive = false;
let roundPaused = false;
let hitstopTimer = 0;
let camShake = 0;
let bannerTimer = 0;
let peerConnected = false;
let peerName = peerDefaultName;
let remoteState = null;
let lastMpSend = 0;

// Lightweight impact spark/dust particles
const sparks = [];
const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
function spawnSparks(x, y, z, color, count = 8) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(sparkGeo, mat);
    m.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2;
    const sp = 1.6 + Math.random() * 4.2;
    scene.add(m);
    sparks.push({ m, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 3.5, vz: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.2 });
  }
}

function clearScene() {
  sparks.length = 0;
  const seenGeo = new Set();
  const seenMat = new Set();
  while (scene.children.length > 0) {
    const c = scene.children[0];
    scene.remove(c);
    c.traverse?.(o => {
      if (o.geometry && o.geometry !== sparkGeo && !seenGeo.has(o.geometry)) {
        seenGeo.add(o.geometry);
        o.geometry.dispose?.();
      }
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(m => {
          if (seenMat.has(m)) return;
          seenMat.add(m);
          m.map?.dispose?.();
          m.dispose?.();
        });
      }
    });
  }
}

function showBanner(text, dur = 1.25) {
  const b = document.getElementById('banner');
  b.textContent = text;
  b.classList.add('show');
  bannerTimer = dur;
}

function startRound(resetWins = false) {
  if (resetWins) { round = 1; wins1 = 0; wins2 = 0; }
  clearScene();
  arena = ARENAS.find(a => a.id === cfg.arenaId) || ARENAS[0];
  buildArena(scene, arena);

  p1 = createFighter('p1', -1.8, 0, Math.PI / 2, 0x0ea5e9);
  p2 = createFighter('p2', 1.8, 0, -Math.PI / 2, 0xef4444);
  rig1 = buildFighterRig(0x172554, 0x38bdf8, 0xc99672);
  rig2 = buildFighterRig(0x3f1515, 0xf87171, 0xb6815c);
  scene.add(rig1.root, rig2.root);
  aiState = createAI();

  roundTimer = 99;
  roundPaused = false;
  hitstopTimer = 0;
  physAccum = 0;
  camShake = 0;
  matchActive = true;

  document.getElementById('n-p1').textContent = myName;
  document.getElementById('n-p2').textContent = cfg.mode === 'pvp' && peerConnected ? peerName : 'الخصم AI';
  document.getElementById('rnd-lbl').textContent = `جولة ${round}`;
  document.getElementById('mp-tag').textContent = cfg.mode === 'pvp' ? (peerConnected ? `لايف: ${peerName}` : 'انتظار اللاعب') : `AI · ${cfg.aiLevel}`;
  updatePips();
  showBanner(`الجولة ${round} — قاتل!`, 1.15);
  audio.playBell();
}

function startMatch() {
  audio.init();
  document.getElementById('start-ov').classList.add('hidden');
  document.getElementById('end-ov').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  startRound(true);
}

function updatePips() {
  document.querySelectorAll('#pips-p1 .pip').forEach((el, i) => el.classList.toggle('win', i < wins1));
  document.querySelectorAll('#pips-p2 .pip').forEach((el, i) => el.classList.toggle('win', i < wins2));
}

function finishRound(winnerId, reasonText) {
  if (roundPaused) return;
  roundPaused = true;
  if (winnerId === 'p1') wins1++;
  else if (winnerId === 'p2') wins2++;
  updatePips();
  showBanner(reasonText, 1.8);
  audio.playKO();

  setTimeout(() => {
    if (!matchActive) return;
    if (wins1 >= 2 || wins2 >= 2) {
      matchActive = false;
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('end-ov').classList.remove('hidden');
      const won = wins1 >= 2;
      document.getElementById('end-title').textContent = won ? '🏆 انتصار!' : 'هزيمة — جولة قادمة؟';
      document.getElementById('end-sub').textContent = `النتيجة النهائية: ${wins1} - ${wins2}`;
    } else {
      round++;
      startRound(false);
    }
  }, 1900);
}

/* ---------------- Controls (Touch + Keyboard + Gamepad) ---------------- */
const keys = {};
const btnQueue = { light: false, heavy: false, dodge: false, special: false };
let blockHeld = false;

window.addEventListener('keydown', e => {
  if (!keys[e.code]) {
    if (e.code === 'KeyJ') btnQueue.light = true;
    if (e.code === 'KeyK') btnQueue.heavy = true;
    if (e.code === 'KeyU') btnQueue.special = true;
    if (e.code === 'Space') { e.preventDefault(); btnQueue.dodge = true; }
  }
  keys[e.code] = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
let sPid = null, sx = 0, sy = 0;
function moveStick(cx, cy) {
  const r = stick.getBoundingClientRect();
  const maxR = r.width * 0.36;
  let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
  sx = dx / maxR; sy = dy / maxR;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
stick.addEventListener('pointerdown', e => { sPid = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e.clientX, e.clientY); });
stick.addEventListener('pointermove', e => { if (e.pointerId === sPid) moveStick(e.clientX, e.clientY); });
const endStick = e => { if (e.pointerId !== sPid) return; sPid = null; sx = sy = 0; knob.style.transform = 'translate(-50%,-50%)'; };
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);

document.getElementById('b-light').addEventListener('pointerdown', e => { e.preventDefault(); btnQueue.light = true; });
document.getElementById('b-heavy').addEventListener('pointerdown', e => { e.preventDefault(); btnQueue.heavy = true; });
document.getElementById('b-dodge').addEventListener('pointerdown', e => { e.preventDefault(); btnQueue.dodge = true; });
document.getElementById('b-spec').addEventListener('pointerdown', e => { e.preventDefault(); btnQueue.special = true; });
const blkBtn = document.getElementById('b-block');
blkBtn.addEventListener('pointerdown', e => { e.preventDefault(); blockHeld = true; blkBtn.classList.add('on'); });
const blkOff = () => { blockHeld = false; blkBtn.classList.remove('on'); };
blkBtn.addEventListener('pointerup', blkOff);
blkBtn.addEventListener('pointercancel', blkOff);
blkBtn.addEventListener('pointerleave', blkOff);

document.getElementById('btn-play').addEventListener('click', startMatch);
document.getElementById('btn-rematch').addEventListener('click', startMatch);
document.getElementById('btn-menu').addEventListener('click', () => {
  matchActive = false;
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
  clearScene();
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
window.addEventListener('message', e => {
  const d = e.data;
  if (!d) return;
  if (d.xl7mp === 'presence') {
    peerConnected = d.peerCount > 0;
    if (d.peer?.name) peerName = d.peer.name;
    document.getElementById('mp-tag').textContent = cfg.mode === 'pvp' ? (peerConnected ? `لايف: ${peerName}` : 'انتظار اللاعب') : `AI · ${cfg.aiLevel}`;
  }
  if (d.xl7mp === 'event' && d.event === 'state' && d.payload) {
    remoteState = d.payload;
  }
  if (d.xl7mp === 'event' && d.event === 'action' && d.payload && p1 && p2) {
    const a = d.payload;
    if (a.kind === 'hit') {
      p1.hp = Math.max(0, p1.hp - (a.dmg || 0));
      p1.posture = Math.max(0, p1.posture - (a.posture || 0));
      p1.hitVariant = ((p1.hitVariant || 0) + 1) % 3;
      p1.state = a.heavy ? 'stagger' : 'hitstun';
      p1.stateTime = 0; p1.stateDur = a.heavy ? 0.45 : 0.24;
      audio.playHit(!!a.heavy);
      camShake = a.heavy ? 0.22 : 0.09;
      spawnSparks(p1.x, 1.35, p1.z, a.heavy ? 0xfbbf24 : 0xfff5e0, a.heavy ? 10 : 6);
      if (p1.hp <= 0) {
        p1.state = 'ko'; p1.stateTime = 0; p2.state = 'victory';
        slowMoTimer = 0.85;
        finishRound('p2', 'سقوط! K.O');
      }
    } else if (a.kind === 'parry') {
      p1.state = 'stagger'; p1.stateTime = 0; p1.stateDur = 0.65;
      audio.playParry(); showBanner('تصدّى لـ ضربتك!', 0.75);
    } else if (a.kind === 'gb') {
      p1.state = 'guardbreak'; p1.stateTime = 0; p1.stateDur = 1.15;
      audio.playGuardBreak(); showBanner('انكسر دفاعك!', 0.85);
    }
  }
});
try { window.parent?.postMessage({ xl7mp: 'ready', room: 'duel' }, '*'); } catch {}

/* ---------------- Combat Event Callbacks ---------------- */
const callbacks = {
  onFootstep: () => audio.playFootstep(arena.floor),
  onHit: (att, def, move) => {
    audio.playHit(move.heavy);
    hitstopTimer = move.heavy ? 0.065 : 0.032;
    camShake = move.heavy ? 0.24 : 0.09;
    spawnSparks((att.x + def.x) * 0.5, 1.35, (att.z + def.z) * 0.5, move.heavy ? 0xfbbf24 : 0xfff5e0, move.heavy ? 12 : 6);
    if (cfg.mode === 'pvp' && peerConnected && att.id === 'p1') {
      try { window.parent?.postMessage({ xl7mp: 'send', event: 'action', payload: { kind: 'hit', dmg: move.dmg, posture: move.posture, heavy: move.heavy } }, '*'); } catch {}
    }
  },
  onBlock: (att, def, move) => {
    audio.playBlock(move.heavy);
    hitstopTimer = 0.025;
    camShake = 0.06;
    spawnSparks((att.x + def.x) * 0.5, 1.35, (att.z + def.z) * 0.5, 0x93c5fd, 5);
  },
  onParry: (att, def) => {
    audio.playParry();
    hitstopTimer = 0.085;
    camShake = 0.16;
    showBanner('صدّ مثالي! PARRY', 0.75);
    spawnSparks((att.x + def.x) * 0.5, 1.4, (att.z + def.z) * 0.5, 0x38bdf8, 16);
    if (cfg.mode === 'pvp' && peerConnected && def.id === 'p1') {
      try { window.parent?.postMessage({ xl7mp: 'send', event: 'action', payload: { kind: 'parry' } }, '*'); } catch {}
    }
  },
  onGuardBreak: (att, def) => {
    audio.playGuardBreak();
    hitstopTimer = 0.09;
    camShake = 0.28;
    showBanner('كسر الدفاع! — FINISH', 1.0);
    spawnSparks(def.x, 1.3, def.z, 0xf97316, 18);
    if (cfg.mode === 'pvp' && peerConnected && att.id === 'p1') {
      try { window.parent?.postMessage({ xl7mp: 'send', event: 'action', payload: { kind: 'gb' } }, '*'); } catch {}
    }
  },
  onEvade: (def) => {
    audio.playWhoosh(false);
    spawnSparks(def.x, 0.12, def.z, 0x94a3b8, 5);
    showBanner('مراوغة!', 0.45);
  },
  onKO: (att, def) => {
    hitstopTimer = 0.12;
    slowMoTimer = 0.85;
    camShake = 0.35;
    spawnSparks(def.x, 1.25, def.z, 0xef4444, 22);
    spawnSparks(def.x, 0.12, def.z, 0xa8a29e, 14);
    finishRound(att.id, att.id === 'p1' ? 'ضربة قاضية! K.O' : 'سقوط! K.O');
  }
};

/* ---------------- Main Render & Physics Loop ---------------- */
let disposed = false, rafId = 0, timerId = 0;
let lastTime = performance.now();
let slowMoTimer = 0, lastHeartbeat = 0;
const FIXED_DT = 1 / 120;
const MAX_SUBSTEPS = 6;
let physAccum = 0;
const _camPos = new THREE.Vector3(0, 2.8, 7.6);
const _camLook = new THREE.Vector3(0, 1.2, 0);
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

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

function readLocalInput() {
  let mx = sx, mz = sy;
  if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
  const inp = {
    moveX: THREE.MathUtils.clamp(mx, -1, 1),
    moveZ: THREE.MathUtils.clamp(mz, -1, 1),
    light: btnQueue.light,
    heavy: btnQueue.heavy,
    special: btnQueue.special,
    dodge: btnQueue.dodge,
    block: blockHeld || !!keys['KeyL'],
    sprint: !!keys['ShiftLeft']
  };
  btnQueue.light = btnQueue.heavy = btnQueue.special = btnQueue.dodge = false;
  return inp;
}

function tick() {
  if (disposed) return;
  const now = performance.now();
  let dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) document.getElementById('banner').classList.remove('show');
  }

  if (matchActive && p1 && p2 && rig1 && rig2) {
    if (hitstopTimer > 0) {
      hitstopTimer -= dt;
    } else {
      if (!roundPaused) {
        roundTimer = Math.max(0, roundTimer - dt);
        if (roundTimer <= 0) {
          const w = p1.hp >= p2.hp ? 'p1' : 'p2';
          finishRound(w, w === 'p1' ? 'انتهى الوقت — فوز!' : 'انتهى الوقت — خسارة');
        }
      }

      if (slowMoTimer > 0) { slowMoTimer -= dt; dt *= 0.35; }
      const inp1 = readLocalInput();
      physAccum = Math.min(physAccum + dt, FIXED_DT * MAX_SUBSTEPS);
      let firstSubstep = true;
      while (physAccum >= FIXED_DT) {
        const prevState1 = p1.state;
        const subInp1 = firstSubstep
          ? inp1
          : { moveX: inp1.moveX, moveZ: inp1.moveZ, light: false, heavy: false, special: false, dodge: false, block: inp1.block, sprint: inp1.sprint };
        firstSubstep = false;

        updateFighter(p1, subInp1, p2, arena, FIXED_DT, callbacks);
        if (p1.state === 'attack' && prevState1 !== 'attack') {
          const isH = p1.moveId === 'heavy' || p1.moveId === 'special' || p1.moveId === 'finisher';
          audio.playWhoosh(isH);
          audio.playExertion(isH);
        }

        if (cfg.mode === 'pvp' && peerConnected && remoteState) {
          // Mirror online friend smoothly
          p2.x = THREE.MathUtils.lerp(p2.x, -(remoteState.x || 0), 1 - Math.exp(-14 * FIXED_DT));
          p2.z = THREE.MathUtils.lerp(p2.z, -(remoteState.z || 0), 1 - Math.exp(-14 * FIXED_DT));
          p2.yaw = (remoteState.yaw || 0) + Math.PI;
          p2.state = remoteState.state || 'idle';
          p2.moveId = remoteState.moveId || null;
          p2.stateTime = remoteState.stateTime || 0;
          p2.blocking = !!remoteState.blocking;
          p2.hp = typeof remoteState.hp === 'number' ? remoteState.hp : p2.hp;
          p2.stamina = typeof remoteState.stamina === 'number' ? remoteState.stamina : p2.stamina;
          p2.posture = typeof remoteState.posture === 'number' ? remoteState.posture : p2.posture;
        } else {
          const prevState2 = p2.state;
          const inp2 = computeAIInput(aiState, p2, p1, cfg.aiLevel, FIXED_DT);
          updateFighter(p2, inp2, p1, arena, FIXED_DT, callbacks);
          if (p2.state === 'attack' && prevState2 !== 'attack') audio.playWhoosh(p2.moveId === 'heavy');
        }
        physAccum -= FIXED_DT;
        if (hitstopTimer > 0) { physAccum = 0; break; }
      }
      if (!roundPaused && p1.hp > 0 && p1.hp < 26 && now - lastHeartbeat > 1100) {
        lastHeartbeat = now;
        audio.playHeartbeat();
      }

      // Broadcast local fighter state for online 1v1
      if (cfg.mode === 'pvp' && now - lastMpSend > 60) {
        lastMpSend = now;
        try {
          window.parent?.postMessage({
            xl7mp: 'send', event: 'state',
            payload: {
              seat: mySeat, x: +p1.x.toFixed(2), z: +p1.z.toFixed(2),
              yaw: +p1.yaw.toFixed(2), state: p1.state, moveId: p1.moveId,
              stateTime: +p1.stateTime.toFixed(2), blocking: p1.blocking,
              hp: Math.round(p1.hp), stamina: Math.round(p1.stamina), posture: Math.round(p1.posture)
            }
          }, '*');
        } catch {}
      }
    }

    animateFighter(rig1, p1, now * 0.001, dt);
    animateFighter(rig2, p2, now * 0.001, dt);

    // Update impact sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.vy -= 12 * dt;
      s.m.position.x += s.vx * dt;
      s.m.position.y = Math.max(0.03, s.m.position.y + s.vy * dt);
      s.m.position.z += s.vz * dt;
      if (s.life <= 0) { scene.remove(s.m); sparks.splice(i, 1); }
    }

    // Intelligent Fighting Camera — frames BOTH fighters sharply in clear side-3/4 silhouette
    const midX = (p1.x + p2.x) * 0.5;
    const midZ = (p1.z + p2.z) * 0.5;
    const dist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const zoom = THREE.MathUtils.clamp(5.4 + dist * 0.62, 5.8, 10.6);
    const tx = midX, ty = 2.05 + dist * 0.14, tz = midZ + zoom;
    _camTarget.set(tx, ty, tz);
    _lookTarget.set(midX, 1.18, midZ);
    _camPos.lerp(_camTarget, 1 - Math.exp(-7 * dt));
    _camLook.lerp(_lookTarget, 1 - Math.exp(-9 * dt));
    const targetFov = THREE.MathUtils.clamp(43 + dist * 1.4, 43, 52);
    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      camera.updateProjectionMatrix();
    }
    camShake = Math.max(0, camShake - dt * 1.4);
    const shkX = (Math.random() - 0.5) * camShake;
    const shkY = (Math.random() - 0.5) * camShake;
    camera.position.set(_camPos.x + shkX, _camPos.y + shkY, _camPos.z);
    camera.lookAt(_camLook);

    // Update Minimal HUD
    document.getElementById('hp-p1').style.width = `${p1.hp}%`;
    document.getElementById('hp-p2').style.width = `${p2.hp}%`;
    document.getElementById('st-p1').style.width = `${p1.stamina}%`;
    document.getElementById('st-p2').style.width = `${p2.stamina}%`;
    document.getElementById('pst-p1').style.width = `${p1.posture}%`;
    document.getElementById('pst-p2').style.width = `${p2.posture}%`;
    document.getElementById('t-val').textContent = Math.ceil(roundTimer);
    document.getElementById('b-spec').classList.toggle('locked', p1.focus < 50 && p1.counterWindow <= 0);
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

// Live Arena Preview behind Start Menu
(function preview() {
  buildArena(scene, ARENAS[0]);
  rig1 = buildFighterRig(0x172554, 0x38bdf8, 0xc99672);
  rig2 = buildFighterRig(0x3f1515, 0xf87171, 0xb6815c);
  rig1.root.position.set(-1.6, 0, 0); rig1.root.rotation.y = Math.PI / 2;
  rig2.root.position.set(1.6, 0, 0); rig2.root.rotation.y = -Math.PI / 2;
  scene.add(rig1.root, rig2.root);
  camera.position.set(0, 2.3, 6.8);
  camera.lookAt(0, 1.15, 0);
  tick();
})();
