// Character roster + runtime rig (skinned mesh, glossy eyes with lids, procedural animation)
import * as THREE from 'three';
import { makeSkeleton } from '../sculpt/sdf.js';
import { toyMaterial } from '../sculpt/toymat.js';
import { buildRaw } from '../sculpt/registry.js';
import { rawToGeo } from '../sculpt/pool.js';
export { LOOKS } from './looks.js';

// ---------------- asset building ----------------
const assets = {};
const raws = {};
export function provideCharRaw(id, raw) { raws[id] = raw; }
export function buildCharacterAsset(id) {
  if (assets[id]) return assets[id];
  const raw = raws[id] || buildRaw('char', id);
  const geo = rawToGeo(raw);
  const a = { id, geo, bonesDef: raw.bones, meta: raw.meta, fp: { L: rawToGeo(raw.fpL), R: rawToGeo(raw.fpR) } };
  delete raws[id];
  assets[id] = a;
  return a;
}

// ---------------- eyes ----------------
const eyeGeoCache = {};
function eyeParts(r) {
  const key = r.toFixed(4);
  if (eyeGeoCache[key]) return eyeGeoCache[key];
  const ball = new THREE.SphereGeometry(r, 24, 18);
  const iris = new THREE.SphereGeometry(r * 1.004, 24, 8, 0, Math.PI * 2, 0, 0.62);
  iris.rotateX(Math.PI / 2);
  const pupil = new THREE.SphereGeometry(r * 1.008, 20, 6, 0, Math.PI * 2, 0, 0.32);
  pupil.rotateX(Math.PI / 2);
  const glint = new THREE.SphereGeometry(r * 0.16, 10, 8);
  const lid = new THREE.SphereGeometry(r * 1.1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const lidLo = new THREE.SphereGeometry(r * 1.08, 24, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38);
  return (eyeGeoCache[key] = { ball, iris, pupil, glint, lid, lidLo });
}
const eyeMats = {
  ball: new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: 0.18, metalness: 0 }),
  pupil: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.1 }),
  glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};
const irisMats = {};
const lidMats = {};
function irisMat(c) { return irisMats[c] || (irisMats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.15 })); }
function lidMat(c) { return lidMats[c] || (lidMats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide })); }

// ---------------- rig ----------------
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export class CharacterRig {
  constructor(id, opts = {}) {
    const a = buildCharacterAsset(id);
    this.id = id;
    this.asset = a;
    this.meta = a.meta;
    this.root = new THREE.Group();
    this.root.name = 'char_' + id;
    const sk = makeSkeleton({ bones: a.bonesDef });
    this.bones = sk.map;
    this.mesh = new THREE.SkinnedMesh(a.geo, toyMaterial());
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.add(sk.roots[0]);
    this.mesh.bind(new THREE.Skeleton(sk.bones));
    this.root.add(this.mesh);
    // eyes
    const m = a.meta;
    const head = this.bones.head;
    const headPos = a.bonesDef.find((b) => b.name === 'head').pos;
    const ep = eyeParts(m.eyeR);
    this.eyes = [];
    this.lids = [];
    for (const s of [1, -1]) {
      const eg = new THREE.Group();
      eg.position.set(s * m.eyeX - headPos[0], m.eyeY - headPos[1], m.eyeZ - headPos[2]);
      const gaze = new THREE.Group();
      gaze.add(new THREE.Mesh(ep.ball, eyeMats.ball));
      gaze.add(new THREE.Mesh(ep.iris, irisMat(m.iris)));
      gaze.add(new THREE.Mesh(ep.pupil, eyeMats.pupil));
      const gl = new THREE.Mesh(ep.glint, eyeMats.glint);
      gl.position.set(m.eyeR * 0.35, m.eyeR * 0.4, m.eyeR * 0.86);
      gaze.add(gl);
      eg.add(gaze);
      const lid = new THREE.Mesh(ep.lid, lidMat(m.lidColor));
      eg.add(lid);
      const lo = new THREE.Mesh(ep.lidLo, lidMat(m.lidColor));
      lo.rotation.x = 0.35;
      eg.add(lo);
      head.add(eg);
      this.eyes.push(gaze);
      this.lids.push(lid);
    }
    // anim state
    this.t = Math.random() * 10;
    this.phase = 0;
    this.blinkT = 2 + Math.random() * 3;
    this.blink = 0;
    this.lidBase = m.lids;
    this.talk = 0;
    this.mood = 'idle';
    this.held = null; // prop in right hand
    this.s = { speed: 0, run: 0, carry: 0, sit: 0, sleep: 0, knock: 0, cheer: 0, crouch: 0, swing: 0, point: 0, panic: 0, dance: 0 };
    this.cur = { ...this.s };
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.height = m.height;
    if (opts.scale) this.root.scale.setScalar(opts.scale);
  }
  setVisible(v) { this.mesh.visible = v; }
  attach(obj, bone = 'handR', pos = [0, -0.06, 0.02], rot = [0, 0, 0]) {
    const b = this.bones[bone];
    obj.position.set(...pos);
    obj.rotation.set(...rot);
    b.add(obj);
    return obj;
  }
  // target state values ease toward
  update(dt, st = {}) {
    this.t += dt;
    const s = this.s, c = this.cur;
    Object.assign(s, { speed: 0, run: 0, carry: 0, sit: 0, sleep: 0, knock: 0, cheer: 0, crouch: 0, swing: 0, point: 0, panic: 0, dance: 0 }, st);
    const k = 1 - Math.exp(-dt * 10);
    for (const key in s) c[key] += (s[key] - c[key]) * (key === 'speed' ? 1 - Math.exp(-dt * 6) : k);
    const B = this.bones;
    const sp = c.speed;
    const H = this.meta.height;
    const stride = 0.55 * H;
    this.phase += dt * (sp / stride) * Math.PI * (1 + c.run * 0.15);
    const ph = this.phase;
    const amp = Math.min(1, sp / 1.6) * (1 - c.sit) * (1 - c.sleep) * (1 - c.knock);
    const runA = c.run;
    const t = this.t;

    // reset
    for (const name in B) B[name].rotation.set(0, 0, 0);
    const hipsBase = this.asset.bonesDef.find((b) => b.name === 'hips').pos;
    B.hips.position.set(hipsBase[0], hipsBase[1], hipsBase[2]);
    B.root.rotation.set(0, 0, 0);
    B.root.position.set(0, 0, 0);

    // breathing / idle sway
    const breathe = Math.sin(t * 2.1) * 0.02;
    B.chest.rotation.x += breathe * 0.5;
    B.spine.rotation.z += Math.sin(t * 0.9) * 0.015 * (1 - amp);
    B.head.rotation.y += Math.sin(t * 0.55) * 0.12 * (1 - amp) * (1 - c.sleep) + this.lookYaw;
    B.head.rotation.x += Math.sin(t * 0.7) * 0.04 * (1 - amp) + this.lookPitch;

    // locomotion
    const sw = Math.sin(ph), cw = Math.cos(ph);
    const legA = (0.55 + runA * 0.3) * amp;
    B.thighL.rotation.x += -sw * legA - c.crouch * 0.5;
    B.thighR.rotation.x += sw * legA - c.crouch * 0.5;
    B.shinL.rotation.x += Math.max(0, cw) * legA * 1.3 + c.crouch * 0.9;
    B.shinR.rotation.x += Math.max(0, -cw) * legA * 1.3 + c.crouch * 0.9;
    B.footL.rotation.x += -Math.max(0, -sw) * 0.3 * amp - c.crouch * 0.4;
    B.footR.rotation.x += -Math.max(0, sw) * 0.3 * amp - c.crouch * 0.4;
    B.hips.position.y += -Math.abs(Math.cos(ph)) * 0.035 * amp - c.crouch * 0.12 * H / 1.4 + Math.abs(sw) * 0.0;
    B.hips.rotation.y += sw * 0.12 * amp;
    B.hips.rotation.z += cw * 0.05 * amp;
    B.spine.rotation.y += -sw * 0.1 * amp;
    B.spine.rotation.x += (0.08 + runA * 0.2) * amp + c.crouch * 0.35 + c.carry * 0.05;
    B.chest.rotation.y += -sw * 0.06 * amp;
    B.head.rotation.x += -(0.06 + runA * 0.12) * amp - c.crouch * 0.2;

    // arms: relaxed hang (bind is A-pose)
    const armSwing = (0.45 + runA * 0.5) * amp * (1 - c.carry);
    const relax = -0.18;
    B.armL.rotation.z += relax + Math.sin(t * 1.3) * 0.02;
    B.armR.rotation.z += -relax - Math.sin(t * 1.3) * 0.02;
    B.armL.rotation.x += sw * armSwing;
    B.armR.rotation.x += -sw * armSwing;
    B.foreL.rotation.x += -(0.2 + runA * 0.9 * amp) - Math.max(0, sw) * 0.3 * amp;
    B.foreR.rotation.x += -(0.2 + runA * 0.9 * amp) - Math.max(0, -sw) * 0.3 * amp;

    // carry: both arms forward
    if (c.carry > 0.01) {
      const ca = c.carry;
      B.armL.rotation.x += -1.25 * ca; B.armR.rotation.x += -1.25 * ca;
      B.armL.rotation.z += 0.12 * ca; B.armR.rotation.z += -0.12 * ca;
      B.armL.rotation.y += -0.3 * ca; B.armR.rotation.y += 0.3 * ca;
      B.foreL.rotation.x += -0.55 * ca; B.foreR.rotation.x += -0.55 * ca;
      B.spine.rotation.x += -0.12 * ca;
    }
    // point (right arm forward)
    if (c.point > 0.01) { B.armR.rotation.x += -1.4 * c.point; B.foreR.rotation.x += 0.1 * c.point; }
    // swing (cane/whack) — right arm chop
    if (c.swing > 0.01) {
      const w = Math.sin(t * 14) * c.swing;
      B.armR.rotation.x += (-1.8 + w * 0.9) * c.swing; B.foreR.rotation.x += (-0.6 + w * 0.5) * c.swing;
      B.chest.rotation.y += w * 0.2;
    }
    // panic / arms flailing
    if (c.panic > 0.01) {
      B.armL.rotation.z += (1.6 + Math.sin(t * 18) * 0.4) * c.panic;
      B.armR.rotation.z += -(1.6 + Math.sin(t * 18 + 1) * 0.4) * c.panic;
    }
    // cheer: arms up + bounce
    if (c.cheer > 0.01) {
      const b = Math.abs(Math.sin(t * 7));
      B.armL.rotation.z += (2.3 + Math.sin(t * 7) * 0.25) * c.cheer;
      B.armR.rotation.z += -(2.3 + Math.sin(t * 7 + 0.5) * 0.25) * c.cheer;
      B.foreL.rotation.z += 0.4 * c.cheer; B.foreR.rotation.z += -0.4 * c.cheer;
      B.hips.position.y += b * 0.06 * c.cheer;
      B.head.rotation.x += -0.25 * c.cheer;
      this.talk = Math.max(this.talk, 0.6 * c.cheer);
    }
    // dance
    if (c.dance > 0.01) {
      const b = Math.sin(t * 8);
      B.hips.rotation.z += b * 0.15 * c.dance; B.hips.position.y += Math.abs(b) * 0.04 * c.dance;
      B.armL.rotation.z += (1.2 + b * 0.6) * c.dance; B.armR.rotation.z += -(1.2 - b * 0.6) * c.dance;
      B.foreL.rotation.x += -1.2 * c.dance; B.foreR.rotation.x += -1.2 * c.dance;
      B.head.rotation.z += -b * 0.15 * c.dance;
      B.thighL.rotation.x += -Math.max(0, b) * 0.6 * c.dance; B.shinL.rotation.x += Math.max(0, b) * 1.0 * c.dance;
    }
    // sit (driving / chairs)
    if (c.sit > 0.01) {
      const si = c.sit;
      B.thighL.rotation.x += -1.45 * si; B.thighR.rotation.x += -1.45 * si;
      B.shinL.rotation.x += 1.4 * si; B.shinR.rotation.x += 1.4 * si;
      B.hips.position.y += -(this.meta.hipY - this.meta.kneeY) * 0.05 * si;
      B.armL.rotation.x += -0.9 * si * (st.drive ? 1 : 0.4); B.armR.rotation.x += -0.9 * si * (st.drive ? 1 : 0.4);
      B.foreL.rotation.x += -0.6 * si; B.foreR.rotation.x += -0.6 * si;
      if (st.drive) { B.armL.rotation.y += 0.25; B.armR.rotation.y += -0.25; }
    }
    // sleep (slumped, standing or sitting) — head droops
    if (c.sleep > 0.01) {
      B.head.rotation.x += 0.5 * c.sleep + Math.sin(t * 1.2) * 0.05 * c.sleep;
      B.head.rotation.z += 0.25 * c.sleep;
      B.chest.rotation.x += 0.15 * c.sleep;
      B.armL.rotation.z += -0.1 * c.sleep; B.armR.rotation.z += 0.1 * c.sleep;
    }
    // knocked flat on back
    if (c.knock > 0.01) {
      B.root.rotation.x = -1.5 * c.knock;
      B.root.position.y = 0.18 * H * c.knock;
      B.armL.rotation.z += 1.2 * c.knock; B.armR.rotation.z += -1.2 * c.knock;
      B.thighL.rotation.z += 0.3 * c.knock; B.thighR.rotation.z += -0.3 * c.knock;
    }

    // jaw / talking
    this.talk = Math.max(0, this.talk - dt * 0.8);
    const jawOpen = this.talk > 0.01 ? (Math.sin(t * 22) * 0.5 + 0.5) * 0.28 * Math.min(1, this.talk * 2) : 0;
    B.jaw.rotation.x += jawOpen + c.panic * 0.25 + c.cheer * 0.18;

    // eyes
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 1; this.blinkT = 2 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 7);
    let lid = this.lidBase;
    if (c.sleep > 0.5 || c.knock > 0.5) lid = 1.57;
    if (c.panic > 0.3 || c.cheer > 0.3) lid = -0.9;
    if (st.squint) lid = 0.7;
    const bl = Math.sin(Math.min(1, this.blink) * Math.PI);
    for (const l of this.lids) l.rotation.x = lid + (1.6 - lid) * bl;
    const gy = Math.sin(t * 0.4) * 0.15 + (st.gazeY ?? 0), gx = Math.sin(t * 0.33) * 0.06;
    for (const e of this.eyes) { e.rotation.y = gy; e.rotation.x = gx; }
  }
  say(time = 1) { this.talk = Math.max(this.talk, time); }
}

// ---------------- first-person arms ----------------
export function makeFPArms(id) {
  const a = buildCharacterAsset(id);
  const mat = toyMaterial();
  const L = new THREE.Mesh(a.fp.L, mat), R = new THREE.Mesh(a.fp.R, mat);
  L.castShadow = R.castShadow = false;
  return { L, R };
}
