// Arcadia Casino : ce que disent les gens de la salle. Une voix par personne (voix/<id>.mp3, tools/casino-voix.py), placée dans l'espace,
// et un sous-titre. Rien ne passe par le réseau : chaque joueur entend les gens qui l'entourent, lui.
const TALK_R = 11, HEAR_R = 13, KEEP = 10; // conversations d'ambiance, portée d'une voix, voix gardées décodées

// dir : le dossier de l'étage (textes, repères, mp3)
export function createParoles({ sfx, hud, gens, pos, opts, dir = 'voix' }) {
  let gx = null, dial = [], cues = null, dead = false;
  const files = new Map(), talking = new Map(), met = new Map(), bags = new Map(), deaf = new Set(), songs = new Map(), sang = new Set();
  let nextAmb = performance.now() + 9000, dialog = null, lastD = -1;
  Promise.all(['textes', 'reperes'].map((f) => fetch(`${dir}/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([t, r]) => {
      gx = t.gens; cues = r; dial = t.dialogues.map((d, i) => d.l.map(([id, text], j) => ({ id, text, key: `d${i}.${j}` })));
    }).catch((e) => console.warn('Voix du casino', e));

  const at = (id) => gens.people.find((p) => p.id === id);
  const dist = (p) => Math.hypot(p.root.position.x - pos.x, p.root.position.z - pos.z);
  const mouth = (p) => ({ x: p.root.position.x, y: (p.root.position.y || 0) + 1.5, z: p.root.position.z, face: p.root.rotation.y });
  const rand = (a) => a[Math.floor(Math.random() * a.length)];

  function voice(id) {
    if (files.has(id)) { const v = files.get(id); files.delete(id); files.set(id, v); return v; }
    const v = fetch(`${dir}/${id}.mp3`).then((r) => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then((b) => sfx.ctx.decodeAudioData(b))
      .catch((e) => { if (!deaf.has(id)) { deaf.add(id); console.warn('Voix', e); } return null; });
    files.set(id, v);
    if (files.size > KEEP) files.delete(files.keys().next().value);
    return v;
  }

  // id dit une phrase (la clé, ou une au hasard parmi plusieurs). mine : elle s'adresse au joueur (sous-titre toujours, coupe ce qui se dit) ;
  // micro : annonce sonorisée, entendue de toute la salle
  async function say(id, keys, { mine = true, text: line = null, song = null, micro = false } = {}) {
    if (!gx || !gx[id] || dead) return false;
    const key = Array.isArray(keys) ? rand(keys) : keys, text = line || gx[id].l[key], p = at(id);
    if (!text || !p) return false;
    if (talking.has(id)) { if (!mine) return false; const o = talking.get(id); talking.delete(id); o.clip && o.clip.stop(0.08); }
    if (!mine && (micro ? [...talking.values()].some((o) => o.mine) : dist(p) > HEAR_R || talking.size > 1)) return false;
    if (mine && dialog) { dialog = null; for (const [k, o] of talking) { talking.delete(k); o.clip && o.clip.stop(0.25); } }
    const me = { mine, clip: null }; talking.set(id, me);
    const cue = song ? [0, song.sec] : cues && cues[id] && cues[id][key];
    const buf = cue && opts.voice && sfx.ready ? await voice(song ? song.f : id) : null;
    if (talking.get(id) !== me || dead) return false;
    const sec = cue ? cue[1] : 1 + text.length * 0.06;
    if (opts.subs && (mine || dist(p) < (micro ? 18 : 6))) hud.says(gx[id].nom, text, song ? 6 : sec);
    p.talk = performance.now() + sec * 1000; p.eyes = mine ? p.talk + 2500 : 0;
    if (mine) sfx.lower(true);
    await new Promise((ok) => {
      if (buf && sfx.ready) {
        me.p = p; const o = me.clip = sfx.speak(buf, cue[0], cue[1] + 0.05, mouth(p), micro ? { vol: 0.8, close: 2, carry: 0.35 } : mine ? { vol: 1.25, close: 2.2 } : { vol: 1.05, close: 1.5 });
        o.end = ok; setTimeout(ok, sec * 1000 + 800); // si l'audio est suspendu en route
      } else setTimeout(ok, sec * 1000);
    });
    if (talking.get(id) === me) talking.delete(id);
    if (![...talking.values()].some((o) => o.mine)) sfx.lower(false);
    return true;
  }

  // qui sait chanter (`chansons` de textes.json) alterne : une chanson, une phrase ; lui parler pendant qu'il chante l'interrompt
  function sing(id) {
    const l = gx[id].chansons, k = (songs.get(id) ?? -1) + 1, song = l[k % l.length]; songs.set(id, k);
    return say(id, 'chante', { song, text: `♪ ${song.titre} ♪` });
  }

  // on aborde quelqu'un : bonjour la première fois, puis ses phrases l'une après l'autre, dans un ordre tiré au sort
  function talkTo(id) {
    if (!gx || !gx[id]) return;
    const l = gx[id].l, first = !met.has(id);
    met.set(id, performance.now());
    if (gx[id].chansons) {
      if (first) { say(id, 'bonjour').then((ok) => { if (ok && !talking.has(id)) { sang.add(id); sing(id); } }); return; }
      if (!sang.delete(id)) { sang.add(id); sing(id); return; }
    }
    if (first) { say(id, l.bonjour2 ? ['bonjour', 'bonjour2'] : 'bonjour'); return; }
    let bag = bags.get(id);
    if (!bag || !bag.length) { bag = Object.keys(l).filter((k) => /^\d+$/.test(k)).sort(() => Math.random() - 0.5); bags.set(id, bag); }
    say(id, bag.pop());
  }

  async function runDialog(d) {
    const me = dialog = {};
    for (const x of d) {
      const other = d.find((y) => y.id !== x.id), p = at(x.id), q = at(other.id);
      if (p && q) { p.facing = q; q.facing = p; }
      const ok = await say(x.id, x.key, { mine: false, text: x.text });
      if (dialog !== me || !ok || dead) break;
      await new Promise((r) => setTimeout(r, 260));
      if (dialog !== me) break;
    }
    for (const x of d) { const p = at(x.id); if (p) p.facing = null; }
    if (dialog === me) dialog = null;
  }

  // de temps en temps : un bonjour au passage, sinon deux voisins qui discutent
  function step(walking) {
    const now = performance.now();
    if (!gx || !gens.people.length) return;
    if (walking && !talking.size) {
      const fx = -Math.sin(pos.yaw), fz = -Math.cos(pos.yaw);
      for (const p of gens.people) {
        if (!p.id || !gx[p.id] || !p.greets || met.has(p.id)) continue;
        const dx = p.root.position.x - pos.x, dz = p.root.position.z - pos.z, d = Math.hypot(dx, dz);
        if (d < p.greets && (dx * fx + dz * fz) / d > 0.5) { met.set(p.id, now); say(p.id, 'bonjour'); nextAmb = now + 7000; return; }
      }
    }
    if (now < nextAmb || talking.size || dialog || !sfx.ready) return;
    nextAmb = now + 9000 + Math.random() * 12000;
    const near = dial.map((d, i) => i).filter((i) => i !== lastD && dial[i].every((x) => { const p = at(x.id); return p && dist(p) < TALK_R; }));
    if (near.length) { lastD = rand(near); runDialog(dial[lastD]); }
  }

  return {
    follow() { for (const o of talking.values()) if (o.clip && !o.clip.done) o.clip.place(mouth(o.p)); }, // à chaque image : la voix suit la personne, et faiblit quand le joueur s'éloigne
    say, talkTo, step, info: (id) => (gx && gx[id]) || null,
    // réaction d'un client à son propre jeu : discrète, seulement si on est à côté
    react(id, won) { const p = at(id); if (p && gx && gx[id] && gx[id].l[won ? 'gagne' : 'perd'] && !talking.size && dist(p) < 6.5) say(id, won ? 'gagne' : 'perd', { mine: false }); },
    get busy() { return talking.size > 0; },
    dispose() { dead = true; for (const o of talking.values()) o.clip && o.clip.stop(0.01); },
  };
}
