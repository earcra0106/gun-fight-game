// ===== SoundManager.js — Procedural Audio Engine =====
// Generates all SFX with Web Audio API. No external audio files needed.

export class SoundManager {
  constructor() {
    /** @type {AudioContext|null} */
    this.ctx = null;
    this.unlocked = false;
    this.masterGain = null;
    this.muted = false;
  }

  /** Initialize AudioContext (must be called from user gesture) */
  unlock() {
    if (this.unlocked) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.5;
      this.masterGain.connect(this.ctx.destination);
      this.unlocked = true;

      // Resume if suspended (mobile requirement)
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    } catch (e) {
      console.warn('[SoundManager] Web Audio not available:', e);
    }
  }

  /** Play laser reflection sound with pitch escalation */
  playReflect(reflectionDepth) {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Higher pitch with more reflections
    const baseFreq = 800 + reflectionDepth * 150;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2, now + 0.08);

    const gain = ctx.createGain();
    const vol = Math.min(0.3, 0.1 + reflectionDepth * 0.03);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Play mirror placement sound */
  playMirrorPlace() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2000, now);
    osc.frequency.exponentialRampToValueAtTime(4000, now + 0.05);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Play mirror break sound */
  playMirrorBreak() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // White noise burst
    const bufferSize = ctx.sampleRate * 0.15;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3000;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** Play hit impact sound */
  playHit() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Low-frequency impact
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.4);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);

    // High crash overlay
    const bufSize = ctx.sampleRate * 0.2;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.2));
    }
    const src2 = ctx.createBufferSource();
    src2.buffer = buf;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.25, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src2.connect(g2);
    g2.connect(this.masterGain);
    src2.start(now);
  }

  /** Play God Hand impact (epic boom) */
  playGodHand() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Deep sub-bass boom
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(15, now + 1.0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);

    // Rising harmonic
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(200, now);
    osc2.frequency.exponentialRampToValueAtTime(3000, now + 0.3);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.2, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc2.connect(g2);
    g2.connect(this.masterGain);
    osc2.start(now);
    osc2.stop(now + 0.4);
  }

  /** Play countdown beep */
  playCountdown(isLast) {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const freq = isLast ? 1200 : 600;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  toggleMute() {
    this.muted = !this.muted;
  }
}
