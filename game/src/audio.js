// Procedural WebAudio: footsteps, water, boat, cast, splash, bite, reel, catch.
// No audio files; every sound is synthesized and respects the mute toggle.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.ambienceOn = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur, vol = 0.14, low = 500, high = 2400, delay = 0) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, (this.ctx.sampleRate * dur) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = (low + high) / 2; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  startAmbience() {
    if (this.ambienceOn || !this.ensure()) return;
    this.ambienceOn = true;
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { // brownish noise = soft water
      const w = Math.random() * 2 - 1;
      last = (last + 0.03 * w) / 1.03;
      d[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620;
    const g = this.ctx.createGain(); g.gain.value = 0.055;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.025;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(f).connect(g).connect(this.master);
    src.start(); lfo.start();
    const chirp = () => { // distant dusk birds
      if (!this.muted && Math.random() > 0.35) {
        const base = 2100 + Math.random() * 900;
        this.tone(base, 0.14, 'sine', 0.028, base * 1.25);
        this.tone(base * 1.08, 0.11, 'sine', 0.022, base * 0.9, 0.17);
      }
      setTimeout(chirp, 3800 + Math.random() * 6500);
    };
    setTimeout(chirp, 1600);
  }

  setRain(on) {
    if (!this.ctx) { this.rainWanted = on; return; }
    if (on && !this.rainGain) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.value = 2600; f.Q.value = 0.45;
      this.rainGain = this.ctx.createGain(); this.rainGain.gain.value = 0;
      src.connect(f).connect(this.rainGain).connect(this.master);
      src.start();
    }
    if (this.rainGain) {
      this.rainGain.gain.linearRampToValueAtTime(on ? 0.05 : 0,
        this.ctx.currentTime + 1.2);
    }
  }
  step(wood) {
    if (wood) { this.noise(0.07, 0.1, 240, 900); this.tone(96, 0.07, 'triangle', 0.07, 62); }
    else this.noise(0.09, 0.07, 500, 1700);
  }
  board() { this.tone(150, 0.16, 'triangle', 0.12, 84); this.noise(0.22, 0.1, 300, 1300, 0.03); }
  rowStroke() { this.noise(0.34, 0.09, 350, 1500); }
  castWhoosh() { this.noise(0.42, 0.13, 900, 3600); }
  splash(big = false) {
    this.noise(big ? 0.55 : 0.3, big ? 0.2 : 0.13, 500, 2800);
    this.tone(big ? 320 : 430, 0.2, 'sine', 0.05, 120);
  }
  nibble() { this.tone(760, 0.07, 'sine', 0.045, 980); }
  bite() { this.tone(1180, 0.12, 'square', 0.055, 1560); this.splash(false); }
  reelTick() { this.noise(0.035, 0.045, 2200, 5200); }
  surge() { this.noise(0.4, 0.13, 420, 1900); this.tone(210, 0.32, 'sawtooth', 0.035, 130); }
  snap() { this.tone(1500, 0.16, 'square', 0.07, 240); this.noise(0.2, 0.1, 1200, 4200); }
  caught() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.11, null, i * 0.11)); }
  questDone() { [392, 523, 659].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.1, null, i * 0.13)); }
  click() { this.tone(880, 0.06, 'triangle', 0.05, 660); }
}
