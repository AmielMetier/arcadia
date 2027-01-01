// Habillage des circuits : décors modelés dans Blender (tools/jeux3d/kart_decors.py) posés au bord de la piste,
// vibreurs colorés, chevrons des virages et arches gonflables. Une règle par décor dans CIRCUITS ; rien n'a de collision :
// tout est posé derrière le mur. Le hasard est à part (graine fixe), pareil chez tous les joueurs.
// Règle : n (modèle), tous (mètres entre deux), d ([min, max] derrière le mur), sec (noms de sections), r (place prise), dh (écart de hauteur permis avec la route),
//   c (couleurs), s ([min, max] taille), cote (1 droite, -1 gauche), virage (seulement à l'extérieur des virages), vole ([min, max] hauteur au-dessus de la route), lampe (couleur), eau (posé sur l'eau, à cette hauteur)
const VIF = ['#ff3b4e', '#2f7bff', '#ffc928', '#24c46b', '#ff7a1a', '#b04dff'], BONBON = ['#ff5fa8', '#5fd0ff', '#ffe14a', '#8dff7a', '#c48bff', '#ff9a4a'];
const NEON = ['#2ef2ff', '#ff3fd0', '#a06bff', '#7dff5a', '#ffd23a'];
export const CIRCUITS = {
  gc: {
    sol: ['#f4ffd0', '#a9d98a'],
    regles: [
      { n: 'tente', tous: 95, d: [7, 12], r: 7, sec: ['country'], c: VIF, s: [1.1, 1.4] }, { n: 'pneus', tous: 11, d: [1.2, 1.6], r: 2.6, sec: ['country', 'dirt'], virage: 0.011, c: ['#e5352f', '#2f6bff'] },
      { n: 'fanion', tous: 34, d: [2.2, 3], r: 1.2, sec: ['country'], c: VIF, s: [1.2, 1.5] }, { n: 'fleurs', tous: 15, d: [2.5, 6], r: 2.4, sec: ['country', 'cliff'], c: ['#ff5f8f', '#ffd23a', '#b56bff', '#ff6a3a'], s: [1.1, 1.7] },
      { n: 'paille', tous: 22, d: [2, 4], r: 2.2, sec: ['dirt'], c: VIF }, { n: 'ballon', tous: 210, d: [45, 190], r: 0, c: VIF, s: [1.3, 2.4], vole: [22, 75], flotte: 1 },
    ], arches: [[0.3, ['#ff3b4e', '#ffffff']], [0.86, ['#ffc928', '#2f6bff']]],
  },
  whisky: {
    sol: ['#ffffff', '#e6e4ff'], bord: ['#ff3b4e', '#ffffff'],
    regles: [
      { n: 'chalet', tous: 62, d: [15, 34], r: 9, sec: ['ice', 'curve', 'climb', 'winding', 'descent'], c: ['#d8423a', '#2f6bff', '#2f9a5a', '#e0912a'], s: [1.3, 1.8], dh: 14, lampe: 0xffb060 }, { n: 'lanterne', tous: 30, d: [2.5, 3.4], r: 1, sec: ['ice', 'climb', 'winding', 'descent', 'curve'], c: ['#ff3b4e'], s: [1.1, 1.2], lampe: 0xffb060, dh: 5 },
      { n: 'bonhomme', tous: 54, d: [5, 11], r: 2, sec: ['ice', 'curve', 'climb', 'winding'], c: VIF, s: [1, 1.7] }, { n: 'tonneaux', tous: 75, d: [5, 9], r: 2.6, sec: ['ice', 'curve', 'descent'], c: ['#ffcf6a', '#ff8a4a'] },
      { n: 'cristal', tous: 26, d: [7, 18], r: 3, sec: ['ice', 'winding'], c: ['#7fd8ff', '#b0a8ff', '#ffb0e8'], s: [0.9, 1.9] }, { n: 'ballon', tous: 420, d: [70, 220], r: 0, c: VIF, s: [1.4, 2.2], vole: [30, 70], flotte: 1 },
    ], arches: [[0.36, ['#2f7bff', '#ffffff']], [0.8, ['#ff3b4e', '#ffe14a']]],
  },
  rainbow: {
    regles: [
      { n: 'etoile3d', tous: 62, d: [6, 26], r: 0, c: ['#ffe14a', '#ffb0e0', '#9fe8ff'], s: [1.1, 2.4], vole: [2, 14], flotte: 1 }, { n: 'planete', tous: 120, d: [26, 80], r: 0, c: BONBON, s: [3, 8], vole: [-18, 34], flotte: 1 },
      { n: 'sucette', tous: 88, d: [5, 14], r: 0, c: BONBON, s: [1.6, 3.2], vole: [2, 9], flotte: 1 }, { n: 'cristal', tous: 74, d: [12, 50], r: 0, c: NEON, s: [1.4, 4], vole: [-16, 4], flotte: 1 },
    ],
  },
  jungle: {
    sol: ['#f6ffb0', '#8fd47a'], bord: ['#ff8a2a', '#fff3d0'],
    regles: [
      { n: 'totem', tous: 70, d: [3, 6], r: 2.2, sec: ['forest', 'climb'], c: VIF, s: [1, 1.3] }, { n: 'champignon', tous: 24, d: [4, 14], r: 3, sec: ['forest', 'climb'], c: ['#ff4b5f', '#b04dff', '#ff8a2a', '#2fb8ff'], s: [0.8, 1.9] },
      { n: 'colonne', tous: 52, d: [4, 10], r: 2.4, sec: ['climb', 'cliff', 'forest'], s: [1, 1.5], dh: 9 }, { n: 'fleur_geante', tous: 19, d: [3, 9], r: 2.4, sec: ['forest', 'climb', 'cliff'], c: ['#ff5fa8', '#ffb52e', '#ff5a3a', '#c86bff'], s: [0.9, 1.7], dh: 9 },
    ], arches: [[0.2, ['#24c46b', '#ffe14a']]],
  },
  castle: {
    sol: ['#e8d8ff', '#a890d8'], bord: ['#ff7a1a', '#3a1d5c'],
    regles: [
      { n: 'citrouille', tous: 14, d: [1.5, 5], r: 1.6, sec: ['garden'], s: [0.8, 1.9], lampe: 0xff8a2a }, { n: 'lampadaire', tous: 30, d: [1.4, 1.8], r: 0.8, sec: ['garden'], s: [1.05, 1.1], lampe: 0xa070ff },
      { n: 'tombe', tous: 20, d: [3, 12], r: 1.8, sec: ['garden'], s: [1, 1.5] }, { n: 'arbre_mort', tous: 32, d: [5, 16], r: 2.6, sec: ['garden', 'lava'], s: [1.1, 2] }, { n: 'manoir', tous: 130, d: [20, 40], r: 9, sec: ['garden'], s: [1.3, 1.9], lampe: 0xffa040, dh: 12 },
      { n: 'cristal', tous: 24, d: [9, 30], r: 0, sec: ['lava'], c: ['#ff5a2a', '#b04dff', '#ff3f8a'], s: [1.2, 3], dh: 12 },
    ], arches: [[0.62, ['#ff7a1a', '#3a1d5c']]],
  },
  beach: {
    sol: ['#f4ffc0', '#b4e07a'], bord: ['#16c8e0', '#ffffff'],
    regles: [
      { n: 'cabane', tous: 13, d: [5, 7], r: 3.2, cote: -1, sec: ['prom'], c: BONBON, s: [1.1, 1.3] }, { n: 'glacier', tous: 150, d: [8, 12], r: 5, sec: ['sand', 'top'], c: ['#5fd0ff', '#ff8fc0'], s: [1.2, 1.3], tour: Math.PI / 2 },
      { n: 'parasol', tous: 13, d: [3, 15], r: 3, sec: ['sand', 'prom'], c: VIF, s: [1, 1.25] }, { n: 'voilier', tous: 95, d: [30, 130], r: 0, cote: 1, sec: ['sand', 'prom', 'board'], c: BONBON, s: [1.5, 2.6], eau: -1.2, flotte: 0.25 },
      { n: 'fanion', tous: 36, d: [2.2, 3], r: 1.2, sec: ['top', 'prom'], c: BONBON, s: [1.1, 1.4] }, { n: 'fleurs', tous: 17, d: [2.5, 7], r: 2.4, sec: ['top'], c: ['#ff5fa8', '#ffd23a', '#ffffff'], s: [1.1, 1.8] }, { n: 'pneus', tous: 11, d: [1.1, 1.5], r: 2.4, sec: ['top'], virage: 0.011, c: ['#16c8e0', '#ff5fa8'] },
      { n: 'ballon', tous: 400, d: [60, 200], r: 0, c: BONBON, s: [1.4, 2.2], vole: [35, 75], flotte: 1 },
    ], arches: [[0.14, ['#ffe14a', '#ffffff']], [0.72, ['#ff5fa8', '#ffffff']]],
  },
  abyss: {
    bord: ['#ff4fd8', '#ffffff'], bordSec: ['surf', 'lagoon'],
    regles: [
      { n: 'corail', tous: 9, d: [2, 16], r: 1.6, sec: ['seabed'], c: ['#ff6a5a', '#ffa73d', '#e04fb0', '#9a6bff', '#ffe14a'], s: [0.8, 2], dh: 9 }, { n: 'eponge', tous: 15, d: [2, 12], r: 1.6, sec: ['seabed'], c: ['#ff5fc0', '#ffb03d', '#7a6bff', '#3fd8a0'], s: [0.8, 1.7], dh: 9 },
      { n: 'coquillage', tous: 48, d: [4, 10], r: 2.8, sec: ['seabed', 'lagoon'], c: ['#ff9ac8', '#c8a0ff', '#ffc890'], s: [1, 1.7], dh: 9 }, { n: 'coffre', tous: 92, d: [3, 6], r: 2, sec: ['seabed'], s: [1.2, 1.7], dh: 9 },
      { n: 'meduse', tous: 34, d: [2, 22], r: 0, sec: ['seabed', 'tube', 'vortex'], c: NEON, s: [0.9, 2.4], vole: [3.5, 13], flotte: 1 }, { n: 'voilier', tous: 80, d: [14, 80], r: 0, sec: ['surf', 'lagoon'], c: BONBON, s: [1.5, 2.6], eau: -3.9, flotte: 0.25 },
      { n: 'cristal', tous: 26, d: [3, 14], r: 1.6, sec: ['seabed'], c: NEON, s: [0.6, 1.4], dh: 9 },
    ], arches: [[0.1, ['#2ef2ff', '#ff3fd0']]],
  },
};

const FAMILLE = { sombre: [0.72, 0, 0, 0], satin: [0.45, 0, 0, 0], lisse: [0.16, 0, 0, 0], chrome: [0.2, 1, 0, 0], lueur: [0.5, 0, 2.2, 0], teinte: [0.6, 0, 0, 1], lumi: [0.25, 0, 0.75, 1], chromet: [0.2, 1, 0, 1] };
export function outils({ THREE, mergeGeometries, mulberry32 }) {
  const V3 = THREE.Vector3;
  // Une seule matière pour tout : rugosité, métal, lumière et part teinte sont dans les sommets (un modèle = un dessin)
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.userData.keep = true;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aHab; varying vec4 vHab;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vHab = aHab;\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, aHab.w);\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vHab;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vHab.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vHab.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vHab.z;');
  };
  mat.customProgramCacheKey = () => 'habillage';
  const faits = new Map();
  const unMorceau = (d) => {
    const g = new THREE.BufferGeometry(), c = d.geo.attributes, k = c.position.count, h = new Float32Array(k * 4), f = FAMILLE[d.m] || FAMILLE.sombre;
    for (let i = 0; i < k; i++) h.set(f, i * 4);
    g.setAttribute('position', c.position); g.setAttribute('normal', c.normal); g.setAttribute('color', c.color); g.setAttribute('aHab', new THREE.BufferAttribute(h, 4));
    const I = d.geo.index.array; g.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1)); return g;
  };
  /** modèle articulé : une géométrie par membre, avec son pivot : [{ p, at, geo }] */
  function membres(PIECES, n) {
    const cle = n + ' membres'; if (faits.has(cle)) return faits.get(cle); if (!PIECES || !PIECES[n]) return null;
    const P = new Map(); for (const d of PIECES[n]) { if (!P.has(d.p)) P.set(d.p, { p: d.p, at: d.at, L: [] }); P.get(d.p).L.push(unMorceau(d)); }
    const r = [...P.values()].map(({ p, at, L }) => { const geo = L.length > 1 ? mergeGeometries(L) : L[0]; geo.userData.garde = true; return { p, at, geo }; }); faits.set(cle, r); return r;
  }
  /** modèle en une seule géométrie */
  function geoDe(PIECES, n) {
    if (faits.has(n)) return faits.get(n); if (!PIECES || !PIECES[n]) return null;
    const L = PIECES[n].map(unMorceau);
    const g = L.length > 1 ? mergeGeometries(L) : L[0]; g.userData.garde = true; faits.set(n, g); return g;
  }
  const texte = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const rayures = (c) => texte(8, 64, (g) => { g.fillStyle = c[0]; g.fillRect(0, 0, 8, 32); g.fillStyle = c[1]; g.fillRect(0, 32, 8, 32); });

  /** arche gonflable rayée au-dessus de la piste ; rend le groupe (repère : x = travers, z = avant) */
  function arche(track, root, i, couleurs, { marge = 1.6, tube = 1.25 } = {}) {
    const g = new THREE.Group(), R = track.ww[i] + marge + tube, N = 22, a = [], b = [];
    for (let k = 0; k < N; k++) { const s = new THREE.TorusGeometry(R, tube, 14, 4, Math.PI / N); s.rotateZ((k / N) * Math.PI); (k % 2 ? b : a).push(s); }
    track.pointAt(i, 0, -0.6, g.position); g.rotation.y = Math.atan2(track.tx[i], track.tz[i]);
    [a, b].forEach((L, k) => { const m = new THREE.Mesh(mergeGeometries(L), new THREE.MeshPhysicalMaterial({ color: couleurs[k], roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: couleurs[k], emissiveIntensity: 0.12 })); m.castShadow = m.receiveShadow = true; g.add(m); });
    g.scale.y = Math.min(1, 15 / R); root.add(g); return g;
  }

  /** pose tout l'habillage d'une carte. ctx : { PIECES, track, root, sol(x, z), nearest, libre, interdit, anims, lampes } ; sol absent : circuit suspendu */
  function habiller(id, ctx) {
    const C = CIRCUITS[id]; if (!C) return;
    const { PIECES, track, root, sol, nearest, libre, interdit, anims, lampes } = ctx, N = track.N, rng = mulberry32(90210), rnd = (a, b) => a + rng() * (b - a), P = new V3(), nom = (i) => track.secs[track.sec[i]].id;
    const ferme = (i) => { const S = track.secs[track.sec[i]]; return S.tunnel || S.cannon; };
    for (const R of C.regles) {
      const geo = geoDe(PIECES, R.n); if (!geo) continue;
      const poses = [], pas = Math.max(1, Math.round(R.tous / track.step)), dh = R.dh ?? 4;
      for (let i0 = 0; i0 < N; i0 += pas) for (const s of R.cote ? [R.cote] : R.virage ? [1, -1] : rng() < 0.5 ? [1] : [-1]) {
        for (let essai = 0; essai < 4; essai++) {
          const i = (i0 + Math.floor(R.virage ? 0 : rnd(0, pas * 0.8))) % N; if (R.sec ? !R.sec.includes(nom(i)) : ferme(i)) continue; if (ferme(i) && !R.vole) continue;
          if (R.virage && Math.sign(track.curv[i]) * (Math.abs(track.curv[i]) > R.virage ? 1 : 0) !== s) break;
          const e = rnd(...(R.s || [1, 1])), l = s * (track.ww[i] + rnd(...R.d) + (R.r > 2 ? (e - 1) * R.r : 0)); track.pointAt(i, l, 0, P);
          const pr = nearest(P.x, P.z), y0 = track.py[i]; let y;
          if (pr.i >= 0 && pr.d < track.ww[pr.i] + Math.max(0.8, Math.min(R.d[0], R.r || R.d[0])) * 0.9 && !(R.vole && Math.abs(track.py[pr.i] - y0) > 30)) continue;
          if (R.vole) y = (sol && R.vole[0] > 14 ? Math.max(y0, sol(P.x, P.z)) : y0) + rnd(...R.vole);
          else if (R.eau !== undefined) { if (sol(P.x, P.z) > R.eau - 1.2) continue; y = R.eau; }
          else { if (!sol) continue; y = sol(P.x, P.z); if (Math.abs(y - y0) > dh || (R.r && !libre(P.x, P.z))) continue; const q = Math.min(R.r || 1, 4); y = Math.min(y, sol(P.x + q, P.z), sol(P.x - q, P.z), sol(P.x, P.z + q), sol(P.x, P.z - q)) * 0.5 + y * 0.5; }
          const t = track.pointAt(i, 0, 0, new V3()); poses.push({ x: P.x, y, z: P.z, e, r: Math.atan2(-(t.z - P.z), t.x - P.x) + (R.tour || 0) + (R.eau !== undefined ? rnd(-1, 1) : R.virage ? 0 : rnd(-0.16, 0.16)), c: R.c ? R.c[poses.length % R.c.length] : '#ffffff' });
          if (R.r && !R.vole) interdit(P.x, P.z, R.r * e);
          if (R.lampe) lampes.push({ p: new V3(P.x + (t.x - P.x) * 0.12, y + 4, P.z + (t.z - P.z) * 0.12), c: R.lampe, i: R.lampe === 0xff8a2a ? 34 : 75, d: 24 });
          break;
        }
      }
      const zones = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), co = new THREE.Color(); for (const o of poses) { const z = Math.floor(o.x / 190) + '_' + Math.floor(o.z / 190); if (!zones.has(z)) zones.set(z, []); zones.get(z).push(o); }
      for (const L of zones.values()) {
        const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, k) => { q.setFromAxisAngle(up, o.r); m.compose(P.set(o.x, o.y, o.z), q, new V3(o.e, o.e, o.e)); im.setMatrixAt(k, m); im.setColorAt(k, co.set(o.c)); });
        im.castShadow = !R.flotte; im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += 4; root.add(im);
        if (R.flotte) { const ph = rng() * 6; anims.push((dt, t) => { im.position.y = Math.sin(t * 0.8 + ph) * 1.4 * R.flotte; }); }
      }
    }
    // vibreurs colorés
    if (C.bord) {
      const tx = rayures(C.bord), bm = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      for (const [a, b] of track.runs((i) => { const S = track.secs[track.sec[i]]; return !ferme(i) && !S.curbs && !['bridge', 'board', 'vortex'].includes(S.id) && (!C.bordSec || C.bordSec.includes(S.id)); }))
        for (const s of [-1, 1]) { const g = new THREE.Mesh(track.sided([{ k: 'r', s: 1, o: -0.35, dy: 0.03, u: 0 }, { k: 'r', s: 1, o: 0.15, dy: 0.1, u: 0.5 }, { k: 'r', s: 1, o: 0.75, dy: 0.04, u: 1 }], s, a, b, 5), bm); g.receiveShadow = true; root.add(g); }
    }
    // chevrons à l'extérieur des virages serrés
    const ch = (dir) => texte(256, 128, (g) => { g.fillStyle = '#ffd21a'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#16181f'; for (let k = 0; k < 2; k++) { const x = 30 + k * 110; g.beginPath(); [[0, 12], [44, 12], [92, 64], [44, 116], [0, 116], [48, 64]].forEach(([u, v], j) => { const X = dir > 0 ? x + u : 256 - x - u; j ? g.lineTo(X, v) : g.moveTo(X, v); }); g.fill(); } });
    const liste = { 1: [], '-1': [] };
    for (let i = 0; i < N; i += 5) { const c = track.curv[i]; if (Math.abs(c) < 0.0135 || ferme(i)) continue; const s = Math.sign(c); track.pointAt(i, s * (track.ww[i] + 0.55), 0, P); const p = nearest(P.x, P.z); if (p.i >= 0 && p.d < track.ww[p.i] - 0.5) continue; liste[s < 0 ? 1 : -1].push({ x: P.x, y: P.y, z: P.z, r: Math.atan2(-track.tx[i], -track.tz[i]) + s * 0.5 }); }
    for (const dir of [1, -1]) {
      const L = liste[dir]; if (!L.length) continue; const tx = ch(dir), pan = new THREE.BoxGeometry(2.6, 1.3, 0.1).translate(0, 2.15, 0);
      const im = new THREE.InstancedMesh(pan, new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.3, roughness: 0.5 }), L.length), pi = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6).translate(0, 0.9, -0.08), new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.6 }), L.length);
      const m = new THREE.Matrix4(); L.forEach((o, k) => { m.makeRotationY(o.r).setPosition(o.x, o.y, o.z); im.setMatrixAt(k, m); pi.setMatrixAt(k, m); }); im.castShadow = true; root.add(im, pi);
    }
    for (const [f, c] of C.arches || []) { let i = Math.round(f * N) % N, k = 0; while (k++ < 60 && (ferme(i) || track.ramp[i] || Math.abs(track.curv[i]) > 0.008)) i = (i + 1) % N; arche(track, root, i, c); }
  }
  return { geoDe, membres, mat, arche, habiller };
}
