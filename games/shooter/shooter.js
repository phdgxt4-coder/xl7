import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const params = new URLSearchParams(window.location.search);
let soundEnabled = params.get('sound') !== '0';

const canvas = document.getElementById('view');
const radarCanvas = document.getElementById('radar');
const radarCtx = radarCanvas.getContext('2d');

/* ---------------- Software WebGL detection ---------------- */
function detectSoftwareGl() {
  try {
    const test = document.createElement('canvas');
    const gl = test.getContext('webgl2') || test.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|VirtualBox|Mesa OffScreen|Basic Render|WARP/i.test(name);
  } catch {
    return false;
  }
}
const isSoftwareGl = detectSoftwareGl();

/* ---------------- Renderer ---------------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isSoftwareGl,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !isSoftwareGl;
if (renderer.shadowMap.enabled) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/* ---------------- Scene & RoomEnvironment ---------------- */
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.fog = new THREE.FogExp2(0xd6b488, 0.0085);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.12, 420);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* ---------------- Sky Dome ---------------- */
const skyGeo = new THREE.SphereGeometry(320, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x2a669c) },
    bottomColor: { value: new THREE.Color(0xe6c397) },
    sunDir: { value: new THREE.Vector3(0.55, 0.45, -0.6).normalize() }
  },
  vertexShader: `
    varying vec3 vPos;
    void main(){
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform vec3 sunDir;
    varying vec3 vPos;
    void main(){
      vec3 d = normalize(vPos);
      vec3 col = mix(bottomColor, topColor, pow(clamp(d.y, 0.0, 1.0), 0.55));
      float s = max(dot(d, sunDir), 0.0);
      col += vec3(1.0, 0.9, 0.72) * (pow(s, 40.0) * 0.4 + pow(s, 260.0) * 1.1);
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

/* ---------------- Lighting ---------------- */
const hemi = new THREE.HemisphereLight(0xcbe1ff, 0x9c7b52, 0.92);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0cc, 2.75);
sun.position.set(60, 75, -55);
if (renderer.shadowMap.enabled) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 62;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0006;
}
scene.add(sun);

/* ---------------- Procedural textures ---------------- */
function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8a675';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const shade = Math.random() > 0.5 ? 'rgba(222,194,148,0.22)' : 'rgba(148,112,68,0.22)';
    ctx.fillStyle = shade;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(34, 34);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function makeCrateTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b653c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#5c4022';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(118, 118);
  ctx.moveTo(118, 10);
  ctx.lineTo(10, 118);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeConcreteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9ca39a';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const v = 135 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v},${v - 6})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- Terrain ---------------- */
const ARENA_R = 54;
function terrainY(x, z) {
  const r = Math.hypot(x, z);
  if (r < ARENA_R - 8) return 0;
  const rim = Math.min(1, (r - (ARENA_R - 8)) / 48);
  return rim * rim * 16 + Math.sin(x * 0.08) * Math.cos(z * 0.07) * rim * 4.5;
}

const groundGeo = new THREE.PlaneGeometry(360, 360, 48, 48);
groundGeo.rotateX(-Math.PI / 2);
const gPos = groundGeo.attributes.position;
for (let i = 0; i < gPos.count; i++) {
  gPos.setY(i, terrainY(gPos.getX(i), gPos.getZ(i)));
}
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(
  groundGeo,
  new THREE.MeshStandardMaterial({ map: makeSandTexture(), roughness: 0.96, metalness: 0 })
);
ground.receiveShadow = true;
scene.add(ground);

/* ---------------- Military Outpost Props & Colliders ---------------- */
const colliders = []; // { x, z, hw, hd, h }
const shootableWalls = []; // meshes that block bullets
const cratesMat = new THREE.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.85, metalness: 0.05 });
const concreteMat = new THREE.MeshStandardMaterial({ map: makeConcreteTexture(), roughness: 0.9, metalness: 0.05 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.45, metalness: 0.72 });
const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xa68d65, roughness: 0.95 });

function addBoxProp(x, z, w, h, d, mat, rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, h / 2, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  shootableWalls.push(m);
  const hw = rotY ? Math.max(w, d) * 0.5 : w * 0.5;
  const hd = rotY ? Math.max(w, d) * 0.5 : d * 0.5;
  colliders.push({ x, z, hw, hd });
  return m;
}

// Concrete bunkers / cover walls around center
addBoxProp(-12, -10, 8, 2.8, 1.5, concreteMat);
addBoxProp(12, -10, 8, 2.8, 1.5, concreteMat);
addBoxProp(0, -24, 14, 3.6, 2.2, concreteMat);
addBoxProp(-24, 6, 2.0, 2.8, 11, concreteMat);
addBoxProp(24, 6, 2.0, 2.8, 11, concreteMat);
addBoxProp(-10, 18, 7, 1.4, 2.2, sandbagMat);
addBoxProp(11, 18, 7, 1.4, 2.2, sandbagMat);

// Crate stacks
addBoxProp(-6, -2, 2.2, 2.2, 2.2, cratesMat);
addBoxProp(-6, -2, 2.0, 2.0, 2.0, cratesMat).position.y = 3.2;
addBoxProp(7, 4, 2.4, 2.2, 2.4, cratesMat);
addBoxProp(16, -22, 3.0, 2.5, 2.8, cratesMat);
addBoxProp(-18, -18, 2.8, 2.4, 2.8, cratesMat);
addBoxProp(0, 11, 3.2, 1.3, 1.4, sandbagMat);

// Armored desert truck (composite Group)
const truck = new THREE.Group();
const truckPaint = new THREE.MeshStandardMaterial({ color: 0xb79d6c, roughness: 0.72, metalness: 0.25 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.92 });
const tBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 6.4), truckPaint);
tBody.position.y = 1.65;
tBody.castShadow = true;
truck.add(tBody);
const tCab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.25, 3.2), truckPaint);
tCab.position.set(0, 2.95, 0.2);
tCab.castShadow = true;
truck.add(tCab);
const tWind = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.75, 0.14), new THREE.MeshStandardMaterial({ color: 0x1c2b3a, roughness: 0.15, metalness: 0.85 }));
tWind.position.set(0, 3.0, 1.82);
truck.add(tWind);
const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 12);
wheelGeo.rotateZ(Math.PI / 2);
[[-1.65, 2.1], [1.65, 2.1], [-1.65, -2.0], [1.65, -2.0]].forEach(([wx, wz]) => {
  const wh = new THREE.Mesh(wheelGeo, tireMat);
  wh.position.set(wx, 0.75, wz);
  truck.add(wh);
});
truck.position.set(-14, 0, 8);
scene.add(truck);
shootableWalls.push(tBody, tCab);
colliders.push({ x: -14, z: 8, hw: 2.0, hd: 3.5 });

// Watchtowers (composite Groups)
function addWatchtower(tx, tz) {
  const g = new THREE.Group();
  [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9, 0.45), steelMat);
    leg.position.set(lx, 4.5, lz);
    leg.castShadow = true;
    g.add(leg);
  });
  const plat = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 5.6), cratesMat);
  plat.position.y = 9;
  g.add(plat);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.2, 5.6), new THREE.MeshStandardMaterial({ color: 0x7c6a4a, roughness: 0.88, wireframe: true }));
  rail.position.y = 9.8;
  g.add(rail);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 6.2), steelMat);
  roof.position.y = 12.2;
  g.add(roof);
  g.position.set(tx, 0, tz);
  scene.add(g);
  colliders.push({ x: tx, z: tz, hw: 2.5, hd: 2.5 });
}
addWatchtower(-32, -30);
addWatchtower(32, -30);

// Instanced desert canyon rocks ringing horizon naturally
const rockGeo = new THREE.DodecahedronGeometry(2.6, 0);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x9b7954, roughness: 0.94, metalness: 0 });
const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, 72);
const dummy = new THREE.Object3D();
for (let i = 0; i < 72; i++) {
  const ang = (i / 72) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
  const dist = ARENA_R + 4 + Math.random() * 44;
  const rx = Math.cos(ang) * dist;
  const rz = Math.sin(ang) * dist;
  const ry = terrainY(rx, rz);
  const sx = 1.2 + Math.random() * 2.8;
  const sy = 1.0 + Math.random() * 3.2;
  dummy.position.set(rx, ry + sy * 0.5, rz);
  dummy.rotation.set(Math.random(), Math.random(), Math.random());
  dummy.scale.set(sx, sy, sx * (0.7 + Math.random() * 0.5));
  dummy.updateMatrix();
  rockMesh.setMatrixAt(i, dummy.matrix);
}
rockMesh.computeBoundingSphere();
scene.add(rockMesh);

/* ---------------- Explosive Fuel Barrels ---------------- */
const barrels = [];
const barrelGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.75, 12);
const barrelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
const barrelPositions = [
  [-9, -6], [10, -6], [2, -19], [-20, 4], [20, 4], [14, 15], [-16, -15]
];
function spawnBarrels() {
  barrels.forEach((b) => scene.remove(b.mesh));
  barrels.length = 0;
  barrelPositions.forEach(([x, z]) => {
    const m = new THREE.Mesh(barrelGeo, barrelMat.clone());
    m.position.set(x, 0.875, z);
    m.castShadow = true;
    m.userData.kind = 'barrel';
    scene.add(m);
    const entry = { mesh: m, alive: true, hp: 35, x, z };
    m.userData.barrel = entry;
    barrels.push(entry);
  });
}

/* ---------------- Weapon Specs & First-Person 3D Viewmodels ---------------- */
const WEAPONS = [
  { name: 'رشاش', dmg: 26, fireRate: 0.11, mag: 30, reserveMax: 150, reloadTime: 1.35, pellets: 1, spread: 0.015, auto: true, zoomFov: 52, recoil: 0.025 },
  { name: 'شوتجن', dmg: 18, fireRate: 0.68, mag: 8, reserveMax: 48, reloadTime: 1.6, pellets: 6, spread: 0.068, auto: false, zoomFov: 60, recoil: 0.075 },
  { name: 'قناصة', dmg: 110, fireRate: 0.95, mag: 5, reserveMax: 30, reloadTime: 1.85, pellets: 1, spread: 0.002, auto: false, zoomFov: 26, recoil: 0.09 }
];

let weaponIdx = 0;
const wState = WEAPONS.map((w) => ({ ammo: w.mag, reserve: w.reserveMax }));

const gunRig = new THREE.Group();
gunRig.position.set(0.28, -0.24, -0.45);
camera.add(gunRig);

const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.35, metalness: 0.78 });
const gunAccent = new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.62, metalness: 0.25 });
const gunWood = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.72, metalness: 0.05 });

function buildWeaponMesh(idx) {
  const g = new THREE.Group();
  const recv = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, idx === 2 ? 0.62 : 0.44), idx === 1 ? gunWood : gunMetal);
  g.add(recv);
  const barrelLen = idx === 2 ? 0.85 : (idx === 1 ? 0.56 : 0.48);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(idx === 1 ? 0.028 : 0.018, idx === 1 ? 0.032 : 0.02, barrelLen, 8), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, -(0.2 + barrelLen * 0.5));
  g.add(barrel);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, idx === 2 ? 0.14 : 0.2, 0.09), gunAccent);
  mag.position.set(0, -0.12, -0.05);
  mag.rotation.x = idx === 0 ? 0.2 : 0;
  if (idx !== 1) g.add(mag);
  const optic = new THREE.Mesh(new THREE.CylinderGeometry(idx === 2 ? 0.036 : 0.026, idx === 2 ? 0.036 : 0.026, idx === 2 ? 0.26 : 0.12, 8), gunMetal);
  optic.rotation.x = Math.PI / 2;
  optic.position.set(0, 0.1, -0.04);
  g.add(optic);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.24), idx === 1 ? gunWood : gunAccent);
  stock.position.set(0, -0.02, 0.28);
  g.add(stock);
  return g;
}

const weaponModels = [buildWeaponMesh(0), buildWeaponMesh(1), buildWeaponMesh(2)];
weaponModels.forEach((m, i) => {
  m.visible = i === 0;
  gunRig.add(m);
});

const muzzleFlash = new THREE.Mesh(
  new THREE.ConeGeometry(0.09, 0.26, 7),
  new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.95 })
);
muzzleFlash.rotation.x = -Math.PI / 2;
muzzleFlash.position.set(0, 0.03, -0.78);
muzzleFlash.visible = false;
gunRig.add(muzzleFlash);

/* ---------------- Enemy Soldier Factory (composite 3D Group) ---------------- */
const enemies = [];
const enemyUniformMat = new THREE.MeshStandardMaterial({ color: 0x3f4d36, roughness: 0.82, metalness: 0.06 });
const enemyVestMat = new THREE.MeshStandardMaterial({ color: 0x2b2824, roughness: 0.68, metalness: 0.18 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.88 });
const helmetMat = new THREE.MeshStandardMaterial({ color: 0x524b3a, roughness: 0.65, metalness: 0.25 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 });

function createEnemy(wave) {
  const g = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(0.28, 0.82, 0.3);
  const legL = new THREE.Mesh(legGeo, enemyUniformMat);
  legL.position.set(-0.18, 0.41, 0);
  const legR = new THREE.Mesh(legGeo, enemyUniformMat);
  legR.position.set(0.18, 0.41, 0);
  g.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.42), enemyVestMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  const armGeo = new THREE.BoxGeometry(0.22, 0.72, 0.24);
  const armL = new THREE.Mesh(armGeo, enemyUniformMat);
  armL.position.set(-0.5, 1.24, 0.14);
  armL.rotation.x = -0.55;
  const armR = new THREE.Mesh(armGeo, enemyUniformMat);
  armR.position.set(0.5, 1.24, 0.18);
  armR.rotation.x = -0.8;
  g.add(armL, armR);

  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.9), gunMetal);
  rifle.position.set(0.32, 1.26, 0.62);
  g.add(rifle);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), skinMat);
  head.position.y = 1.92;
  g.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
  helmet.position.y = 1.95;
  g.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.14), visorMat);
  visor.position.set(0, 1.92, 0.22);
  g.add(visor);

  // Floating HP bar
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.12), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }));
  hpBg.position.y = 2.48;
  const hpFg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.08), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
  hpFg.position.set(0, 0, 0.01);
  hpBg.add(hpFg);
  hpBg.visible = false;
  g.add(hpBg);

  const maxHp = 75 + (wave - 1) * 20;
  const ang = Math.random() * Math.PI * 2;
  const dist = 28 + Math.random() * 14;
  g.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);

  const eObj = {
    group: g,
    legL,
    legR,
    hpBg,
    hpFg,
    hp: maxHp,
    maxHp,
    speed: 3.3 + Math.min(2.6, (wave - 1) * 0.25) + Math.random() * 0.6,
    shootCd: 1.4 + Math.random() * 1.4,
    dead: false,
    deathT: 0,
    phase: Math.random() * Math.PI * 2
  };
  g.traverse((ch) => {
    if (ch.isMesh) {
      ch.userData.enemy = eObj;
      ch.userData.isHead = ch === head || ch === helmet || ch === visor;
    }
  });
  scene.add(g);
  enemies.push(eObj);
}

/* ---------------- Pickups (Medkits & Ammo) ---------------- */
const pickups = [];
const medMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.45 });
const ammoMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45 });
function spawnPickup(x, z, type) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.95), type === 'med' ? medMat : ammoMat);
  m.position.set(x, 0.75, z);
  scene.add(m);
  pickups.push({ mesh: m, type, life: 22 });
}

/* ---------------- Tracers & Particles ---------------- */
const tracers = [];
const particles = [];
const pGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);

function spawnTracer(from, to, color = 0xffe066) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

function spawnParticles(pos, color, count, speed = 10) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pGeo, mat);
    m.position.copy(pos);
    const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.9, (Math.random() - 0.5) * speed);
    scene.add(m);
    particles.push({ m, v, life: 0.45 + Math.random() * 0.25 });
  }
}

/* ---------------- Web Audio SFX ---------------- */
let actx = null;
function initAudio() {
  if (!soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!actx) actx = new Ctx();
    if (actx.state === 'suspended') actx.resume();
  } catch {}
}
function playNoise(dur, vol, freq) {
  if (!soundEnabled || !actx) return;
  try {
    const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.28));
    const src = actx.createBufferSource();
    src.buffer = buf;
    const f = actx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = actx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(actx.destination);
    src.start();
  } catch {}
}
function playTone(freq, dur, vol, type = 'triangle', endFreq = null) {
  if (!soundEnabled || !actx) return;
  try {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, actx.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g);
    g.connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + dur + 0.02);
  } catch {}
}

/* ---------------- Player & Game State ---------------- */
let mode = 'start';
let wave = 1;
let kills = 0;
let headshots = 0;
let score = 0;
let best = 0;
try { best = Number(localStorage.getItem('xl7.shooter.best') || 0); } catch {}

let hp = 100;
let yaw = 0;
let pitch = 0;
const playerPos = new THREE.Vector3(0, 1.72, 16);
let velY = 0;
let onGround = true;
let fireCd = 0;
let reloadT = 0;
let recoilOffset = 0;
let flashT = 0;
let ads = false;
let firing = false;
let wavePause = 0;
let toSpawn = 0;
let spawnTimer = 0;
let walkPhase = 0;

// Reusable math
const raycaster = new THREE.Raycaster();
const moveVec = new THREE.Vector3();
const fwdVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();
const tmpVec = new THREE.Vector3();
const muzzlePos = new THREE.Vector3();

/* ---------------- DOM Refs ---------------- */
const hudWave = document.getElementById('hud-wave');
const hudKills = document.getElementById('hud-kills');
const hudScore = document.getElementById('hud-score');
const hudBest = document.getElementById('hud-best');
const hudAmmo = document.getElementById('hud-ammo');
const hpFill = document.getElementById('hp-fill');
const hpNum = document.getElementById('hp-num');
const feedEl = document.getElementById('feed');
const bannerEl = document.getElementById('banner');
const dmgFlash = document.getElementById('dmg-flash');
const scopeEl = document.getElementById('scope');
const crosshair = document.getElementById('crosshair');
const hitmark = document.getElementById('hitmark');
const overlayStart = document.getElementById('overlay-start');
const overlayOver = document.getElementById('overlay-over');
const overSummary = document.getElementById('over-summary');
hudBest.textContent = String(best);

function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  setTimeout(() => bannerEl.classList.remove('show'), 1800);
}
function addFeed(text) {
  const d = document.createElement('div');
  d.className = 'feed-item';
  d.textContent = text;
  feedEl.prepend(d);
  while (feedEl.children.length > 3) feedEl.lastChild.remove();
  setTimeout(() => d.remove(), 3500);
}
function updateHud() {
  hudWave.textContent = String(wave);
  hudKills.textContent = String(kills);
  hudScore.textContent = String(score);
  if (score > best) {
    best = score;
    try { localStorage.setItem('xl7.shooter.best', String(best)); } catch {}
    hudBest.textContent = String(best);
  }
  const s = wState[weaponIdx];
  hudAmmo.textContent = reloadT > 0 ? 'تعبئة…' : `${s.ammo} / ${s.reserve}`;
  hpNum.textContent = String(Math.max(0, Math.round(hp)));
  hpFill.style.width = `${Math.max(0, Math.min(100, hp))}%`;
  hpFill.style.background = hp > 45 ? 'linear-gradient(90deg,#22c55e,#86efac)' : 'linear-gradient(90deg,#ef4444,#fb923c)';
}

function selectWeapon(idx) {
  if (idx === weaponIdx && reloadT <= 0) return;
  weaponIdx = idx;
  reloadT = 0;
  weaponModels.forEach((m, i) => { m.visible = i === idx; });
  scopeEl.classList.toggle('on', ads && weaponIdx === 2);
  gunRig.visible = !(ads && weaponIdx === 2);
  document.querySelectorAll('.wpn-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
  playTone(260, 0.06, 0.06, 'square');
  updateHud();
}

function startReload() {
  const w = WEAPONS[weaponIdx];
  const s = wState[weaponIdx];
  if (reloadT > 0 || s.ammo >= w.mag || s.reserve <= 0) return;
  reloadT = w.reloadTime;
  playTone(190, 0.14, 0.07, 'square', 320);
  updateHud();
}

function startWave(n) {
  wave = n;
  toSpawn = 4 + n * 2;
  spawnTimer = 0.4;
  showBanner(`⚔️ الموجة ${n}`);
  playTone(440, 0.15, 0.08, 'triangle', 660);
  updateHud();
}

function startGame() {
  enemies.forEach((e) => scene.remove(e.group));
  enemies.length = 0;
  pickups.forEach((p) => scene.remove(p.mesh));
  pickups.length = 0;
  spawnBarrels();
  hp = 100;
  kills = 0;
  headshots = 0;
  score = 0;
  wave = 1;
  playerPos.set(0, 1.72, 16);
  yaw = 0;
  pitch = 0;
  velY = 0;
  ads = false;
  firing = false;
  reloadT = 0;
  WEAPONS.forEach((w, i) => { wState[i].ammo = w.mag; wState[i].reserve = w.reserveMax; });
  selectWeapon(0);
  overlayStart.classList.add('hidden');
  overlayOver.classList.add('hidden');
  mode = 'play';
  initAudio();
  startWave(1);
}

function explodeBarrel(b) {
  if (!b.alive) return;
  b.alive = false;
  scene.remove(b.mesh);
  const pos = b.mesh.position;
  spawnParticles(pos, 0xff7b29, 26, 18);
  spawnParticles(pos, 0xffd166, 12, 14);
  playNoise(0.45, 0.25, 420);
  addFeed('💥 انفجار برميل!');

  enemies.forEach((e) => {
    if (e.dead) return;
    const d = Math.hypot(e.group.position.x - b.x, e.group.position.z - b.z);
    if (d < 8.5) damageEnemy(e, 140 * (1 - d / 10), false);
  });
  const pd = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
  if (pd < 6) {
    hp -= 28 * (1 - pd / 6);
    dmgFlash.classList.add('on');
    setTimeout(() => dmgFlash.classList.remove('on'), 180);
  }
}

function damageEnemy(e, dmg, isHead) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hpBg.visible = true;
  e.hpFg.scale.x = Math.max(0.01, e.hp / e.maxHp);
  hitmark.classList.add('on');
  setTimeout(() => hitmark.classList.remove('on'), 90);
  playTone(isHead ? 1180 : 620, 0.06, 0.07, 'sine');

  if (e.hp <= 0) {
    e.dead = true;
    e.deathT = 0;
    kills += 1;
    if (isHead) headshots += 1;
    score += isHead ? 180 : 100;
    addFeed(isHead ? '🎯 هيدشوت +180' : '💀 عدو سقط +100');
    spawnParticles(e.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xea580c, 10, 8);
    if (Math.random() < 0.42) {
      spawnPickup(e.group.position.x, e.group.position.z, Math.random() < 0.5 ? 'med' : 'ammo');
    }
    updateHud();
  }
}

function shoot() {
  if (mode !== 'play' || reloadT > 0 || fireCd > 0) return;
  const w = WEAPONS[weaponIdx];
  const s = wState[weaponIdx];
  if (s.ammo <= 0) {
    startReload();
    return;
  }
  s.ammo -= 1;
  fireCd = w.fireRate;
  recoilOffset = Math.min(0.16, recoilOffset + w.recoil);
  pitch = Math.min(1.2, pitch + w.recoil * 0.25);
  flashT = 0.055;
  muzzleFlash.visible = true;
  crosshair.classList.add('spread');
  setTimeout(() => crosshair.classList.remove('spread'), 90);

  if (weaponIdx === 0) playNoise(0.1, 0.14, 1800);
  else if (weaponIdx === 1) playNoise(0.22, 0.22, 900);
  else playNoise(0.26, 0.24, 1300);

  muzzleFlash.getWorldPosition(muzzlePos);

  // Collect hittable enemy meshes + barrels + walls
  const targets = [...shootableWalls];
  barrels.forEach((b) => { if (b.alive) targets.push(b.mesh); });
  enemies.forEach((e) => {
    if (!e.dead) e.group.children.forEach((ch) => { if (ch !== e.hpBg) targets.push(ch); });
  });

  for (let p = 0; p < w.pellets; p++) {
    const sp = ads ? w.spread * 0.35 : w.spread;
    raycaster.setFromCamera({ x: (Math.random() - 0.5) * sp, y: (Math.random() - 0.5) * sp }, camera);
    const hits = raycaster.intersectObjects(targets, false);
    const endPt = hits.length > 0 ? hits[0].point : camera.position.clone().addScaledVector(raycaster.ray.direction, 95);
    spawnTracer(muzzlePos.clone(), endPt, weaponIdx === 2 ? 0xffffff : 0xffe066);
    if (hits.length > 0) {
      const obj = hits[0].object;
      if (obj.userData.enemy) {
        const isHead = !!obj.userData.isHead;
        damageEnemy(obj.userData.enemy, isHead ? w.dmg * 2.1 : w.dmg, isHead);
        spawnParticles(hits[0].point, isHead ? 0xffd166 : 0xef4444, 5, 7);
      } else if (obj.userData.barrel) {
        const b = obj.userData.barrel;
        b.hp -= w.dmg;
        spawnParticles(hits[0].point, 0xff9f1c, 5, 6);
        if (b.hp <= 0) explodeBarrel(b);
      } else {
        spawnParticles(hits[0].point, 0xd6c3a5, 4, 5);
      }
    }
  }
  updateHud();
  if (s.ammo === 0 && s.reserve > 0) setTimeout(startReload, 160);
}

/* ---------------- Collisions ---------------- */
function resolvePlayerCollision(pos) {
  const rad = 0.7;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const ox = c.hw + rad - Math.abs(dx);
    const oz = c.hd + rad - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) pos.x += dx > 0 ? ox : -ox;
      else pos.z += dz > 0 ? oz : -oz;
    }
  }
  const dist = Math.hypot(pos.x, pos.z);
  if (dist > ARENA_R - 4) {
    pos.x *= (ARENA_R - 4) / dist;
    pos.z *= (ARENA_R - 4) / dist;
  }
}

/* ---------------- Input: Keyboard, Mouse / PointerLock, Mobile Touch ---------------- */
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (mode !== 'play') return;
  if (e.code === 'Digit1') selectWeapon(0);
  if (e.code === 'Digit2') selectWeapon(1);
  if (e.code === 'Digit3') selectWeapon(2);
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyF') toggleAds();
  if (e.code === 'Space' && onGround) { velY = 7.2; onGround = false; }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function toggleAds(force) {
  ads = typeof force === 'boolean' ? force : !ads;
  document.getElementById('btn-ads').classList.toggle('on', ads);
  scopeEl.classList.toggle('on', ads && weaponIdx === 2);
  gunRig.visible = !(ads && weaponIdx === 2);
}

// Mouse look (works with pointer lock OR drag fallback inside iframe)
let draggingLook = false;
let lastMX = 0;
let lastMY = 0;
const lookZone = document.getElementById('look-zone');

lookZone.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  if (e.pointerType === 'mouse' && e.button === 2) { toggleAds(); return; }
  draggingLook = true;
  lastMX = e.clientX;
  lastMY = e.clientY;
  if (e.pointerType === 'mouse' && e.button === 0) {
    firing = true;
    shoot();
    try { canvas.requestPointerLock?.(); } catch {}
  }
});
window.addEventListener('pointermove', (e) => {
  if (mode !== 'play') return;
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0024;
    pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0024));
    return;
  }
  if (!draggingLook) return;
  const sens = e.pointerType === 'touch' ? (ads ? 0.003 : 0.0055) : 0.004;
  yaw -= (e.clientX - lastMX) * sens;
  pitch = Math.max(-1.15, Math.min(1.15, pitch - (e.clientY - lastMY) * sens));
  lastMX = e.clientX;
  lastMY = e.clientY;
});
window.addEventListener('pointerup', () => { draggingLook = false; firing = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());

// Mobile virtual move stick
const movePad = document.getElementById('move-pad');
const moveKnob = document.getElementById('move-knob');
let stickPid = null;
let stickX = 0;
let stickY = 0;
function updateStick(cx, cy) {
  const r = movePad.getBoundingClientRect();
  const mx = r.left + r.width / 2;
  const my = r.top + r.height / 2;
  const maxR = r.width * 0.36;
  let dx = cx - mx;
  let dy = cy - my;
  const d = Math.hypot(dx, dy);
  if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
  stickX = dx / maxR;
  stickY = dy / maxR;
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
movePad.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  stickPid = e.pointerId;
  movePad.setPointerCapture(e.pointerId);
  updateStick(e.clientX, e.clientY);
});
movePad.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickPid) updateStick(e.clientX, e.clientY);
});
function endStick(e) {
  if (e.pointerId !== stickPid) return;
  stickPid = null;
  stickX = 0;
  stickY = 0;
  moveKnob.style.transform = 'translate(-50%,-50%)';
}
movePad.addEventListener('pointerup', endStick);
movePad.addEventListener('pointercancel', endStick);

// Buttons
const fireBtn = document.getElementById('btn-fire');
fireBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); firing = true; fireBtn.classList.add('on'); shoot(); });
window.addEventListener('pointerup', () => { firing = false; fireBtn.classList.remove('on'); });
window.addEventListener('pointercancel', () => { firing = false; fireBtn.classList.remove('on'); });

document.getElementById('btn-ads').addEventListener('click', (e) => { e.stopPropagation(); toggleAds(); });
document.getElementById('btn-reload').addEventListener('click', (e) => { e.stopPropagation(); startReload(); });
document.getElementById('btn-jump').addEventListener('click', (e) => {
  e.stopPropagation();
  if (onGround && mode === 'play') { velY = 7.2; onGround = false; }
});
document.querySelectorAll('.wpn-btn').forEach((b) => {
  b.addEventListener('click', (e) => { e.stopPropagation(); selectWeapon(Number(b.dataset.w)); if (ads && weaponIdx !== 2) scopeEl.classList.remove('on'); });
});

function exitGame() {
  try { document.exitPointerLock?.(); } catch {}
  cleanup();
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ xl7: 'game-close' }, '*');
      return;
    }
  } catch {}
  window.history.back();
}
document.getElementById('btn-exit').addEventListener('click', exitGame);
document.getElementById('btn-start-exit').addEventListener('click', exitGame);
document.getElementById('btn-over-exit').addEventListener('click', exitGame);
document.getElementById('btn-sound').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  document.getElementById('btn-sound').textContent = soundEnabled ? '🔊' : '🔇';
  if (soundEnabled) initAudio();
});
document.getElementById('btn-sound').textContent = soundEnabled ? '🔊' : '🔇';
document.getElementById('btn-play').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', startGame);

/* ---------------- Radar ---------------- */
function drawRadar() {
  const w = radarCanvas.width;
  const cx = w / 2;
  const scale = 1.15;
  radarCtx.clearRect(0, 0, w, w);
  radarCtx.fillStyle = 'rgba(18,14,10,0.88)';
  radarCtx.fillRect(0, 0, w, w);
  radarCtx.strokeStyle = 'rgba(251,191,36,0.2)';
  radarCtx.beginPath();
  radarCtx.arc(cx, cx, w * 0.25, 0, Math.PI * 2);
  radarCtx.stroke();

  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const toR = (wx, wz) => {
    const dx = wx - playerPos.x;
    const dz = wz - playerPos.z;
    return [cx + (dx * cos - dz * sin) * scale, cx + (dx * sin + dz * cos) * scale];
  };

  // Pickups
  radarCtx.fillStyle = '#22c55e';
  pickups.forEach((p) => {
    const [rx, ry] = toR(p.mesh.position.x, p.mesh.position.z);
    radarCtx.fillRect(rx - 2, ry - 2, 4, 4);
  });

  // Enemies
  radarCtx.fillStyle = '#ef4444';
  enemies.forEach((e) => {
    if (e.dead) return;
    const [rx, ry] = toR(e.group.position.x, e.group.position.z);
    const d = Math.hypot(rx - cx, ry - cx);
    let px = rx, py = ry;
    if (d > w * 0.44) { px = cx + ((rx - cx) / d) * w * 0.44; py = cx + ((ry - cx) / d) * w * 0.44; }
    radarCtx.beginPath();
    radarCtx.arc(px, py, 3, 0, Math.PI * 2);
    radarCtx.fill();
  });

  // Player triangle
  radarCtx.fillStyle = '#fde68a';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cx - 5);
  radarCtx.lineTo(cx - 4, cx + 4);
  radarCtx.lineTo(cx + 4, cx + 4);
  radarCtx.closePath();
  radarCtx.fill();
}

/* ---------------- Loop & Software GL pacing ---------------- */
let disposed = false;
let rafId = 0;
let timerId = 0;
let lastTime = performance.now();

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') { timerId = setTimeout(cb, 90); return; }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (disposed) { try { gl.deleteSync(sync); } catch {} return; }
    const st = gl.clientWaitSync(sync, 0, 0);
    if (st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED) {
      gl.deleteSync(sync);
      timerId = setTimeout(cb, 80);
    } else if (st === gl.WAIT_FAILED) {
      gl.deleteSync(sync);
      timerId = setTimeout(cb, 90);
    } else {
      timerId = setTimeout(poll, 16);
    }
  };
  poll();
}

function tick() {
  if (disposed) return;
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (mode === 'start') {
    const a = now * 0.00025;
    camera.position.set(Math.sin(a) * 26, 8, Math.cos(a) * 26);
    camera.lookAt(0, 2, -6);
    gunRig.visible = false;
  } else if (mode === 'play') {
    gunRig.visible = !(ads && weaponIdx === 2);

    // Movement
    let ix = stickX;
    let iy = stickY;
    if (keys.KeyW || keys.ArrowUp) iy -= 1;
    if (keys.KeyS || keys.ArrowDown) iy += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    fwdVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
    moveVec.set(0, 0, 0).addScaledVector(fwdVec, -iy).addScaledVector(rightVec, ix);
    const moveSpd = ads ? 4.4 : 8.2;
    playerPos.addScaledVector(moveVec, moveSpd * dt);
    resolvePlayerCollision(playerPos);

    // Jump / Gravity
    velY -= 20 * dt;
    playerPos.y += velY * dt;
    if (playerPos.y <= 1.72) {
      playerPos.y = 1.72;
      velY = 0;
      onGround = true;
    }

    camera.position.copy(playerPos);
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    // ADS FOV smooth zoom
    const targetFov = ads ? WEAPONS[weaponIdx].zoomFov : 72;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();
    }

    // Gun bob, recoil & reload tilt
    if (mag > 0.1 && onGround) walkPhase += dt * 9.5;
    recoilOffset = Math.max(0, recoilOffset - dt * 0.65);
    const reloadTilt = reloadT > 0 ? Math.sin((reloadT / WEAPONS[weaponIdx].reloadTime) * Math.PI) * 0.75 : 0;
    gunRig.position.set(
      ads ? 0.0 : 0.28 + Math.sin(walkPhase) * 0.012,
      ads ? -0.17 : -0.24 + Math.abs(Math.cos(walkPhase)) * 0.01 - reloadTilt * 0.12,
      -0.45 + recoilOffset
    );
    gunRig.rotation.x = reloadTilt * 0.8 + recoilOffset * 1.4;

    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) muzzleFlash.visible = false;
    }
    if (fireCd > 0) fireCd -= dt;
    if (reloadT > 0) {
      reloadT -= dt;
      if (reloadT <= 0) {
        const w = WEAPONS[weaponIdx];
        const s = wState[weaponIdx];
        const need = w.mag - s.ammo;
        const take = Math.min(need, s.reserve);
        s.ammo += take;
        s.reserve -= take;
        updateHud();
      }
    }
    if (firing && WEAPONS[weaponIdx].auto) shoot();

    // Wave spawner
    if (toSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        createEnemy(wave);
        toSpawn -= 1;
        spawnTimer = Math.max(0.7, 1.8 - wave * 0.12);
      }
    } else if (enemies.every((e) => e.dead)) {
      if (wavePause <= 0) {
        wavePause = 2.6;
        hp = Math.min(100, hp + 20);
        showBanner(`✅ خلصت الموجة ${wave}!`);
        playTone(523, 0.14, 0.09, 'triangle', 784);
        updateHud();
      } else {
        wavePause -= dt;
        if (wavePause <= 0) startWave(wave + 1);
      }
    }

    // Enemies update
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) {
        e.deathT += dt;
        e.group.rotation.x = Math.min(Math.PI / 2, e.deathT * 3.8);
        e.hpBg.visible = false;
        if (e.deathT > 2.2) { scene.remove(e.group); enemies.splice(i, 1); }
        continue;
      }
      tmpVec.subVectors(playerPos, e.group.position);
      const dist = Math.hypot(tmpVec.x, tmpVec.z);
      e.group.rotation.y = Math.atan2(tmpVec.x, tmpVec.z);
      e.hpBg.lookAt(camera.position);

      if (dist > 11) {
        const dirX = tmpVec.x / dist;
        const dirZ = tmpVec.z / dist;
        e.group.position.x += dirX * e.speed * dt;
        e.group.position.z += dirZ * e.speed * dt;
        const swing = Math.sin(now * 0.008 + e.phase) * 0.45;
        e.legL.rotation.x = swing;
        e.legR.rotation.x = -swing;
      } else {
        e.legL.rotation.x = 0;
        e.legR.rotation.x = 0;
      }

      // Enemy shooting
      e.shootCd -= dt;
      if (e.shootCd <= 0 && dist < 44) {
        e.shootCd = Math.max(0.85, 2.2 - wave * 0.1) + Math.random() * 0.8;
        const startP = e.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        const acc = Math.max(0.18, 0.48 - wave * 0.03);
        const hit = Math.random() < acc;
        const endP = hit ? playerPos.clone() : playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
        spawnTracer(startP, endP, 0xff5252);
        playNoise(0.08, 0.05, 1100);
        if (hit) {
          hp -= 7 + Math.min(8, wave);
          dmgFlash.classList.add('on');
          setTimeout(() => dmgFlash.classList.remove('on'), 150);
          playTone(130, 0.1, 0.08, 'sawtooth');
          updateHud();
        }
      }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      p.mesh.rotation.y += dt * 2.2;
      if (p.life <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); continue; }
      if (Math.hypot(p.mesh.position.x - playerPos.x, p.mesh.position.z - playerPos.z) < 2.2) {
        if (p.type === 'med') { hp = Math.min(100, hp + 35); addFeed('❤️ +35 صحة'); }
        else {
          WEAPONS.forEach((w, wi) => { wState[wi].reserve = Math.min(w.reserveMax, wState[wi].reserve + Math.round(w.mag * 0.8)); });
          addFeed('📦 +ذخيرة');
        }
        playTone(660, 0.1, 0.08, 'sine', 990);
        scene.remove(p.mesh);
        pickups.splice(i, 1);
        updateHud();
      }
    }

    if (hp <= 0) {
      mode = 'over';
      firing = false;
      toggleAds(false);
      try { document.exitPointerLock?.(); } catch {}
      overSummary.textContent = `الموجة: ${wave} · القتلى: ${kills} · هيدشوت: ${headshots} · السكور: ${score}`;
      overlayOver.classList.remove('hidden');
    }

    drawRadar();
  }

  // Tracers & particles
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); continue; }
    p.m.position.addScaledVector(p.v, dt);
    p.v.y -= 18 * dt;
    p.m.scale.setScalar(Math.max(0.05, p.life * 1.4));
  }

  renderer.render(scene, camera);
  if (isSoftwareGl) afterDraw(tick);
  else rafId = requestAnimationFrame(tick);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', onResize);

function cleanup() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(rafId);
  clearTimeout(timerId);
  window.removeEventListener('resize', onResize);
  try { if (actx) actx.close(); } catch {}
  try {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    envRT.dispose();
    pmrem.dispose();
    renderer.dispose();
  } catch {}
}
window.addEventListener('beforeunload', cleanup);

spawnBarrels();
tick();
