// CRS vs Manifs — clavier + souris, tactile et manette. ZQSD (touches physiques : WASD sur QWERTY) pour marcher, la souris vise.
// Les gestes ponctuels sont des compteurs (sc pousser, bc matraque, ec agir, gc grenade, cc charger) : un appui bref ou un paquet perdu ne fait pas rater l'action.
// La formation (form) et l'ordre tenir / suivre (hold) sont des états : l'hôte les applique s'ils changent.
// La caméra regarde vers le nord (-z) : le haut de l'écran est -z, la droite +x.
export class Input {
  constructor(root, hooks = {}) {
    this.keys = new Set(); this.off = [];
    this.c = { sc: 0, bc: 0, ec: 0, gc: 0, cc: 0 };
    this.form = 0; this.hold = false;
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, l: false, r: false, seen: false };
    this.btn = { fire: false }; this.touch = { move: null }; this.padPrev = []; this.pad = { fire: false, ax: 0, az: 0 };
    this.mode = 'keys'; this.hooks = hooks;
    const listen = (t, type, fn, o) => { t.addEventListener(type, fn, o); this.off.push(() => t.removeEventListener(type, fn, o)); };
    this.listen = listen;
    listen(window, 'keydown', (e) => {
      if (e.target.closest?.('input,textarea')) return;
      const k = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
      hooks.unlock && hooks.unlock();
      if (e.repeat) return;
      this.keys.add(k); this.mode = 'keys';
      if (k === 'Space') this.c.sc++;
      else if (k === 'KeyF') this.c.bc++;
      else if (k === 'KeyE') this.c.ec++;
      else if (k === 'KeyG') this.c.gc++;
      else if (k === 'KeyC') this.c.cc++;
      else if (k === 'KeyR') this.setHold(!this.hold);
      else if (/^Digit[1-4]$/.test(k)) this.setForm(+k.slice(5) - 1);
      else if (k === 'Escape' || k === 'KeyP') hooks.menu && hooks.menu();
      else if (k === 'KeyM') hooks.mute && hooks.mute();
      else if (k === 'Enter') hooks.enter && hooks.enter();
    });
    listen(window, 'keyup', (e) => this.keys.delete(e.code));
    listen(window, 'blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; this.btn.fire = false; this.touch.move = null; });
    listen(root, 'contextmenu', (e) => e.preventDefault());
    listen(window, 'pointermove', (e) => {
      if (e.pointerType !== 'touch') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.seen = true; if (this.mode === 'pad' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) this.mode = 'keys'; }
      const m = this.touch.move; if (m && m.id === e.pointerId) { m.x = e.clientX; m.y = e.clientY; }
    });
    listen(root, 'pointerdown', (e) => {
      hooks.unlock && hooks.unlock();
      if (e.target.closest?.('button,.screen,.dd-vol,.shop,.squadbar')) return;
      if (e.pointerType === 'touch') {
        this.mode = 'touch'; document.body.classList.add('touch');
        if (e.clientX < innerWidth * 0.5 && !this.touch.move) {
          this.touch.move = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
          try { root.setPointerCapture(e.pointerId); } catch (err) {}
        }
        return;
      }
      this.mode = 'keys'; this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.seen = true;
      if (e.button === 0) { this.mouse.l = true; this.c.sc++; }
      else if (e.button === 2) { this.mouse.r = true; this.c.bc++; }
      else if (e.button === 1) { e.preventDefault(); this.c.gc++; }
    });
    const end = (e) => { const m = this.touch.move; if (m && m.id === e.pointerId) this.touch.move = null; if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; };
    listen(window, 'pointerup', end); listen(window, 'pointercancel', end);
  }

  setForm(f) { if (f !== this.form) { this.form = f; this.hooks.order && this.hooks.order(); } }
  setHold(h) { if (h !== this.hold) { this.hold = h; this.hooks.order && this.hooks.order(); } }

  bindTouchButtons(box) {
    for (const b of box.querySelectorAll('button[data-a]')) {
      const a = b.dataset.a;
      this.listen(b, 'pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); this.mode = 'touch'; document.body.classList.add('touch');
        if (a === 'fire') this.btn.fire = true;
        if (this.c[a] !== undefined) this.c[a]++;
        if (a === 'fire') this.c.sc++;
        b.classList.add('on');
      });
      const up = () => { if (a === 'fire') this.btn.fire = false; b.classList.remove('on'); };
      this.listen(b, 'pointerup', up); this.listen(b, 'pointerleave', up); this.listen(b, 'pointercancel', up);
    }
  }

  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = [...pads].find((p) => p && p.connected);
    if (!gp) { this.pad.fire = false; return null; }
    const b = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
    const edge = (i) => b(i) && !this.padPrev[i];
    const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
    const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (lx || ly || rx || ry || gp.buttons.some((x) => x.pressed)) this.mode = 'pad';
    // RT : pousser (et arroser) · X : matraque · A : agir · Y : charger · LB : grenade · RB : tenir / suivre · croix : formations · Start : menu
    if (edge(7)) this.c.sc++;
    if (edge(2)) this.c.bc++;
    if (edge(0)) this.c.ec++;
    if (edge(3)) this.c.cc++;
    if (edge(4)) this.c.gc++;
    if (edge(5)) this.setHold(!this.hold);
    if (edge(12)) this.setForm(0); if (edge(15)) this.setForm(1); if (edge(13)) this.setForm(2); if (edge(14)) this.setForm(3);
    if (edge(9)) this.hooks.menu && this.hooks.menu();
    this.pad.fire = b(7);
    if (rx || ry) { this.pad.ax = rx; this.pad.az = ry; } else if (lx || ly) { this.pad.ax = lx; this.pad.az = ly; }
    this.padPrev = gp.buttons.map((x, i) => b(i));
    return { lx, ly };
  }

  // aimAt(x, y) → { yaw, dist } : la vue convertit la souris en cap depuis le chef
  sample(aimAt) {
    const K = this.keys;
    let sx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
    let sy = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
    const pad = this.pollPad();
    if (pad && (pad.lx || pad.ly)) { sx = pad.lx; sy = -pad.ly; }
    const m = this.touch.move;
    if (m) { const dx = m.x - m.ox, dy = m.y - m.oy, d = Math.hypot(dx, dy); if (d > 8) { const k = Math.min(1, d / 60); sx = dx / d * k; sy = -dy / d * k; } }
    let mx = sx, mz = -sy;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const out = { mx: Math.round(mx * 100) / 100, mz: Math.round(mz * 100) / 100, ...this.c, form: this.form, hold: this.hold,
      fire: this.mouse.l || this.btn.fire || this.pad.fire || this.keys.has('Space') };
    if (this.mode === 'keys' && this.mouse.seen && aimAt) {
      const a = aimAt(this.mouse.x, this.mouse.y);
      if (a) { out.ay = Math.round(a.yaw * 1000) / 1000; out.ad = Math.round(a.dist * 10) / 10; }
    } else if (this.mode === 'pad' && (this.pad.ax || this.pad.az)) { out.ay = Math.round(Math.atan2(this.pad.ax, this.pad.az) * 1000) / 1000; out.ad = 7; }
    return out;
  }

  stick() { const m = this.touch.move; return m ? { ox: m.ox, oy: m.oy, x: m.x, y: m.y } : null; }
  dispose() { for (const f of this.off) f(); this.off = []; this.keys.clear(); }
}
