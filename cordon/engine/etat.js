// CRS vs Manifs — lire un instantané de sim.js : deux instantanés et une fraction → ce que dessinent la scène et l'interface.
// Sans DOM : l'hôte y passe aussi (a = b), tout le monde dessine donc exactement la même chose.
const L = (a, b, f) => a + (b - a) * f;
export const lerpAng = (a, b, f) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; };

export function decode(a, b, f, myId) {
  if (a.w !== b.w || a.ph !== b.ph) a = b; // on ne glisse pas d'une mission à l'autre
  const names = new Map(b.N.map((r) => [r[0], r])), pa = new Map(a.P.map((r) => [r[0], r]));
  const players = b.P.map((r) => {
    const q = pa.get(r[0]) || r, [, name, color, perks, offer] = names.get(r[0]) || [0, '?', '#888888', {}, []];
    return { id: r[0], name, color, perks, offer, bot: r[0] < 0, me: r[0] === myId, x: L(q[1], r[1], f) / 100, z: L(q[2], r[2], f) / 100, yaw: lerpAng(q[3] / 100, r[3] / 100, f), fl: r[4], form: r[5], gas: r[6],
      score: r[7], combo: r[8], comboT: r[9] / 10, dashCd: r[10] / 100, chargeCd: r[11] / 100, arrests: r[12], bav: r[13], best: r[14], carry: r[15] };
  });
  const index = (l, n) => { const m = new Map(); for (let i = 0; i < l.length; i += n) m.set(l[i], i); return m; };
  const agents = [], ia = index(a.A, 6);
  for (let i = 0; i < b.A.length; i += 6) { const j = ia.get(b.A[i]), A = j === undefined ? b.A : a.A, k = j ?? i; agents.push({ id: b.A[i], owner: b.A[i + 1], x: L(A[k + 2], b.A[i + 2], f) / 10, z: L(A[k + 3], b.A[i + 3], f) / 10, yaw: lerpAng(A[k + 4] / 10, b.A[i + 4] / 10, f), st: b.A[i + 5] }); }
  const crowd = [], ic = index(a.C, 4);
  for (let i = 0; i < b.C.length; i += 4) {
    const j = ic.get(b.C[i]), A = j === undefined ? b.C : a.C, k = j ?? i, bits = b.C[i + 1], bit = (n) => (bits >> n) & 1;
    crowd.push({ id: b.C[i], k: bits & 7, st: (bits >> 3) & 7, v: (bits >> 6) & 31, gas: bit(11), loot: bit(12), buff: bit(13), soak: bit(26), thrown: bit(27),
      y: L((A[k + 1] >> 14) & 127, (bits >> 14) & 127, f) / 10, yaw: lerpAng(((A[k + 1] >> 21) & 31) / 32 * 2 * Math.PI, ((bits >> 21) & 31) / 32 * 2 * Math.PI, f), x: L(A[k + 2], b.C[i + 2], f) / 10, z: L(A[k + 3], b.C[i + 3], f) / 10 });
  }
  const shots = [], ix = index(a.X, 5);
  for (let i = 0; i < b.X.length; i += 5) { const j = ix.get(b.X[i]), A = j === undefined ? b.X : a.X, k = j ?? i; shots.push({ id: b.X[i], k: b.X[i + 1], x: L(A[k + 2], b.X[i + 2], f) / 10, y: L(A[k + 3], b.X[i + 3], f) / 10, z: L(A[k + 4], b.X[i + 4], f) / 10 }); }
  const gas = [], bananas = [], bales = [], dogs = [], io = new Map(a.O.map((r) => [r[1], r]));
  for (const r of b.O) {
    const q = io.get(r[1]) || r, o = { id: r[1], x: L(q[2], r[2], f) / 10, z: L(q[3], r[3], f) / 10 };
    if (r[0] === 0) gas.push({ ...o, t: r[4] / 10, ox: r[5] / 10, oz: r[6] / 10 });
    else if (r[0] === 1) bananas.push(o);
    else if (r[0] === 2) bales.push({ ...o, roll: L(q[4], r[4], f) / 10, dir: r[5] / 10 });
    else dogs.push({ ...o, yaw: lerpAng(q[4] / 10, r[4] / 10, f), got: r[5], owner: r[6] });
  }
  const ta = a.tr, tb = b.tr, B = b.B, Ba = a.B && B && a.B[0] === B[0] ? a.B : B, J = b.J, Ja = a.J || J;
  return { t: L(a.t, b.t, f), ph: b.ph, pt: L(a.pt, b.pt, f) / 100, w: b.w, q: b.q, pat: b.pat / 10, score: b.sc, win: !!b.win, pg: b.pg / 100, st: b.st,
    tr: { x: L(ta[0], tb[0], f) / 100, z: L(ta[1], tb[1], f) / 100, yaw: lerpAng(ta[2] / 100, tb[2] / 100, f), driver: tb[3], water: tb[4], spray: tb[5], aim: lerpAng(ta[6] / 100, tb[6] / 100, f) },
    boss: B ? { k: B[0], x: L(Ba[1], B[1], f) / 100, z: L(Ba[2], B[2], f) / 100, y: L(Ba[3], B[3], f) / 100, yaw: lerpAng(Ba[4] / 100, B[4] / 100, f), hp: B[5], max: B[6], st: B[7], t: B[8] / 100, tx: B[9] / 100, tz: B[10] / 100, hit: B[11] } : null,
    obj: J ? { k: J[0], x: J[1] / 100, z: L(Ja[2], J[2], f) / 100, stock: J[3], max: J[4], block: J[5], done: J[6] } : null,
    players, agents, crowd, shots, gas, bananas, bales, dogs, me: players.find((p) => p.me) || null };
}
