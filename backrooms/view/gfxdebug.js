// Diagnostic de l'image (?debug seulement, touche F9) : ce que le pipeline fait vraiment, sur cette machine, à cet instant.
//  - fausses couleurs : relief (normales), ombres de contact, brillance, lumière cuite, identité des matières, air ;
//  - essai du miroir : tout ce qui est poli ou mouillé reflète à 100 % ;
//  - preuve par les pixels : la même image rendue deux fois dans la même tâche, un effet coupé la seconde fois, et
//    l'écart relu dans la carte graphique (témoin : deux fois la même image, l'écart doit être nul).
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { VIEWS } from './gfx.js';

const RAMP = (v) => [Math.min(255, v * 3), Math.max(0, Math.min(255, v * 3 - 255)), Math.max(0, v * 3 - 510)]; // noir, rouge, jaune, blanc

export function createGfxDebug(getScene, getSim, quality) {
  let hud = null;
  let raf = 0;
  let view = 0;
  let frames = 0;
  let since = 0;
  let fps = 0;
  let last = null; // le dernier tableau de preuves

  // rend l'image du moment avec des réglages fixes (ni le temps, ni l'exposition, ni le grain ne changent d'un appel à l'autre)
  const draw = (S) => {
    S.vhs.setFx({ freeze: false }); // (en pause, l'image est figée sur la dernière trame)
    S.gfx.reflect();
    S.vhs.render(S.scene, S.camera, 10, 0, 1);
    const gl = S.renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    // lire l'écran, pas la dernière cible que three.js a laissée branchée en lecture
    const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const pbo = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING); // (la cellule du caméscope relit sans bloquer : son tampon reste branché)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    if (gl.getError()) throw new Error("l'image n'a pas pu être relue");
    return { px, w, h };
  };
  // l'écart entre deux images : moyen (sur 255), part des pixels qui bougent de plus de 4 niveaux, le plus grand
  const gap = (a, b) => {
    let sum = 0;
    let n = 0;
    let max = 0;
    for (let i = 0; i < a.px.length; i += 4) {
      const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]));
      sum += d;
      if (d > 4) n++;
      if (d > max) max = d;
    }
    const N = a.px.length / 4;
    return { mean: +(sum / N).toFixed(2), pct: +((n / N) * 100).toFixed(1), max };
  };
  const toCanvas = ({ px, w, h }) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const im = new ImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    c.getContext('2d').putImageData(im, 0, 0);
    return c;
  };
  const heat = (a, b) => {
    const px = new Uint8Array(a.px.length);
    for (let i = 0; i < px.length; i += 4) px.set(RAMP(4 * Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]))), i);
    return toCanvas({ px, w: a.w, h: a.h });
  };
  // coupe un effet le temps de fn, puis le remet
  const without = (S, name, fn) => {
    const back = S.gfx.cut(name);
    try {
      return fn();
    } finally {
      back();
    }
  };
  const mats = (S) => {
    const seen = new Map();
    let meshes = 0;
    S.scene.traverse((o) => {
      if (!o.isMesh && !o.isPoints && !o.isSprite) return;
      meshes++;
      for (const m of [].concat(o.material)) seen.set(m, (seen.get(m) || 0) + 1);
    });
    const out = { meshes, materials: seen.size, lit: 0, relief: 0, spec: 0, shadow: 0, types: {} };
    S.scene.traverse((o) => { if (o.castShadow) out.shadow++; });
    for (const m of seen.keys()) {
      out.types[m.type] = (out.types[m.type] || 0) + 1;
      if (m.userData.baked) out.lit++;
      if (m.bumpMap || m.normalMap) out.relief++;
      if (m.userData.baked && m.userData.baked.spec) out.spec++;
    }
    return out;
  };

  const api = {
    // la preuve : pour chaque effet, l'image sans lui comparée à l'image avec lui ; « témoin » : deux fois la même
    proof(names = null) {
      const S = getScene();
      let ref = draw(S); // (la première image peut changer de taille)
      let aa = null;
      for (let i = 0; i < 4 && !(aa && aa.mean < 0.05); i++) {
        ref = draw(S);
        aa = gap(ref, draw(S));
      }
      const out = { 'témoin': aa }; // (s'il n'est pas nul, les autres lignes ne prouvent rien)
      for (const n of names || S.gfx.names) out[n] = without(S, n, () => gap(ref, draw(S)));
      draw(S);
      last = out;
      return out;
    },
    // avant, après et carte des écarts, en toiles à taille réelle
    compare(name) {
      const S = getScene();
      const after = draw(S);
      const before = without(S, name, () => draw(S));
      return { before: toCanvas(before), after: toCanvas(after), heat: heat(after, before), aa: gap(after, draw(S)), ab: gap(after, before) };
    },
    shot: () => toCanvas(draw(getScene())),
    // ce que des matières mettent vraiment à l'écran : on les cache, on compare, et on lit leur clarté (sur 255) là où
    // l'image a changé (n : le nombre de pixels)
    clarity(list) {
      const S = getScene();
      const on = draw(S);
      const was = list.map((m) => m.visible);
      list.forEach((m) => (m.visible = false));
      const off = draw(S);
      list.forEach((m, i) => (m.visible = was[i]));
      const c = [0, 0, 0];
      let n = 0;
      let max = 0;
      for (let i = 0; i < on.px.length; i += 4) {
        if (Math.max(Math.abs(on.px[i] - off.px[i]), Math.abs(on.px[i + 1] - off.px[i + 1]), Math.abs(on.px[i + 2] - off.px[i + 2])) < 3) continue;
        n++;
        for (let k = 0; k < 3; k++) c[k] += on.px[i + k];
        max = Math.max(max, on.px[i] * 0.3 + on.px[i + 1] * 0.59 + on.px[i + 2] * 0.11);
      }
      const rgb = c.map((v) => Math.round(v / Math.max(1, n)));
      return { n, lum: Math.round(rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11), max: Math.round(max), rgb };
    },
    materials: () => mats(getScene()),
    view(v) {
      view = v;
      getScene().gfx.view(v);
    },
    get views() {
      return VIEWS;
    },
    // le temps d'une image (ms), avec et sans un effet (« a+b » : coupés ensemble) : des séries d'images enchaînées et finies
    // (on relit un pixel), en alternant les deux et après un échauffement. Les requêtes de temps de WebGL comptent aussi
    // les attentes entre les passes : leurs chiffres ne s'additionnent pas
    async cost(name = null, series = 6, images = 12) {
      const S = getScene();
      const gl = S.renderer.getContext();
      const px = new Uint8Array(4);
      const ms = [[], []];
      for (let k = 0; k < series * 2 + 2; k++) {
        const off = name && k % 2 ? name.split('+').map((e) => S.gfx.cut(e)) : [];
        draw(S);
        const t = performance.now();
        for (let i = 0; i < images; i++) {
          S.gfx.reflect();
          S.vhs.render(S.scene, S.camera, 10, 0, 1);
        }
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (k > 1) ms[k % 2].push((performance.now() - t) / images);
        off.reverse().forEach((f) => f());
        await new Promise((r) => setTimeout(r, 5));
      }
      const mid = (a) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2);
      return { avec: mid(ms[0]), sans: mid(ms[1]) };
    },
    toggle() {
      if (hud) {
        cancelAnimationFrame(raf);
        hud.remove();
        hud = null;
        api.view(0);
        return;
      }
      hud = document.createElement('pre');
      hud.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;margin:0;padding:8px 10px;background:#000c;color:#cfe;font:12px/1.45 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre-wrap;max-width:46ch';
      document.body.append(hud);
      since = performance.now();
      frames = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        frames++;
        const t = performance.now();
        if (t - since < 500) return;
        fps = (frames * 1000) / (t - since);
        frames = 0;
        since = t;
        paint();
      };
      tick();
      paint();
    },
    key(code) {
      if (code === 'F9') api.toggle();
      else if (!hud) return false;
      else if (code === 'F10') api.view((view + 1) % VIEWS.length);
      else if (code === 'F11') api.proof();
      else return false;
      paint();
      return true;
    },
  };
  // ce que vise le milieu de l'écran : l'objet et sa matière
  const ray = new THREE.Raycaster();
  const aim = (S) => {
    ray.setFromCamera({ x: 0, y: 0 }, S.camera);
    ray.far = 30;
    let hit = null;
    try {
      hit = ray.intersectObjects(S.scene.children, true).find((h) => h.object.visible && h.object.material);
    } catch (e) {
      return 'illisible (' + e.message + ')'; // un objet sans géométrie lisible par le rayon
    }
    if (!hit) return 'rien';
    const m = [].concat(hit.object.material)[hit.face ? hit.face.materialIndex || 0 : 0] || hit.object.material;
    return `${m.type} #${m.id}${m.userData.baked ? ' · lumière cuite' : ' · hors pipeline'}${m.bumpMap ? ' · relief' : ''} à ${hit.distance.toFixed(1)} m\nprogramme ${m.customProgramCacheKey().slice(0, 60)}`;
  };
  function paint() {
    const S = getScene();
    if (!hud || !S) return;
    const m = mats(S);
    const i = S.renderer.info;
    const lines = [
      `IMAGE · level ${getSim().level} · qualité ${quality()} · ${S.vhs.lines} lignes · ${fps.toFixed(0)} i/s`,
      `passes : ${S.gfx.passes().join(' > ')}`,
      `effets : ${S.gfx.names.map((n) => (S.gfx.active(n) ? '' : '-') + n).join(' ')}`,
      `matières ${m.materials} (cuites ${m.lit}, relief ${m.relief}, reflets ${m.spec}) · programmes ${i.programs.length}`,
      `viseur : ${aim(S)}`,
      `F10 vue : ${VIEWS[view]}${view ? ' (ce qui garde ses couleurs est hors pipeline)' : ''}`,
      'F11 preuve par les pixels · F9 fermer',
    ];
    if (last) for (const k in last) lines.push(`  ${k.padEnd(14)} écart ${String(last[k].mean).padStart(6)} · ${String(last[k].pct).padStart(5)} % des pixels`);
    hud.textContent = lines.join('\n');
  }
  return api;
}
