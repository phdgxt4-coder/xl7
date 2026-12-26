/* Xl7 1v1 Combat — Synchronized Web Audio Synthesizer (zero external audio files) */

export class CombatAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.noiseBuf = null;
  }

  init() {
    if (this.ctx || !this.enabled) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch {}
  }

  setEnabled(on) { this.enabled = on; if (on) this.init(); }

  ensure() {
    if (!this.enabled) return false;
    if (!this.ctx) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  noiseBurst(dur, freq, q, vol, type = 'bandpass') {
    if (!this.ensure() || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.ctx.destination);
    src.start(t); src.stop(t + dur + 0.02);
  }

  tone(freq, endFreq, dur, vol, type = 'triangle') {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  playWhoosh(heavy = false) {
    this.noiseBurst(heavy ? 0.22 : 0.12, heavy ? 420 : 680, 1.2, heavy ? 0.11 : 0.07);
  }

  playHit(heavy = false) {
    // Deep meaty body thump + crisp slap transient
    this.tone(heavy ? 125 : 165, 38, heavy ? 0.22 : 0.13, heavy ? 0.34 : 0.24, 'triangle');
    this.noiseBurst(heavy ? 0.14 : 0.08, heavy ? 900 : 1400, 0.9, heavy ? 0.24 : 0.16);
  }

  playBlock(heavy = false) {
    this.tone(220, 95, 0.11, heavy ? 0.22 : 0.15, 'square');
    this.noiseBurst(0.07, 1650, 1.4, 0.12);
  }

  playParry() {
    this.tone(1180, 740, 0.26, 0.18, 'triangle');
    this.tone(1760, 1480, 0.22, 0.11, 'sine');
    this.noiseBurst(0.09, 2800, 2.0, 0.16);
  }

  playGuardBreak() {
    this.tone(190, 52, 0.42, 0.30, 'sawtooth');
    this.noiseBurst(0.28, 700, 0.7, 0.22);
  }

  playFootstep(surface = 'concrete') {
    const f = surface === 'mat' ? 280 : surface === 'wet' ? 1250 : 620;
    this.noiseBurst(0.055, f, 1.3, 0.055);
  }

  playBell() {
    this.tone(660, 648, 0.75, 0.18, 'sine');
    this.tone(1320, 1295, 0.55, 0.08, 'triangle');
  }

  playKO() {
    this.tone(140, 34, 0.75, 0.34, 'triangle');
    this.noiseBurst(0.38, 420, 0.8, 0.2);
  }

  playExertion(heavy = false) {
    this.noiseBurst(heavy ? 0.14 : 0.08, heavy ? 520 : 760, 2.2, heavy ? 0.075 : 0.04);
  }

  playHeartbeat() {
    this.tone(68, 42, 0.14, 0.14, 'sine');
    setTimeout(() => this.tone(58, 36, 0.16, 0.10, 'sine'), 190);
  }

  dispose() {
    try { this.ctx?.close(); } catch {}
    this.ctx = null;
  }
}
