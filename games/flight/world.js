/* Xl7 Realistic Flight Simulator — 3D Procedural World, Aircraft Rigs & Cockpit */
import * as THREE from 'three';

const _matCache = new Map();
function makeMat(key, factory) {
  if (_matCache.has(key)) return _matCache.get(key);
  const m = factory();
  return m;
}

export function groundHeightAt(x, z) {
  // Flat airport plateau around runway & taxiways
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax < 360 && az < 1850) return 0;

  // Smooth blend into rolling surrounding hills & distant mountains
  const dx = Math.max(0, ax - 360) / 520;
  const dz = Math.max(0, az - 1850) / 680;
  const blend = Math.min(1, Math.hypot(dx, dz));
  const smooth = blend * blend * (3 - 2 * blend);

  const h1 = Math.sin(x * 0.0014) * Math.cos(z * 0.0011) * 95;
  const h2 = Math.sin(x * 0.0033 + 1.2) * Math.sin(z * 0.0029 + 0.7) * 38;
  const h3 = Math.max(0, Math.hypot(x, z) - 2600) * 0.06;
  return Math.max(0, (h1 + h2 + 42 + h3) * smooth);
}

function createRunwayTexture(len) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Asphalt base
  ctx.fillStyle = '#262b30';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle grain
  for (let i = 0; i < 4200; i++) {
    const g = 32 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${g},${g + 2},${g + 4})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
  }

  // Rubber tire marks near touchdown zones
  ctx.fillStyle = 'rgba(14,16,18,0.45)';
  ctx.fillRect(190, 60, 48, 220);
  ctx.fillRect(274, 60, 48, 220);
  ctx.fillRect(190, 744, 48, 220);
  ctx.fillRect(274, 744, 48, 220);

  // Side edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(18, 0, 12, 1024);
  ctx.fillRect(482, 0, 12, 1024);

  // Threshold piano keys
  for (let i = 0; i < 8; i++) {
    const px = 46 + i * 54;
    ctx.fillRect(px, 16, 30, 56);
    ctx.fillRect(px, 952, 30, 56);
  }

  // Dashed centerline
  for (let y = 100; y < 920; y += 64) {
    ctx.fillRect(249, y, 14, 34);
  }

  // Aiming point blocks
  ctx.fillRect(108, 150, 54, 48);
  ctx.fillRect(350, 150, 54, 48);
  ctx.fillRect(108, 826, 54, 48);
  ctx.fillRect(350, 826, 54, 48);

  // Runway numbers
  ctx.fillStyle = '#f3f4f6';
  ctx.font = 'bold 48px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('18', 256, 126);
  ctx.save();
  ctx.translate(256, 898);
  ctx.rotate(Math.PI);
  ctx.fillText('36', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCockpitPanelTexture(isJet) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c21';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle metallic frame
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 184);

  const screens = isJet ? [46, 156, 266, 376] : [58, 178, 302];
  screens.forEach((sx, i) => {
    ctx.fillStyle = '#09111b';
    ctx.fillRect(sx, 28, 92, 96);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, 28, 92, 96);

    if (i === 0) {
      // PFD Horizon
      ctx.fillStyle = '#1d6fa5';
      ctx.fillRect(sx + 4, 32, 84, 44);
      ctx.fillStyle = '#6f4e37';
      ctx.fillRect(sx + 4, 76, 84, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx + 10, 75, 72, 2);
    } else if (i === 1) {
      // ND Radar arcs
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx + 46, 108, 32, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx + 46, 108, 52, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sx + 44, 50, 4, 58);
    } else {
      // Engine bars
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx + 16, 46, 18, 60);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx + 48, 54, 18, 52);
    }
  });

  // Button row
  for (let x = 28; x < 484; x += 26) {
    ctx.fillStyle = (x % 78 === 0) ? '#ef4444' : '#64748b';
    ctx.fillRect(x, 148, 12, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeNameplate(text, colorHex = '#22c55e') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(10,16,24,0.82)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(6, 8, 244, 48, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || 'طيار').slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  spr.scale.set(16, 4, 1);
  return spr;
}

function buildCockpitGroup(isJet) {
  const g = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.75, metalness: 0.2 });
  const panelMat = new THREE.MeshStandardMaterial({
    map: createCockpitPanelTexture(isJet),
    emissive: 0x1e293b,
    emissiveIntensity: 0.55,
    roughness: 0.4
  });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.65), dashMat);
  dash.position.set(0, -0.44, -0.92);
  g.add(dash);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44), panelMat);
  face.position.set(0, -0.34, -0.58);
  face.rotation.x = -0.18;
  g.add(face);

  // Canopy pillars
  const pillarGeo = new THREE.BoxGeometry(0.055, 1.05, 0.055);
  const pL = new THREE.Mesh(pillarGeo, dashMat);
  pL.position.set(-0.92, 0.14, -0.68);
  pL.rotation.set(0.28, 0, -0.16);
  const pR = pL.clone();
  pR.position.x = 0.92;
  pR.rotation.z = 0.16;
  g.add(pL, pR);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.14), dashMat);
  brow.position.set(0, 0.62, -0.54);
  g.add(brow);
  g.visible = false;
  return g;
}

export function buildAircraftMesh(aircraftId, tintHexOrNull) {
  const root = new THREE.Group();
  const bodyColor = tintHexOrNull || (aircraftId === 'f16' ? 0x8b95a1 : aircraftId === 'a320' ? 0xf1f5f9 : 0xeff6ff);
  const accentColor = tintHexOrNull || (aircraftId === 'f16' ? 0x334155 : aircraftId === 'a320' ? 0x0284c7 : 0xdc2626);

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.34, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.38, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.85, transparent: true, opacity: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.9 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

  let prop = null;
  let aileronL = null, aileronR = null, elevator = null, rudder = null, flaps = [];
  const gearGroup = new THREE.Group();
  const lights = [];

  if (aircraftId === 'a320') {
    // Fuselage
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 29, 20), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.95, 20, 16), bodyMat);
    nose.scale.set(1, 0.96, 2.2);
    nose.position.set(0, -0.05, -14.2);
    root.add(nose);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.95, 7.6, 20), bodyMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 0.35, 18.2);
    root.add(tailCone);

    // Cockpit glass
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.78, 1.8), glassMat);
    glass.position.set(0, 0.86, -15.4);
    glass.rotation.x = 0.25;
    root.add(glass);

    // Airline cheatline
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.32, 28), accentMat);
    stripe.position.set(0, 0.15, 0);
    root.add(stripe);

    // Swept Wings
    const wingGeo = new THREE.BoxGeometry(16.8, 0.42, 4.4);
    const wL = new THREE.Mesh(wingGeo, bodyMat);
    wL.position.set(-8.6, -0.65, 0.8);
    wL.rotation.set(0, 0.24, 0.04);
    wL.castShadow = true;
    const wR = wL.clone();
    wR.position.x = 8.6;
    wR.rotation.set(0, -0.24, -0.04);
    root.add(wL, wR);

    // Winglets
    const wlGeo = new THREE.BoxGeometry(0.18, 2.1, 1.3);
    const wlL = new THREE.Mesh(wlGeo, accentMat);
    wlL.position.set(-16.9, 0.55, 2.75);
    const wlR = wlL.clone();
    wlR.position.x = 16.9;
    root.add(wlL, wlR);

    // Engines
    const engGeo = new THREE.CylinderGeometry(1.18, 1.05, 4.4, 16);
    const engL = new THREE.Mesh(engGeo, darkMat);
    engL.rotation.x = Math.PI / 2;
    engL.position.set(-5.8, -1.85, -1.1);
    const engR = engL.clone();
    engR.position.x = 5.8;
    root.add(engL, engR);

    // Control surfaces
    aileronL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.85), accentMat);
    aileronL.position.set(-13.8, -0.35, 3.8);
    aileronR = aileronL.clone();
    aileronR.position.x = 13.8;
    const flL = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.15), darkMat);
    flL.position.set(-6.4, -0.7, 2.9);
    const flR = flL.clone();
    flR.position.x = 6.4;
    flaps.push(flL, flR);

    // Tail fin & horizontal stabilizer
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 4.8), accentMat);
    fin.position.set(0, 4.3, 17.5);
    fin.rotation.x = -0.25;
    rudder = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 1.4), bodyMat);
    rudder.position.set(0, 4.2, 20.1);
    elevator = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.24, 2.3), bodyMat);
    elevator.position.set(0, 1.25, 18.6);
    root.add(fin, rudder, elevator, aileronL, aileronR, flL, flR);

    // Landing Gear
    const gearCoords = [[0, -2.1, -11.8], [-3.2, -2.1, 1.4], [3.2, -2.1, 1.4]];
    gearCoords.forEach(([gx, gy, gz]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.1, 8), darkMat);
      strut.position.set(gx, gy + 0.5, gz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.48, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(gx, gy - 0.5, gz);
      gearGroup.add(strut, wheel);
    });
  } else if (aircraftId === 'f16') {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 11.8, 14), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = true;
    root.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.8, 14), darkMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, -0.05, -7.8);
    root.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 12), glassMat);
    canopy.scale.set(0.82, 0.72, 2.55);
    canopy.position.set(0, 0.68, -3.4);
    root.add(canopy);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 3.4), darkMat);
    intake.position.set(0, -0.78, -2.5);
    root.add(intake);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.54, 1.6, 12), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0, 6.4);
    const burner = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 12), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.75 }));
    burner.rotation.x = Math.PI / 2;
    burner.position.set(0, 0, 8.2);
    burner.name = 'afterburner';
    root.add(nozzle, burner);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.16, 3.1), bodyMat);
    wing.position.set(0, -0.08, 0.6);
    root.add(wing);

    aileronL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.55), accentMat);
    aileronL.position.set(-3.4, -0.08, 2.25);
    aileronR = aileronL.clone();
    aileronR.position.x = 3.4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 2.5), accentMat);
    fin.position.set(0, 1.85, 4.9);
    fin.rotation.x = -0.3;
    rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.75), bodyMat);
    rudder.position.set(0, 1.8, 6.2);
    elevator = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 1.25), bodyMat);
    elevator.position.set(0, -0.06, 5.1);
    root.add(aileronL, aileronR, fin, rudder, elevator);

    const gearCoords = [[0, -1.2, -3.2], [-1.5, -1.2, 1.1], [1.5, -1.2, 1.1]];
    gearCoords.forEach(([gx, gy, gz]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), darkMat);
      strut.position.set(gx, gy + 0.35, gz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 10), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(gx, gy - 0.4, gz);
      gearGroup.add(strut, wheel);
    });
  } else {
    // Cessna 172 high-wing trainer
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 5.8), bodyMat);
    fuse.castShadow = true;
    root.add(fuse);

    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.28, 3.8, 10), bodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.22, 4.2);
    root.add(tailBoom);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 5.9), accentMat);
    stripe.position.set(0, -0.08, 0);
    root.add(stripe);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.62, 1.75), glassMat);
    glass.position.set(0, 0.52, -0.85);
    root.add(glass);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.2, 1.72), bodyMat);
    wing.position.set(0, 0.96, -0.2);
    wing.castShadow = true;
    root.add(wing);

    aileronL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.4), accentMat);
    aileronL.position.set(-4.0, 0.94, 0.85);
    aileronR = aileronL.clone();
    aileronR.position.x = 4.0;
    const flL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.45), darkMat);
    flL.position.set(-1.6, 0.94, 0.85);
    const flR = flL.clone();
    flR.position.x = 1.6;
    flaps.push(flL, flR);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 1.35), accentMat);
    fin.position.set(0, 1.2, 5.6);
    rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 0.55), bodyMat);
    rudder.position.set(0, 1.2, 6.4);
    elevator = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.85), bodyMat);
    elevator.position.set(0, 0.35, 5.9);
    root.add(aileronL, aileronR, flL, flR, fin, rudder, elevator);

    prop = new THREE.Group();
    prop.position.set(0, 0, -3.05);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.05), darkMat);
    const blade2 = blade1.clone();
    blade2.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), accentMat);
    hub.rotation.x = -Math.PI / 2;
    prop.add(blade1, blade2, hub);
    root.add(prop);

    const gearCoords = [[0, -0.95, -2.1], [-1.35, -0.95, 0.25], [1.35, -0.95, 0.25]];
    gearCoords.forEach(([gx, gy, gz]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 6), darkMat);
      strut.position.set(gx, gy + 0.25, gz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(gx, gy - 0.35, gz);
      gearGroup.add(strut, wheel);
    });
  }

  // Landing lights glow
  const noseLight = new THREE.Mesh(new THREE.SphereGeometry(aircraftId === 'a320' ? 0.28 : 0.16, 8, 8), lightMat);
  noseLight.position.set(0, -0.6, aircraftId === 'a320' ? -14.8 : aircraftId === 'f16' ? -5.8 : -2.8);
  const spot = new THREE.SpotLight(0xfff4d6, 2.2, 140, Math.PI * 0.18, 0.55);
  spot.position.copy(noseLight.position);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -5, -45);
  root.add(noseLight, spot, spotTarget);
  spot.target = spotTarget;
  lights.push(noseLight, spot);

  // Navigation wingtip lights
  const span = aircraftId === 'a320' ? 16.9 : aircraftId === 'f16' ? 4.9 : 5.5;
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  navL.position.set(-span, aircraftId === 'c172' ? 0.96 : 0, aircraftId === 'a320' ? 2.6 : 0.4);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  navR.position.copy(navL.position);
  navR.position.x = span;
  root.add(navL, navR);

  root.add(gearGroup);
  const cockpitGroup = buildCockpitGroup(aircraftId !== 'c172');
  root.add(cockpitGroup);

  return {
    id: aircraftId,
    root,
    cockpitGroup,
    prop,
    aileronL,
    aileronR,
    elevator,
    rudder,
    flaps,
    gearGroup,
    lights
  };
}

export function updateAircraftRig(rig, sim) {
  if (!rig || !sim) return;
  if (rig.prop) {
    const spin = sim.electricalOn && !sim.engineFailed ? (12 + sim.throttle * 48) : 0;
    rig.prop.rotation.z += spin * 0.05;
  }
  if (rig.gearGroup) {
    rig.gearGroup.visible = sim.gear > 0.12;
    rig.gearGroup.scale.y = Math.max(0.05, sim.gear);
  }
  rig.flaps?.forEach(f => {
    f.rotation.x = sim.flaps * 0.55;
  });
  if (rig.aileronL && rig.aileronR) {
    rig.aileronL.rotation.x = -sim.roll * 0.35;
    rig.aileronR.rotation.x = sim.roll * 0.35;
  }
  if (rig.elevator) rig.elevator.rotation.x = sim.pitch * 0.4;
  if (rig.rudder) rig.rudder.rotation.y = sim.yaw * 0.3;
  const burner = rig.root.getObjectByName('afterburner');
  if (burner) {
    burner.visible = sim.electricalOn && !sim.engineFailed && sim.throttle > 0.65;
    burner.scale.set(1, 0.5 + sim.throttle * 0.9, 1);
  }
  rig.lights?.forEach(l => { l.visible = !!sim.landingLights; });
}

export function buildFlightWorld(scene, rwyLen, wx, tod) {
  // Lighting
  const hemi = new THREE.HemisphereLight(tod.hemiSky, tod.hemiGnd, tod.nightFactor > 0.6 ? 0.55 : 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(tod.sunColor, tod.nightFactor > 0.6 ? 0.42 : 1.75);
  sun.position.set(420, Math.max(60, tod.sunElev * 650), -360);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 50;
  sun.shadow.camera.far = 2000;
  const d = 320;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  // Terrain mesh
  const terrGeo = new THREE.PlaneGeometry(14000, 14000, 96, 96);
  terrGeo.rotateX(-Math.PI / 2);
  const pos = terrGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const colLow = new THREE.Color(tod.nightFactor > 0.6 ? 0x1e2c22 : 0x4d6b41);
  const colMid = new THREE.Color(tod.nightFactor > 0.6 ? 0x262925 : 0x6f684e);
  const colHigh = new THREE.Color(tod.nightFactor > 0.6 ? 0x3b424c : 0x9ca3af);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);
    if (y < 14) tmpC.copy(colLow);
    else if (y < 85) tmpC.copy(colLow).lerp(colMid, (y - 14) / 71);
    else tmpC.copy(colMid).lerp(colHigh, Math.min(1, (y - 85) / 140));
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Runway surface
  const rwyTex = createRunwayTexture(rwyLen);
  const rwy = new THREE.Mesh(
    new THREE.PlaneGeometry(52, rwyLen),
    new THREE.MeshStandardMaterial({ map: rwyTex, roughness: wx.rain > 0.2 ? 0.35 : 0.85, metalness: wx.rain > 0.2 ? 0.2 : 0.05 })
  );
  rwy.rotation.x = -Math.PI / 2;
  rwy.position.y = 0.08;
  rwy.receiveShadow = true;
  scene.add(rwy);

  // Taxiway apron
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x3a4047, roughness: 0.88 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(160, 480), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(130, 0.05, 80);
  apron.receiveShadow = true;
  scene.add(apron);

  // Runway edge lights
  const edgeMat = new THREE.MeshBasicMaterial({ color: tod.nightFactor > 0.3 ? 0xfef08a : 0xd1d5db });
  const threshMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const endMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const lGeo = new THREE.SphereGeometry(0.65, 6, 6);
  for (let z = -rwyLen * 0.5; z <= rwyLen * 0.5; z += 110) {
    const l1 = new THREE.Mesh(lGeo, edgeMat); l1.position.set(-28, 0.8, z);
    const l2 = new THREE.Mesh(lGeo, edgeMat); l2.position.set(28, 0.8, z);
    scene.add(l1, l2);
  }
  for (let x = -22; x <= 22; x += 8) {
    const t1 = new THREE.Mesh(lGeo, threshMat); t1.position.set(x, 0.8, rwyLen * 0.5);
    const t2 = new THREE.Mesh(lGeo, endMat); t2.position.set(x, 0.8, -rwyLen * 0.5);
    scene.add(t1, t2);
  }

  // Control Tower & Terminal
  const bldgMat = new THREE.MeshStandardMaterial({ color: tod.nightFactor > 0.6 ? 0x334155 : 0xd6d3d1, roughness: 0.72 });
  const winMat = new THREE.MeshStandardMaterial({
    color: tod.nightFactor > 0.4 ? 0xfde68a : 0x0f172a,
    emissive: tod.nightFactor > 0.4 ? 0xd97706 : 0x000000,
    emissiveIntensity: 0.65,
    roughness: 0.15
  });
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(14, 42, 14), bldgMat);
  towerBase.position.set(148, 21, -96);
  towerBase.castShadow = true;
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(11, 8.5, 9, 8), winMat);
  towerCab.position.set(148, 46, -96);
  const towerRoof = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 1.8, 8), bldgMat);
  towerRoof.position.set(148, 51.4, -96);
  scene.add(towerBase, towerCab, towerRoof);

  // Rotating Radar Dish
  const radarDish = new THREE.Group();
  radarDish.position.set(148, 55.5, -96);
  const dishBar = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.6, 0.8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5 }));
  const dishStem = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 3.2, 8), bldgMat);
  dishStem.position.y = -1.6;
  radarDish.add(dishBar, dishStem);
  scene.add(radarDish);

  // Terminal & Hangars
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(58, 16, 180), bldgMat);
  terminal.position.set(192, 8, 85);
  terminal.castShadow = true;
  const termWin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.5, 155), winMat);
  termWin.position.set(162.5, 8.5, 85);
  scene.add(terminal, termWin);

  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.35 });
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(36, 14, 42), hangarMat);
    h.position.set(165, 7, 260 + i * 68);
    h.castShadow = true;
    scene.add(h);
  }

  // Wind sock
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe5e7eb }));
  pole.position.set(-46, 6, rwyLen * 0.36);
  scene.add(pole);
  const windSock = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.2, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide }));
  windSock.position.set(-46, 12, rwyLen * 0.36);
  scene.add(windSock);

  // Distant low-poly clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: wx.rain > 0.3 ? 0x64748b : (tod.nightFactor > 0.6 ? 0x334155 : 0xffffff),
    roughness: 1,
    transparent: true,
    opacity: wx.rain > 0.3 ? 0.85 : 0.72
  });
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    const cx = (Math.random() - 0.5) * 7000;
    const cz = (Math.random() - 0.5) * 7000;
    const cy = 320 + Math.random() * 540;
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(55 + Math.random() * 45, 7, 6), cloudMat);
      puff.scale.set(1.8, 0.45, 1.3);
      puff.position.set((j - 1) * 58, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 35);
      cg.add(puff);
    }
    cg.position.set(cx, cy, cz);
    scene.add(cg);
  }

  // Optional rain particles
  let rainPoints = null;
  if (wx.rain > 0.05) {
    const count = Math.round(900 * wx.rain);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    rainPoints = new THREE.Points(
      rGeo,
      new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.7, transparent: true, opacity: 0.6 })
    );
    scene.add(rainPoints);
  }

  return { radarDish, windSock, rainPoints };
}
