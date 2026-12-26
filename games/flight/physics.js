/* Xl7 Realistic Flight Simulator — Aerodynamics, Ground Physics, Weather, Failures & Flight Phases */

export const AIRCRAFT = {
  c172: {
    id: 'c172',
    name: 'سيسنا 172 (خفيفة)',
    role: 'تدريب · تحكم حساس',
    massEmpty: 757,       // kg
    fuelMax: 160,         // kg
    fuelBurn: 0.011,      // kg/s at full power
    wingArea: 16.2,       // m^2
    aspectRatio: 7.4,
    cl0: 0.30,
    clAlpha: 4.8,
    clMax: 1.52,
    clFlap: 0.55,
    cd0: 0.030,
    cdFlap: 0.045,
    cdGear: 0.008,        // fixed gear
    cdSpoiler: 0.06,
    maxThrust: 2600,      // N (prop equivalent at low speed)
    cruiseSpeed: 62,      // m/s (~120 kt)
    stallSpeed: 24,       // m/s (~47 kt)
    vRotate: 29,          // m/s (~56 kt)
    vMax: 85,             // m/s (~165 kt)
    pitchAuth: 1.65,
    rollAuth: 2.35,
    yawAuth: 1.15,
    dampPitch: 3.1,
    dampRoll: 3.4,
    dampYaw: 2.6,
    spoolRate: 2.8,
    brakeForce: 4200,
    gearHeight: 1.35,
    gearRetractable: false,
    maxLoadG: 3.8,
    maxTouchdownFpm: 520,
    camDist: 10.5,
    camHeight: 2.9,
    cockpitPos: [0, 1.55, -0.35],
    wingSpan: 11.0,
    length: 8.2,
    type: 'prop'
  },
  f16: {
    id: 'f16',
    name: 'F-16 Viper (مقاتلة)',
    role: 'سرعة عالية · رشاقة فائقة',
    massEmpty: 8570,
    fuelMax: 3100,
    fuelBurn: 0.85,
    wingArea: 27.87,
    aspectRatio: 3.2,
    cl0: 0.08,
    clAlpha: 3.6,
    clMax: 1.48,
    clFlap: 0.42,
    cd0: 0.022,
    cdFlap: 0.038,
    cdGear: 0.025,
    cdSpoiler: 0.14,
    maxThrust: 129000,    // afterburner N
    cruiseSpeed: 165,
    stallSpeed: 54,
    vRotate: 72,
    vMax: 340,
    pitchAuth: 2.55,
    rollAuth: 3.65,
    yawAuth: 1.25,
    dampPitch: 2.4,
    dampRoll: 2.9,
    dampYaw: 2.4,
    spoolRate: 1.35,
    brakeForce: 68000,
    gearHeight: 1.75,
    gearRetractable: true,
    maxLoadG: 9.0,
    maxTouchdownFpm: 650,
    camDist: 16.5,
    camHeight: 4.1,
    cockpitPos: [0, 1.98, -3.1],
    wingSpan: 10.0,
    length: 15.0,
    type: 'fighter'
  },
  a320: {
    id: 'a320',
    name: 'A320 (طائرة ركاب ثقيلة)',
    role: 'وزن ضخم · قصور ذاتي عالي',
    massEmpty: 42600,
    fuelMax: 18500,
    fuelBurn: 0.72,
    wingArea: 122.6,
    aspectRatio: 9.5,
    cl0: 0.28,
    clAlpha: 5.1,
    clMax: 1.62,
    clFlap: 0.85,
    cd0: 0.024,
    cdFlap: 0.055,
    cdGear: 0.022,
    cdSpoiler: 0.12,
    maxThrust: 240000,
    cruiseSpeed: 150,
    stallSpeed: 58,
    vRotate: 72,
    vMax: 245,
    pitchAuth: 0.92,
    rollAuth: 1.05,
    yawAuth: 0.62,
    dampPitch: 3.9,
    dampRoll: 4.2,
    dampYaw: 3.2,
    spoolRate: 0.55,      // realistic turbofan lag
    brakeForce: 290000,
    gearHeight: 3.1,
    gearRetractable: true,
    maxLoadG: 2.5,
    maxTouchdownFpm: 460,
    camDist: 38.0,
    camHeight: 9.2,
    cockpitPos: [0, 3.65, -13.6],
    wingSpan: 34.0,
    length: 36.0,
    type: 'airliner'
  }
};

export const WEATHERS = {
  clear: {
    id: 'clear', name: 'صحو صافي',
    windSpeed: 3, windDir: 0.4, gust: 1.0, turbulence: 0.08,
    rain: 0, fogDensity: 0.00018, wetRunway: false, cloudDensity: 0.35,
    skyTop: 0x2060a8, skyHorizon: 0x9ecae8, sunColor: 0xfff3dc, sunInt: 2.6, hemiInt: 0.95, exposure: 1.08
  },
  crosswind: {
    id: 'crosswind', name: 'رياح جانبية قوية',
    windSpeed: 16, windDir: Math.PI / 2, gust: 6.5, turbulence: 0.55,
    rain: 0, fogDensity: 0.00028, wetRunway: false, cloudDensity: 0.55,
    skyTop: 0x3b6389, skyHorizon: 0xaab8c4, sunColor: 0xfde8c4, sunInt: 2.1, hemiInt: 0.88, exposure: 1.05
  },
  rain: {
    id: 'rain', name: 'أمطار ومدرج مبلل',
    windSpeed: 10, windDir: 1.1, gust: 4.0, turbulence: 0.48,
    rain: 0.85, fogDensity: 0.00095, wetRunway: true, cloudDensity: 0.88,
    skyTop: 0x283546, skyHorizon: 0x5c6d7d, sunColor: 0xc8d8ea, sunInt: 1.15, hemiInt: 0.72, exposure: 1.0
  },
  fog: {
    id: 'fog', name: 'ضباب كثيف',
    windSpeed: 4, windDir: 0.8, gust: 1.5, turbulence: 0.18,
    rain: 0.15, fogDensity: 0.0032, wetRunway: true, cloudDensity: 0.95,
    skyTop: 0x62707c, skyHorizon: 0x8f9ba6, sunColor: 0xd9dee3, sunInt: 0.85, hemiInt: 0.78, exposure: 0.98
  },
  storm: {
    id: 'storm', name: 'عاصفة واضطراب',
    windSpeed: 22, windDir: 1.45, gust: 11.0, turbulence: 1.0,
    rain: 1.0, fogDensity: 0.00145, wetRunway: true, cloudDensity: 1.0,
    skyTop: 0x121926, skyHorizon: 0x2c394b, sunColor: 0x90a8c4, sunInt: 0.62, hemiInt: 0.48, exposure: 1.05
  }
};

export const TIMES_OF_DAY = {
  day:    { id: 'day', name: 'نهار', sunElev: 0.68, sunAz: 0.7, mult: 1.0, nightFactor: 0.0 },
  sunset: { id: 'sunset', name: 'غروب', sunElev: 0.14, sunAz: 1.25, mult: 0.82, nightFactor: 0.45 },
  dawn:   { id: 'dawn', name: 'شروق', sunElev: 0.18, sunAz: -1.1, mult: 0.85, nightFactor: 0.35 },
  night:  { id: 'night', name: 'ليل', sunElev: -0.25, sunAz: 0.5, mult: 0.22, nightFactor: 1.0 }
};

export const CHALLENGES = [
  { id: 'free', name: 'رحلة حرة', desc: 'إقلاع وهبوط ومناورة كاملة', aircraft: 'c172', weather: 'clear', time: 'day', start: 'runway', fuelFrac: 0.85 },
  { id: 'takeoff', name: 'تدريب الإقلاع', desc: 'تاكسي وإقلاع آمن على خط المدرج', aircraft: 'c172', weather: 'clear', time: 'day', start: 'taxi', fuelFrac: 0.75 },
  { id: 'landing', name: 'تدريب الهبوط', desc: 'اقتراب نهائي وهبوط ناعم', aircraft: 'c172', weather: 'clear', time: 'day', start: 'approach', fuelFrac: 0.5 },
  { id: 'crosswind', name: 'هبوط رياح جانبية', desc: 'قاوم الانجراف الجانبي حتى اللمس', aircraft: 'a320', weather: 'crosswind', time: 'day', start: 'approach', fuelFrac: 0.45 },
  { id: 'night', name: 'هبوط ليلي', desc: 'اعتمد على أضواء المدرج والعدادات', aircraft: 'a320', weather: 'clear', time: 'night', start: 'approach', fuelFrac: 0.4 },
  { id: 'rain', name: 'هبوط في المطر', desc: 'مدرج مبلل ومسافة فرملة أطول', aircraft: 'a320', weather: 'rain', time: 'sunset', start: 'approach', fuelFrac: 0.4 },
  { id: 'engine_fail', name: 'فشل محرك طارئ', desc: 'اهبط بالطائرة شراعيًا بدون محرك', aircraft: 'c172', weather: 'clear', time: 'day', start: 'air_fail', fuelFrac: 0.6, failure: 'engine' },
  { id: 'low_fuel', name: 'نقص وقود حرج', desc: 'وقود يكفي لدقائق — اختصر المسار للمدرج', aircraft: 'f16', weather: 'crosswind', time: 'sunset', start: 'approach_far', fuelFrac: 0.045 },
  { id: 'nav_fail', name: 'عطل أجهزة الملاحة', desc: 'الرادار معطّل — اعتمد على الرؤية الحقيقية', aircraft: 'f16', weather: 'fog', time: 'dawn', start: 'approach_far', fuelFrac: 0.5, failure: 'nav' },
  { id: 'mountain', name: 'مسار الجبال الصعب', desc: 'حافظ على الارتفاع بين القمم والضباب', aircraft: 'f16', weather: 'storm', time: 'sunset', start: 'mountain', fuelFrac: 0.7 },
  { id: 'low_vis', name: 'رؤية شبه منعدمة', desc: 'هبوط بالعدادات في ضباب كثيف', aircraft: 'a320', weather: 'fog', time: 'dawn', start: 'approach', fuelFrac: 0.4 },
  { id: 'short_rwy', name: 'مدرج قصير', desc: 'استخدم الفلاب والسبويلر والفرملة القصوى', aircraft: 'f16', weather: 'rain', time: 'day', start: 'approach', fuelFrac: 0.35, shortRunway: true },
  { id: 'heavy_to', name: 'إقلاع بوزن ثقيل', desc: 'وقود كامل — سرعة إقلاع ومسافة أطول', aircraft: 'a320', weather: 'crosswind', time: 'day', start: 'runway', fuelFrac: 1.0 }
];

export const RUNWAY = {
  x: 0,
  z: 0,
  length: 1900,
  shortLength: 1050,
  width: 48,
  elevation: 0
};

export function createFlightState(cfg) {
  const ac = AIRCRAFT[cfg.aircraft] || AIRCRAFT.c172;
  const ch = CHALLENGES.find(c => c.id === cfg.challenge) || CHALLENGES[0];
  const rwyLen = ch.shortRunway ? RUNWAY.shortLength : RUNWAY.length;

  const state = {
    aircraftId: ac.id,
    weatherId: cfg.weather || ch.weather || 'clear',
    timeId: cfg.time || ch.time || 'day',
    assist: cfg.assist || 'realistic', // beginner | realistic | hardcore
    challengeId: ch.id,
    rwyLen,

    // Position & attitude (world meters, Y up, runway aligned along -Z)
    x: 0, y: ac.gearHeight, z: rwyLen * 0.44,
    vx: 0, vy: 0, vz: 0,
    pitch: 0, roll: 0, yaw: 0,          // rad (yaw=0 faces -Z)
    pRate: 0, qRate: 0, rRate: 0,       // local roll/pitch/yaw rates (rad/s)

    // Propulsion & systems
    fuel: ac.fuelMax * (ch.fuelFrac ?? 0.8),
    throttle: 0,
    engineRpm: 0.14,
    engineTemp: 320,                    // C
    engineFailed: ch.failure === 'engine',
    navFailed: ch.failure === 'nav',
    electricalOn: true,
    landingLights: true,
    taxiLights: true,

    // Surfaces & gear
    flaps: 0,                           // 0, 0.35, 0.7, 1.0
    flapsTarget: 0,
    gear: 1,                            // 1 = down, 0 = up
    gearTarget: 1,
    spoilers: 0,                        // 0..1
    spoilersTarget: 0,
    brakes: 0,                          // 0..1
    trim: 0,                            // -1..1
    aileronAnim: 0,
    elevatorAnim: 0,
    rudderAnim: 0,
    gearCompress: 0,
    propAngle: 0,

    // Autopilot
    apEnabled: false,
    apTargetAlt: 450,
    apTargetHdg: 0,

    // Derived aerodynamics
    ias: 0,
    tas: 0,
    groundSpeed: 0,
    alt: 0,
    altAgl: 0,
    vs: 0,                              // m/s
    vsFpm: 0,
    aoa: 0,                             // rad
    slip: 0,
    loadG: 1,
    airDensity: 1.225,
    windX: 0, windZ: 0,
    turbulenceShake: 0,
    stall: false,
    stallWarn: false,
    overspeed: false,
    onGround: true,
    onRunway: true,
    groundEffect: 0,

    // Flight phases & scoring
    phase: 'LINEUP',
    lastTouchdownFpm: 0,
    touchdownCount: 0,
    hardLanding: false,
    crashed: false,
    crashReason: '',
    parkedSuccess: false,
    flightTime: 0,
    maxAlt: 0,
    maxSpeed: 0,
    score: 100,
    damage: 0,
    gpwsPullUp: false,
    gearWarn: false,
    egtWarn: false,
    lowFuelWarn: false,
    hydroplaning: false,
    lastCalloutAlt: 9999,
    v1Called: false,
    radioMsg: 'برج المراقبة: المسار سالك، جاهز للإقلاع.',
    radioTimer: 6,
    cgOffset: 0,
    telemetry: { alt: 0, ias: 0, tas: 0, aoa: 0, cl: 0, cd: 0, lift: 0, drag: 0, thrust: 0, cg: 0, phase: 'LINEUP' }
  };

  // Apply starting scenario
  if (ch.start === 'taxi') {
    state.x = 46;
    state.z = rwyLen * 0.42;
    state.yaw = Math.PI * 0.5; // angled toward runway line-up
    state.phase = 'TAXI';
    state.radioMsg = 'برج المراقبة: تحرك ببطء للمدرج واصطف للإقلاع.';
  } else if (ch.start === 'runway') {
    state.x = 0; state.y = ac.gearHeight; state.z = rwyLen * 0.44;
    state.phase = 'LINEUP';
    state.flapsTarget = state.flaps = ac.type === 'airliner' ? 0.35 : 0.0;
    state.radioMsg = 'برج المراقبة: مصرح بالإقلاع — ارفع الوقود تدريجيًا.';
  } else if (ch.start === 'approach' || ch.start === 'approach_far') {
    const dist = ch.start === 'approach_far' ? 3200 : 1850;
    const alt = ch.start === 'approach_far' ? 255 : 138;
    const spd = ac.stallSpeed * 1.48;
    state.x = ch.id === 'crosswind' ? 42 : 0;
    state.y = alt + ac.gearHeight;
    state.z = dist;
    state.vx = 0;
    state.vy = -spd * 0.055;
    state.vz = -spd;
    state.throttle = ac.type === 'fighter' ? 0.52 : 0.44;
    state.engineRpm = state.throttle;
    state.flaps = state.flapsTarget = 0.7;
    state.gear = state.gearTarget = 1;
    state.onGround = false;
    state.onRunway = false;
    state.pitch = -0.025;
    state.phase = 'APPROACH';
    state.radioMsg = ch.id === 'nav_fail'
      ? 'تحذير: فشل أجهزة الملاحة! اعتمد على أضواء المدرج.'
      : 'برج المراقبة: مصرح بالهبوط مدرج 36 — راقب السرعة وزاوية الاقتراب.';
  } else if (ch.start === 'air_fail') {
    const spd = ac.cruiseSpeed * 0.92;
    state.x = 120; state.y = 390; state.z = 1650;
    state.vz = -spd; state.throttle = 0; state.engineRpm = 0;
    state.gear = state.gearTarget = 1;
    state.onGround = false; state.onRunway = false;
    state.phase = 'DESCENT';
    state.radioMsg = 'طوارئ MAYDAY: فشل المحرك! حافظ على سرعة الانزلاق وتوجه للمدرج.';
  } else if (ch.start === 'mountain') {
    const spd = ac.cruiseSpeed * 0.95;
    state.x = -750; state.y = 340; state.z = 2100;
    state.yaw = -0.25;
    state.vx = -Math.sin(-0.25) * spd;
    state.vz = -Math.cos(-0.25) * spd;
    state.throttle = 0.68; state.engineRpm = 0.68;
    state.gear = state.gearTarget = 0;
    state.onGround = false; state.onRunway = false;
    state.phase = 'CRUISE';
    state.radioMsg = 'تنبيه جوي: اضطراب قوي بين القمم الجبلية، راقب الارتفاع.';
  }

  return state;
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }

// Deterministic smooth 1D value-noise (Perlin-style cubic Hermite interpolation) for gusts & turbulence
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}
function smoothNoise1D(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
}
function fbmNoise1D(x) {
  return smoothNoise1D(x) * 0.58 + smoothNoise1D(x * 2.13 + 11.4) * 0.28 + smoothNoise1D(x * 4.27 + 29.1) * 0.14;
}

export function stepFlightPhysics(s, input, dt, groundHeightAt) {
  if (s.crashed || s.parkedSuccess) return;
  dt = Math.min(dt, 0.05);
  const ac = AIRCRAFT[s.aircraftId];
  const wx = WEATHERS[s.weatherId] || WEATHERS.clear;
  s.flightTime += dt;
  if (s.radioTimer > 0) s.radioTimer -= dt;

  // Assist tuning
  const assistLevel = s.assist === 'beginner' ? 1 : (s.assist === 'hardcore' ? 0 : 0.45);

  // Total mass (empty + fuel) and fuel-dependent Center of Gravity (CG) offset
  const fuelRatio = ac.fuelMax > 0 ? clamp(s.fuel / ac.fuelMax, 0, 1) : 0;
  // Positive cgOffset = heavier forward nose (more stable, slight nose-down tendency); full fuel shifts CG subtly
  s.cgOffset = (fuelRatio - 0.5) * (ac.type === 'airliner' ? 0.14 : ac.type === 'fighter' ? 0.08 : 0.11);
  const totalMass = ac.massEmpty + s.fuel;
  const g = 9.81;

  // Smooth actuators (flaps, gear, spoilers, throttle)
  s.flaps = lerp(s.flaps, s.flapsTarget, dt * 0.7);
  if (ac.gearRetractable) {
    s.gear = lerp(s.gear, s.gearTarget, dt * 0.48);
  } else {
    s.gear = 1; s.gearTarget = 1;
  }
  s.spoilers = lerp(s.spoilers, s.spoilersTarget, dt * 2.2);

  // Control inputs
  let inPitch = clamp(input.pitch || 0, -1, 1);
  let inRoll = clamp(input.roll || 0, -1, 1);
  let inYaw = clamp(input.yaw || 0, -1, 1);

  // Trim adjustment
  if (input.trimDelta) {
    s.trim = clamp(s.trim + input.trimDelta * dt * 0.5, -1, 1);
  }

  // Throttle & Fuel
  if (input.throttleDelta) {
    s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.65, 0, 1);
  }
  if (typeof input.throttleSet === 'number') {
    s.throttle = clamp(input.throttleSet, 0, 1);
  }

  // Brakes
  s.brakes = lerp(s.brakes, input.brakes ? 1 : 0, dt * 7);

  // Autopilot (simple HDG + ALT hold when airborne & nav working)
  if (s.apEnabled && !s.onGround && !s.navFailed && !s.stall) {
    const altErr = s.apTargetAlt - s.alt;
    const tgtPitch = clamp(altErr * 0.008, -0.18, 0.22);
    inPitch += clamp((tgtPitch - s.pitch) * 2.2, -0.7, 0.7);
    let hdgErr = s.apTargetHdg - s.yaw;
    while (hdgErr > Math.PI) hdgErr -= Math.PI * 2;
    while (hdgErr < -Math.PI) hdgErr += Math.PI * 2;
    const tgtRoll = clamp(-hdgErr * 0.9, -0.42, 0.42);
    inRoll += clamp((tgtRoll - s.roll) * 2.4, -0.75, 0.75);
  }

  // Fuel consumption & engine spool
  if (!s.engineFailed && s.fuel > 0 && s.electricalOn) {
    const burn = ac.fuelBurn * (0.12 + 0.88 * Math.pow(s.engineRpm, 1.4)) * dt;
    s.fuel = Math.max(0, s.fuel - burn);
    s.engineRpm = lerp(s.engineRpm, s.throttle, dt * ac.spoolRate);
  } else {
    s.engineRpm = lerp(s.engineRpm, 0, dt * 0.9);
  }
  s.engineTemp = lerp(s.engineTemp, s.engineFailed ? 160 : 280 + s.engineRpm * 520, dt * 0.6);
  s.lowFuelWarn = s.fuel / ac.fuelMax < 0.08;
  if (s.fuel <= 0 && !s.engineFailed) {
    s.engineFailed = true;
    setRadio(s, 'تحذير: نفد الوقود! توقف المحرك.');
  }

  // Propeller / fan visual angle
  s.propAngle += (2.5 + s.engineRpm * 42) * dt;

  // ISA Air density vs altitude
  const altM = Math.max(0, s.y - ac.gearHeight);
  s.alt = altM;
  const tempK = Math.max(216.65, 288.15 - 0.0065 * altM);
  s.airDensity = 1.225 * Math.pow(tempK / 288.15, 4.256);

  // Weather: wind + smooth fBM value-noise gusts + wind shear near ground
  const t = s.flightTime;
  const gustWave = fbmNoise1D(t * 0.48);
  const altTurbScale = clamp(0.35 + altM / 180, 0.35, 1.0);
  const shear = altM < 90 && wx.windSpeed > 8 ? smoothNoise1D(t * 0.9 + 5.2) * 0.38 * (1 - altM / 90) : 0;
  const curWind = Math.max(0, wx.windSpeed + gustWave * wx.gust + shear * wx.windSpeed);
  s.windX = Math.sin(wx.windDir) * curWind;
  s.windZ = Math.cos(wx.windDir) * curWind;

  const turbMult = wx.turbulence * altTurbScale * (s.assist === 'hardcore' ? 1.25 : s.assist === 'beginner' ? 0.35 : 0.85);
  s.turbulenceShake = turbMult * (0.2 + 0.8 * Math.abs(fbmNoise1D(t * 2.1 + 41.7)));

  // Build aircraft local orthonormal basis (Yaw Y -> Pitch X -> Roll Z)
  const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
  const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
  const cr = Math.cos(s.roll), sr = Math.sin(s.roll);

  // Forward (-Z local), Right (+X local), Up (+Y local)
  const fwdX = -sy * cp, fwdY = sp, fwdZ = -cy * cp;
  const rightX = cy * cr + sy * sp * sr, rightY = cp * sr, rightZ = -sy * cr + cy * sp * sr;
  const upX = -cy * sr + sy * sp * cr, upY = cp * cr, upZ = sy * sr + cy * sp * cr;

  // Air-relative velocity vector
  const airVx = s.vx - s.windX;
  const airVy = s.vy;
  const airVz = s.vz - s.windZ;
  const airSpd = Math.hypot(airVx, airVy, airVz);
  const tas = Math.max(0, airSpd);
  s.tas = tas;
  s.ias = tas * Math.sqrt(s.airDensity / 1.225);
  s.groundSpeed = Math.hypot(s.vx, s.vz);

  // Velocity in local frame
  const vFwd = airVx * fwdX + airVy * fwdY + airVz * fwdZ;
  const vRight = airVx * rightX + airVy * rightY + airVz * rightZ;
  const vUp = airVx * upX + airVy * upY + airVz * upZ;

  // Angle of attack (alpha) & sideslip (beta)
  const aoa = Math.atan2(-vUp, Math.max(6, Math.abs(vFwd)));
  s.aoa = aoa;
  s.slip = Math.atan2(vRight, Math.max(6, Math.abs(vFwd)));

  // Ground effect (extra lift & reduced induced drag within 1 wingspan of ground)
  const groundY = groundHeightAt ? groundHeightAt(s.x, s.z) : 0;
  s.altAgl = Math.max(0, s.y - ac.gearHeight - groundY);
  s.groundEffect = clamp(1 - s.altAgl / (ac.wingSpan * 0.9), 0, 1);

  // Aerodynamic lift coefficient with smooth stall curve
  const stallAoa = (ac.type === 'fighter' ? 0.34 : 0.27) + s.flaps * 0.04;
  let cl = ac.cl0 + ac.clFlap * s.flaps + ac.clAlpha * aoa;
  let stalled = false;
  if (Math.abs(aoa) > stallAoa && s.ias > 12 && !s.onGround) {
    const excess = Math.abs(aoa) - stallAoa;
    const drop = Math.max(0.25, 1 - excess * 3.8);
    cl *= drop;
    stalled = true;
  }
  cl = clamp(cl, -ac.clMax * 0.75, ac.clMax + ac.clFlap * s.flaps);
  cl *= (1 + s.groundEffect * 0.16);
  // Spoilers kill lift
  cl *= (1 - s.spoilers * 0.38);

  // Speed stall warning check
  const effStallSpd = ac.stallSpeed * (1 - s.flaps * 0.16);
  s.stall = stalled || (!s.onGround && s.ias < effStallSpd * 0.96);
  s.stallWarn = !s.onGround && (stalled || s.ias < effStallSpd * 1.15);
  s.overspeed = s.ias > ac.vMax * 1.04;

  // Dynamic pressure
  const qDyn = 0.5 * s.airDensity * vFwd * Math.max(0, vFwd);
  const liftMag = qDyn * ac.wingArea * cl;
  const cdInd = (cl * cl) / (Math.PI * ac.aspectRatio * 0.82) * (1 - s.groundEffect * 0.28);
  const cdWindmill = s.engineFailed ? 0.018 : 0;
  const cdTot = ac.cd0 + ac.cdFlap * s.flaps + ac.cdGear * s.gear + ac.cdSpoiler * s.spoilers + cdInd + cdWindmill;
  const dragMag = qDyn * ac.wingArea * cdTot;
  const sideForce = -0.5 * s.airDensity * vRight * Math.abs(vRight) * ac.wingArea * 0.36;

  // Engine thrust (scales slightly with air density)
  const altLapse = Math.pow(s.airDensity / 1.225, 0.72);
  const thrustMag = s.engineFailed ? 0 : ac.maxThrust * s.engineRpm * altLapse;

  // World forces
  let fx = fwdX * (thrustMag - dragMag) + upX * liftMag + rightX * sideForce;
  let fy = fwdY * (thrustMag - dragMag) + upY * liftMag + rightY * sideForce - totalMass * g;
  let fz = fwdZ * (thrustMag - dragMag) + upZ * liftMag + rightZ * sideForce;

  // Turbulence gust forces (smooth fBM noise — no unnatural periodic sine bobbing)
  if (!s.onGround && wx.turbulence > 0.05) {
    const tForce = totalMass * turbMult * 2.1;
    fy += fbmNoise1D(t * 1.65 + 7.3) * tForce;
    fx += fbmNoise1D(t * 1.35 + 19.8) * tForce * 0.6;
  }

  // Smooth control surface animations
  s.aileronAnim = lerp(s.aileronAnim, inRoll, dt * 10);
  s.elevatorAnim = lerp(s.elevatorAnim, inPitch, dt * 10);
  s.rudderAnim = lerp(s.rudderAnim, inYaw, dt * 10);

  // Control authority scales with dynamic airspeed
  const ctrlFactor = clamp(Math.pow(Math.max(0, s.ias) / Math.max(20, ac.vRotate), 1.1), 0.14, 1.35);

  if (!s.onGround) {
    // Airborne angular dynamics (with fuel CG pitch trim effect)
    const trimPitch = s.trim * 0.25 - s.cgOffset * 0.65;
    let pTgt = -inRoll * ac.rollAuth * ctrlFactor;
    let qTgt = (-inPitch + trimPitch) * ac.pitchAuth * ctrlFactor;
    let rTgt = -inYaw * ac.yawAuth * ctrlFactor;

    // Coordinated bank-to-turn coupling + adverse yaw
    rTgt += -Math.sin(s.roll) * 0.42 * clamp(s.ias / 45, 0.3, 1.0);
    // Beginner assist gently levels wings & softens pitch near stall
    if (assistLevel > 0.5 && Math.abs(inRoll) < 0.08) {
      pTgt += clamp(-s.roll * 1.4, -0.7, 0.7);
    }
    if (s.stall && s.assist !== 'beginner') {
      qTgt -= 0.48; // nose naturally drops in a real stall
      pTgt += fbmNoise1D(t * 4.5 + 3.1) * 0.34; // wing drop buffet
    } else if (s.stall && s.assist === 'beginner') {
      qTgt -= 0.2;
    }

    // Turbulence angular kicks
    if (wx.turbulence > 0.1) {
      pTgt += fbmNoise1D(t * 2.4 + 55.2) * turbMult * 0.26;
      qTgt += fbmNoise1D(t * 1.9 + 82.4) * turbMult * 0.15;
    }

    s.pRate = lerp(s.pRate, pTgt, dt * ac.dampRoll);
    s.qRate = lerp(s.qRate, qTgt, dt * ac.dampPitch);
    s.rRate = lerp(s.rRate, rTgt, dt * ac.dampYaw);

    s.roll += s.pRate * dt;
    s.pitch += s.qRate * dt;
    s.yaw += s.rRate * dt;

    // Keep angles well-behaved
    if (s.roll > Math.PI) s.roll -= Math.PI * 2;
    if (s.roll < -Math.PI) s.roll += Math.PI * 2;
    s.pitch = clamp(s.pitch, -1.25, 1.25);

    // Integrate linear velocity
    s.vx += (fx / totalMass) * dt;
    s.vy += (fy / totalMass) * dt;
    s.vz += (fz / totalMass) * dt;

    // Weathervane stability gently aligns velocity with nose on realistic aircraft
    const stab = assistLevel > 0.5 ? 0.55 : 0.22;
    if (s.ias > 18) {
      const targetVx = fwdX * airSpd + s.windX;
      const targetVz = fwdZ * airSpd + s.windZ;
      s.vx = lerp(s.vx, targetVx, dt * stab);
      s.vz = lerp(s.vz, targetVz, dt * stab);
    }

    // G-Load telemetry
    s.loadG = clamp(liftMag / (totalMass * g) + (s.qRate * airSpd) / 140, -3.0, ac.maxLoadG + 1.5);
    s.gearCompress = lerp(s.gearCompress, 0, dt * 6);
  } else {
    // ON GROUND — runway rolling, wheel friction, crosswind weathervane, brakes, nosewheel steering
    const inRunwayBounds = Math.abs(s.x) <= RUNWAY.width * 0.6 && Math.abs(s.z) <= s.rwyLen * 0.54;
    s.onRunway = inRunwayBounds;

    // Friction: wet runway cuts braking grip dramatically, and high speed triggers hydroplaning!
    s.hydroplaning = wx.wetRunway && inRunwayBounds && s.groundSpeed > 38;
    const muRoll = inRunwayBounds ? (wx.wetRunway ? 0.022 : 0.018) : 0.095;
    const muBrake = inRunwayBounds
      ? (s.hydroplaning ? 0.19 : (wx.wetRunway ? 0.36 : 0.68))
      : 0.28;
    const normalForce = Math.max(0, totalMass * g - liftMag);

    // Ground resistance + braking
    const dragRoll = muRoll * normalForce;
    const brakeDecel = s.brakes * muBrake * ac.brakeForce * (normalForce / (totalMass * g));
    const groundFwdForce = (thrustMag - dragMag - dragRoll - brakeDecel * (vFwd >= 0 ? 1 : 0));

    // Align horizontal motion with fuselage (tire lateral grip)
    const latGrip = s.hydroplaning ? 2.6 : (wx.wetRunway ? 4.2 : 8.5);
    let speedFwd = s.vx * fwdX + s.vz * fwdZ;
    let speedLat = s.vx * rightX + s.vz * rightZ;
    speedFwd += (groundFwdForce / totalMass) * dt;
    if (!s.v1Called && s.touchdownCount === 0 && speedFwd > ac.vRotate * 0.9) {
      s.v1Called = true;
      setRadio(s, 'V1 — Rotate! اسحب المقود بلطف للإقلاع.');
    }
    if (s.brakes > 0.2 && Math.abs(speedFwd) < 1.2 && thrustMag < totalMass * 1.1) speedFwd = 0;
    speedFwd = Math.max(-6, speedFwd);
    speedLat = lerp(speedLat, 0, dt * latGrip);

    s.vx = fwdX * speedFwd + rightX * speedLat;
    s.vz = fwdZ * speedFwd + rightZ * speedLat;

    // Nosewheel / rudder steering
    const steerAuth = clamp(0.45 + Math.abs(speedFwd) * 0.016, 0.45, 1.15);
    const steer = (-inYaw - inRoll * 0.65) * steerAuth * 0.62;
    s.yaw += steer * dt * clamp(Math.abs(speedFwd) / 6, 0.25, 1.0);
    s.roll = lerp(s.roll, 0, dt * 8);

    // Rotation pitch on takeoff roll (requires airspeed!)
    if (Math.abs(speedFwd) > ac.vRotate * 0.72) {
      const rotAuth = clamp((Math.abs(speedFwd) - ac.vRotate * 0.72) / (ac.vRotate * 0.4), 0, 1);
      const tgtP = clamp(-inPitch * 0.26 * rotAuth, -0.02, 0.26);
      s.pitch = lerp(s.pitch, tgtP, dt * 5.2);
    } else {
      s.pitch = lerp(s.pitch, 0, dt * 8);
    }

    // Lift-off check!
    if (liftMag > totalMass * g * 1.02 && s.pitch > 0.03 && s.ias > ac.vRotate * 0.85) {
      s.onGround = false;
      s.vy = Math.max(1.2, (liftMag - totalMass * g) / totalMass * 0.5);
      setRadio(s, 'إقلاع ناجح — ارفع العجلات والفلاب عند الأمان.');
    } else {
      s.vy = 0;
    }

    s.loadG = 1 + Math.abs(s.turbulenceShake) * 0.06;
    s.gearCompress = lerp(s.gearCompress, 0.08 + s.brakes * 0.14, dt * 6);
  }

  // Integrate position
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;
  s.vs = s.vy;
  s.vsFpm = s.vy * 196.85;
  s.maxAlt = Math.max(s.maxAlt, s.alt);
  s.maxSpeed = Math.max(s.maxSpeed, s.ias);

  // World soft clamp
  const bound = 9000;
  if (Math.abs(s.x) > bound || Math.abs(s.z) > bound) {
    s.x = clamp(s.x, -bound, bound);
    s.z = clamp(s.z, -bound, bound);
    s.yaw += Math.PI * 0.5 * dt;
  }

  // Ground collision & touchdown evaluation
  const newGround = groundHeightAt ? groundHeightAt(s.x, s.z) : 0;
  const minCenterY = newGround + ac.gearHeight;
  if (s.y <= minCenterY) {
    if (!s.onGround) {
      const fpm = Math.abs(s.vsFpm);
      s.lastTouchdownFpm = fpm;
      s.touchdownCount += 1;
      const inRwy = Math.abs(s.x) <= RUNWAY.width * 0.65 && Math.abs(s.z) <= s.rwyLen * 0.56;
      const gearDown = s.gear > 0.72;
      const bankBad = Math.abs(s.roll) > 0.36;
      const pitchBad = s.pitch < -0.22 || s.pitch > 0.42;

      if (!gearDown) {
        triggerCrash(s, 'هبوط بدون فتح العجلات!');
        return;
      }
      if (bankBad || pitchBad) {
        triggerCrash(s, 'زاوية هبوط غير مستقرة — اصطدام جناح/مقدمة!');
        return;
      }
      if (fpm > ac.maxTouchdownFpm * (s.assist === 'hardcore' ? 1.0 : 1.35)) {
        triggerCrash(s, `هبوط عنيف جدًا (${Math.round(fpm)} قدم/دقيقة)!`);
        return;
      }

      // Valid Touchdown!
      s.onGround = true;
      s.onRunway = inRwy;
      s.gearCompress = clamp(fpm / 400, 0.3, 1.0);
      s.score = Math.max(0, Math.round(100 - Math.max(0, fpm - 180) * 0.08 - (inRwy ? 0 : 25)));
      if (fpm > 380) s.hardLanding = true;
      s.vy = 0;
      s.pitch = Math.max(0, s.pitch * 0.4);
      s.roll *= 0.25;
      s.spoilersTarget = 1.0; // auto spoilers on touchdown!
      s.phase = 'TOUCHDOWN';
      if (inRwy) {
        setRadio(s, `لمس ممتاز (${Math.round(fpm)} قدم/دقيقة) — استخدم الفرامل (B) لإيقاف الطائرة.`);
      } else {
        setRadio(s, 'هبوط خارج المدرج — خفف السرعة فورًا.');
      }
    }
    s.y = minCenterY;
  }

  // GPWS, Gear & EGT warnings
  const altFt = s.altAgl * 3.28084;
  s.gpwsPullUp = !s.onGround && s.altAgl < 95 && s.vsFpm < -850 && s.gear < 0.7;
  s.gearWarn = !s.onGround && altFt < 320 && s.vs < -1.0 && s.gear < 0.85 && ac.gearRetractable;
  s.egtWarn = !s.engineFailed && s.engineTemp > 760;

  // Descending altitude radio callouts
  if (!s.onGround && s.vs < -1.2) {
    for (const h of [500, 200, 100, 50]) {
      if (s.lastCalloutAlt > h && altFt <= h) {
        s.lastCalloutAlt = h;
        s.calloutPending = h;
        setRadio(s, `نداء ارتفاع: ${h} قدم${h === 50 ? ' — ابدأ رفع المقدمة برفق (Flare)' : ''}`);
        break;
      }
    }
  } else if (altFt > 650) {
    s.lastCalloutAlt = 9999;
  }

  // Update Flight Phase state machine
  updatePhase(s, ac);

  // Zero-GC telemetry snapshot update
  const tel = s.telemetry;
  if (tel) {
    tel.alt = s.alt;
    tel.ias = s.ias;
    tel.tas = s.tas;
    tel.aoa = s.aoa;
    tel.cl = cl;
    tel.cd = cdTot;
    tel.lift = liftMag;
    tel.drag = dragMag;
    tel.thrust = thrustMag;
    tel.cg = s.cgOffset;
    tel.phase = s.phase;
  }
}

function setRadio(s, text) {
  s.radioMsg = text;
  s.radioTimer = 7;
}

function triggerCrash(s, reason) {
  s.crashed = true;
  s.crashReason = reason;
  s.phase = 'CRASH';
  s.score = 0;
  s.damage = 100;
  setRadio(s, 'حادث! ' + reason);
}

function updatePhase(s, ac) {
  if (s.crashed) { s.phase = 'CRASH'; return; }
  if (s.onGround) {
    if (s.touchdownCount > 0) {
      if (s.groundSpeed < 2.2 && s.onRunway) {
        s.phase = 'PARKED';
        s.parkedSuccess = true;
        setRadio(s, `اكتملت الرحلة! هبوط آمن — التقييم ${s.score}%`);
      } else if (s.groundSpeed < 16) {
        s.phase = 'ROLLOUT';
      } else {
        s.phase = 'TOUCHDOWN';
      }
    } else if (!s.onRunway) {
      s.phase = 'TAXI';
    } else if (s.groundSpeed < 5) {
      s.phase = 'LINEUP';
    } else if (s.groundSpeed < ac.vRotate * 0.78) {
      s.phase = 'TAKEOFF';
    } else {
      s.phase = 'ROTATION';
    }
  } else {
    const distRwy = Math.hypot(s.x, s.z);
    if (s.alt < 120 && s.vs > 1.5) s.phase = 'CLIMB';
    else if (s.alt < 160 && distRwy < 1600 && s.vs < 0.5 && s.z > 0) s.phase = 'FINAL';
    else if (s.alt < 340 && distRwy < 3600 && s.vs < 0) s.phase = 'APPROACH';
    else if (s.vs < -2.2) s.phase = 'DESCENT';
    else if (s.vs > 2.2) s.phase = 'CLIMB';
    else s.phase = 'CRUISE';
  }
}

export const PHASE_LABELS = {
  TAXI: 'تاكسي للمدرج',
  LINEUP: 'اصطفاف للإقلاع',
  TAKEOFF: 'تسارع الإقلاع',
  ROTATION: 'رفع المقدمة',
  CLIMB: 'صعود',
  CRUISE: 'تحليق مستقر',
  DESCENT: 'هبوط تدريجي',
  APPROACH: 'اقتراب',
  FINAL: 'اقتراب نهائي',
  TOUCHDOWN: 'لحظة اللمس',
  ROLLOUT: 'تهدئة على المدرج',
  PARKED: 'وقوف كامل ✓',
  CRASH: 'حادث!'
};
