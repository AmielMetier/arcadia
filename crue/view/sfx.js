// Crue — bruitages synthétisés (WebAudio), sans fichier : cor des vagues, pierre posée, jets, souffle du feu, tintement du gel,
// foudre, mortier, créatures qui éclatent, éboulement, alarme du village, et un léger clapotis de fond.
// Le contexte audio naît au premier geste du joueur (unlock) et se ferme dans dispose().
export class Sfx {
  constructor() { this.ctx = null; this.last = {}; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.out = DDVolume.gain(c, 'fx'); this.out.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // l'eau : un bruit filtré en boucle, dont le volume suit la quantité d'eau qui coule
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const bp = c.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 350; bp.gain.value = 6;
    this.water = c.createGain(); this.water.gain.value = 0.05;
    src.connect(lp).connect(bp).connect(this.water).connect(this.out); src.start();
    this.lp = lp;
  }
  dispose() { if (this.ctx) this.ctx.close(); this.ctx = null; }

  setWater(v) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = Math.min(1, v);
    this.water.gain.setTargetAtTime(k * 0.22, t, 0.4);
    this.lp.frequency.setTargetAtTime(500 + k * 1400, t, 0.4);
  }

  tone(f, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(dur, { f = 2000, q = 0.8, vol = 0.2, at = 0, type = 'bandpass', slide = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (slide) fl.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  play(name) {
    if (!this.ctx) return;
    // un même bruit ne se répète pas plus de 12 fois par seconde
    const now = this.ctx.currentTime; if (now - (this.last[name] || 0) < 0.08) return; this.last[name] = now;
    switch (name) {
      case 'pop': this.tone(520 + Math.random() * 200, 0.08, { type: 'sine', vol: 0.12, slide: 1.8 }); break;
      case 'zap': this.hiss(0.18, { f: 5000, q: 2, vol: 0.12, type: 'highpass' }); this.tone(1200, 0.1, { type: 'sawtooth', vol: 0.04, slide: 0.3 }); break;
      case 'twang': this.tone(180, 0.18, { type: 'triangle', vol: 0.14, slide: 0.5 }); break;
      case 'boomlite': this.tone(90, 0.3, { type: 'sine', vol: 0.25, slide: 0.5 }); this.hiss(0.3, { f: 400, vol: 0.12, type: 'lowpass' }); break;
      case 'send': this.tone(300, 0.12, { type: 'square', vol: 0.05, slide: 0.6 }); this.hiss(0.15, { f: 800, vol: 0.08 }); break;
      case 'click': this.tone(880, 0.06, { type: 'square', vol: 0.05 }); break;
      case 'err': this.tone(220, 0.15, { type: 'square', vol: 0.07, slide: 0.7 }); break;
      case 'build': this.tone(140, 0.12, { type: 'triangle', vol: 0.3, slide: 0.6 }); this.hiss(0.1, { f: 900, vol: 0.12 }); break;
      case 'up': [523, 659, 784].forEach((f, k) => this.tone(f, 0.12, { type: 'triangle', vol: 0.12, at: k * 0.06 })); break;
      case 'sell': [784, 523].forEach((f, k) => this.tone(f, 0.1, { type: 'triangle', vol: 0.1, at: k * 0.07 })); break;
      case 'shot': this.hiss(0.25, { f: 600, vol: 0.12, slide: 3 }); break;
      case 'steam': this.hiss(0.45, { f: 4000, q: 0.5, vol: 0.09, type: 'highpass' }); break;
      case 'frost': [1568, 2093, 2637].forEach((f, k) => this.tone(f, 0.25, { vol: 0.05, at: k * 0.04 })); break;
      case 'boom': this.tone(70, 0.6, { type: 'sine', vol: 0.5, slide: 0.4 }); this.hiss(0.8, { f: 500, vol: 0.35, slide: 0.3, type: 'lowpass' }); break;
      case 'lost': this.hiss(0.6, { f: 300, vol: 0.3, type: 'lowpass', slide: 0.5 }); this.tone(90, 0.4, { type: 'triangle', vol: 0.2, slide: 0.5 }); break;
      case 'hit': this.tone(330, 0.18, { type: 'square', vol: 0.08 }); this.tone(262, 0.22, { type: 'square', vol: 0.08, at: 0.18 }); break;
      case 'wave': this.tone(110, 1.2, { type: 'sawtooth', vol: 0.12 }); this.tone(165, 1.2, { type: 'sawtooth', vol: 0.07 }); break;
      case 'cleared': [392, 523, 659, 784].forEach((f, k) => this.tone(f, 0.18, { type: 'triangle', vol: 0.1, at: k * 0.08 })); break;
      case 'reflux': this.hiss(1.4, { f: 300, vol: 0.25, slide: 6, q: 3 }); break;
      case 'won': [523, 659, 784, 1047, 784, 1047].forEach((f, k) => this.tone(f, 0.3, { type: 'triangle', vol: 0.14, at: k * 0.14 })); break;
      case 'defeat': [392, 330, 262, 196].forEach((f, k) => this.tone(f, 0.45, { type: 'sawtooth', vol: 0.08, at: k * 0.25 })); break;
    }
  }
}
