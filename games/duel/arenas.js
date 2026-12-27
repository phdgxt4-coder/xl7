/* Xl7 Realistic 1v1 Combat — Procedural PBR Arena Builder */
import * as THREE from 'three';

function makeFloorTexture(kind, baseHex, accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(baseHex);
  const acc = new THREE.Color(accentHex);
  ctx.fillStyle = '#' + col.getHexString();
  ctx.fillRect(0, 0, 512, 512);

  if (kind === 'wood') {
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, y, 512, 30);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, y + 30, 512, 2);
    }
  } else if (kind === 'metal' || kind === 'concrete') {
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 3, 3);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
    }
  } else if (kind === 'sand') {
    for (let y = 0; y < 512; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, 512, 3);
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 64) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
    }
  }

  ctx.strokeStyle = '#' + acc.getHexString();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 256, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildArena(scene, arena) {
  scene.background = new THREE.Color(arena.bg);
  scene.fog = new THREE.FogExp2(arena.bg, arena.fog);

  const hemi = new THREE.HemisphereLight(arena.hemiSky, arena.hemiGnd, 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(arena.lightCol, 2.2);
  key.position.set(6, 12, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 36;
  const s = 9;
  key.shadow.camera.left = -s; key.shadow.camera.right = s;
  key.shadow.camera.top = s; key.shadow.camera.bottom = -s;
  scene.add(key);

  const rim = new THREE.DirectionalLight(arena.accent, 0.85);
  rim.position.set(-7, 6, -8);
  scene.add(rim);

  // Outer ground plane
  const outer = new THREE.Mesh(
    new THREE.CircleGeometry(46, 48),
    new THREE.MeshStandardMaterial({ color: arena.rim, roughness: 0.94, metalness: 0.05 })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.06;
  outer.receiveShadow = true;
  scene.add(outer);

  // Main combat mat / floor
  const r = arena.radius || 6.2;
  const floorTex = makeFloorTexture(arena.floor, arena.floorCol, arena.accent);
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r + 0.25, 0.14, 48),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: arena.floor === 'wood' ? 0.62 : arena.floor === 'metal' ? 0.45 : 0.82,
      metalness: arena.floor === 'metal' ? 0.45 : 0.06
    })
  );
  floor.position.y = -0.07;
  floor.receiveShadow = true;
  scene.add(floor);

  // Glowing perimeter ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.065, 10, 64),
    new THREE.MeshStandardMaterial({ color: arena.accent, emissive: arena.accent, emissiveIntensity: 0.35, roughness: 0.35 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  // Arena perimeter posts & ropes / pillars
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: arena.accent, roughness: 0.6, metalness: 0.1 });
  const posts = 8;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const px = Math.cos(a) * (r + 0.45);
    const pz = Math.sin(a) * (r + 0.45);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.35, 10), postMat);
    post.position.set(px, 1.17, pz);
    post.castShadow = true;
    scene.add(post);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      new THREE.MeshStandardMaterial({ color: arena.accent, emissive: arena.accent, emissiveIntensity: 0.9 })
    );
    lamp.position.set(px, 2.42, pz);
    scene.add(lamp);

    const nextA = ((i + 1) / posts) * Math.PI * 2;
    const nx = Math.cos(nextA) * (r + 0.45);
    const nz = Math.sin(nextA) * (r + 0.45);
    const segLen = Math.hypot(nx - px, nz - pz);
    const segYaw = Math.atan2(nx - px, nz - pz);
    if (arena.id !== 'desert') {
      [0.65, 1.18, 1.7].forEach(ry => {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, segLen, 6), ropeMat);
        rope.position.set((px + nx) * 0.5, ry, (pz + nz) * 0.5);
        rope.rotation.order = 'YXZ';
        rope.rotation.y = segYaw;
        rope.rotation.x = Math.PI / 2;
        scene.add(rope);
      });
    }
  }

  // Distant architectural silhouettes for depth
  const backMat = new THREE.MeshStandardMaterial({ color: arena.rim, roughness: 0.92, metalness: 0.12 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.15;
    const dist = r + 10 + (i % 3) * 4;
    const h = arena.id === 'desert' ? 2.5 + (i % 4) * 2.2 : 6 + (i % 5) * 3.4;
    const w = 2.4 + (i % 3) * 1.6;
    const prop = new THREE.Mesh(
      arena.id === 'desert'
        ? new THREE.ConeGeometry(w * 0.9, h, 5)
        : new THREE.BoxGeometry(w, h, w * 0.9),
      backMat
    );
    prop.position.set(Math.cos(a) * dist, h * 0.5 - 0.1, Math.sin(a) * dist);
    scene.add(prop);
  }
}
