// Arcadia Casino : les sons. Dans la grande salle, de vrais enregistrements (sons/sons.mp3 et le brouhaha sons/salle.mp3, faits par
// tools/casino-sons.py) ; au salon VIP, et pour ce qui n'est pas enregistré, des bruitages synthétisés. Tout passe par un limiteur, et un
// son demandé trop souvent est sauté. DDVolume 'fx' pour les effets et les voix, 'music' pour la musique de la salle et les applaudissements : de
// vrais enregistrements libres (CC0), ceux de Birdie Party (golf/music, golf/sounds).
// L'écho suit l'endroit : la salle feutrée, le marbre du hall d'entrée, le sous-sol plus sourd (setLevels).
import { impulse } from '../../backrooms/view/acoustics.js';
import { life } from './vie-lieu.js';
const rnd = (a, b) => a + Math.random() * (b - a);
const MUSIC = '../golf/music/menu.mp3', CLAPS = '../golf/sounds/applause-big2.mp3';
// pas enregistrés (Kenney, CC0, ceux d'Island Rush), selon le sol : filtre (Hz) et force. Feutrés : on marche, on ne claque pas des talons
const STEPS = { tapis: ['pas-beton', 420, 0.085], marbre: ['pas-beton', 1900, 0.05], bois: ['pas-bois', 1100, 0.055] };
// nom du son synthétisé → l'enregistrement de la grande salle, et l'inverse
const REC = { chip: 'jetons', chips: 'jetons', card: 'carte', flip: 'retourne', shuffle: 'melange', lose: 'perdu', roll: 'bille', drink: 'verre', rake: 'ramasse', coin: 'petit', land: 'jetons', up: 'win', empty: 'tick', ball: '' };
const SYN = { jetons: 'chips', carte: 'card', retourne: 'flip', melange: 'shuffle', perdu: 'lose', egal: 'chip', petit: 'win', bille: 'roll', verre: 'drink', ramasse: 'rake', gain: 'chips' };
const STONE = { len: 1.3, curve: 2.6, pre: 9, taps: [[10, 0.5], [31, 0.7], [43, 0.5], [58, 0.4], [87, 0.25]], lp: 4800 }; // le hall d'entrée : sol, plafond à 7 m, murs à 10 m
const GAP = { tick: 0.055, peg: 0.035, stop: 0.08, carte: 0.05, jetons: 0.07, ui: 0.05, deny: 0.25 }; // écart minimal entre deux fois le même son, en s
const TURN = 48, FAR = 16; // boucle du brouhaha (le fichier dure 3 s de plus, pour le fondu) ; portée d'un son
const BEAT = 0.75, LOOP = 114; // le morceau est à 160 à la minute : un temps de danse en vaut deux ; il boucle sur 304 temps justes

export class Sfx {
  constructor() { this.ctx = null; this.timers = []; this.k = 1; this.pos = { bar: 0.3, slots: 0.3, stage: 0 }; this.t0 = null; this.stone = 0; this.speakers = [[0, 0]];
    this.last = {}; this.live = new Set(); this.buf = null; this.cues = null; this.hall = true; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.dead) return;
    const c = this.ctx = new AC();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.18; lim.connect(c.destination);
    this.fx = DDVolume.gain(c, 'fx'); this.fx.connect(lim);
    // les voix ont leur propre chemin : directe (elle faiblit vite) et salle (elle reste), dosées selon la distance (speak)
    this.voice = DDVolume.gain(c, 'fx'); this.voice.connect(lim);
    this.hallway = c.createConvolver(); this.hallway.connect(this.voice);
    { const n = Math.ceil(c.sampleRate * 1.5), b = c.createBuffer(2, n, c.sampleRate), late = Math.ceil(c.sampleRate * 0.018);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0;
        for (let i = late; i < n; i++) { const k = (i - late) / (n - late); lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.38 * k); d[i] = lp * Math.exp(-6.2 * k); } // moquette et rideaux : les aigus s'éteignent d'abord
        for (const [t, a] of [[0.011, 0.5], [0.019, 0.36], [0.029, 0.3], [0.041, 0.2]]) d[Math.floor((t + ch * 0.0023) * c.sampleRate)] += a; } // premiers échos : murs et plafond
      this.hallway.buffer = b; }
    this.side = c.createGain(); this.side.connect(lim); // la musique baisse un peu quand quelqu'un te parle
    this.music = DDVolume.gain(c, 'music'); this.music.connect(this.side);
    this.crowd = c.createGain(); this.crowd.gain.value = 0; this.crowd.connect(this.music);
    // réverbération courte : un bruit qui s'éteint en une seconde
    const n = Math.ceil(c.sampleRate * 1.1), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.45; d[i] = lp * Math.pow(1 - i / n, 3.2); } }
    // la salle (moquette, rideaux) pour les bruits et la musique ; le hall d'entrée (marbre, colonnes) pour les bruits seulement : setLevels dose
    const hall = c.createBuffer(2, Math.floor(c.sampleRate * STONE.len), c.sampleRate); impulse(c.sampleRate, STONE).forEach((d, ch) => hall.copyToChannel(d, ch));
    const send = (bus, b, out, lp = 0) => { const v = c.createConvolver(), g = c.createGain(); v.buffer = b; g.gain.value = 0; let end = bus.connect(v);
      if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; end = end.connect(f); } // ce que la pierre garde des aigus
      end.connect(g).connect(out); return g.gain; };
    this.wet = { fx: send(this.fx, ir, lim), music: send(this.music, ir, this.side), stone: send(this.fx, hall, lim, STONE.lp) };
    this.setLevels(0.01);
    // une seconde de bruit blanc, partagée par tous les effets
    this.white = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const w = this.white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    this.ambience();
    const get = (f) => fetch(f).then((r) => { if (!r.ok) throw new Error(f); return r; });
    Promise.all([get('sons/sons.mp3').then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)), get('sons/reperes.json').then((r) => r.json())])
      .then(([b, q]) => { this.buf = b; this.cues = q; }).catch((e) => console.warn('Sons du casino', e));
    get('sons/salle.mp3').then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => this.room(b)).catch((e) => console.warn('Ambiance du casino', e));
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  // l'étage où l'on est : la grande salle a ses enregistrements et son brouhaha
  floor(level) { this.hall = level === 'hall'; this.stone = 0; this.setLevels(); }
  // l'écho et le brouhaha d'ici (stone : 0 dans la salle, 1 sous le marbre du hall d'entrée) et ce que le joueur a choisi (vie-lieu.js).
  // Seule à toucher à ces gains. Au sous-sol, plafond bas et tapis : deux fois moins d'écho ; du hall, la foule s'entend de loin
  setLevels(t = 0.4) {
    if (!this.wet) return;
    const now = this.ctx.currentTime, k = life('echo'), s = this.stone, set = (p, v) => p.setTargetAtTime(v, now, t);
    set(this.wet.fx, 0.22 * k * (this.hall ? 1 - s : 0.5)); set(this.wet.stone, 0.34 * k * s); set(this.wet.music, 0.3 * k);
    set(this.crowd.gain, this.hall ? life('crowd') * (1 - 0.4 * s) : 0);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0, out = this.fx, attack = 0.002 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * this.k, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.03);
  }

  // bouffée de bruit filtré ; to : la fréquence du filtre glisse jusque-là (un frottement, un souffle)
  noise(dur, { vol = 0.2, at = 0, hp = 2000, type = 'highpass', q = 0.7, to = 0, attack = 0.001, out = this.fx } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hp, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * this.k, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
  }

  // un choc de matière dure : quelques résonances brèves et inharmoniques (jeton, bille, verre)
  clack(base, { vol = 0.1, at = 0, dur = 0.05, out = this.fx } = {}) {
    for (const [r, v] of [[1, 1], [1.52, 0.6], [2.31, 0.35]]) this.tone(base * r, dur / r + 0.01, { vol: vol * v, at, out, attack: 0.0008 });
    this.noise(0.012, { vol: vol * 0.8, at, hp: 3000, out });
  }
  bell(freq, { vol = 0.08, at = 0, dur = 0.7, out = this.fx } = {}) {
    for (const [r, v, d] of [[1, 1, 1], [2.01, 0.45, 0.6], [3.02, 0.2, 0.35], [5.4, 0.08, 0.15]]) this.tone(freq * r, dur * d, { vol: vol * v, at, out });
  }

  // vol : distance (1 = juste devant soi), ou une place dans la salle (x, z) ; game : s'arrête quand on se lève
  play(name, { vol = 1, dur = 0, x = null, z = null, game = false } = {}) {
    if (!this.ready || vol < 0.02) return null; // rien n'est mis en attente tant que le navigateur bloque le son
    if (this.hall && this.cues) {
      const k = this.cues[name] ? name : REC[name];
      if (k === '') return null;
      if (k && this.cues[k]) {
        const t = this.ctx.currentTime; if (t - (this.last[k] ?? -9) < (GAP[k] ?? 0.03)) return null;
        this.last[k] = t;
        const takes = this.cues[k], [at, len] = takes[Math.floor(Math.random() * takes.length)];
        return this.clip(this.buf, at, len, { vol, x, z, game });
      }
    }
    name = SYN[name] || name;
    this.k = vol;
    switch (name) {
      // --- cartes et jetons
      case 'card': this.noise(0.13, { vol: 0.38, hp: 1500, to: 4200, type: 'bandpass', q: 0.8, attack: 0.035 }); this.noise(0.025, { vol: 0.3, at: 0.25, hp: 900, type: 'bandpass' }); this.tone(170, 0.04, { vol: 0.12, at: 0.25 }); break;
      case 'flip': this.noise(0.05, { vol: 0.16, hp: 2600, type: 'bandpass' }); this.noise(0.03, { vol: 0.4, at: 0.09, hp: 1500, type: 'bandpass' }); this.tone(210, 0.035, { vol: 0.08, at: 0.09 }); break;
      case 'shuffle': for (let i = 0; i < 26; i++) this.noise(0.018, { vol: 0.05 + 0.07 * Math.sin(i / 26 * Math.PI), at: i * 0.022, hp: 2200 + i * 40, type: 'bandpass' }); this.noise(0.05, { vol: 0.2, at: 0.66, hp: 900, type: 'bandpass' }); break;
      case 'chip': this.clack(rnd(2500, 2900), { vol: 0.09 }); this.clack(rnd(2900, 3300), { vol: 0.05, at: 0.045 }); break;
      case 'chips': for (let i = 0; i < 7; i++) this.clack(rnd(2300, 3400), { vol: 0.07 - i * 0.004, at: i * 0.05 + rnd(0, 0.018) }); break;
      case 'rake': this.noise(0.4, { vol: 0.12, hp: 1100, type: 'bandpass', attack: 0.12 }); for (let i = 0; i < 4; i++) this.clack(rnd(2200, 2800), { vol: 0.035, at: 0.1 + i * 0.07 }); break;
      // --- machines
      case 'lever': this.tone(95, 0.09, { vol: 0.22, slide: 0.6 }); this.noise(0.03, { vol: 0.2, hp: 1800, type: 'bandpass' }); this.noise(0.4, { vol: 0.07, at: 0.05, hp: 300, to: 1500, type: 'bandpass', attack: 0.15 }); break;
      case 'tick': this.noise(0.012, { vol: 0.055, hp: 2600, type: 'bandpass' }); break;
      case 'stop': this.tone(120, 0.1, { vol: 0.26, slide: 0.55 }); this.noise(0.035, { vol: 0.2, hp: 1100, type: 'bandpass' }); this.clack(1500, { vol: 0.03, at: 0.01 }); break;
      case 'tease': for (let i = 0; i < 12; i++) this.bell(330 * Math.pow(2, i / 12), { vol: 0.045, at: i * 0.11, dur: 0.2 }); this.noise(1.35, { vol: 0.07, hp: 400, to: 3500, type: 'bandpass', attack: 1.1 }); break;
      case 'huff': this.noise(0.5, { vol: 0.1, hp: 1400, to: 500, type: 'bandpass', attack: 0.4 }); this.noise(1.0, { vol: 0.34, at: 0.45, hp: 380, to: 1300, type: 'bandpass', attack: 0.12 }); this.tone(85, 0.8, { type: 'triangle', vol: 0.12, at: 0.45, slide: 0.6 }); break;
      case 'land': this.tone(150, 0.12, { vol: 0.28, slide: 0.5 }); this.noise(0.05, { vol: 0.16, hp: 700, type: 'bandpass' }); this.bell(1175, { vol: 0.05, at: 0.05, dur: 0.4 }); break;
      case 'up': [0, 0.09, 0.18].forEach((t) => { this.tone(320, 0.05, { vol: 0.14, at: t, slide: 0.7 }); this.noise(0.03, { vol: 0.16, at: t, hp: 1800, type: 'bandpass' }); }); [784, 1046, 1318].forEach((f, i) => this.bell(f, { vol: 0.06, at: 0.28 + i * 0.08, dur: 0.5 })); break;
      case 'empty': this.tone(130, 0.08, { vol: 0.12, slide: 0.7 }); break;
      // --- roues
      case 'peg': this.noise(0.018, { vol: 0.2, hp: 1700, type: 'bandpass' }); this.tone(420, 0.03, { vol: 0.09, slide: 0.7 }); break;
      case 'ball': this.clack(rnd(1900, 2500), { vol: 0.07, dur: 0.035 }); break; // la bille saute de case en case
      case 'roll': this.roll(dur || 6); break;
      // --- résultats
      case 'coin': [1568, 2093].forEach((f, i) => this.bell(f, { vol: 0.07, at: i * 0.07, dur: 0.45 })); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.bell(f, { vol: 0.09, at: i * 0.085, dur: 0.6 })); break;
      case 'big': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.bell(f, { vol: 0.09, at: i * 0.09, dur: 0.9 })); this.shower(16, 0.5); break;
      case 'bigwin': [[523, 659], [587, 740], [659, 784], [784, 988], [1046, 1318]].forEach((p, i) => p.forEach((f) => { this.bell(f, { vol: 0.09, at: i * 0.17, dur: i === 4 ? 1.6 : 0.4 }); this.tone(f / 2, i === 4 ? 0.9 : 0.16, { type: 'triangle', vol: 0.05, at: i * 0.17, attack: 0.02 }); })); this.shower(44, 0.8); break;
      case 'lose': this.tone(294, 0.22, { type: 'triangle', vol: 0.08, attack: 0.015 }); this.tone(233, 0.4, { type: 'triangle', vol: 0.08, at: 0.17, attack: 0.015 }); break;
      case 'chime': this.bell(880, { vol: 0.1, dur: 1.1 }); this.bell(1320, { vol: 0.07, at: 0.13, dur: 1.2 }); break;
      case 'deny': [0, 0.11].forEach((t) => this.tone(150, 0.08, { type: 'triangle', vol: 0.16, at: t })); break;
      case 'ui': this.noise(0.012, { vol: 0.1, hp: 2400, type: 'bandpass' }); this.tone(900, 0.025, { vol: 0.045 }); break;
      // --- cabaret : une petite salle qui applaudit
      case 'applause': this.claps(dur || 3.4); break;
      case 'clap': this.claps(1.2); break;
      // --- la salle
      case 'sit': this.noise(0.28, { vol: 0.11, hp: 480, to: 220, type: 'bandpass', attack: 0.06 }); this.tone(92, 0.16, { vol: 0.09, at: 0.12, slide: 0.7 }); break;
      case 'stand': this.noise(0.2, { vol: 0.2, hp: 260, to: 520, type: 'bandpass', attack: 0.08 }); break;
      case 'drink': [0, 0.13, 0.31].forEach((t) => this.clack(rnd(2900, 3700), { vol: 0.055, at: t, dur: 0.16 })); this.noise(0.9, { vol: 0.05, at: 0.5, hp: 900, to: 1900, type: 'bandpass', attack: 0.25 }); break;
      case 'tip': [1318, 1760, 2093].forEach((f, i) => this.bell(f, { vol: 0.06, at: i * 0.06, dur: 0.55 })); for (let i = 0; i < 10; i++) this.noise(0.035, { vol: 0.04 + Math.sin(i / 10 * Math.PI) * 0.05, at: 0.12 + i * 0.075 + rnd(0, 0.025), hp: 1400 + rnd(0, 800), type: 'bandpass', q: 1.2 }); break;
    }
    this.k = 1;
  }

  clip(buffer, at, dur, { vol = 1, x = null, z = null, game = false, out = this.fx, y = 1.5, near = 2.2 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    let p = null;
    s.buffer = buffer; g.gain.value = vol; s.connect(g);
    if (x != null) {
      p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = near; p.rolloffFactor = 1.5; p.maxDistance = FAR;
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
      g.connect(p).connect(out);
    } else g.connect(out);
    const o = { s, g, p, game, done: false, end: null };
    o.stop = (fade = 0.12) => { if (o.done) return; const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + 0.02); };
    s.onended = () => { o.done = true; this.live.delete(o); s.disconnect(); g.disconnect(); p && p.disconnect(); o.end && o.end(); };
    s.start(0, at, dur); this.live.add(o);
    return o;
  }
  // on se lève : les sons du jeu en cours s'arrêtent
  hush() { for (const o of this.live) if (o.game) o.stop(); }

  lower(on) { if (this.ctx) this.side.gain.setTargetAtTime(on ? 0.5 : 1, this.ctx.currentTime, 0.25); }

  // le brouhaha de la salle : deux lectures qui se recouvrent en fondu, sans claquement au raccord
  // une voix dans la salle : { x, y, z, face } = la bouche et vers où elle parle. Tout suit la distance à chaque image (place) :
  // force, aigus mangés par l'air et par le dos tourné, part de la salle, direction (son binaural)
  speak(buffer, at, dur, from, { vol = 1, close = 1.6, carry = 1 } = {}) { // carry : sonorisée, la voix porte plus loin (0,35 = trois fois)
    const c = this.ctx, s = c.createBufferSource(), low = c.createBiquadFilter(), dry = c.createGain(), wet = c.createGain(), p = c.createPanner();
    s.buffer = buffer; low.type = 'lowpass'; low.Q.value = 0.4;
    p.panningModel = 'HRTF'; p.rolloffFactor = 0; // la direction seulement : la force est calculée ici
    s.connect(low); low.connect(dry).connect(p).connect(this.voice); low.connect(wet).connect(this.hallway);
    const o = { s, done: false, end: null };
    o.place = (m, first) => {
      const l = this.ear || { x: m.x, z: m.z }, dx = l.x - m.x, dz = l.z - m.z, r = Math.hypot(dx, dz) || 0.01, d = r * carry, t = c.currentTime, set = (q, v) => (first ? q.setValueAtTime(v, t) : q.setTargetAtTime(v, t, 0.07));
      const front = carry < 1 ? 1 : 0.5 + 0.5 * (dx * Math.sin(m.face) + dz * Math.cos(m.face)) / r; // 1 : face à nous, 0 : de dos
      const far = Math.max(0, 1 - Math.max(0, d - 9) / 5), side = 0.55 + 0.45 * front;
      set(dry.gain, vol * Math.min(1.1, Math.pow(close / Math.max(d, 0.8), 1.25)) * side * far);
      set(wet.gain, vol * 0.2 * Math.min(1, 0.35 + d / 6) * Math.min(1, Math.pow(6 / Math.max(d, 1), 0.6)) * far);
      set(low.frequency, Math.max(1100, 12000 * Math.exp(-Math.max(0, d - 1.5) / 5.5) * (0.4 + 0.6 * front)));
      if (p.positionX) { set(p.positionX, m.x); set(p.positionY, m.y); set(p.positionZ, m.z); } else p.setPosition(m.x, m.y, m.z);
    };
    o.place(from, true);
    o.stop = (fade = 0.12) => { if (o.done) return; const t = c.currentTime; for (const g of [dry.gain, wet.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 4); } o.place = () => {}; s.stop(t + fade + 0.02); };
    s.onended = () => { o.done = true; this.live.delete(o); for (const n of [s, low, dry, wet, p]) n.disconnect(); o.end && o.end(); };
    s.start(0, at, dur); this.live.add(o);
    return o;
  }
  room(b) {
    const c = this.ctx; if (!c) return;
    const fade = Math.min(2.5, b.duration - TURN);
    const turn = (t0) => {
      if (!this.ctx) return;
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g).connect(this.crowd);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.24, t0 + fade); g.gain.setValueAtTime(0.24, t0 + TURN); g.gain.linearRampToValueAtTime(0.0001, t0 + TURN + fade);
      s.start(t0); s.stop(t0 + TURN + fade);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      // l'horloge audio s'arrête avec le contexte : on regarde l'heure plutôt que de compter sur un seul délai
      const next = () => { if (!this.ctx) return; const left = t0 + TURN - c.currentTime; if (left < 1.5) turn(Math.max(c.currentTime, t0 + TURN)); else this.amb = setTimeout(next, Math.min(5000, (left - 1) * 1000)); };
      this.amb = setTimeout(next, 5000);
    };
    turn(c.currentTime + 0.05);
  }

  // pluie de pièces dans le bac
  shower(n, at) { for (let i = 0; i < n; i++) this.clack(rnd(2600, 4400), { vol: 0.035, at: at + i * 0.055 + rnd(0, 0.03), dur: 0.12 }); }

  // applaudissements enregistrés, de plus en plus loin si vol baisse
  claps(dur) {
    if (!this.clapBuf) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, v = 0.7 * this.k;
    s.buffer = this.clapBuf; g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.12); g.gain.setValueAtTime(v, t + dur * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(g).connect(this.fx); s.start(t); s.stop(t + dur);
  }

  // un pas : jamais deux fois le même enregistrement, une hauteur et une force qui varient, un pied puis l'autre
  footstep(ground, run) {
    const c = this.ctx, [name, cut, vol] = STEPS[ground] || STEPS.tapis, set = this.steps && this.steps[name];
    if (!c || !set || !set.length || !life('steps')) return;
    let i = Math.floor(Math.random() * set.length); if (i === this.lastStep) i = (i + 1) % set.length; this.lastStep = i;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    this.foot = -(this.foot || 1); s.buffer = set[i]; s.playbackRate.value = rnd(0.8, 0.94); f.type = 'lowpass'; f.frequency.value = cut * rnd(0.85, 1.15); f.Q.value = 0.4;
    g.gain.value = vol * rnd(0.75, 1.1) * (run ? 1.35 : 1) * life('steps'); p.pan.value = this.foot * 0.09;
    s.connect(f).connect(g).connect(p).connect(this.fx); s.start();
  }

  // ---------- la radio : elle sort des haut-parleurs de la salle, on l'entend venir du plus proche. speakers : [x, z] de chacun
  radioIn(el) {
    const c = this.ctx; if (!c || c.state !== 'running') return false;
    if (!this.rad) {
      const src = c.createMediaElementSource(el), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), out = c.createGain();
      hp.type = 'highpass'; hp.frequency.value = 75; lp.type = 'lowpass'; lp.frequency.value = 11000; out.gain.value = 0;
      src.connect(hp).connect(lp).connect(out);
      this.rad = { out, sp: this.speakers.map(([x, z]) => { const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = 0; out.connect(g).connect(p).connect(this.music); return { x, z, g, p }; }) };
    }
    return true;
  }
  // volume de la radio (0 : éteinte) ; la musique de fond s'efface devant elle, et revient quand elle s'arrête
  radio(vol, on = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.rad) this.rad.out.gain.setTargetAtTime(0.62 * vol * vol, t, 0.12);
    this.radOn = on; this.duck.gain.setTargetAtTime(on ? 0 : 1, t, on ? 0.35 : 1.2);
  }
  // l'oreille du joueur : la part de chaque haut-parleur selon la distance, à gauche ou à droite selon où l'on regarde
  listen(x, z, yaw) {
    this.ear = { x, z };
    if (!this.ready) return;
    const l = this.ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) { l.positionX.value = x; l.positionY.value = 1.6; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; }
    else { l.setPosition(x, 1.6, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
    if (!this.rad) return;
    const t = this.ctx.currentTime, w = this.rad.sp.map((s) => 1 / (1 + ((s.x - x) ** 2 + (s.z - z) ** 2) / 30)), sum = Math.hypot(...w), near = Math.max(...w);
    this.rad.sp.forEach((s, i) => {
      const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 1, side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d;
      s.g.gain.setTargetAtTime(w[i] / sum * (0.6 + 0.4 * near), t, 0.08); s.p.pan.setTargetAtTime(side * 0.7 * Math.min(1, d / 3), t, 0.08);
    });
  }

  // le temps de la musique, pour que les danseuses soient ensemble avec elle (null : pas de musique)
  beat() { const c = this.ctx; return !this.radOn && this.t0 != null && c && c.state === 'running' ? (c.currentTime - this.t0) / BEAT : null; }

  // la bille qui roule sur le bord en bois : un grondement qui tourne, de plus en plus lent
  roll(dur) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.white; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(1500, t); f.frequency.linearRampToValueAtTime(620, t + dur);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1 * this.k, t + 0.15); g.gain.setValueAtTime(0.1 * this.k, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    l.frequency.setValueAtTime(3.2, t); l.frequency.linearRampToValueAtTime(0.9, t + dur); lg.gain.value = 0.035 * this.k;
    l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(this.fx); s.start(t); l.start(t); s.stop(t + dur); l.stop(t + dur);
  }

  // où l'on est dans la salle : de 0 (loin) à 1 (tout près) du bar et des machines
  place(bar, slots, stage = 0, stone = 0) {
    this.pos = { bar, slots, stage }; this.stone = stone;
    if (!this.ctx) return;
    this.setLevels();
    // une vraie musique de fond : douce et feutrée au loin, pleine près du bar et surtout devant la scène
    const t = this.ctx.currentTime, near = Math.max(bar * 0.6, stage);
    this.band.gain.setTargetAtTime(0.11 + 0.42 * near * near, t, 0.7); this.far.frequency.setTargetAtTime(1400 * Math.pow(10, near), t, 0.7);
  }

  ambience() {
    const c = this.ctx; this.band = c.createGain(); this.band.gain.value = 0.11; this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 1400; this.far.Q.value = 0.3;
    this.duck = c.createGain(); this.far.connect(this.band).connect(this.duck).connect(this.music);
    const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then((b) => c.decodeAudioData(b));
    this.steps = {};
    for (const n of new Set(Object.values(STEPS).map((s) => s[0]))) { this.steps[n] = []; for (let i = 1; i <= 5; i++) get(`../royale/sounds/${n}-${i}.mp3`).then((b) => this.steps[n].push(b)).catch((e) => console.warn('pas', e)); }
    get(CLAPS).then((b) => { this.clapBuf = b; }).catch((e) => console.warn('applaudissements', e));
    get(MUSIC).then((b) => {
      if (!this.ctx) return;
      const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = Math.min(LOOP, b.duration); s.connect(this.far); this.t0 = c.currentTime + 0.05; s.start(this.t0);
    }).catch((e) => console.warn('musique', e)); // sans elle, la salle est seulement plus calme
  }

  dispose() { this.dead = true; clearTimeout(this.amb); for (const t of this.timers) clearTimeout(t); if (this.ctx) this.ctx.close(); this.ctx = null; }
}
