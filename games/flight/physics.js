/* Xl7 Realistic Flight Simulator — 6-DOF Aerodynamic Physics & Mission State */

export const AIRCRAFT = {
  c172: {
    id: 'c172',
    name: 'سيسنا 172',
    mass: 1110,
    wingArea: 16.2,
    maxThrust: 2950,
    dragCd0: 0.032,
    cl0: 0.34,
    clAlpha: 4.8,
    stallAngle: 0.29,
    maxSpeed: 76,
    cruiseSpeed: 62,
    vrSpeed: 30,
    gearRetractable: false,
    fuelMax: 210,
    fuelBurn: 0.011,
    camHeight: 5.2,
    camDist: 16,
    cockpitPos: [0, 1.32, -0.55],
    gearHeight: 1.55,
    pitchAuth: 1.45,
    rollAuth: 1.85,
    yawAuth: 1.05,
    aspectRatio: 7.4,
    isJet: false,
    wingspan: 11.0,
    length: 8.28
  },
  a320: {
    id: 'a320',
    name: 'إيرباص A320',
    mass: 68000,
    wingArea: 122.6,
    maxThrust: 242000,
    dragCd0: 0.022,
    cl0: 0.30,
    clAlpha: 4.9,
    stallAngle: 0.27,
    maxSpeed: 245,
    cruiseSpeed: 195,
    vrSpeed: 68,
    gearRetractable: true,
    fuelMax: 24000,
    fuelBurn: 0.92,
    camHeight: 11.5,
    camDist: 44,
    cockpitPos: [0, 2.55, -13.6],
    gearHeight: 3.15,
    pitchAuth: 0.95,
    rollAuth: 1.15,
    yawAuth: 0.72,
    aspectRatio: 9.5,
    isJet: true,
    wingspan: 34.1,
    length: 37.6
  },
  f16: {
    id: 'f16',
    name: 'مقاتلة F-16',
    mass: 11800,
    wingArea: 27.9,
    maxThrust: 132000,
    dragCd0: 0.018,
    cl0: 0.14,
    clAlpha: 4.3,
    stallAngle: 0.44,
    maxSpeed: 420,
    cruiseSpeed: 260,
    vrSpeed: 76,
    gearRetractable: true,
    fuelMax: 3200,
    fuelBurn: 0.85,
    camHeight: 6.8,
    camDist: 23,
    cockpitPos: [0, 1.52, -3.5],
    gearHeight: 2.05,
    pitchAuth: 2.15,
    rollAuth: 3.1,
    yawAuth: 1.35,
    aspectRatio: 3.2,
    isJet: true,
    wingspan: 9.96,
    length: 15.06
  }
};

export const WEATHERS = {
  clear: {
    id: 'clear',
    name: 'صافي',
    skyHorizon: 0x87bce8,
    fogDensity: 0.00024,
    exposure: 1.06,
    windSpeed: 2.5,
    windDir: 0.35,
    gust: 0.8,
    rain: 0,
    turb: 0.08,
    friction: 1.0
  },
  wind: {
    id: 'wind',
    name: 'رياح جانبية',
    skyHorizon: 0x93adc4,
    fogDensity: 0.00042,
    exposure: 1.0,
    windSpeed: 13.5,
    windDir: Math.PI * 0.52,
    gust: 6.2,
    rain: 0,
    turb: 0.48,
    friction: 0.96
  },
  rain: {
    id: 'rain',
    name: 'ممطر',
    skyHorizon: 0x5b6c7d,
    fogDensity: 0.00095,
    exposure: 0.9,
    windSpeed: 9.0,
    windDir: 1.15,
    gust: 3.6,
    rain: 0.72,
    turb: 0.38,
    friction: 0.62
  },
  storm: {
    id: 'storm',
    name: 'عاصفة',
    skyHorizon: 0x394552,
    fogDensity: 0.00145,
    exposure: 0.82,
    windSpeed: 18.0,
    windDir: -1.3,
    gust: 9.5,
    rain: 1.0,
    turb: 0.85,
    friction: 0.48
  },
  fog: {
    id: 'fog',
    name: 'ضباب كثيف',
    skyHorizon: 0xaab4bd,
    fogDensity: 0.0029,
    exposure: 0.95,
    windSpeed: 3.0,
    windDir: 0.2,
    gust: 1.1,
    rain: 0.12,
    turb: 0.14,
    friction: 0.88
  }
};

export const TIMES_OF_DAY = {
  day: {
    id: 'day',
    name: 'نهار',
    nightFactor: 0.0,
    sunElev: 0.85,
    sunColor: 0xfff4df,
    hemiSky: 0x99ccff,
    hemiGnd: 0x6b604b
  },
  sunset: {
    id: 'sunset',
    name: 'غروب',
    nightFactor: 0.38,
    sunElev: 0.16,
    sunColor: 0xff9a52,
    hemiSky: 0xd98f6c,
    hemiGnd: 0x3b2d26
  },
  night: {
    id: 'night',
    name: 'ليل',
    nightFactor: 0.95,
    sunElev: -0.2,
    sunColor: 0x5c7ca8,
    hemiSky: 0x20324f,
    hemiGnd: 0x101318
  }
};

export const CHALLENGES = [
  { id: 'free', name: 'طيران حر', desc: 'استكشف المطار والأجواء بحرية كاملة', aircraft: 'c172', weather: 'clear', time: 'day', mode: 'takeoff' },
  { id: 'c172_to', name: 'إقلاع سيسنا', desc: 'إقلاع سلس وصعود إلى 1500 قدم', aircraft: 'c172', weather: 'clear', time: 'day', mode: 'takeoff' },
  { id: 'c172_land', name: 'أول هبوط ناعم', desc: 'اقترب واهبط بسرعة رأسية أقل من 250 fpm', aircraft: 'c172', weather: 'clear', time: 'day', mode: 'approach', dist: 1650, alt: 110, speed: 44 },
  { id: 'a320_to', name: 'إقلاع إيرباص A320', desc: 'إدارة دفع الطائرة التجارية الثقيلة', aircraft: 'a320', weather: 'clear', time: 'day', mode: 'takeoff' },
  { id: 'a320_xwind', name: 'هبوط رياح جانبية', desc: 'صحح الانجراف الجانبي واهبط بسلام', aircraft: 'a320', weather: 'wind', time: 'sunset', mode: 'approach', dist: 2100, alt: 155, speed: 82 },
  { id: 'a320_rain', name: 'هبوط تحت المطر', desc: 'مدرج مبلل وكبح دقيق لتفادي الانزلاق', aircraft: 'a320', weather: 'rain', time: 'day', mode: 'approach', dist: 2050, alt: 150, speed: 80 },
  { id: 'a320_fog', name: 'هبوط آلي بالضباب', desc: 'رؤية شبه منعدمة ليلية بالمؤشرات', aircraft: 'a320', weather: 'fog', time: 'night', mode: 'approach', dist: 1900, alt: 135, speed: 78 },
  { id: 'storm_surv', name: 'اختراق العاصفة', desc: 'ثبت الطائرة وسط المطبات الهوائية العنيفة', aircraft: 'a320', weather: 'storm', time: 'night', mode: 'approach', dist: 2200, alt: 170, speed: 84 },
  { id: 'f16_to', name: 'إقلاع مقاتلة F-16', desc: 'تسارع خارق وصعود عمودي', aircraft: 'f16', weather: 'clear', time: 'sunset', mode: 'takeoff' },
  { id: 'f16_night', name: 'اقتراب ليلي سريع', desc: 'هبوط دقيق بالمقاتلة في الليل', aircraft: 'f16', weather: 'clear', time: 'night', mode: 'approach', dist: 2000, alt: 150, speed: 98 },
  { id: 'eng_fail', name: 'طوارئ: عطل محرك', desc: 'انزلق بدون محرك واهبط على المدرج', aircraft: 'c172', weather: 'clear', time: 'day', mode: 'approach', dist: 1350, alt: 145, speed: 40, engFail: true },
  { id: 'low_fuel', name: 'وقود حرج', desc: 'اوصل للمدرج قبل نفاد الوقود', aircraft: 'a320', weather: 'wind', time: 'sunset', mode: 'approach', dist: 1850, alt: 130, speed: 79, lowFuel: true },
  { id: 'nav_fail', name: 'عطل الملاحة', desc: 'اهبط بصرياً بدون بوصلة أو طيار آلي', aircraft: 'f16', weather: 'rain', time: 'sunset', mode: 'approach', dist: 1950, alt: 145, speed: 92, navFail: true }
];

export const PHASE_LABELS = {
  lineup: 'على المدرج',
  takeoff: 'إقلاع',
  climb: 'صعود',
  cruise: 'تحليق',
  approach: 'اقتراب',
  landing: 'هبوط',
  parked: 'توقف آمن',
  crash: 'تحطم'
};

const G = 9.80665;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFlightState(cfg = {}) {
  const ch = CHALLENGES.find(c => c.id === cfg.challenge) || CHALLENGES[0];
  const aircraftId = AIRCRAFT[cfg.aircraft] ? cfg.aircraft : (ch.aircraft || 'c172');
  const weatherId = WEATHERS[cfg.weather] ? cfg.weather : (ch.weather || 'clear');
  const timeId = TIMES_OF_DAY[cfg.time] ? cfg.time : (ch.time || 'day');
  const ac = AIRCRAFT[aircraftId];
  const wx = WEATHERS[weatherId];
  const rwyLen = aircraftId === 'a320' ? 2400 : aircraftId === 'f16' ? 2200 : 1900;
  const isApproach = ch.mode === 'approach';

  const startZ = isApproach ? (rwyLen * 0.5 + (ch.dist || 1700)) : (rwyLen * 0.5 - 120);
  const startY = isApproach ? (ch.alt || 130) : ac.gearHeight;
  const initSpeed = isApproach ? (ch.speed || ac.cruiseSpeed * 0.72) : 0;

  return {
    aircraftId,
    weatherId,
    timeId,
    assist: cfg.assist || 'realistic',
    rwyLen,
    x: 0,
    y: startY,
    z: startZ,
    vx: 0,
    vy: 0,
    vz: -initSpeed,
    pitch: isApproach ? -0.045 : 0,
    yaw: 0,
    roll: 0,
    pRate: 0,
    qRate: 0,
    rRate: 0,
    throttle: isApproach ? 0.52 : 0.0,
    gear: 1,
    gearTarget: 1,
    flaps: isApproach ? 0.35 : 0,
    flapsTarget: isApproach ? 0.35 : 0,
    spoilers: 0,
    spoilersTarget: 0,
    brakes: 0,
    landingLights: timeId === 'night' || isApproach,
    taxiLights: timeId === 'night',
    electricalOn: true,
    apEnabled: false,
    apTargetAlt: Math.max(180, startY),
    apTargetHdg: 0,
    navFailed: !!ch.navFail,
    trim: 0,
    engineFailed: !!ch.engFail,
    engineTemp: isApproach ? 520 : 180,
    fuel: ch.lowFuel ? ac.fuelMax * 0.075 : ac.fuelMax * 0.88,
    ias: initSpeed,
    alt: startY,
    vsFpm: 0,
    loadG: 1.0,
    phase: isApproach ? 'approach' : 'lineup',
    radioMsg: isApproach
      ? (ch.engFail ? 'طوارئ: انقطع المحرك — حافظ على سرعة الانزلاق وتوجه للمدرج.' : 'برج المراقبة: أنت على خط الاقتراب، مسموح بالهبوط على المدرج 36.')
      : 'برج المراقبة: جاهز على المدرج 36 — زد الدفع للإقلاع.',
    windX: Math.sin(wx.windDir) * wx.windSpeed,
    windZ: Math.cos(wx.windDir) * wx.windSpeed,
    turbulenceShake: 0,
    onGround: !isApproach,
    stallWarn: false,
    gpwsPullUp: false,
    gearWarn: false,
    lowFuelWarn: false,
    egtWarn: false,
    hydroplaning: false,
    overspeed: false,
    calloutPending: 0,
    _lastCalloutAlt: 9999,
    touchdownCount: 0,
    lastTouchdownFpm: 0,
    crashed: false,
    crashReason: '',
    parkedSuccess: false,
    hardLanding: false,
    score: 100,
    maxAlt: startY,
    flightTime: 0,
    hasTakenOff: isApproach,
    hasTouchedDown: false
  };
}

export function stepFlightPhysics(sim, inp, dt, groundHeightAt) {
  if (sim.crashed || sim.parkedSuccess) return;
  const ac = AIRCRAFT[sim.aircraftId] || AIRCRAFT.c172;
  const wx = WEATHERS[sim.weatherId] || WEATHERS.clear;
  const assistMul = sim.assist === 'arcade' ? 0.62 : sim.assist === 'assist' ? 0.82 : 1.0;

  sim.flightTime += dt;

  // Throttle & systems
  if (inp.throttleDelta) {
    sim.throttle = clamp(sim.throttle + inp.throttleDelta * dt, 0, 1);
  }
  sim.gear += (sim.gearTarget - sim.gear) * Math.min(1, dt * 1.4);
  sim.flaps += (sim.flapsTarget - sim.flaps) * Math.min(1, dt * 1.2);
  sim.spoilers += (sim.spoilersTarget - sim.spoilers) * Math.min(1, dt * 3.0);
  sim.brakes += ((inp.brakes ? 1 : 0) - sim.brakes) * Math.min(1, dt * 8.0);

  // Dynamic wind & gusts
  const gustWave = Math.sin(sim.flightTime * 0.7) * 0.55 + Math.sin(sim.flightTime * 1.9 + 1.3) * 0.45;
  const wxSpeed = Math.max(0, wx.windSpeed + gustWave * wx.gust);
  sim.windX = Math.sin(wx.windDir) * wxSpeed;
  sim.windZ = Math.cos(wx.windDir) * wxSpeed;

  // Fuel & engine state
  const engineActive = sim.electricalOn && !sim.engineFailed && sim.fuel > 0.05;
  if (engineActive) {
    const burn = ac.fuelBurn * (0.14 + sim.throttle * 0.86) * dt;
    sim.fuel = Math.max(0, sim.fuel - burn);
  }
  if (sim.fuel <= 0.05 && !sim.engineFailed) {
    sim.engineFailed = true;
    sim.radioMsg = 'تحذير حرج: نفد الوقود وتوقف المحرك!';
  }
  const targetTemp = engineActive ? (220 + sim.throttle * 675 + (sim.throttle > 0.96 ? 85 : 0)) : Math.max(40, sim.engineTemp - 35 * dt);
  sim.engineTemp += (targetTemp - sim.engineTemp) * Math.min(1, dt * 1.3);
  sim.egtWarn = sim.electricalOn && sim.engineTemp > 890;
  sim.lowFuelWarn = sim.fuel / ac.fuelMax < 0.14;

  // Ground elevation and AGL
  const gndY = groundHeightAt ? groundHeightAt(sim.x, sim.z) : 0;
  const gearDrop = ac.gearHeight * (0.35 + 0.65 * sim.gear);
  const agl = Math.max(0, sim.y - (gndY + gearDrop));

  // Air-relative velocity vector
  const rvx = sim.vx - sim.windX * (sim.onGround ? 0.35 : 1.0);
  const rvy = sim.vy;
  const rvz = sim.vz - sim.windZ * (sim.onGround ? 0.35 : 1.0);
  const airspeed = Math.hypot(rvx, rvy, rvz);
  const rho = 1.225 * Math.exp(-Math.max(0, sim.y) / 8500);
  const qbar = 0.5 * rho * airspeed * airspeed;

  // Local basis from Euler YXZ (forward = -Z in local frame)
  const cp = Math.cos(sim.pitch), sp = Math.sin(sim.pitch);
  const cy = Math.cos(sim.yaw), sy = Math.sin(sim.yaw);
  const cr = Math.cos(sim.roll), sr = Math.sin(sim.roll);

  const fwdX = -sy * cp;
  const fwdY = sp;
  const fwdZ = -cy * cp;

  const rightX = cy * cr + sy * sp * sr;
  const rightY = cp * sr;
  const rightZ = -sy * cr + cy * sp * sr;

  const upX = sy * sp * cr - cy * sr;
  const upY = cp * cr;
  const upZ = cy * sp * cr + sy * sr;

  // Forward airspeed & angle of attack
  const fwdSpeed = rvx * fwdX + rvy * fwdY + rvz * fwdZ;
  const upSpeed = rvx * upX + rvy * upY + rvz * upZ;
  const sideSpeed = rvx * rightX + rvy * rightY + rvz * rightZ;
  const aoa = Math.abs(fwdSpeed) > 4 ? clamp(Math.atan2(-upSpeed, Math.max(1, fwdSpeed)), -0.75, 0.75) : 0;

  // Control inputs (with optional autopilot)
  let pitchCmd = inp.pitch + sim.trim * 0.45;
  let rollCmd = inp.roll;
  let yawCmd = inp.yaw;

  if (sim.apEnabled && !sim.onGround && !sim.navFailed && sim.electricalOn) {
    const altErr = sim.apTargetAlt - sim.y;
    const desPitch = clamp(altErr * 0.0045, -0.18, 0.22);
    pitchCmd += clamp((desPitch - sim.pitch) * 2.2, -0.65, 0.65);
    const hdgErr = Math.atan2(Math.sin(sim.apTargetHdg - sim.yaw), Math.cos(sim.apTargetHdg - sim.yaw));
    const desRoll = clamp(hdgErr * 0.9, -0.45, 0.45);
    rollCmd += clamp((desRoll - sim.roll) * 2.0, -0.65, 0.65);
    if (Math.abs(inp.pitch) > 0.35 || Math.abs(inp.roll) > 0.35) {
      sim.apEnabled = false;
      sim.radioMsg = 'تم فصل الطيار الآلي يدوياً.';
    }
  }

  // Control authority scales with airspeed
  const auth = clamp((airspeed - 6) / Math.max(18, ac.vrSpeed * 0.7), 0.12, 1.35);
  const targetP = -pitchCmd * ac.pitchAuth * auth;
  const targetR = -rollCmd * ac.rollAuth * auth;
  const targetY = -yawCmd * ac.yawAuth * (sim.onGround ? clamp(airspeed / 18, 0.25, 1.0) : auth * 0.75);

  if (sim.onGround) {
    // Nose-wheel steering on ground, allow rotation near Vr
    sim.rRate += (targetY - sim.rRate) * Math.min(1, dt * 6.5);
    sim.yaw += sim.rRate * dt;
    const noseLift = airspeed > ac.vrSpeed * 0.72 ? (-pitchCmd * 0.65) : 0;
    const desiredPitch = clamp(noseLift * 0.22, -0.04, 0.24);
    sim.pitch += (desiredPitch - sim.pitch) * Math.min(1, dt * 4.5);
    sim.roll *= Math.max(0, 1 - dt * 10);
    sim.pRate = 0;
    sim.qRate = 0;
  } else {
    sim.pRate += (targetP - sim.pRate) * Math.min(1, dt * 5.2);
    sim.qRate += (targetR - sim.qRate) * Math.min(1, dt * 6.2);
    sim.rRate += (targetY - sim.rRate) * Math.min(1, dt * 4.5);

    // Subtle weather turbulence torque
    const turb = wx.turb * assistMul * (0.35 + clamp(airspeed / ac.cruiseSpeed, 0.2, 1.2));
    const tPitch = Math.sin(sim.flightTime * 4.3) * turb * 0.09;
    const tRoll = Math.cos(sim.flightTime * 5.1) * turb * 0.18;

    sim.pitch = clamp(sim.pitch + (sim.pRate + tPitch) * dt, -1.25, 1.25);
    sim.roll = clamp(sim.roll + (sim.qRate + tRoll) * dt, -Math.PI * 0.92, Math.PI * 0.92);
    // Natural bank-to-turn coordination
    const bankTurn = -Math.sin(sim.roll) * (G / Math.max(25, airspeed)) * 0.85;
    sim.yaw += (sim.rRate + bankTurn) * dt;
    if (Math.abs(rollCmd) < 0.05 && sim.assist !== 'realistic') {
      sim.roll *= Math.max(0, 1 - dt * 0.9);
    }
  }

  // Lift & Drag
  const stallFactor = Math.abs(aoa) > ac.stallAngle
    ? Math.max(0.28, 1 - (Math.abs(aoa) - ac.stallAngle) * 2.4)
    : 1.0;
  const flapCl = sim.flaps * 0.65;
  const rawCl = (ac.cl0 + flapCl + ac.clAlpha * aoa) * stallFactor;
  const cl = clamp(rawCl, -1.1, 2.25);
  const groundEffect = agl < ac.wingspan * 0.8 ? (1 + 0.18 * (1 - agl / (ac.wingspan * 0.8))) : 1.0;
  const liftMag = qbar * ac.wingArea * cl * groundEffect;

  const inducedCd = (cl * cl) / (Math.PI * ac.aspectRatio * 0.82);
  const flapCd = sim.flaps * 0.075;
  const gearCd = sim.gear * 0.022;
  const spoilerCd = sim.spoilers * 0.16;
  const cd = ac.dragCd0 + inducedCd + flapCd + gearCd + spoilerCd;
  const dragMag = qbar * ac.wingArea * cd;

  // Thrust
  const altThrustFactor = Math.max(0.28, rho / 1.225);
  const thrustMag = engineActive ? ac.maxThrust * sim.throttle * altThrustFactor : 0;

  // Sum forces in world frame
  let fx = fwdX * thrustMag + upX * liftMag;
  let fy = fwdY * thrustMag + upY * liftMag - ac.mass * G;
  let fz = fwdZ * thrustMag + upZ * liftMag;

  // Aerodynamic drag opposing air-relative velocity
  if (airspeed > 0.2) {
    fx -= (rvx / airspeed) * dragMag;
    fy -= (rvy / airspeed) * dragMag;
    fz -= (rvz / airspeed) * dragMag;
  }

  // Side-slip stabilization force (weathervane effect)
  const sideDrag = qbar * ac.wingArea * 0.45 * sideSpeed * 0.06;
  fx -= rightX * sideDrag;
  fy -= rightY * sideDrag;
  fz -= rightZ * sideDrag;

  // Ground reactions, rolling resistance, brakes & hydroplaning
  sim.hydroplaning = false;
  if (sim.onGround) {
    const onRunway = Math.abs(sim.x) < 28 && Math.abs(sim.z) < sim.rwyLen * 0.56;
    const surfaceFric = onRunway ? wx.friction : wx.friction * 0.52;
    const groundSpd = Math.hypot(sim.vx, sim.vz);
    if (wx.rain > 0.45 && groundSpd > 38 && sim.brakes > 0.25) {
      sim.hydroplaning = true;
    }
    const hydroMul = sim.hydroplaning ? 0.36 : 1.0;
    const rollingMu = onRunway ? 0.022 : 0.095;
    const brakeMu = sim.brakes * 0.68 * surfaceFric * hydroMul;
    const normalForce = Math.max(0, ac.mass * G - fy);
    const groundDrag = (rollingMu + brakeMu) * normalForce;
    if (groundSpd > 0.15) {
      fx -= (sim.vx / groundSpd) * groundDrag;
      fz -= (sim.vz / groundSpd) * groundDrag;
    }
    // Keep wheels aligned on ground (suppress lateral skid)
    const latVel = sim.vx * rightX + sim.vz * rightZ;
    const latKill = ac.mass * latVel * surfaceFric * 5.2;
    fx -= rightX * latKill;
    fz -= rightZ * latKill;
    if (groundSpd < 1.2 && sim.throttle < 0.08 && sim.brakes > 0.3) {
      sim.vx *= 0.85;
      sim.vz *= 0.85;
    }
  }

  // Semi-implicit Euler integration
  const ax = fx / ac.mass;
  const ay = fy / ac.mass;
  const az = fz / ac.mass;
  sim.vx += ax * dt;
  sim.vy += ay * dt;
  sim.vz += az * dt;

  // Clamp extreme speeds for numerical stability
  const totalSpd = Math.hypot(sim.vx, sim.vy, sim.vz);
  if (totalSpd > ac.maxSpeed * 1.18) {
    const s = (ac.maxSpeed * 1.18) / totalSpd;
    sim.vx *= s; sim.vy *= s; sim.vz *= s;
  }

  sim.x += sim.vx * dt;
  sim.y += sim.vy * dt;
  sim.z += sim.vz * dt;

  // Ground contact & touchdown evaluation
  const newGndY = groundHeightAt ? groundHeightAt(sim.x, sim.z) : 0;
  const minY = newGndY + gearDrop;
  if (sim.y <= minY) {
    const impactVy = sim.vy;
    const onRunway = Math.abs(sim.x) < 28 && Math.abs(sim.z) < sim.rwyLen * 0.56;
    if (!sim.onGround) {
      const fpm = Math.abs(impactVy * 196.85);
      sim.lastTouchdownFpm = fpm;
      sim.touchdownCount++;
      if (sim.gear < 0.65) {
        sim.crashed = true;
        sim.crashReason = 'هبوط بدون إنزال عجلات الهبوط!';
        sim.phase = 'crash';
        sim.score = Math.max(0, Math.round(sim.score * 0.2));
      } else if (fpm > 1150 * (assistMul === 1 ? 1 : 1.35) || Math.abs(sim.roll) > 0.52) {
        sim.crashed = true;
        sim.crashReason = Math.abs(sim.roll) > 0.52 ? 'انحراف جانبي حاد أثناء ملامسة المدرج!' : `هبوط عنيف جداً (${Math.round(fpm)} fpm)!`;
        sim.phase = 'crash';
        sim.score = Math.max(0, Math.round(sim.score * 0.3));
      } else {
        sim.hasTouchedDown = true;
        if (!onRunway) {
          sim.score = Math.max(20, sim.score - 22);
          sim.radioMsg = 'تنبيه: لامست الأرض خارج المدرج!';
        } else if (fpm > 460) {
          sim.hardLanding = true;
          sim.score = Math.max(30, sim.score - 18);
          sim.radioMsg = `هبوط قوي (${Math.round(fpm)} fpm) — فعّل المكابح لتخفيف السرعة.`;
        } else {
          sim.radioMsg = `ملامسة ناعمة (${Math.round(fpm)} fpm) — أحسنت! اكبح للتوقف الكامل.`;
        }
      }
    }
    sim.y = minY;
    if (sim.vy < 0) sim.vy = 0;
    sim.onGround = true;
  } else {
    sim.onGround = false;
    if (sim.y - minY > 6) sim.hasTakenOff = true;
  }

  // Telemetry & warnings
  sim.ias = Math.max(0, airspeed * Math.sqrt(rho / 1.225));
  sim.alt = Math.max(0, sim.y - newGndY);
  sim.maxAlt = Math.max(sim.maxAlt, sim.alt);
  sim.vsFpm = sim.vy * 196.8504;
  sim.loadG = clamp((liftMag / (ac.mass * G)) + (sim.onGround ? 1 : 0), -2.5, 9.0);
  if (sim.onGround) sim.loadG = 1.0;

  sim.stallWarn = !sim.onGround && (Math.abs(aoa) > ac.stallAngle * 0.88 || (sim.ias < ac.vrSpeed * 0.78 && agl > 12));
  sim.overspeed = sim.ias > ac.maxSpeed * 0.96;
  sim.gpwsPullUp = !sim.onGround && agl < 110 && sim.vsFpm < -950;
  sim.gearWarn = !sim.onGround && agl < 105 && sim.vsFpm < -250 && sim.gearTarget < 0.5 && ac.gearRetractable;
  sim.turbulenceShake = (sim.stallWarn ? 0.65 : 0) + (sim.overspeed ? 0.45 : 0) + (wx.turb * (sim.onGround ? 0.25 : 0.75)) + (sim.onGround && sim.ias > 25 ? 0.12 : 0);

  // Altitude callouts during approach
  if (!sim.onGround && sim.vsFpm < -120) {
    const altFt = agl * 3.28084;
    for (const mark of [500, 200, 100, 50, 20]) {
      if (altFt <= mark && sim._lastCalloutAlt > mark) {
        sim._lastCalloutAlt = mark;
        sim.calloutPending = mark;
        break;
      }
    }
  } else if (agl > 220) {
    sim._lastCalloutAlt = 9999;
  }

  // Flight phase & successful landing detection
  if (sim.crashed) {
    sim.phase = 'crash';
  } else if (sim.onGround) {
    const gSpd = Math.hypot(sim.vx, sim.vz);
    if (sim.hasTakenOff && sim.hasTouchedDown && gSpd < 4.5) {
      sim.parkedSuccess = true;
      sim.phase = 'parked';
      sim.score = clamp(Math.round(sim.score), 20, 100);
      sim.radioMsg = 'برج المراقبة: توقف آمن مكتمل — رحلة موفقة!';
    } else if (sim.hasTouchedDown) {
      sim.phase = 'landing';
    } else if (gSpd > 8) {
      sim.phase = 'takeoff';
    } else {
      sim.phase = 'lineup';
    }
  } else {
    if (sim.vsFpm > 250 && sim.alt < 500) sim.phase = 'climb';
    else if (sim.alt < 320 && sim.vsFpm < -100 && Math.abs(sim.z) < sim.rwyLen * 1.9) sim.phase = 'approach';
    else sim.phase = 'cruise';
  }
}
