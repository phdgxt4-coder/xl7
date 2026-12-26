/* Xl7 Realistic 1v1 Combat Engine — Physics, Spacing, Stamina, Posture, Parry, Hitstop & Fair AI */

export const ARENAS = [
  { id: 'training', name: 'ساحة التدريب', desc: 'حلبة هادئة بإضاءة دافئة ورؤية واضحة', shape: 'circle', radius: 8.5, halfW: 8.5, halfD: 8.5, floor: 'mat', sky: 0x2a241d, fog: 0.026 },
  { id: 'industrial', name: 'ساحة صناعية', desc: 'حاويات وشحن وإسفلت واسع للمراوغة', shape: 'rect', radius: 10, halfW: 10.5, halfD: 7.5, floor: 'asphalt', sky: 0x2e3b4e, fog: 0.022 },
  { id: 'alley', name: 'زقاق ليلي', desc: 'شارع مبلل بضوء نيون ومساحة ضغط متوسطة', shape: 'rect', radius: 8.5, halfW: 5.0, halfD: 11.0, floor: 'wet', sky: 0x0b101d, fog: 0.042 },
  { id: 'rooftop', name: 'سطح ناطحة', desc: 'رياح غروب مفتوحة وإطلالة المدينة من الأعلى', shape: 'rect', radius: 9.0, halfW: 9.0, halfD: 7.5, floor: 'concrete', sky: 0x4b2f3c, fog: 0.016 },
  { id: 'ring', name: 'حلبة مغلقة', desc: 'حلبة ملاكمة بحبال وأضواء علوية حادة', shape: 'rect', radius: 6.2, halfW: 6.2, halfD: 6.2, floor: 'canvas', sky: 0x090b10, fog: 0.032 },
  { id: 'warehouse', name: 'مستودع مظلم', desc: 'إضاءة دافئة متقطعة وصناديق جانبية', shape: 'rect', radius: 9.2, halfW: 9.2, halfD: 6.8, floor: 'concrete', sky: 0x111317, fog: 0.038 },
  { id: 'corridor', name: 'ممر قتال ضيق', desc: 'أعمدة متقاربة — تكتيك وضغط عالي جدًا', shape: 'rect', radius: 8.0, halfW: 3.4, halfD: 10.5, floor: 'concrete', sky: 0x171b22, fog: 0.035 }
];

export const AI_LEVELS = {
  easy: { id: 'easy', name: 'سهل', reactDelay: 0.44, blockChance: 0.24, parryChance: 0.04, dodgeChance: 0.14, punishChance: 0.18, mistakeRate: 0.40, aggro: 0.38 },
  normal: { id: 'normal', name: 'عادي', reactDelay: 0.31, blockChance: 0.42, parryChance: 0.12, dodgeChance: 0.26, punishChance: 0.42, mistakeRate: 0.24, aggro: 0.56 },
  hard: { id: 'hard', name: 'صعب', reactDelay: 0.22, blockChance: 0.60, parryChance: 0.22, dodgeChance: 0.40, punishChance: 0.66, mistakeRate: 0.12, aggro: 0.72 },
  pro: { id: 'pro', name: 'محترف', reactDelay: 0.16, blockChance: 0.72, parryChance: 0.34, dodgeChance: 0.52, punishChance: 0.80, mistakeRate: 0.06, aggro: 0.84 }
};

export const MOVES = {
  light1:  { name: 'jab',      startup: 0.11, active: 0.09, recovery: 0.18, dmg: 9,  posture: 10, stam: 9,  reach: 1.95, lunge: 2.2, knock: 2.1, hitstun: 0.24, heavy: false },
  light2:  { name: 'cross',    startup: 0.12, active: 0.10, recovery: 0.21, dmg: 11, posture: 12, stam: 11, reach: 2.05, lunge: 2.8, knock: 2.7, hitstun: 0.28, heavy: false },
  light3:  { name: 'hook',     startup: 0.15, active: 0.11, recovery: 0.28, dmg: 15, posture: 18, stam: 14, reach: 2.15, lunge: 3.4, knock: 4.1, hitstun: 0.36, heavy: false },
  heavy:   { name: 'heavy',    startup: 0.30, active: 0.13, recovery: 0.38, dmg: 25, posture: 32, stam: 24, reach: 2.35, lunge: 4.8, knock: 6.4, hitstun: 0.48, heavy: true },
  special: { name: 'counter',  startup: 0.18, active: 0.14, recovery: 0.30, dmg: 30, posture: 40, stam: 20, reach: 2.45, lunge: 6.0, knock: 7.5, hitstun: 0.56, heavy: true },
  finisher:{ name: 'finisher', startup: 0.24, active: 0.16, recovery: 0.42, dmg: 42, posture: 50, stam: 0,  reach: 2.55, lunge: 6.5, knock: 9.0, hitstun: 0.75, heavy: true }
};

export function createFighter(id, x, z, yaw, colorMain) {
  return {
    id,
    colorMain,
    x, z, vx: 0, vz: 0,
    yaw,
    hp: 100, hpMax: 100,
    stamina: 100, stamMax: 100,
    posture: 100, postMax: 100,
    focus: 0,                  // builds up to 100 for Special
    state: 'idle',             // idle|walk|jog|sprint|stop|dodge|guard|attack|hitstun|stagger|guardbreak|ko|victory
    stateTime: 0,
    stateDur: 0,
    moveId: null,
    moveHitApplied: false,
    comboStep: 0,
    comboWindow: 0,
    blocking: false,
    blockStartTime: 0,
    parryWindow: false,
    dodgeDirX: 0, dodgeDirZ: 0,
    evadeTimer: 0,
    counterWindow: 0,
    exhausted: false,
    stepPhase: 0,
    lastStepHalf: 0,
    speed: 0,
    hitFlash: 0,
    facingLock: true,
    moveInputMag: 0
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function startAttack(f, moveId, opp) {
  const m = MOVES[moveId];
  if (!m) return false;
  if (f.state === 'hitstun' || f.state === 'stagger' || f.state === 'guardbreak' || f.state === 'ko' || f.state === 'dodge') return false;
  if (f.state === 'attack') {
    // Allow crisp light combo chain during recovery
    if (!m.heavy && f.stateTime >= MOVES[f.moveId].startup + MOVES[f.moveId].active * 0.8) {
      // chain!
    } else return false;
  }
  if (f.exhausted && moveId !== 'finisher') return false;
  if (moveId === 'special' && f.focus < 50 && f.counterWindow <= 0) return false;
  if (moveId === 'special' && f.counterWindow <= 0) f.focus = Math.max(0, f.focus - 50);
  if (f.stamina < m.stam * 0.45 && moveId !== 'finisher') return false;

  f.stamina = Math.max(0, f.stamina - m.stam);
  if (f.stamina <= 0.5) f.exhausted = true;
  f.state = 'attack';
  f.moveId = moveId;
  f.stateTime = 0;
  f.stateDur = m.startup + m.active + m.recovery;
  f.moveHitApplied = false;
  f.blocking = false;
  f.counterWindow = 0;

  // Snap slight forward step momentum toward opponent
  if (opp) {
    const targetYaw = Math.atan2(opp.x - f.x, opp.z - f.z);
    f.yaw = lerp(f.yaw, targetYaw, 0.55);
  }
  return true;
}

export function startDodge(f, inX, inZ, opp) {
  if (f.state === 'hitstun' || f.state === 'stagger' || f.state === 'guardbreak' || f.state === 'ko' || f.state === 'dodge') return false;
  if (f.state === 'attack' && f.stateTime < MOVES[f.moveId].startup + MOVES[f.moveId].active) return false;
  if (f.exhausted || f.stamina < 16) return false;

  f.stamina = Math.max(0, f.stamina - 18);
  if (f.stamina <= 0.5) f.exhausted = true;
  let dx = inX, dz = inZ;
  if (Math.hypot(dx, dz) < 0.2) {
    // Default backstep away from opponent
    if (opp) { dx = f.x - opp.x; dz = f.z - opp.z; }
    else { dx = -Math.sin(f.yaw); dz = -Math.cos(f.yaw); }
  }
  const len = Math.max(0.001, Math.hypot(dx, dz));
  f.dodgeDirX = dx / len;
  f.dodgeDirZ = dz / len;
  f.state = 'dodge';
  f.stateTime = 0;
  f.stateDur = 0.34;
  f.evadeTimer = 0.22;
  f.blocking = false;
  return true;
}

export function updateFighter(f, inp, opp, arena, dt, callbacks) {
  f.stateTime += dt;
  if (f.evadeTimer > 0) f.evadeTimer -= dt;
  if (f.counterWindow > 0) f.counterWindow -= dt;
  if (f.comboWindow > 0) f.comboWindow -= dt;
  if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 5);

  if (f.state === 'ko' || f.state === 'victory') {
    f.vx *= Math.exp(-8 * dt);
    f.vz *= Math.exp(-8 * dt);
    f.x += f.vx * dt; f.z += f.vz * dt;
    constrainArena(f, arena);
    return;
  }

  // Handle defensive blocking state transitions
  const wantsBlock = !!inp.block && !f.exhausted && (f.state === 'idle' || f.state === 'walk' || f.state === 'jog' || f.state === 'guard' || f.state === 'stop');
  if (wantsBlock) {
    if (!f.blocking) {
      f.blocking = true;
      f.blockStartTime = f.stateTime;
      f.parryWindow = true;
    }
    if (f.stateTime - f.blockStartTime > 0.24) f.parryWindow = false;
    f.state = 'guard';
  } else {
    f.blocking = false;
    f.parryWindow = false;
    if (f.state === 'guard') f.state = 'idle';
  }

  // Stamina & Posture recovery
  const regenRate = f.blocking ? 4.5 : (f.state === 'idle' ? 24 : 15);
  if (f.state !== 'attack' && f.state !== 'dodge') {
    f.stamina = Math.min(f.stamMax, f.stamina + regenRate * dt);
    if (f.exhausted && f.stamina > 24) f.exhausted = false;
    if (!f.blocking) f.posture = Math.min(f.postMax, f.posture + 14 * dt);
  }

  // Attack / Combo / Special triggers
  if (inp.light) {
    if (opp && opp.state === 'guardbreak') startAttack(f, 'finisher', opp);
    else if (f.counterWindow > 0) startAttack(f, 'special', opp);
    else if (f.state === 'attack' && f.moveId === 'light1') startAttack(f, 'light2', opp);
    else if (f.state === 'attack' && f.moveId === 'light2') startAttack(f, 'light3', opp);
    else startAttack(f, 'light1', opp);
  }
  if (inp.heavy) startAttack(f, 'heavy', opp);
  if (inp.special) startAttack(f, 'special', opp);
  if (inp.dodge) startDodge(f, inp.moveX || 0, inp.moveZ || 0, opp);

  // Facing opponent naturally with turn inertia
  if (opp && f.facingLock && f.state !== 'dodge') {
    const tgtYaw = Math.atan2(opp.x - f.x, opp.z - f.z);
    const turnSpeed = f.state === 'attack' ? 3.5 : 8.5;
    f.yaw += angleDiff(f.yaw, tgtYaw) * (1 - Math.exp(-turnSpeed * dt));
  }

  // Locomotion & Combat State Motion
  if (f.state === 'attack') {
    const m = MOVES[f.moveId];
    // Forward lunge during startup/active window
    if (f.stateTime >= m.startup * 0.5 && f.stateTime <= m.startup + m.active * 0.5) {
      f.vx = lerp(f.vx, Math.sin(f.yaw) * m.lunge, 1 - Math.exp(-16 * dt));
      f.vz = lerp(f.vz, Math.cos(f.yaw) * m.lunge, 1 - Math.exp(-16 * dt));
    } else {
      f.vx *= Math.exp(-12 * dt);
      f.vz *= Math.exp(-12 * dt);
    }
    // Check hit contact during active frames
    if (!f.moveHitApplied && opp && f.stateTime >= m.startup && f.stateTime <= m.startup + m.active) {
      const dist = Math.hypot(opp.x - f.x, opp.z - f.z);
      const ang = Math.abs(angleDiff(f.yaw, Math.atan2(opp.x - f.x, opp.z - f.z)));
      if (dist <= m.reach && ang < 0.95) {
        f.moveHitApplied = true;
        resolveHit(f, opp, m, callbacks);
      }
    }
    if (f.stateTime >= f.stateDur) {
      f.state = 'idle'; f.moveId = null; f.stateTime = 0;
    }
  } else if (f.state === 'dodge') {
    const burst = f.stateTime < 0.19 ? 7.6 : 2.1;
    f.vx = lerp(f.vx, f.dodgeDirX * burst, 1 - Math.exp(-18 * dt));
    f.vz = lerp(f.vz, f.dodgeDirZ * burst, 1 - Math.exp(-18 * dt));
    if (f.stateTime >= f.stateDur) {
      f.state = 'idle'; f.stateTime = 0;
    }
  } else if (f.state === 'hitstun' || f.state === 'stagger' || f.state === 'guardbreak') {
    f.vx *= Math.exp(-7.5 * dt);
    f.vz *= Math.exp(-7.5 * dt);
    if (f.stateTime >= f.stateDur) {
      f.state = 'idle'; f.stateTime = 0;
      if (f.posture < 15) f.posture = 60;
    }
  } else {
    // Weighted grounded locomotion with bounded acceleration & deceleration (no skating!)
    let mx = inp.moveX || 0, mz = inp.moveZ || 0;
    const mag = Math.min(1, Math.hypot(mx, mz));
    f.moveInputMag = mag;
    const fatigueFactor = f.exhausted ? 0.72 : (f.stamina < 25 ? 0.85 : 1.0);
    const MAX_ACCEL = 8.5 * fatigueFactor;
    const MAX_DECEL = 11.5;
    if (mag > 0.08) {
      const corridorScale = arena && arena.id === 'corridor' ? 0.92 : 1.0;
      const maxSpd = (f.blocking ? 2.1 : (inp.sprint && !f.exhausted ? 5.6 : (mag > 0.7 ? 3.8 : 2.3))) * corridorScale;
      const tgtVx = (mx / Math.max(mag, 0.001)) * maxSpd * mag;
      const tgtVz = (mz / Math.max(mag, 0.001)) * maxSpd * mag;
      const dvx = tgtVx - f.vx, dvz = tgtVz - f.vz;
      const dvLen = Math.hypot(dvx, dvz);
      const maxDelta = (f.blocking ? MAX_ACCEL * 0.8 : MAX_ACCEL) * dt;
      if (dvLen <= maxDelta || dvLen < 0.0001) {
        f.vx = tgtVx; f.vz = tgtVz;
      } else {
        f.vx += (dvx / dvLen) * maxDelta;
        f.vz += (dvz / dvLen) * maxDelta;
      }
      if (inp.sprint && !f.blocking && mag > 0.6) f.stamina = Math.max(0, f.stamina - 8 * dt);
      if (!f.blocking) f.state = inp.sprint ? 'sprint' : (mag > 0.7 ? 'jog' : 'walk');
    } else {
      const spd = Math.hypot(f.vx, f.vz);
      const maxDrop = MAX_DECEL * dt;
      if (spd <= maxDrop || spd < 0.0001) {
        f.vx = 0; f.vz = 0;
      } else {
        const s = (spd - maxDrop) / spd;
        f.vx *= s; f.vz *= s;
      }
      if (!f.blocking) f.state = Math.hypot(f.vx, f.vz) > 0.6 ? 'stop' : 'idle';
    }
  }

  f.x += f.vx * dt;
  f.z += f.vz * dt;
  f.speed = Math.hypot(f.vx, f.vz);

  // Sync footstep phase strictly to horizontal distance moved (no sliding!)
  if (f.speed > 0.45 && f.state !== 'dodge') {
    f.stepPhase += f.speed * dt * 2.4;
    const half = Math.floor(f.stepPhase / Math.PI);
    if (half !== f.lastStepHalf) {
      f.lastStepHalf = half;
      callbacks?.onFootstep?.(f);
    }
  }

  // Prevent fighters clipping through each other
  if (opp) {
    const dx = opp.x - f.x, dz = opp.z - f.z;
    const d = Math.hypot(dx, dz);
    const minD = 0.88;
    if (d < minD && d > 0.0001) {
      const push = (minD - d) * 0.5;
      const nx = dx / d, nz = dz / d;
      f.x -= nx * push; f.z -= nz * push;
      opp.x += nx * push; opp.z += nz * push;
    }
  }

  constrainArena(f, arena);
}

function resolveHit(att, def, move, callbacks) {
  if (def.evadeTimer > 0) {
    callbacks?.onEvade?.(def);
    return;
  }
  const dx = def.x - att.x, dz = def.z - att.z;
  const dist = Math.max(0.01, Math.hypot(dx, dz));
  const nx = dx / dist, nz = dz / dist;

  if (def.blocking) {
    if (def.parryWindow) {
      // PERFECT PARRY!
      att.state = 'stagger';
      att.stateTime = 0;
      att.stateDur = 0.72;
      att.posture = Math.max(0, att.posture - 38);
      att.vx = -nx * 4.5; att.vz = -nz * 4.5;
      def.focus = Math.min(100, def.focus + 35);
      def.counterWindow = 0.9;
      def.posture = Math.min(def.postMax, def.posture + 15);
      callbacks?.onParry?.(att, def);
      return;
    }
    // Standard Block (consumes stamina & posture, minor chip on heavy)
    const chip = move.heavy ? Math.round(move.dmg * 0.16) : 0;
    def.hp = Math.max(1, def.hp - chip);
    def.stamina = Math.max(0, def.stamina - move.stam * 0.85);
    def.posture = Math.max(0, def.posture - move.posture * 0.82);
    def.vx = nx * move.knock * 0.48;
    def.vz = nz * move.knock * 0.48;
    att.focus = Math.min(100, att.focus + 8);
    if (def.posture <= 0.5) {
      def.state = 'guardbreak';
      def.stateTime = 0;
      def.stateDur = 1.25;
      def.blocking = false;
      callbacks?.onGuardBreak?.(att, def);
    } else {
      callbacks?.onBlock?.(att, def, move);
    }
    return;
  }

  // Clean Hit! Cycle through 3 distinct physical hit reactions (left snap, right snap, gut fold)
  def.hp = Math.max(0, def.hp - move.dmg);
  def.posture = Math.max(0, def.posture - move.posture);
  def.hitFlash = 1.0;
  def.hitVariant = ((def.hitVariant || 0) + 1) % 3;
  def.vx = nx * move.knock;
  def.vz = nz * move.knock;
  att.focus = Math.min(100, att.focus + (move.heavy ? 24 : 14));

  if (def.hp <= 0) {
    def.state = 'ko';
    def.stateTime = 0;
    def.stateDur = 99;
    att.state = 'victory';
    att.stateTime = 0;
    callbacks?.onKO?.(att, def);
  } else {
    def.state = move.heavy ? 'stagger' : 'hitstun';
    def.stateTime = 0;
    def.stateDur = move.hitstun;
    callbacks?.onHit?.(att, def, move);
  }
}

export function constrainArena(f, arena) {
  const pad = 0.55;
  if (arena.shape === 'circle') {
    const d = Math.hypot(f.x, f.z);
    const maxR = arena.radius - pad;
    if (d > maxR) {
      f.x = f.x / d * maxR;
      f.z = f.z / d * maxR;
    }
  } else {
    const maxX = arena.halfW - pad;
    const maxZ = arena.halfD - pad;
    if (Math.abs(f.x) > maxX) {
      f.x = Math.sign(f.x) * maxX;
      // Subtle corridor wall bounce/damp so fighters feel real confined edge resistance
      f.vx *= arena.id === 'corridor' ? -0.25 : 0;
    }
    if (Math.abs(f.z) > maxZ) {
      f.z = Math.sign(f.z) * maxZ;
      f.vz *= 0;
    }
  }
}

/* ---------------- Fair Non-Cheating Tactical AI ---------------- */
export function createAI() {
  return {
    timer: 0.25,
    mode: 'neutral', // neutral | pressure | retreat | circle
    decision: 'idle', // idle | patrol | advance | attack | defend | retreat
    strafeSign: 1,
    blockHold: 0
  };
}

export function computeAIInput(ai, me, opp, levelId, dt) {
  const L = AI_LEVELS[levelId] || AI_LEVELS.normal;
  const inp = { moveX: 0, moveZ: 0, light: false, heavy: false, special: false, dodge: false, block: false, sprint: false };
  if (me.state === 'ko' || opp.state === 'ko') return inp;

  const dx = opp.x - me.x, dz = opp.z - me.z;
  const dist = Math.max(0.01, Math.hypot(dx, dz));
  const nx = dx / dist, nz = dz / dist;
  // Perpendicular strafe vector
  const sx = -nz * ai.strafeSign, sz = nx * ai.strafeSign;

  ai.timer -= dt;
  if (ai.blockHold > 0) { ai.blockHold -= dt; inp.block = true; }

  // Human-like delayed reaction to opponent attacking within reach
  if (opp.state === 'attack' && dist < 2.8 && me.state !== 'attack' && me.state !== 'hitstun') {
    const m = MOVES[opp.moveId];
    if (m && opp.stateTime >= L.reactDelay * 0.65 && opp.stateTime < m.startup + 0.08 && ai.blockHold <= 0) {
      const r = Math.random();
      if (r < L.parryChance) ai.blockHold = 0.16;
      else if (r < L.parryChance + L.blockChance) ai.blockHold = 0.42;
      else if (r < L.parryChance + L.blockChance + L.dodgeChance) {
        inp.dodge = true; inp.moveX = sx; inp.moveZ = sz;
      }
    }
  }

  // Decide tactical intent periodically (never robotic instant switching)
  if (ai.timer <= 0) {
    ai.timer = 0.28 + Math.random() * 0.42;
    if (Math.random() < 0.35) ai.strafeSign *= -1;
    if (me.stamina < 28 || me.posture < 32) ai.mode = 'retreat';
    else if (opp.state === 'guardbreak' || opp.state === 'stagger') ai.mode = 'pressure';
    else if (Math.random() < L.aggro) ai.mode = 'pressure';
    else ai.mode = 'circle';

    // Opportunity attack / whiff punish
    if (dist <= 2.35 && Math.random() > L.mistakeRate) {
      if (opp.state === 'guardbreak') inp.light = true;
      else if (me.counterWindow > 0 && Math.random() < L.punishChance) inp.special = true;
      else if (me.focus >= 50 && Math.random() < 0.28) inp.special = true;
      else if (Math.random() < 0.32 && me.stamina > 34) inp.heavy = true;
      else inp.light = true;
    }
  }

  // Movement according to intent & update explicit decision label
  if (inp.block) ai.decision = 'defend';
  else if (inp.light || inp.heavy || inp.special) ai.decision = 'attack';
  else if (ai.mode === 'pressure' && dist > 1.75) ai.decision = 'advance';
  else if (ai.mode === 'retreat') ai.decision = 'retreat';
  else ai.decision = 'patrol';

  if (ai.mode === 'pressure' && dist > 1.75) {
    inp.moveX = nx * 0.85 + sx * 0.28;
    inp.moveZ = nz * 0.85 + sz * 0.28;
    if (dist > 4.6) inp.sprint = true;
  } else if (ai.mode === 'retreat' && dist < 4.5) {
    inp.moveX = -nx * 0.82 + sx * 0.35;
    inp.moveZ = -nz * 0.82 + sz * 0.35;
  } else {
    // Tactical spacing & circling
    const keepDist = dist > 3.2 ? 0.5 : (dist < 1.8 ? -0.45 : 0);
    inp.moveX = nx * keepDist + sx * 0.65;
    inp.moveZ = nz * keepDist + sz * 0.65;
  }
  return inp;
}
