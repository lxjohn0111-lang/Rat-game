// On-screen controls for phones and tablets: a floating move stick under the left thumb, look by dragging
// anywhere on the right, and a cluster of context buttons that press the same keys as the keyboard does.
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// id: [key it presses, label, extra classes]
const FOOT = {
  hand: ['LMB', 'PUNCH', 'tbig'],
  use: ['KeyE', 'USE', 'tmid'],
  jump: ['Space', 'JUMP', ''],
  sneak: ['KeyC', 'SNEAK', 'tsm', true],
  throw: ['RMB', 'THROW', ''],
  turn: ['KeyR', 'TURN', 'tsm'],
};
const DRIVE = {
  gas: ['KeyW', 'GAS', 'tbig'],
  brake: ['KeyS', 'BRAKE', 'tmid'],
  exit: ['KeyE', 'EXIT', 'tsm'],
  horn: ['KeyH', 'HORN', 'tsm'],
  flip: ['KeyR', 'FLIP', 'tsm'],
};

export class TouchUI {
  constructor(game) {
    this.g = game;
    this.inp = game.input;
    this.ptrs = new Map();
    this.joyPtr = null;
    this.mode = '';
    const root = (this.root = el('div', 'tc hidden'));
    document.getElementById('ui').prepend(root);
    this.zone = root.appendChild(el('div', 'tzone'));
    this.stick = root.appendChild(el('div', 'stick', '<i></i><b>RUN</b>'));
    this.knob = this.stick.querySelector('i');
    this.foot = root.appendChild(el('div', 'tbtns tfoot'));
    this.drive = root.appendChild(el('div', 'tbtns tdrive'));
    this.b = {};
    for (const [id, d] of Object.entries(FOOT)) this.b[id] = this.button(this.foot, id, d);
    for (const [id, d] of Object.entries(DRIVE)) this.b[id] = this.button(this.drive, id, d);
    const top = root.appendChild(el('div', 'ttop'));
    this.view = this.button(top, 'view', ['KeyV', 'VIEW', 'tsm']);
    const pause = top.appendChild(el('div', 'tb b-pause tsm', '<span>II</span>'));
    pause.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!game.screens.isOpen) { game.audio.ui('open'); game.screens.pause(); } });
    // ability button of the HUD doubles as a touch button
    game.hud.abil.addEventListener('pointerdown', (e) => { if (!this.inp.touch) return; e.preventDefault(); e.stopPropagation(); this.inp.tap('KeyQ'); });
    this.zone.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('blur', () => this.cancelAll());
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  enable() {
    this.inp.touch = true;
    document.body.classList.add('touch');
    this.root.classList.remove('hidden');
    this.g.hud.touchChanged?.();
  }
  resize() {
    const s = Math.max(0.78, Math.min(1.2, Math.min(innerWidth / 900, innerHeight / 430)));
    this.ts = s;
    document.documentElement.style.setProperty('--ts', s.toFixed(3));
  }
  button(parent, id, [code, label, cls = '', toggle = false]) {
    const b = parent.appendChild(el('div', `tb b-${id} ${cls}`, `<span>${label}</span>`));
    b.dataset.code = code;
    const lbl = b.querySelector('span');
    const bt = { el: b, code, toggle, on: false, label, set(t) { if (t !== this.label) { this.label = t; lbl.textContent = t; } } };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!this.inp.locked) this.inp.lock();
      if (toggle) {
        bt.on = !bt.on;
        b.classList.toggle('on', bt.on);
        if (bt.on) this.inp.press(code); else this.inp.release(code);
        return;
      }
      this.ptrs.set(e.pointerId, { kind: 'btn', bt, x: e.clientX, y: e.clientY });
      b.classList.add('on');
      this.inp.press(code);
      navigator.vibrate?.(8);
    });
    return bt;
  }
  down(e) {
    if (e.pointerType === 'mouse' && !this.inp.touch) return;
    e.preventDefault();
    if (!this.inp.locked) this.inp.lock();
    const left = e.clientX < innerWidth * 0.42;
    if (left && this.joyPtr == null) {
      this.joyPtr = e.pointerId;
      this.ptrs.set(e.pointerId, { kind: 'joy', ox: e.clientX, oy: e.clientY });
      this.inp.joy.on = true; this.inp.joy.x = 0; this.inp.joy.y = 0;
      this.stick.classList.add('on');
      this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px';
      this.knob.style.transform = '';
    } else this.ptrs.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (p.kind === 'joy') {
      const R = 52 * this.ts;
      let dx = e.clientX - p.ox, dy = e.clientY - p.oy;
      const L = Math.hypot(dx, dy);
      // the stick follows a thumb that slides far past its edge
      if (L > R * 1.5) { const k = (L - R * 1.5) / L; p.ox += dx * k; p.oy += dy * k; dx = e.clientX - p.ox; dy = e.clientY - p.oy; this.stick.style.left = p.ox + 'px'; this.stick.style.top = p.oy + 'px'; }
      const c = Math.min(1, Math.hypot(dx, dy) / R);
      const a = Math.atan2(dy, dx);
      const v = c < 0.14 ? 0 : (c - 0.14) / 0.86;
      this.inp.joy.x = Math.cos(a) * v;
      this.inp.joy.y = -Math.sin(a) * v;
      this.knob.style.transform = `translate(${Math.cos(a) * c * R}px, ${Math.sin(a) * c * R}px)`;
      // push the stick all the way forward to run
      const run = this.mode === 'foot' && Math.hypot(dx, dy) > R * 1.12 && this.inp.joy.y > 0.6;
      if (run !== !!this.running) { this.running = run; if (run) this.inp.press('ShiftLeft'); else this.inp.release('ShiftLeft'); this.stick.classList.toggle('run', run); }
      return;
    }
    // look: the right thumb, also while it rests on a button
    const k = 1.35;
    this.inp.dx += (e.clientX - p.x) * k;
    this.inp.dy += (e.clientY - p.y) * k;
    p.x = e.clientX; p.y = e.clientY;
  }
  up(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    if (p.kind === 'joy') this.endJoy();
    else if (p.kind === 'btn') { p.bt.el.classList.remove('on'); this.inp.release(p.bt.code); }
  }
  endJoy() {
    this.joyPtr = null;
    this.inp.joy.on = false; this.inp.joy.x = 0; this.inp.joy.y = 0;
    this.stick.classList.remove('on', 'run');
    this.stick.style.left = this.stick.style.top = this.knob.style.transform = '';
    if (this.running) { this.running = false; this.inp.release('ShiftLeft'); }
  }
  // menus and cutscenes: let go of everything
  cancelAll() {
    for (const p of this.ptrs.values()) if (p.kind === 'btn') { p.bt.el.classList.remove('on'); this.inp.release(p.bt.code); }
    this.ptrs.clear();
    this.endJoy();
    for (const bt of Object.values(this.b)) if (bt.toggle && bt.on) { bt.on = false; bt.el.classList.remove('on'); this.inp.release(bt.code); }
  }
  update() {
    if (!this.inp.touch) return;
    const g = this.g, playing = g.mode === 'foot' || g.mode === 'drive';
    const mode = playing && this.inp.locked ? g.mode : '';
    if (mode !== this.mode) {
      if (!mode) this.cancelAll();
      this.mode = mode;
      this.root.dataset.mode = mode;
    }
    if (mode !== 'foot') return;
    const p = g.hud.cur, held = g.player.held;
    // the hand button says what it will do
    this.b.hand.set(held ? 'DROP' : p?.key === 'LMB' ? p.text.split(' ')[0].toUpperCase() : 'PUNCH');
    const use = !held && p?.key === 'E';
    this.b.use.el.classList.toggle('off', !use);
    if (use) this.b.use.set(p.hold ? 'PICK' : /^(Open|Close|Drive)$/.test(p.text) ? p.text.toUpperCase() : 'USE');
    this.b.throw.el.classList.toggle('off', !held);
    this.b.turn.el.classList.toggle('off', !held);
  }
}
