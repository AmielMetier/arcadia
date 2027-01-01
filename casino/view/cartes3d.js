// Cartes, jetons et tapis imprimés des tables de cartes (planche des cartes : tools/casino-cartes.mjs).
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { RANKS, SUITS } from '../engine/cards.js';

export const CARD_W = 0.2, CARD_H = 0.3, CHIP_R = 0.032, CHIP_H = 0.0085;
export const CHIP_COLOR = { 10: '#8c8579', 50: '#a81c2d', 100: '#22509c', 200: '#1b7145', 500: '#1a181d' };
const VALUES = [500, 200, 100, 50, 10];
const UI = 'Jost, sans-serif', SERIF = '"Bodoni Moda", Georgia, serif', INK = '#e9d6a4';

// un montant en jetons, du plus gros au plus petit (16 au plus)
export function toChips(amount) {
  const out = [];
  for (const v of VALUES) while (amount >= v && out.length < 16) { out.push(v); amount -= v; }
  return out.length ? out : [10];
}

export function createCards({ std, screenMat, canvasTex, aniso }) {
  const map = new THREE.TextureLoader().load('img/cartes.webp');
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = aniso;
  const face = screenMat(map, 0.84); face.alphaTest = 0.5;
  const shade = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false });
  const geos = new Map();
  function geo(code) {
    if (!geos.has(code)) {
      const g = new THREE.PlaneGeometry(CARD_W, CARD_H), uv = g.attributes.uv;
      const i = code === 'XX' ? 0 : RANKS.indexOf(code[0]), j = code === 'XX' ? 4 : SUITS.indexOf(code[1]);
      for (let k = 0; k < 4; k++) uv.setXY(k, (i + uv.getX(k)) / 13, (4 - j + uv.getY(k)) / 5);
      geos.set(code, g);
    }
    return geos.get(code);
  }
  const shadeGeo = new THREE.PlaneGeometry(CARD_W + 0.008, CARD_H + 0.008);
  function card(code) {
    const grp = new THREE.Group(), m = new THREE.Mesh(geo(code), face), s = new THREE.Mesh(shadeGeo, shade);
    m.rotation.x = s.rotation.x = -Math.PI / 2; s.position.set(0.004, -0.0007, 0.005); grp.add(m, s);
    return grp;
  }
  // jeton : tranche rayée, valeur frappée sur le dessus
  const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 28), mats = {};
  for (const v of VALUES) {
    const c = CHIP_COLOR[v];
    const side = canvasTex(256, 16, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#efe6d2'; for (let k = 0; k < 8; k++) g.fillRect(k * w / 8, 0, w / 22, h); });
    const top = canvasTex(128, 128, (g, w) => {
      const r = w / 2; g.clearRect(0, 0, w, w); g.fillStyle = c; g.fillRect(0, 0, w, w); g.save(); g.translate(r, r);
      g.fillStyle = '#efe6d2'; for (let k = 0; k < 8; k++) { g.save(); g.rotate(k * Math.PI / 4); g.fillRect(-r * 0.13, -r, r * 0.26, r * 0.24); g.restore(); }
      g.strokeStyle = '#efe6d2'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.68, 0, 7); g.stroke();
      g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(0, 0, r * 0.56, 0, 7); g.fill(); g.fillStyle = c; g.font = `700 ${r * 0.62}px ${UI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v < 100 ? v : v / 100, 0, 3); g.restore();
    });
    const t = std({ map: top, roughness: 0.45 });
    mats[v] = [std({ map: side, roughness: 0.45 }), t, t];
  }
  const chip = (v) => new THREE.Mesh(chipGeo, mats[v] || mats[50]);

  // tapis imprimé, posé sur le feutre : draw(g, X, Y, k) dessine avec v vers la droite et u vers la banque, en mètres
  function print(T, y, [u0, u1, v0, v1], draw) {
    const k = 720, w = Math.round((v1 - v0) * k), h = Math.round((u1 - u0) * k);
    const tex = canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); g.strokeStyle = g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, (v) => (v - v0) * k, (u) => (u1 - u) * k, k); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(v1 - v0, u1 - u0), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.85, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    const grp = new THREE.Group(), [x, z] = T.at((u0 + u1) / 2, (v0 + v1) / 2);
    m.rotation.x = -Math.PI / 2; m.userData.noCast = true; grp.add(m); grp.position.set(x, y, z); grp.rotation.y = T.ry - Math.PI / 2;
    return grp;
  }
  // texte sur un arc centré sur la banque, lisible depuis les chaises
  function arc(g, X, Y, k, text, r, size, font, gap = 1.12) {
    g.font = `600 ${size * k}px ${font}`;
    const w = [...text].map((c) => g.measureText(c).width * gap), sum = w.reduce((a, b) => a + b, 0);
    let a = -sum / 2 / (r * k);
    [...text].forEach((c, i) => { const da = w[i] / (r * k); a += da / 2; g.save(); g.translate(X(Math.sin(a) * r), Y(-Math.cos(a) * r)); g.rotate(-a); g.fillText(c, 0, 0); g.restore(); a += da / 2; });
  }
  const ring = (g, X, Y, k, u, v, r) => { g.lineWidth = 0.004 * k; g.beginPath(); g.arc(X(v), Y(u), r * k, 0, 7); g.stroke(); g.lineWidth = 0.0015 * k; g.beginPath(); g.arc(X(v), Y(u), (r - 0.01) * k, 0, 7); g.stroke(); };
  function printBlackjack(T, y, spots) {
    return print(T, y, [-1.24, -0.02, -1.24, 1.24], (g, X, Y, k) => {
      arc(g, X, Y, k, 'BLACKJACK PAIE 3 POUR 2', 0.555, 0.062, SERIF);
      arc(g, X, Y, k, 'LA BANQUE TIRE À 16 ET RESTE À 17', 0.64, 0.03, UI, 1.25);
      g.lineWidth = 0.002 * k; for (const r of [0.5, 0.67]) { g.beginPath(); g.arc(X(0), Y(0), r * k, 0.35, Math.PI - 0.35); g.stroke(); }
      for (const [u, v] of spots) ring(g, X, Y, k, u, v, 0.065);
    });
  }
  function printHoldem(T, y, bet, slots) {
    return print(T, y, [-0.86, 0.72, -1.1, 1.1], (g, X, Y, k) => {
      const frame = (u, v) => { g.lineWidth = 0.0025 * k; g.beginPath(); g.roundRect(X(v) - (CARD_W / 2 + 0.006) * k, Y(u) - (CARD_H / 2 + 0.006) * k, (CARD_W + 0.012) * k, (CARD_H + 0.012) * k, 0.018 * k); g.stroke(); };
      for (const [u, v] of slots) frame(u, v);
      ring(g, X, Y, k, bet[0], bet[1], 0.07);
      g.font = `600 ${0.026 * k}px ${UI}`; g.fillText('A N T E', X(bet[1]), Y(bet[0] - 0.095));
      g.font = `600 ${0.05 * k}px ${SERIF}`; g.fillText("Casino Hold'em", X(0), Y(-0.245));
      g.font = `500 ${0.024 * k}px ${UI}`; g.fillText('LA BANQUE SE QUALIFIE AVEC UNE PAIRE DE 4', X(0), Y(-0.3));
    });
  }
  function printBaccara(T, y, zones, slots) {
    return print(T, y, [-1.24, -0.02, -1.24, 1.24], (g, X, Y, k) => {
      const frame = (u, v) => { g.lineWidth = 0.0025 * k; g.beginPath(); g.roundRect(X(v) - (CARD_W / 2 + 0.006) * k, Y(u) - (CARD_H / 2 + 0.006) * k, (CARD_W + 0.012) * k, (CARD_H + 0.012) * k, 0.018 * k); g.stroke(); };
      for (const [u, v] of slots) frame(u, v);
      for (const [key, name] of [['j', 'JOUEUR'], ['e', 'ÉGALITÉ 8 : 1'], ['b', 'BANQUE']]) {
        const [u, v] = zones[key], w = key === 'e' ? 0.3 : 0.42; g.lineWidth = 0.004 * k; g.beginPath(); g.roundRect(X(v) - w / 2 * k, Y(u) - 0.1 * k, w * k, 0.2 * k, 0.03 * k); g.stroke();
        g.font = `600 ${(key === 'e' ? 0.034 : 0.05) * k}px ${SERIF}`; g.fillText(name, X(v), Y(u + 0.058));
      }
      g.font = `600 ${0.05 * k}px ${SERIF}`; g.fillText('Baccara', X(0), Y(-0.25));
    });
  }
  // rampe à jetons devant le croupier
  function tray(T, y, u) {
    const grp = new THREE.Group(), [x, z] = T.at(u, 0); grp.position.set(x, y, z); grp.rotation.y = T.ry - Math.PI / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.12), std({ color: '#15100e', roughness: 0.35, metalness: 0.4 })); base.position.y = 0.012; grp.add(base);
    VALUES.forEach((v, i) => {
      const n = 12, im = new THREE.InstancedMesh(chipGeo, mats[v], n), o = new THREE.Object3D(); o.rotation.z = Math.PI / 2;
      for (let k = 0; k < n; k++) { o.position.set(-0.29 + i * 0.145 + (k - n / 2) * CHIP_H * 1.02, 0.034, 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }
      im.userData.noCast = true; grp.add(im);
    });
    return grp;
  }
  return { card, show: (mesh, code) => { mesh.geometry = geo(code); }, geo, chip, printBlackjack, printHoldem, printBaccara, tray, mats };
}

// les cartes du sous-sol VIP, dessinées à la main
export function plainCards(std) {
  const cardGeo = new THREE.PlaneGeometry(0.15, 0.21);
  const cardMats = new Map();
  function cardMat(code) {
    if (cardMats.has(code)) return cardMats.get(code);
    const c = document.createElement('canvas'); c.width = 320; c.height = 448;
    const g = c.getContext('2d'); g.scale(2, 2);
    g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(2, 2, 156, 220, 14); g.fill();
    if (code === 'XX') {
      g.fillStyle = '#9b1023'; g.beginPath(); g.roundRect(12, 12, 136, 200, 10); g.fill();
      g.strokeStyle = '#e8c86a'; g.lineWidth = 3;
      for (let k = -200; k < 200; k += 18) { g.beginPath(); g.moveTo(12 + k, 12); g.lineTo(212 + k, 212); g.moveTo(148 - k, 12); g.lineTo(-52 - k, 212); g.stroke(); }
      g.strokeRect(12, 12, 136, 200);
    } else {
      const red = code[1] === 'H' || code[1] === 'D', suit = { S: '♠', H: '♥', D: '♦', C: '♣' }[code[1]];
      const rank = code[0] === 'T' ? '10' : code[0];
      g.fillStyle = red ? '#c8102e' : '#141414';
      // grand index dans les deux coins : on lit sa main sans se pencher
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      for (const flip of [0, 1]) {
        g.save(); if (flip) { g.translate(160, 224); g.rotate(Math.PI); }
        g.font = `900 ${rank === '10' ? 46 : 56}px Nunito, sans-serif`; g.fillText(rank, 34, 52); g.font = '40px serif'; g.fillText(suit, 34, 88);
        g.restore();
      }
      g.font = '92px serif'; g.textBaseline = 'middle'; g.fillText(suit, 88, 116);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = std({ map: t, roughness: 0.55, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.22 }); // un peu plus claires que la salle : elles ressortent sur le feutre
    cardMats.set(code, m);
    return m;
  }
  return {
    card(code) { const grp = new THREE.Group(), m = new THREE.Mesh(cardGeo, cardMat(code)); m.rotation.x = -Math.PI / 2; grp.add(m); return grp; },
    show(mesh, code) { mesh.material = cardMat(code); },
  };
}
