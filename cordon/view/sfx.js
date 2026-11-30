// Cordon — sons synthétisés (WebAudio), sans fichier : rumeur de la foule et ses tambours, sifflets, chocs sur les boucliers,
// cailloux, fumigènes, lance à eau, sirène du camion ; une pulsation grave qui accélère avec la tension.
// Le contexte audio naît au premier geste du joueur (unlock) et se ferme dans dispose().
export class Sfx {
  constructor() { this.ctx = null; this.beat = 0; this.next = 0; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    this.fx = DDVolume.gain(c, 'fx'); this.fx.connect(this.master);
    this.mus = DDVolume.gain(c, 'music'); this.mus.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.22; this.music.connect(this.mus);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.fx); s.start(); return { g, fl }; };
    this.crowd = loop('bandpass', 520, 0.7);   // la rumeur
    this.crowd2 = loop('bandpass', 1300, 1.4); // les voix plus aiguës
    this.water = loop('highpass', 1800, 0.5);  // la lance
    this.hiss = loop('highpass', 3500, 0.4);   // le fumigène
    // sirène : deux tons
    this.sir = c.createOscillator(); this.sir.type = 'triangle'; this.sir.frequency.value = 660;
    this.sirG = c.createGain(); this.sirG.gain.value = 0; this.sir.connect(this.sirG).connect(this.fx); this.sir.start();
    this.next = c.currentTime + 0.2;
  }

  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  tone(f, dur, { type = 'sine', vol = 0.3, slide = 0, at = 0, out } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    this.env(g, t, 0.005, vol, dur); o.connect(g).connect(out || this.fx); o.start(t); o.stop(t + dur + 0.05);
  }
  hit(f, dur, { vol = 0.4, q = 1, type = 'bandpass', at = 0, out } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    this.env(g, t, 0.003, vol, dur); s.connect(fl).connect(g).connect(out || this.fx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  play(k, o = {}) {
    if (!this.ctx) return;
    const v = o.vol ?? 1;
    switch (k) {
      case 'shove': this.hit(240, 0.16, { vol: 0.5 * v, q: 1.5 }); this.tone(90, 0.12, { vol: 0.35 * v, slide: 0.6 }); break;
      case 'swing': this.hit(2200, 0.08, { vol: 0.12 * v, q: 0.8 }); break;
      case 'hit': this.hit(900, 0.07, { vol: 0.45 * v, q: 2 }); this.tone(180, 0.08, { type: 'square', vol: 0.12 * v, slide: 0.5 }); break;
      case 'bavure': this.hit(900, 0.07, { vol: 0.4 }); this.tone(520, 0.35, { type: 'sawtooth', vol: 0.12, slide: 0.6 }); this.crowdBoo(); break;
      case 'down': this.tone(140, 0.25, { vol: 0.3, slide: 0.5 }); this.hit(300, 0.2, { vol: 0.3 }); break;
      case 'block': this.hit(3200, 0.06, { vol: 0.35 * v, q: 3 }); this.tone(1400, 0.08, { type: 'triangle', vol: 0.12 * v }); break;
      case 'stone': this.hit(1800, 0.05, { vol: 0.3 * v, q: 4 }); break;
      case 'throw': this.hit(1200, 0.12, { vol: 0.07 * v, q: 0.6 }); break;
      case 'agentDown': this.hit(600, 0.12, { vol: 0.4 * v }); this.tone(220, 0.2, { type: 'square', vol: 0.1 * v, slide: 0.5 }); break;
      case 'cuff': this.tone(1600, 0.05, { type: 'square', vol: 0.1 }); this.tone(1200, 0.05, { type: 'square', vol: 0.1, at: 0.06 }); break;
      case 'arrest': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.18, at: i * 0.08 })); break;
      case 'gasThrow': this.tone(300, 0.25, { vol: 0.12, slide: 2 }); break;
      case 'gasPop': this.hit(400, 0.3, { vol: 0.6, q: 0.7 }); this.tone(70, 0.3, { vol: 0.4, slide: 0.5 }); break;
      case 'charge': this.whistle(2); this.hit(150, 0.4, { vol: 0.4, q: 0.8, type: 'lowpass' }); break;
      case 'whistle': this.whistle(1); break;
      case 'order': this.tone(880, 0.07, { type: 'square', vol: 0.08 }); this.tone(1175, 0.09, { type: 'square', vol: 0.08, at: 0.08 }); break;
      case 'board': this.tone(220, 0.15, { type: 'sawtooth', vol: 0.1, slide: 1.6 }); this.hit(200, 0.3, { vol: 0.25, type: 'lowpass' }); break;
      case 'breach': this.tone(330, 0.35, { type: 'sawtooth', vol: 0.12, slide: 0.7 }); this.crowdCheer(); break;
      case 'wave': [0, 0.25, 0.5].forEach((t) => this.hit(110, 0.3, { vol: 0.7, type: 'lowpass', q: 1, at: t })); this.whistle(1); break;
      case 'cleared': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.18, at: i * 0.1 })); break;
      case 'buy': this.tone(988, 0.08, { type: 'square', vol: 0.1 }); this.tone(1319, 0.14, { type: 'square', vol: 0.1, at: 0.08 }); break;
      case 'click': this.tone(700, 0.05, { type: 'triangle', vol: 0.12 }); break;
      case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, { type: 'sawtooth', vol: 0.12, at: i * 0.22 })); break;
      case 'tick': this.tone(1000, 0.06, { type: 'square', vol: 0.1 }); break;
    }
  }
  whistle(n) { for (let i = 0; i < n; i++) { this.tone(2900, 0.16, { vol: 0.12, at: i * 0.22 }); this.tone(3100, 0.16, { type: 'triangle', vol: 0.05, at: i * 0.22 }); } }
  crowdBoo() { this.hit(350, 0.9, { vol: 0.3, q: 2 }); this.hit(500, 0.8, { vol: 0.2, q: 2, at: 0.1 }); }
  crowdCheer() { this.hit(1500, 0.7, { vol: 0.25, q: 1.2 }); this.hit(2200, 0.5, { vol: 0.12, q: 1.5, at: 0.1 }); }

  // ambiance : la foule (nombre, proximité), la lance, le fumigène, la sirène, et la pulsation qui suit la tension
  update(dt, { crowd = 0, near = 0, water = 0, gas = 0, siren = 0, tension = 0, wave = false }) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, set = (p, v, tc = 0.25) => p.setTargetAtTime(v, t, tc);
    const loud = Math.min(1, crowd / 60) * 0.08 + Math.min(1, near / 20) * 0.14;
    set(this.crowd.g.gain, loud); set(this.crowd2.g.gain, loud * 0.35 * (0.6 + 0.4 * Math.sin(t * 1.7)));
    set(this.water.g.gain, water ? 0.18 : 0, 0.05); set(this.hiss.g.gain, Math.min(0.08, gas * 0.03));
    set(this.sirG.gain, siren ? 0.035 : 0, 0.1); this.sir.frequency.setTargetAtTime(Math.sin(t * 2.6) > 0 ? 660 : 880, t, 0.02);
    // tambours de la foule et pulsation : plus serrés quand la tension monte
    if (!wave) { this.next = t + 0.3; return; }
    const step = 0.5 - Math.min(0.24, tension / 100 * 0.24);
    while (this.next < t + 0.1) {
      const at = this.next - t;
      this.beat++;
      if (crowd > 0) { if (this.beat % 4 === 0 || this.beat % 4 === 2) this.hit(95, 0.22, { vol: 0.22 * Math.min(1, crowd / 30), type: 'lowpass', q: 1, at: Math.max(0, at) }); if (this.beat % 8 === 7) this.hit(180, 0.1, { vol: 0.12, type: 'lowpass', at: Math.max(0, at) }); }
      this.tone(55, 0.25, { vol: 0.25 + tension / 300, slide: 0.8, at: Math.max(0, at), out: this.music });
      if (tension > 60 && this.beat % 2) this.tone(110 * 2 ** ((this.beat % 4) / 12), 0.12, { type: 'square', vol: 0.05, at: Math.max(0, at), out: this.music });
      this.next += step;
    }
  }

  dispose() { if (this.ctx) { try { this.ctx.close(); } catch (e) {} } this.ctx = null; }
}
