// A physical character: skinned rig + kinematic capsule driven by Rapier's character controller.
import * as THREE from 'three';
import { R, G, groups } from './physics.js';
import { CharacterRig } from '../models/characters.js';

const _w = new THREE.Vector3(), _d = new THREE.Vector3();
export const MOVE_FILTER = G.STATIC | G.LOOT | G.VEH | G.GLASS | G.DOOR;

let KCC = null;
export function kcc(world) {
  if (KCC) return KCC;
  KCC = world.createCharacterController(0.02);
  KCC.setUp({ x: 0, y: 1, z: 0 });
  KCC.enableAutostep(0.36, 0.05, false);
  KCC.enableSnapToGround(0.35);
  KCC.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
  KCC.setMinSlopeSlideAngle((65 * Math.PI) / 180);
  KCC.setApplyImpulsesToDynamicBodies(true);
  KCC.setCharacterMass(60);
  KCC.setSlideEnabled(true);
  return KCC;
}

export class Actor {
  constructor(game, look, opts = {}) {
    this.game = game;
    this.look = look;
    this.kind = opts.kind ?? 'crew';
    this.rig = new CharacterRig(look);
    this.h = this.rig.height;
    this.r = THREE.MathUtils.clamp(this.h * 0.19, 0.22, 0.3);
    this.hh = Math.max(0.1, this.h / 2 - this.r);
    this.pos = new THREE.Vector3();
    this.prev = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.yawVis = 0;
    this.grounded = true;
    this.anim = {};
    this.active = true;
    this.stun = 0;
    this.extForce = new THREE.Vector3();
    const w = game.phys.world;
    this.body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    this.col = w.createCollider(R.ColliderDesc.capsule(this.hh, this.r).setTranslation(0, this.h / 2, 0).setCollisionGroups(groups(opts.npc ? G.NPC : G.CHAR, G.STATIC | G.LOOT | G.VEH | G.GLASS | G.DOOR)), this.body);
    game.phys.colliderData.set(this.col.handle, { type: 'actor', actor: this });
    game.scene.add(this.rig.root);
    this.path = null; this.pathI = 0; this.repath = 0;
  }
  get eye() { return this.rig.meta.eyeY; }
  place(p, yaw = this.yaw) {
    this.pos.copy(p); this.prev.copy(p); this.vel.set(0, 0, 0);
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
    this.yaw = this.yawVis = yaw;
    this.rig.root.position.copy(p);
    this.rig.root.rotation.y = yaw;
  }
  setEnabled(on) {
    this.active = on;
    this.col.setEnabled(on);
    this.rig.root.visible = on;
  }
  // fixed-step movement; wish = desired horizontal velocity
  step(dt, wish, o = {}) {
    if (!this.active) return;
    const accel = this.grounded ? (o.accel ?? 38) : (o.airAccel ?? 9);
    _d.set(wish.x - this.vel.x, 0, wish.z - this.vel.z);
    const L = _d.length(), mx = accel * dt;
    if (L > mx) _d.multiplyScalar(mx / L);
    this.vel.x += _d.x; this.vel.z += _d.z;
    this.vel.x += this.extForce.x * dt; this.vel.z += this.extForce.z * dt;
    this.extForce.multiplyScalar(Math.exp(-dt * 8));
    if (this.grounded && this.vel.y <= 0) this.vel.y = -0.3; // a light push keeps contact; snap-to-ground does the rest
    else this.vel.y -= 18 * dt;
    if (o.jump && this.grounded) { this.vel.y = o.jumpV ?? 6.2; this.grounded = false; }
    if (o.fly) this.vel.y = o.fly;
    const k = kcc(this.game.phys.world);
    _w.set(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    k.computeColliderMovement(this.col, _w, R.QueryFilterFlags.EXCLUDE_SENSORS, groups(0xffff, o.filter ?? MOVE_FILTER), o.pred);
    const m = k.computedMovement();
    this.prev.copy(this.pos);
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z;
    if (this.pos.y < -5) { this.pos.y = 2; this.vel.y = 0; }
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    const wasG = this.grounded;
    this.grounded = k.computedGrounded();
    if (this.grounded && !wasG && this.vel.y < -7) this.landed = -this.vel.y;
    // lose velocity into walls only: curb and step edges must not stall the walk, or the step-up never gets going
    let wall = false;
    for (let i = 0, n = k.numComputedCollisions(); i < n && !wall; i++) { const c = k.computedCollision(i); if (c && Math.abs(c.normal1.y) < 0.35) wall = true; }
    if (dt > 0 && wall) {
      const ax = m.x / dt, az = m.z / dt;
      if (Math.abs(ax) < Math.abs(this.vel.x) - 0.05) this.vel.x = ax;
      if (Math.abs(az) < Math.abs(this.vel.z) - 0.05) this.vel.z = az;
    }
    if (dt > 0) {
      if (m.y > _w.y + 1e-3 && this.vel.y > 0 && !this.grounded) { /* rising */ }
      if (!this.grounded && Math.abs(m.y - _w.y) > 1e-3 && this.vel.y > 0) this.vel.y = 0; // head bump
    }
  }
  hspeed() { return Math.hypot(this.vel.x, this.vel.z); }
  faceTowards(dx, dz, dt, rate = 10) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    const target = Math.atan2(dx, dz);
    let d = target - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }
  // visuals (interpolated)
  render(alpha, dt, anim) {
    const root = this.rig.root;
    root.position.lerpVectors(this.prev, this.pos, alpha);
    let d = this.yaw - this.yawVis;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yawVis += d * Math.min(1, dt * 14);
    root.rotation.y = this.yawVis;
    this.rig.update(dt, anim ?? this.anim);
  }
  dispose() {
    const w = this.game.phys.world;
    this.game.phys.colliderData.delete(this.col.handle);
    w.removeRigidBody(this.body);
    this.rig.root.parent?.remove(this.rig.root);
  }
}

// simple grid navigation for NPCs inside a site
export class NavGrid {
  constructor(phys, cx, cz, half, cell = 0.45, floorGuess = 0.2) {
    this.cx = cx; this.cz = cz; this.half = half; this.cell = cell;
    this.n = Math.ceil((half * 2) / cell);
    this.walk = new Uint8Array(this.n * this.n);
    this.fy = new Float32Array(this.n * this.n);
    const w = phys.world;
    const shape = new R.Cuboid(0.2, 0.45, 0.2);
    const rot = { x: 0, y: 0, z: 0, w: 1 };
    const grp = groups(0xffff, G.STATIC | G.VEH);
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const x = this.x0 + i * cell, z = this.z0 + j * cell;
      const hit = w.castRay(new R.Ray({ x, y: 2.8, z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, grp);
      let fy = 0;
      if (hit) fy = 2.8 - (hit.timeOfImpact ?? hit.toi);
      const idx = j * this.n + i;
      this.fy[idx] = fy;
      if (fy > 1.1) continue;
      let blocked = false;
      w.intersectionsWithShape({ x, y: fy + 0.65, z }, rot, shape, () => { blocked = true; return false; }, undefined, grp);
      this.walk[idx] = blocked ? 0 : 1;
    }
  }
  get x0() { return this.cx - this.half; }
  get z0() { return this.cz - this.half; }
  idx(x, z) {
    const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }
  nearestWalk(id) {
    if (id < 0) return -1;
    if (this.walk[id]) return id;
    const n = this.n, i0 = id % n, j0 = (id / n) | 0;
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      if (this.walk[j * n + i]) return j * n + i;
    }
    return -1;
  }
  path(from, to, maxIter = 6000) {
    const s = this.nearestWalk(this.idx(from.x, from.z)), t = this.nearestWalk(this.idx(to.x, to.z));
    if (s < 0 || t < 0) return null;
    const n = this.n;
    const g = new Float32Array(n * n).fill(1e9), came = new Int32Array(n * n).fill(-1);
    const open = [s]; g[s] = 0;
    const tx = t % n, tz = (t / n) | 0;
    const hfn = (id) => Math.hypot((id % n) - tx, ((id / n) | 0) - tz);
    const f = new Map([[s, hfn(s)]]);
    let it = 0;
    while (open.length && it++ < maxIter) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (f.get(open[k]) < f.get(open[bi])) bi = k;
      const c = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (c === t) break;
      const ci = c % n, cj = (c / n) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const id = j * n + i;
        if (!this.walk[id]) continue;
        if (di && dj && (!this.walk[cj * n + i] || !this.walk[j * n + ci])) continue;
        const ng = g[c] + (di && dj ? 1.414 : 1);
        if (ng < g[id]) { g[id] = ng; came[id] = c; if (!f.has(id) || !open.includes(id)) open.push(id); f.set(id, ng + hfn(id)); }
      }
    }
    if (came[t] < 0 && t !== s) return null;
    const pts = [];
    for (let c = t; c >= 0 && c !== s; c = came[c]) pts.push(new THREE.Vector3(this.x0 + (c % n) * this.cell, this.fy[c], this.z0 + ((c / n) | 0) * this.cell));
    pts.reverse();
    // string pulling (skip points with direct grid line of sight)
    const out = [];
    let a = new THREE.Vector3(from.x, from.y, from.z);
    for (let k = 0; k < pts.length; k++) {
      const nxt = pts[k + 1];
      if (nxt && this.lineWalk(a, nxt)) continue;
      out.push(pts[k]); a = pts[k];
    }
    return out;
  }
  lineWalk(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.ceil(d / (this.cell * 0.5));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const id = this.idx(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      if (id < 0 || !this.walk[id]) return false;
    }
    return true;
  }
}
