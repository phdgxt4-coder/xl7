/* Xl7 Realistic 1v1 Combat — Procedural Web Audio Synthesizer */
export class CombatAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    } catch {}
  }

  setEnabled(on) {
    this.enabled = !!on;
  }

  _ready() {
    if (!this.enabled) return false;
    if (!this.ctx) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  _tone(freq, endFreq, dur, type = 'sine', gain = 0.08, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(30, freq), t);
    if (endFreq && endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  _noise(dur, cutoff = 900, gain = 0.08) {
    if (!this._ready()) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playBell() {
    this._tone(1046, 1020, 0.75, 'triangle', 0.09, 0);
    this._tone(1568, 1540, 0.55, 'sine', 0.05, 0);
  }

  playKO() {
    this._tone(180, 48, 0.55, 'sawtooth', 0.12, 0);
    this._noise(0.4, 480, 0.14);
    this._tone(880, 860, 0.65, 'triangle', 0.07, 0.08);
  }

  playHit(heavy) {
    this._tone(heavy ? 160 : 210, 52, heavy ? 0.18 : 0.11, 'sine', heavy ? 0.16 : 0.1);
    this._noise(heavy ? 0.16 : 0.09, heavy ? 680 : 1100, heavy ? 0.14 : 0.09);
  }

  playBlock(heavy) {
    this._tone(heavy ? 240 : 320, 140, 0.08, 'triangle', 0.08);
    this._noise(0.06, 1400, 0.07);
  }

  playParry() {
    this._tone(1320, 1760, 0.22, 'sine', 0.09, 0);
    this._tone(880, 1320, 0.18, 'triangle', 0.07, 0.02);
  }

  playGuardBreak() {
    this._tone(260, 62, 0.34, 'sawtooth', 0.12);
    this._noise(0.25, 1800, 0.12);
  }

  playWhoosh(heavy) {
    this._noise(heavy ? 0.18 : 0.1, heavy ? 520 : 880, heavy ? 0.06 : 0.04);
  }

  playExertion(heavy) {
    if (!heavy) return;
    this._tone(145, 95, 0.12, 'triangle', 0.035);
  }

  playFootstep(floor) {
    this._noise(0.05, floor === 'wood' ? 500 : floor === 'metal' ? 1400 : 360, 0.025);
  }

  playHeartbeat() {
    this._tone(74, 42, 0.11, 'sine', 0.08, 0);
    this._tone(64, 38, 0.13, 'sine', 0.06, 0.18);
  }

  dispose() {
    if (this.ctx) {
      try { this.ctx.close(); } catch {}
      this.ctx = null;
    }
  }
}
