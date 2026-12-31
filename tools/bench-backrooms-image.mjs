// The Backrooms : ce que chaque effet de l'image change vraiment à l'écran, scène par scène. Ouvre le vrai jeu dans un
// Chrome invisible (piloté par son protocole, sans dépendance), se place, fige le monde, rend la même image avec et sans
// chaque effet et compare les pixels relus dans la carte graphique. « témoin » : deux fois la même image (doit être nul).
//   node tools/bench-backrooms-image.mjs [--scenes a,b] [--qualite high] [--images dossier] [--sans "nouveau rendu"] [--cout "effet,a+b"]
// --noir : ce qui brille encore quand tout est coupé, matière par matière (--noir mains : seulement ses bras et ce que l'on tient).
// CHROME_PATH : un autre Chrome. --images écrit avant, après et la carte des écarts (PNG, taille réelle) de l'effet --sans.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const [W, H] = String(arg('taille', '1280x720')).split('x').map(Number);
const PORT = +arg('port', 8931);
const CDP = PORT + 1;
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// où se placer : level, étage, et ce qu'il faut régler ; `at` cherche une vue dégagée (voir PLACE)
const SCENES = {
  'level0': { level: 0, lamp: 0 },
  'level0-bas': { level: 0, floor: 1, lamp: 1 },
  'level0-flaque': { level: 0, lamp: 0, wet: 1 },
  'tuyauteries': { level: 3, lamp: 0, wet: 1 },
  'level1': { level: 1, lamp: 0, wet: 1 },
  'level1-camescope': { level: 1, lamp: 1, cam: 1 },
  'level1-nuit': { level: 1, lamp: 0, cam: 1, dark: 1 },
  'poolrooms': { level: 2, lamp: 0 },
  'poolrooms-arches': { level: 2, lamp: 0, arch: 1 },
  'tuyauteries-lampe': { level: 3, lamp: 0, spawn: 1 },
  'mall-hall': { level: 5, lamp: 0, spawn: 1 },
  'hotel-hall': { level: 4, lamp: 0, spawn: 1 },
  'ocean': { level: 6, lamp: 0 },
  'level0-sombre': { level: 0, floor: 1, lamp: 1, dark: 1, low: 1 },
  'level1-sombre': { level: 1, lamp: 1, dark: 1, low: 1 },
  'hotel-sombre': { level: 4, lamp: 1, dark: 1, low: 1 },
  'tuyauteries-sombre': { level: 3, lamp: 1, dark: 1, low: 1 },
  'poolrooms-sombre': { level: 2, lamp: 1, dark: 1, low: 1, depth: 0 },
  'mall-sombre': { level: 5, lamp: 1, dark: 1, low: 1 },
  'hotel': { level: 4, lamp: 0 },
  'mall': { level: 5, lamp: 0 },
};

// dans la page : la plus longue vue dégagée et éclairée de l'étage, à 1,2 m d'un mur (de la matière de près et de loin)
const PLACE = `(async (o) => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const B = window.__br;
  await B.scene.compiled; // (changer de niveau pendant que le premier se compile : three.js se plaint)
  const old = B.scene;
  localStorage.setItem('backrooms_resume', String(o.level || 1));
  if (B.sim.level !== o.level || !window.__started) {
    if (o.level) document.getElementById('btnContinue').click();
    for (let i = 0; i < 600 && !(B.scene && B.sim.level === o.level && (B.scene !== old || !o.level)); i++) await w(100);
    window.__started = true;
  }
  // (certains niveaux se construisent en deux fois : on attend que la scène ne change plus)
  for (let last = null, n = 0; n < 6; n = B.scene === last ? n + 1 : 0) { last = B.scene; await last.compiled; await last.ready; await w(400); }
  const S = B.scene, sim = B.sim;
  B.setOpt('quality', o.quality); B.setOpt('motion', 0);
  const P = sim.player, fi = o.floor || 0, m = sim.fm(fi), C = 2.5;
  sim.step = () => {}; // le monde ne bouge plus : personne n'attaque pendant la mesure
  if (sim.monster) { sim.monster.x = sim.monster.z = -60; } // (ni dans le champ)
  let best = null;
  // les flaques et les pellicules d'eau : le jeu dit où (wetField)
  const { wetField } = await import('/backrooms/view/scene.js');
  const wet = (x, z, dx, dz) => { let k = 0; for (let d = 1.5; d < 7; d += 0.7) if (wetField(x + dx * d, z + dz * d) > (o.level ? 0.72 : 0.81)) k++; return m.sea || o.depth || o.level > 3 ? 0 : k; };
  const free = (x, z) => x > 0 && z > 0 && x < m.W * C && z < m.H * C && m.grid[Math.floor(z / C) * m.W + Math.floor(x / C)] === 1 && !(m.collide && m.collide(x, z, 0.4));
  if (o.view) best = o.view;
  else if (o.spawn) best = { x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch };
  else if (m.sea) {
    // dehors, au bord de l'eau : la mer ouverte sur toute la largeur de l'image, et des maisons au loin
    const inside = (x, z) => m.houses.some((h) => h.rooms.some((r) => x > r[0] - 0.8 && z > r[1] - 0.8 && x < r[2] + 0.8 && z < r[3] + 0.8));
    for (let z = 1; z < m.H * C; z += 1) for (let x = 1; x < m.W * C; x += 1) {
      if (m.inSea(x, z) || inside(x, z) || (m.collide && m.collide(x, z, 0.4))) continue;
      for (let a = 0; a < 6.28; a += 0.26) {
        let s = 0;
        for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) for (let d = 2; d < 26; d += 2) { const X = x - Math.sin(a + k) * d, Z = z - Math.cos(a + k) * d; if (inside(X, Z)) break; if (m.inSea(X, Z)) s++; }
        for (const h of m.houses) { const r = h.rooms[0], hx = (r[0] + r[2]) / 2 - x, hz = (r[1] + r[3]) / 2 - z, d = Math.hypot(hx, hz); if (d > 26 && d < 80 && (-Math.sin(a) * hx - Math.cos(a) * hz) / d > 0.85) s += 4; }
        if (!best || s > best.s) best = { s, x, z, yaw: a, pitch: -0.08 };
      }
    }
  }
  else if (o.depth) {
    // au bord d'un bassin, face à l'eau, la plus longue vue
    for (let z = 2; z < m.H * C; z += 0.8) for (let x = 2; x < m.W * C; x += 0.8) {
      if (!free(x, z) || m.depthAt(x, z) > 0.02) continue;
      for (let a = 0; a < 6.28; a += 0.392) {
        let near = 0, n = 0;
        for (let d = 0.6; d < 16; d += 0.6) { const X = x - Math.sin(a) * d, Z = z - Math.cos(a) * d; if (m.lightBlocked(x, z, X, Z) || !(X > 0 && Z > 0 && X < m.W * C && Z < m.H * C) || m.grid[Math.floor(Z / C) * m.W + Math.floor(X / C)] !== 1) break; n++; if (d < 7 && m.depthAt(X, Z) > 0.2) near++; }
        const s = Math.min(n, 22) + Math.min(near, 9) * 3;
        if (!best || s > best.s) best = { s, x, z, yaw: a, pitch: -0.2 };
      }
    }
  }
  else {
    for (let gz = 1; gz < m.H - 1; gz++) for (let gx = 1; gx < m.W - 1; gx++) {
      const x = (gx + 0.5) * C, z = (gz + 0.5) * C;
      if (!free(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let n = 0, lit = 0;
        while (n < 9 && free(x + dx * C * (n + 1), z + dz * C * (n + 1))) { n++; const l = m.lights.find((l) => Math.hypot(l.x - x - dx * C * n, l.z - z - dz * C * n) < 2 && l.state === 'on'); if (l) lit++; }
        const flick = m.lights.some((l) => l.state === 'flicker' && Math.hypot(l.x - x - dx * 6, l.z - z - dz * 6) < 12);
        const side = !free(x + dz * C, z + dx * C) || !free(x - dz * C, z - dx * C) ? 1 : 0;
        const s = Math.min(n, 6) + Math.min(3, lit) * 2 + side * 2 - (flick ? 6 : 0) - (o.dark ? lit * 5 : 0) + (o.wet ? wet(x, z, dx, dz) * 1.5 : 0) + (o.depth && m.depthAt ? (m.depthAt(x + dx * 5, z + dz * 5) > 0.2 ? 6 : 0) : 0);
        if (!best || s > best.s) best = { s, x, z, yaw: Math.atan2(-dx, -dz) + 0.32, pitch: -0.16 };
      }
    }
  }
  if (o.arch) best.pitch = 0.42;
  if (o.low) best.pitch = -0.42; // (on voit ses bras)
  P.floor = fi; P.x = best.x; P.z = best.z; P.yaw = best.yaw; P.pitch = best.pitch;
  P.flashlight = !!o.lamp;
  P.cam = !!o.cam; // (la touche V passe par le moteur, qui ne tourne plus)
  await w(500);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0; // la boucle du jeu s'arrête : c'est nous qui dessinons
  await w(100);
  P.x = best.x; P.z = best.z; P.yaw = best.yaw; P.pitch = best.pitch; P.flashlight = !!o.lamp;
  // un pas de temps du jeu, à la demande (aussi pour --js)
  let t = 900; // (la même heure à chaque passage : la brume et la vapeur dérivent avec elle)
  window.__step = async (n) => { for (let i = 0; i < n; i++) { S.render(sim, (t += 1 / 30)); if (i % 4 === 3) await w(1); } };
  await __step(o.cam ? 75 : 45);
  if (o.cam && !(S.vhs.uniforms.uCam && S.vhs.uniforms.uCam.value > 0.9)) throw new Error('le caméscope ne s\\'est pas allumé');
  // la définition ne change qu'une fois par demi-seconde : on attend la pleine taille, sinon on compare deux tailles
  for (let i = 0; i < 6 && (i < 2 || S.vhs.lines !== S.vhs.maxLines); i++) { await w(550); S.vhs.render(S.scene, S.camera, 10, 0, 1); }
  if (B.scene !== S || Math.hypot(S.camera.position.x - best.x, S.camera.position.z - best.z) > 1.5) throw new Error('caméra mal placée ' + JSON.stringify([B.scene !== S, B.sim !== sim, B.sim.player !== P, S.camera.position.toArray(), best.x, best.z, B.sim.player.x, B.sim.player.z, B.sim.level]));
  return { ...best, lines: S.vhs.lines };
})`;

// --noir : tout est coupé (courant et lampe), on va regarder chaque matière du niveau à moins d'un mètre, et on lit ce
// qu'elle met encore à l'écran : tout ce qui n'est pas une vraie source doit être noir. Puis ses bras et ce que l'on
// tient, dans trois lumières : tout coupé, la lampe seule, et la lumière du lieu
const NOIR = `(async (o) => {
  const B = window.__br, S = B.scene, sim = B.sim, P = sim.player, home = { x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, floor: P.floor || 0 };
  const V3 = S.camera.position.constructor, M4 = S.camera.matrixWorld.constructor;
  const near = (o3) => { for (let q = o3; q; q = q.parent) if (q === S.camera) return true; return false; };
  const cut = async (v, lamp) => { sim.blackout = v ? 1e9 : 0; P.flashlight = lamp; await __step(40); };
  const arms = () => { const suit = [], held = []; S.scene.traverse((m) => { if (!m.isMesh || !m.visible) return; if (near(m)) held.push(...[].concat(m.material)); else if (m.isSkinnedMesh && Math.hypot(m.getWorldPosition(new V3()).x - P.x, m.getWorldPosition(new V3()).z - P.z) < 1.2) suit.push(...[].concat(m.material)); }); return { bras: B.gfx.clarity([...new Set(suit)]), tenu: B.gfx.clarity([...new Set(held)]) }; };
  const whole = () => { const c = B.gfx.shot(), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < x.length; i += 4) s += x[i] * 0.3 + x[i + 1] * 0.59 + x[i + 2] * 0.11; return Math.round(s / (x.length / 4) * 10) / 10; };
  const out = { mains: {} };
  await cut(0, false); out.mains['lumière du lieu'] = { image: whole(), ...arms() };
  await cut(1, true); out.mains['coupure, lampe'] = { image: whole(), ...arms() };
  await cut(1, false); out.mains['coupure'] = { image: whole(), ...arms() };
  if (o.only) return out;
  const seen = new Map();
  S.scene.traverse((m) => { if (!m.isMesh || near(m) || m.isSkinnedMesh || !m.geometry.attributes.position) return; for (const k of [].concat(m.material)) if (k && !k.isShaderMaterial && k.visible) { const l = seen.get(k) || seen.set(k, []).get(k); if (l.length < 3) l.push(m); } });
  const rows = [];
  for (const [mat, list] of seen) {
    let best = null;
    for (const m of list) {
      m.updateWorldMatrix(true, false);
      const g = m.geometry, p = g.attributes.position, ix = g.index, tris = (ix ? ix.count : p.count) / 3;
      const W = new M4().copy(m.matrixWorld); if (m.isInstancedMesh) { const I = new M4(); if (!m.count) continue; m.getMatrixAt(0, I); W.multiply(I); }
      for (const f of [0.13, 0.55]) {
        const t = Math.floor(tris * f) * 3, v = [0, 1, 2].map((i) => new V3().fromBufferAttribute(p, ix ? ix.getX(t + i) : t + i).applyMatrix4(W));
        const c = v[0].clone().add(v[1]).add(v[2]).multiplyScalar(1 / 3), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
        if (!isFinite(c.x + n.x) || n.lengthSq() < 0.5) continue;
        P.x = c.x + n.x * 0.7; P.z = c.z + n.z * 0.7; P.floor = c.y < -1.6 && sim.fm(1) ? 1 : 0;
        await __step(1);
        S.camera.position.copy(c).addScaledVector(n, 0.7); S.camera.lookAt(c.x + 0.001, c.y, c.z + 0.001); S.camera.updateMatrixWorld(true);
        const r = B.gfx.clarity([mat]);
        if (r.n > 60 && (!best || r.lum > best.lum)) best = { ...r, at: [c.x, c.y, c.z].map((q) => +q.toFixed(1)) };
      }
      if (best) break;
    }
    if (best && best.lum > 7) rows.push({ mat: mat.type.slice(4, -8) + ' #' + mat.color.getHexString() + (mat.emissive && mat.emissiveIntensity * (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01 ? ' émet #' + mat.emissive.getHexString() + '×' + (+mat.emissiveIntensity.toFixed(2)) : '') + (mat.userData.baked ? ' cuite' : '') + (mat.blending === 2 ? ' additif' : '') + (mat.name ? ' ' + mat.name : ''), ...best });
  }
  out.total = seen.size;
  out.rows = rows.sort((a, b) => b.lum - a.lum);
  Object.assign(P, home); P.flashlight = !!o.lamp; sim.blackout = 0; await __step(40);
  return out;
})`;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'br-image-'));
const server = spawn(process.execPath, ['tools/serve.mjs', String(PORT)], { stdio: 'ignore' });
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--hide-scrollbars', '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
const stop = () => { try { ws && ws.close(); } catch { /* déjà fermé */ } chrome.kill(); server.kill(); };
process.on('exit', stop);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1)); // (coupée, la mesure referme son serveur : resté ouvert, il servirait un autre code à la suivante)
server.on('exit', (code) => { if (code) { console.log(`ERREUR port ${PORT} déjà pris : --port pour en changer`); process.exit(1); } });

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const t = (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((x) => x.type === 'page');
      if (t) return t.webSocketDebuggerUrl;
    } catch { /* Chrome démarre encore */ }
    await wait(250);
  }
  throw new Error('Chrome ne répond pas (CHROME_PATH ?)');
}
ws = new WebSocket(await connect());
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pend = new Map();
const errors = [];
errors.push = (e) => (console.log('ERREUR', String(e).slice(0, 700)), Array.prototype.push.call(errors, e)); // dite tout de suite : une page qui bloque ne finit jamais
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { pend.get(m.id)(m); pend.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === 'Log.entryAdded' && /webgl/i.test(m.params.entry.text)) errors.push(m.params.entry.text.slice(0, 500));
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value || a.description).join(' ').slice(0, 900));
});
const cmd = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async (js) => {
  const r = await cmd('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result.result.value;
};
await cmd('Runtime.enable');
await cmd('Log.enable'); // (les erreurs WebGL n'arrivent que là)
process.on('uncaughtException', (e) => { console.log(String(e.stack || e).slice(0, 600), '\nERREURS', [...new Set(errors)].slice(0, 6)); process.exit(1); });
await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
// le même hasard à chaque passage : même carte, mêmes néons
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'let s = 7; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };' });

const images = arg('images', null);
const without = arg('sans', null);
const list = arg('scenes', null) ? String(arg('scenes')).split(',') : Object.keys(SCENES);
const views = arg('vues', null);
const js = arg('js', null); // une expression à lire dans la page, une fois en place
if (images) fs.mkdirSync(images, { recursive: true });
const save = (name, url) => fs.writeFileSync(path.join(images, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
const report = {};
for (const name of list) {
  const o = { quality: arg('qualite', 'high'), depth: name.startsWith('poolrooms'), ...SCENES[name] };
  await cmd('Page.navigate', { url: `http://127.0.0.1:${PORT}/backrooms/?debug&nointro&seed=7` });
  await run('new Promise((r) => { const t = setInterval(() => { if (window.__br && __br.gfx && __br.scene && __br.sim) { clearInterval(t); r(1); } }, 100); })');
  const at = await run(`${PLACE}(${JSON.stringify(o)})`);
  const r = (report[name] = { at: `${at.x.toFixed(1)},${at.z.toFixed(1)}, ${at.lines} lignes`, proof: await run(`__br.gfx.proof(${arg('effets', '') ? JSON.stringify(arg('effets', '').split(',')) : ''})`), mats: await run('__br.gfx.materials()') });
  console.log(`\n== ${name} (${r.at}) · ${r.mats.materials} matières, ${r.mats.lit} cuites, ${r.mats.relief} avec relief, ${r.mats.spec} à reflets, ${r.mats.shadow} portent une ombre · ${JSON.stringify(r.mats.types)}`);
  for (const k in r.proof) console.log(`  ${k.padEnd(20)} écart moyen ${String(r.proof[k].mean).padStart(6)}/255 · ${String(r.proof[k].pct).padStart(5)} % des pixels · max ${r.proof[k].max}`);
  if (arg('cout', '')) for (const n of arg('cout', '').split(',')) { const c = await run(`__br.gfx.cost(${JSON.stringify(n)})`); console.log(`  ${n.padEnd(24)} avec ${c.avec} ms · sans ${c.sans} ms`); }
  if (arg('noir', null)) {
    const n = await run(`${NOIR}(${JSON.stringify({ ...o, only: arg('noir') === 'mains' })})`);
    for (const k in n.mains) console.log(`  ${k.padEnd(18)} image ${n.mains[k].image} · bras ${n.mains[k].bras.lum} (${n.mains[k].bras.rgb}) · objets tenus ${n.mains[k].tenu.lum} (${n.mains[k].tenu.rgb})`);
    if (n.rows) console.log(`  tout coupé : ${n.rows.length} matières encore claires sur ${n.total}`);
    const once = new Set(); // (une ligne par matière, même si chaque objet a la sienne)
    for (const q of n.rows || []) if (!once.has(q.mat) && once.add(q.mat)) console.log(`    clarté ${String(q.lum).padStart(3)} (max ${q.max}, ${q.n} px)  ${q.mat} @${q.at}`);
  }
  if (js) console.log('  ' + JSON.stringify(await run(js)));
  if (images) {
    save(name, await run('__br.gfx.shot().toDataURL("image/png")'));
    if (without) {
      await run(`window.__cmp = __br.gfx.compare(${JSON.stringify(without)}), 1`);
      for (const k of ['before', 'after', 'heat']) save(`${name}-${k}`, await run(`__cmp.${k}.toDataURL("image/png")`));
    }
    if (views) for (const v of String(views).split(',')) save(`${name}-vue${v}`, await run(`(__br.gfx.view(${+v}), __br.gfx.shot().toDataURL("image/png"))`));
  }
}
if (errors.length) console.log('\nERREURS', errors.slice(0, 5));
if (arg('json', null)) fs.writeFileSync(arg('json'), JSON.stringify(report, null, 1));
stop();
await wait(400);
fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(errors.length ? 1 : 0);
