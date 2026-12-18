// The getaway truck: procedural toy model, Rapier ray-cast vehicle physics, chase camera, seats for the crew.
import * as THREE from 'three';
import { R, G, groups, ALL, quatY } from './physics.js';
import { ToyKit } from '../world/kit.js';
import { toyMaterial } from '../sculpt/toymat.js';
import { TRUCKS } from './data.js';

const OY = 0.75; // body origin height above ground at rest
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

function dims(level) {
  const T = TRUCKS[level];
  const W = T.bedW, hoodL = 1.15, front = 0.2;
  const total = front + hoodL + T.cabL + 0.12 + T.bedL + 0.15;
  const zf = total / 2; // front of truck
  const hoodZ0 = zf - front - hoodL, cabZ1 = hoodZ0, cabZ0 = cabZ1 - T.cabL, bedZ1 = cabZ0 - 0.12, bedZ0 = bedZ1 - T.bedL;
  const wr = level >= 2 ? 0.5 : 0.44;
  return { T, W, total, zf, hoodZ0, cabZ0, cabZ1, bedZ0, bedZ1, wr, axF: zf - front - 0.65, axR: bedZ0 + Math.min(1.1, T.bedL * 0.32), floorY: 1.0 };
}

function truckGeometry(level, color) {
  const D = dims(level), T = D.T;
  const k = new ToyKit();
  const W = D.W;
  const gold = T.gold;
  const paint = gold ? 0xf3c33f : color;
  const pm = gold ? { metal: 1, rough: 0.2 } : { metal: 0.35, rough: 0.28 };
  const dark = 0x22222a, chrome = 0xdfe4ea;
  const y = (v) => v - OY;
  // chassis rails + under body
  k.tbox(dark, 0, y(0.62), 0, W - 0.3, 0.22, D.total - 0.3, { r: 0.04 });
  // front bumper + grille
  k.tbox(chrome, 0, y(0.62), D.zf - 0.08, W + 0.06, 0.2, 0.16, { r: 0.07, metal: 1, rough: 0.18 });
  k.tbox(chrome, 0, y(0.95), D.zf - 0.18, W - 0.5, 0.38, 0.08, { r: 0.04, metal: 1, rough: 0.2 });
  for (let i = 0; i < 5; i++) k.tbox(dark, 0, y(0.82 + i * 0.065), D.zf - 0.14, W - 0.6, 0.03, 0.04, { r: 0 });
  // hood + fenders
  k.tbox(paint, 0, y(0.98), (D.zf - 0.2 + D.hoodZ0) / 2, W, 0.42, D.zf - 0.2 - D.hoodZ0, { r: 0.12, seg: 3, ...pm });
  k.tbox(paint, 0, y(1.2), (D.zf - 0.25 + D.hoodZ0) / 2 - 0.05, W - 0.25, 0.08, D.zf - 0.35 - D.hoodZ0, { r: 0.04, ...pm });
  for (const s of [-1, 1]) {
    k.tbox(paint, s * (W / 2 - 0.02), y(0.86), D.axF, 0.22, 0.34, 1.15, { r: 0.1, ...pm });
    k.tsph(0xfff6d8, s * (W / 2 - 0.28), y(1.0), D.zf - 0.2, 0.13, { sz: 0.45, emit: 2.2 });
    k.ttorus(chrome, s * (W / 2 - 0.28), y(1.0), D.zf - 0.19, 0.13, 0.025, { metal: 1 });
    k.tbox(0xff9a20, s * (W / 2 - 0.08), y(0.82), D.zf - 0.12, 0.12, 0.07, 0.05, { r: 0.02, emit: 1.2 });
  }
  // cab
  const cabH = 1.12, cabY = 1.18;
  k.tbox(paint, 0, y(cabY + cabH / 2), (D.cabZ0 + D.cabZ1) / 2, W - 0.04, cabH, D.cabZ1 - D.cabZ0, { r: 0.14, seg: 3, ...pm });
  k.tbox(paint, 0, y(cabY + cabH + 0.04), (D.cabZ0 + D.cabZ1) / 2 - 0.05, W - 0.2, 0.1, D.cabZ1 - D.cabZ0 - 0.3, { r: 0.05, ...pm });
  // windows (dark glass)
  const glass = { rough: 0.05, metal: 0.6 };
  k.tbox(0x1e2838, 0, y(cabY + cabH * 0.66), D.cabZ1 - 0.02, W - 0.3, cabH * 0.5, 0.06, { r: 0.03, ...glass, rx: -0.18 });
  k.tbox(0x1e2838, 0, y(cabY + cabH * 0.66), D.cabZ0 + 0.02, W - 0.4, cabH * 0.38, 0.06, { r: 0.03, ...glass });
  for (const s of [-1, 1]) k.tbox(0x1e2838, s * (W / 2 - 0.01), y(cabY + cabH * 0.66), (D.cabZ0 + D.cabZ1) / 2 + 0.05, 0.06, cabH * 0.44, D.cabZ1 - D.cabZ0 - 0.4, { r: 0.03, ...glass });
  for (const s of [-1, 1]) {
    k.tbox(chrome, s * (W / 2 + 0.03), y(cabY + 0.5), D.cabZ1 - 0.5, 0.04, 0.04, 0.16, { r: 0.01, metal: 1 });
    k.tbox(dark, s * (W / 2 + 0.12), y(cabY + cabH * 0.7), D.cabZ1 - 0.05, 0.16, 0.18, 0.06, { r: 0.03 });
    k.tbox(chrome, s * (W / 2 + 0.12), y(cabY + cabH * 0.7), D.cabZ1 - 0.02, 0.13, 0.15, 0.02, { r: 0.02, metal: 1, rough: 0.05 });
    k.tbox(dark, s * (W / 2 - 0.02), y(cabY + 0.55), (D.cabZ0 + D.cabZ1) / 2 + 0.05, 0.03, 0.02, D.cabZ1 - D.cabZ0 - 0.35, { r: 0 });
  }
  // steering wheel + seats visible through windows
  k.ttorus(dark, 0.38, y(1.55), D.cabZ1 - 0.45, 0.16, 0.025, { rx: -1.1 });
  k.tbox(0x5a3a2a, 0, y(1.38), D.cabZ0 + 0.35, W - 0.4, 0.5, 0.18, { r: 0.06 });
  if (level >= 1) k.tbox(0xf4f0e6, 0, y(cabY + cabH + 0.2), (D.cabZ0 + D.cabZ1) / 2, 0.9, 0.12, 0.25, { r: 0.05, emit: 0.6 });
  // bed
  const fy = D.floorY, sh = T.side;
  k.tbox(level === 0 ? 0x6a5a4a : 0x8a6a4a, 0, y(fy - 0.05), (D.bedZ0 + D.bedZ1) / 2, W - 0.06, 0.1, D.bedZ1 - D.bedZ0, { r: 0.02, rough: 0.7 });
  for (let i = 0; i < Math.floor((W - 0.2) / 0.22); i++) k.tbox(0x5a4a3a, -W / 2 + 0.2 + i * 0.22, y(fy + 0.005), (D.bedZ0 + D.bedZ1) / 2, 0.04, 0.012, D.bedZ1 - D.bedZ0 - 0.1, { r: 0 });
  const sideC = level === 1 ? 0x8a6a4a : paint;
  const sideM = level === 1 ? { rough: 0.7 } : pm;
  for (const s of [-1, 1]) {
    k.tbox(sideC, s * (W / 2 - 0.04), y(fy + sh / 2), (D.bedZ0 + D.bedZ1) / 2, 0.08, sh, D.bedZ1 - D.bedZ0, { r: 0.03, ...sideM });
    k.tbox(chrome, s * (W / 2 - 0.04), y(fy + sh + 0.02), (D.bedZ0 + D.bedZ1) / 2, 0.1, 0.04, D.bedZ1 - D.bedZ0, { r: 0.015, metal: 1, rough: 0.25 });
    k.tbox(paint, s * (W / 2 - 0.02), y(0.86), D.axR, 0.22, 0.34, 1.15, { r: 0.1, ...pm });
    if (level === 1) for (let i = 0; i < 4; i++) k.tbox(dark, s * (W / 2 - 0.02), y(fy + sh / 2), D.bedZ0 + 0.2 + i * ((D.bedZ1 - D.bedZ0 - 0.4) / 3), 0.1, sh, 0.06, { r: 0.01 });
  }
  k.tbox(sideC, 0, y(fy + sh / 2 + 0.1), D.bedZ1 - 0.04, W - 0.06, sh + 0.2, 0.08, { r: 0.03, ...sideM });
  k.tbox(sideC, 0, y(fy + sh / 2), D.bedZ0 + 0.04, W - 0.06, sh, 0.08, { r: 0.03, ...sideM });
  // rear bumper + lights
  k.tbox(chrome, 0, y(0.66), D.bedZ0 - 0.1, W, 0.16, 0.14, { r: 0.06, metal: 1, rough: 0.2 });
  for (const s of [-1, 1]) k.tbox(0xe01818, s * (W / 2 - 0.18), y(fy - 0.12), D.bedZ0 - 0.02, 0.2, 0.14, 0.05, { r: 0.02, emit: 1.6 });
  k.tbox(0xf2f2e8, 0, y(0.75), D.bedZ0 - 0.18, 0.5, 0.14, 0.02, { r: 0.01 });
  k.tcyl(0x6a6a72, -W / 2 + 0.35, y(0.5), D.bedZ0 - 0.05, 0.04, 0.04, 0.3, { rx: Math.PI / 2, metal: 0.8 });
  if (gold) for (let i = 0; i < 3; i++) k.tsph(0xffffff, -0.4 + i * 0.4, y(cabY + cabH + 0.15), D.cabZ1 - 0.3, 0.05, { emit: 2 });
  return { geo: k.geometry(), D };
}
const wheelGeoCache = {};
function wheelGeometry(r) {
  const key = r.toFixed(2);
  if (wheelGeoCache[key]) return wheelGeoCache[key];
  const k = new ToyKit();
  k.tcyl(0x1a1a1e, 0, 0, 0, r, r, 0.3, { rz: Math.PI / 2, seg: 22, rough: 0.85 });
  k.ttorus(0x26262a, 0.0, 0, 0, r - 0.05, 0.06, { ry: Math.PI / 2, seg: 22, rough: 0.85 });
  for (const s of [-1, 1]) {
    k.tcyl(0xdfe4ea, s * 0.13, 0, 0, r * 0.55, r * 0.55, 0.06, { rz: Math.PI / 2, seg: 18, metal: 1, rough: 0.2 });
    k.tcyl(0x9aa0a8, s * 0.16, 0, 0, r * 0.18, r * 0.2, 0.05, { rz: Math.PI / 2, seg: 10, metal: 1, rough: 0.3 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.tsph(0x4a4a52, s * 0.165, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, 0.025, { metal: 1 }); }
  }
  return (wheelGeoCache[key] = k.geometry());
}

export class Truck {
  constructor(game, level, color, pos, ry) {
    this.game = game;
    this.level = level;
    this.color = color;
    this.build(pos, ry);
    this.steer = 0; this.throttle = 0; this.driver = null; this.passengers = [];
    this.flipT = 0; this.hornT = 0;
    this.camYaw = 0; this.camPitch = 0.28; this.camIdle = 0;
    this.camPos = new THREE.Vector3();
    this.exhaustT = 0;
    this.speed = 0;
  }
  build(pos, ry) {
    const g = this.game, w = g.phys.world;
    const { geo, D } = truckGeometry(this.level, this.color);
    this.D = D;
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(geo, toyMaterial());
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
    g.scene.add(this.group);
    const T = D.T, W = D.W;
    const bd = R.RigidBodyDesc.dynamic().setTranslation(pos.x, (pos.y ?? 0) + OY + 0.15, pos.z).setRotation(quatY(ry)).setLinearDamping(0.12).setAngularDamping(0.9).setCanSleep(false);
    this.body = w.createRigidBody(bd);
    const grp = groups(G.VEH, 0xffff);
    const add = (hx, hy, hz, x, y, z, mass, fr = 0.5) => {
      const c = w.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setMass(mass).setFriction(fr).setCollisionGroups(grp).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), this.body);
      g.phys.colliderData.set(c.handle, { type: 'veh', truck: this });
      return c;
    };
    this.cols = [
      add(W / 2 - 0.1, 0.16, D.total / 2 - 0.15, 0, 0.6 - OY, 0, 1100),
      add(W / 2, 0.22, (D.zf - 0.2 - D.hoodZ0) / 2, 0, 0.98 - OY, (D.zf - 0.2 + D.hoodZ0) / 2, 40),
      add(W / 2 - 0.02, 0.56, (D.cabZ1 - D.cabZ0) / 2, 0, 1.74 - OY, (D.cabZ0 + D.cabZ1) / 2, 60),
      add(W / 2, 0.06, (D.bedZ1 - D.bedZ0) / 2, 0, D.floorY - 0.06 - OY, (D.bedZ0 + D.bedZ1) / 2, 40, 1.2),
      add(0.05, T.side / 2, (D.bedZ1 - D.bedZ0) / 2, W / 2 - 0.04, D.floorY + T.side / 2 - OY, (D.bedZ0 + D.bedZ1) / 2, 10),
      add(0.05, T.side / 2, (D.bedZ1 - D.bedZ0) / 2, -W / 2 + 0.04, D.floorY + T.side / 2 - OY, (D.bedZ0 + D.bedZ1) / 2, 10),
      add(W / 2, T.side / 2 + 0.1, 0.05, 0, D.floorY + T.side / 2 + 0.1 - OY, D.bedZ1 - 0.04, 10),
      add(W / 2, T.side / 2, 0.05, 0, D.floorY + T.side / 2 - OY, D.bedZ0 + 0.04, 10),
    ];
    // wheels
    const vc = (this.vc = w.createVehicleController(this.body));
    vc.indexUpAxis = 1;
    vc.setIndexForwardAxis = 2;
    this.wheels = [];
    const wx = W / 2 - 0.08;
    const pts = [[wx, D.axF], [-wx, D.axF], [wx, D.axR], [-wx, D.axR]];
    pts.forEach(([x, z], i) => {
      vc.addWheel({ x, y: 0.66 - OY, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.3, D.wr);
      vc.setWheelSuspensionStiffness(i, 38);
      vc.setWheelSuspensionCompression(i, 3.2);
      vc.setWheelSuspensionRelaxation(i, 4.2);
      vc.setWheelMaxSuspensionTravel(i, 0.3);
      vc.setWheelMaxSuspensionForce(i, 40000);
      vc.setWheelFrictionSlip(i, i < 2 ? 2.4 : 2.7);
      vc.setWheelSideFrictionStiffness(i, 1.0);
      const wm = new THREE.Mesh(wheelGeometry(D.wr), toyMaterial());
      wm.castShadow = true;
      const pivot = new THREE.Group();
      pivot.add(wm);
      this.group.add(pivot);
      this.wheels.push({ pivot, mesh: wm, x, z, side: x > 0 ? 1 : -1 });
    });
    g.phys.sync(this.body, this.group);
    // headlights (one spot light)
    this.head = new THREE.SpotLight(0xfff0d0, 0, 40, 0.55, 0.5, 1.2);
    this.head.position.set(0, 1.0 - OY, D.zf);
    this.head.target.position.set(0, 0.2 - OY, D.zf + 10);
    this.group.add(this.head, this.head.target);
    // seats in truck-local coordinates
    const cabMid = (D.cabZ0 + D.cabZ1) / 2;
    this.seats = [
      { p: new THREE.Vector3(0.36, 1.12 - OY, cabMid - 0.05), ry: 0, drive: true },
      { p: new THREE.Vector3(-0.36, 1.12 - OY, cabMid - 0.05), ry: 0 },
      { p: new THREE.Vector3(W / 2 - 0.35, D.floorY + 0.02 - OY, D.bedZ1 - 0.45), ry: -Math.PI / 2, bed: true },
      { p: new THREE.Vector3(-W / 2 + 0.35, D.floorY + 0.02 - OY, D.bedZ1 - 0.45), ry: Math.PI / 2, bed: true },
      { p: new THREE.Vector3(W / 2 - 0.35, D.floorY + 0.02 - OY, D.bedZ0 + 0.5), ry: -Math.PI / 2, bed: true },
      { p: new THREE.Vector3(-W / 2 + 0.35, D.floorY + 0.02 - OY, D.bedZ0 + 0.5), ry: Math.PI / 2, bed: true },
    ];
  }
  rebuild(level, color) {
    const p = this.pos(), r = this.body.rotation();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w), 'YXZ');
    this.destroy();
    this.level = level; this.color = color;
    this.build(new THREE.Vector3(p.x, p.y - OY, p.z), e.y);
  }
  destroy() {
    const g = this.game, w = g.phys.world;
    for (const c of this.cols) g.phys.colliderData.delete(c.handle);
    w.removeVehicleController?.(this.vc);
    g.phys.removeBody(this.body);
    this.group.parent?.remove(this.group);
  }
  pos(out = new THREE.Vector3()) { const t = this.body.translation(); return out.set(t.x, t.y, t.z); }
  quat(out = new THREE.Quaternion()) { const r = this.body.rotation(); return out.set(r.x, r.y, r.z, r.w); }
  forward(out = new THREE.Vector3()) { return out.set(0, 0, 1).applyQuaternion(this.quat()); }
  toLocal(p, out = new THREE.Vector3()) { return out.copy(p).sub(this.pos()).applyQuaternion(this.quat().invert()); }
  toWorld(p, out = new THREE.Vector3()) { return out.copy(p).applyQuaternion(this.quat()).add(this.pos()); }
  inBed(p) {
    const l = this.toLocal(p), D = this.D;
    return Math.abs(l.x) < D.W / 2 + 0.1 && l.z > D.bedZ0 - 0.15 && l.z < D.bedZ1 + 0.1 && l.y > D.floorY - OY - 0.25 && l.y < D.floorY - OY + D.T.side + 1.8;
  }
  // a point above the middle of the cargo bed (world space)
  bedCenter(out = new THREE.Vector3(), up = 0.45) { const D = this.D; return this.toWorld(out.set(0, D.floorY - OY + up, (D.bedZ0 + D.bedZ1) / 2), out); }
  bedSize() { const D = this.D; return [D.W - 0.12, D.T.side + 0.3, D.bedZ1 - D.bedZ0]; }
  driverDoor() { return this.toWorld(new THREE.Vector3(this.D.W / 2 + 0.7, 0.2 - OY, (this.D.cabZ0 + this.D.cabZ1) / 2)); }
  exitPoint(side = 1) { return this.toWorld(new THREE.Vector3(side * (this.D.W / 2 + 0.85), 0.25 - OY, (this.D.cabZ0 + this.D.cabZ1) / 2)); }
  teleport(pos, ry) {
    this.body.setTranslation({ x: pos.x, y: (pos.y ?? 0) + OY + 0.2, z: pos.z }, true);
    this.body.setRotation(quatY(ry), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.game.phys.teleportSync(this.body);
  }
  fixed(dt) {
    const g = this.game, inp = g.input, vc = this.vc;
    const driving = !!this.driver && g.mode === 'drive';
    let thr = 0, steerIn = 0, brake = 0;
    const T = this.D.T;
    const v = this.body.linvel();
    const fwd = this.forward(_v);
    const fs = fwd.x * v.x + fwd.y * v.y + fwd.z * v.z;
    this.speed = fs;
    if (driving) {
      const z = inp.moveZ();
      steerIn = -inp.moveX();
      if (z > 0) thr = fs < -0.5 ? 0 : 1;
      if (z > 0 && fs < -0.5) brake = 1;
      if (z < 0) { if (fs > 0.8) brake = 1; else thr = -0.6; }
      if (inp.down('Space')) brake = 1.4;
      if (!g.crew.licensed(this.driver)) steerIn += Math.sin(g.time * 2.3) * 0.12 + Math.sin(g.time * 5.1) * 0.05;
    } else brake = 0.4;
    const maxSteer = 0.6 * (1 - Math.min(0.55, Math.abs(fs) / 40));
    this.steer += (steerIn * maxSteer - this.steer) * Math.min(1, dt * 5);
    const eng = g.state?.upgrades?.engine ?? 0;
    const vmax = (17 + eng * 2.5) * T.power;
    const force = thr * (thr > 0 ? 2400 + eng * 300 : 1500) * T.power * (Math.abs(fs) > vmax ? 0 : 1);
    for (let i = 0; i < 4; i++) {
      vc.setWheelSteering(i, i < 2 ? this.steer : 0);
      vc.setWheelEngineForce(i, i >= 2 ? force : force * 0.4);
      vc.setWheelBrake(i, brake * (i >= 2 ? 24 : 16));
    }
    vc.updateVehicle(dt, R.QueryFilterFlags.EXCLUDE_SENSORS, groups(ALL, G.STATIC | G.DOOR | G.GLASS));
    // anti-roll + keep upright help
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.quat());
    const av = this.body.angvel();
    const corr = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 1, 0)).multiplyScalar(up.y > 0.3 ? 2.2 : 0);
    this.body.setAngvel({ x: av.x + corr.x * dt * 3, y: av.y, z: av.z + corr.z * dt * 3 }, true);
    if (up.y < 0.35) this.flipT += dt; else this.flipT = 0;
  }
  flipUpright() {
    const p = this.pos(), f = this.forward();
    this.teleport(new THREE.Vector3(p.x, Math.max(0, p.y - OY) + 0.4, p.z), Math.atan2(f.x, f.z));
  }
  update(dt) {
    const g = this.game, vc = this.vc;
    // wheels
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      const sl = vc.wheelSuspensionLength(i) ?? 0.3;
      w.pivot.position.set(w.x, 0.66 - OY - sl, w.z);
      w.pivot.rotation.set(0, vc.wheelSteering(i) ?? 0, 0);
      w.mesh.rotation.x = vc.wheelRotation(i) ?? 0;
    }
    const driving = !!this.driver && g.mode === 'drive';
    this.head.intensity += ((driving ? 40 : 0) - this.head.intensity) * Math.min(1, dt * 4);
    if (driving) {
      this.exhaustT -= dt;
      if (this.exhaustT < 0) { this.exhaustT = 0.12; g.fx.exhaust(this.toWorld(new THREE.Vector3(-this.D.W / 2 + 0.35, 0.5 - OY, this.D.bedZ0 - 0.25)), this.forward().negate()); }
    }
  }
  // chase camera
  camera(dt, cam) {
    const g = this.game, inp = g.input;
    if (inp.locked && (inp.dx || inp.dy)) { this.camYaw -= inp.dx * 0.003; this.camPitch = THREE.MathUtils.clamp(this.camPitch + inp.dy * 0.002, -0.05, 0.9); this.camIdle = 0; }
    else { this.camIdle += dt; if (this.camIdle > 1.4) { this.camYaw *= Math.exp(-dt * 2.2); this.camPitch += (0.28 - this.camPitch) * Math.min(1, dt * 2); } }
    const p = this.group.position;
    const f = this.forward();
    const yaw = Math.atan2(f.x, f.z) + this.camYaw;
    const dist = 6.2 + this.level * 1.2 + Math.min(3, Math.abs(this.speed) * 0.08);
    const target = new THREE.Vector3(p.x - Math.sin(yaw) * dist * Math.cos(this.camPitch), p.y + 1.4 + Math.sin(this.camPitch) * dist, p.z - Math.cos(yaw) * dist * Math.cos(this.camPitch));
    const look = new THREE.Vector3(p.x, p.y + 1.3, p.z);
    // avoid clipping into walls
    const d = target.clone().sub(look); const L = d.length(); d.normalize();
    const hit = g.phys.ray(look, d, L, groups(ALL, G.STATIC));
    if (hit) target.copy(look).addScaledVector(d, Math.max(1.5, hit.toi - 0.3));
    if (this.camPos.lengthSq() === 0) this.camPos.copy(target);
    this.camPos.lerp(target, 1 - Math.exp(-dt * 7));
    cam.position.copy(this.camPos);
    cam.lookAt(look);
    const fov = 70 + Math.min(14, Math.abs(this.speed) * 0.45);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
  }
}
