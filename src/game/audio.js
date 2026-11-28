// Small procedural sound kit. No audio files, no dependencies.

export class AudioEngine {
  constructor(video) {
    this.video = video;
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noise = null;
    this.videoVolume = 0.42;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 20;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      this.master.connect(comp).connect(this.ctx.destination);
      this.noise = this.makeNoise();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.video) {
      this.video.volume = this.muted ? 0 : this.videoVolume;
      this.video.muted = this.muted;
    }
  }

  makeNoise() {
    const len = Math.floor(this.ctx.sampleRate * 0.4);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
    if (this.video) {
      this.video.muted = muted;
      this.video.volume = muted ? 0 : this.videoVolume;
    }
  }

  tone({ freq = 440, type = 'sine', dur = 0.18, gain = 0.18, slide = 0, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  noiseBurst({ dur = 0.12, gain = 0.12, freq = 1600, q = 0.8, delay = 0 } = {}) {
    if (!this.ctx || this.muted || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  hit(quality = 0.8, combo = 0) {
    const step = Math.min(combo, 16);
    const base = 330 * Math.pow(2, step / 24);
    this.tone({ freq: base, type: 'triangle', dur: 0.13, gain: 0.16 });
    this.tone({ freq: base * 2, type: 'sine', dur: 0.1, gain: 0.06, delay: 0.01 });
    this.noiseBurst({ dur: 0.06, gain: 0.05, freq: 2400 });
    if (quality > 0.88) this.perfect(step);
  }

  perfect(step = 0) {
    const base = 660 * Math.pow(2, Math.min(step, 12) / 24);
    this.tone({ freq: base * 1.5, type: 'sine', dur: 0.22, gain: 0.08, delay: 0.04 });
    this.tone({ freq: base * 2, type: 'sine', dur: 0.3, gain: 0.06, delay: 0.1 });
  }

  whoosh(up = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(up ? 500 : 1800, t);
    f.frequency.exponentialRampToValueAtTime(up ? 2400 : 400, t + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 0.32);
  }

  moveStart() {
    this.whoosh(true);
    this.tone({ freq: 180, type: 'sine', dur: 0.18, gain: 0.1 });
  }

  roundClear() {
    [523.25, 659.25, 783.99].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.28, gain: 0.1, delay: i * 0.075 }));
  }

  count() {
    this.tone({ freq: 440, type: 'sine', dur: 0.08, gain: 0.08 });
  }

  finish() {
    [392, 523.25, 659.25, 783.99].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.45, gain: 0.1, delay: i * 0.12 }));
    this.noiseBurst({ dur: 0.5, gain: 0.05, freq: 1200, delay: 0.1 });
  }

  error() {
    this.tone({ freq: 160, type: 'sawtooth', dur: 0.2, gain: 0.08 });
    this.tone({ freq: 120, type: 'sawtooth', dur: 0.3, gain: 0.07, delay: 0.12 });
  }
}
