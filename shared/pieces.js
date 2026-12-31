// Modèles 3D faits par script dans Blender (tools/jeux3d/atelier.py) : un fichier pour tout un jeu.
// Pieces.load(THREE, url) -> { modèle: [{ p: partie, at: [x, y, z] du pivot, m: matière, geo }] }. Marche avec les deux versions de three du dépôt.
(function () {
  'use strict';
  async function load(THREE, url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('modèles : ' + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), base = 4 + n;
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {};
    for (const [nom, L] of Object.entries(head)) out[nom] = L.map((d) => {
      let o = base + d.o;
      const q = new Uint16Array(buf, o, d.n * 3), pos = new Float32Array(d.n * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = d.lo[i % 3] + q[i] / 65535 * d.d[i % 3];
      o += d.n * 6; const nor = new Int8Array(buf.slice(o, o + d.n * 3));
      o += d.n * 3; const col = new Uint8Array(buf.slice(o, o + d.n * 3));
      o += d.n * 3; const large = d.n >= 65536, ind = new (large ? Uint32Array : Uint16Array)(buf.slice(o, o + d.t * (large ? 4 : 2)));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
      geo.setIndex(new THREE.BufferAttribute(ind, 1));
      return { p: d.p, at: d.at, m: d.m, geo };
    });
    return out;
  }
  // assemble un modèle : un groupe par partie mobile, posé sur son pivot ; mat(nom) donne la matière
  function build(THREE, L, mat, shadow = true) {
    const grp = new THREE.Group(), parts = {};
    for (const d of L) {
      let g = parts[d.p];
      if (!g) { g = parts[d.p] = new THREE.Group(); g.position.set(d.at[0], d.at[1], d.at[2]); grp.add(g); }
      const m = new THREE.Mesh(d.geo, mat(d.m)); m.castShadow = shadow && d.m !== 'lueur'; m.receiveShadow = shadow; g.add(m);
    }
    return { grp, parts };
  }
  window.Pieces = { load, build };
})();
