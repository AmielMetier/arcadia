// CRS vs Manifs — bruitages de dessin animé, tous synthétisés (WebAudio), sans fichier :
// boing des boucliers, bonk de la matraque, sifflet à coulisse des vols planés, plof à l'atterrissage, canard en caoutchouc,
// trombone triste des bavures, corne de brume des vagues, tiroir-caisse des interpellations, pfffrt des fumigènes, oiseaux des sonnés,
// et des voix qui baragouinent : la foule scande ses slogans (plusieurs voix, des claps), les CRS aboient, les envolés crient.
// La musique : une java d'accordéon écrite note à note (MELO), basse et contretemps ; elle presse quand le préfet s'énerve, gronde face à un boss.
// Le contexte audio naît au premier geste du joueur (unlock) et se ferme dans dispose().
const N = (m) => 440 * 2 ** ((m - 69) / 12);
// formants (Hz) des voyelles : de quoi faire « parler » une onde en dents de scie
const VOW = { a: [800, 1250], e: [480, 1850], i: [300, 2300], o: [480, 850], u: [320, 1650], y: [320, 1650], é: [420, 2000], è: [560, 1750], à: [800, 1250], â: [780, 1150], ou: [320, 800], on: [450, 820], an: [700, 1100], in: [550, 1600] };
function syllables(text) {
  const t = text.toLowerCase().normalize('NFC').replace(/[^a-zàâéèêëîïôûüç' -]/g, ' ');
  const out = [];
  const re = /([^aeiouyéèêëàâîïôûü\s'-]*)(ou|on|an|en|in|[aeiouyéèêëàâîïôûü]+)/g;
  let m;
  while ((m = re.exec(t))) {
    let v = m[2];
    v = v === 'en' ? 'an' : v.length > 1 && !VOW[v] ? v[v.length - 1] : v;
    v = ({ ê: 'è', ë: 'è', î: 'i', ï: 'i', ô: 'o', û: 'u', ü: 'u' })[v] || v;
    out.push({ c: m[1], v: VOW[v] ? v : 'a' });
  }
  return out.length ? out : [{ c: '', v: 'a' }];
}
// java en la mineur : 16 mesures de six croches. [note, durée] à l'endroit où elle commence.
const line = (txt) => { const out = []; for (const w of txt.trim().split(/\s+/)) { const [n, d = 1] = w.split(':').map(Number); out.push(n ? [n, d] : null); for (let i = 1; i < d; i++) out.push(null); } return out; };
const MELO = {
  java: line(`76:2 75 76:2 81  79:2 77 76:3  74:2 73 74:2 77  76:6  76:2 74 72:2 71  69:2 71 72:3  71:2 72 71:2 68  69:6
              84:2 83 84:2 81  79:2 81 77:3  81:2 79 77:2 76  74:6  76 77 76 75 76 80  83:2 81 80:3  81:2 76 72:2 76  69:4 0:2`),
  boss: line(`69 69 72 69 69 75  74:2 72 69:3  69 69 72 69 69 76  75:2 74 72:3  77 76 77 81:3  80 79 80 76:3  75 76 75 74 72 71  69:3 0:3`),
};
const CHORDS = [[[45, 1], [45, 1], [50, 1], [45, 1], [41, 0], [45, 1], [40, 0], [45, 1]], [[45, 1], [45, 1], [45, 1], [50, 1], [41, 0], [40, 0], [40, 0], [45, 1]]];

export class Sfx {
  constructor() { this.ctx = null; this.beat = 0; this.next = 0; this.vuvu = 4; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.fx = DDVolume.gain(c, 'fx'); this.fx.connect(this.master);
    this.mus = DDVolume.gain(c, 'music'); this.mus.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.2; this.music.connect(this.mus);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.fx); s.start(); return { g, fl }; };
    this.crowd = loop('bandpass', 520, 0.7);
    this.crowd2 = loop('bandpass', 1300, 1.4);
    this.water = loop('highpass', 1800, 0.5);
    this.hiss = loop('highpass', 3500, 0.4);
    // sirène deux tons du camion
    this.sir = c.createOscillator(); this.sir.type = 'triangle'; this.sir.frequency.value = 660;
    this.sirG = c.createGain(); this.sirG.gain.value = 0; this.sir.connect(this.sirG).connect(this.fx); this.sir.start();
    this.next = c.currentTime + 0.2;
  }

  // ---------------------------------------------------------------- briques
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  osc(type, f, t, dur, vol, { to = null, out, vib = 0, vibF = 8, curve = 'exp' } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) (curve === 'lin' ? o.frequency.linearRampToValueAtTime(to, t + dur) : o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur));
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vibF; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
    this.env(g, t, 0.006, vol, dur); o.connect(g).connect(out || this.fx); o.start(t); o.stop(t + dur + 0.1);
    return o;
  }
  nz(t, dur, vol, { f = 1000, q = 1, type = 'bandpass', to = null, out, a = 0.003 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.env(g, t, a, vol, dur); s.connect(fl).connect(g).connect(out || this.fx); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  get t() { return this.ctx.currentTime; }

  // ---------------------------------------------------------------- voix qui baragouinent
  // pitch : hauteur de la voix (Hz) ; rate : durée d'une syllabe ; up : la fin monte (exclamation)
  voice(text, { pitch = 220, rate = 0.13, vol = 0.22, at = 0, up = true, out, wobble = 0.06, pan = 0, radio = false, max = 14 } = {}) {
    const c = this.ctx; if (!c) return;
    const syl = syllables(text).slice(0, max);
    let t = c.currentTime + at;
    const dest = c.createGain(); dest.gain.value = vol;
    let sink = out || this.fx;
    if (radio) { // talkie-walkie : bande étroite, saturation, grésillement
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.6;
      const ws = c.createWaveShaper(), k = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; k[i] = Math.tanh(x * 4); } ws.curve = k;
      bp.connect(ws).connect(sink); sink = bp;
      this.nz(t, 0.12, 0.25, { f: 3000, q: 0.5, out: this.fx }); this.osc('sine', 1400, t, 0.05, 0.06);
    }
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; dest.connect(p).connect(sink); } else dest.connect(sink);
    syl.forEach((s, i) => {
      const last = i === syl.length - 1, dur = rate * (last ? 1.7 : 0.85 + Math.random() * 0.3);
      const f0 = pitch * (1 + (Math.random() - 0.5) * wobble * 2) * (last && up ? 1.25 : 1);
      if (s.c) this.nz(t, 0.04, 0.5, { f: /[sfchz]/.test(s.c) ? 4500 : 1800, q: 1.2, out: dest });
      if (radio && Math.random() < 0.3) this.nz(t, 0.03, 0.15, { f: 5000, q: 0.5, out: this.fx });
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (last && up ? 1.15 : 0.95), t + dur);
      const g = c.createGain(); this.env(g, t + 0.01, 0.025, 1, dur);
      const [F1, F2] = VOW[s.v];
      for (const [F, gq] of [[F1, 1], [F2, 0.6]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = F; bp.Q.value = 6; const bg = c.createGain(); bg.gain.value = gq * 2.2; o.connect(bp).connect(bg).connect(g); }
      g.connect(dest); o.start(t); o.stop(t + dur + 0.1);
      t += dur;
    });
    return t - c.currentTime;
  }
  // la foule scande : plusieurs voix décalées, des claps sur les temps
  chant(text, n = 10, vol = 0.6) {
    if (!this.ctx) return;
    const voices = Math.min(5, 2 + Math.floor(n / 8)), v = Math.min(1, 0.35 + n / 40) * vol;
    let len = 0;
    for (let i = 0; i < voices; i++) len = Math.max(len, this.voice(text, { pitch: 150 + Math.random() * 170, rate: 0.17, vol: 0.13 * v, at: Math.random() * 0.05, wobble: 0.04, pan: (Math.random() - 0.5) * 1.4 }) || 0);
    for (let k = 0; k * 0.34 < len; k++) { this.nz(this.t + k * 0.34, 0.06, 0.35 * v, { f: 1600, q: 0.8 }); this.nz(this.t + k * 0.34 + 0.01, 0.05, 0.25 * v, { f: 2400, q: 1 }); }
  }

  // ---------------------------------------------------------------- bruitages
  play(k, o = {}) {
    if (!this.ctx) return;
    const v = o.vol ?? 1, t = this.t;
    switch (k) {
      case 'boing': // bouclier : ressort
        this.osc('sine', 180 + Math.random() * 60, t, 0.42, 0.5 * v, { to: 420, vib: 70, vibF: 22, curve: 'lin' });
        this.nz(t, 0.06, 0.35 * v, { f: 300, q: 1 });
        break;
      case 'bonk': // matraque : bloc de bois + couinement
        this.osc('triangle', 1100, t, 0.09, 0.5 * v, { to: 350 });
        this.nz(t, 0.05, 0.5 * v, { f: 2600, q: 6 });
        this.osc('sine', 1400, t + 0.05, 0.12, 0.18 * v, { to: 2200, vib: 120, vibF: 30 });
        break;
      case 'whoosh': this.nz(t, 0.18, 0.18 * v, { f: 600, q: 0.8, to: 3000 }); break;
      case 'fly': // sifflet à coulisse qui monte
        this.osc('sine', 500 + Math.random() * 150, t, 0.55, 0.22 * v, { to: 2000 + Math.random() * 500, vib: 25, vibF: 7 });
        break;
      case 'plop': // atterrissage : boum mou + canard
        this.osc('sine', 160, t, 0.22, 0.5 * v, { to: 45 }); this.nz(t, 0.12, 0.35 * v, { f: 400, q: 0.7, type: 'lowpass' });
        if (Math.random() < 0.5) this.play('squeak', { vol: 0.6 * v });
        break;
      case 'squeak': this.osc('square', 1300, t, 0.07, 0.07 * v, { to: 1900 }); this.osc('square', 1700, t + 0.07, 0.09, 0.07 * v, { to: 1100 }); break;
      case 'bavure': // trombone triste : wah wah wah waaah
        [0, 1, 2, 3].forEach((i) => {
          const tt = t + i * 0.32, f = N(58 - i), dur = i === 3 ? 0.9 : 0.28;
          const c = this.ctx, os = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
          os.type = 'sawtooth'; os.frequency.setValueAtTime(f, tt); if (i === 3) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6; lg.gain.value = 6; l.connect(lg).connect(os.frequency); l.start(tt); l.stop(tt + dur); }
          lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(300, tt); lp.frequency.linearRampToValueAtTime(1300, tt + 0.12); lp.frequency.linearRampToValueAtTime(400, tt + dur);
          this.env(g, tt, 0.03, 0.22, dur); os.connect(lp).connect(g).connect(this.fx); os.start(tt); os.stop(tt + dur + 0.1);
        });
        break;
      case 'hit': this.play('bonk', { vol: v }); break;
      case 'down': // casseur au tapis : boum + oiseaux
        this.osc('sine', 120, t, 0.3, 0.55, { to: 40 }); this.nz(t, 0.2, 0.4, { f: 250, type: 'lowpass' });
        this.play('tweet', { at: 0.2 });
        break;
      case 'tweet': for (let i = 0; i < 4; i++) this.osc('sine', 2600 + Math.random() * 900, t + (o.at || 0) + i * 0.11, 0.07, 0.07, { to: 3600 + Math.random() * 600 }); break;
      case 'block': this.osc('triangle', 1800, t, 0.12, 0.25 * v, { vib: 200, vibF: 40 }); this.nz(t, 0.05, 0.3 * v, { f: 3500, q: 5 }); break; // « bing » métallique
      case 'stone': this.nz(t, 0.05, 0.25 * v, { f: 1800, q: 4 }); this.osc('square', 300, t, 0.04, 0.05 * v, { to: 150 }); break;
      case 'throw': this.nz(t, 0.15, 0.1 * v, { f: 900, q: 0.8, to: 2400 }); break;
      case 'agentDown': this.osc('sine', 600, t, 0.35, 0.3 * v, { to: 90 }); this.nz(t, 0.08, 0.3 * v, { f: 900 }); this.play('tweet', { at: 0.25 }); break;
      case 'cuff': this.osc('square', 1600, t, 0.04, 0.12); this.osc('square', 2100, t + 0.06, 0.05, 0.12); this.nz(t, 0.03, 0.3, { f: 5000, q: 8 }); break;
      case 'arrest': // claquement de portière + tiroir-caisse
        this.osc('sine', 90, t, 0.18, 0.5, { to: 50 }); this.nz(t, 0.1, 0.4, { f: 700, type: 'lowpass' });
        this.nz(t + 0.2, 0.05, 0.35, { f: 3000, q: 3 });
        this.osc('sine', 2093, t + 0.26, 0.6, 0.18); this.osc('sine', 2637, t + 0.26, 0.6, 0.14); this.osc('sine', 3136, t + 0.3, 0.5, 0.1);
        break;
      case 'gasThrow': this.osc('sine', 300, t, 0.5, 0.12, { to: 900, vib: 15 }); break;
      case 'gasPop': // pfffrrrt
        this.osc('sine', 80, t, 0.25, 0.5, { to: 40 });
        { const c = this.ctx, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), lfo = c.createOscillator();
          s.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(250, t + 1.1);
          lfo.frequency.setValueAtTime(38, t); lfo.frequency.linearRampToValueAtTime(18, t + 1.1); const lg = c.createGain(); lg.gain.value = 0.5; am.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
          this.env(g, t, 0.02, 0.6, 1.1); s.connect(lp).connect(am).connect(g).connect(this.fx); s.start(t); s.stop(t + 1.3); lfo.start(t); lfo.stop(t + 1.3); }
        break;
      case 'cough': for (let i = 0; i < 3; i++) this.nz(t + i * 0.17 + Math.random() * 0.05, 0.1, 0.22 * v, { f: 600 + Math.random() * 400, q: 2 }); break;
      case 'charge': this.play('whistleTrill'); this.voice('à l\'assaut', { pitch: 120, rate: 0.12, vol: 0.4 }); this.nz(t + 0.2, 0.5, 0.35, { f: 160, type: 'lowpass' }); break;
      case 'whistleTrill': { const os = this.osc('sine', 2950, t, 0.5, 0.16, { vib: 140, vibF: 32 }); break; }
      case 'whistle': this.play('whistleTrill'); break;
      case 'order': this.osc('square', 880, t, 0.06, 0.07); this.osc('square', 1175, t + 0.07, 0.08, 0.07); break;
      case 'board': // le camion démarre : vroum + klaxon
        this.osc('sawtooth', 60, t, 0.7, 0.18, { to: 140, vib: 8, vibF: 30 });
        this.osc('square', 415, t + 0.5, 0.18, 0.08); this.osc('square', 494, t + 0.5, 0.18, 0.08);
        break;
      case 'splash': this.nz(t, 0.4, 0.3 * v, { f: 3000, to: 600, q: 0.6 }); this.osc('sine', 900, t, 0.12, 0.1 * v, { to: 300 }); break;
      case 'breach': // kazoo victorieux de la foule
        [0, 4, 7, 12].forEach((s, i) => this.kazoo(N(67 + s), t + i * 0.1, i === 3 ? 0.35 : 0.1, 0.12));
        break;
      case 'wave': // corne de brume : POUET POUEEEET
        this.airhorn(t, 0.25); this.airhorn(t + 0.35, 0.8);
        break;
      case 'cleared': [0, 4, 7, 12, 7, 12].forEach((s, i) => this.kazoo(N(65 + s), t + i * 0.12, i === 5 ? 0.5 : 0.11, 0.14)); this.play('tweet', { at: 0.3 }); break;
      case 'buy': this.osc('square', 988, t, 0.08, 0.1); this.osc('square', 1319, t + 0.08, 0.14, 0.1); this.osc('sine', 2637, t + 0.1, 0.3, 0.06); break;
      case 'click': this.osc('triangle', 700, t, 0.05, 0.12); break;
      case 'over': this.play('bavure'); this.airhorn(t + 1.6, 1.2, 0.7); break;
      case 'tick': this.osc('square', 1000, t, 0.06, 0.1); break;
      case 'screech': // coup de frein
        this.osc('sawtooth', 2300, t, 0.9, 0.07, { to: 1700, vib: 90, vibF: 23 }); this.nz(t, 0.9, 0.3, { f: 2600, q: 4, to: 1500 });
        break;
      case 'slam': this.osc('sine', 85, t, 0.2, 0.6, { to: 45 }); this.nz(t, 0.12, 0.5, { f: 600, type: 'lowpass' }); this.nz(t + 0.01, 0.04, 0.3, { f: 3200, q: 4 }); break;
      case 'engine': this.osc('sawtooth', 55, t, 5.6, 0.12, { to: 38, vib: 6, vibF: 24 }); this.osc('square', 82, t, 5.6, 0.04, { to: 60, vib: 5, vibF: 31 }); break;
      case 'hopBoing': this.osc('sine', 300 + Math.random() * 200, t, 0.22, 0.18 * v, { to: 700, vib: 50, vibF: 25, curve: 'lin' }); break;
      case 'stampHorn': this.airhorn(t, 0.2, 0.6); this.airhorn(t + 0.28, 0.9, 0.6); this.osc('sine', 60, t, 0.4, 0.6, { to: 35 }); break;
      case 'dash': this.nz(t, 0.28, 0.4 * v, { f: 500, q: 0.7, to: 2600 }); this.osc('sine', 120, t, 0.22, 0.4 * v, { to: 260 }); break;
      case 'tap': this.nz(t, 0.05, 0.4 * v, { f: 700, q: 1.5 }); break;
      case 'grab': this.osc('sine', 260, t, 0.1, 0.25, { to: 520 }); this.nz(t, 0.05, 0.3, { f: 1500, q: 2 }); break;
      case 'throwP': this.osc('sine', 380, t, 0.5, 0.2 * v, { to: 1300, vib: 18 }); this.nz(t, 0.25, 0.25 * v, { f: 700, to: 2600, q: 0.7 }); break;
      case 'impact': this.osc('sine', 110, t, 0.3, 0.6 * v, { to: 36 }); this.nz(t, 0.2, 0.45 * v, { f: 320, type: 'lowpass' }); break;
      case 'strike': [0, 1, 2, 3, 4].forEach((i) => this.osc('triangle', 900 + Math.random() * 700, t + i * 0.035, 0.12, 0.2, { to: 500 })); this.nz(t, 0.18, 0.4, { f: 2400, q: 1.5 }); break;
      case 'swish': this.nz(t, 0.35, 0.4, { f: 5200, to: 1800, q: 0.9 }); this.play('arrest'); [0, 4, 7, 12].forEach((q, i) => this.osc('triangle', N(76 + q), t + 0.12 + i * 0.06, 0.3, 0.14)); this.crowdOh(t + 0.1); break;
      case 'splat': this.nz(t, 0.16, 0.45 * v, { f: 500, type: 'lowpass' }); this.osc('sine', 300, t, 0.12, 0.25 * v, { to: 80 }); break;
      case 'growl': this.osc('sawtooth', 85, t, 0.75, 0.16 * v, { to: 130, vib: 12, vibF: 26 }); break;
      case 'woof': for (const d of [0, 0.17]) { this.osc('sawtooth', 420, t + d, 0.09, 0.16 * v, { to: 190 }); this.nz(t + d, 0.07, 0.25 * v, { f: 900, q: 2 }); } break;
      case 'klaxon': for (const d of [0, 0.22]) for (const f of [392, 494]) this.osc('square', f, t + d, 0.15, 0.07); break;
      case 'clang': this.osc('triangle', 520, t, 0.22, 0.3 * v, { to: 480, vib: 30, vibF: 60 }); this.osc('square', 1730, t, 0.07, 0.07 * v); this.nz(t, 0.05, 0.4 * v, { f: 3000, q: 4 }); break;
      case 'rev': this.osc('sawtooth', 60, t, 1, 0.22, { to: 170, vib: 10, vibF: 28 }); break;
      case 'engine2': this.osc('sawtooth', 95, t, 1.4, 0.24, { to: 125, vib: 9, vibF: 32 }); this.nz(t, 1.2, 0.2, { f: 300, type: 'lowpass' }); break;
      case 'stall': [0, 0.14, 0.32].forEach((d, i) => this.osc('sawtooth', 110 - i * 22, t + d, 0.12, 0.22, { to: 50 })); this.nz(t + 0.4, 0.7, 0.2, { f: 3800, to: 1200 }); break;
      case 'charge2': this.osc('sawtooth', 110, t, 0.95, 0.13, { to: 880 }); this.osc('square', 55, t, 0.95, 0.09, { to: 440 }); break;
      case 'drop': this.osc('sine', 95, t, 1.1, 0.9, { to: 28 }); this.nz(t, 0.4, 0.5, { f: 180, type: 'lowpass' }); break;
      case 'squash': this.osc('sine', 330, t, 0.5, 0.25, { to: 150, vib: 20 }); break;
      case 'boing2': this.osc('sine', 130, t, 0.7, 0.45, { to: 520, vib: 60, vibF: 13, curve: 'lin' }); break;
      case 'squeakBig': this.osc('square', 520, t, 0.16, 0.13, { to: 880 }); this.osc('square', 760, t + 0.16, 0.2, 0.12, { to: 400 }); break;
      case 'boom': this.osc('sine', 130, t, 0.9, 0.9, { to: 24 }); this.nz(t, 0.9, 0.7, { f: 900, type: 'lowpass', to: 120 }); break;
      case 'deflate': this.osc('sawtooth', 900, t, 2.3, 0.13, { to: 170, vib: 130, vibF: 17 }); this.nz(t, 2.3, 0.35, { f: 3200, q: 0.6, to: 700 }); break;
      case 'airraid': this.osc('sawtooth', 180, t, 1.5, 0.1, { to: 420 }); this.osc('sawtooth', 183, t, 1.5, 0.1, { to: 428 }); this.osc('sine', 60, t, 0.8, 0.6, { to: 30 }); break;
      case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((q, i) => { this.accordeon(N(60 + q), t + i * 0.13, i === 6 ? 1.4 : 0.2, 0.2, this.fx); }); this.crowdOh(t + 0.8); break;
      case 'vuvu': this.vuvuzela(t, 0.6 + Math.random() * 0.8, 0.05 * v); break;
    }
  }
  kazoo(f, t, dur, vol) {
    const c = this.ctx, os = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
    os.type = 'sawtooth'; os.frequency.setValueAtTime(f * 0.97, t); os.frequency.linearRampToValueAtTime(f, t + 0.04);
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 7; lg.gain.value = f * 0.02; l.connect(lg).connect(os.frequency); l.start(t); l.stop(t + dur + 0.1);
    bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.5;
    this.env(g, t, 0.01, vol, dur); os.connect(bp).connect(g).connect(this.fx); os.start(t); os.stop(t + dur + 0.1);
    this.nz(t, dur, vol * 0.3, { f: 1400, q: 3 });
  }
  airhorn(t, dur, vol = 0.5) {
    for (const f of [466, 470, 233]) { const o = this.osc('sawtooth', f, t, dur, 0.09 * vol * 2); }
    this.nz(t, dur, 0.06 * vol, { f: 900, q: 2 });
  }
  vuvuzela(t, dur, vol) {
    const c = this.ctx, os = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
    os.type = 'sawtooth'; os.frequency.setValueAtTime(228 + Math.random() * 12, t);
    bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.setValueAtTime(vol, t + dur - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    os.connect(bp).connect(g).connect(this.fx); os.start(t); os.stop(t + dur + 0.05);
  }

  // un « oh ! » de foule
  crowdOh(t) { for (let i = 0; i < 4; i++) { const f = 190 + i * 47; const c = this.ctx, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.25); o.frequency.linearRampToValueAtTime(f * 1.05, t + 0.8); b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = 3; this.env(g, t, 0.12, 0.13, 0.75); o.connect(b).connect(g).connect(this.fx); o.start(t); o.stop(t + 1); } }
  accordeon(f, t, dur, vol, out = this.music) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol * 0.8, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const d of [0.9965, 1.0045]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * d; o.connect(lp); o.start(t); o.stop(t + dur + 0.02); } lp.connect(g).connect(out);
  }

  // ---------------------------------------------------------------- ambiance et musique
  update(dt, { crowd = 0, near = 0, water = 0, gas = 0, siren = 0, danger = 0, mode = '', q = 0 }) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, set = (p, v, k = 0.25) => p.setTargetAtTime(v, t, k), loud = Math.min(1, crowd / 50) * 0.05 + Math.min(1, near / 18) * 0.09;
    set(this.crowd.g.gain, loud); set(this.crowd2.g.gain, loud * 0.35 * (0.6 + 0.4 * Math.sin(t * 1.7))); set(this.water.g.gain, water ? 0.16 : 0, 0.05); set(this.hiss.g.gain, Math.min(0.06, gas * 0.025) + (q === 2 && mode ? 0.012 : 0));
    set(this.sirG.gain, siren, 0.1); this.sir.frequency.setTargetAtTime(Math.sin(t * 2.6) > 0 ? 660 : 880, t, 0.02);
    if (!mode) { this.next = t + 0.25; this.beat = 0; return; }
    const boss = mode === 'boss', calm = mode === 'calme', st = (boss ? 0.178 : calm ? 0.235 : 0.2) * (1 - 0.13 * Math.max(0, danger - 0.4)); if (this.next < t - 0.3) this.next = t + 0.05;
    while (this.next < t + 0.14) {
      const at = this.next, i = this.beat++ % 96, bar = Math.floor(i / 6), s6 = i % 6, [root, min] = CHORDS[boss ? 1 : 0][bar % 8], tr = [0, 3, -2][q] || 0, out = this.music; // une mesure : six croches (java)
      if (s6 === 0) { this.osc('triangle', N(root + tr), at, st * 1.7, 0.5, { out }); if (!calm) this.osc('sine', 105, at, 0.09, 0.6, { to: 45, out }); }
      if (s6 === 3 && !calm) this.osc('triangle', N(root + 7 + tr), at, st * 1.1, 0.32, { out });
      if (s6 === 2 || s6 === 4) { for (const k of [12, min ? 15 : 16, 19]) this.osc('triangle', N(root + k + tr), at, st * 0.7, 0.085, { out }); if (!calm) this.nz(at, 0.05, 0.2, { f: 4200, q: 0.7, out }); }
      if (boss && s6 % 3 === 0) this.osc('sawtooth', N(root - 12 + tr), at, st * 1.5, 0.12, { out }); if (danger > 0.7 && s6 % 2 === 0) this.nz(at, 0.03, 0.13, { f: 7500, q: 1, out });
      const m = (boss ? MELO.boss : MELO.java)[i % (boss ? 48 : 96)]; if (m && (!calm || bar % 4 < 2)) this.accordeon(N(m[0] + tr), at, st * m[1] * 0.94, calm ? 0.07 : 0.115);
      this.next += st;
    }
  }

  dispose() { if (this.ctx) { try { this.ctx.close(); } catch (e) {} } this.ctx = null; }
}
