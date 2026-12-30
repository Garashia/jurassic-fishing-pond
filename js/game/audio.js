// 効果音と環境音。すべて WebAudio で合成する（音声ファイルなし）
const TAU = Math.PI * 2;

export class Audio {
  constructor(on = true, volume = 0.8) {
    this.on = on;
    this.volume = volume;
    this.time = 'day';
    this.nextCall = 4;
    this.nextChirp = 0;
  }

  // ブラウザの制約で、最初の操作のあとにだけ鳴らせる
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let c;
    try { c = this.ctx = new AC(); } catch { return; }
    this.master = c.createGain();
    this.master.gain.value = this.on ? this.volume : 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    // 白色雑音と残響
    const n = c.sampleRate * 2;
    this.noise = c.createBuffer(1, n, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2); }
    this.rev = c.createConvolver();
    this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = 0.3;
    this.rev.connect(rg).connect(this.master);
    this.dry = c.createGain();
    this.dry.connect(this.master);
    this.dry.connect(this.rev);
    // 水のさざめき・風・滝
    this.bed = [this.loop('bandpass', 420, 0.7, 0.05, 0.13, 0.03), this.loop('lowpass', 240, 0.4, 0.07, 0.05, 0.04), this.loop('bandpass', 1500, 0.35, 0.012, 0.21, 0.004)];
    this.setTime(this.time);
  }

  loop(type, f, q, gain, rate, depth) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noise; s.loop = true;
    fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.value = gain; l.frequency.value = rate; lg.gain.value = depth;
    l.connect(lg).connect(g.gain);
    s.connect(fl).connect(g).connect(this.master);
    s.start(0, Math.random() * 1.5); l.start();
    return g;
  }

  setOn(on) { this.on = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.05); }
  setVolume(v) { this.volume = v; this.setOn(this.on); }
  setTime(t) { this.time = t; }
  hidden(h) { if (this.ctx) (h ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  tone(f0, f1, dur, gain, { type = 'sine', at = 0, attack = 0.008, wet = false } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(wet ? this.rev : this.dry);
    o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(type, f0, f1, dur, gain, { at = 0, attack = 0.01, q = 1 } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(this.dry);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  play(name, k = 0) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    switch (name) {
      case 'ui': this.tone(720, 540, 0.07, 0.10, { type: 'triangle' }); break;
      case 'cast': this.hiss('bandpass', 500, 2600, 0.28, 0.5, { q: 1.4, attack: 0.12 }); this.hiss('highpass', 3200, 5200, 0.9, 0.05, { at: 0.2, attack: 0.1 }); break;
      case 'plop': this.tone(260, 720, 0.10, 0.3); this.tone(180, 90, 0.18, 0.25); this.hiss('bandpass', 1400, 500, 0.35, 0.22); break;
      case 'nibble': this.tone(480 + Math.random() * 90, 760, 0.06, 0.13); break;
      case 'bite': this.tone(170, 55, 0.35, 0.6); this.hiss('bandpass', 900, 260, 0.5, 0.45); this.tone(1175, 1175, 0.12, 0.14, { type: 'triangle', at: 0.02 }); this.tone(1568, 1568, 0.22, 0.14, { type: 'triangle', at: 0.13 }); break;
      case 'click': this.hiss('bandpass', 2600, 2100, 0.028, 0.16, { q: 6, attack: 0.002 }); break;
      case 'drag': this.hiss('bandpass', 3400, 2700, 0.05, 0.12, { q: 9, attack: 0.002 }); break;
      case 'thrash': this.hiss('bandpass', 700, 1500, 0.4, 0.18 + 0.2 * k, { attack: 0.05, q: 0.6 }); this.tone(130, 70, 0.2, 0.2 * k + 0.05); break;
      case 'splash': this.hiss('lowpass', 2800, 380, 0.9 + k * 0.7, 0.5 + 0.35 * k, { attack: 0.015, q: 0.5 }); this.hiss('highpass', 2600, 5200, 0.7 + k * 0.4, 0.14, { at: 0.08, attack: 0.09 }); this.tone(120, 42, 0.4 + k * 0.3, 0.5 * k + 0.12); break;
      case 'snap': this.hiss('highpass', 1800, 6000, 0.09, 0.6, { attack: 0.002 }); this.tone(1500, 260, 0.22, 0.2, { type: 'sawtooth' }); this.tone(330, 196, 0.5, 0.10, { type: 'triangle', at: 0.18 }); break;
      case 'miss': this.tone(392, 370, 0.18, 0.12, { type: 'triangle' }); this.tone(294, 262, 0.35, 0.12, { type: 'triangle', at: 0.17 }); break;
      case 'jingle': {
        const seq = [[523, 659, 784], [523, 659, 784, 1047], [440, 554, 659, 880, 1109], [392, 523, 659, 784, 1047, 1319], [349, 523, 698, 880, 1047, 1397, 1760]][k];
        seq.forEach((f, i) => { const at = 0.12 + i * 0.095, last = i === seq.length - 1; this.tone(f, f, last ? 1.3 : 0.45, 0.14, { type: 'triangle', at }); this.tone(f * 2, f * 2, last ? 0.9 : 0.25, 0.05, { at }); });
        if (k >= 3) this.tone(seq[0] / 2, seq[0] / 2, 1.8, 0.16, { at: 0.12, attack: 0.1 });
        break;
      }
      case 'stamp': this.tone(140, 60, 0.12, 0.5); this.hiss('lowpass', 900, 300, 0.09, 0.4, { attack: 0.003 }); break;
    }
  }

  // 遠くの恐竜の声と、虫・翼竜の声
  update(dt) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    if ((this.nextCall -= dt) < 0) {
      this.nextCall = 16 + Math.random() * 26;
      const f = 62 + Math.random() * 26;
      this.tone(f, f * 1.5, 1.5, 0.22, { type: 'sawtooth', attack: 0.5, wet: true });
      this.tone(f * 1.5, f * 0.85, 1.9, 0.18, { type: 'triangle', at: 1.2, attack: 0.25, wet: true });
    }
    if ((this.nextChirp -= dt) < 0) {
      if (this.time === 'night' || this.time === 'dusk') {
        const n = 3 + Math.floor(Math.random() * 3), f = 3900 + Math.random() * 500;
        for (let i = 0; i < n; i++) this.tone(f, f * 0.985, 0.045, this.time === 'night' ? 0.016 : 0.009, { at: i * 0.062 });
        this.nextChirp = 0.55 + Math.random() * 0.9;
      } else {
        const f = 1300 + Math.random() * 1100, n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this.tone(f * (1 + i * 0.07), f * 0.62, 0.17, 0.022, { at: i * 0.24, attack: 0.03, wet: true });
        this.nextChirp = 3 + Math.random() * 7;
      }
    }
  }
}
