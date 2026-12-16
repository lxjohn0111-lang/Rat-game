// Loot bodies: physics, fragility damage from impacts, breaking, packing into boxes.
import * as THREE from 'three';
import { R, G, groups, quatY } from './physics.js';
import { ITEMS, itemGeometry, packedBoxGeometry } from './items.js';
import { toyMaterial } from '../sculpt/toymat.js';

const _v = new THREE.Vector3();
export const HL_MAT = () => toyMaterial({ hl: true });

export class LootManager {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.byCol = new Map();
    this.t = 0;
  }
  spawn(id, pos, ry = 0, o = {}) {
    const def = ITEMS[id];
    if (!def) return null;
    const geo = itemGeometry(id);
    if (!geo) { console.warn('no geometry for', id); return null; }
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const size = new THREE.Vector3().subVectors(bb.max, bb.min);
    const ctr = new THREE.Vector3().addVectors(bb.max, bb.min).multiplyScalar(0.5);
    const w = this.game.phys.world;
    const y = pos.y - bb.min.y + 0.01;
    const q = quatY(ry);
    const bd = R.RigidBodyDesc.dynamic().setTranslation(pos.x, y, pos.z).setRotation(q).setLinearDamping(0.15).setAngularDamping(0.35).setCcdEnabled(def.mass < 6);
    const body = w.createRigidBody(bd);
    let cd;
    if (def.shape === 'ball') cd = R.ColliderDesc.ball(Math.max(size.x, size.y, size.z) / 2);
    else cd = R.ColliderDesc.cuboid(Math.max(0.02, size.x * 0.47), Math.max(0.02, size.y * 0.49), Math.max(0.02, size.z * 0.47));
    cd.setTranslation(ctr.x, ctr.y, ctr.z).setMass(def.mass).setFriction(0.85).setRestitution(0.08)
      .setCollisionGroups(groups(G.LOOT, 0xffff)).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
    const col = w.createCollider(cd, body);
    const obj = new THREE.Group();
    const mesh = new THREE.Mesh(geo, toyMaterial());
    mesh.castShadow = true; mesh.receiveShadow = true;
    obj.add(mesh);
    this.game.scene.add(obj);
    this.game.phys.sync(body, obj);
    const it = {
      id, def, body, col, obj, mesh, size, ctr,
      integrity: 1, fragile: def.fragile, packed: false,
      value: Math.round((def.value * (o.mult ?? 1) * (0.92 + Math.random() * 0.16)) / 10) * 10,
      mass: def.mass, tags: def.tags, held: null, prevV: new THREE.Vector3(), site: o.site, job: o.job, alive: true,
      born: this.t, hitCd: 0, inTruck: false, delivered: false, objective: !!o.objective, secret: false,
    };
    this.game.phys.colliderData.set(col.handle, { type: 'loot', item: it });
    this.items.push(it);
    this.byCol.set(col.handle, it);
    return it;
  }
  get(handle) { return this.byCol.get(handle); }
  pos(it, out = new THREE.Vector3()) { const t = it.body.translation(); return out.set(t.x, t.y, t.z); }
  centerPos(it, out = new THREE.Vector3()) {
    const t = it.body.translation(), r = it.body.rotation();
    return out.copy(it.ctr).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w)).add(_v.set(t.x, t.y, t.z));
  }
  fixedAfter(dt) {
    this.t += dt;
    const springs = this.game.state?.upgrades?.springs ?? 0;
    for (const it of this.items) {
      if (!it.alive) continue;
      const v = it.body.linvel();
      _v.set(v.x, v.y, v.z);
      const dv = _v.distanceTo(it.prevV);
      it.prevV.copy(_v);
      it.hitCd -= dt;
      if (this.t - it.born < 1.2) continue; // settling after spawn
      let th = it.held ? 9 : 3.4;
      if (it.inTruck) th += 1.2 + springs * 1.0;
      if (dv > th && it.hitCd <= 0) {
        it.hitCd = 0.12;
        const dmg = (dv - th) * 0.2 * it.fragile * (it.packed ? 0 : 1);
        const p = this.centerPos(it);
        this.game.onLootImpact?.(it, dv, p);
        if (dmg > 0.01) {
          it.integrity -= dmg;
          this.game.onLootDamaged?.(it, dmg, p);
          if (it.integrity <= 0) this.breakItem(it, p);
        }
      }
      // fell out of the world
      if (it.body.translation().y < -8) this.remove(it);
    }
  }
  breakItem(it, p) {
    if (!it.alive) return;
    const cols = [];
    const ca = it.mesh.geometry.attributes.color;
    for (let i = 0; i < 6; i++) { const k = Math.floor(Math.random() * ca.count); cols.push(new THREE.Color(ca.getX(k), ca.getY(k), ca.getZ(k)).convertLinearToSRGB().getHex()); }
    this.game.fx.debrisBurst(p, cols, 18 + Math.min(30, Math.round(it.mass)), p.y - it.size.y * 0.5, 0.03 + Math.min(0.08, it.size.length() * 0.03));
    this.game.onLootBroken?.(it, p);
    this.remove(it);
  }
  remove(it) {
    if (!it.alive) return;
    it.alive = false;
    if (it.held) this.game.onLootRemovedWhileHeld?.(it);
    this.game.phys.colliderData.delete(it.col.handle);
    this.byCol.delete(it.col.handle);
    this.game.phys.removeBody(it.body);
    it.obj.parent?.remove(it.obj);
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }
  clear(pred = () => true) { for (const it of [...this.items]) if (pred(it)) this.remove(it); }
  pack(it) {
    if (it.packed || !it.alive) return false;
    it.packed = true;
    it.fragile = 0;
    const s = it.size;
    const H = Math.max(0.2, s.y + 0.04);
    const g = packedBoxGeometry(Math.max(0.25, s.x + 0.06), H, Math.max(0.25, s.z + 0.06));
    it.mesh.geometry = g;
    it.mesh.position.set(it.ctr.x, it.ctr.y - H / 2, it.ctr.z);
    this.game.fx.dust(this.centerPos(it), 6, 0xd8b07a, 0.4);
    return true;
  }
  setHighlight(it, on) { if (it?.alive) it.mesh.material = on ? HL_MAT() : toyMaterial(); }
  worth(it) { return Math.max(0, Math.round((it.value * (0.25 + 0.75 * Math.max(0, it.integrity))) / 10) * 10); }
}
