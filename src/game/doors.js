// Hinged doors (kinematic, lockable, pickable, smashable) and breakable window glass.
import * as THREE from 'three';
import { R, G, groups, quatY } from './physics.js';
import { ToyKit } from '../world/kit.js';
import { toyMaterial } from '../sculpt/toymat.js';

const doorGeoCache = new Map();
function doorGeometry(d) {
  const key = `${d.style}|${d.w.toFixed(2)}|${d.h.toFixed(2)}|${d.color}|${d.knob}`;
  if (doorGeoCache.has(key)) return doorGeoCache.get(key);
  const k = new ToyKit();
  const { w, h } = d, t = d.t;
  const cx = w / 2, cy = h / 2;
  const dark = new THREE.Color(d.color).multiplyScalar(0.82).getHex();
  if (d.style === 'glass') {
    const fr = 0xb8c0c8;
    k.tbox(fr, cx, h - 0.05, 0, w, 0.1, t, { r: 0.01, metal: 0.8, rough: 0.3 });
    k.tbox(fr, cx, 0.08, 0, w, 0.16, t, { r: 0.01, metal: 0.8, rough: 0.3 });
    k.tbox(fr, 0.05, cy, 0, 0.1, h, t, { r: 0.01, metal: 0.8, rough: 0.3 });
    k.tbox(fr, w - 0.05, cy, 0, 0.1, h, t, { r: 0.01, metal: 0.8, rough: 0.3 });
    for (const s of [-1, 1]) k.tbox(0xd8dce0, cx, 1.0, s * 0.06, w * 0.7, 0.05, 0.04, { r: 0.02, metal: 1, rough: 0.15 });
    k.tbox(0xffffff, cx, 1.5, 0.01, 0.4, 0.12, 0.004, { r: 0, emit: 0.2 });
  } else if (d.style === 'metal') {
    k.tbox(d.color, cx, cy, 0, w, h, t, { r: 0.015, metal: 0.5, rough: 0.4 });
    for (const s of [-1, 1]) k.tbox(0xc8ccd0, cx, 1.0, s * (t / 2 + 0.04), w * 0.7, 0.05, 0.05, { r: 0.02, metal: 1, rough: 0.2 });
    k.tbox(0xf2c24a, cx, h - 0.35, t / 2 + 0.002, 0.3, 0.14, 0.004, { r: 0 });
  } else {
    k.tbox(d.color, cx, cy, 0, w, h, t, { r: 0.02, rough: 0.45 });
    const rows = d.style === 'front' ? [[0.25, 0.75], [0.62, 0.92]] : [[0.12, 0.48], [0.55, 0.92]];
    for (const s of [-1, 1]) for (const [a, b] of rows) for (const c of [0.28, 0.72]) k.tbox(dark, w * c, h * (a + b) / 2, s * (t / 2), w * 0.34, h * (b - a) * 0.9, 0.02, { r: 0.01 });
    if (d.style === 'back') for (const s of [-1, 1]) k.tbox(0x9ad0e8, cx, h * 0.74, s * (t / 2 + 0.004), w * 0.5, h * 0.26, 0.006, { r: 0, rough: 0.05, emit: 0.15 });
    for (const s of [-1, 1]) {
      k.tsph(d.knob, w - 0.09, 1.0, s * (t / 2 + 0.05), 0.04, { metal: 1, rough: 0.25 });
      k.tcyl(d.knob, w - 0.09, 1.0, s * (t / 2 + 0.02), 0.022, 0.022, 0.05, { rx: Math.PI / 2, metal: 1, rough: 0.25 });
    }
    k.tbox(d.knob, w - 0.09, 1.12, t / 2 + 0.006, 0.05, 0.08, 0.01, { r: 0, metal: 1 });
  }
  const g = k.geometry();
  doorGeoCache.set(key, g);
  return g;
}
const glassDoorMat = new THREE.MeshStandardMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.1, depthWrite: false });

export class Door {
  constructor(sys, d) {
    Object.assign(this, d);
    this.sys = sys;
    this.angle = 0; this.target = 0; this.prevAngle = 0;
    this.pick = 0; this.broken = false;
    this.forever = d.id === 'closed' || !d.id && d.locked;
    this.pivot = new THREE.Group();
    this.pivot.position.copy(d.hinge);
    this.pivot.rotation.y = d.ry;
    const mesh = new THREE.Mesh(doorGeometry(d), toyMaterial({ rim: 0.35 }));
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.pivot.add(mesh);
    if (d.style === 'glass') {
      const gm = new THREE.Mesh(new THREE.BoxGeometry(d.w - 0.2, d.h - 0.26, 0.02), glassDoorMat);
      gm.position.set(d.w / 2, d.h / 2 + 0.03, 0);
      this.pivot.add(gm);
    }
    this.mesh = mesh;
    sys.scene.add(this.pivot);
    const w = sys.phys.world;
    this.body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(d.hinge.x, d.hinge.y, d.hinge.z).setRotation(quatY(d.ry)));
    this.col = w.createCollider(R.ColliderDesc.cuboid(d.w / 2, d.h / 2, Math.max(0.04, d.t / 2)).setTranslation(d.w / 2, d.h / 2, 0).setCollisionGroups(groups(G.DOOR, 0xffff)), this.body);
    sys.phys.colliderData.set(this.col.handle, { type: 'door', door: this });
    this.center = new THREE.Vector3(d.w / 2, d.h / 2, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), d.ry).add(d.hinge);
  }
  get open() { return Math.abs(this.target) > 0.1; }
  toggle(fromPos) {
    if (this.locked || this.broken) return false;
    if (this.open) this.target = 0;
    else {
      // swing away from whoever opens it
      let s = this.swing;
      if (fromPos) {
        const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.ry);
        const side = n.dot(new THREE.Vector3().subVectors(fromPos, this.center));
        s = side > 0 ? 1 : -1;
      }
      this.target = s * 1.75;
    }
    return true;
  }
  fixed(dt) {
    if (this.broken) return;
    this.prevAngle = this.angle;
    const d = this.target - this.angle;
    this.angle += Math.sign(d) * Math.min(Math.abs(d), dt * 3.2 * (0.35 + Math.min(1, Math.abs(d))));
    this.body.setNextKinematicRotation(quatY(this.ry + this.angle));
  }
  render() { if (!this.broken) this.pivot.rotation.y = this.ry + this.angle; }
  smash(dir, sys) {
    if (this.broken) return;
    this.broken = true; this.locked = false;
    const w = sys.phys.world;
    sys.phys.colliderData.delete(this.col.handle);
    w.removeRigidBody(this.body);
    // the door becomes a flying physics object
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.ry + this.angle);
    const c = new THREE.Vector3(this.w / 2, this.h / 2, 0).applyQuaternion(q).add(this.hinge);
    const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x, c.y, c.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinearDamping(0.4).setAngularDamping(0.6));
    w.createCollider(R.ColliderDesc.cuboid(this.w / 2, this.h / 2, 0.04).setMass(25).setCollisionGroups(groups(G.DEBRIS, G.STATIC | G.LOOT | G.VEH | G.DEBRIS)), b);
    b.applyImpulse({ x: dir.x * 200, y: 60, z: dir.z * 200 }, true);
    b.applyTorqueImpulse({ x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 40, z: (Math.random() - 0.5) * 30 }, true);
    // re-parent mesh around center
    this.pivot.position.copy(c); this.pivot.quaternion.copy(q); this.pivot.rotation.order = 'XYZ';
    this.mesh.position.set(-this.w / 2, -this.h / 2, 0);
    for (const ch of this.pivot.children) if (ch !== this.mesh) ch.position.set(0, 0.03, 0);
    sys.phys.sync(b, this.pivot);
    this.flyBody = b;
  }
}

export class DoorSystem {
  constructor(game, specs) {
    this.game = game; this.phys = game.phys; this.scene = game.scene;
    this.doors = specs.map((d) => new Door(this, d));
    this.byId = {};
    for (const d of this.doors) if (d.id) this.byId[d.id] = d;
  }
  fixed(dt) { for (const d of this.doors) d.fixed(dt); }
  render() { for (const d of this.doors) d.render(); }
  // NPCs open unlocked doors they walk into
  autoOpen(pos, radius = 1.1) {
    for (const d of this.doors) {
      if (d.open || d.broken || d.locked) continue;
      if (Math.abs(d.center.y - pos.y - 1) > 1.5) continue;
      const dx = d.center.x - pos.x, dz = d.center.z - pos.z;
      if (dx * dx + dz * dz < radius * radius) d.toggle(pos);
    }
  }
  // the player walks into an unlocked, closed door: push it open (returns the door, for the sound)
  bumpOpen(pos, dir, radius = 1.0) {
    const dl = Math.hypot(dir.x, dir.z);
    if (dl < 0.5) return null;
    for (const d of this.doors) {
      if (d.open || d.broken || d.locked) continue;
      if (Math.abs(d.center.y - pos.y - 1) > 1.5) continue;
      const dx = d.center.x - pos.x, dz = d.center.z - pos.z, dd = Math.hypot(dx, dz);
      if (dd > radius || (dx * dir.x + dz * dir.z) / (dd * dl + 1e-6) < 0.55) continue;
      d.toggle(pos);
      return d;
    }
    return null;
  }
  nearest(pos, maxD = 2.2) {
    let best = null, bd = maxD;
    for (const d of this.doors) { const dd = d.center.distanceTo(pos); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
}

// ---------------- glass ----------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
export class GlassSystem {
  constructor(game, panes) {
    this.game = game;
    this.panes = panes;
    const mat = new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.0, envMapIntensity: 2.2, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, panes.length));
    this.mesh.renderOrder = 3;
    this.mesh.frustumCulled = false;
    const w = game.phys.world;
    panes.forEach((p, i) => {
      p.i = i; p.broken = false;
      _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry);
      _m.compose(p.pos, _q, _s.set(p.w, p.h, 0.02));
      this.mesh.setMatrixAt(i, _m);
      p.col = w.createCollider(R.ColliderDesc.cuboid(p.w / 2, p.h / 2, 0.03).setTranslation(p.pos.x, p.pos.y, p.pos.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setCollisionGroups(groups(G.GLASS, 0xffff)).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS));
      game.phys.colliderData.set(p.col.handle, { type: 'glass', pane: p });
      p.normal = new THREE.Vector3(0, 0, 1).applyQuaternion(_q);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    game.scene.add(this.mesh);
  }
  break(p, dir) {
    if (p.broken) return;
    p.broken = true;
    this.mesh.setMatrixAt(p.i, _m.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.game.phys.remove(p.col);
    this.game.fx.glass(p.pos, Math.round(18 + p.w * p.h * 14), dir);
    this.game.onGlassBroken?.(p);
  }
}
