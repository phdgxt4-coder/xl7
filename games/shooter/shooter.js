/* Xl7 Tactical 3D Shooter — Full Desert Arena, 3 Weapons, Waves, Coop & 1v1 PvP */
import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const myName = params.get('name') || 'جندي';
let soundOn = params.get('sound') !== '0';

const $ = id => document.getElementById(id);
const canvas = $('view');

/* ---------------- Software WebGL Guard & Renderer ---------------- */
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
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSoftwareGl, powerPreference: 'high-performance' });
} catch {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  } catch (err) {
    window.__xl7ShowErr?.('تعذر تشغيل الرسومات ثلاثية الأبعاد (WebGL).\n' + String(err));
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

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdcb483);
scene.fog = new THREE.FogExp2(0xd8b182, 0.0085);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 260);
scene.add(camera);

/* ---------------- Procedural Web Audio SFX ---------------- */
let audioCtx = null;
function initAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  } catch {}
}
function tone(freq, dur, vol = 0.15, type = 'sawtooth', endFreq = null) {
  if (!soundOn || !audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {}
}
function noiseBurst(dur, vol = 0.2, cutoff = 1200) {
  if (!soundOn || !audioCtx) return;
  try {
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cutoff;
    const g = audioCtx.createGain();
    const t = audioCtx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(audioCtx.destination);
    src.start(t);
  } catch {}
}

/* ---------------- Weapons ---------------- */
const WEAPONS = [
  { id: 0, name: 'M4', dmg: 26, mag: 30, reserve: 150, rate: 0.11, reload: 1.45, spread: 0.014, pellets: 1, fov: 50, range: 120 },
  { id: 1, name: 'شوتجن', dmg: 17, mag: 8, reserve: 40, rate: 0.68, reload: 1.85, spread: 0.075, pellets: 6, fov: 60, range: 36 },
  { id: 2, name: 'AWM', dmg: 115, mag: 5, reserve: 25, rate: 1.15, reload: 2.2, spread: 0.002, pellets: 1, fov: 22, range: 190 }
];

/* ---------------- Arena Geometry & Colliders ---------------- */
const ARENA_HALF = 56;
const colliders = []; // { x, z, hx, hz, h }

function addBox(x, y, z, w, h, d, mat, collide = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (collide) colliders.push({ x, z, hx: w * 0.5, hz: d * 0.5, h: y + h * 0.5 });
  return mesh;
}

function makeSandTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8a374';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const shade = 165 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${shade},${Math.floor(shade * 0.8)},${Math.floor(shade * 0.56)})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function buildArena() {
  const hemi = new THREE.HemisphereLight(0xfff1d6, 0x7c5a38, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0cc, 1.55);
  sun.position.set(45, 72, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -65;
  sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 65;
  sun.shadow.camera.bottom = -65;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2.4, ARENA_HALF * 2.4),
    new THREE.MeshStandardMaterial({ map: makeSandTex(), roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xa68966, roughness: 0.9 });
  const concMat = new THREE.MeshStandardMaterial({ color: 0x8d877e, roughness: 0.86 });
  const contOrange = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.55, metalness: 0.35 });
  const contBlue = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.55, metalness: 0.35 });
  const contGreen = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65, metalness: 0.25 });

  // Perimeter walls
  addBox(0, 3, -ARENA_HALF, ARENA_HALF * 2, 6, 2, wallMat);
  addBox(0, 3, ARENA_HALF, ARENA_HALF * 2, 6, 2, wallMat);
  addBox(-ARENA_HALF, 3, 0, 2, 6, ARENA_HALF * 2, wallMat);
  addBox(ARENA_HALF, 3, 0, 2, 6, ARENA_HALF * 2, wallMat);

  // Desert buildings
  addBox(-24, 4, -22, 14, 8, 12, concMat);
  addBox(26, 4.5, -20, 13, 9, 15, wallMat);
  addBox(-22, 3.5, 24, 15, 7, 11, wallMat);
  addBox(24, 4, 22, 12, 8, 12, concMat);

  // Shipping containers & tactical cover
  addBox(0, 1.5, -14, 9, 3, 3.2, contOrange);
  addBox(-10, 1.5, 2, 3.2, 3, 9, contBlue);
  addBox(11, 1.5, -2, 3.2, 3, 8.5, contGreen);
  addBox(0, 1.5, 16, 8.5, 3, 3.2, contBlue);
  addBox(-34, 1.2, 0, 3, 2.4, 10, concMat);
  addBox(34, 1.2, 2, 3, 2.4, 10, concMat);
  addBox(0, 0.7, 0, 4.5, 1.4, 4.5, concMat);

  // Sandbag barriers
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xb99a70, roughness: 0.95 });
  addBox(-6, 0.65, -28, 5.5, 1.3, 1.4, bagMat);
  addBox(8, 0.65, 29, 5.5, 1.3, 1.4, bagMat);

  // Armored tactical vehicle in side lane
  const apc = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 6.4), new THREE.MeshStandardMaterial({ color: 0x4b5542, roughness: 0.7, metalness: 0.3 }));
  hull.position.y = 1.2;
  hull.castShadow = true;
  const turret = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 2.1), new THREE.MeshStandardMaterial({ color: 0x3b4434, roughness: 0.7 }));
  turret.position.set(0, 2.35, -0.3);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7 }));
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 2.35, -2.4);
  apc.add(hull, turret, barrel);
  apc.position.set(-14, 0, -28);
  scene.add(apc);
  colliders.push({ x: -14, z: -28, hx: 1.9, hz: 3.4, h: 2.8 });
}
buildArena();

/* ---------------- First-Person Viewmodel ---------------- */
const viewGun = new THREE.Group();
const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.75 });
const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.56), gunMetal);
const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), gunMetal);
gunBarrel.rotation.x = Math.PI / 2;
gunBarrel.position.set(0, 0.02, -0.38);
const gunMag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6 }));
gunMag.position.set(0, -0.11, -0.1);
const muzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.085, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xfde047 })
);
muzzleFlash.position.set(0, 0.02, -0.56);
muzzleFlash.visible = false;
viewGun.add(gunBody, gunBarrel, gunMag, muzzleFlash);
viewGun.position.set(0.26, -0.24, -0.45);
camera.add(viewGun);

/* ---------------- Soldier Model Builder ---------------- */
function makeSoldier(colorHex, accentHex, label) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.75 });
  const vestMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.84, 0.42), vestMat);
  torso.position.y = 1.28;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 12), skinMat);
  head.position.y = 1.94;
  head.castShadow = true;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), darkMat);
  helmet.position.y = 1.96;

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.26), bodyMat);
  legL.position.set(-0.19, 0.42, 0);
  const legR = legL.clone();
  legR.position.x = 0.19;

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), bodyMat);
  armL.position.set(-0.46, 1.28, -0.08);
  const armR = armL.clone();
  armR.position.set(0.46, 1.28, -0.2);
  armR.rotation.x = Math.PI * 0.4;

  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.78), darkMat);
  rifle.position.set(0.42, 1.32, -0.52);

  g.add(torso, head, helmet, legL, legR, armL, armR, rifle);

  if (label) {
    const c = document.createElement('canvas');
    c.width = 200; c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(4, 4, 192, 40);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 12), 100, 24);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    spr.position.y = 2.48;
    spr.scale.set(1.9, 0.46, 1);
    g.add(spr);
  }
  return { root: g, legL, legR, torso, head };
}

/* ---------------- Game State ---------------- */
let mode = 'coop';
let playing = false;
let gameOver = false;
let wave = 1, kills = 0, score = 0;
let hp = 100, shield = 50, nades = 3;
let curW = 0;
const ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve }));
let fireTimer = 0, reloadTimer = 0, ads = false, flashTimer = 0, recoil = 0;

const player = { x: 0, y: 0, z: 36, vy: 0, yaw: 0, pitch: 0, onGround: true };
let enemies = [];
let tracers = [];
let grenades = [];

let peerConnected = false;
let peerState = null;
let peerRig = null;
let lastMpSend = 0;

function addFeed(msg) {
  const f = $('feed');
  const d = document.createElement('div');
  d.className = 'feed-item';
  d.textContent = msg;
  f.prepend(d);
  while (f.children.length > 4) f.lastChild.remove();
  setTimeout(() => d.remove(), 4200);
}
function showBanner(msg) {
  const b = $('banner');
  b.textContent = msg;
  b.classList.add('show');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.remove('show'), 2100);
}
function hitMarker() {
  const h = $('hitmark');
  h.classList.add('on');
  clearTimeout(hitMarker._t);
  hitMarker._t = setTimeout(() => h.classList.remove('on'), 110);
}
function dmgFlash() {
  const d = $('dmg-flash');
  d.classList.add('on');
  clearTimeout(dmgFlash._t);
  dmgFlash._t = setTimeout(() => d.classList.remove('on'), 140);
}

function updateHud() {
  $('hud-wave').textContent = wave;
  $('hud-kills').textContent = kills;
  $('hud-score').textContent = score;
  $('hp-num').textContent = Math.max(0, Math.round(hp));
  $('hp-fill').style.width = `${Math.max(0, hp)}%`;
  $('sh-num').textContent = Math.max(0, Math.round(shield));
  $('sh-fill').style.width = `${Math.max(0, shield * 2)}%`;
  const a = ammo[curW];
  $('hud-ammo').textContent = reloadTimer > 0 ? 'تعبئة...' : `${a.mag} / ${a.res}`;
  $('nade-n').textContent = nades;
  document.querySelectorAll('.wpn-btn').forEach(el => el.classList.toggle('active', Number(el.dataset.w) === curW));
  $('btn-ads').classList.toggle('on', ads);
  $('scope').classList.toggle('on', ads && curW === 2);
  $('crosshair').style.display = (ads && curW === 2) ? 'none' : 'block';
  $('btn-mode').textContent = mode === 'pvp' ? '⚔️ 1v1' : '🤝 تعاوني';
}

function collideAt(x, z, r = 0.65) {
  let nx = Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, x));
  let nz = Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, z));
  for (const c of colliders) {
    const dx = nx - c.x, dz = nz - c.z;
    const ox = (c.hx + r) - Math.abs(dx);
    const oz = (c.hz + r) - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) nx += dx < 0 ? -ox : ox;
      else nz += dz < 0 ? -oz : oz;
    }
  }
  return [nx, nz];
}

function spawnWave() {
  if (mode === 'pvp' && peerConnected) {
    showBanner('⚔️ مبارزة 1v1 بدأت!');
    return;
  }
  const count = 4 + wave * 2;
  showBanner(`الموجة ${wave} — ${count} أعداء`);
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 28 + Math.random() * 18;
    const [ex, ez] = collideAt(Math.cos(ang) * dist, Math.sin(ang) * dist, 1.0);
    const model = makeSoldier(0x7c2d12, 0x3b1e10, null);
    model.root.position.set(ex, 0, ez);
    scene.add(model.root);
    enemies.push({
      x: ex, z: ez, hp: 70 + wave * 12, speed: 3.1 + Math.min(2.2, wave * 0.25),
      shootCd: 1.2 + Math.random() * 1.4, phase: Math.random() * 6, model
    });
  }
}

function clearDynamic() {
  enemies.forEach(e => scene.remove(e.model.root));
  enemies = [];
  grenades.forEach(g => scene.remove(g.mesh));
  grenades = [];
  tracers.forEach(t => scene.remove(t.line));
  tracers = [];
}

function startMatch() {
  initAudio();
  clearDynamic();
  wave = 1; kills = 0; score = 0;
  hp = 100; shield = 50; nades = 3;
  curW = 0; ads = false; reloadTimer = 0; fireTimer = 0;
  WEAPONS.forEach((w, i) => { ammo[i].mag = w.mag; ammo[i].res = w.reserve; });
  player.x = 0; player.y = 0; player.z = mode === 'pvp' ? 38 : 36;
  player.vy = 0; player.yaw = 0; player.pitch = 0; player.onGround = true;
  gameOver = false; playing = true;
  $('overlay-start').classList.add('hidden');
  $('overlay-over').classList.add('hidden');
  spawnWave();
  updateHud();
}

function endMatch(reason) {
  playing = false; gameOver = true;
  document.exitPointerLock?.();
  $('over-summary').textContent = `${reason} · القتلى: ${kills} · الموجة: ${wave} · السكور: ${score}`;
  $('overlay-over').classList.remove('hidden');
}

function takeDamage(dmg) {
  if (gameOver) return;
  dmgFlash();
  tone(140, 0.14, 0.16, 'sawtooth', 60);
  if (shield > 0) {
    const abs = Math.min(shield, dmg * 0.65);
    shield -= abs;
    dmg -= abs;
  }
  hp -= dmg;
  if (hp <= 0) {
    hp = 0;
    updateHud();
    endMatch('تم إسقاطك!');
  }
}

function addTracer(from, to, color = 0xfef08a) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

function shoot() {
  if (!playing || reloadTimer > 0 || fireTimer > 0) return;
  const w = WEAPONS[curW];
  const a = ammo[curW];
  if (a.mag <= 0) { startReload(); return; }
  a.mag--;
  fireTimer = w.rate;
  recoil = Math.min(0.08, recoil + (curW === 2 ? 0.055 : 0.018));
  muzzleFlash.visible = true;
  flashTimer = 0.045;
  $('crosshair').classList.add('spread');
  setTimeout(() => $('crosshair').classList.remove('spread'), 90);
  noiseBurst(curW === 1 ? 0.18 : 0.1, curW === 2 ? 0.34 : 0.22, curW === 2 ? 2200 : 1400);
  tone(curW === 2 ? 120 : 185, 0.09, 0.14, 'square', 52);

  const origin = new THREE.Vector3(player.x, player.y + 1.68, player.z);
  const rc = new THREE.Raycaster();
  const enemyRoots = enemies.map(e => e.model.root);
  const targetRoots = (mode === 'pvp' && peerRig && peerConnected) ? [...enemyRoots, peerRig.root] : enemyRoots;

  for (let p = 0; p < w.pellets; p++) {
    const spread = ads ? w.spread * 0.25 : w.spread;
    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * spread,
      -1
    ).normalize().applyQuaternion(camera.quaternion);
    rc.set(origin, dir);
    rc.far = w.range;
    const hits = rc.intersectObjects(targetRoots, true);
    const endPt = hits.length > 0 ? hits[0].point.clone() : origin.clone().addScaledVector(dir, Math.min(48, w.range));
    addTracer(origin.clone().add(new THREE.Vector3(0, -0.1, 0)), endPt);

    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj.parent && obj.parent !== scene) obj = obj.parent;
      if (mode === 'pvp' && peerRig && obj === peerRig.root) {
        hitMarker();
        tone(980, 0.05, 0.12, 'triangle');
        try { window.parent?.postMessage({ xl7mp: 'send', event: 'action', payload: { kind: 'hit', dmg: w.dmg } }, '*'); } catch {}
        continue;
      }
      const enemy = enemies.find(e => e.model.root === obj);
      if (enemy) {
        const isHead = hits[0].point.y > 1.72;
        enemy.hp -= isHead ? w.dmg * 1.9 : w.dmg;
        hitMarker();
        tone(isHead ? 1180 : 780, 0.05, 0.12, 'triangle');
        if (enemy.hp <= 0) {
          scene.remove(enemy.model.root);
          enemies = enemies.filter(e => e !== enemy);
          kills++;
          score += isHead ? 150 : 100;
          addFeed(isHead ? '🎯 إصابة رأس! +150' : '✅ تم تحييد عدو +100');
          if (enemies.length === 0 && mode === 'coop') {
            wave++;
            shield = Math.min(50, shield + 20);
            hp = Math.min(100, hp + 20);
            nades = Math.min(5, nades + 1);
            WEAPONS.forEach((wp, i) => { ammo[i].res += Math.round(wp.mag * 0.7); });
            spawnWave();
          }
        }
      }
    }
  }
  updateHud();
}

function startReload() {
  const w = WEAPONS[curW];
  const a = ammo[curW];
  if (reloadTimer > 0 || a.mag >= w.mag || a.res <= 0) return;
  reloadTimer = w.reload;
  tone(360, 0.1, 0.09, 'triangle', 520);
  updateHud();
}

function throwNade() {
  if (!playing || nades <= 0) return;
  nades--;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x365314, metalness: 0.4, roughness: 0.6 })
  );
  const dir = new THREE.Vector3(0, 0.35, -1).normalize().applyQuaternion(camera.quaternion);
  mesh.position.set(player.x, player.y + 1.5, player.z);
  scene.add(mesh);
  grenades.push({ mesh, vx: dir.x * 19, vy: dir.y * 15 + 4, vz: dir.z * 19, fuse: 1.8 });
  updateHud();
}

function explode(pos) {
  noiseBurst(0.45, 0.48, 420);
  tone(75, 0.35, 0.32, 'sawtooth', 32);
  const ring = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 })
  );
  ring.position.copy(pos);
  scene.add(ring);
  setTimeout(() => scene.remove(ring), 220);

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const d = Math.hypot(e.x - pos.x, e.z - pos.z);
    if (d < 10) {
      e.hp -= Math.round((1 - d / 10) * 160);
      if (e.hp <= 0) {
        scene.remove(e.model.root);
        enemies.splice(i, 1);
        kills++; score += 120;
        addFeed('💣 انفجار قنبلة +120');
      }
    }
  }
  if (enemies.length === 0 && mode === 'coop') {
    wave++; spawnWave();
  }
}

/* ---------------- Controls: Touch + Desktop ---------------- */
const keys = {};
let firing = false;
let moveX = 0, moveY = 0;

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!playing) return;
  if (e.code === 'Digit1') { curW = 0; reloadTimer = 0; updateHud(); }
  if (e.code === 'Digit2') { curW = 1; reloadTimer = 0; updateHud(); }
  if (e.code === 'Digit3') { curW = 2; reloadTimer = 0; updateHud(); }
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyG') throwNade();
  if (e.code === 'Space' && player.onGround) { player.vy = 7.4; player.onGround = false; }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

const pad = $('move-pad');
const knob = $('move-knob');
let movePid = null;
function setPad(cx, cy) {
  const r = pad.getBoundingClientRect();
  const maxR = r.width * 0.36;
  let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
  moveX = dx / maxR; moveY = dy / maxR;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
pad.addEventListener('pointerdown', e => { movePid = e.pointerId; pad.setPointerCapture(e.pointerId); setPad(e.clientX, e.clientY); });
pad.addEventListener('pointermove', e => { if (e.pointerId === movePid) setPad(e.clientX, e.clientY); });
const endPad = e => { if (e.pointerId !== movePid) return; movePid = null; moveX = moveY = 0; knob.style.transform = 'translate(-50%,-50%)'; };
pad.addEventListener('pointerup', endPad);
pad.addEventListener('pointercancel', endPad);

const look = $('look-zone');
let lookPid = null, lastLX = 0, lastLY = 0;
look.addEventListener('pointerdown', e => { lookPid = e.pointerId; lastLX = e.clientX; lastLY = e.clientY; look.setPointerCapture(e.pointerId); });
look.addEventListener('pointermove', e => {
  if (e.pointerId !== lookPid) return;
  const sens = ads ? 0.0028 : 0.0052;
  player.yaw -= (e.clientX - lastLX) * sens;
  player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - (e.clientY - lastLY) * sens));
  lastLX = e.clientX; lastLY = e.clientY;
});
const endLook = e => { if (e.pointerId === lookPid) lookPid = null; };
look.addEventListener('pointerup', endLook);
look.addEventListener('pointercancel', endLook);

// Desktop mouse look
canvas.addEventListener('click', () => { if (playing && window.innerWidth > 760) canvas.requestPointerLock?.(); });
window.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas || !playing) return;
  const sens = ads ? 0.0014 : 0.0026;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - e.movementY * sens));
});
window.addEventListener('mousedown', e => {
  if (document.pointerLockElement !== canvas) return;
  if (e.button === 0) firing = true;
  if (e.button === 2) { ads = !ads; updateHud(); }
});
window.addEventListener('mouseup', e => { if (e.button === 0) firing = false; });
window.addEventListener('contextmenu', e => { if (document.pointerLockElement === canvas) e.preventDefault(); });

const fireBtn = $('btn-fire');
fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); firing = true; fireBtn.classList.add('on'); });
const offFire = () => { firing = false; fireBtn.classList.remove('on'); };
fireBtn.addEventListener('pointerup', offFire);
fireBtn.addEventListener('pointercancel', offFire);
fireBtn.addEventListener('pointerleave', offFire);

$('btn-jump').addEventListener('click', () => { if (playing && player.onGround) { player.vy = 7.4; player.onGround = false; } });
$('btn-ads').addEventListener('click', () => { ads = !ads; updateHud(); });
$('btn-reload').addEventListener('click', startReload);
$('btn-nade').addEventListener('click', throwNade);
document.querySelectorAll('.wpn-btn').forEach(b => b.addEventListener('click', () => { curW = Number(b.dataset.w); reloadTimer = 0; updateHud(); }));
document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => {
  mode = b.dataset.mode;
  document.querySelectorAll('.mode-btn').forEach(x => x.classList.toggle('active', x.dataset.mode === mode));
  updateHud();
}));
$('btn-mode').addEventListener('click', () => {
  mode = mode === 'coop' ? 'pvp' : 'coop';
  document.querySelectorAll('.mode-btn').forEach(x => x.classList.toggle('active', x.dataset.mode === mode));
  addFeed(mode === 'pvp' ? 'تم التبديل إلى 1v1' : 'تم التبديل إلى 2 ضد الأعداء');
  updateHud();
});
$('btn-sound').addEventListener('click', () => {
  soundOn = !soundOn;
  $('btn-sound').textContent = soundOn ? '🔊' : '🔇';
});
$('btn-play').addEventListener('click', startMatch);
$('btn-retry').addEventListener('click', startMatch);

function exitGame() {
  disposed = true;
  cancelAnimationFrame(rafId);
  clearTimeout(timerId);
  try { if (window.parent && window.parent !== window) { window.parent.postMessage({ xl7: 'game-close' }, '*'); return; } } catch {}
  window.history.back();
}
$('btn-exit').addEventListener('click', exitGame);
$('btn-start-exit').addEventListener('click', exitGame);
$('btn-over-exit').addEventListener('click', exitGame);

/* ---------------- Live 2-Player Multiplayer Bridge (xl7mp) ---------------- */
window.addEventListener('message', e => {
  const d = e.data;
  if (!d) return;
  if (d.xl7mp === 'presence') {
    peerConnected = d.peerCount > 0;
    const chip = $('mp-chip');
    chip.textContent = peerConnected ? `🟢 ${d.peer?.name || 'صديقك'}` : '🤖 AI';
    chip.classList.toggle('mp-on', peerConnected);
    if (peerConnected && !peerRig) {
      peerRig = makeSoldier(mode === 'pvp' ? 0x991b1b : 0x0284c7, 0x1e293b, d.peer?.name || 'صديقك');
      scene.add(peerRig.root);
    }
    if (!peerConnected && peerRig) peerRig.root.visible = false;
  }
  if (d.xl7mp === 'event' && d.event === 'state' && d.payload) {
    peerState = d.payload;
    if (peerRig) peerRig.root.visible = true;
  }
  if (d.xl7mp === 'event' && d.event === 'action' && d.payload?.kind === 'hit' && playing) {
    takeDamage(Number(d.payload.dmg) || 18);
  }
});
try { window.parent?.postMessage({ xl7mp: 'ready', room: 'shooter' }, '*'); } catch {}

/* ---------------- Radar ---------------- */
const rctx = $('radar').getContext('2d');
function drawRadar() {
  const w = $('radar').width, h = $('radar').height, cx = w / 2, cy = h / 2;
  rctx.clearRect(0, 0, w, h);
  rctx.fillStyle = 'rgba(18,14,10,0.88)';
  rctx.fillRect(0, 0, w, h);
  rctx.strokeStyle = 'rgba(251,191,36,0.22)';
  rctx.beginPath(); rctx.arc(cx, cy, cx * 0.6, 0, Math.PI * 2); rctx.stroke();

  const scale = cx / 44;
  const plot = (wx, wz, col, r) => {
    const dx = wx - player.x, dz = wz - player.z;
    const rx = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
    const rz = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);
    const px = cx + Math.max(-cx + 4, Math.min(cx - 4, rx * scale));
    const py = cy + Math.max(-cy + 4, Math.min(cy - 4, rz * scale));
    rctx.fillStyle = col;
    rctx.beginPath(); rctx.arc(px, py, r, 0, Math.PI * 2); rctx.fill();
  };
  enemies.forEach(e => plot(e.x, e.z, '#ef4444', 3));
  if (peerConnected && peerState) plot(peerState.x, peerState.z, mode === 'pvp' ? '#f97316' : '#38bdf8', 3.6);
  rctx.fillStyle = '#fde047';
  rctx.beginPath(); rctx.arc(cx, cy, 3.6, 0, Math.PI * 2); rctx.fill();
}

/* ---------------- Main Loop ---------------- */
let disposed = false, rafId = 0, timerId = 0, lastT = performance.now();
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

function tick() {
  if (disposed) return;
  const now = performance.now();
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;

  if (playing) {
    let ix = moveX, iy = moveY;
    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    const spd = ads ? 4.8 : 7.8;
    const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
    const vx = (ix * cosY + iy * sinY) * spd;
    const vz = (-ix * sinY + iy * cosY) * spd;
    [player.x, player.z] = collideAt(player.x + vx * dt, player.z + vz * dt);

    // Jump & gravity
    player.vy -= 19 * dt;
    player.y += player.vy * dt;
    if (player.y <= 0) { player.y = 0; player.vy = 0; player.onGround = true; }

    // Weapon timers & recoil
    if (fireTimer > 0) fireTimer -= dt;
    if (flashTimer > 0) { flashTimer -= dt; if (flashTimer <= 0) muzzleFlash.visible = false; }
    if (reloadTimer > 0) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        const w = WEAPONS[curW], a = ammo[curW];
        const take = Math.min(w.mag - a.mag, a.res);
        a.mag += take; a.res -= take;
        updateHud();
      }
    }
    if (firing) shoot();
    recoil *= Math.max(0, 1 - dt * 11);

    // Camera FOV & transform
    const targetFov = ads ? WEAPONS[curW].fov : 72;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();
    camera.position.set(player.x, player.y + 1.68, player.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch + recoil;
    viewGun.visible = !(ads && curW === 2);
    viewGun.position.z = -0.45 + recoil * 1.1;

    // Enemies AI
    for (const e of enemies) {
      const dx = player.x - e.x, dz = player.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      e.model.root.rotation.y = Math.atan2(-dx, -dz);
      if (d > 9) {
        [e.x, e.z] = collideAt(e.x + (dx / d) * e.speed * dt, e.z + (dz / d) * e.speed * dt, 0.7);
        e.phase += dt * 7;
        e.model.legL.rotation.x = Math.sin(e.phase) * 0.45;
        e.model.legR.rotation.x = -Math.sin(e.phase) * 0.45;
      }
      e.model.root.position.set(e.x, 0, e.z);
      e.shootCd -= dt;
      if (e.shootCd <= 0 && d < 38) {
        e.shootCd = 1.1 + Math.random() * 1.4;
        const from = new THREE.Vector3(e.x, 1.4, e.z);
        const to = new THREE.Vector3(player.x, player.y + 1.35, player.z);
        addTracer(from, to, 0xfb923c);
        if (Math.random() < 0.45) takeDamage(7 + wave * 1.5);
      }
    }

    // Grenades
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i];
      g.vy -= 18 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      if (g.mesh.position.y < 0.18) {
        g.mesh.position.y = 0.18;
        g.vy = -g.vy * 0.35;
        g.vx *= 0.65; g.vz *= 0.65;
      }
      g.fuse -= dt;
      if (g.fuse <= 0) {
        const pos = g.mesh.position.clone();
        scene.remove(g.mesh);
        grenades.splice(i, 1);
        explode(pos);
      }
    }

    // Tracers fade
    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers.splice(i, 1); }
    }

    // Interpolate peer soldier & send state
    if (peerRig && peerState && peerConnected) {
      peerRig.root.position.lerp(new THREE.Vector3(peerState.x, peerState.y || 0, peerState.z), Math.min(1, dt * 12));
      peerRig.root.rotation.y = peerState.yaw || 0;
    }
    if (now - lastMpSend > 90) {
      lastMpSend = now;
      try {
        window.parent?.postMessage({
          xl7mp: 'send', event: 'state',
          payload: { x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), name: myName }
        }, '*');
      } catch {}
    }

    drawRadar();
  } else {
    // Live orbiting desert arena preview behind start overlay
    const t = now * 0.00018;
    camera.position.set(Math.cos(t) * 34, 12, Math.sin(t) * 34);
    camera.lookAt(0, 2, 0);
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

updateHud();
tick();
