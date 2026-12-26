/* Xl7 Flight Simulator — Procedural PBR Aircraft, Articulated Surfaces, Cockpit, Airport & Weather World */
import * as THREE from 'three';
import { RUNWAY } from './physics.js';

export function groundHeightAt(x, z) {
  // Flat airport plateau around runway & taxiway
  const distRwy = Math.max(Math.abs(x) - 240, Math.abs(z) - 1250);
  if (distRwy < 0) return 0;
  const blend = Math.min(1, distRwy / 420);
  const s = blend * blend * (3 - 2 * blend);

  // Rolling hills + dramatic mountain ridge on the west/north sides
  const h1 = Math.sin(x * 0.0016) * Math.cos(z * 0.0014) * 58;
  const h2 = Math.sin((x + z) * 0.0031) * 26;
  const mtnWest = x < -950 ? Math.pow(Math.min(1, (-950 - x) / 1400), 1.6) * (260 + Math.sin(z * 0.004) * 110) : 0;
  const mtnNorth = z < -1800 ? Math.pow(Math.min(1, (-1800 - z) / 1600), 1.7) * (210 + Math.cos(x * 0.0035) * 90) : 0;
  const coastalDrop = x > 1400 ? -Math.min(24, (x - 1400) * 0.04) : 0;
  return Math.max(-8, (h1 + h2 + mtnWest + mtnNorth + coastalDrop) * s);
}

export function makeRunwayTexture(wet) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const ctx = c.getContext('2d');
  // Asphalt base
  ctx.fillStyle = wet ? '#1d2228' : '#2f343a';
  ctx.fillRect(0, 0, 512, 1024);
  // Subtle aggregate grain + tire rubber streaks
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512, y = Math.random() * 1024;
    const v = 35 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = wet ? 'rgba(8,12,16,0.55)' : 'rgba(12,12,14,0.35)';
  ctx.fillRect(195, 40, 40, 944);
  ctx.fillRect(277, 40, 40, 944);

  // Side edge stripes
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(18, 0, 10, 1024);
  ctx.fillRect(484, 0, 10, 1024);

  // Centerline dashes
  for (let y = 70; y < 960; y += 64) {
    ctx.fillRect(250, y, 12, 34);
  }
  // Piano key threshold markings (both ends)
  for (const base of [26, 948]) {
    for (let i = 0; i < 8; i++) {
      const px = 48 + i * 56;
      if (i === 4) continue;
      ctx.fillRect(px, base, 26, 52);
    }
  }
  // Touchdown zone bars
  for (const base of [130, 210, 790, 870]) {
    ctx.fillRect(120, base, 70, 14);
    ctx.fillRect(322, base, 70, 14);
  }
  // Runway numbers
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('36', 256, 120);
  ctx.save(); ctx.translate(256, 905); ctx.rotate(Math.PI);
  ctx.fillText('18', 0, 0); ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function makeTerrainTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#476138';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = 4 + Math.random() * 14;
    const cols = ['#3f5830', '#4f6a3c', '#5c7244', '#6b654a', '#394f2c'];
    ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)];
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 10; y < 500; y += 22) {
    for (let x = 8; x < 248; x += 26) {
      const lit = Math.random() > 0.42;
      ctx.fillStyle = lit ? (Math.random() > 0.35 ? '#ffd699' : '#b7e0ff') : '#1c2635';
      ctx.fillRect(x, y, 18, 12);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeNameplate(text, color = '#22c55e') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(7,12,22,0.82)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 14);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || 'طيار').slice(0, 14), 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(16, 4, 1);
  return sp;
}

/* ---------------- Composite Articulated Aircraft Builders ---------------- */
export function buildAircraftMesh(id, accentColor) {
  const root = new THREE.Group();
  const rig = {
    root,
    id,
    prop: null,
    ailL: null, ailR: null,
    flapL: null, flapR: null,
    spoilerL: null, spoilerR: null,
    elevator: null,
    rudder: null,
    gearGroup: new THREE.Group(),
    afterburner: null,
    landingLightBeam: null,
    navStrobe: null,
    cockpitGroup: new THREE.Group(),
    yoke: null,
    throttleLever: null,
    adiBall: null
  };

  const matMetal = (c, m = 0.72, r = 0.28) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  const matPaint = (c, r = 0.32) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.25, roughness: r, clearcoat: 0.65, clearcoatRoughness: 0.18 });
  const matDark = matMetal(0x1f242d, 0.55, 0.5);
  const matTire = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.92, metalness: 0.04 });
  const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.42, clearcoat: 1.0 });

  if (id === 'c172') {
    const white = matPaint(accentColor || 0xf1f5f9, 0.3);
    const stripe = matPaint(0xc81e1e, 0.35);
    // Fuselage
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 3.6), white);
    fuse.position.set(0, 0.12, 0.2); fuse.castShadow = true; root.add(fuse);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.56, 3.7, 10), white);
    tailBoom.rotation.x = Math.PI / 2; tailBoom.position.set(0, 0.26, 3.7); root.add(tailBoom);
    const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.85, 1.55), white);
    cowling.position.set(0, -0.02, -2.25); root.add(cowling);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 4.9), stripe);
    accent.position.set(0, 0.02, 0.35); root.add(accent);

    // Windshield & windows
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.56, 1.25), matGlass);
    glass.position.set(0, 0.58, -1.05); glass.rotation.x = 0.46; root.add(glass);

    // High wing + struts
    const wing = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 1.5), white);
    wing.position.set(0, 0.92, -0.25); wing.castShadow = true; root.add(wing);
    [-1, 1].forEach(s => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.12), matDark);
      strut.position.set(s * 1.9, 0.2, -0.15); strut.rotation.z = s * -0.96; root.add(strut);
    });

    // Articulated Flaps & Ailerons
    rig.flapL = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.42), stripe);
    rig.flapL.position.set(-2.0, 0.86, 0.65); root.add(rig.flapL);
    rig.flapR = rig.flapL.clone(); rig.flapR.position.x = 2.0; root.add(rig.flapR);

    rig.ailL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.36), white);
    rig.ailL.position.set(-4.2, 0.88, 0.64); root.add(rig.ailL);
    rig.ailR = rig.ailL.clone(); rig.ailR.position.x = 4.2; root.add(rig.ailR);

    // Tail & Elevator & Rudder
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.09, 0.9), white);
    hStab.position.set(0, 0.38, 5.1); root.add(hStab);
    rig.elevator = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.36), stripe);
    rig.elevator.position.set(0, 0.38, 5.65); root.add(rig.elevator);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 1.15), white);
    vStab.position.set(0, 1.15, 5.0); root.add(vStab);
    rig.rudder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.45, 0.46), stripe);
    rig.rudder.position.set(0, 1.12, 5.72); root.add(rig.rudder);

    // Propeller assembly
    const prop = new THREE.Group();
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 12), matMetal(0xcbd5e1, 0.88, 0.2));
    spinner.rotation.x = -Math.PI / 2; prop.add(spinner);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.04), matDark);
    prop.add(blade1);
    prop.position.set(0, -0.02, -3.12);
    rig.prop = prop; root.add(prop);

    // Fixed tricycle gear
    [[-1.35, -0.82, 0.3], [1.35, -0.82, 0.3], [0, -0.78, -2.55]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), matDark);
      leg.position.set(x, y + 0.2, z); rig.gearGroup.add(leg);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 12), matTire);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, y - 0.26, z); rig.gearGroup.add(wheel);
    });
    root.add(rig.gearGroup);

  } else if (id === 'f16') {
    const body = matMetal(accentColor || 0x64748b, 0.65, 0.34);
    const trim = matMetal(0x334155, 0.72, 0.38);
    // Sleek fuselage
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.86, 11.2, 14), body);
    fuse.rotation.x = Math.PI / 2; fuse.scale.set(1.18, 1.0, 0.78); fuse.castShadow = true; root.add(fuse);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.6, 14), trim);
    nose.rotation.x = -Math.PI / 2; nose.position.set(0, -0.04, -7.2); root.add(nose);
    // Air intake underneath
    const intake = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 3.4), trim);
    intake.position.set(0, -0.56, -2.8); root.add(intake);
    // Bubble canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 12), matGlass);
    canopy.scale.set(0.78, 0.72, 2.55); canopy.position.set(0, 0.55, -2.9); root.add(canopy);
    // Cropped delta wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.8, 2.2); wingShape.lineTo(5.2, 0.1); wingShape.lineTo(5.2, -1.0); wingShape.lineTo(0.8, -2.4);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    const wingR = new THREE.Mesh(wingGeo, body); wingR.position.set(0, 0.02, 0.8); wingR.castShadow = true; root.add(wingR);
    const wingL = wingR.clone(); wingL.scale.x = -1; root.add(wingL);

    // Flaperons / Spoilers / Tail
    rig.ailL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.45), trim); rig.ailL.position.set(-2.9, 0.02, 1.95); root.add(rig.ailL);
    rig.ailR = rig.ailL.clone(); rig.ailR.position.x = 2.9; root.add(rig.ailR);
    rig.flapL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.4), trim); rig.flapL.position.set(-1.3, 0.0, 2.25); root.add(rig.flapL);
    rig.flapR = rig.flapL.clone(); rig.flapR.position.x = 1.3; root.add(rig.flapR);
    rig.spoilerL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.6), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 }));
    rig.spoilerL.position.set(-1.8, 0.12, 0.8); root.add(rig.spoilerL);
    rig.spoilerR = rig.spoilerL.clone(); rig.spoilerR.position.x = 1.8; root.add(rig.spoilerR);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.1, 1.5), body); hStab.position.set(0, -0.02, 5.1); root.add(hStab);
    rig.elevator = hStab;
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.1, 2.4), trim); vStab.position.set(0, 1.75, 4.7); root.add(vStab);
    rig.rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.7), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }));
    rig.rudder.position.set(0, 1.65, 6.05); root.add(rig.rudder);

    // Exhaust nozzle + Afterburner cone
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 1.1, 16), matMetal(0x1e293b, 0.9, 0.25));
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0, 5.95); root.add(nozzle);
    rig.afterburner = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 5.5, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    rig.afterburner.rotation.x = Math.PI / 2; rig.afterburner.position.set(0, 0, 9.1); root.add(rig.afterburner);

    // Retractable Gear
    [[-1.35, -1.0, 0.4], [1.35, -1.0, 0.4], [0, -1.0, -4.4]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8), matDark);
      leg.position.set(x, y + 0.15, z); rig.gearGroup.add(leg);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), matTire);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, y - 0.42, z); rig.gearGroup.add(wheel);
    });
    root.add(rig.gearGroup);

  } else {
    // A320 Heavy Twin-Jet Airliner
    const white = matPaint(accentColor || 0xf8fafc, 0.26);
    const blue = matPaint(0x0f3d73, 0.32);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.98, 26.5, 20), white);
    fuse.rotation.x = Math.PI / 2; fuse.castShadow = true; root.add(fuse);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.98, 20, 14), white);
    nose.scale.set(1, 0.96, 2.35); nose.position.set(0, -0.05, -13.1); root.add(nose);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.98, 9.2, 20), white);
    tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.35, 17.6); root.add(tail);
    // Cockpit windshield strip
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.65, 1.4), matGlass);
    ws.position.set(0, 0.92, -14.8); ws.rotation.x = 0.55; root.add(ws);
    // Airline belly stripe
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(2.01, 2.01, 24.5, 16, 1, false, Math.PI * 0.72, Math.PI * 0.56), blue);
    belly.rotation.x = Math.PI / 2; root.add(belly);

    // Swept main wings
    const wGeo = new THREE.BoxGeometry(16.6, 0.38, 4.4);
    const wL = new THREE.Mesh(wGeo, white); wL.position.set(-8.6, -0.65, 1.2); wL.rotation.y = 0.36; wL.rotation.z = -0.06; wL.castShadow = true; root.add(wL);
    const wR = new THREE.Mesh(wGeo, white); wR.position.set(8.6, -0.65, 1.2); wR.rotation.y = -0.36; wR.rotation.z = 0.06; wR.castShadow = true; root.add(wR);
    // Winglets
    [-1, 1].forEach(s => {
      const wl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 1.4), blue);
      wl.position.set(s * 16.4, 0.75, 4.0); wl.rotation.z = s * -0.18; root.add(wl);
    });
    // Twin underwing turbofans
    [-5.6, 5.6].forEach(x => {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.05, 4.4, 16), matMetal(0xe2e8f0, 0.65, 0.28));
      nac.rotation.x = Math.PI / 2; nac.position.set(x, -1.75, -1.5); root.add(nac);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 16), matDark);
      fan.rotation.x = Math.PI / 2; fan.position.set(x, -1.75, -3.65); root.add(fan);
    });

    // Flaps, Ailerons, Spoilers
    rig.flapL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.05), matMetal(0xcbd5e1, 0.4, 0.45)); rig.flapL.position.set(-5.8, -0.78, 3.0); rig.flapL.rotation.y = 0.36; root.add(rig.flapL);
    rig.flapR = rig.flapL.clone(); rig.flapR.position.x = 5.8; rig.flapR.rotation.y = -0.36; root.add(rig.flapR);
    rig.ailL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.8), white); rig.ailL.position.set(-12.6, -0.25, 4.2); rig.ailL.rotation.y = 0.36; root.add(rig.ailL);
    rig.ailR = rig.ailL.clone(); rig.ailR.position.x = 12.6; rig.ailR.rotation.y = -0.36; root.add(rig.ailR);
    rig.spoilerL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 1.15), matDark); rig.spoilerL.position.set(-6.0, -0.42, 1.8); rig.spoilerL.rotation.y = 0.36; root.add(rig.spoilerL);
    rig.spoilerR = rig.spoilerL.clone(); rig.spoilerR.position.x = 6.0; rig.spoilerR.rotation.y = -0.36; root.add(rig.spoilerR);

    // Tail & rudder
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.8, 4.8), blue); vStab.position.set(0, 4.6, 17.5); root.add(vStab);
    rig.rudder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.0, 1.35), white); rig.rudder.position.set(0, 4.5, 20.1); root.add(rig.rudder);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.25, 2.8), white); hStab.position.set(0, 1.1, 18.2); root.add(hStab);
    rig.elevator = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.18, 0.85), matMetal(0xcbd5e1, 0.4, 0.4)); rig.elevator.position.set(0, 1.1, 19.65); root.add(rig.elevator);

    // Retractable landing gear
    [[-3.8, -1.8, 1.2], [3.8, -1.8, 1.2], [0, -1.8, -11.4]].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.15, 10), matDark);
      leg.position.set(x, y + 0.1, z); rig.gearGroup.add(leg);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.55, 14), matTire);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, y - 0.98, z); rig.gearGroup.add(wheel);
    });
    root.add(rig.gearGroup);
  }

  // Wingtip Nav lights (Red Left / Green Right) + Strobe
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const halfSpan = id === 'a320' ? 16.5 : id === 'f16' ? 5.2 : 5.4;
  navL.position.set(-halfSpan, id === 'c172' ? 0.92 : 0.05, id === 'a320' ? 4.0 : 0.5);
  navR.position.set(halfSpan, id === 'c172' ? 0.92 : 0.05, id === 'a320' ? 4.0 : 0.5);
  root.add(navL, navR);

  // Subtle landing light spot
  rig.landingLightBeam = new THREE.SpotLight(0xfff5e0, 0, 140, 0.42, 0.65, 1.2);
  rig.landingLightBeam.position.set(0, -0.4, -3.5);
  rig.landingLightBeam.target.position.set(0, -10, -80);
  root.add(rig.landingLightBeam, rig.landingLightBeam.target);

  // Build compact 3D Cockpit interior (visible when in Cockpit camera)
  const cg = rig.cockpitGroup;
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x131820, roughness: 0.78, metalness: 0.2 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 0.55), dashMat);
  dash.position.set(0, -0.42, -0.78); cg.add(dash);
  // ADI horizon sphere inset
  rig.adiBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 }));
  rig.adiBall.position.set(0, -0.26, -0.5); cg.add(rig.adiBall);
  // Yoke / Stick
  const yoke = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8), matDark);
  stem.position.set(0, -0.48, -0.42); yoke.add(stem);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.045), matDark);
  bar.position.set(0, -0.28, -0.42); yoke.add(bar);
  rig.yoke = yoke; cg.add(yoke);
  // Throttle lever
  const thr = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.055), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }));
  thr.position.set(0.34, -0.34, -0.46); rig.throttleLever = thr; cg.add(thr);
  // Side struts / windshield frame
  [-0.78, 0.78].forEach(x => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.06), dashMat);
    p.position.set(x, 0.12, -0.68); p.rotation.z = x * 0.18; cg.add(p);
  });
  cg.visible = false;
  root.add(cg);

  return rig;
}

export function updateAircraftRig(rig, s) {
  if (!rig) return;
  if (rig.prop) rig.prop.rotation.z = s.propAngle;
  if (rig.ailL) rig.ailL.rotation.x = s.aileronAnim * 0.42;
  if (rig.ailR) rig.ailR.rotation.x = -s.aileronAnim * 0.42;
  if (rig.flapL) rig.flapL.rotation.x = -s.flaps * 0.58;
  if (rig.flapR) rig.flapR.rotation.x = -s.flaps * 0.58;
  if (rig.spoilerL) rig.spoilerL.rotation.x = s.spoilers * 0.72;
  if (rig.spoilerR) rig.spoilerR.rotation.x = s.spoilers * 0.72;
  if (rig.elevator) rig.elevator.rotation.x = s.elevatorAnim * 0.36;
  if (rig.rudder) rig.rudder.rotation.y = s.rudderAnim * 0.42;
  if (rig.gearGroup) {
    rig.gearGroup.visible = s.gear > 0.08;
    rig.gearGroup.position.y = (1 - s.gear) * 0.95 + s.gearCompress * 0.22;
  }
  if (rig.afterburner) {
    const ab = Math.max(0, (s.engineRpm - 0.65) / 0.35);
    rig.afterburner.visible = ab > 0.02 && !s.engineFailed;
    rig.afterburner.scale.set(0.75 + ab * 0.55, 0.5 + ab * 1.4, 0.75 + ab * 0.55);
  }
  if (rig.landingLightBeam) {
    rig.landingLightBeam.intensity = s.landingLights && s.electricalOn && s.gear > 0.5 ? 65 : 0;
  }
  if (rig.yoke) {
    rig.yoke.rotation.z = -s.aileronAnim * 0.55;
    rig.yoke.rotation.x = s.elevatorAnim * 0.28;
  }
  if (rig.throttleLever) {
    rig.throttleLever.position.z = -0.42 - s.throttle * 0.14;
  }
  if (rig.adiBall) {
    rig.adiBall.rotation.x = -s.pitch;
    rig.adiBall.rotation.z = -s.roll;
  }
}

/* ---------------- World Builder: Airport, City, Mountains, Clouds, Rain ---------------- */
export function buildFlightWorld(scene, rwyLen, wx, tod) {
  const world = {
    runwayMesh: null,
    radarDish: null,
    windSock: null,
    clouds: [],
    rainPoints: null,
    stars: null,
    rwyLights: [],
    cityMat: null,
    sunLight: null,
    hemiLight: null
  };

  // Lighting rig
  const hemi = new THREE.HemisphereLight(wx.skyHorizon, 0x3b4d2f, wx.hemiInt * tod.mult);
  scene.add(hemi); world.hemiLight = hemi;

  const sun = new THREE.DirectionalLight(wx.sunColor, wx.sunInt * tod.mult);
  sun.position.set(Math.sin(tod.sunAz) * 900, Math.max(80, Math.sin(tod.sunElev) * 950), Math.cos(tod.sunAz) * 900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -220; sun.shadow.camera.right = 220;
  sun.shadow.camera.top = 220; sun.shadow.camera.bottom = -220;
  sun.shadow.camera.near = 200; sun.shadow.camera.far = 2200;
  sun.shadow.bias = -0.0005;
  scene.add(sun); world.sunLight = sun;

  // Terrain mesh (high-detail heightmap with flat airport plateau)
  const terrainGeo = new THREE.PlaneGeometry(14000, 14000, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: makeTerrainTexture(),
    roughness: 0.94,
    metalness: 0.02
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Coastal Ocean East of Airport
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(12000, 16000),
    new THREE.MeshPhysicalMaterial({ color: 0x0c4a6e, roughness: 0.16, metalness: 0.25, clearcoat: 0.8 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(7400, -3.5, 0);
  scene.add(sea);

  // Airport Runway (wet/dry PBR texture + polygonOffset)
  const rwyTex = makeRunwayTexture(wx.wetRunway);
  const rwyMat = new THREE.MeshStandardMaterial({
    map: rwyTex,
    roughness: wx.wetRunway ? 0.22 : 0.78,
    metalness: wx.wetRunway ? 0.3 : 0.06,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  });
  const rwy = new THREE.Mesh(new THREE.PlaneGeometry(RUNWAY.width, rwyLen), rwyMat);
  rwy.rotation.x = -Math.PI / 2;
  rwy.position.y = 0.08;
  rwy.receiveShadow = true;
  scene.add(rwy); world.runwayMesh = rwy;

  // Taxiway + Apron + Terminal + Hangars + Control Tower
  const taxiMat = new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1 });
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(24, rwyLen * 0.85), taxiMat);
  taxi.rotation.x = -Math.PI / 2; taxi.position.set(56, 0.06, 0); scene.add(taxi);
  [-rwyLen * 0.35, 0, rwyLen * 0.35].forEach(z => {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(42, 18), taxiMat);
    conn.rotation.x = -Math.PI / 2; conn.position.set(36, 0.07, z); scene.add(conn);
  });

  const apron = new THREE.Mesh(new THREE.PlaneGeometry(110, 260), taxiMat);
  apron.rotation.x = -Math.PI / 2; apron.position.set(120, 0.06, 120); scene.add(apron);

  const term = new THREE.Mesh(new THREE.BoxGeometry(58, 16, 175), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.35 }));
  term.position.set(175, 8, 120); term.castShadow = true; scene.add(term);
  const termGlass = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 160), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.75, emissive: 0x075985, emissiveIntensity: tod.nightFactor * 1.4 }));
  termGlass.position.set(146, 8, 120); scene.add(termGlass);

  // Control Tower + rotating radar dish
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 7.2, 46, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 }));
  tower.position.set(150, 23, -100); scene.add(tower);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 7.4, 7.5, 10), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.8, emissive: 0x0284c7, emissiveIntensity: tod.nightFactor * 1.2 }));
  cab.position.set(150, 48, -100); scene.add(cab);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 0.8), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }));
  dish.position.set(150, 54, -100); scene.add(dish); world.radarDish = dish;

  // Hangars
  [[-120, -240], [-120, -120], [-120, 0]].forEach(([x, z]) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(48, 15, 58), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.4 }));
    h.position.set(x, 7.5, z); scene.add(h);
  });

  // Runway edge & threshold lights + PAPI visual approach lights
  const lightGeo = new THREE.SphereGeometry(0.95, 6, 6);
  const whiteBulb = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const greenBulb = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const redBulb = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (let z = -rwyLen * 0.48; z <= rwyLen * 0.48; z += 75) {
    [-RUNWAY.width * 0.56, RUNWAY.width * 0.56].forEach(x => {
      const m = new THREE.Mesh(lightGeo, whiteBulb);
      m.position.set(x, 0.65, z); scene.add(m); world.rwyLights.push(m);
    });
  }
  for (let x = -22; x <= 22; x += 5.5) {
    const gL = new THREE.Mesh(lightGeo, greenBulb); gL.position.set(x, 0.65, rwyLen * 0.5); scene.add(gL);
    const rL = new THREE.Mesh(lightGeo, redBulb); rL.position.set(x, 0.65, -rwyLen * 0.5); scene.add(rL);
  }
  // PAPI lights (left side of touchdown zone)
  for (let i = 0; i < 4; i++) {
    const papi = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), i < 2 ? redBulb : whiteBulb);
    papi.position.set(-RUNWAY.width * 0.85 - i * 4.2, 1.2, rwyLen * 0.34);
    scene.add(papi);
  }

  // Coastal City Skyline (glows beautifully at sunset/night)
  const winTex = makeWindowTexture();
  const cityMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissiveMap: winTex,
    emissive: 0xffd28a,
    emissiveIntensity: Math.max(0.08, tod.nightFactor * 1.15),
    roughness: 0.35, metalness: 0.55
  });
  world.cityMat = cityMat;
  const cityFarMat = new THREE.MeshBasicMaterial({ color: tod.nightFactor > 0.4 ? 0x26334a : 0x64748b });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 34; i++) {
    const bx = 560 + Math.random() * 680;
    const bz = -1100 + Math.random() * 2200;
    const bw = 28 + Math.random() * 44;
    const bd = 28 + Math.random() * 44;
    const bh = 45 + Math.random() * 195;
    const lod = new THREE.LOD();
    const nearMesh = new THREE.Mesh(unitBox, cityMat);
    nearMesh.scale.set(bw, bh, bd);
    const farMesh = new THREE.Mesh(unitBox, cityFarMat);
    farMesh.scale.set(bw, bh, bd);
    lod.addLevel(nearMesh, 0);
    lod.addLevel(farMesh, 2600);
    lod.position.set(bx, bh / 2 + groundHeightAt(bx, bz), bz);
    scene.add(lod);
  }

  // Instanced Forest Trees (zero GC, fast draw call!)
  const treeCount = 260;
  const treeGeo = new THREE.ConeGeometry(6.5, 22, 6);
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x2d4c26, roughness: 0.92 });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    let tx = (Math.random() - 0.5) * 3200;
    let tz = (Math.random() - 0.5) * 4200;
    if (Math.abs(tx) < 230 && Math.abs(tz) < 1200) tx += tx >= 0 ? 320 : -320;
    const ty = groundHeightAt(tx, tz);
    if (ty < -1) continue;
    const sc = 0.75 + Math.random() * 0.65;
    dummy.position.set(tx, ty + 10 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
  }
  trees.computeBoundingSphere();
  scene.add(trees);

  // Volumetric-feel Cloud Layers
  const cloudMat = new THREE.MeshStandardMaterial({ color: wx.rain > 0.3 ? 0x64748b : 0xf1f5f9, roughness: 1.0, transparent: true, opacity: wx.rain > 0.3 ? 0.85 : 0.78 });
  const cloudCount = Math.round(28 + wx.cloudDensity * 38);
  for (let i = 0; i < cloudCount; i++) {
    const g = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(36 + Math.random() * 48, 0), cloudMat);
      m.position.set((p - 1) * 42, Math.random() * 14, (Math.random() - 0.5) * 36);
      m.scale.set(1.5, 0.52, 1.2);
      g.add(m);
    }
    g.position.set((Math.random() - 0.5) * 6500, wx.rain > 0.3 ? 380 + Math.random() * 240 : 520 + Math.random() * 420, (Math.random() - 0.5) * 6500);
    scene.add(g);
    world.clouds.push(g);
  }

  // Rain Streak Particle Field
  if (wx.rain > 0.05) {
    const rCount = Math.round(650 * wx.rain);
    const rGeo = new THREE.BufferGeometry();
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 140;
      rPos[i * 3 + 1] = (Math.random() - 0.5) * 90;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.75, transparent: true, opacity: 0.55 });
    world.rainPoints = new THREE.Points(rGeo, rMat);
    world.rainPoints.frustumCulled = false;
    scene.add(world.rainPoints);
  }

  // Night Starfield
  if (tod.nightFactor > 0.35) {
    const sCount = 450;
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(0.12 + Math.random() * 0.88);
      const R = 6800;
      sPos[i * 3] = Math.sin(ph) * Math.cos(th) * R;
      sPos[i * 3 + 1] = Math.cos(ph) * R;
      sPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * R;
    }
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    world.stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 9, transparent: true, opacity: tod.nightFactor * 0.85 }));
    scene.add(world.stars);
  }

  // Wind sock near runway threshold
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9, 8), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
  pole.position.set(-42, 4.5, rwyLen * 0.38); scene.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5.2, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide }));
  sock.rotation.z = -Math.PI / 2; sock.position.set(-42, 8.6, rwyLen * 0.38);
  scene.add(sock); world.windSock = sock;

  return world;
}
