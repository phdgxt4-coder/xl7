/* Xl7 1v1 Combat — Articulated Human Fighter Rig & Biomechanical Procedural Animation */
import * as THREE from 'three';

export function buildFighterRig(outfitColor = 0x1e293b, accentColor = 0x38bdf8, skinTone = 0xc69470) {
  const root = new THREE.Group();

  const matSkin = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.58, metalness: 0.04 });
  const matCloth = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.82, metalness: 0.06 });
  const matAccent = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.48, metalness: 0.18 });
  const matBoot = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.72, metalness: 0.12 });
  const matWrap = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88, metalness: 0.0 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.9 });

  // Soft radial contact shadow plane grounded directly beneath feet
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 64; shCanvas.height = 64;
  const sctx = shCanvas.getContext('2d');
  const gr = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.52)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = gr; sctx.fillRect(0, 0, 64, 64);
  const shTex = new THREE.CanvasTexture(shCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Hierarchical Skeleton (bottom-center grounded, facing +Z)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), matCloth);
  hipMesh.castShadow = true; pelvis.add(hipMesh);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.26), matAccent);
  belt.position.y = 0.08; pelvis.add(belt);

  const spine = new THREE.Group();
  spine.position.set(0, 0.11, 0);
  pelvis.add(spine);

  const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.22), matSkin);
  abdomen.position.y = 0.12; abdomen.castShadow = true; spine.add(abdomen);

  const chest = new THREE.Group();
  chest.position.set(0, 0.24, 0);
  spine.add(chest);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.30, 0.25), matCloth);
  torso.position.y = 0.14; torso.castShadow = true; chest.add(torso);
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.26), matAccent);
  chestTrim.position.y = 0.21; chest.add(chestTrim);

  // Head & Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.11, 10), matSkin);
  neck.position.y = 0.34; chest.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.01);
  chest.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), matSkin);
  head.scale.set(0.92, 1.08, 1.0); head.position.y = 0.08; head.castShadow = true; headGroup.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair);
  hair.position.set(0, 0.10, -0.01); headGroup.add(hair);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.08), matSkin);
  jaw.position.set(0, 0.02, 0.07); headGroup.add(jaw);

  // Arms builder (Right = +X, Left = -X — wait, facing +Z so Left is +X, Right is -X in right-handed)
  function makeArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.28, 0.24, 0);
    chest.add(sh);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), matCloth);
    sh.add(deltoid);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.29, 10), matSkin);
    upper.position.y = -0.15; upper.castShadow = true; sh.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    sh.add(elbow);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.27, 10), matSkin);
    fore.position.y = -0.135; fore.castShadow = true; elbow.add(fore);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.11, 10), matWrap);
    wrap.position.y = -0.22; elbow.add(wrap);
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.105, 0.105), matAccent);
    fist.position.set(0, -0.30, 0.01); fist.castShadow = true; elbow.add(fist);
    return { sh, elbow, fist };
  }

  // Legs builder
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, -0.06, 0);
    pelvis.add(hip);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.072, 0.42, 10), matCloth);
    thigh.position.y = -0.21; thigh.castShadow = true; hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.41, 10), matCloth);
    shin.position.y = -0.205; shin.castShadow = true; knee.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.24), matBoot);
    boot.position.set(0, -0.44, 0.05); boot.castShadow = true; knee.add(boot);
    return { hip, knee };
  }

  const armL = makeArm(1);
  const armR = makeArm(-1);
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  return { root, pelvis, spine, chest, headGroup, armL, armR, legL, legR, matCloth, matAccent, shadow };
}

function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }

export function animateFighter(rig, f, time, dt) {
  rig.root.position.set(f.x, 0, f.z);
  rig.root.rotation.y = f.yaw;

  // Target joint angles
  let pelY = 0.94, pelRotX = 0, pelRotY = 0, pelRotZ = 0;
  let spX = 0.08, spY = 0, spZ = 0;
  let chX = 0, chY = 0;
  let hdX = -0.05, hdY = 0;
  let alSx = -0.75, alSz = 0.22, alEx = -1.65;
  let arSx = -0.82, arSz = -0.22, arEx = -1.55;
  let llHx = -0.18, llKx = 0.32;
  let lrHx = 0.16, lrKx = 0.28;

  const tired = f.exhausted || f.stamina < 25 || f.hp < 28 ? 1 : 0;
  const breath = Math.sin(time * (tired ? 5.6 : 3.1) + (f.id === 'p1' ? 0 : 1.7));

  if (f.state === 'ko') {
    const t = Math.min(1, f.stateTime * 2.2);
    pelY = 0.94 - t * 0.78;
    pelRotX = -t * (Math.PI * 0.48);
    alSx = -0.3; arSx = -0.4; alEx = -0.4; arEx = -0.3;
    llKx = 0.18; lrKx = 0.22;
    hdX = 0.25;
  } else if (f.state === 'victory') {
    pelY = 0.97 + breath * 0.02;
    alSx = -2.6; alEx = -0.5;
    arSx = -2.5; arEx = -0.5;
    spX = -0.06;
  } else if (f.state === 'guard' || f.blocking) {
    pelY = 0.88;
    spX = 0.20;
    alSx = -1.45; alSz = 0.32; alEx = -2.1;
    arSx = -1.45; arSz = -0.32; arEx = -2.1;
    hdX = 0.12;
  } else if (f.state === 'hitstun') {
    const t = Math.sin(Math.min(1, f.stateTime / 0.24) * Math.PI);
    const v = f.hitVariant || 0;
    if (v === 0) {
      // Left jaw snap
      spX = -0.32 * t; chY = -0.34 * t; hdY = -0.42 * t; hdX = -0.25 * t;
    } else if (v === 1) {
      // Right jaw snap
      spX = -0.32 * t; chY = 0.34 * t; hdY = 0.42 * t; hdX = -0.25 * t;
    } else {
      // Gut / torso fold
      pelY = 0.94 - 0.1 * t; spX = 0.48 * t; hdX = 0.32 * t;
    }
    alSx = -0.35; arSx = -0.25;
  } else if (f.state === 'stagger' || f.state === 'guardbreak') {
    const wobble = Math.sin(time * 12) * 0.18;
    pelY = 0.84;
    spX = f.state === 'guardbreak' ? 0.36 : -0.28;
    spZ = wobble;
    alSx = -0.2; alSz = 0.65; alEx = -0.4;
    arSx = -0.2; arSz = -0.65; arEx = -0.4;
  } else if (f.state === 'dodge') {
    const t = Math.sin(Math.min(1, f.stateTime / 0.34) * Math.PI);
    pelY = 0.94 - t * 0.22;
    spX = 0.32 * t;
    llHx = -0.55 * t; lrHx = 0.45 * t;
    llKx = 0.65 * t; lrKx = 0.55 * t;
    alSx = -0.9; arSx = -0.9;
  } else if (f.state === 'attack') {
    const t = f.stateTime;
    if (f.moveId === 'light1') {
      // Crisp Left Jab
      const p = Math.sin(Math.min(1, t / 0.26) * Math.PI);
      spY = -0.45 * p; alSx = -1.55 * p - 0.6 * (1 - p); alEx = -0.15 * p - 1.6 * (1 - p);
      arSx = -1.25; arEx = -1.9;
    } else if (f.moveId === 'light2') {
      // Power Right Cross
      const p = Math.sin(Math.min(1, t / 0.30) * Math.PI);
      pelRotY = 0.35 * p; spY = 0.62 * p;
      arSx = -1.58 * p - 0.6 * (1 - p); arEx = -0.12 * p - 1.6 * (1 - p);
      alSx = -1.25; alEx = -1.95;
    } else if (f.moveId === 'light3') {
      // Snap Hook
      const p = Math.sin(Math.min(1, t / 0.38) * Math.PI);
      spY = -0.78 * p; alSx = -1.52; alSz = 0.85 * p; alEx = -1.15;
    } else if (f.moveId === 'heavy' || f.moveId === 'special' || f.moveId === 'finisher') {
      // Telegraphed Heavy Strike / Roundhouse Overhand with unmistakable windup -> apex -> follow-through
      const p1 = t < 0.28 ? t / 0.28 : 1;
      const p2 = t >= 0.28 ? Math.sin(Math.min(1, (t - 0.28) / 0.34) * Math.PI) : 0;
      if (t < 0.28) {
        spY = -0.65 * p1; spX = -0.18 * p1;
        arSx = -0.35 * p1 - 0.8 * (1 - p1); arSz = -0.75 * p1; arEx = -1.1;
      } else {
        pelRotY = 0.45 * p2; spY = 0.92 * p2; spX = 0.28 * p2;
        arSx = -1.65 * p2 - 0.5 * (1 - p2); arEx = -0.22 * p2 - 1.2 * (1 - p2);
        llHx = -0.45 * p2; lrHx = 0.38 * p2;
      }
    }
  } else if (f.speed > 0.35) {
    // Grounded stride animation synchronized with horizontal distance (zero ice skating!)
    const s = Math.sin(f.stepPhase);
    const amp = Math.min(1, f.speed / 4.2);
    pelY = 0.93 + Math.abs(Math.cos(f.stepPhase)) * 0.045 * amp;
    spX = 0.14 + amp * 0.12;
    llHx = -s * 0.58 * amp;
    lrHx = s * 0.58 * amp;
    llKx = Math.max(0.08, s * 0.65 * amp + 0.2);
    lrKx = Math.max(0.08, -s * 0.65 * amp + 0.2);
    alSx = -0.82 + s * 0.26 * amp;
    arSx = -0.82 - s * 0.26 * amp;
  } else {
    // Active Fighting Guard Idle Sway (shows real exhaustion slump when stamina or HP low!)
    pelY = 0.93 - tired * 0.05 + breath * (tired ? 0.028 : 0.018);
    spX = 0.10 + tired * 0.14 + breath * (tired ? 0.055 : 0.025);
    spY = -0.28; // realistic bladed fighting stance
    alSx = -0.86 + tired * 0.22 + breath * 0.04;
    arSx = -0.96 + tired * 0.22 - breath * 0.04;
  }

  const k = f.state === 'attack' || f.state === 'hitstun' ? 24 : 13;
  rig.pelvis.position.y = damp(rig.pelvis.position.y, pelY, k, dt);
  rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, pelRotX, k, dt);
  rig.pelvis.rotation.y = damp(rig.pelvis.rotation.y, pelRotY, k, dt);
  rig.pelvis.rotation.z = damp(rig.pelvis.rotation.z, pelRotZ, k, dt);
  rig.spine.rotation.x = damp(rig.spine.rotation.x, spX, k, dt);
  rig.spine.rotation.y = damp(rig.spine.rotation.y, spY, k, dt);
  rig.spine.rotation.z = damp(rig.spine.rotation.z, spZ, k, dt);
  rig.chest.rotation.x = damp(rig.chest.rotation.x, chX, k, dt);
  rig.chest.rotation.y = damp(rig.chest.rotation.y, chY, k, dt);
  rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, hdX, k, dt);
  rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, hdY, k, dt);

  rig.armL.sh.rotation.x = damp(rig.armL.sh.rotation.x, alSx, k, dt);
  rig.armL.sh.rotation.z = damp(rig.armL.sh.rotation.z, alSz, k, dt);
  rig.armL.elbow.rotation.x = damp(rig.armL.elbow.rotation.x, alEx, k, dt);
  rig.armR.sh.rotation.x = damp(rig.armR.sh.rotation.x, arSx, k, dt);
  rig.armR.sh.rotation.z = damp(rig.armR.sh.rotation.z, arSz, k, dt);
  rig.armR.elbow.rotation.x = damp(rig.armR.elbow.rotation.x, arEx, k, dt);

  rig.legL.hip.rotation.x = damp(rig.legL.hip.rotation.x, llHx, k, dt);
  rig.legL.knee.rotation.x = damp(rig.legL.knee.rotation.x, llKx, k, dt);
  rig.legR.hip.rotation.x = damp(rig.legR.hip.rotation.x, lrHx, k, dt);
  rig.legR.knee.rotation.x = damp(rig.legR.knee.rotation.x, lrKx, k, dt);

  // Analytical vertical foot-grounding IK: keep lowest planted boot flush at y=0 (no floating or sinking!)
  if (f.state !== 'ko') {
    const THIGH = 0.42;
    const SHIN_AND_SOLE = 0.485;
    const HIP_OFFSET = -0.06;
    const dropL = Math.cos(rig.legL.hip.rotation.x) * THIGH + Math.cos(rig.legL.hip.rotation.x + rig.legL.knee.rotation.x) * SHIN_AND_SOLE;
    const dropR = Math.cos(rig.legR.hip.rotation.x) * THIGH + Math.cos(rig.legR.hip.rotation.x + rig.legR.knee.rotation.x) * SHIN_AND_SOLE;
    const lowestDrop = Math.max(dropL, dropR);
    const ikPelvisY = Math.max(0.45, lowestDrop - HIP_OFFSET);
    // Blend gently so jump/bob nuance stays alive while preventing floor clipping/floating
    rig.pelvis.position.y = damp(rig.pelvis.position.y, ikPelvisY, 26, dt);
  }
}
