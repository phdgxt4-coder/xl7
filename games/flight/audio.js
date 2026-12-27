/* Xl7 Realistic Flight Simulator — Procedural Web Audio Engine & Warnings */

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.engOsc = null;
    this.engGain = null;
    this.engFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this._warnTimer = 0;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.42 : 0, this.ctx.currentTime, 0.04);
    }
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.42 : 0;
      this.master.connect(this.ctx.destination);

      // Engine harmonic oscillator
      this.engOsc = this.ctx.createOscillator();
      this.engOsc.type = 'sawtooth';
      this.engOsc.frequency.value = 62;
      this.engFilter = this.ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 260;
      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0;
      this.engOsc.connect(this.engFilter).connect(this.engGain).connect(this.master);
      this.engOsc.start();

      // Continuous airflow/wind noise
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 0.7;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(this.windFilter).connect(this.windGain).connect(this.master);
      src.start();
    } catch {}
  }

  _beep(freq, dur, vol = 0.16, type = 'sine') {
    if (!this.ctx || !this.enabled || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }

  playServo() {
    this._beep(260, 0.24, 0.1, 'triangle');
  }

  playRadioClick() {
    this._beep(1450, 0.045, 0.12, 'square');
  }

  playCallout() {
    this._beep(880, 0.11, 0.14, 'sine');
  }

  playTouchdown(fpm) {
    if (!this.ctx || !this.enabled || !this.master) return;
    const hard = Math.min(1, Math.abs(fpm || 0) / 800);
    this._beep(95 + hard * 40, 0.16, 0.25 + hard * 0.2, 'sawtooth');
    setTimeout(() => this._beep(1850, 0.11, 0.08 + hard * 0.08, 'triangle'), 40);
  }

  playCrash() {
    if (!this.ctx || !this.enabled || !this.master) return;
    this._beep(55, 0.55, 0.5, 'sawtooth');
    this._beep(110, 0.35, 0.32, 'square');
  }

  update(sim, ac, wx, inCockpit) {
    if (!this.ctx || !sim || !this.master) return;
    const t = this.ctx.currentTime;
    const running = sim.electricalOn && !sim.engineFailed && sim.fuel > 0.05;
    const damp = inCockpit ? 0.62 : 1.0;

    if (this.engOsc && this.engGain && this.engFilter) {
      const baseFreq = ac.isJet ? 95 : 54;
      this.engOsc.frequency.setTargetAtTime(baseFreq + sim.throttle * (ac.isJet ? 210 : 120), t, 0.08);
      this.engFilter.frequency.setTargetAtTime(ac.isJet ? (420 + sim.throttle * 1400) : (180 + sim.throttle * 420), t, 0.08);
      this.engGain.gain.setTargetAtTime(running ? (0.06 + sim.throttle * 0.16) * damp : 0, t, 0.1);
    }

    if (this.windGain && this.windFilter) {
      const spdNorm = Math.min(1, sim.ias / Math.max(40, ac.maxSpeed));
      this.windFilter.frequency.setTargetAtTime(280 + spdNorm * 820 + wx.rain * 360, t, 0.1);
      this.windGain.gain.setTargetAtTime((0.02 + spdNorm * 0.16 + wx.rain * 0.06) * damp, t, 0.1);
    }

    // Periodic cockpit warnings
    this._warnTimer += 0.016;
    if (this._warnTimer > 0.65) {
      if (sim.stallWarn) {
        this._beep(920, 0.18, 0.14, 'sawtooth');
        this._warnTimer = 0;
      } else if (sim.gpwsPullUp) {
        this._beep(680, 0.14, 0.18, 'square');
        setTimeout(() => this._beep(940, 0.14, 0.18, 'square'), 170);
        this._warnTimer = 0;
      } else if (sim.gearWarn) {
        this._beep(520, 0.22, 0.12, 'triangle');
        this._warnTimer = 0;
      }
    }
  }

  dispose() {
    try { this.ctx?.close(); } catch {}
    this.ctx = null;
  }
}
