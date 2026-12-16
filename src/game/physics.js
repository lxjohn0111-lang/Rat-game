// Rapier physics wrapper with fixed timestep (consistent on 60/144/165 Hz displays)
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export let R = null;
export async function initPhysics() { await RAPIER.init(); R = RAPIER; return R; }

// collision groups
export const G = { STATIC: 1, LOOT: 2, CHAR: 4, VEH: 8, GLASS: 16, DEBRIS: 32, NPC: 64, DOOR: 128 };
export const groups = (member, filter) => ((member & 0xffff) << 16) | (filter & 0xffff);
export const ALL = 0xffff;


export class Physics {
  constructor() {
    this.world = new R.World({ x: 0, y: -18, z: 0 });
    this.world.timestep = 1 / 60;
    this.acc = 0;
    this.alpha = 0;
    this.bodies = new Set(); // synced bodies: {body, obj, prev, cur}
    this.colliderData = new Map(); // collider handle -> userData
    this.eventQueue = new R.EventQueue(true);
    this.onStep = [];
  }
  step(dt, fixedFn) {
    this.acc += Math.min(dt, 0.1);
    let n = 0;
    while (this.acc >= this.world.timestep && n < 5) {
      for (const s of this.bodies) { s.prevP.copy(s.curP); s.prevQ.copy(s.curQ); }
      fixedFn && fixedFn(this.world.timestep);
      this.world.step(this.eventQueue);
      for (const s of this.bodies) {
        const t = s.body.translation(), r = s.body.rotation();
        s.curP.set(t.x, t.y, t.z); s.curQ.set(r.x, r.y, r.z, r.w);
      }
      for (const f of this.onStep) f(this.world.timestep);
      this.acc -= this.world.timestep;
      n++;
    }
    if (n === 5) this.acc = 0;
    this.alpha = this.acc / this.world.timestep;
    // interpolate visuals
    for (const s of this.bodies) {
      if (!s.obj || s.body.isSleeping?.() && s.slept) continue;
      s.obj.position.lerpVectors(s.prevP, s.curP, this.alpha);
      s.obj.quaternion.slerpQuaternions(s.prevQ, s.curQ, this.alpha);
    }
  }
  sync(body, obj) {
    const t = body.translation(), r = body.rotation();
    const s = { body, obj, prevP: new THREE.Vector3(t.x, t.y, t.z), curP: new THREE.Vector3(t.x, t.y, t.z), prevQ: new THREE.Quaternion(r.x, r.y, r.z, r.w), curQ: new THREE.Quaternion(r.x, r.y, r.z, r.w) };
    this.bodies.add(s);
    body.userData = body.userData || {};
    body.userData.sync = s;
    return s;
  }
  unsync(body) { if (body.userData?.sync) this.bodies.delete(body.userData.sync); }
  teleportSync(body) {
    const s = body.userData?.sync; if (!s) return;
    const t = body.translation(), r = body.rotation();
    s.prevP.set(t.x, t.y, t.z); s.curP.copy(s.prevP); s.prevQ.set(r.x, r.y, r.z, r.w); s.curQ.copy(s.prevQ);
  }
  addStaticBox(cx, cy, cz, hx, hy, hz, rotY = 0, data = null, grp = G.STATIC) {
    const desc = R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz).setCollisionGroups(groups(grp, ALL)).setFriction(0.7);
    if (rotY) desc.setRotation(quatY(rotY));
    const c = this.world.createCollider(desc);
    if (data) this.colliderData.set(c.handle, data);
    return c;
  }
  addStaticCyl(cx, cy, cz, hh, r, data = null) {
    const c = this.world.createCollider(R.ColliderDesc.cylinder(hh, r).setTranslation(cx, cy, cz).setCollisionGroups(groups(G.STATIC, ALL)));
    if (data) this.colliderData.set(c.handle, data);
    return c;
  }
  addStaticTrimesh(vertices, indices) {
    return this.world.createCollider(R.ColliderDesc.trimesh(vertices, indices).setCollisionGroups(groups(G.STATIC, ALL)));
  }
  remove(c) { if (c) { this.colliderData.delete(c.handle); this.world.removeCollider(c, true); } }
  removeBody(b) { if (b) { this.unsync(b); this.world.removeRigidBody(b); } }
  data(c) { return c ? this.colliderData.get(c.handle) : null; }
  // raycast returning {toi, collider, point, normal}
  ray(o, d, max, filterGroups = groups(ALL, G.STATIC | G.LOOT | G.VEH | G.GLASS | G.NPC | G.DOOR), excludeBody = null, pred = null) {
    const ray = new R.Ray(o, d);
    const hit = this.world.castRayAndGetNormal(ray, max, true, undefined, filterGroups, undefined, excludeBody, pred);
    if (!hit) return null;
    return { toi: hit.timeOfImpact ?? hit.toi, collider: hit.collider, normal: hit.normal, point: { x: o.x + d.x * (hit.timeOfImpact ?? hit.toi), y: o.y + d.y * (hit.timeOfImpact ?? hit.toi), z: o.z + d.z * (hit.timeOfImpact ?? hit.toi) } };
  }
  los(a, b, filter = groups(ALL, G.STATIC | G.DOOR | G.VEH)) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const L = Math.hypot(d.x, d.y, d.z);
    if (L < 1e-4) return true;
    d.x /= L; d.y /= L; d.z /= L;
    const h = this.ray(a, d, L, filter);
    return !h;
  }
}
export function quatY(a) { return { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }; }
