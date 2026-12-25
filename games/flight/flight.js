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
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = !isSoftwareGl;
if (renderer.shadowMap.enabled) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/* ---------------- Scene & mandatory RoomEnvironment IBL ---------------- */
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.fog = new THREE.FogExp2(0x9bc4e6, 0.00058);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.6, 3600);

/* ---------------- Procedural textures (zero external 404s) ---------------- */
function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d4f7a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 14 + Math.random() * 34;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,200,240,0.12)' : 'rgba(6,44,72,0.2)';
    ctx.fillRect(x, y, w, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeRunwayTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2e343c';
  ctx.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 2000; i++) {
    const v = 38 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2);
  }
  // Edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(14, 0, 6, 1024);
  ctx.fillRect(236, 0, 6, 1024);
  // Center dashes
  for (let y = 36; y < 988; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }
  // Threshold piano keys
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(34 + i * 32, 18, 16, 46);
    ctx.fillRect(34 + i * 32, 960, 16, 46);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeIslandTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e7a41';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.4 ? 'rgba(92,138,62,0.22)' : 'rgba(54,88,42,0.24)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------------- Sky dome & moods ---------------- */
const SKY_MOODS = [
  {
    id: 'day',
    label: '☀️ نهار',
    top: 0x1d68b8,
    horizon: 0xaad4f5,
    fog: 0x9cc8eb,
    sunColor: 0xfff3d4,
    sunInt: 2.6,
    sunPos: new THREE.Vector3(380, 460, 260),
    hemiSky: 0x8fd0ff,
    hemiGnd: 0x3b6345,
    hemiInt: 0.9,
    exposure: 1.08,
    water: 0x1678ad
  },
  {
    id: 'sunset',
    label: '🌅 غروب',
    top: 0x262357,
    horizon: 0xff8d5c,
    fog: 0xd97d64,
    sunColor: 0xffaa66,
    sunInt: 2.4,
    sunPos: new THREE.Vector3(-420, 120, -340),
    hemiSky: 0xff9f73,
    hemiGnd: 0x33283d,
    hemiInt: 0.85,
    exposure: 1.05,
    water: 0x1f4969
  },
  {
    id: 'night',
    label: '🌙 ليل',
    top: 0x050a18,
    horizon: 0x152b4a,
    fog: 0x11243d,
    sunColor: 0x9cc7ff,
    sunInt: 1.2,
    sunPos: new THREE.Vector3(240, 320, -260),
    hemiSky: 0x355c8e,
    hemiGnd: 0x101824,
    hemiInt: 0.72,
    exposure: 1.15,
    water: 0x091d32
  }
];
let moodIdx = 0;

const skyGeo = new THREE.SphereGeometry(2800, 28, 18);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(SKY_MOODS[0].top) },
    bottomColor: { value: new THREE.Color(SKY_MOODS[0].horizon) },
    sunDir: { value: SKY_MOODS[0].sunPos.clone().normalize() },
    sunColor: { value: new THREE.Color(SKY_MOODS[0].sunColor) }
  },
  vertexShader: `
    varying vec3 vWorld;
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform vec3 sunDir;
    uniform vec3 sunColor;
    varying vec3 vWorld;
    void main(){
      vec3 dir = normalize(vWorld);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(bottomColor, topColor, pow(h, 0.58));
      float s = max(dot(dir, sunDir), 0.0);
      col += sunColor * (pow(s, 36.0) * 0.45 + pow(s, 320.0) * 1.1);
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
const skyMesh = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyMesh);

const hemiLight = new THREE.HemisphereLight(0x8fd0ff, 0x3b6345, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff3d4, 2.6);
sunLight.position.copy(SKY_MOODS[0].sunPos);
if (renderer.shadowMap.enabled) {
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 60;
  sunLight.shadow.camera.far = 900;
  const d = 140;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
}
scene.add(sunLight);
scene.add(sunLight.target);

/* ---------------- Archipelago terrain ---------------- */
const ISLANDS = [
  { x: 0, z: 0, r: 195, h: 11, flat: 72 },       // Main airport island
  { x: -340, z: -420, r: 165, h: 92, flat: 0 },  // NW peak
  { x: 370, z: -560, r: 190, h: 118, flat: 0 },  // NE tall mountain
  { x: -510, z: 160, r: 140, h: 70, flat: 0 },   // West ridge
  { x: 460, z: 240, r: 155, h: 78, flat: 0 },    // East island
  { x: -60, z: -900, r: 210, h: 132, flat: 0 },  // North volcano
  { x: 25, z: 640, r: 150, h: 66, flat: 0 },     // South island
  { x: -580, z: -720, r: 145, h: 84, flat: 0 },  // Far NW
  { x: 640, z: -180, r: 135, h: 62, flat: 0 }    // Far East
];

function terrainHeight(x, z) {
  let maxH = -6;
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    const dist = Math.hypot(dx, dz);
    if (dist > isl.r * 1.15) continue;
    let h;
    if (isl.flat > 0 && dist < isl.flat) {
      h = isl.h;
    } else if (isl.flat > 0) {
      const t = Math.max(0, Math.min(1, 1 - (dist - isl.flat) / (isl.r - isl.flat)));
      h = isl.h * (t * t * (3 - 2 * t));
    } else {
      const t = Math.max(0, Math.min(1, 1 - dist / isl.r));
      const ridge = 1 + 0.22 * Math.sin(x * 0.032) * Math.cos(z * 0.028) + 0.1 * Math.sin((x + z) * 0.06);
      h = isl.h * Math.pow(t, 1.55) * ridge;
    }
    if (h > maxH) maxH = h;
  }
  return maxH;
}

const waterTex = makeWaterTexture();
const waterMat = new THREE.MeshStandardMaterial({
  map: waterTex,
  color: SKY_MOODS[0].water,
  roughness: 0.24,
  metalness: 0.18
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(5600, 5600), waterMat);
water.rotation.x = -Math.PI / 2;
water.receiveShadow = true;
scene.add(water);

const islandTex = makeIslandTexture();
const terrainMat = new THREE.MeshStandardMaterial({
  map: islandTex,
  vertexColors: true,
  roughness: 0.9,
  metalness: 0.02
});

function buildIslandMesh(isl) {
  const seg = isl.flat > 0 ? 36 : 30;
  const size = isl.r * 2.3;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const wx = isl.x + pos.getX(i);
    const wz = isl.z + pos.getZ(i);
    const h = terrainHeight(wx, wz);
    pos.setY(i, h);
    if (h < 3.5) c.setHex(0xd4ba83);       // sandy beach
    else if (h < 42) c.setHex(0x4f8c43);   // lush grass
    else if (h < 92) c.setHex(0x6e7068);   // mountain rock
    else c.setHex(0xe8eef5);               // snow peak
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, terrainMat);
  mesh.position.set(isl.x, 0, isl.z);
  mesh.receiveShadow = true;
  mesh.castShadow = isl.flat === 0;
  scene.add(mesh);
  return mesh;
}
ISLANDS.forEach(buildIslandMesh);

/* ---------------- Airport Runway & Buildings (flush on Main Island y=11) ---------------- */
const RUNWAY_Y = 11.2;
const runwayMat = new THREE.MeshStandardMaterial({
  map: makeRunwayTexture(),
  roughness: 0.85,
  metalness: 0.05
});
const runway = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 132), runwayMat);
runway.position.set(0, RUNWAY_Y - 0.12, 0);
runway.receiveShadow = true;
scene.add(runway);

// Runway edge lights
const rwLightMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
const rwLightGeo = new THREE.SphereGeometry(0.42, 6, 6);
const rwLights = new THREE.InstancedMesh(rwLightGeo, rwLightMat, 24);
const dummy = new THREE.Object3D();
let li = 0;
for (let z = -60; z <= 60; z += 10.9) {
  dummy.position.set(-12.5, RUNWAY_Y + 0.3, z);
  dummy.updateMatrix();
  rwLights.setMatrixAt(li++, dummy.matrix);
  dummy.position.set(12.5, RUNWAY_Y + 0.3, z);
  dummy.updateMatrix();
  rwLights.setMatrixAt(li++, dummy.matrix);
}
rwLights.computeBoundingSphere();
scene.add(rwLights);

// Control Tower (composite group)
const tower = new THREE.Group();
const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.82, metalness: 0.05 });
const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f2744, roughness: 0.15, metalness: 0.8 });
const accentRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.15 });
const towerBase = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 8), concreteMat);
towerBase.position.y = 11;
towerBase.castShadow = true;
tower.add(towerBase);
const towerDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.2, 3.6, 8), darkGlassMat);
towerDeck.position.y = 23.8;
tower.add(towerDeck);
const towerRoof = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 7.6, 1.4, 8), concreteMat);
towerRoof.position.y = 26.2;
tower.add(towerRoof);
const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 11, 6), accentRedMat);
antenna.position.y = 32;
tower.add(antenna);
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
beacon.position.y = 37.8;
tower.add(beacon);
tower.position.set(32, RUNWAY_Y - 0.1, -18);
scene.add(tower);

// Hangar
const hangar = new THREE.Group();
const hBody = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 28), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6, metalness: 0.35 }));
hBody.position.y = 5;
hBody.castShadow = true;
hangar.add(hBody);
const hRoof = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.4, 28.4, 12, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.45, metalness: 0.5 }));
hRoof.rotation.z = Math.PI / 2;
hRoof.rotation.y = Math.PI / 2;
hRoof.position.y = 10;
hangar.add(hRoof);
hangar.position.set(-34, RUNWAY_Y - 0.1, 10);
scene.add(hangar);

/* ---------------- Instanced Trees, Boulders, Clouds ---------------- */
function scatterProps() {
  const treeMatrices = [];
  const trunkMatrices = [];
  const rockMatrices = [];
  for (let i = 0; i < 600; i++) {
    const isl = ISLANDS[i % ISLANDS.length];
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * isl.r * 0.85;
    const x = isl.x + Math.cos(ang) * rad;
    const z = isl.z + Math.sin(ang) * rad;
    if (isl.flat > 0 && Math.abs(x) < 52 && Math.abs(z) < 78) continue;
    const y = terrainHeight(x, z);
    if (y < 5 || y > 62) continue;
    const s = 0.75 + Math.random() * 0.9;
    dummy.position.set(x, y + 2.2 * s, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkMatrices.push(dummy.matrix.clone());

    dummy.position.set(x, y + 6.8 * s, z);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeMatrices.push(dummy.matrix.clone());

    if (Math.random() < 0.32) {
      const rs = 1.2 + Math.random() * 2.8;
      dummy.position.set(x + (Math.random() - 0.5) * 14, y + rs * 0.3, z + (Math.random() - 0.5) * 14);
      dummy.scale.set(rs, rs * 0.7, rs * 0.9);
      dummy.rotation.set(Math.random(), Math.random(), Math.random());
      dummy.updateMatrix();
      rockMatrices.push(dummy.matrix.clone());
    }
  }
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.45, 0.7, 4.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.95 }),
    trunkMatrices.length
  );
  trunkMatrices.forEach((m, i) => trunks.setMatrixAt(i, m));
  trunks.computeBoundingSphere();
  scene.add(trunks);

  const crowns = new THREE.InstancedMesh(
    new THREE.ConeGeometry(3.4, 9.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x2a6633, roughness: 0.86 }),
    treeMatrices.length
  );
  treeMatrices.forEach((m, i) => crowns.setMatrixAt(i, m));
  crowns.computeBoundingSphere();
  scene.add(crowns);

  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.4, 0),
    new THREE.MeshStandardMaterial({ color: 0x7a7d79, roughness: 0.92 }),
    rockMatrices.length
  );
  rockMatrices.forEach((m, i) => rocks.setMatrixAt(i, m));
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // Volumetric cloud puffs (InstancedMesh)
  const cloudPuffs = [];
  for (let i = 0; i < 42; i++) {
    const cx = (Math.random() - 0.5) * 2000;
    const cy = 175 + Math.random() * 140;
    const cz = (Math.random() - 0.5) * 2000;
    const count = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < count; k++) {
      dummy.position.set(cx + (Math.random() - 0.5) * 34, cy + (Math.random() - 0.5) * 9, cz + (Math.random() - 0.5) * 28);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      const sx = 12 + Math.random() * 14;
      dummy.scale.set(sx, sx * 0.48, sx * 0.8);
      dummy.updateMatrix();
      cloudPuffs.push(dummy.matrix.clone());
    }
  }
  const clouds = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }),
    cloudPuffs.length
  );
  cloudPuffs.forEach((m, i) => clouds.setMatrixAt(i, m));
  clouds.computeBoundingSphere();
  scene.add(clouds);
}
scatterProps();

/* ---------------- Composite Fighter / Stunt Jet ---------------- */
const plane = new THREE.Group();
const jetBodyMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.28, metalness: 0.62 });
const jetAccentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.34, metalness: 0.48 });
const jetDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.72 });
const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f2540, roughness: 0.12, metalness: 0.88 });
const burnerMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 0.85 });

// Fuselage (oriented facing -Z)
const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 7.2, 12), jetBodyMat);
fuselage.rotation.x = Math.PI / 2;
fuselage.castShadow = true;
plane.add(fuselage);

// Nose cone
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.8, 12), jetDarkMat);
nose.rotation.x = -Math.PI / 2;
nose.position.z = -5.0;
plane.add(nose);

// Cockpit canopy
const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), canopyMat);
canopy.scale.set(0.85, 0.72, 2.25);
canopy.position.set(0, 0.56, -1.6);
plane.add(canopy);

// Swept main wings
const wingShape = new THREE.Shape();
wingShape.moveTo(0, -1.5);
wingShape.lineTo(5.6, 1.4);
wingShape.lineTo(5.6, 2.35);
wingShape.lineTo(0, 1.85);
wingShape.closePath();
const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: false });
wingGeo.rotateX(Math.PI / 2);

const wingR = new THREE.Mesh(wingGeo, jetBodyMat);
wingR.position.set(0.5, -0.04, 0.2);
wingR.castShadow = true;
plane.add(wingR);

const wingL = new THREE.Mesh(wingGeo, jetBodyMat);
wingL.scale.x = -1;
wingL.position.set(-0.5, -0.04, 0.2);
wingL.castShadow = true;
plane.add(wingL);

// Blue wing stripes
const stripeGeo = new THREE.BoxGeometry(2.6, 0.2, 0.55);
const stripeR = new THREE.Mesh(stripeGeo, jetAccentMat);
stripeR.position.set(3.2, 0.02, 1.0);
stripeR.rotation.y = -0.35;
plane.add(stripeR);
const stripeL = new THREE.Mesh(stripeGeo, jetAccentMat);
stripeL.position.set(-3.2, 0.02, 1.0);
stripeL.rotation.y = 0.35;
plane.add(stripeL);

// Horizontal tailplanes
const hTailGeo = new THREE.BoxGeometry(4.4, 0.13, 1.4);
const hTail = new THREE.Mesh(hTailGeo, jetAccentMat);
hTail.position.set(0, 0.08, 3.1);
plane.add(hTail);

// Twin canted vertical fins
const finGeo = new THREE.BoxGeometry(0.14, 1.65, 1.55);
const finR = new THREE.Mesh(finGeo, jetAccentMat);
finR.position.set(1.15, 0.92, 3.05);
finR.rotation.z = -0.24;
plane.add(finR);
const finL = new THREE.Mesh(finGeo, jetAccentMat);
finL.position.set(-1.15, 0.92, 3.05);
finL.rotation.z = 0.24;
plane.add(finL);

// Twin engines & afterburners
const burners = [];
[-0.65, 0.65].forEach((ex) => {
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.2, 10), jetDarkMat);
  pod.rotation.x = Math.PI / 2;
  pod.position.set(ex, -0.25, 2.9);
  plane.add(pod);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.6, 8), burnerMat);
  flame.rotation.x = Math.PI / 2;
  flame.position.set(ex, -0.25, 5.2);
  plane.add(flame);
  burners.push(flame);
});

// Wingtip navigation lights
const navR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
navR.position.set(6.0, 0.02, 2.05);
plane.add(navR);
const navL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
navL.position.set(-6.0, 0.02, 2.05);
plane.add(navL);

scene.add(plane);

/* ---------------- Checkpoint Rings & Floating Balloons ---------------- */
const ringGroup = new THREE.Group();
scene.add(ringGroup);

const RING_POINTS = [
  [0, 56, -180],
  [-110, 74, -340],
  [-260, 124, -470],
  [-60, 118, -680],
  [210, 136, -590],
  [380, 148, -360],
  [440, 106, -40],
  [310, 90, 260],
  [80, 82, 460],
  [-190, 94, 380],
  [-360, 108, 120],
  [-200, 76, -90]
];

const ringMatActive = new THREE.MeshStandardMaterial({
  color: 0xffd166,
  emissive: 0xff9f1c,
  emissiveIntensity: 0.75,
  roughness: 0.25,
  metalness: 0.7
});
const ringMatIdle = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0284c7,
  emissiveIntensity: 0.22,
  roughness: 0.4,
  metalness: 0.4,
  transparent: true,
  opacity: 0.52
});
const ringGeo = new THREE.TorusGeometry(18, 1.35, 10, 28);
const rings = RING_POINTS.map((p, idx) => {
  const mesh = new THREE.Mesh(ringGeo, idx === 0 ? ringMatActive : ringMatIdle);
  mesh.position.set(p[0], p[1], p[2]);
  const next = RING_POINTS[(idx + 1) % RING_POINTS.length];
  mesh.lookAt(next[0], next[1], next[2]);
  ringGroup.add(mesh);
  return { mesh, pos: new THREE.Vector3(p[0], p[1], p[2]) };
});

let activeRing = 0;

// Floating balloons
const balloonMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35, metalness: 0.1 });
const basketMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
const balloons = [];
for (let i = 0; i < 14; i++) {
  const ang = (i / 14) * Math.PI * 2;
  const dist = 230 + (i % 3) * 145;
  const bx = Math.cos(ang) * dist;
  const bz = Math.sin(ang) * dist;
  const by = Math.max(terrainHeight(bx, bz), 0) + 52 + (i % 4) * 24;
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(7.2, 12, 10), balloonMat);
  sphere.scale.y = 1.15;
  g.add(sphere);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), basketMat);
  basket.position.y = -10.5;
  g.add(basket);
  g.position.set(bx, by, bz);
  scene.add(g);
  balloons.push({ group: g, baseY: by, phase: i * 0.9, alive: true, respawn: 0 });
}

/* ---------------- Spark particles on ring/balloon hit ---------------- */
const sparks = [];
const sparkGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
function spawnBurst(pos, colorHex, count) {
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(sparkGeo, mat);
    m.position.copy(pos);
    const v = new THREE.Vector3(
      (Math.random() - 0.5) * 60,
      (Math.random() - 0.2) * 50,
      (Math.random() - 0.5) * 60
    );
    scene.add(m);
    sparks.push({ m, v, life: 0.9 });
  }
}

/* ---------------- Web Audio procedural jet engine & SFX ---------------- */
let actx = null;
let engOsc = null;
let engGain = null;
function initAudio() {
  if (!soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!actx) {
      actx = new Ctx();
      engOsc = actx.createOscillator();
      engGain = actx.createGain();
      const filter = actx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      engOsc.type = 'sawtooth';
      engOsc.frequency.value = 72;
      engGain.gain.value = 0.0;
      engOsc.connect(filter);
      filter.connect(engGain);
      engGain.connect(actx.destination);
      engOsc.start();
    }
    if (actx.state === 'suspended') actx.resume();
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

/* ---------------- State & Controls ---------------- */
let mode = 'start'; // start | play | crash
let score = 0;
let ringsPassed = 0;
let best = 0;
try { best = Number(localStorage.getItem('xl7.flight.best') || 0); } catch {}
let boostFuel = 100;
let boosting = false;
let camMode = 0; // 0 chase | 1 cockpit | 2 orbit
const CAM_NAMES = ['🎥 تتبع', '🧑‍✈️ قمرة', '🛰 مداري'];

const planePos = new THREE.Vector3(0, 44, 42);
const planeQuat = new THREE.Quaternion();
let speed = 58;
let throttle = 0.68;
let pitchInput = 0;
let rollInput = 0;
let stickX = 0;
let stickY = 0;
let orbitAngle = 0;
let warningTimer = 0;

// Reusable math objects (zero allocations per frame)
const fwd = new THREE.Vector3();
const upVec = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const camLook = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const axisX = new THREE.Vector3(1, 0, 0);
const axisY = new THREE.Vector3(0, 1, 0);
const axisZ = new THREE.Vector3(0, 0, 1);

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyC' && mode === 'play') cycleCam();
  if (e.code === 'KeyR' && mode !== 'start') resetFlight();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

/* ---------------- DOM elements ---------------- */
const hudScore = document.getElementById('hud-score');
const hudRings = document.getElementById('hud-rings');
const hudBest = document.getElementById('hud-best');
const hudSpd = document.getElementById('hud-spd');
const hudAlt = document.getElementById('hud-alt');
const hudHdg = document.getElementById('hud-hdg');
const thrSlider = document.getElementById('thr');
const thrVal = document.getElementById('thr-val');
const boostFill = document.getElementById('boost-fill');
const warnEl = document.getElementById('warn');
const toastEl = document.getElementById('toast');
const overlayStart = document.getElementById('overlay-start');
const overlayCrash = document.getElementById('overlay-crash');
const crashSummary = document.getElementById('crash-summary');
hudBest.textContent = String(best);

let toastTimeout = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toastEl.classList.remove('show'), 1400);
}

function exitGame() {
  cleanup();
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ xl7: 'game-close' }, '*');
      return;
    }
  } catch {}
  window.history.back();
}

function applyMood(idx) {
  const m = SKY_MOODS[idx];
  skyMat.uniforms.topColor.value.setHex(m.top);
  skyMat.uniforms.bottomColor.value.setHex(m.horizon);
  skyMat.uniforms.sunDir.value.copy(m.sunPos).normalize();
  skyMat.uniforms.sunColor.value.setHex(m.sunColor);
  scene.fog.color.setHex(m.fog);
  sunLight.color.setHex(m.sunColor);
  sunLight.intensity = m.sunInt;
  sunLight.position.copy(m.sunPos);
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGnd);
  hemiLight.intensity = m.hemiInt;
  waterMat.color.setHex(m.water);
  renderer.toneMappingExposure = m.exposure;
  document.getElementById('btn-sky').textContent = m.label;
}

function cycleCam() {
  camMode = (camMode + 1) % 3;
  document.getElementById('btn-cam').textContent = CAM_NAMES[camMode];
}

function resetFlight() {
  planePos.set(0, 44, 42);
  planeQuat.identity();
  speed = 58;
  throttle = 0.68;
  thrSlider.value = '68';
  thrVal.textContent = '68%';
  boostFuel = 100;
  boosting = false;
  score = 0;
  ringsPassed = 0;
  activeRing = 0;
  rings.forEach((r, idx) => {
    r.mesh.material = idx === 0 ? ringMatActive : ringMatIdle;
  });
  hudScore.textContent = '0';
  hudRings.textContent = '0';
  overlayCrash.classList.add('hidden');
  mode = 'play';
  initAudio();
  showToast('✈️ انطلق!');
}

/* ---------------- Touch Joystick ---------------- */
const stick = document.getElementById('stick');
const knob = document.getElementById('stick-knob');
let stickPid = null;

function updateStick(clientX, clientY) {
  const rect = stick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stickX = dx / maxR;
  stickY = dy / maxR;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

stick.addEventListener('pointerdown', (e) => {
  stickPid = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  updateStick(e.clientX, e.clientY);
});
stick.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPid) return;
  updateStick(e.clientX, e.clientY);
});
function releaseStick(e) {
  if (e.pointerId !== stickPid) return;
  stickPid = null;
  stickX = 0;
  stickY = 0;
  knob.style.transform = 'translate(-50%,-50%)';
}
stick.addEventListener('pointerup', releaseStick);
stick.addEventListener('pointercancel', releaseStick);

thrSlider.addEventListener('input', () => {
  throttle = Number(thrSlider.value) / 100;
  thrVal.textContent = `${thrSlider.value}%`;
});

const boostBtn = document.getElementById('btn-boost');
boostBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); boosting = true; boostBtn.classList.add('on'); });
window.addEventListener('pointerup', () => { boosting = false; boostBtn.classList.remove('on'); });
window.addEventListener('pointercancel', () => { boosting = false; boostBtn.classList.remove('on'); });

document.getElementById('btn-sky').addEventListener('click', () => {
  moodIdx = (moodIdx + 1) % SKY_MOODS.length;
  applyMood(moodIdx);
});
document.getElementById('btn-cam').addEventListener('click', cycleCam);
document.getElementById('btn-reset').addEventListener('click', resetFlight);
document.getElementById('btn-exit').addEventListener('click', exitGame);
document.getElementById('btn-start-exit').addEventListener('click', exitGame);
document.getElementById('btn-crash-exit').addEventListener('click', exitGame);
document.getElementById('btn-sound').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  document.getElementById('btn-sound').textContent = soundEnabled ? '🔊' : '🔇';
  if (!soundEnabled && engGain && actx) engGain.gain.setTargetAtTime(0, actx.currentTime, 0.08);
  else initAudio();
});
document.getElementById('btn-sound').textContent = soundEnabled ? '🔊' : '🔇';

document.getElementById('btn-play').addEventListener('click', () => {
  overlayStart.classList.add('hidden');
  resetFlight();
});
document.getElementById('btn-respawn').addEventListener('click', resetFlight);

/* ---------------- Radar minimap ---------------- */
function drawRadar() {
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = 0.042;
  radarCtx.clearRect(0, 0, w, h);
  radarCtx.fillStyle = 'rgba(6, 18, 32, 0.85)';
  radarCtx.fillRect(0, 0, w, h);

  // Subtle range circles
  radarCtx.strokeStyle = 'rgba(125,211,252,0.18)';
  radarCtx.lineWidth = 1;
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, w * 0.25, 0, Math.PI * 2);
  radarCtx.stroke();

  // Compute plane heading for radar rotation
  fwd.set(0, 0, -1).applyQuaternion(planeQuat);
  const hdg = Math.atan2(fwd.x, -fwd.z);
  const cos = Math.cos(hdg);
  const sin = Math.sin(hdg);

  function toRadar(wx, wz) {
    const dx = wx - planePos.x;
    const dz = wz - planePos.z;
    const rx = dx * cos + dz * sin;
    const rz = -dx * sin + dz * cos;
    return [cx + rx * scale, cy + rz * scale];
  }

  // Islands
  radarCtx.fillStyle = 'rgba(74, 222, 128, 0.28)';
  ISLANDS.forEach((isl) => {
    const [px, py] = toRadar(isl.x, isl.z);
    radarCtx.beginPath();
    radarCtx.arc(px, py, Math.max(2, isl.r * scale), 0, Math.PI * 2);
    radarCtx.fill();
  });

  // Runway marker
  const [rwx, rwy] = toRadar(0, 0);
  radarCtx.fillStyle = '#e2e8f0';
  radarCtx.fillRect(rwx - 2, rwy - 4, 4, 8);

  // Active ring (clamped to radar edge if far)
  const target = rings[activeRing].pos;
  let [tx, ty] = toRadar(target.x, target.z);
  const d = Math.hypot(tx - cx, ty - cy);
  const maxD = w * 0.43;
  if (d > maxD) {
    tx = cx + ((tx - cx) / d) * maxD;
    ty = cy + ((ty - cy) / d) * maxD;
  }
  radarCtx.fillStyle = '#ffd166';
  radarCtx.beginPath();
  radarCtx.arc(tx, ty, 4, 0, Math.PI * 2);
  radarCtx.fill();

  // Player chevron
  radarCtx.fillStyle = '#38bdf8';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 5);
  radarCtx.lineTo(cx - 4, cy + 4);
  radarCtx.lineTo(cx + 4, cy + 4);
  radarCtx.closePath();
  radarCtx.fill();
}

/* ---------------- Game Loop & software WebGL pacing ---------------- */
let disposed = false;
let rafId = 0;
let timerId = 0;
let lastTime = performance.now();

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') {
    timerId = window.setTimeout(cb, 90);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (disposed) { try { gl.deleteSync(sync); } catch {} return; }
    const status = gl.clientWaitSync(sync, 0, 0);
    if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
      gl.deleteSync(sync);
      timerId = window.setTimeout(cb, 80);
    } else if (status === gl.WAIT_FAILED) {
      gl.deleteSync(sync);
      timerId = window.setTimeout(cb, 90);
    } else {
      timerId = window.setTimeout(poll, 16);
    }
  };
  poll();
}

function scheduleNext() {
  if (disposed) return;
  if (isSoftwareGl) afterDraw(tick);
  else rafId = requestAnimationFrame(tick);
}

function updateFlight(dt) {
  // Keyboard inputs
  let kp = 0;
  let kr = 0;
  if (keys.KeyW || keys.ArrowUp) kp -= 1;
  if (keys.KeyS || keys.ArrowDown) kp += 1;
  if (keys.KeyA || keys.ArrowLeft) kr -= 1;
  if (keys.KeyD || keys.ArrowRight) kr += 1;
  if (keys.KeyQ) { throttle = Math.max(0.15, throttle - dt * 0.45); thrSlider.value = String(Math.round(throttle * 100)); thrVal.textContent = `${thrSlider.value}%`; }
  if (keys.KeyE) { throttle = Math.min(1, throttle + dt * 0.45); thrSlider.value = String(Math.round(throttle * 100)); thrVal.textContent = `${thrSlider.value}%`; }

  const keyBoost = keys.ShiftLeft || keys.ShiftRight || keys.Space;
  const wantBoost = (boosting || keyBoost) && boostFuel > 1;
  if (wantBoost) {
    boostFuel = Math.max(0, boostFuel - dt * 28);
  } else {
    boostFuel = Math.min(100, boostFuel + dt * 12);
  }
  boostFill.style.width = `${boostFuel}%`;

  const targetPitch = Math.max(-1, Math.min(1, kp - stickY));
  const targetRoll = Math.max(-1, Math.min(1, kr + stickX));
  pitchInput += (targetPitch - pitchInput) * Math.min(1, dt * 7);
  rollInput += (targetRoll - rollInput) * Math.min(1, dt * 7);

  // Target speed from throttle + boost
  const targetSpd = 34 + throttle * 64 + (wantBoost ? 48 : 0);
  speed += (targetSpd - speed) * Math.min(1, dt * 2.8);

  // Apply pitch & roll in local aircraft frame
  tmpQ.setFromAxisAngle(axisX, pitchInput * dt * 1.35);
  planeQuat.multiply(tmpQ);
  tmpQ.setFromAxisAngle(axisZ, -rollInput * dt * 1.9);
  planeQuat.multiply(tmpQ);

  // Bank-to-turn yaw in world Y (smooth arcade-real turn feel)
  eulerTmp.setFromQuaternion(planeQuat, 'YXZ');
  const yawTurn = Math.sin(eulerTmp.z) * dt * 1.05;
  tmpQ.setFromAxisAngle(axisY, yawTurn);
  planeQuat.premultiply(tmpQ);

  // Gentle auto-level when player releases roll input
  if (Math.abs(targetRoll) < 0.08 && Math.abs(targetPitch) < 0.08) {
    eulerTmp.setFromQuaternion(planeQuat, 'YXZ');
    eulerTmp.z *= Math.max(0, 1 - dt * 1.35);
    eulerTmp.x *= Math.max(0, 1 - dt * 0.45);
    planeQuat.setFromEuler(eulerTmp);
  }
  planeQuat.normalize();

  // Move forward along nose
  fwd.set(0, 0, -1).applyQuaternion(planeQuat);
  planePos.addScaledVector(fwd, speed * dt);

  // Keep player within scenic archipelago boundary smoothly
  const distFromCenter = Math.hypot(planePos.x, planePos.z);
  if (distFromCenter > 1200) {
    planePos.x *= 1200 / distFromCenter;
    planePos.z *= 1200 / distFromCenter;
    showToast('↩ عدّيت حدود الجزر');
  }
  if (planePos.y > 420) planePos.y = 420;

  // Update visual aircraft
  plane.position.copy(planePos);
  plane.quaternion.copy(planeQuat);

  // Burner glow
  const fScale = 0.45 + throttle * 0.9 + (wantBoost ? 1.15 : 0) + Math.random() * 0.16;
  burners.forEach((b) => {
    b.scale.set(wantBoost ? 1.25 : 0.95, fScale, wantBoost ? 1.25 : 0.95);
    b.material.color.setHex(wantBoost ? 0x38bdf8 : 0xff9f1c);
  });

  // Update audio hum
  if (soundEnabled && engOsc && engGain && actx) {
    engOsc.frequency.setTargetAtTime(60 + throttle * 95 + (wantBoost ? 65 : 0), actx.currentTime, 0.08);
    engGain.gain.setTargetAtTime(0.032 + throttle * 0.03 + (wantBoost ? 0.02 : 0), actx.currentTime, 0.08);
  }

  // Terrain / water collision
  const groundY = Math.max(0, terrainHeight(planePos.x, planePos.z));
  const clearance = planePos.y - groundY;
  if (clearance < 14 && groundY > 0 || planePos.y < 14) {
    warningTimer = 0.25;
  }
  if (planePos.y < groundY + 1.8) {
    // Soft safe landing if near runway & flat
    const onRunway = Math.abs(planePos.x) < 13 && Math.abs(planePos.z) < 66 && groundY >= RUNWAY_Y - 1;
    if (onRunway && Math.abs(eulerTmp.x) < 0.25 && Math.abs(eulerTmp.z) < 0.28) {
      planePos.y = RUNWAY_Y + 1.6;
    } else {
      mode = 'crash';
      playTone(110, 0.48, 0.16, 'sawtooth', 32);
      spawnBurst(planePos, 0xff7b29, 24);
      if (engGain && actx) engGain.gain.setTargetAtTime(0, actx.currentTime, 0.05);
      if (score > best) {
        best = score;
        try { localStorage.setItem('xl7.flight.best', String(best)); } catch {}
        hudBest.textContent = String(best);
      }
      crashSummary.textContent = `السكور: ${score} · الحلقات: ${ringsPassed} · أفضل نتيجة: ${best}`;
      overlayCrash.classList.remove('hidden');
      return;
    }
  }

  warningTimer = Math.max(0, warningTimer - dt);
  warnEl.classList.toggle('show', warningTimer > 0);

  // Check active checkpoint ring
  const r = rings[activeRing];
  r.mesh.rotation.z += dt * 1.4;
  if (planePos.distanceTo(r.pos) < 23) {
    ringsPassed += 1;
    score += 100 + (wantBoost ? 50 : 0);
    hudScore.textContent = String(score);
    hudRings.textContent = String(ringsPassed);
    if (score > best) {
      best = score;
      try { localStorage.setItem('xl7.flight.best', String(best)); } catch {}
      hudBest.textContent = String(best);
    }
    spawnBurst(r.pos, 0xffd166, 18);
    playTone(587, 0.18, 0.1, 'triangle', 880);
    boostFuel = Math.min(100, boostFuel + 30);
    showToast(wantBoost ? '🔥 +150 حلقة تيربو!' : '⭕ +100 حلقة ذهبية!');
    r.mesh.material = ringMatIdle;
    activeRing = (activeRing + 1) % rings.length;
    rings[activeRing].mesh.material = ringMatActive;
  }

  // Balloons
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    if (!b.alive) {
      b.respawn -= dt;
      if (b.respawn <= 0) { b.alive = true; b.group.visible = true; }
      continue;
    }
    b.group.position.y = b.baseY + Math.sin(performance.now() * 0.0012 + b.phase) * 3.2;
    if (planePos.distanceTo(b.group.position) < 12.5) {
      b.alive = false;
      b.respawn = 20;
      b.group.visible = false;
      score += 75;
      hudScore.textContent = String(score);
      if (score > best) {
        best = score;
        try { localStorage.setItem('xl7.flight.best', String(best)); } catch {}
        hudBest.textContent = String(best);
      }
      spawnBurst(b.group.position, 0xf43f5e, 14);
      playTone(440, 0.15, 0.1, 'sine', 780);
      showToast('🎈 +75 بوم!');
    }
  }

  // Update HUD numeric readouts
  hudSpd.textContent = `${Math.round(speed * 3.6)}`;
  hudAlt.textContent = `${Math.max(0, Math.round(planePos.y))}m`;
  const headingDeg = (Math.round((THREE.MathUtils.radToDeg(Math.atan2(fwd.x, -fwd.z)) + 360)) % 360);
  hudHdg.textContent = `${String(headingDeg).padStart(3, '0')}°`;

  // Update shadow camera to follow plane loosely
  if (renderer.shadowMap.enabled) {
    sunLight.target.position.copy(planePos);
    const m = SKY_MOODS[moodIdx];
    sunLight.position.copy(planePos).add(m.sunPos);
  }
}

function updateCamera(dt) {
  if (mode === 'start') {
    orbitAngle += dt * 0.22;
    camera.position.set(Math.sin(orbitAngle) * 18, 52 + Math.sin(orbitAngle * 2) * 3, 42 + Math.cos(orbitAngle) * 20);
    camera.lookAt(0, 44, 42);
    return;
  }
  fwd.set(0, 0, -1).applyQuaternion(planeQuat);
  upVec.set(0, 1, 0).applyQuaternion(planeQuat);
  if (camMode === 0) {
    // Smooth chase
    camTarget.copy(planePos).addScaledVector(fwd, -16).addScaledVector(upVec, 4.8);
    camera.position.lerp(camTarget, Math.min(1, dt * 8));
    camLook.copy(planePos).addScaledVector(fwd, 28);
    camera.lookAt(camLook);
  } else if (camMode === 1) {
    // Cockpit view
    camTarget.copy(planePos).addScaledVector(upVec, 1.3).addScaledVector(fwd, -1.2);
    camera.position.copy(camTarget);
    camLook.copy(planePos).addScaledVector(fwd, 50);
    camera.up.copy(upVec);
    camera.lookAt(camLook);
    camera.up.set(0, 1, 0);
  } else {
    // Wide scenic orbit
    orbitAngle += dt * 0.35;
    camTarget.copy(planePos).add(new THREE.Vector3(Math.sin(orbitAngle) * 26, 9, Math.cos(orbitAngle) * 26));
    camera.position.lerp(camTarget, Math.min(1, dt * 6));
    camera.lookAt(planePos);
  }
}

function tick() {
  if (disposed) return;
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Scroll water shimmer subtly
  waterTex.offset.x += dt * 0.015;
  waterTex.offset.y += dt * 0.009;

  if (mode === 'play') {
    updateFlight(dt);
    drawRadar();
  } else if (mode === 'start') {
    plane.position.copy(planePos);
    plane.rotation.y = Math.sin(now * 0.0005) * 0.12;
    plane.rotation.z = Math.sin(now * 0.0008) * 0.14;
  }

  // Update burst particles
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    if (s.life <= 0) {
      scene.remove(s.m);
      sparks.splice(i, 1);
      continue;
    }
    s.m.position.addScaledVector(s.v, dt);
    s.v.y -= 28 * dt;
    s.m.scale.setScalar(Math.max(0.05, s.life));
  }

  updateCamera(dt);
  skyMesh.position.copy(camera.position);
  renderer.render(scene, camera);
  scheduleNext();
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', onResize);

function cleanup() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(rafId);
  clearTimeout(timerId);
  window.removeEventListener('resize', onResize);
  try {
    if (actx) actx.close();
  } catch {}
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
    waterTex.dispose();
    renderer.dispose();
  } catch {}
}
window.addEventListener('beforeunload', cleanup);

applyMood(0);
tick();
