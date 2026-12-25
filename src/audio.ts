// Guofeng Survivor Action Web Audio Engine

const PENTA = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class SurvivorAudio {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private step = 0;
  private gemStreak = 0;
  private lastGemT = 0;
  public enabled = true;

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public startBgm() {
    this.ensure();
    if (this.bgmTimer !== null) return;
    const mel = [0, 2, 3, 5, 3, 2, 0, 4, 5, 7, 6, 5, 3, 2, 1, 0];
    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const s = this.step++;
      // Driving Taiko kick on 0, 4
      if (s % 4 === 0) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(112, now);
        o.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        o.connect(g).connect(this.ctx.destination);
        o.start(now);
        o.stop(now + 0.2);
      }
      // Guzheng ostinato
      if (s % 2 === 0) {
        const f = PENTA[mel[(s / 2) % mel.length]];
        const o = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, now);
        lp.type = 'lowpass';
        lp.frequency.value = 1600;
        g.gain.setValueAtTime(0.04, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
        o.connect(lp).connect(g).connect(this.ctx.destination);
        o.start(now);
        o.stop(now + 0.44);
      }
    }, 240);
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  public playGem() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastGemT < 0.35) this.gemStreak = Math.min(8, this.gemStreak + 1);
    else this.gemStreak = 0;
    this.lastGemT = now;
    const f = PENTA[this.gemStreak] * 1.5;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.11);
  }

  public playHit(crit = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = crit ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(crit ? 680 : 340, now);
    o.frequency.exponentialRampToValueAtTime(crit ? 260 : 120, now + 0.07);
    g.gain.setValueAtTime(crit ? 0.11 : 0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.09);
  }

  public playDash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 4.5);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
  }

  public playThunder() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.28);
  }

  public playLevelUp(isEvo = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = isEvo ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 587.33, 783.99];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.13, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45 + i * 0.05);
      o.connect(g).connect(ctx.destination);
      o.start(now + i * 0.055);
      o.stop(now + 0.52);
    });
  }

  public playBossHorn() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, now);
    o.frequency.linearRampToValueAtTime(82, now + 0.75);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    o.connect(lp).connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.9);
  }
}
