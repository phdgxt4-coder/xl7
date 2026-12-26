/* Xl7 Flight Simulator — Physics-driven Web Audio synthesizer (zero external audio files) */

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.started = false;
    this.master = null;
    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engGain = null;
    this.jetFilter = null;
    this.jetGain = null;
    this.windFilter = null;
    this.windGain = null;
    this.rainGain = null;
    this.lastBeep = 0;
  }

  init() {
    if (this.started || !this.enabled) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);

      // Noise buffer reused for jet roar, wind rush, rain, brake hiss
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Engine harmonic drone (propeller / turbine hum)
      this.engOsc1 = this.ctx.createOscillator();
      this.engOsc2 = this.ctx.createOscillator();
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'triangle';
      const engFlt = this.ctx.createBiquadFilter();
      engFlt.type = 'lowpass';
      engFlt.frequency.value = 260;
      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0.001;
      this.engOsc1.connect(engFlt);
      this.engOsc2.connect(engFlt);
      engFlt.connect(this.engGain);
      this.engGain.connect(this.master);
      this.engOsc1.start();
      this.engOsc2.start();

      // Jet exhaust / air roar noise
      const jetSrc = this.ctx.createBufferSource();
      jetSrc.buffer = buf;
      jetSrc.loop = true;
      this.jetFilter = this.ctx.createBiquadFilter();
      this.jetFilter.type = 'bandpass';
      this.jetFilter.frequency.value = 320;
      this.jetFilter.Q.value = 0.7;
      this.jetGain = this.ctx.createGain();
      this.jetGain.gain.value = 0.001;
      jetSrc.connect(this.jetFilter);
      this.jetFilter.connect(this.jetGain);
      this.jetGain.connect(this.master);
      jetSrc.start();

      // Airflow wind hiss scaled by airspeed & AoA
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'highpass';
      this.windFilter.frequency.value = 700;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.001;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      // Rain / wet spray loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainFlt = this.ctx.createBiquadFilter();
      rainFlt.type = 'bandpass';
      rainFlt.frequency.value = 1800;
      rainFlt.Q.value = 0.5;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.001;
      rainSrc.connect(rainFlt);
      rainFlt.connect(this.rainGain);
      this.rainGain.connect(this.master);
      rainSrc.start();

      this.started = true;
    } catch {}
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? 0.28 : 0.0001, this.ctx.currentTime, 0.08);
    }
    if (on && !this.started) this.init();
  }

  update(s, ac, wx, inCockpit) {
    if (!this.started || !this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    const cabinMuffle = inCockpit ? 0.65 : 1.0;

    // Engine frequency & loudness tied to RPM & aircraft type
    const rpm = s.engineFailed ? 0 : s.engineRpm;
    if (ac.type === 'prop') {
      this.engOsc1.frequency.setTargetAtTime(38 + rpm * 68, now, 0.08);
      this.engOsc2.frequency.setTargetAtTime(76 + rpm * 136, now, 0.08);
      this.engGain.gain.setTargetAtTime((0.06 + rpm * 0.22) * cabinMuffle, now, 0.1);
      this.jetGain.gain.setTargetAtTime(rpm * 0.07 * cabinMuffle, now, 0.1);
    } else if (ac.type === 'fighter') {
      this.engOsc1.frequency.setTargetAtTime(110 + rpm * 210, now, 0.08);
      this.engOsc2.frequency.setTargetAtTime(220 + rpm * 420, now, 0.08);
      this.engGain.gain.setTargetAtTime(rpm * 0.12 * cabinMuffle, now, 0.1);
      this.jetFilter.frequency.setTargetAtTime(260 + rpm * 950, now, 0.1);
      this.jetGain.gain.setTargetAtTime((0.05 + rpm * 0.34) * cabinMuffle, now, 0.1);
    } else {
      this.engOsc1.frequency.setTargetAtTime(72 + rpm * 115, now, 0.12);
      this.engOsc2.frequency.setTargetAtTime(144 + rpm * 230, now, 0.12);
      this.engGain.gain.setTargetAtTime((0.03 + rpm * 0.16) * cabinMuffle, now, 0.12);
      this.jetFilter.frequency.setTargetAtTime(190 + rpm * 520, now, 0.12);
      this.jetGain.gain.setTargetAtTime((0.03 + rpm * 0.24) * cabinMuffle, now, 0.12);
    }

    // Wind rush scaled by IAS
    const spdNorm = Math.min(1, s.ias / (ac.vMax * 0.85));
    this.windFilter.frequency.setTargetAtTime(420 + spdNorm * 1400, now, 0.1);
    this.windGain.gain.setTargetAtTime(spdNorm * 0.22 * cabinMuffle, now, 0.1);

    // Rain / wet runway spray
    const rainTarget = (wx.rain * 0.14) + (s.onGround && wx.wetRunway && s.groundSpeed > 15 ? 0.11 : 0);
    this.rainGain.gain.setTargetAtTime(rainTarget * (inCockpit ? 0.55 : 1.0), now, 0.2);

    // Stall horn / GPWS / Landing Gear alarm
    if (s.stallWarn && now - this.lastBeep > 0.36) {
      this.lastBeep = now;
      this.tone(880, 0.14, 'square', 0.08);
    } else if (s.gpwsPullUp && now - this.lastBeep > 0.52) {
      this.lastBeep = now;
      this.tone(540, 0.16, 'sawtooth', 0.09);
      setTimeout(() => this.tone(720, 0.18, 'sawtooth', 0.09), 190);
    } else if (s.gearWarn && now - this.lastBeep > 0.85) {
      this.lastBeep = now;
      this.tone(440, 0.22, 'triangle', 0.07);
    }
    // Occasional distant thunder rumble during storm weather
    if (wx.id === 'storm' && Math.random() < 0.0022) {
      this.tone(52 + Math.random() * 22, 0.9, 'sawtooth', 0.08 * cabinMuffle);
    }
    // Runway rollout low tire rumble
    if (s.onGround && s.groundSpeed > 12 && Math.random() < 0.18) {
      this.tone(48 + Math.min(40, s.groundSpeed * 0.4), 0.08, 'triangle', 0.025 * cabinMuffle);
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.08) {
    if (!this.ctx || !this.enabled || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {}
  }

  playTouchdown(fpm) {
    const heavy = Math.min(1, fpm / 450);
    this.tone(68 + heavy * 25, 0.18, 'triangle', 0.18 + heavy * 0.14);
    this.tone(1900, 0.08, 'sawtooth', 0.04 + heavy * 0.05);
  }

  playServo() { this.tone(240, 0.14, 'triangle', 0.04); }
  playRadioClick() { this.tone(1250, 0.045, 'square', 0.035); }
  playCallout() { this.tone(980, 0.09, 'sine', 0.05); }
  playCrash() {
    this.tone(58, 0.55, 'sawtooth', 0.28);
    this.tone(120, 0.35, 'square', 0.16);
  }

  dispose() {
    try { this.ctx?.close(); } catch {}
    this.ctx = null;
    this.started = false;
  }
}
