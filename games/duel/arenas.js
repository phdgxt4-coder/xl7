/* Xl7 1v1 Combat — 7 Distinct Procedural PBR Arenas */
import * as THREE from 'three';

function floorTex(type) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  if (type === 'mat') {
    ctx.fillStyle = '#38463e'; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(220,210,185,0.22)'; ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
  } else if (type === 'canvas') {
    ctx.fillStyle = '#d1d5db'; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 6; ctx.strokeRect(24, 24, 464, 464);
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(256, 256, 90, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.fillStyle = type === 'wet' ? '#1b2029' : type === 'asphalt' ? '#2c3138' : '#3a3d42';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const v = 30 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgba(${v},${v},${v + 3},0.35)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    if (type === 'wet') {
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = 'rgba(56,189,248,0.06)';
        ctx.beginPath(); ctx.ellipse(Math.random() * 512, Math.random() * 512, 42, 22, 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (type !== 'canvas') tex.repeat.set(4, 4);
  return tex;
}

export function buildArena(scene, arena) {
  scene.background = new THREE.Color(arena.sky);
  scene.fog = new THREE.FogExp2(arena.sky, arena.fog);

  // Warm / Cool cinematic 3-point rig for sharp silhouette readability
  const hemi = new THREE.HemisphereLight(
    arena.id === 'alley' ? 0x38bdf8 : arena.id === 'rooftop' ? 0xfdba74 : 0xdbeafe,
    0x1e1b18,
    arena.id === 'alley' || arena.id === 'warehouse' ? 0.55 : 0.85
  );
  scene.add(hemi);

  const key = new THREE.DirectionalLight(
    arena.id === 'rooftop' ? 0xffb86c : arena.id === 'alley' ? 0x7dd3fc : 0xfff5e0,
    arena.id === 'warehouse' ? 1.8 : 2.35
  );
  key.position.set(8, 16, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -14; key.shadow.camera.right = 14;
  key.shadow.camera.top = 14; key.shadow.camera.bottom = -14;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(arena.id === 'alley' ? 0xf43f5e : 0x60a5fa, 0.95);
  rim.position.set(-9, 7, -10);
  scene.add(rim);

  // Main Ground Surface
  const tex = floorTex(arena.floor);
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: arena.floor === 'wet' ? 0.16 : arena.floor === 'mat' ? 0.72 : 0.86,
    metalness: arena.floor === 'wet' ? 0.35 : 0.08
  });

  if (arena.shape === 'circle') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(arena.radius + 0.6, arena.radius + 0.8, 0.2, 48), floorMat);
    disc.position.y = -0.1; disc.receiveShadow = true; scene.add(disc);
    const outer = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 0.95 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.14; scene.add(outer);
  } else {
    const w = arena.halfW * 2, d = arena.halfD * 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 2), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: arena.id === 'rooftop' ? 0x0f172a : 0x181b22, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = arena.id === 'rooftop' ? -24 : -0.05; scene.add(ground);
  }

  // Arena-specific architectural storytelling props (framing perimeter clearly without blocking view)
  const steel = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 });
  const conc = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88, metalness: 0.08 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.82 });

  if (arena.id === 'ring') {
    const hw = arena.halfW, hd = arena.halfD;
    [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].forEach(([x, z], i) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 10), new THREE.MeshStandardMaterial({ color: i < 2 ? 0xdc2626 : 0x2563eb, roughness: 0.35 }));
      p.position.set(x, 1.0, z); scene.add(p);
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.65 });
    for (const h of [0.55, 1.0, 1.45]) {
      for (const z of [-hd, hd]) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, hw * 2, 6), ropeMat);
        r.rotation.z = Math.PI / 2; r.position.set(0, h, z); scene.add(r);
      }
      for (const x of [-hw, hw]) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, hd * 2, 6), ropeMat);
        r.rotation.x = Math.PI / 2; r.position.set(x, h, 0); scene.add(r);
      }
    }
  } else if (arena.id === 'training') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), wood);
      p.position.set(Math.cos(a) * (arena.radius + 1.2), 2.1, Math.sin(a) * (arena.radius + 1.2));
      scene.add(p);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
      lamp.position.set(Math.cos(a) * (arena.radius + 0.8), 3.6, Math.sin(a) * (arena.radius + 0.8));
      scene.add(lamp);
    }
  } else if (arena.id === 'industrial') {
    const colors = [0x9a3412, 0x3f6212, 0x1e3a8a];
    [[-11.8, -4], [11.8, -2], [-6, -9.2], [5, -9.2]].forEach(([x, z], i) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(i < 2 ? 2.6 : 6.0, 2.8, i < 2 ? 6.2 : 2.6), new THREE.MeshStandardMaterial({ color: colors[i % 3], roughness: 0.68, metalness: 0.35 }));
      c.position.set(x, 1.4, z); c.castShadow = true; scene.add(c);
    });
  } else if (arena.id === 'alley') {
    [-arena.halfW - 1.5, arena.halfW + 1.5].forEach((x, idx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, arena.halfD * 2 + 4), conc);
      wall.position.set(x, 6, 0); scene.add(wall);
      const neon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 6), new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xf43f5e : 0x38bdf8 }));
      neon.position.set(x > 0 ? x - 1.35 : x + 1.35, 4.2, -3); scene.add(neon);
    });
  } else if (arena.id === 'rooftop') {
    // Safety railings + distant glowing skyline towers
    const hw = arena.halfW, hd = arena.halfD;
    for (const z of [-hd - 0.3, hd + 0.3]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1, 0.9, 0.25), conc);
      bar.position.set(0, 0.45, z); scene.add(bar);
    }
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(5 + Math.random() * 6, 20 + Math.random() * 32, 5 + Math.random() * 6), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 }));
      const ang = (i / 18) * Math.PI * 2;
      b.position.set(Math.cos(ang) * 32, -8 + Math.random() * 6, Math.sin(ang) * 32);
      scene.add(b);
    }
  } else if (arena.id === 'warehouse') {
    for (let x = -8; x <= 8; x += 8) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9, 0.7), steel);
      col.position.set(x, 4.5, -arena.halfD - 0.6); scene.add(col);
    }
    [[-6, -5.8], [6, -5.8]].forEach(([x, z]) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 1.8), wood);
      crate.position.set(x, 0.9, z); crate.castShadow = true; scene.add(crate);
    });
    const bulb = new THREE.PointLight(0xffcf87, 35, 22, 1.4);
    bulb.position.set(0, 6.5, 0); scene.add(bulb);
  } else if (arena.id === 'corridor') {
    for (let z = -9; z <= 9; z += 4.5) {
      [-arena.halfW - 0.7, arena.halfW + 0.7].forEach(x => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), conc);
        p.position.set(x, 3.25, z); p.castShadow = true; scene.add(p);
      });
    }
  }
}
