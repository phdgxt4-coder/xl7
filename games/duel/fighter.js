/* Xl7 Realistic 1v1 Combat — Articulated 3D Fighter Rig & Procedural Animation */
import * as THREE from 'three';

function limb(rTop, rBot, len, mat) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 12), mat);
  mesh.position.y = -len * 0.5;
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

export function buildFighterRig(outfitHex = 0x1e3a8a, accentHex = 0x38bdf8, skinHex = 0xc99672) {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68, metalness: 0.04 });
  const outfit = new THREE.MeshStandardMaterial({ color: outfitHex, roughness: 0.72, metalness: 0.08 });
  const accent = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });

  // Ground shadow disc
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36 })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.015;
  root.add(contact);

  const hips = new THREE.Group();
  hips.position.y = 0.96;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.25), outfit);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.27), accent);
  belt.position.y = 0.09;
  hips.add(belt);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.26), outfit);
  chest.position.y = 0.28;
  chest.castShadow = true;
  torso.add(chest);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.28), accent);
  chestStripe.position.y = 0.28;
  torso.add(chestStripe);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 10), skin);
  neck.position.y = -0.02;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skin);
  skull.scale.set(0.92, 1.08, 0.96);
  skull.position.y = 0.14;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), dark);
  hair.position.set(0, 0.16, -0.015);
  head.add(hair);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.018, 6, 18), accent);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.2;
  head.add(band);

  // Arms
  const armL = limb(0.072, 0.06, 0.34, skin);
  armL.position.set(0.3, 0.48, 0);
  torso.add(armL);
  const foreL = limb(0.058, 0.052, 0.32, skin);
  foreL.position.y = -0.32;
  armL.add(foreL);
  const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), accent);
  gloveL.position.y = -0.34;
  gloveL.castShadow = true;
  foreL.add(gloveL);

  const armR = limb(0.072, 0.06, 0.34, skin);
  armR.position.set(-0.3, 0.48, 0);
  torso.add(armR);
  const foreR = limb(0.058, 0.052, 0.32, skin);
  foreR.position.y = -0.32;
  armR.add(foreR);
  const gloveR = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), accent);
  gloveR.position.y = -0.34;
  gloveR.castShadow = true;
  foreR.add(gloveR);

  // Legs
  const legL = limb(0.095, 0.075, 0.44, outfit);
  legL.position.set(0.13, -0.06, 0);
  hips.add(legL);
  const shinL = limb(0.072, 0.055, 0.44, skin);
  shinL.position.y = -0.42;
  legL.add(shinL);
  const footL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.24), dark);
  footL.position.set(0, -0.44, 0.06);
  shinL.add(footL);

  const legR = limb(0.095, 0.075, 0.44, outfit);
  legR.position.set(-0.13, -0.06, 0);
  hips.add(legR);
  const shinR = limb(0.072, 0.055, 0.44, skin);
  shinR.position.y = -0.42;
  legR.add(shinR);
  const footR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.24), dark);
  footR.position.set(0, -0.44, 0.06);
  shinR.add(footR);

  return { root, hips, torso, head, armL, foreL, armR, foreR, legL, shinL, legR, shinR };
}

function lerp(a, b, k) { return a + (b - a) * k; }

export function animateFighter(rig, f, time = 0, dt = 0.016) {
  if (!rig || !f) return;
  const k = Math.min(1, 14 * dt);

  rig.root.position.set(f.x, 0, f.z);
  rig.root.rotation.y = f.yaw;

  const breath = Math.sin(time * 3.1 + (f.id === 'p1' ? 0 : 1.7)) * 0.025;
  let hipY = 0.96 + breath;
  let torsoX = 0.08, torsoY = 0, torsoZ = 0;
  let headX = -0.05;
  let armLX = -0.85, armLZ = 0.25, foreLX = -1.25;
  let armRX = -0.75, armRZ = -0.25, foreRX = -1.35;
  let legLX = -0.15, shinLX = 0.22;
  let legRX = 0.15, shinRX = 0.22;
  let rootRotX = 0;

  if (f.state === 'walk') {
    const ph = f.footPhase || time * 6;
    const sw = Math.sin(ph);
    hipY = 0.94 + Math.abs(Math.cos(ph)) * 0.05;
    legLX = sw * 0.52;
    shinLX = Math.max(0.08, -sw * 0.42);
    legRX = -sw * 0.52;
    shinRX = Math.max(0.08, sw * 0.42);
    torsoY = sw * 0.12;
  } else if (f.blocking) {
    hipY = 0.9;
    torsoX = 0.18;
    armLX = -1.45; armLZ = -0.22; foreLX = -1.65;
    armRX = -1.45; armRZ = 0.22; foreRX = -1.65;
  } else if (f.state === 'attack') {
    const p = Math.min(1, f.stateTime / Math.max(0.01, f.stateDur));
    const punch = p < 0.35 ? p / 0.35 : p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
    if (f.moveId === 'light') {
      const useL = (f.comboStep % 2 === 0);
      torsoY = (useL ? -0.55 : 0.55) * punch;
      torsoX = 0.16 * punch;
      if (useL) { armLX = lerp(-0.85, -1.62, punch); foreLX = lerp(-1.25, -0.08, punch); }
      else { armRX = lerp(-0.75, -1.62, punch); foreRX = lerp(-1.35, -0.08, punch); }
    } else if (f.moveId === 'heavy') {
      torsoY = 0.85 * punch - 0.25 * (1 - punch);
      torsoX = 0.26 * punch;
      armRX = lerp(-0.4, -1.7, punch);
      armRZ = lerp(-0.6, 0.18, punch);
      foreRX = lerp(-1.0, -0.1, punch);
      legLX = -0.35 * punch;
      legRX = 0.3 * punch;
    } else {
      // Special / Finisher leaping cross-hook
      hipY = 0.96 + Math.sin(p * Math.PI) * 0.26;
      torsoY = 1.05 * punch;
      torsoX = 0.32 * punch;
      armLX = lerp(-0.85, -1.68, punch); foreLX = lerp(-1.25, -0.12, punch);
      armRX = lerp(-0.75, -1.68, punch); foreRX = lerp(-1.35, -0.12, punch);
    }
  } else if (f.state === 'dodge') {
    hipY = 0.78;
    torsoX = 0.42;
    torsoZ = 0.2;
    legLX = -0.55; shinLX = 0.8;
    legRX = 0.35; shinRX = 0.5;
  } else if (f.state === 'hitstun' || f.state === 'stagger' || f.state === 'guardbreak') {
    const dir = (f.hitVariant % 2 === 0) ? 1 : -1;
    hipY = f.state === 'guardbreak' ? 0.82 : 0.91;
    torsoX = -0.36;
    torsoZ = dir * 0.16;
    headX = -0.35;
    armLX = -0.35; armLZ = 0.65;
    armRX = -0.35; armRZ = -0.65;
  } else if (f.state === 'ko') {
    const t = Math.min(1, f.stateTime * 2.4);
    hipY = lerp(0.92, 0.22, t);
    rootRotX = lerp(0, -Math.PI * 0.48, t);
    armLX = -0.2; armLZ = 0.8;
    armRX = -0.2; armRZ = -0.8;
    legLX = 0.1; legRX = -0.1;
  } else if (f.state === 'victory') {
    hipY = 0.98 + Math.abs(Math.sin(time * 5)) * 0.06;
    armLX = -2.6; armLZ = 0.35; foreLX = -0.3;
    armRX = -2.6; armRZ = -0.35; foreRX = -0.3;
  }

  rig.root.rotation.x = lerp(rig.root.rotation.x, rootRotX, k);
  rig.hips.position.y = lerp(rig.hips.position.y, hipY, k);
  rig.torso.rotation.x = lerp(rig.torso.rotation.x, torsoX, k);
  rig.torso.rotation.y = lerp(rig.torso.rotation.y, torsoY, k);
  rig.torso.rotation.z = lerp(rig.torso.rotation.z, torsoZ, k);
  rig.head.rotation.x = lerp(rig.head.rotation.x, headX, k);
  rig.armL.rotation.x = lerp(rig.armL.rotation.x, armLX, k);
  rig.armL.rotation.z = lerp(rig.armL.rotation.z, armLZ, k);
  rig.foreL.rotation.x = lerp(rig.foreL.rotation.x, foreLX, k);
  rig.armR.rotation.x = lerp(rig.armR.rotation.x, armRX, k);
  rig.armR.rotation.z = lerp(rig.armR.rotation.z, armRZ, k);
  rig.foreR.rotation.x = lerp(rig.foreR.rotation.x, foreRX, k);
  rig.legL.rotation.x = lerp(rig.legL.rotation.x, legLX, k);
  rig.shinL.rotation.x = lerp(rig.shinL.rotation.x, shinLX, k);
  rig.legR.rotation.x = lerp(rig.legR.rotation.x, legRX, k);
  rig.shinR.rotation.x = lerp(rig.shinR.rotation.x, shinRX, k);
}
