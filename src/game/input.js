// Keyboard (physical key codes, so AZERTY/QWERTZ work) + mouse with pointer lock
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.hits = new Set();
    this.ups = new Set();
    this.mb = [false, false, false];
    this.mhit = [false, false, false];
    this.mup = [false, false, false];
    this.dx = 0; this.dy = 0; this.wheel = 0;
    this.locked = false;
    this.enabled = true;
    this.sens = 1;
    this.anyKeyCb = null;
    const block = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']);
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (block.has(e.code)) e.preventDefault();
      if (e.ctrlKey && (e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'KeyD')) e.preventDefault();
      if (!this.keys.has(e.code)) this.hits.add(e.code);
      this.keys.add(e.code);
      this.anyKeyCb && this.anyKeyCb(e);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); this.ups.add(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mb = [false, false, false]; });
    canvas.addEventListener('mousedown', (e) => {
      this.mb[e.button] = true; this.mhit[e.button] = true;
      if ((!this.locked || this.pseudo) && this.wantLock) this.lock();
    });
    document.documentElement.addEventListener('mouseleave', () => { this.mx = -1; });
    // Esc leaves the fallback look mode (real pointer lock handles Esc itself)
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.pseudo) this.unlock(); });
    document.addEventListener('pointerlockerror', () => this.lockFailed());
    window.addEventListener('mouseup', (e) => { if (this.mb[e.button]) this.mup[e.button] = true; this.mb[e.button] = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.mx = -1; this.my = -1;
    window.addEventListener('mousemove', (e) => {
      this.mx = e.clientX; this.my = e.clientY;
      if (!this.locked) return;
      const mx = e.movementX || 0, my = e.movementY || 0;
      // guard against browser pointer-lock spikes
      if (Math.abs(mx) > 400 || Math.abs(my) > 400) return;
      this.dx += mx; this.dy += my;
    });
    window.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.pseudo = false;
      this.onLockChange && this.onLockChange(this.locked);
    });
    this.wantLock = true;
  }
  lock() {
    const c = this.canvas, fail = () => this.lockFailed();
    const plain = () => { try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(fail); } catch (e) { fail(); } };
    try { const p = c.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(plain); } catch (e) { plain(); }
  }
  // Pointer lock refused (sandboxed frames, some browsers): free mouse look + turning at the screen edges
  lockFailed() {
    setTimeout(() => {
      if (document.pointerLockElement || this.pseudo || !this.wantLock) return;
      this.pseudo = true; this.locked = true;
      this.onLockChange && this.onLockChange(true);
    }, 60);
  }
  edgeTurn(dt) {
    if (!this.pseudo || this.mx < 0) return;
    const W = innerWidth, e = 0.12;
    const fx = this.mx < W * e ? -(1 - this.mx / (W * e)) : this.mx > W * (1 - e) ? (this.mx - W * (1 - e)) / (W * e) : 0;
    this.dx += fx * 700 * dt;
  }
  unlock() {
    if (this.pseudo) { this.pseudo = false; this.locked = false; this.onLockChange && this.onLockChange(false); return; }
    if (document.pointerLockElement) document.exitPointerLock();
  }
  down(c) { return this.enabled && this.keys.has(c); }
  hit(c) { return this.enabled && this.hits.has(c); }
  up(c) { return this.enabled && this.ups.has(c); }
  mdown(b) { return this.enabled && this.mb[b]; }
  mhitB(b) { return this.enabled && this.mhit[b]; }
  mupB(b) { return this.enabled && this.mup[b]; }
  axis(neg, pos) { return (this.down(pos) ? 1 : 0) - (this.down(neg) ? 1 : 0); }
  moveX() { return this.axis('KeyA', 'KeyD') || this.axis('ArrowLeft', 'ArrowRight'); }
  moveZ() { return this.axis('KeyS', 'KeyW') || this.axis('ArrowDown', 'ArrowUp'); }
  endFrame() {
    this.hits.clear(); this.ups.clear();
    this.mhit = [false, false, false]; this.mup = [false, false, false];
    this.dx = 0; this.dy = 0; this.wheel = 0;
  }
}
