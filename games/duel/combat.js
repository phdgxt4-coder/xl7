/* Xl7 Realistic 1v1 Combat — Core Physics, Moves, Parry/Posture & AI */
export const ARENAS = [
  { id: 'training', name: 'نادي التدريب', desc: 'حلبة تدريب مضاءة بإضاءة طبيعية واضحة', floor: 'mat', radius: 6.2, bg: 0x161b24, fog: 0.025, floorCol: 0x374151, accent: 0x38bdf8, rim: 0x0f172a, lightCol: 0xf8fafc, hemiSky: 0xdbeafe, hemiGnd: 0x1e293b },
  { id: 'dojo', name: 'دوجو خشبي', desc: 'أرضية خشب ياباني هادئة وإضاءة دافئة', floor: 'wood', radius: 6.4, bg: 0x1f1712, fog: 0.028, floorCol: 0x7c5333, accent: 0xf59e0b, rim: 0x3b2314, lightCol: 0xffedd5, hemiSky: 0xfde68a, hemiGnd: 0x291a10 },
  { id: 'rooftop', name: 'سطح ناطحة', desc: 'ساحة خرسانية عالية وقت الغروب', floor: 'concrete', radius: 5.8, bg: 0x2a1d2c, fog: 0.022, floorCol: 0x4b5563, accent: 0xf97316, rim: 0x1f2937, lightCol: 0xfdba74, hemiSky: 0xfed7aa, hemiGnd: 0x1e1b2e },
  { id: 'street', name: 'شارع ليلي', desc: 'إسفلت تحت إضاءة نيون واضحة', floor: 'asphalt', radius: 6.6, bg: 0x0c111d, fog: 0.032, floorCol: 0x262930, accent: 0xec4899, rim: 0x111827, lightCol: 0xe2e8f0, hemiSky: 0x93c5fd, hemiGnd: 0x090b10 },
  { id: 'desert', name: 'وادي الرمال', desc: 'حلبة رملية مفتوحة تحت شمس قوية', floor: 'sand', radius: 7.0, bg: 0x4e3b27, fog: 0.018, floorCol: 0xb98d5c, accent: 0xd97706, rim: 0x78552b, lightCol: 0xfff7ed, hemiSky: 0xfeefc7, hemiGnd: 0x5c3e1e },
  { id: 'pit', name: 'الحفرة الحديدية', desc: 'قفص قتال قريب بإضاءة حادة من الأعلى', floor: 'metal', radius: 5.5, bg: 0x111317, fog: 0.035, floorCol: 0x2f353d, accent: 0xef4444, rim: 0x181c22, lightCol: 0xf1f5f9, hemiSky: 0x94a3b8, hemiGnd: 0x0f1216 },
  { id: 'arena', name: 'الساحة الكبرى', desc: 'بطولة رسمية بإضاءة متوازنة وواضحة', floor: 'mat', radius: 6.8, bg: 0x121926, fog: 0.022, floorCol: 0x273549, accent: 0x22c55e, rim: 0x0f172a, lightCol: 0xffffff, hemiSky: 0xe0f2fe, hemiGnd: 0x111827 }
];

const MOVES = {
  light: { id: 'light', heavy: false, startup: 0.11, active: 0.09, recover: 0.17, range: 1.85, dmg: 8, posture: 12, chip: 1.5, cost: 10, lunge: 2.2, hitstun: 0.24 },
  heavy: { id: 'heavy', heavy: true, startup: 0.24, active: 0.12, recover: 0.30, range: 2.15, dmg: 18, posture: 28, chip: 4, cost: 22, lunge: 3.4, hitstun: 0.42 },
  special: { id: 'special', heavy: true, startup: 0.16, active: 0.13, recover: 0.26, range: 2.35, dmg: 26, posture: 38, chip: 6, cost: 18, lunge: 4.5, hitstun: 0.52 },
  finisher: { id: 'finisher', heavy: true, startup: 0.18, active: 0.14, recover: 0.28, range: 2.45, dmg: 32, posture: 45, chip: 8, cost: 14, lunge: 4.8, hitstun: 0.6 }
};

export function createFighter(id, x, z, yaw, color) {
  return {
    id, x, z, vx: 0, vz: 0, yaw, color,
    hp: 100, maxHp: 100,
    stamina: 100, maxStamina: 100,
    posture: 100, maxPosture: 100,
    focus: 30,
    counterWindow: 0,
    state: 'idle',
    stateTime: 0,
    stateDur: 0,
    moveId: null,
    moveHit: false,
    blocking: false,
    blockAge: 0,
    hitVariant: 0,
    dodgeDirX: 0,
    dodgeDirZ: 0,
    footPhase: 0,
    lastStep: 0,
    comboStep: 0,
    radius: 0.48
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function startAttack(f, moveId) {
  const m = MOVES[moveId];
  if (!m) return false;
  if (f.stamina < m.cost * 0.6) return false;
  f.state = 'attack';
  f.moveId = moveId;
  f.stateTime = 0;
  f.stateDur = m.startup + m.active + m.recover;
  f.moveHit = false;
  f.blocking = false;
  f.stamina = Math.max(0, f.stamina - m.cost);
  if (moveId === 'special') f.focus = Math.max(0, f.focus - 50);
  if (moveId === 'light') f.comboStep = (f.comboStep + 1) % 3;
  f.vx += Math.sin(f.yaw) * m.lunge;
  f.vz += Math.cos(f.yaw) * m.lunge;
  return true;
}

export function updateFighter(f, inp, opp, arena, dt, cb = {}) {
  if (!f || !opp) return;
  f.stateTime += dt;
  if (f.counterWindow > 0) f.counterWindow = Math.max(0, f.counterWindow - dt);

  // Always softly face opponent unless knocked out or mid-dodge
  const toX = opp.x - f.x;
  const toZ = opp.z - f.z;
  const dist = Math.hypot(toX, toZ) || 0.001;
  const targetYaw = Math.atan2(toX, toZ);
  if (f.state !== 'ko' && f.state !== 'dodge') {
    const turnRate = f.state === 'attack' ? 3.5 : 10.5;
    f.yaw += normAngle(targetYaw - f.yaw) * Math.min(1, turnRate * dt);
  }

  // Passive stamina & posture recovery
  if (f.state === 'idle' || f.state === 'walk') {
    const blockMult = f.blocking ? 0.35 : 1.0;
    f.stamina = Math.min(f.maxStamina, f.stamina + 24 * blockMult * dt);
    f.posture = Math.min(f.maxPosture, f.posture + 14 * blockMult * dt);
  } else if (f.state === 'guardbreak') {
    f.posture = Math.min(f.maxPosture, f.posture + 22 * dt);
  }

  const canAct = f.state === 'idle' || f.state === 'walk';

  if (f.state === 'ko' || f.state === 'victory') {
    f.vx *= Math.exp(-8 * dt);
    f.vz *= Math.exp(-8 * dt);
  } else if (f.state === 'hitstun' || f.state === 'stagger' || f.state === 'guardbreak') {
    f.blocking = false;
    f.vx *= Math.exp(-7 * dt);
    f.vz *= Math.exp(-7 * dt);
    if (f.stateTime >= f.stateDur) {
      f.state = 'idle';
      f.stateTime = 0;
      if (f.posture < 20) f.posture = 45;
    }
  } else if (f.state === 'dodge') {
    f.blocking = false;
    const speed = 7.4;
    f.vx = f.dodgeDirX * speed;
    f.vz = f.dodgeDirZ * speed;
    if (f.stateTime >= f.stateDur) {
      f.state = 'idle';
      f.stateTime = 0;
      f.vx *= 0.35;
      f.vz *= 0.35;
    }
  } else if (f.state === 'attack') {
    const m = MOVES[f.moveId] || MOVES.light;
    f.vx *= Math.exp(-8.5 * dt);
    f.vz *= Math.exp(-8.5 * dt);

    // Hit check during active window
    if (!f.moveHit && f.stateTime >= m.startup && f.stateTime <= m.startup + m.active) {
      const angDiff = Math.abs(normAngle(targetYaw - f.yaw));
      if (dist <= m.range && angDiff < 1.15 && opp.state !== 'ko') {
        f.moveHit = true;
        if (opp.state === 'dodge' && opp.stateTime < 0.22) {
          f.focus = Math.min(100, f.focus + 4);
          opp.focus = Math.min(100, opp.focus + 14);
          opp.counterWindow = 0.9;
          cb.onEvade?.(opp);
        } else if (opp.blocking && opp.blockAge <= 0.22) {
          // Perfect Parry!
          f.state = 'stagger';
          f.stateTime = 0;
          f.stateDur = 0.68;
          f.posture = Math.max(0, f.posture - 28);
          f.vx = -Math.sin(f.yaw) * 2.8;
          f.vz = -Math.cos(f.yaw) * 2.8;
          opp.focus = Math.min(100, opp.focus + 24);
          opp.counterWindow = 1.15;
          cb.onParry?.(f, opp, m);
        } else if (opp.blocking && opp.state !== 'guardbreak') {
          opp.hp = Math.max(1, opp.hp - m.chip);
          opp.posture = Math.max(0, opp.posture - m.posture * 0.8);
          opp.vx += (toX / dist) * (m.heavy ? 3.2 : 1.6);
          opp.vz += (toZ / dist) * (m.heavy ? 3.2 : 1.6);
          f.focus = Math.min(100, f.focus + 5);
          if (opp.posture <= 0) {
            opp.state = 'guardbreak';
            opp.stateTime = 0;
            opp.stateDur = 1.15;
            opp.blocking = false;
            cb.onGuardBreak?.(f, opp, m);
          } else {
            cb.onBlock?.(f, opp, m);
          }
        } else {
          const counterMult = f.counterWindow > 0 ? 1.2 : 1;
          const gbMult = opp.state === 'guardbreak' ? 1.35 : 1;
          const dmg = m.dmg * counterMult * gbMult;
          opp.hp = Math.max(0, opp.hp - dmg);
          opp.posture = Math.max(0, opp.posture - m.posture);
          opp.hitVariant = ((opp.hitVariant || 0) + 1) % 3;
          opp.vx += (toX / dist) * (m.heavy ? 4.4 : 2.1);
          opp.vz += (toZ / dist) * (m.heavy ? 4.4 : 2.1);
          f.focus = Math.min(100, f.focus + (m.heavy ? 18 : 10));
          opp.focus = Math.min(100, opp.focus + 6);
          f.counterWindow = 0;
          if (opp.hp <= 0) {
            opp.state = 'ko';
            opp.stateTime = 0;
            opp.stateDur = 99;
            f.state = 'victory';
            f.stateTime = 0;
            cb.onKO?.(f, opp, m);
          } else {
            opp.state = m.heavy ? 'stagger' : 'hitstun';
            opp.stateTime = 0;
            opp.stateDur = m.hitstun;
            cb.onHit?.(f, opp, m);
          }
        }
      }
    }

    if (f.state === 'attack' && f.stateTime >= f.stateDur) {
      f.state = 'idle';
      f.moveId = null;
      f.stateTime = 0;
    }
  } else if (canAct) {
    const mx = clamp(inp.moveX || 0, -1, 1);
    const mz = clamp(inp.moveZ || 0, -1, 1);
    const mag = Math.hypot(mx, mz);

    if (inp.special && (f.focus >= 50 || f.counterWindow > 0)) {
      startAttack(f, opp.state === 'guardbreak' ? 'finisher' : 'special');
    } else if (inp.heavy) {
      startAttack(f, opp.state === 'guardbreak' ? 'finisher' : 'heavy');
    } else if (inp.light) {
      startAttack(f, 'light');
    } else if (inp.dodge && f.stamina >= 18) {
      f.stamina = Math.max(0, f.stamina - 18);
      f.state = 'dodge';
      f.stateTime = 0;
      f.stateDur = 0.28;
      f.blocking = false;
      if (mag > 0.15) {
        f.dodgeDirX = mx / mag;
        f.dodgeDirZ = mz / mag;
      } else {
        f.dodgeDirX = -Math.sin(f.yaw);
        f.dodgeDirZ = -Math.cos(f.yaw);
      }
    } else {
      const wasBlocking = f.blocking;
      f.blocking = !!inp.block && f.posture > 8;
      f.blockAge = f.blocking ? (wasBlocking ? f.blockAge + dt : 0) : 99;
      const moveSpeed = f.blocking ? 1.8 : (inp.sprint && f.stamina > 8 ? 5.1 : 3.5);
      if (inp.sprint && mag > 0.2 && !f.blocking) {
        f.stamina = Math.max(0, f.stamina - 14 * dt);
      }
      const targetVx = mag > 0.08 ? (mx / Math.max(1, mag)) * moveSpeed : 0;
      const targetVz = mag > 0.08 ? (mz / Math.max(1, mag)) * moveSpeed : 0;
      const accel = mag > 0.08 ? 11.5 : 10.0;
      f.vx += (targetVx - f.vx) * Math.min(1, accel * dt);
      f.vz += (targetVz - f.vz) * Math.min(1, accel * dt);
      if (Math.hypot(f.vx, f.vz) > 0.4) {
        f.state = 'walk';
        f.footPhase += Math.hypot(f.vx, f.vz) * dt * 2.5;
        if (Math.floor(f.footPhase / Math.PI) !== f.lastStep) {
          f.lastStep = Math.floor(f.footPhase / Math.PI);
          cb.onFootstep?.(f);
        }
      } else {
        f.state = 'idle';
      }
    }
  }

  // Integrate position
  f.x += f.vx * dt;
  f.z += f.vz * dt;

  // Separate overlapping fighters
  const dx = f.x - opp.x;
  const dz = f.z - opp.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const minD = f.radius + opp.radius;
  if (d < minD) {
    const push = (minD - d) * 0.5;
    const nx = dx / d, nz = dz / d;
    f.x += nx * push;
    f.z += nz * push;
    opp.x -= nx * push;
    opp.z -= nz * push;
  }

  // Clamp inside circular arena
  const rLimit = (arena?.radius || 6.2) - f.radius;
  const rNow = Math.hypot(f.x, f.z);
  if (rNow > rLimit) {
    const k = rLimit / rNow;
    f.x *= k;
    f.z *= k;
  }
}

export function createAI() {
  return { thinkTimer: 0, strafeDir: 1, mode: 'approach', blockTimer: 0, cooldown: 0.4 };
}

export function computeAIInput(ai, self, opp, level = 'normal', dt = 0.016) {
  const inp = { moveX: 0, moveZ: 0, light: false, heavy: false, special: false, dodge: false, block: false, sprint: false };
  if (self.state === 'ko' || opp.state === 'ko') return inp;

  const skill = level === 'pro' ? 0.92 : level === 'hard' ? 0.72 : level === 'easy' ? 0.25 : 0.5;
  ai.thinkTimer -= dt;
  ai.cooldown = Math.max(0, ai.cooldown - dt);
  ai.blockTimer = Math.max(0, ai.blockTimer - dt);

  const dx = opp.x - self.x;
  const dz = opp.z - self.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const nx = dx / dist, nz = dz / dist;
  const px = -nz, pz = nx;

  if (ai.thinkTimer <= 0) {
    ai.thinkTimer = (0.28 + Math.random() * 0.35) * (1.25 - skill * 0.5);
    if (Math.random() < 0.35) ai.strafeDir *= -1;
    ai.mode = dist > 2.6 ? 'approach' : dist < 1.35 ? 'circle' : 'engage';
  }

  // Defensive reaction to incoming attack
  if (opp.state === 'attack' && dist < 2.5 && ai.blockTimer <= 0 && Math.random() < skill * 0.08) {
    if (Math.random() < 0.45 && self.stamina > 24) {
      inp.dodge = true;
      inp.moveX = px * ai.strafeDir;
      inp.moveZ = pz * ai.strafeDir;
      ai.cooldown = 0.3;
      return inp;
    }
    ai.blockTimer = 0.36 + skill * 0.2;
  }

  if (ai.blockTimer > 0) {
    inp.block = true;
    inp.moveX = -nx * 0.25 + px * ai.strafeDir * 0.3;
    inp.moveZ = -nz * 0.25 + pz * ai.strafeDir * 0.3;
    return inp;
  }

  if (ai.mode === 'approach') {
    inp.moveX = nx + px * ai.strafeDir * 0.22;
    inp.moveZ = nz + pz * ai.strafeDir * 0.22;
    inp.sprint = dist > 4.2 && self.stamina > 45;
  } else if (ai.mode === 'circle') {
    inp.moveX = px * ai.strafeDir * 0.85 - nx * 0.18;
    inp.moveZ = pz * ai.strafeDir * 0.85 - nz * 0.18;
  } else {
    inp.moveX = px * ai.strafeDir * 0.45 + nx * (dist > 1.85 ? 0.65 : -0.15);
    inp.moveZ = pz * ai.strafeDir * 0.45 + nz * (dist > 1.85 ? 0.65 : -0.15);
  }

  if (dist < 2.15 && ai.cooldown <= 0 && self.stamina > 18) {
    const roll = Math.random();
    if (opp.state === 'guardbreak' && self.focus >= 50) {
      inp.special = true;
      ai.cooldown = 0.7;
    } else if (roll < skill * 0.055) {
      if (self.focus >= 50 && Math.random() < 0.35) inp.special = true;
      else if (Math.random() < 0.36) inp.heavy = true;
      else inp.light = true;
      ai.cooldown = (0.38 + Math.random() * 0.52) * (1.3 - skill * 0.55);
    }
  }
  return inp;
}
