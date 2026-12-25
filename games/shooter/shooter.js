import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const params = new URLSearchParams(window.location.search);
let soundEnabled = params.get('sound') !== '0';
const mySeat = Number(params.get('seat') || 1);
const myName = params.get('name') || `مقاتل ${mySeat}`;
let peerName = params.get('peer') || 'صاحبك';

const canvas = document.getElementById('view');
const radarCanvas = document.getElementById('radar');
const radarCtx = radarCanvas.getContext('2d');

function showFatal(msg) {
  if (window.__xl7ShowErr) window.__xl7ShowErr(msg);
}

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
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSoftwareGl, powerPreference: 'high-performance' });
} catch (err) {
  showFatal('المتصفح مش قادر يفعّل رسوميات 3D (WebGL). جرّب تحديث المتصفح أو افتحه من Chrome/Safari.');
  throw err;
}
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = !isSoftwareGl;
if (renderer.shadowMap.enabled) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/* ---------------- Scene & RoomEnvironment IBL ---------------- */
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.fog = new THREE.FogExp2(0xd9b98c, 0.0072);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.12, 460);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* ---------------- Sky Dome ---------------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x1f5f9e) },
    bottomColor: { value: new THREE.Color(0xe8c798) },
    sunDir: { value: new THREE.Vector3(0.55, 0.44, -0.6).normalize() }
  },
  vertexShader: `
    varying vec3 vPos;
    void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunDir; varying vec3 vPos;
    void main(){
      vec3 d = normalize(vPos);
      vec3 col = mix(bottomColor, topColor, pow(clamp(d.y, 0.0, 1.0), 0.54));
      float s = max(dot(d, sunDir), 0.0);
      col += vec3(1.0, 0.9, 0.72) * (pow(s, 36.0) * 0.45 + pow(s, 260.0) * 1.15);
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(350, 26, 18), skyMat));

/* ---------------- Lighting ---------------- */
scene.add(new THREE.HemisphereLight(0xcbe3ff, 0x9b7950, 0.95));
const sun = new THREE.DirectionalLight(0xfff1ce, 2.8);
sun.position.set(66, 82, -58);
if (renderer.shadowMap.enabled) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 68;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 230;
  sun.shadow.bias = -0.0005;
}
scene.add(sun);

// Brief dynamic muzzle flash light illuminating nearby walls
const flashLight = new THREE.PointLight(0xffb74d, 0, 18);
camera.add(flashLight);
flashLight.position.set(0.25, -0.1, -1.0);

/* ---------------- High-res procedural PBR textures ---------------- */
function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cca976'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(225,196,150,0.2)' : 'rgba(145,108,64,0.22)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 20, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 30);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function makeContainerTexture(hexBase, hexDark) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hexBase; ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = hexDark; ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 6, 0, 3, 256);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 248);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c4b196'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const v = 165 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v - 14},${v - 34},0.35)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  // Recessed dark desert windows
  [[32, 40], [108, 40], [184, 40], [32, 148], [184, 148]].forEach(([x, y]) => {
    ctx.fillStyle = '#2d261f'; ctx.fillRect(x, y, 42, 48);
    ctx.strokeStyle = '#8b775c'; ctx.lineWidth = 4; ctx.strokeRect(x, y, 42, 48);
  });
  // Doorway
  ctx.fillStyle = '#241e18'; ctx.fillRect(104, 152, 48, 104);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCrateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a6239'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#52371d'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(118, 118); ctx.moveTo(118, 10); ctx.lineTo(10, 118); ctx.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeNameSprite(text, borderColor = '#22c55e') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(12,14,18,0.86)';
  ctx.strokeStyle = borderColor; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(14, 10, 228, 44, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(text || '').slice(0, 14), 128, 33);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(2.1, 0.52, 1);
  return sp;
}

/* ---------------- Terrain ---------------- */
const ARENA_R = 58;
function terrainY(x, z) {
  const r = Math.hypot(x, z);
  if (r < ARENA_R - 8) return 0;
  const rim = Math.min(1, (r - (ARENA_R - 8)) / 48);
  return rim * rim * 18 + Math.sin(x * 0.08) * Math.cos(z * 0.07) * rim * 5;
}
const gGeo = new THREE.PlaneGeometry(380, 380, 52, 52);
gGeo.rotateX(-Math.PI / 2);
const gPos = gGeo.attributes.position;
for (let i = 0; i < gPos.count; i++) gPos.setY(i, terrainY(gPos.getX(i), gPos.getZ(i)));
gGeo.computeVertexNormals();
const ground = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ map: makeSandTexture(), roughness: 0.96, metalness: 0 }));
ground.receiveShadow = true;
scene.add(ground);

// Ambient sunlit dust motes floating across combat zone
const dustArr = new Float32Array(260 * 3);
for (let i = 0; i < 260; i++) {
  dustArr[i * 3] = (Math.random() - 0.5) * 90;
  dustArr[i * 3 + 1] = 0.8 + Math.random() * 14;
  dustArr[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe8c2, size: 0.25, transparent: true, opacity: 0.45 }));
scene.add(dust);

/* ---------------- PUBG-Style Desert Town & Military Compound ---------------- */
const colliders = [];
const shootableWalls = [];
const buildingMat = new THREE.MeshStandardMaterial({ map: makeBuildingTexture(), roughness: 0.9, metalness: 0.02 });
const roofMat = new THREE.MeshStandardMaterial({ color: 0x8f7c61, roughness: 0.92 });
const crateMat = new THREE.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.86 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.45, metalness: 0.72 });
const contOlive = new THREE.MeshStandardMaterial({ map: makeContainerTexture('#4d5d43', '#394631'), roughness: 0.62, metalness: 0.45 });
const contRust = new THREE.MeshStandardMaterial({ map: makeContainerTexture('#a24b2e', '#76341f'), roughness: 0.68, metalness: 0.42 });
const contNavy = new THREE.MeshStandardMaterial({ map: makeContainerTexture('#2d4761', '#1e3247'), roughness: 0.58, metalness: 0.5 });

function addSolid(x, z, w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  shootableWalls.push(m);
  colliders.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
  return m;
}

// 2-story desert town buildings with parapet rooftops
[[-24, -20, 12, 7.6, 10], [24, -20, 12, 7.6, 10], [-28, 16, 10, 5.4, 12], [28, 16, 10, 5.4, 12]].forEach(([x, z, w, h, d]) => {
  addSolid(x, z, w, h, d, buildingMat);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4), roofMat);
  parapet.position.set(x, h + 0.35, z);
  scene.add(parapet);
});

// Ribbed cargo shipping containers (classic PUBG Erangel/Miramar cover!)
addSolid(-10, -4, 3.0, 2.8, 7.2, contOlive);
addSolid(10, -4, 3.0, 2.8, 7.2, contRust);
addSolid(0, -18, 8.2, 2.8, 3.0, contNavy);
addSolid(0, 16, 7.2, 2.6, 2.8, contOlive);

// Tactical wooden crates & low barriers
addSolid(-5, 6, 2.2, 1.8, 2.2, crateMat);
addSolid(6, 7, 2.2, 1.8, 2.2, crateMat);
addSolid(-16, -28, 2.6, 2.4, 2.6, crateMat);
addSolid(16, -28, 2.6, 2.4, 2.6, crateMat);

// Armored Humvee with roof turret
const humvee = new THREE.Group();
const hPaint = new THREE.MeshStandardMaterial({ color: 0xb79d6c, roughness: 0.7, metalness: 0.25 });
const hBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.55, 6.5), hPaint);
hBody.position.y = 1.6; hBody.castShadow = true; humvee.add(hBody);
const hCab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.25, 3.2), hPaint);
hCab.position.set(0, 2.9, 0.2); hCab.castShadow = true; humvee.add(hCab);
const hWind = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.7, 0.14), new THREE.MeshStandardMaterial({ color: 0x162435, roughness: 0.12, metalness: 0.88 }));
hWind.position.set(0, 2.95, 1.82); humvee.add(hWind);
const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.45, 10), steelMat);
turret.position.set(0, 3.7, 0.1); humvee.add(turret);
const tGun = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), steelMat);
tGun.rotation.x = Math.PI / 2; tGun.position.set(0, 3.8, -0.8); humvee.add(tGun);
const wGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 12); wGeo.rotateZ(Math.PI / 2);
const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.92 });
[[-1.7, 2.1], [1.7, 2.1], [-1.7, -2.0], [1.7, -2.0]].forEach(([wx, wz]) => {
  const wh = new THREE.Mesh(wGeo, tireMat); wh.position.set(wx, 0.75, wz); humvee.add(wh);
});
humvee.position.set(0, 0, -4);
scene.add(humvee);
shootableWalls.push(hBody, hCab);
colliders.push({ x: 0, z: -4, hw: 2.0, hd: 3.5 });

// Palm trees
function addPalm(px, pz) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 7.6, 7), new THREE.MeshStandardMaterial({ color: 0x7c5b38, roughness: 0.95 }));
  trunk.position.y = 3.8; trunk.castShadow = true; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.82 });
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 3.8), leafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.sin(a) * 1.5, 7.5, Math.cos(a) * 1.5);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.45;
    g.add(leaf);
  }
  g.position.set(px, 0, pz);
  scene.add(g);
}
[[-18, 8], [18, 8], [-34, -4], [34, -4], [-14, -34], [14, -34]].forEach(([x, z]) => addPalm(x, z));

// Canyon rocks perimeter
const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.8, 0), new THREE.MeshStandardMaterial({ color: 0x9b7954, roughness: 0.94 }), 76);
const dummy = new THREE.Object3D();
for (let i = 0; i < 76; i++) {
  const ang = (i / 76) * Math.PI * 2;
  const dist = ARENA_R + 5 + Math.random() * 44;
  const rx = Math.cos(ang) * dist;
  const rz = Math.sin(ang) * dist;
  const sy = 1.1 + Math.random() * 3.4;
  dummy.position.set(rx, terrainY(rx, rz) + sy * 0.5, rz);
  dummy.rotation.set(Math.random(), Math.random(), Math.random());
  dummy.scale.set(1.2 + Math.random() * 2.8, sy, 1.2 + Math.random() * 2.6);
  dummy.updateMatrix();
  rockMesh.setMatrixAt(i, dummy.matrix);
}
rockMesh.computeBoundingSphere();
scene.add(rockMesh);

/* ---------------- Explosive Fuel Barrels ---------------- */
const barrels = [];
const barrelGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.75, 12);
const barrelBaseMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.35 });
[[-13, -11], [13, -11], [-6, -15], [6, -15], [-20, 4], [20, 4], [12, 13]].forEach(([x, z]) => {
  const m = new THREE.Mesh(barrelGeo, barrelBaseMat.clone());
  m.position.set(x, 0.875, z);
  m.castShadow = true;
  const entry = { mesh: m, alive: true, hp: 35, x, z };
  m.userData.barrel = entry;
  scene.add(m);
  barrels.push(entry);
});
function resetBarrels() {
  barrels.forEach((b) => { b.alive = true; b.hp = 35; b.mesh.visible = true; });
}

/* ---------------- Realistic Multi-Part Tactical Soldier Character Builder ---------------- */
const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.85 });
const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1b, roughness: 0.88 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0x0b1726, roughness: 0.12, metalness: 0.88 });
const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.35, metalness: 0.78 });

function buildSoldierRig({ uniformHex, vestHex, helmetHex, accentHex, scale = 1, label = '' }) {
  const g = new THREE.Group();
  const uMat = new THREE.MeshStandardMaterial({ color: uniformHex, roughness: 0.82, metalness: 0.06 });
  const vMat = new THREE.MeshStandardMaterial({ color: vestHex, roughness: 0.65, metalness: 0.22 });
  const hMat = new THREE.MeshStandardMaterial({ color: helmetHex, roughness: 0.6, metalness: 0.28 });
  const aMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });

  // Articulated legs + combat boots
  const legL = new THREE.Group(); legL.position.set(-0.18, 0.82, 0);
  const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.28), uMat); thighL.position.y = -0.36; legL.add(thighL);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 0.4), bootMat); bootL.position.set(0, -0.7, 0.05); legL.add(bootL);
  const legR = new THREE.Group(); legR.position.set(0.18, 0.82, 0);
  const thighR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.28), uMat); thighR.position.y = -0.36; legR.add(thighR);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 0.4), bootMat); bootR.position.set(0, -0.7, 0.05); legR.add(bootR);
  g.add(legL, legR);

  // Utility belt + plate-carrier vest + backpack
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.44), bootMat); belt.position.y = 0.86; g.add(belt);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.42), vMat); torso.position.y = 1.32; torso.castShadow = true; g.add(torso);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.12), aMat); pouch.position.set(0, 1.18, 0.25); g.add(pouch);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.26), uMat); pack.position.set(0, 1.36, -0.32); g.add(pack);

  // Shoulders & arms holding detailed rifle
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), uMat); armL.position.set(-0.5, 1.3, 0.16); armL.rotation.x = -0.62;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), uMat); armR.position.set(0.5, 1.3, 0.2); armR.rotation.x = -0.82;
  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.28), aMat); padL.position.set(-0.52, 1.62, 0);
  const padR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.28), aMat); padR.position.set(0.52, 1.62, 0);
  g.add(armL, armR, padL, padR);

  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.96), gunMetal); rifle.position.set(0.32, 1.32, 0.64); g.add(rifle);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.08), bootMat); rMag.position.set(0.32, 1.2, 0.56); g.add(rMag);

  // Head + ballistic helmet + tactical goggles
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skinMat); head.position.y = 1.98; g.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hMat); helmet.position.y = 2.02; g.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.16), visorMat); visor.position.set(0, 1.98, 0.21); g.add(visor);

  // Overhead HP bar
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.13), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }));
  hpBg.position.y = 2.52;
  const hpFg = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.08), new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide }));
  hpFg.position.set(0, 0, 0.01);
  hpBg.add(hpFg);
  g.add(hpBg);

  if (label) {
    const sp = makeNameSprite(label, '#' + new THREE.Color(accentHex).getHexString());
    sp.position.y = 2.95;
    g.add(sp);
  }
  g.scale.setScalar(scale);
  return { group: g, legL, legR, hpBg, hpFg, headParts: [head, helmet, visor] };
}

/* ---------------- Weapon Viewmodels (with gloved FPS hands) ---------------- */
const WEAPONS = [
  { name: 'M4', dmg: 27, fireRate: 0.105, mag: 30, reserveMax: 150, reloadTime: 1.3, pellets: 1, spread: 0.014, auto: true, zoomFov: 50, recoil: 0.025 },
  { name: 'شوتجن', dmg: 19, fireRate: 0.68, mag: 8, reserveMax: 48, reloadTime: 1.55, pellets: 6, spread: 0.068, auto: false, zoomFov: 60, recoil: 0.075 },
  { name: 'AWM', dmg: 120, fireRate: 0.95, mag: 5, reserveMax: 30, reloadTime: 1.85, pellets: 1, spread: 0.002, auto: false, zoomFov: 24, recoil: 0.095 }
];
let weaponIdx = 0;
const wState = WEAPONS.map((w) => ({ ammo: w.mag, reserve: w.reserveMax }));

const gunRig = new THREE.Group();
gunRig.position.set(0.28, -0.24, -0.45);
camera.add(gunRig);
const gunAccent = new THREE.MeshStandardMaterial({ color: 0x615648, roughness: 0.62, metalness: 0.25 });
const gunWood = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.72 });
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2f2a24, roughness: 0.85 });

function buildWeaponMesh(idx) {
  const g = new THREE.Group();
  const recv = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, idx === 2 ? 0.64 : 0.45), idx === 1 ? gunWood : gunMetal);
  g.add(recv);
  const bLen = idx === 2 ? 0.88 : (idx === 1 ? 0.56 : 0.48);
  const brl = new THREE.Mesh(new THREE.CylinderGeometry(idx === 1 ? 0.028 : 0.018, idx === 1 ? 0.032 : 0.02, bLen, 8), gunMetal);
  brl.rotation.x = Math.PI / 2; brl.position.set(0, 0.03, -(0.2 + bLen * 0.5)); g.add(brl);
  if (idx !== 1) {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, idx === 2 ? 0.14 : 0.2, 0.09), gunAccent);
    mag.position.set(0, -0.12, -0.05); mag.rotation.x = idx === 0 ? 0.2 : 0; g.add(mag);
  }
  const opt = new THREE.Mesh(new THREE.CylinderGeometry(idx === 2 ? 0.038 : 0.025, idx === 2 ? 0.038 : 0.025, idx === 2 ? 0.28 : 0.12, 10), gunMetal);
  opt.rotation.x = Math.PI / 2; opt.position.set(0, 0.1, -0.04); g.add(opt);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.24), idx === 1 ? gunWood : gunAccent);
  stock.position.set(0, -0.02, 0.28); g.add(stock);
  // Tactical gloved hands holding weapon
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), gloveMat); handR.position.set(0.01, -0.1, 0.14);
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.14), gloveMat); handL.position.set(-0.02, -0.05, -0.22);
  g.add(handR, handL);
  return g;
}
const weaponModels = [buildWeaponMesh(0), buildWeaponMesh(1), buildWeaponMesh(2)];
weaponModels.forEach((m, i) => { m.visible = i === 0; gunRig.add(m); });

const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 7), new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.95 }));
muzzleFlash.rotation.x = -Math.PI / 2; muzzleFlash.position.set(0, 0.03, -0.8); muzzleFlash.visible = false;
gunRig.add(muzzleFlash);

/* ---------------- Live Peer Player (Player 2 Real Soldier) ---------------- */
let peerRig = null;
const peerState = {
  connected: false,
  targetPos: new THREE.Vector3(4, 0, 16),
  targetYaw: 0,
  hp: 100
};
function ensurePeerRig(name) {
  if (!peerRig) {
    peerRig = buildSoldierRig({
      uniformHex: 0x3b5978, vestHex: 0x1e293b, helmetHex: 0x2563eb, accentHex: 0x22c55e,
      scale: 1, label: name || peerName
    });
    peerRig.group.traverse((ch) => {
      if (ch.isMesh) { ch.userData.isPeer = true; ch.userData.isHead = peerRig.headParts.includes(ch); }
    });
    scene.add(peerRig.group);
  }
  peerRig.group.visible = true;
}

/* ---------------- AI Enemy Soldiers ---------------- */
const enemies = [];
function createEnemy(wave) {
  const isBoss = wave % 3 === 0 && enemies.length === 0;
  const rig = buildSoldierRig({
    uniformHex: isBoss ? 0x2c1b18 : 0x454d38,
    vestHex: isBoss ? 0x7f1d1d : 0x262421,
    helmetHex: isBoss ? 0x991b1b : 0x4e4636,
    accentHex: isBoss ? 0xf59e0b : 0xef4444,
    scale: isBoss ? 1.28 : 1.0,
    label: isBoss ? '👑 الزعيم' : ''
  });
  const maxHp = isBoss ? 280 + wave * 45 : 75 + (wave - 1) * 18;
  const ang = Math.random() * Math.PI * 2;
  const dist = 30 + Math.random() * 14;
  rig.group.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
  rig.hpBg.visible = isBoss;

  const eObj = {
    ...rig, hp: maxHp, maxHp, isBoss,
    speed: isBoss ? 2.8 : 3.2 + Math.min(2.4, (wave - 1) * 0.25) + Math.random() * 0.6,
    shootCd: 1.4 + Math.random() * 1.4,
    dead: false, deathT: 0, phase: Math.random() * Math.PI * 2
  };
  rig.group.traverse((ch) => {
    if (ch.isMesh) { ch.userData.enemy = eObj; ch.userData.isHead = rig.headParts.includes(ch); }
  });
  scene.add(rig.group);
  enemies.push(eObj);
}

/* ---------------- Pickups & Grenades ---------------- */
const pickups = [];
const medMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.45 });
const shMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.45 });
const ammoMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45 });
function spawnPickup(x, z, type) {
  const mat = type === 'med' ? medMat : type === 'shield' ? shMat : ammoMat;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.95), mat);
  m.position.set(x, 0.72, z);
  scene.add(m);
  pickups.push({ mesh: m, type, life: 24 });
}

const grenades = [];
const nadeGeo = new THREE.SphereGeometry(0.24, 8, 8);
const nadeMat = new THREE.MeshStandardMaterial({ color: 0x3f4e32, roughness: 0.5, metalness: 0.6 });
function throwGrenade() {
  if (mode !== 'play' || nadeCount <= 0) return;
  nadeCount -= 1;
  document.getElementById('nade-n').textContent = String(nadeCount);
  const m = new THREE.Mesh(nadeGeo, nadeMat);
  m.position.copy(camera.position);
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation).normalize();
  const vel = dir.multiplyScalar(22); vel.y += 6.5;
  scene.add(m);
  grenades.push({ mesh: m, vel, fuse: 2.0 });
  playTone(260, 0.1, 0.08, 'triangle', 140);
}

/* ---------------- Tracers & Particles ---------------- */
const tracers = [];
const particles = [];
const pGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
function spawnTracer(from, to, color = 0xffe066) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 }));
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}
function spawnParticles(pos, color, count, speed = 10) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pGeo, mat);
    m.position.copy(pos);
    scene.add(m);
    particles.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.9, (Math.random() - 0.5) * speed), life: 0.45 + Math.random() * 0.25 });
  }
}

/* ---------------- Web Audio ---------------- */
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
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.26));
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = actx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start();
  } catch {}
}
function playTone(freq, dur, vol, type = 'triangle', endFreq = null) {
  if (!soundEnabled || !actx) return;
  try {
    const o = actx.createOscillator(); const g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, actx.currentTime + dur);
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur + 0.02);
  } catch {}
}

/* ---------------- Multiplayer Bridge ---------------- */
const mpChip = document.getElementById('mp-chip');
function mpSend(event, payload) {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage({ xl7mp: 'send', event, payload }, '*');
  } catch {}
}
window.addEventListener('message', (e) => {
  if (!e || !e.data || !e.data.xl7mp) return;
  const d = e.data;
  if (d.xl7mp === 'presence') {
    if (d.peerCount > 0 && d.peer) {
      peerName = d.peer.name || peerName;
      if (!peerState.connected) addFeed(`🟢 ${peerName} دخل المعركة!`);
      peerState.connected = true;
      ensurePeerRig(peerName);
      mpChip.classList.add('mp-on');
      mpChip.textContent = `🟢 ${peerName}`;
    } else {
      peerState.connected = false;
      if (peerRig) peerRig.group.visible = false;
      mpChip.classList.remove('mp-on');
      mpChip.textContent = '🤖 AI · مستني التاني';
    }
  } else if (d.xl7mp === 'event' && d.payload) {
    const p = d.payload;
    if (d.event === 'state') {
      peerState.connected = true;
      peerName = p.name || peerName;
      ensurePeerRig(peerName);
      peerState.targetPos.set(p.x, 0, p.z);
      peerState.targetYaw = p.yaw || 0;
      peerState.hp = p.hp ?? 100;
      peerRig.hpFg.scale.x = Math.max(0.01, peerState.hp / 100);
      mpChip.classList.add('mp-on');
      mpChip.textContent = `🟢 ${peerName}`;
    } else if (d.event === 'action') {
      if (p.act === 'fire') {
        spawnTracer(new THREE.Vector3(p.fx, p.fy, p.fz), new THREE.Vector3(p.tx, p.ty, p.tz), 0x38bdf8);
      } else if (p.act === 'hit' && gameMode === 'pvp' && mode === 'play') {
        applyPlayerDamage(Number(p.dmg || 20));
        if (hp <= 0) addFeed(`💀 ${p.name || peerName} أسقطك!`);
      }
    }
  }
});
try {
  if (window.parent && window.parent !== window) window.parent.postMessage({ xl7mp: 'ready', room: 'shooter' }, '*');
} catch {}

/* ---------------- Player & Game State ---------------- */
let gameMode = 'coop'; // coop | pvp
let mode = 'start';
let wave = 1;
let kills = 0;
let score = 0;
let hp = 100;
let shield = 50;
let nadeCount = 3;
let yaw = 0;
let pitch = 0;
const playerPos = new THREE.Vector3(mySeat === 1 ? -4 : 4, 1.72, 22);
let velY = 0;
let onGround = true;
let fireCd = 0;
let reloadT = 0;
let recoilOff = 0;
let flashT = 0;
let ads = false;
let firing = false;
let wavePause = 0;
let toSpawn = 0;
let spawnTimer = 0;
let walkPhase = 0;
let mpSendTimer = 0;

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
const hudAmmo = document.getElementById('hud-ammo');
const hpFill = document.getElementById('hp-fill');
const hpNum = document.getElementById('hp-num');
const shFill = document.getElementById('sh-fill');
const shNum = document.getElementById('sh-num');
const feedEl = document.getElementById('feed');
const bannerEl = document.getElementById('banner');
const dmgFlash = document.getElementById('dmg-flash');
const scopeEl = document.getElementById('scope');
const crosshair = document.getElementById('crosshair');
const hitmark = document.getElementById('hitmark');
const overlayStart = document.getElementById('overlay-start');
const overlayOver = document.getElementById('overlay-over');
const overSummary = document.getElementById('over-summary');

function showBanner(text) { bannerEl.textContent = text; bannerEl.classList.add('show'); setTimeout(() => bannerEl.classList.remove('show'), 1800); }
function addFeed(text) {
  const d = document.createElement('div'); d.className = 'feed-item'; d.textContent = text;
  feedEl.prepend(d); while (feedEl.children.length > 3) feedEl.lastChild.remove();
  setTimeout(() => d.remove(), 3500);
}
function applyPlayerDamage(dmg) {
  let rem = dmg;
  if (shield > 0) {
    const absorb = Math.min(shield, rem * 0.65);
    shield -= absorb;
    rem -= absorb;
  }
  hp -= rem;
  dmgFlash.classList.add('on');
  setTimeout(() => dmgFlash.classList.remove('on'), 150);
  playTone(130, 0.1, 0.08, 'sawtooth');
  updateHud();
}
function updateHud() {
  hudWave.textContent = String(wave);
  hudKills.textContent = String(kills);
  hudScore.textContent = String(score);
  const s = wState[weaponIdx];
  hudAmmo.textContent = reloadT > 0 ? 'تعبئة…' : `${s.ammo} / ${s.reserve}`;
  hpNum.textContent = String(Math.max(0, Math.round(hp)));
  shNum.textContent = String(Math.max(0, Math.round(shield)));
  hpFill.style.width = `${Math.max(0, Math.min(100, hp))}%`;
  shFill.style.width = `${Math.max(0, Math.min(100, shield))}%`;
}
function selectWeapon(idx) {
  weaponIdx = idx; reloadT = 0;
  weaponModels.forEach((m, i) => { m.visible = i === idx; });
  scopeEl.classList.toggle('on', ads && weaponIdx === 2);
  gunRig.visible = !(ads && weaponIdx === 2);
  document.querySelectorAll('.wpn-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
  playTone(260, 0.06, 0.06, 'square'); updateHud();
}
function startReload() {
  const w = WEAPONS[weaponIdx]; const s = wState[weaponIdx];
  if (reloadT > 0 || s.ammo >= w.mag || s.reserve <= 0) return;
  reloadT = w.reloadTime; playTone(190, 0.14, 0.07, 'square', 320); updateHud();
}
function startWave(n) {
  wave = n;
  toSpawn = gameMode === 'pvp' ? 0 : (4 + n * 2);
  spawnTimer = 0.4;
  showBanner(gameMode === 'pvp' ? `⚔️ مواجهة 1v1 ضد ${peerName}` : `⚔️ الموجة ${n}`);
  playTone(440, 0.15, 0.08, 'triangle', 660);
  updateHud();
}
function startGame() {
  enemies.forEach((e) => scene.remove(e.group)); enemies.length = 0;
  pickups.forEach((p) => scene.remove(p.mesh)); pickups.length = 0;
  resetBarrels();
  hp = 100; shield = 50; nadeCount = 3;
  document.getElementById('nade-n').textContent = '3';
  kills = 0; score = 0; wave = 1;
  playerPos.set(mySeat === 1 ? -6 : 6, 1.72, 22);
  yaw = 0; pitch = 0; velY = 0; ads = false; firing = false; reloadT = 0;
  WEAPONS.forEach((w, i) => { wState[i].ammo = w.mag; wState[i].reserve = w.reserveMax; });
  selectWeapon(0);
  overlayStart.classList.add('hidden');
  overlayOver.classList.add('hidden');
  mode = 'play';
  initAudio();
  startWave(1);
}

function explodeAt(pos, radius, maxDmg) {
  spawnParticles(pos, 0xff7b29, 28, 18);
  spawnParticles(pos, 0xffd166, 14, 14);
  playNoise(0.48, 0.28, 400);
  enemies.forEach((e) => {
    if (e.dead) return;
    const d = Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z);
    if (d < radius) damageEnemy(e, maxDmg * (1 - d / (radius + 1.5)), false);
  });
  const pd = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
  if (pd < radius * 0.75) applyPlayerDamage(32 * (1 - pd / radius));
}

function damageEnemy(e, dmg, isHead) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hpBg.visible = true;
  e.hpFg.scale.x = Math.max(0.01, e.hp / e.maxHp);
  hitmark.classList.add('on'); setTimeout(() => hitmark.classList.remove('on'), 90);
  playTone(isHead ? 1180 : 620, 0.06, 0.07, 'sine');
  if (e.hp <= 0) {
    e.dead = true; e.deathT = 0; kills += 1;
    score += e.isBoss ? 500 : (isHead ? 180 : 100);
    addFeed(e.isBoss ? '👑 قتلت الزعيم +500' : (isHead ? '🎯 هيدشوت +180' : '💀 عدو سقط +100'));
    spawnParticles(e.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xea580c, 12, 9);
    if (Math.random() < 0.5) {
      const r = Math.random();
      spawnPickup(e.group.position.x, e.group.position.z, r < 0.35 ? 'med' : (r < 0.7 ? 'shield' : 'ammo'));
    }
    updateHud();
  }
}

function shoot() {
  if (mode !== 'play' || reloadT > 0 || fireCd > 0) return;
  const w = WEAPONS[weaponIdx]; const s = wState[weaponIdx];
  if (s.ammo <= 0) { startReload(); return; }
  s.ammo -= 1; fireCd = w.fireRate;
  recoilOff = Math.min(0.16, recoilOff + w.recoil);
  pitch = Math.min(1.18, pitch + w.recoil * 0.24);
  flashT = 0.055; muzzleFlash.visible = true; flashLight.intensity = 6;
  crosshair.classList.add('spread'); setTimeout(() => crosshair.classList.remove('spread'), 90);
  playNoise(weaponIdx === 0 ? 0.1 : 0.24, weaponIdx === 0 ? 0.14 : 0.24, weaponIdx === 0 ? 1800 : 1100);
  muzzleFlash.getWorldPosition(muzzlePos);

  const targets = [...shootableWalls];
  barrels.forEach((b) => { if (b.alive) targets.push(b.mesh); });
  enemies.forEach((e) => { if (!e.dead) e.group.traverse((ch) => { if (ch.isMesh && ch !== e.hpBg && ch !== e.hpFg) targets.push(ch); }); });
  if (gameMode === 'pvp' && peerState.connected && peerRig && peerRig.group.visible) {
    peerRig.group.traverse((ch) => { if (ch.isMesh && ch !== peerRig.hpBg && ch !== peerRig.hpFg) targets.push(ch); });
  }

  for (let p = 0; p < w.pellets; p++) {
    const sp = ads ? w.spread * 0.32 : w.spread;
    raycaster.setFromCamera({ x: (Math.random() - 0.5) * sp, y: (Math.random() - 0.5) * sp }, camera);
    const hits = raycaster.intersectObjects(targets, false);
    const endPt = hits.length > 0 ? hits[0].point : camera.position.clone().addScaledVector(raycaster.ray.direction, 95);
    spawnTracer(muzzlePos.clone(), endPt, weaponIdx === 2 ? 0xffffff : 0xffe066);
    if (p === 0) mpSend('action', { act: 'fire', fx: muzzlePos.x, fy: muzzlePos.y, fz: muzzlePos.z, tx: endPt.x, ty: endPt.y, tz: endPt.z });
    if (hits.length > 0) {
      const obj = hits[0].object;
      if (obj.userData.enemy) {
        const isHead = !!obj.userData.isHead;
        damageEnemy(obj.userData.enemy, isHead ? w.dmg * 2.1 : w.dmg, isHead);
        spawnParticles(hits[0].point, isHead ? 0xffd166 : 0xef4444, 5, 7);
      } else if (obj.userData.isPeer && gameMode === 'pvp') {
        const isHead = !!obj.userData.isHead;
        hitmark.classList.add('on'); setTimeout(() => hitmark.classList.remove('on'), 90);
        playTone(isHead ? 1180 : 620, 0.06, 0.07, 'sine');
        mpSend('action', { act: 'hit', dmg: isHead ? w.dmg * 1.8 : w.dmg });
        spawnParticles(hits[0].point, 0xffd166, 5, 7);
      } else if (obj.userData.barrel) {
        const b = obj.userData.barrel; b.hp -= w.dmg;
        if (b.hp <= 0) { b.alive = false; b.mesh.visible = false; addFeed('💥 انفجار برميل!'); explodeAt(b.mesh.position, 9.5, 160); }
      } else {
        spawnParticles(hits[0].point, 0xd6c3a5, 4, 5);
      }
    }
  }
  updateHud();
  if (s.ammo === 0 && s.reserve > 0) setTimeout(startReload, 160);
}

/* ---------------- Collisions & Input ---------------- */
function resolveCol(pos) {
  const rad = 0.72;
  for (const c of colliders) {
    const dx = pos.x - c.x; const dz = pos.z - c.z;
    const ox = c.hw + rad - Math.abs(dx); const oz = c.hd + rad - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox < oz) pos.x += dx > 0 ? ox : -ox; else pos.z += dz > 0 ? oz : -oz; }
  }
  const d = Math.hypot(pos.x, pos.z);
  if (d > ARENA_R - 4) { pos.x *= (ARENA_R - 4) / d; pos.z *= (ARENA_R - 4) / d; }
}

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (mode !== 'play') return;
  if (e.code === 'Digit1') selectWeapon(0);
  if (e.code === 'Digit2') selectWeapon(1);
  if (e.code === 'Digit3') selectWeapon(2);
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyF') toggleAds();
  if (e.code === 'Space' && onGround) { velY = 7.4; onGround = false; }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function toggleAds(force) {
  ads = typeof force === 'boolean' ? force : !ads;
  document.getElementById('btn-ads').classList.toggle('on', ads);
  scopeEl.classList.toggle('on', ads && weaponIdx === 2);
  gunRig.visible = !(ads && weaponIdx === 2);
}

let draggingLook = false, lastMX = 0, lastMY = 0;
const lookZone = document.getElementById('look-zone');
lookZone.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  if (e.pointerType === 'mouse' && e.button === 2) { toggleAds(); return; }
  draggingLook = true; lastMX = e.clientX; lastMY = e.clientY;
  if (e.pointerType === 'mouse' && e.button === 0) { firing = true; shoot(); try { canvas.requestPointerLock?.(); } catch {} }
});
window.addEventListener('pointermove', (e) => {
  if (mode !== 'play') return;
  if (document.pointerLockElement === canvas) { yaw -= e.movementX * 0.0024; pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0024)); return; }
  if (!draggingLook) return;
  const sens = e.pointerType === 'touch' ? (ads ? 0.003 : 0.0055) : 0.004;
  yaw -= (e.clientX - lastMX) * sens;
  pitch = Math.max(-1.15, Math.min(1.15, pitch - (e.clientY - lastMY) * sens));
  lastMX = e.clientX; lastMY = e.clientY;
});
window.addEventListener('pointerup', () => { draggingLook = false; firing = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());

const movePad = document.getElementById('move-pad'); const moveKnob = document.getElementById('move-knob');
let stickPid = null, stickX = 0, stickY = 0;
function updateStick(cx, cy) {
  const r = movePad.getBoundingClientRect(); const maxR = r.width * 0.36;
  let dx = cx - (r.left + r.width / 2); let dy = cy - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy); if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
  stickX = dx / maxR; stickY = dy / maxR;
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
movePad.addEventListener('pointerdown', (e) => { e.stopPropagation(); stickPid = e.pointerId; movePad.setPointerCapture(e.pointerId); updateStick(e.clientX, e.clientY); });
movePad.addEventListener('pointermove', (e) => { if (e.pointerId === stickPid) updateStick(e.clientX, e.clientY); });
const endStick = (e) => { if (e.pointerId !== stickPid) return; stickPid = null; stickX = stickY = 0; moveKnob.style.transform = 'translate(-50%,-50%)'; };
movePad.addEventListener('pointerup', endStick); movePad.addEventListener('pointercancel', endStick);

const fireBtn = document.getElementById('btn-fire');
fireBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); firing = true; fireBtn.classList.add('on'); shoot(); });
window.addEventListener('pointerup', () => { firing = false; fireBtn.classList.remove('on'); });
window.addEventListener('pointercancel', () => { firing = false; fireBtn.classList.remove('on'); });

document.getElementById('btn-nade').addEventListener('click', (e) => { e.stopPropagation(); throwGrenade(); });
document.getElementById('btn-ads').addEventListener('click', (e) => { e.stopPropagation(); toggleAds(); });
document.getElementById('btn-reload').addEventListener('click', (e) => { e.stopPropagation(); startReload(); });
document.getElementById('btn-jump').addEventListener('click', (e) => { e.stopPropagation(); if (onGround && mode === 'play') { velY = 7.4; onGround = false; } });
document.querySelectorAll('.wpn-btn').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); selectWeapon(Number(b.dataset.w)); }));
document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.mode-btn').forEach((x) => x.classList.remove('active'));
  b.classList.add('active'); gameMode = b.dataset.mode;
  document.getElementById('btn-mode').textContent = gameMode === 'pvp' ? '⚔️ 1v1' : '🤝 تعاوني';
}));
document.getElementById('btn-mode').addEventListener('click', () => {
  gameMode = gameMode === 'coop' ? 'pvp' : 'coop';
  document.getElementById('btn-mode').textContent = gameMode === 'pvp' ? '⚔️ 1v1' : '🤝 تعاوني';
  startWave(1);
});

function exitGame() {
  try { document.exitPointerLock?.(); } catch {}
  cleanup();
  try { if (window.parent && window.parent !== window) { window.parent.postMessage({ xl7: 'game-close' }, '*'); return; } } catch {}
  window.history.back();
}
['btn-exit', 'btn-start-exit', 'btn-over-exit'].forEach((id) => document.getElementById(id).addEventListener('click', exitGame));
document.getElementById('btn-sound').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  document.getElementById('btn-sound').textContent = soundEnabled ? '🔊' : '🔇';
  if (soundEnabled) initAudio();
});
document.getElementById('btn-play').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', startGame);

/* ---------------- Radar ---------------- */
function drawRadar() {
  const w = radarCanvas.width; const cx = w / 2; const sc = 1.05;
  radarCtx.clearRect(0, 0, w, w);
  radarCtx.fillStyle = 'rgba(18,14,10,0.9)'; radarCtx.fillRect(0, 0, w, w);
  const cos = Math.cos(yaw); const sin = Math.sin(yaw);
  const toR = (wx, wz) => [cx + ((wx - playerPos.x) * cos - (wz - playerPos.z) * sin) * sc, cx + ((wx - playerPos.x) * sin + (wz - playerPos.z) * cos) * sc];
  radarCtx.fillStyle = 'rgba(148,163,184,0.32)';
  colliders.forEach((c) => { const [rx, ry] = toR(c.x, c.z); radarCtx.fillRect(rx - 3, ry - 3, 6, 6); });
  radarCtx.fillStyle = '#22c55e';
  pickups.forEach((p) => { const [rx, ry] = toR(p.mesh.position.x, p.mesh.position.z); radarCtx.fillRect(rx - 2, ry - 2, 4, 4); });
  if (peerState.connected && peerRig && peerRig.group.visible) {
    const [rx, ry] = toR(peerRig.group.position.x, peerRig.group.position.z);
    radarCtx.fillStyle = gameMode === 'pvp' ? '#f97316' : '#38bdf8';
    radarCtx.beginPath(); radarCtx.arc(rx, ry, 4, 0, Math.PI * 2); radarCtx.fill();
  }
  radarCtx.fillStyle = '#ef4444';
  enemies.forEach((e) => {
    if (e.dead) return;
    const [rx, ry] = toR(e.group.position.x, e.group.position.z);
    radarCtx.beginPath(); radarCtx.arc(rx, ry, e.isBoss ? 4 : 2.8, 0, Math.PI * 2); radarCtx.fill();
  });
  radarCtx.fillStyle = '#fde68a';
  radarCtx.beginPath(); radarCtx.moveTo(cx, cx - 5); radarCtx.lineTo(cx - 4, cx + 4); radarCtx.lineTo(cx + 4, cx + 4); radarCtx.closePath(); radarCtx.fill();
}

/* ---------------- Loop ---------------- */
let disposed = false, rafId = 0, timerId = 0, lastTime = performance.now();
function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') { timerId = setTimeout(cb, 90); return; }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  const poll = () => {
    if (disposed) { try { gl.deleteSync(sync); } catch {} return; }
    const st = gl.clientWaitSync(sync, 0, 0);
    if (st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED) { gl.deleteSync(sync); timerId = setTimeout(cb, 80); }
    else if (st === gl.WAIT_FAILED) { gl.deleteSync(sync); timerId = setTimeout(cb, 90); }
    else timerId = setTimeout(poll, 16);
  };
  poll();
}

function tick() {
  if (disposed) return;
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  dust.rotation.y += dt * 0.015;

  if (peerState.connected && peerRig) {
    peerRig.group.position.lerp(peerState.targetPos, Math.min(1, dt * 10));
    peerRig.group.rotation.y = peerState.targetYaw;
    peerRig.hpBg.lookAt(camera.position);
  }

  if (mode === 'start') {
    const a = now * 0.00024;
    camera.position.set(Math.sin(a) * 28, 9, Math.cos(a) * 28);
    camera.lookAt(0, 2, -6);
    gunRig.visible = false;
  } else if (mode === 'play') {
    gunRig.visible = !(ads && weaponIdx === 2);
    let ix = stickX, iy = stickY;
    if (keys.KeyW || keys.ArrowUp) iy -= 1;
    if (keys.KeyS || keys.ArrowDown) iy += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    fwdVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
    moveVec.set(0, 0, 0).addScaledVector(fwdVec, -iy).addScaledVector(rightVec, ix);
    playerPos.addScaledVector(moveVec, (ads ? 4.5 : 8.5) * dt);
    resolveCol(playerPos);

    velY -= 20 * dt; playerPos.y += velY * dt;
    if (playerPos.y <= 1.72) { playerPos.y = 1.72; velY = 0; onGround = true; }
    camera.position.copy(playerPos);
    camera.rotation.y = yaw; camera.rotation.x = pitch;

    const targetFov = ads ? WEAPONS[weaponIdx].zoomFov : 72;
    if (Math.abs(camera.fov - targetFov) > 0.1) { camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }

    if (mag > 0.1 && onGround) walkPhase += dt * 9.5;
    recoilOff = Math.max(0, recoilOff - dt * 0.65);
    const rTilt = reloadT > 0 ? Math.sin((reloadT / WEAPONS[weaponIdx].reloadTime) * Math.PI) * 0.72 : 0;
    gunRig.position.set(ads ? 0 : 0.28 + Math.sin(walkPhase) * 0.012, ads ? -0.17 : -0.24 + Math.abs(Math.cos(walkPhase)) * 0.01 - rTilt * 0.12, -0.45 + recoilOff);
    gunRig.rotation.x = rTilt * 0.8 + recoilOff * 1.4;

    if (flashT > 0) { flashT -= dt; if (flashT <= 0) { muzzleFlash.visible = false; flashLight.intensity = 0; } }
    if (fireCd > 0) fireCd -= dt;
    if (reloadT > 0) {
      reloadT -= dt;
      if (reloadT <= 0) {
        const w = WEAPONS[weaponIdx]; const s = wState[weaponIdx];
        const take = Math.min(w.mag - s.ammo, s.reserve); s.ammo += take; s.reserve -= take; updateHud();
      }
    }
    if (firing && WEAPONS[weaponIdx].auto) shoot();

    // Broadcast player position to friend live
    mpSendTimer -= dt;
    if (mpSendTimer <= 0) {
      mpSendTimer = 0.075;
      mpSend('state', { x: playerPos.x, z: playerPos.z, yaw: yaw + Math.PI, hp });
    }

    // Co-op wave spawning
    if (gameMode === 'coop') {
      if (toSpawn > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) { createEnemy(wave); toSpawn -= 1; spawnTimer = Math.max(0.65, 1.75 - wave * 0.12); }
      } else if (enemies.every((e) => e.dead)) {
        if (wavePause <= 0) {
          wavePause = 2.6; hp = Math.min(100, hp + 25); nadeCount = Math.min(5, nadeCount + 1);
          document.getElementById('nade-n').textContent = String(nadeCount);
          showBanner(`✅ خلصت الموجة ${wave}!`); playTone(523, 0.14, 0.09, 'triangle', 784); updateHud();
        } else { wavePause -= dt; if (wavePause <= 0) startWave(wave + 1); }
      }
    }

    // Enemy AI
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) { e.deathT += dt; e.group.rotation.x = Math.min(Math.PI / 2, e.deathT * 3.8); e.hpBg.visible = false; if (e.deathT > 2.2) { scene.remove(e.group); enemies.splice(i, 1); } continue; }
      tmpVec.subVectors(playerPos, e.group.position);
      const dist = Math.hypot(tmpVec.x, tmpVec.z);
      e.group.rotation.y = Math.atan2(tmpVec.x, tmpVec.z);
      e.hpBg.lookAt(camera.position);
      if (dist > 12) {
        e.group.position.x += (tmpVec.x / dist) * e.speed * dt;
        e.group.position.z += (tmpVec.z / dist) * e.speed * dt;
        const sw = Math.sin(now * 0.0085 + e.phase) * 0.5;
        e.legL.rotation.x = sw; e.legR.rotation.x = -sw;
      } else { e.legL.rotation.x = 0; e.legR.rotation.x = 0; }
      e.shootCd -= dt;
      if (e.shootCd <= 0 && dist < 44) {
        e.shootCd = Math.max(0.8, 2.2 - wave * 0.1) + Math.random() * 0.8;
        const hit = Math.random() < Math.max(0.2, 0.48 - wave * 0.02);
        const startP = e.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        const endP = hit ? playerPos.clone() : playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
        spawnTracer(startP, endP, 0xff5252); playNoise(0.08, 0.05, 1100);
        if (hit) applyPlayerDamage(e.isBoss ? 14 : (7 + Math.min(8, wave)));
      }
    }

    // Grenades physics
    for (let i = grenades.length - 1; i >= 0; i--) {
      const gr = grenades[i]; gr.fuse -= dt;
      gr.vel.y -= 20 * dt;
      gr.mesh.position.addScaledVector(gr.vel, dt);
      if (gr.mesh.position.y < 0.25) { gr.mesh.position.y = 0.25; gr.vel.y *= -0.4; gr.vel.x *= 0.7; gr.vel.z *= 0.7; }
      if (gr.fuse <= 0) { explodeAt(gr.mesh.position.clone(), 10.5, 180); scene.remove(gr.mesh); grenades.splice(i, 1); }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i]; p.life -= dt; p.mesh.rotation.y += dt * 2.2;
      if (p.life <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); continue; }
      if (Math.hypot(p.mesh.position.x - playerPos.x, p.mesh.position.z - playerPos.z) < 2.2) {
        if (p.type === 'med') { hp = Math.min(100, hp + 40); addFeed('❤️ +40 صحة'); }
        else if (p.type === 'shield') { shield = Math.min(100, shield + 50); addFeed('🛡️ +50 درع'); }
        else { WEAPONS.forEach((w, wi) => { wState[wi].reserve = Math.min(w.reserveMax, wState[wi].reserve + w.mag); }); addFeed('📦 +ذخيرة'); }
        playTone(660, 0.1, 0.08, 'sine', 990); scene.remove(p.mesh); pickups.splice(i, 1); updateHud();
      }
    }

    if (hp <= 0) {
      mode = 'over'; firing = false; toggleAds(false); try { document.exitPointerLock?.(); } catch {}
      overSummary.textContent = `الموجة: ${wave} · القتلى: ${kills} · السكور: ${score}`;
      overlayOver.classList.remove('hidden');
    }
    drawRadar();
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); continue; }
    p.m.position.addScaledVector(p.v, dt); p.v.y -= 18 * dt; p.m.scale.setScalar(Math.max(0.05, p.life * 1.4));
  }

  renderer.render(scene, camera);
  if (isSoftwareGl) afterDraw(tick); else rafId = requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

function cleanup() {
  if (disposed) return; disposed = true; cancelAnimationFrame(rafId); clearTimeout(timerId);
  try { if (actx) actx.close(); } catch {}
  try {
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose()); else o.material.dispose(); } });
    envRT.dispose(); pmrem.dispose(); renderer.dispose();
  } catch {}
}
window.addEventListener('beforeunload', cleanup);
tick();
