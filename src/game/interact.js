// Proximity "stations" you can use with E: lineup board, workbench, wardrobe, pay phone, debt board...
import * as THREE from 'three';

const _d = new THREE.Vector3();
export class Interactables {
  constructor(game) { this.game = game; this.list = []; }
  add(st) { this.list.push({ r: 1.7, ...st }); return st; }
  remove(st) { const i = this.list.indexOf(st); if (i >= 0) this.list.splice(i, 1); }
  find(pos, dir, eye) {
    let best = null, bs = -1;
    for (const st of this.list) {
      if (st.cond && !st.cond()) continue;
      const dx = st.p.x - pos.x, dz = st.p.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > st.r || Math.abs(st.p.y - pos.y) > 1.6) continue;
      const look = st.look ?? st.p;
      _d.set(look.x - eye.x, 0, look.z - eye.z).normalize();
      const dot = _d.x * dir.x + _d.z * dir.z;
      if (dot < 0.25) continue;
      const s = dot - dist * 0.1;
      if (s > bs) { bs = s; best = st; }
    }
    if (best && typeof best.labelFn === 'function') best.label = best.labelFn();
    return best;
  }
}
