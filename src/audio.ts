/**
 * Upbeat Arcade Pop-Synth Audio Engine for Paw Squad 3D
 */
export class ToyAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private step = 0;
  private gemCombo = 0;
  private lastGemTs = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggle(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.stopBgm();
    else this.startBgm();
    return !this.muted;
  }

  startBgm() {
    if (this.muted || this.bgmTimer !== null) return;
    this.ensure();
    // Cheerful bouncy major-pentatonic arcade groove (C5 D5 E5 G5 A5 C6)
    const melody = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
    const bass = [130.81, 130.81, 146.83, 146.83, 164.81, 164.81, 196.0, 146.83];
    this.bgmTimer = window.setInterval(() => {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const i = this.step % 8;

      // Bouncy kick on even steps
      if (this.step % 2 === 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }

      // Funky bass pulse
      const bOsc = ctx.createOscillator();
      const bG = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bass[i], now);
      bG.gain.setValueAtTime(0.055, now);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      bOsc.connect(bG).connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.19);

      // Cute marimba/synth lead
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(melody[i], now);
      lg.gain.setValueAtTime(0.04, now);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      lead.connect(lg).connect(ctx.destination);
      lead.start(now);
      lead.stop(now + 0.18);

      this.step++;
    }, 185);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playHit(crit = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = crit ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 680 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(crit ? 180 : 120, now + 0.08);
    g.gain.setValueAtTime(crit ? 0.09 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playGem() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const t = performance.now();
    this.gemCombo = t - this.lastGemTs < 420 ? Math.min(12, this.gemCombo + 1) : 0;
    this.lastGemTs = t;
    const base = 660 * Math.pow(1.06, this.gemCombo);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playDash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playThunder() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playLevelUp(isEvo = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isEvo ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      g.gain.setValueAtTime(0.11, now + idx * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.3);
    });
  }

  playBossHorn() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [160, 120].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.22);
      g.gain.setValueAtTime(0.12, now + idx * 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.4);
    });
  }
}
