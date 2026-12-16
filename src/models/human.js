// Parametric sculpted human. Body, face, hair, clothes and shoes are blended into
// a single continuous skinned mesh. Clothing is real layered geometry (inflated,
// clipped copies of the body) so hems, cuffs and collars have physical edges.
import * as THREE from 'three';
import { Sculpt, SH, linHex } from '../sculpt/sdf.js';

const v3 = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// euler that rotates local +Y onto direction d
function eulerY(d) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(d)));
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [e.x, e.y, e.z];
}
// inflate a shape by t
const inflate = (s, t) => ({ box: [s.box[0] - t, s.box[1] - t, s.box[2] - t, s.box[3] + t, s.box[4] + t, s.box[5] + t], f: (x, y, z) => s.f(x, y, z) - t });
// keep part of shape between two planes defined along axis direction
const slab = (s, n, lo, hi) => {
  const l = Math.hypot(...n), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return { box: s.box, f: (x, y, z) => { const p = x * nx + y * ny + z * nz; return SH.smaxR(SH.smaxR(s.f(x, y, z), lo - p, 0.005), p - hi, 0.005); } };
};
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); };
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export function sculptHuman(d) {
  const S = new Sculpt();
  const H = d.height ?? 1, W = d.width ?? 1, HS = (d.head ?? 1) * 1.24, belly = d.belly ?? 0.4;
  const legs = d.legs ?? 1, arms = d.arms ?? 1, sh = d.shoulders ?? 1;
  const skin = d.skin ?? 0xe8b08a;
  const skinD = shade(skin, 0.78);
  const hairC = d.hair?.color ?? 0x3a2416;
  const lw = d.legW ?? 1, aw = d.armW ?? 1;

  // ---- landmarks ----
  const ankleY = 0.1;
  const kneeY = ankleY + 0.15 * H * legs;
  const hipY = kneeY + 0.16 * H * legs;
  const waistY = hipY + 0.06;
  const chestY = waistY + 0.25 * H;
  const neckY = chestY + 0.06;
  const hcY = neckY + 0.125 * HS; // head center
  const legX = 0.085 * W;
  const shX = 0.18 * W * sh;
  const shY = chestY - 0.005;
  const eyeY = hcY + 0.035 * HS;
  const mouthY = hcY - 0.075 * HS;
  const faceZ = 0.15 * HS;

  // ---- bones ----
  S.bone('root', null, v3(0, 0, 0))
    .bone('hips', 'root', v3(0, hipY, 0))
    .bone('spine', 'hips', v3(0, waistY + 0.06, 0))
    .bone('chest', 'spine', v3(0, chestY - 0.06, 0))
    .bone('head', 'chest', v3(0, neckY - 0.02, 0))
    .bone('jaw', 'head', v3(0, mouthY + 0.02 * HS, 0.02));
  const J = {};
  S.sym((s, side) => {
    const shoulder = v3(s * shX, shY, 0);
    const elbow = v3(s * (shX + 0.065), shY - 0.19 * arms, -0.005);
    const wrist = v3(s * (shX + 0.095), shY - 0.355 * arms, 0.025);
    const hip = v3(s * legX, hipY, 0);
    const knee = v3(s * legX * 1.04, kneeY, 0.012);
    const ankle = v3(s * legX * 1.04, ankleY + 0.01, 0);
    J[side] = { shoulder, elbow, wrist, hip, knee, ankle };
    S.bone('arm' + side, 'chest', shoulder).bone('fore' + side, 'arm' + side, elbow).bone('hand' + side, 'fore' + side, wrist);
    S.bone('thigh' + side, 'hips', hip).bone('shin' + side, 'thigh' + side, knee).bone('foot' + side, 'shin' + side, ankle);
  });

  // ---- torso ----
  const pelvis = SH.ellipsoid(v3(0, hipY + 0.02, -0.005), v3(0.185 * W, 0.125, 0.145 * W));
  const bellyS = SH.ellipsoid(v3(0, waistY + 0.08, 0.015 + 0.05 * belly), v3((0.195 + 0.035 * belly) * W, 0.18 * H, (0.15 + 0.06 * belly) * W));
  const chestS = SH.ellipsoid(v3(0, chestY - 0.03, -0.005), v3(0.185 * W * sh, 0.13, 0.14 * W));
  const neckS = SH.capsule(v3(0, chestY + 0.01, -0.005), v3(0, neckY + 0.05, 0.005), 0.07 * Math.sqrt(W) * (d.neck ?? 1));
  S.add(pelvis, { color: skin, bone: 'hips', k: 0.07, tag: 'torso' });
  S.add(bellyS, { color: skin, bone: 'spine', k: 0.09, tag: 'torso' });
  S.add(chestS, { color: skin, bone: 'chest', k: 0.09, tag: 'torso' });
  S.add(neckS, { color: skin, bone: 'chest', k: 0.07, tag: 'skin' });
  if (d.hunch) S.add(SH.ellipsoid(v3(0, chestY + 0.02, -0.07), v3(0.15, 0.1, 0.09)), { color: skin, bone: 'chest', k: 0.08, tag: 'torso' });

  // ---- head & face ----
  const headS = SH.ellipsoid(v3(0, hcY, 0.0), v3(0.16 * HS * (d.headW ?? 1), 0.16 * HS * (d.headH ?? 1), 0.15 * HS));
  S.add(headS, { color: skin, bone: 'head', k: 0.07, tag: 'skin' });
  S.add(SH.ellipsoid(v3(0, hcY + 0.03 * HS, -0.035 * HS), v3(0.145 * HS, 0.145 * HS, 0.13 * HS)), { color: skin, bone: 'head', k: 0.05, tag: 'skin' });
  const jw = d.jaw ?? 1;
  S.add(SH.ellipsoid(v3(0, mouthY - 0.015 * HS, 0.045 * HS), v3(0.12 * HS * jw, 0.075 * HS, 0.105 * HS)), { color: skin, bone: 'jaw', k: 0.06, tag: 'skin' });
  if (d.chin) S.add(SH.ellipsoid(v3(0, mouthY - 0.07 * HS, 0.1 * HS), v3(0.05 * HS, 0.035 * HS, 0.035 * HS)), { color: skin, bone: 'jaw', k: 0.04, tag: 'skin' });
  // cheeks
  S.sym((s) => S.add(SH.sphere(v3(s * 0.082 * HS, hcY - 0.035 * HS, 0.075 * HS), 0.062 * HS * (d.cheeks ?? 1)), { color: skin, bone: 'head', k: 0.05, tag: 'skin' }));
  // brow ridge
  const browC = d.brows?.color ?? hairC;
  const browT = d.brows?.thick ?? 1;
  const browA = d.brows?.angle ?? 0.012;
  S.sym((s) => {
    const a = v3(s * 0.018 * HS, eyeY + 0.052 * HS - browA * 0.5, faceZ - 0.01 * HS);
    const b = v3(s * 0.105 * HS, eyeY + 0.058 * HS + browA, faceZ - 0.045 * HS);
    S.add(SH.cone(a, b, 0.019 * HS * browT, 0.015 * HS * browT), { color: browC, bone: 'head', k: 0.012, tag: 'brow', rough: 0.9 });
  });
  // eye sockets (eyes are separate glossy meshes placed later)
  const eyeR = 0.046 * HS * (d.eyeSize ?? 1);
  const eyeX = 0.058 * HS * (d.eyeSpread ?? 1);
  const eyeZ = faceZ - 0.03 * HS;
  S.sym((s) => S.sub(SH.sphere(v3(s * eyeX, eyeY, eyeZ), eyeR * 1.04), { color: skinD, k: 0.012, bone: 'head' }));
  // nose
  const nt = d.nose?.type ?? 'bulb', ns = d.nose?.size ?? 1;
  const noseC = d.nose?.color ?? shade(skin, 0.96);
  if (nt === 'bulb') {
    S.add(SH.ellipsoid(v3(0, eyeY - 0.055 * HS, faceZ + 0.02 * HS * ns), v3(0.045 * ns * HS, 0.04 * ns * HS, 0.045 * ns * HS)), { color: noseC, bone: 'head', k: 0.025, tag: 'nose' });
    S.add(SH.capsule(v3(0, eyeY - 0.005, faceZ - 0.02), v3(0, eyeY - 0.045 * HS, faceZ + 0.01 * HS * ns), 0.02 * HS), { color: skin, bone: 'head', k: 0.03, tag: 'skin' });
  } else if (nt === 'long') {
    S.add(SH.cone(v3(0, eyeY - 0.01, faceZ - 0.02), v3(0, eyeY - 0.06 * HS, faceZ + 0.05 * HS * ns), 0.022 * HS, 0.03 * HS * ns), { color: noseC, bone: 'head', k: 0.025, tag: 'nose' });
  } else if (nt === 'button') {
    S.add(SH.sphere(v3(0, eyeY - 0.05 * HS, faceZ + 0.005), 0.03 * HS * ns), { color: noseC, bone: 'head', k: 0.025, tag: 'nose' });
  } else if (nt === 'hook') {
    S.add(SH.cone(v3(0, eyeY - 0.0, faceZ - 0.015), v3(0, eyeY - 0.04 * HS, faceZ + 0.045 * HS * ns), 0.02 * HS, 0.028 * HS), { color: noseC, bone: 'head', k: 0.02, tag: 'nose' });
    S.add(SH.sphere(v3(0, eyeY - 0.065 * HS, faceZ + 0.035 * HS * ns), 0.026 * HS * ns), { color: noseC, bone: 'head', k: 0.025, tag: 'nose' });
  }
  // nostrils
  if (nt !== 'button') S.sym((s) => S.sub(SH.sphere(v3(s * 0.017 * HS * ns, eyeY - 0.08 * HS * Math.min(ns, 1.15), faceZ + 0.025 * HS * ns), 0.009 * HS), { color: shade(skin, 0.5), k: 0.006 }));
  // ears
  S.sym((s) => {
    S.add(SH.ellipsoid(v3(s * 0.158 * HS * (d.headW ?? 1), hcY - 0.005, -0.01), v3(0.026 * HS, 0.05 * HS * (d.ears ?? 1), 0.036 * HS), v3(0, s * 0.35, s * -0.15)), { color: skin, bone: 'head', k: 0.018, tag: 'skin' });
    S.sub(SH.ellipsoid(v3(s * 0.18 * HS * (d.headW ?? 1), hcY - 0.005, -0.003), v3(0.012 * HS, 0.03 * HS, 0.02 * HS)), { color: skinD, k: 0.008 });
  });
  // mouth
  const mt = d.mouth?.type ?? 'grin';
  const mw = d.mouth?.w ?? 1;
  const mouthDark = 0x4a1018;
  if (mt === 'grin' || mt === 'open') {
    const mh = mt === 'open' ? 0.05 : 0.036;
    S.sub(SH.ellipsoid(v3(0, mouthY, faceZ - 0.01), v3(0.072 * HS * mw, mh * HS, 0.075 * HS), v3(-0.25, 0, 0)), { color: mouthDark, k: 0.012 });
    S.add(SH.ellipsoid(v3(0, mouthY - 0.024 * HS, faceZ - 0.07 * HS), v3(0.042 * HS * mw, 0.016 * HS, 0.04 * HS)), { color: 0xd65a6a, bone: 'jaw', k: 0.01, tag: 'tongue', rough: 0.4 });
    const teeth = d.mouth?.teeth ?? 'full';
    const ty = mouthY + (mh - 0.014) * HS;
    if (teeth === 'full') S.add(SH.box(v3(0, ty, faceZ - 0.05 * HS), v3(0.052 * HS * mw, 0.013 * HS, 0.022 * HS), 0.007 * HS), { color: 0xfbf6ea, rough: 0.25, bone: 'head', k: 0.004, tag: 'teeth' });
    if (teeth === 'buck') S.sym((s) => S.add(SH.box(v3(s * 0.013 * HS, ty - 0.012 * HS, faceZ - 0.035 * HS), v3(0.012 * HS, 0.024 * HS, 0.012 * HS), 0.005 * HS), { color: 0xfbf6ea, rough: 0.25, bone: 'head', k: 0.003, tag: 'teeth' }));
    if (teeth === 'gap') S.sym((s) => S.add(SH.box(v3(s * 0.03 * HS, ty, faceZ - 0.05 * HS), v3(0.023 * HS, 0.013 * HS, 0.022 * HS), 0.006 * HS), { color: 0xfbf6ea, rough: 0.25, bone: 'head', k: 0.003, tag: 'teeth' }));
    if (d.mouth?.lower) S.add(SH.box(v3(0, mouthY - mh * HS + 0.012 * HS, faceZ - 0.055 * HS), v3(0.045 * HS * mw, 0.01 * HS, 0.025 * HS), 0.006 * HS), { color: 0xfbf6ea, rough: 0.25, bone: 'jaw', k: 0.003, tag: 'teeth' });
  } else if (mt === 'smile') {
    S.sub(SH.arc(v3(0, mouthY + 0.03 * HS, faceZ + 0.0), 0.06 * HS * mw, 0.01 * HS, 0.9, v3(Math.PI / 2 + 0.25, 0, Math.PI)), { color: mouthDark, k: 0.008 });
  } else if (mt === 'frown') {
    S.sub(SH.arc(v3(0, mouthY - 0.035 * HS, faceZ - 0.005), 0.055 * HS * mw, 0.011 * HS, 0.8, v3(Math.PI / 2 + 0.25, 0, 0)), { color: mouthDark, k: 0.008 });
  }

  // ---- arms & hands ----
  const skinHand = d.gloves ?? skin;
  S.sym((s, side) => {
    const j = J[side];
    S.add(SH.sphere(add(j.shoulder, v3(-s * 0.01, -0.01, 0)), 0.066 * aw), { color: skin, bone: 'arm' + side, k: 0.06, tag: 'arm' });
    S.add(SH.cone(j.shoulder, j.elbow, 0.062 * aw, 0.05 * aw), { color: skin, bone: 'arm' + side, k: 0.04, tag: 'arm' });
    S.add(SH.cone(j.elbow, j.wrist, 0.05 * aw, 0.043 * aw), { color: skin, bone: 'fore' + side, k: 0.03, tag: 'arm' });
    // hand
    const dir = norm(sub(j.wrist, j.elbow));
    const fwd = norm(cross(v3(s, 0, 0), dir)); // roughly forward
    const fw = dot(fwd, [0, 0, 1]) < 0 ? mul(fwd, -1) : fwd;
    const inward = norm(cross(dir, fw)); // palm normal direction
    const inn = dot(inward, [s, 0, 0]) > 0 ? mul(inward, -1) : inward;
    const palm = add(j.wrist, mul(dir, 0.05 * aw));
    const hs = d.handSize ?? 1;
    S.add(SH.ellipsoid(palm, v3(0.03 * hs, 0.05 * hs, 0.045 * hs), eulerY(dir)), { color: skinHand, bone: 'hand' + side, k: 0.03, tag: 'hand' });
    for (let f = 0; f < 3; f++) {
      const off = (f - 1) * 0.026 * hs;
      const base = add(add(palm, mul(dir, 0.035 * hs)), mul(fw, off));
      const tip = add(add(base, mul(dir, 0.05 * hs)), mul(inn, 0.016));
      S.add(SH.cone(base, tip, 0.018 * hs, 0.016 * hs), { color: skinHand, bone: 'hand' + side, k: 0.01, tag: 'hand' });
    }
    const tb = add(add(palm, mul(fw, 0.034 * hs)), mul(dir, -0.012 * hs));
    const tt = add(add(add(tb, mul(fw, 0.028 * hs)), mul(dir, 0.03 * hs)), mul(inn, 0.012));
    S.add(SH.cone(tb, tt, 0.019 * hs, 0.016 * hs), { color: skinHand, bone: 'hand' + side, k: 0.014, tag: 'hand' });
    J[side].dir = dir; J[side].palm = palm;
  });

  // ---- legs & shoes ----
  const shoe = d.shoes ?? {};
  const shoeC = shoe.color ?? 0xffffff, soleC = shoe.sole ?? 0xf4f0e6;
  S.sym((s, side) => {
    const j = J[side];
    S.add(SH.cone(add(j.hip, v3(0, 0.02, 0)), j.knee, 0.083 * lw * W ** 0.3, 0.066 * lw), { color: skin, bone: 'thigh' + side, k: 0.045, tag: 'leg' });
    S.add(SH.cone(j.knee, j.ankle, 0.064 * lw, 0.05 * lw), { color: skin, bone: 'shin' + side, k: 0.03, tag: 'leg' });
    const fx = j.ankle[0];
    const sl = shoe.size ?? 1;
    if (shoe.type === 'slipper') {
      S.add(SH.ellipsoid(v3(fx, 0.05, 0.04), v3(0.07, 0.05, 0.13 * sl)), { color: shoeC, bone: 'foot' + side, k: 0.03, tag: 'shoe', rough: 0.95 });
      S.add(SH.torus(v3(fx, 0.085, 0.0), 0.055, 0.018), { color: 0xffffff, bone: 'foot' + side, k: 0.02, tag: 'shoe', rough: 1 });
    } else {
      S.add(SH.ellipsoid(v3(fx, 0.068, 0.025 * sl), v3(0.07, 0.062, 0.12 * sl)), { color: shoeC, bone: 'foot' + side, k: 0.03, tag: 'shoe', rough: shoe.rough ?? 0.55 });
      S.add(SH.ellipsoid(v3(fx, 0.055, 0.095 * sl), v3(0.066, 0.05, 0.07 * sl)), { color: shoeC, bone: 'foot' + side, k: 0.03, tag: 'shoe', rough: shoe.rough ?? 0.55 });
      S.add(SH.box(v3(fx, 0.022, 0.03 * sl), v3(0.077, 0.022, 0.135 * sl), 0.02), { color: soleC, bone: 'foot' + side, k: 0.006, tag: 'sole', rough: 0.7 });
      if (shoe.type === 'boot') S.add(SH.cone(v3(fx, 0.08, -0.01), v3(fx, 0.17, -0.005), 0.07, 0.066), { color: shoeC, bone: 'shin' + side, k: 0.02, tag: 'shoe', rough: shoe.rough ?? 0.55 });
      else S.add(SH.ellipsoid(v3(fx, 0.115, -0.005), v3(0.062, 0.04, 0.062)), { color: shoe.collar ?? shoeC, bone: 'foot' + side, k: 0.02, tag: 'shoe' });
      // laces
      if (shoe.laces !== false) for (let l = 0; l < 3; l++) {
        const z = 0.05 + l * 0.03 * sl;
        S.add(SH.capsule(v3(fx - 0.025, 0.108 - l * 0.012, z), v3(fx + 0.025, 0.108 - l * 0.012, z), 0.006), { color: shoe.lace ?? 0xffffff, bone: 'foot' + side, k: 0.004, tag: 'lace', rough: 0.9 });
      }
      if (shoe.stripe) S.paint(SH.custom((x, y, z) => Math.abs(y - 0.06 - (z - 0.03) * 0.25) - 0.012, [fx - 0.1, 0, -0.15, fx + 0.1, 0.15, 0.2]), { color: shoe.stripe, tags: ['shoe'] });
    }
    if (d.socks) S.paint(SH.custom((x, y, z) => Math.max(y - (d.socks.top ?? 0.2), 0.1 - y), [fx - 0.1, 0, -0.1, fx + 0.1, 0.4, 0.1]), { color: d.socks.color, tags: ['leg'], fn: d.socks.stripe ? (x, y) => (Math.floor(y / 0.025) % 3 === 0 ? linHex(d.socks.stripe) : linHex(d.socks.color)) : null });
  });

  // ---- clothing layers ----
  const T = 0.009; // fabric thickness
  const top = d.top ?? { type: 'tshirt', color: 0x3a6bd8 };
  const bottom = d.bottom ?? { type: 'jeans', color: 0x2f4f8f };
  const hemY = top.hem ?? hipY + 0.01;
  // pants
  if (bottom.type !== 'none') {
    const pc = bottom.color;
    const pr = bottom.rough ?? 0.92;
    const waistTop = bottom.type === 'overalls' ? chestY - 0.02 : waistY + 0.035;
    S.add(SH.cut(inflate(pelvis, T), [0, 1, 0], waistTop), { color: pc, bone: 'hips', k: 0.01, tag: 'pants', rough: pr });
    S.add(SH.cut(inflate(bellyS, T * 0.7), [0, 1, 0], waistTop), { color: pc, bone: 'spine', k: 0.01, tag: 'pants', rough: pr });
    S.sym((s, side) => {
      const j = J[side];
      const end = bottom.type === 'shorts' ? 0.42 : bottom.type === 'capri' ? 0.75 : 0.92;
      const thighD = sub(j.knee, j.hip);
      const shinD = sub(j.ankle, j.knee);
      const flare = bottom.type === 'flare' ? 1.25 : 1;
      S.add(SH.cone(add(j.hip, v3(0, 0.02, 0)), j.knee, 0.083 * lw * W ** 0.3 + T * 1.6, 0.066 * lw + T * 1.6), { color: pc, bone: 'thigh' + side, k: 0.02, tag: 'pants', rough: pr });
      if (bottom.type !== 'shorts') {
        const cuff = lerp3(j.knee, j.ankle, end);
        S.add(SH.cone(j.knee, cuff, 0.064 * lw + T * 1.8, (0.052 * lw + T * 2) * flare), { color: pc, bone: 'shin' + side, k: 0.012, tag: 'pants', rough: pr });
        if (bottom.cuffs !== false) S.add(SH.torus(cuff, 0.054 * lw * flare + T, 0.008, eulerY(shinD)), { color: bottom.cuffC ?? shade(pc, 0.85), bone: 'shin' + side, k: 0.006, tag: 'pants', rough: pr });
      } else {
        S.add(SH.torus(lerp3(j.hip, j.knee, 0.86), 0.07 * lw + T * 1.6, 0.008, eulerY(thighD)), { color: shade(pc, 0.9), bone: 'thigh' + side, k: 0.006, tag: 'pants', rough: pr });
      }
      if (bottom.patch) S.add(SH.ellipsoid(add(j.knee, v3(0, 0.0, 0.055 * lw)), v3(0.035, 0.04, 0.02)), { color: bottom.patch, bone: 'shin' + side, k: 0.008, tag: 'pants', rough: 1 });
    });
    if (bottom.belt) {
      S.add(slab(inflate(pelvis, T * 2.4), [0, 1, 0], waistY - 0.012, waistY + 0.02), { color: bottom.belt, bone: 'hips', k: 0.004, tag: 'belt', rough: 0.5 });
      S.add(SH.box(v3(0, waistY + 0.004, 0.155 * W + 0.02 * belly), v3(0.03, 0.02, 0.012), 0.005), { color: 0xe6b84a, metal: 1, rough: 0.25, bone: 'hips', k: 0.003, tag: 'buckle' });
    }
    if (bottom.type === 'overalls') {
      // bib and straps
      S.add(SH.box(v3(0, chestY - 0.07, 0.14 * W + 0.03 * belly), v3(0.1, 0.09, 0.03), 0.02), { color: pc, bone: 'chest', k: 0.03, tag: 'pants', rough: pr });
      S.sym((s) => {
        S.add(SH.capsule(v3(s * 0.08, chestY + 0.01, 0.13 * W), v3(s * 0.11, chestY + 0.07, -0.02), 0.016), { color: pc, bone: 'chest', k: 0.01, tag: 'pants', rough: pr });
        S.add(SH.capsule(v3(s * 0.11, chestY + 0.07, -0.02), v3(s * 0.07, waistY + 0.04, -0.15 * W), 0.016), { color: pc, bone: 'chest', k: 0.01, tag: 'pants', rough: pr });
        S.add(SH.sphere(v3(s * 0.075, chestY - 0.005, 0.15 * W + 0.01), 0.013), { color: 0xd9b048, metal: 1, rough: 0.3, bone: 'chest', k: 0.003, tag: 'buckle' });
      });
    }
    if (bottom.type === 'skirt') {
      S.add(SH.cone(v3(0, waistY + 0.03, 0), v3(0, kneeY + 0.02, 0.01), 0.2 * W + 0.03, 0.24 * W + 0.04), { color: pc, bone: 'hips', k: 0.03, tag: 'pants', rough: pr });
      S.add(SH.torus(v3(0, kneeY + 0.01, 0.01), 0.24 * W + 0.04, 0.012), { color: shade(pc, 0.8), bone: 'hips', k: 0.01, tag: 'pants', rough: pr });
    }
  }
  // shirt
  if (top.type !== 'none') {
    const tc = top.color, tr = top.rough ?? 0.9;
    const neckCut = chestY + (top.type === 'tank' ? 0.07 : 0.095);
    const shirtTag = { color: tc, k: 0.008, tag: 'shirt', rough: tr };
    const keep = (s) => slab(s, [0, 1, 0], hemY, neckCut);
    if (!top.coat) {
      S.add(keep(inflate(bellyS, T)), { ...shirtTag, bone: 'spine' });
      S.add(keep(inflate(chestS, T)), { ...shirtTag, bone: 'chest' });
      S.add(keep(inflate(pelvis, T * 0.8)), { ...shirtTag, bone: 'hips' });
    }
    if (top.type === 'tank') {
      // carve arm holes by painting shoulders back to skin is not enough: add straps instead and keep shoulders bare
      S.paint(SH.custom((x, y, z) => Math.max(0.1 - Math.abs(x), chestY - 0.06 - y + (z < 0 ? -0.02 : 0)), [-0.4, chestY - 0.2, -0.3, 0.4, neckY, 0.3]), { color: skin, rough: 0.6, tags: ['shirt'] });
      S.paint(SH.custom((x, y, z) => Math.max(chestY - 0.035 - y, Math.abs(x) - 0.095, z > 0 ? 0.12 - z - (y - chestY) * 0.6 : -1), [-0.4, chestY - 0.2, -0.3, 0.4, neckY, 0.3]), { color: skin, rough: 0.6, tags: ['shirt'] });
    }
    if (top.type !== 'tank' && top.type !== 'vest' && !top.coat) {
      const sleeve = top.sleeve ?? (top.type === 'tshirt' || top.type === 'polo' ? 0.55 : 1.0);
      S.sym((s, side) => {
        const j = J[side];
        S.add(SH.sphere(add(j.shoulder, v3(-s * 0.01, -0.01, 0)), 0.066 * aw + T), { ...shirtTag, bone: 'arm' + side });
        if (sleeve <= 1) {
          const end = lerp3(j.shoulder, j.elbow, sleeve);
          S.add(SH.cone(j.shoulder, end, 0.062 * aw + T * (top.puffy ? 2.4 : 1.5), 0.05 * aw + 0.012 * (1 - sleeve) + T * (top.puffy ? 2.4 : 1.5)), { ...shirtTag, bone: 'arm' + side });
          S.add(SH.torus(end, (0.05 + 0.012 * (1 - sleeve)) * aw + T * 1.4, 0.007, eulerY(sub(j.elbow, j.shoulder))), { ...shirtTag, color: top.cuff ?? shade(tc, 0.85), bone: 'arm' + side, k: 0.005 });
        } else {
          S.add(SH.cone(j.shoulder, j.elbow, 0.062 * aw + T * 1.6, 0.052 * aw + T * 1.6), { ...shirtTag, bone: 'arm' + side });
          const fend = lerp3(j.elbow, j.wrist, top.rolled ? 0.45 : 0.86);
          S.add(SH.cone(j.elbow, fend, 0.052 * aw + T * 1.6, 0.046 * aw + T * 1.6), { ...shirtTag, bone: 'fore' + side });
          S.add(SH.torus(fend, 0.046 * aw + T * 1.8, top.rolled ? 0.013 : 0.008, eulerY(sub(j.wrist, j.elbow))), { ...shirtTag, color: top.cuff ?? shade(tc, 0.88), bone: 'fore' + side, k: 0.005 });
        }
      });
    }
    // hem ridge
    S.add(slab(inflate(top.hemOn === 'belly' ? bellyS : pelvis, T * 1.8), [0, 1, 0], hemY, hemY + 0.014), { ...shirtTag, color: top.hemC ?? shade(tc, 0.9), bone: 'hips', k: 0.004 });
    // collar
    if (top.collar) {
      S.add(SH.torus(v3(0, neckCut - 0.012, 0.005), 0.07 * Math.sqrt(W) + 0.012, 0.014, v3(-0.12, 0, 0)), { ...shirtTag, color: top.collar === true ? tc : top.collar, bone: 'chest', k: 0.008 });
    }
    if (top.buttons) for (let b = 0; b < 4; b++) {
      const yy = neckCut - 0.05 - b * 0.06;
      if (yy < hemY + 0.03) break;
      const zz = yy > chestY - 0.1 ? 0.15 * W : 0.16 * W + 0.07 * belly;
      S.add(SH.sphere(v3(0, yy, zz + 0.012), 0.009), { color: top.buttons, rough: 0.3, bone: yy > chestY - 0.06 ? 'chest' : 'spine', k: 0.006, tag: 'button' });
    }
    if (top.pattern === 'plaid') {
      const c1 = linHex(tc), c2 = linHex(top.color2 ?? 0x222222), c3 = linHex(shade(tc, 0.6));
      const band = (u) => { const f = u - Math.floor(u); return Math.max(0, Math.min(1, (Math.abs(f - 0.5) - 0.36) * 12)); };
      const sq = (u) => 0.5 + 0.5 * Math.max(-1, Math.min(1, Math.sin(u * Math.PI) * 4));
      S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), {
        tags: ['shirt'], fn: (x, y, z) => {
          const u = (x + z * 0.3) / 0.05, w = y / 0.05;
          const a = sq(u) * sq(w) + (1 - sq(u)) * (1 - sq(w));
          const line = Math.max(band(u), band(w));
          const r = [0, 1, 2].map((i) => c1[i] * a + c3[i] * (1 - a));
          return r.map((v, i) => v * (1 - line * 0.85) + c2[i] * line * 0.85);
        },
      });
    } else if (top.pattern === 'stripes') {
      const c1 = linHex(tc), c2 = linHex(top.color2 ?? 0xffffff);
      S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['shirt'], fn: (x, y) => { const t = Math.max(0, Math.min(1, 0.5 + Math.sin(y / 0.04 * Math.PI) * 3)); return c1.map((v, i) => v * t + c2[i] * (1 - t)); } });
    } else if (top.pattern === 'tracksuit') {
      const c2 = linHex(top.color2 ?? 0xffffff);
      S.paint(SH.custom((x, y, z) => Math.abs(Math.abs(x) - 0.06) - 0.018 + (z < 0 ? 1 : 0), [-9, -9, -9, 9, 9, 9]), { tags: ['shirt'], color: top.color2 ?? 0xffffff });
      S.paint(SH.custom((x, y, z) => (Math.abs(x) > 0.2 ? Math.abs(z) - 0.012 : 1), [-9, -9, -9, 9, 9, 9]), { tags: ['shirt', 'pants'], color: top.color2 ?? 0xffffff });
      void c2;
    }
    if (top.logo) S.paint(SH.sphere(v3(top.logo.x ?? 0.07, chestY - 0.03, 0.16 * W), top.logo.r ?? 0.03), { color: top.logo.color, tags: ['shirt'] });
    if (top.backText) S.paint(SH.box(v3(0, chestY - 0.04, -0.15 * W), v3(0.12, 0.035, 0.1), 0.01), { color: top.backText, tags: ['shirt'] });
    if (top.vest) {
      S.add(keep(inflate(chestS, T * 2.6)), { color: top.vest, bone: 'chest', k: 0.006, tag: 'vest', rough: 0.85 });
      S.add(keep(inflate(bellyS, T * 2.4)), { color: top.vest, bone: 'spine', k: 0.006, tag: 'vest', rough: 0.85 });
      S.paint(SH.custom((x, y, z) => (z > 0 ? Math.abs(x) - 0.03 - (neckCut - y) * 0.18 : 1), [-9, -9, -9, 9, 9, 9]), { color: tc, tags: ['vest'] });
    }
    if (top.coat) {
      // long coat tail hanging to knees
      S.add(SH.cone(v3(0, waistY + 0.02, -0.01), v3(0, kneeY + 0.03, -0.02), 0.205 * W + 0.035 * belly + 0.02, 0.21 * W + 0.04), { color: top.coat, bone: 'hips', k: 0.02, tag: 'coat', rough: 0.85 });
      S.add(keep(inflate(chestS, T * 2.2)), { color: top.coat, bone: 'chest', k: 0.006, tag: 'coat', rough: 0.85 });
      S.add(keep(inflate(bellyS, T * 2.0)), { color: top.coat, bone: 'spine', k: 0.006, tag: 'coat', rough: 0.85 });
      S.paint(SH.custom((x, y, z) => (z > 0 ? Math.abs(x) - 0.025 - (neckCut - y) * 0.2 : 1), [-9, -9, -9, 9, 9, 9]), { color: tc, tags: ['coat'] });
      S.sym((s, side) => {
        const j = J[side];
        S.add(SH.cone(j.shoulder, j.elbow, 0.062 * aw + T * 2.6, 0.052 * aw + T * 2.6), { color: top.coat, bone: 'arm' + side, k: 0.006, tag: 'coat', rough: 0.85 });
        const fend = lerp3(j.elbow, j.wrist, 0.85);
        S.add(SH.cone(j.elbow, fend, 0.052 * aw + T * 2.6, 0.048 * aw + T * 2.8), { color: top.coat, bone: 'fore' + side, k: 0.006, tag: 'coat', rough: 0.85 });
        S.add(SH.sphere(add(j.shoulder, v3(-s * 0.01, -0.01, 0)), 0.066 * aw + T * 2.4), { color: top.coat, bone: 'arm' + side, k: 0.006, tag: 'coat', rough: 0.85 });
      });
      S.sym((s) => S.add(SH.cone(v3(s * 0.03, neckCut - 0.005, 0.1), v3(s * 0.09, chestY - 0.07, 0.16 * W + 0.01), 0.018, 0.012), { color: shade(top.coat, 0.92), bone: 'chest', k: 0.008, tag: 'coat' }));
    }
    if (top.tie) {
      S.add(SH.box(v3(0, neckCut - 0.02, 0.135 * W + 0.012), v3(0.018, 0.016, 0.012), 0.008), { color: top.tie, bone: 'chest', k: 0.004, tag: 'tie' });
      if (top.bowtie) S.sym((s) => S.add(SH.ellipsoid(v3(s * 0.035, neckCut - 0.02, 0.138 * W + 0.01), v3(0.032, 0.022, 0.012), v3(0, 0, s * 0.2)), { color: top.tie, bone: 'chest', k: 0.006, tag: 'tie' }));
      else S.add(SH.cone(v3(0, neckCut - 0.04, 0.145 * W + 0.014), v3(0, chestY - 0.13, 0.16 * W + 0.05 * belly + 0.014), 0.017, 0.026), { color: top.tie, bone: 'chest', k: 0.004, tag: 'tie' });
    }
  }

  // ---- hair ----
  const hair = d.hair ?? { style: 'short' };
  const hb = { color: hairC, bone: 'head', tag: 'hair', rough: 0.85 };
  const hw = d.headW ?? 1, hh = d.headH ?? 1;
  const crown = SH.ellipsoid(v3(0, hcY + 0.035 * HS, -0.02 * HS), v3(0.168 * HS * hw, 0.168 * HS * hh, 0.16 * HS));
  switch (hair.style) {
    case 'short':
      S.add(SH.cut(SH.cut(crown, [0, -1, 0], -(hcY + 0.02 * HS)), [0, -0.5, 1], 0.06 * HS - (hcY + 0.02 * HS) * 0.5), { ...hb, k: 0.01 });
      break;
    case 'pompadour':
      S.add(SH.cut(crown, [0, -1, 0.3], -(hcY + 0.04 * HS)), { ...hb, k: 0.012 });
      S.add(SH.ellipsoid(v3(0, hcY + 0.15 * HS, 0.07 * HS), v3(0.11 * HS, 0.07 * HS, 0.1 * HS), v3(-0.4, 0, 0)), { ...hb, k: 0.04 });
      break;
    case 'curly': {
      S.add(SH.cut(crown, [0, -1, 0.4], -(hcY + 0.0)), { ...hb, k: 0.012 });
      const n = hair.n ?? 46;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const th = Math.acos(1 - 1.25 * t), ph = i * 2.399963;
        const dirx = Math.sin(th) * Math.cos(ph), diry = Math.cos(th), dirz = Math.sin(th) * Math.sin(ph);
        if (dirz > 0.55 && diry < 0.55) continue;
        const R = 0.175 * HS * (hair.size ?? 1.12);
        S.add(SH.sphere(v3(dirx * R * hw * 1.08, hcY + 0.04 * HS + diry * R * 1.05, dirz * R - 0.02), 0.05 * HS * (0.85 + hash3(i, 1, 2) * 0.35)), { ...hb, k: 0.02 });
      }
      break;
    }
    case 'mullet':
      S.add(SH.cut(crown, [0, -1, 0.35], -(hcY + 0.03 * HS)), { ...hb, k: 0.012 });
      S.add(SH.ellipsoid(v3(0, hcY - 0.05 * HS, -0.11 * HS), v3(0.13 * HS, 0.13 * HS, 0.07 * HS)), { ...hb, k: 0.04 });
      S.add(SH.ellipsoid(v3(0, hcY + 0.13 * HS, 0.06 * HS), v3(0.12 * HS, 0.06 * HS, 0.09 * HS), v3(-0.3, 0, 0)), { ...hb, k: 0.03 });
      break;
    case 'bob':
      S.add(SH.cut(SH.ellipsoid(v3(0, hcY + 0.02 * HS, -0.015), v3(0.185 * HS, 0.19 * HS, 0.175 * HS)), [0, -0.3, 1], 0.1 * HS - (hcY) * 0.3), { ...hb, k: 0.012 });
      S.add(SH.cut(SH.ellipsoid(v3(0, hcY - 0.06 * HS, -0.02), v3(0.2 * HS, 0.1 * HS, 0.17 * HS)), [0, 0, 1], 0.05 * HS), { ...hb, k: 0.04 });
      S.add(SH.ellipsoid(v3(0.03, hcY + 0.12 * HS, 0.12 * HS), v3(0.13 * HS, 0.05 * HS, 0.05 * HS), v3(0, 0, -0.2)), { ...hb, k: 0.03 });
      break;
    case 'bun':
      S.add(SH.cut(crown, [0, -1, 0.2], -(hcY + 0.02 * HS)), { ...hb, k: 0.01 });
      S.add(SH.sphere(v3(0, hcY + 0.2 * HS, -0.05 * HS), 0.08 * HS), { ...hb, k: 0.03 });
      S.add(SH.torus(v3(0, hcY + 0.17 * HS, -0.04 * HS), 0.065 * HS, 0.02 * HS, v3(-0.4, 0, 0)), { ...hb, k: 0.02 });
      break;
    case 'sides':
      S.sym((s) => S.add(SH.ellipsoid(v3(s * 0.14 * HS, hcY + 0.03 * HS, -0.05 * HS), v3(0.06 * HS, 0.08 * HS, 0.09 * HS)), { ...hb, k: 0.04 }));
      S.add(SH.ellipsoid(v3(0, hcY + 0.03 * HS, -0.13 * HS), v3(0.12 * HS, 0.08 * HS, 0.05 * HS)), { ...hb, k: 0.04 });
      if (hair.wild) for (let i = 0; i < 10; i++) {
        const s = i < 5 ? 1 : -1, a = (i % 5) / 4;
        S.add(SH.sphere(v3(s * (0.17 + 0.02 * a) * HS, hcY + (0.08 - a * 0.1) * HS, (-0.02 - a * 0.08) * HS), 0.04 * HS), { ...hb, k: 0.03 });
      }
      break;
    case 'slick':
      S.add(SH.cut(crown, [0, -1, 0.15], -(hcY + 0.045 * HS)), { ...hb, k: 0.008, rough: 0.25 });
      break;
    case 'bald': default: break;
  }
  // ---- headwear ----
  const hat = d.hat;
  if (hat) {
    const hc = hat.color ?? 0xd03030;
    const top = hcY + 0.06 * HS;
    if (hat.type === 'cap' || hat.type === 'capback') {
      const back = hat.type === 'capback';
      S.add(SH.cut(SH.ellipsoid(v3(0, top, -0.01), v3(0.172 * HS * hw, 0.14 * HS, 0.165 * HS)), [0, -1, 0], -(top - 0.005)), { color: hc, bone: 'head', k: 0.01, tag: 'hat', rough: 0.8 });
      S.add(SH.box(v3(0, top - 0.006, back ? -0.185 * HS : 0.175 * HS), v3(0.1 * HS, 0.008, 0.085 * HS), 0.007, v3(back ? -0.18 : 0.18, 0, 0)), { color: hat.brim ?? hc, bone: 'head', k: 0.02, tag: 'hat', rough: 0.8 });
      S.add(SH.sphere(v3(0, top + 0.14 * HS, -0.01), 0.014), { color: hat.brim ?? hc, bone: 'head', k: 0.005, tag: 'hat' });
      if (hat.logo) S.paint(SH.sphere(v3(0, top + 0.07 * HS, back ? -0.17 * HS : 0.16 * HS), 0.035), { color: hat.logo, tags: ['hat'] });
    } else if (hat.type === 'beanie') {
      S.add(SH.cut(SH.ellipsoid(v3(0, top - 0.01, -0.015), v3(0.176 * HS * hw, 0.17 * HS, 0.17 * HS)), [0, -1, 0], -(top - 0.04)), { color: hc, bone: 'head', k: 0.012, tag: 'hat', rough: 1 });
      S.add(slab(SH.ellipsoid(v3(0, top - 0.01, -0.015), v3(0.186 * HS * hw, 0.17 * HS, 0.18 * HS)), [0, 1, 0], top - 0.045, top + 0.0), { color: shade(hc, 0.85), bone: 'head', k: 0.006, tag: 'hat', rough: 1 });
      S.add(SH.sphere(v3(0, top + 0.17 * HS, -0.02), 0.035 * HS), { color: hat.pom ?? 0xffffff, bone: 'head', k: 0.012, tag: 'hat', rough: 1 });
      S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['hat'], fn: (x, y, z, c) => (Math.floor(Math.atan2(x, z) * 12) & 1 ? c : c.map((v) => v * 0.86)) });
    } else if (hat.type === 'beret') {
      S.add(SH.ellipsoid(v3(0.03, top + 0.06 * HS, -0.01), v3(0.19 * HS, 0.05 * HS, 0.18 * HS), v3(0, 0, -0.2)), { color: hc, bone: 'head', k: 0.02, tag: 'hat', rough: 0.95 });
      S.add(SH.capsule(v3(0.03, top + 0.1 * HS, 0), v3(0.035, top + 0.125 * HS, 0), 0.008), { color: hc, bone: 'head', k: 0.005, tag: 'hat' });
    } else if (hat.type === 'police' || hat.type === 'security') {
      S.add(SH.cyl(v3(0, top + 0.03, 0.0), 0.165 * HS * hw, 0.05 * HS, 0.02), { color: hc, bone: 'head', k: 0.012, tag: 'hat', rough: 0.7 });
      S.add(SH.ellipsoid(v3(0, top + 0.085 * HS, 0.02), v3(0.2 * HS, 0.045 * HS, 0.2 * HS)), { color: hc, bone: 'head', k: 0.02, tag: 'hat', rough: 0.7 });
      S.add(SH.box(v3(0, top - 0.005, 0.17 * HS), v3(0.12 * HS, 0.008, 0.06 * HS), 0.007, v3(0.35, 0, 0)), { color: 0x111111, bone: 'head', k: 0.008, tag: 'hat', rough: 0.2 });
      S.add(SH.ellipsoid(v3(0, top + 0.05 * HS, 0.165 * HS * 1.02), v3(0.03, 0.035, 0.012)), { color: hat.badge ?? 0xe9c24c, metal: 1, rough: 0.3, bone: 'head', k: 0.004, tag: 'badge' });
    } else if (hat.type === 'headband') {
      S.add(slab(inflate(headS, 0.012), [0, 1, 0], hcY + 0.06 * HS, hcY + 0.1 * HS), { color: hc, bone: 'head', k: 0.004, tag: 'hat', rough: 0.95 });
    } else if (hat.type === 'fedora') {
      S.add(SH.cyl(v3(0, top + 0.06 * HS, -0.01), 0.12 * HS, 0.07 * HS, 0.03), { color: hc, bone: 'head', k: 0.02, tag: 'hat', rough: 0.8 });
      S.add(SH.cyl(v3(0, top + 0.0, -0.01), 0.21 * HS, 0.01, 0.008, v3(-0.1, 0, 0)), { color: hc, bone: 'head', k: 0.02, tag: 'hat', rough: 0.8 });
      S.add(SH.cyl(v3(0, top + 0.02 * HS, -0.01), 0.125 * HS, 0.018, 0.005), { color: hat.band ?? 0x111111, bone: 'head', k: 0.004, tag: 'hat' });
      S.sub(SH.ellipsoid(v3(0, top + 0.15 * HS, -0.01), v3(0.02, 0.04, 0.09)), { color: shade(hc, 0.7), k: 0.02 });
    }
  }
  // ---- facial hair ----
  if (d.mustache) {
    const mc = d.mustache.color ?? hairC;
    const big = d.mustache.size ?? 1;
    S.sym((s) => S.add(SH.ellipsoid(v3(s * 0.035 * HS * big, mouthY + 0.045 * HS, faceZ + 0.005), v3(0.042 * HS * big, 0.02 * HS * big, 0.022 * HS), v3(0, s * -0.2, s * (d.mustache.curl ? 0.45 : 0.18))), { color: mc, bone: 'head', k: 0.012, tag: 'stache', rough: 0.95 }));
  }
  if (d.beard) {
    S.add(SH.cut(inflate(SH.ellipsoid(v3(0, mouthY - 0.015 * HS, 0.045 * HS), v3(0.12 * HS * jw, 0.075 * HS, 0.105 * HS)), 0.018), [0, 1, 0], mouthY - 0.01), { color: d.beard.color ?? hairC, bone: 'jaw', k: 0.015, tag: 'beard', rough: 1 });
  }
  if (d.stubble) S.paint(SH.custom((x, y, z) => Math.max(y - (mouthY + 0.01), z < 0 ? 1 : -1, mouthY - 0.1 * HS - y), [-0.3, 0, -0.3, 0.3, 3, 0.3]), { tags: ['skin'], feather: 0.02, fn: (x, y, z, c) => c.map((v, i) => v * (i === 2 ? 0.86 : 0.8)) });
  if (d.freckles) for (let i = 0; i < 18; i++) {
    const sd = i < 9 ? 1 : -1, a = hash3(i, 7, 1), b = hash3(i, 3, 9);
    S.paint(SH.sphere(v3(sd * (0.045 + a * 0.06) * HS, eyeY - (0.035 + b * 0.04) * HS, faceZ + 0.03 * HS), 0.0065 * HS), { color: shade(skin, 0.68), tags: ['skin', 'nose'] });
  }
  if (d.blush) S.sym((s) => S.paint(SH.sphere(v3(s * 0.09 * HS, hcY - 0.04 * HS, 0.11 * HS), 0.03 * HS), { feather: 0.02, tags: ['skin'], fn: (x, y, z, c) => [c[0] * 1.05 + 0.04, c[1] * 0.8, c[2] * 0.82] }));

  // ---- accessories ----
  if (d.glasses) {
    const gc = d.glasses.color ?? 0x1a1a1a;
    const gr = eyeR * 1.35;
    S.sym((s) => S.add(SH.torus(v3(s * eyeX, eyeY, eyeZ + eyeR + 0.012), gr, 0.008 * (d.glasses.thick ?? 1), v3(Math.PI / 2, 0, 0)), { color: gc, rough: 0.3, metal: d.glasses.metal ? 1 : 0, bone: 'head', k: 0.004, tag: 'glasses' }));
    S.add(SH.capsule(v3(-eyeX + gr * 0.8, eyeY + 0.01, eyeZ + eyeR + 0.014), v3(eyeX - gr * 0.8, eyeY + 0.01, eyeZ + eyeR + 0.014), 0.006), { color: gc, rough: 0.3, bone: 'head', k: 0.004, tag: 'glasses' });
    S.sym((s) => S.add(SH.capsule(v3(s * (eyeX + gr), eyeY, eyeZ + eyeR + 0.01), v3(s * 0.155 * HS, eyeY + 0.005, -0.02), 0.006), { color: gc, rough: 0.3, bone: 'head', k: 0.006, tag: 'glasses' }));
  }
  if (d.goggles) {
    S.add(slab(inflate(headS, 0.01), [0, 1, 0], hcY + 0.075 * HS, hcY + 0.1 * HS), { color: 0x333333, bone: 'head', k: 0.004, tag: 'strap', rough: 0.9 });
    S.sym((s) => S.add(SH.cyl(v3(s * eyeX, hcY + 0.1 * HS, faceZ - 0.015), 0.04 * HS, 0.022, 0.01, v3(Math.PI / 2 - 0.5, 0, 0)), { color: d.goggles, rough: 0.2, metal: 0.6, bone: 'head', k: 0.006, tag: 'goggles' }));
  }
  if (d.chain) {
    const gc = 0xf2c14e;
    S.add(SH.torus(v3(0, chestY + 0.03, 0.03), 0.105 * Math.sqrt(W), 0.011, v3(-0.55, 0, 0)), { color: gc, rough: 0.25, metal: 1, bone: 'chest', k: 0.004, tag: 'chain' });
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['chain'], fn: (x, y, z, c) => (Math.floor(Math.atan2(x, z - 0.03) * 30) & 1 ? c : c.map((v) => v * 0.7)) });
    S.add(SH.cyl(v3(0, chestY - 0.07, 0.165 * W + 0.04 * belly), 0.035, 0.007, 0.004, v3(Math.PI / 2 - 0.25, 0, 0)), { color: gc, rough: 0.2, metal: 1, bone: 'chest', k: 0.003, tag: 'medal' });
  }
  if (d.backpack) {
    S.add(SH.cyl(v3(0, chestY - 0.08, -0.21 * W), 0.075, 0.13, 0.04), { color: d.backpack, rough: 0.35, metal: 0.6, bone: 'chest', k: 0.02, tag: 'pack' });
    S.add(SH.cyl(v3(0, chestY + 0.07, -0.21 * W), 0.03, 0.03, 0.01), { color: 0x333333, rough: 0.4, metal: 0.8, bone: 'chest', k: 0.008, tag: 'pack' });
    S.add(SH.torus(v3(0, chestY - 0.03, -0.21 * W), 0.08, 0.008), { color: 0xffd23f, rough: 0.5, bone: 'chest', k: 0.004, tag: 'pack' });
    S.sym((s) => S.add(SH.capsule(v3(s * 0.1, chestY + 0.06, -0.12), v3(s * 0.11, chestY - 0.14, 0.15 * W), 0.014), { color: 0x2a2a2a, bone: 'chest', k: 0.006, tag: 'strap', rough: 0.9 }));
  }
  if (d.rope) {
    S.add(SH.torus(v3(0, chestY - 0.06, 0.0), 0.18 * W + 0.02, 0.018, v3(0, 0, 0.75)), { color: 0xc9a46a, bone: 'chest', k: 0.006, tag: 'rope', rough: 1 });
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['rope'], fn: (x, y, z, c) => (Math.floor((x + y + z) * 120) & 1 ? c : c.map((v) => v * 0.75)) });
  }
  if (d.toolbelt) {
    S.add(slab(inflate(pelvis, T * 3), [0, 1, 0], waistY - 0.03, waistY + 0.005), { color: 0x6b4428, bone: 'hips', k: 0.004, tag: 'belt', rough: 0.7 });
    S.sym((s) => S.add(SH.box(v3(s * 0.15, waistY - 0.05, 0.07), v3(0.035, 0.045, 0.025), 0.01, v3(0, s * 0.8, 0)), { color: 0x7d5232, bone: 'hips', k: 0.008, tag: 'belt', rough: 0.7 }));
  }
  if (d.tape) S.add(SH.torus(v3(-0.17 * W, waistY - 0.02, 0.06), 0.04, 0.016, v3(0, 0, Math.PI / 2)), { color: 0xc99a5a, bone: 'hips', k: 0.006, tag: 'tape', rough: 0.6 });
  if (d.earring) S.add(SH.torus(v3(0.162 * HS * hw, hcY - 0.06 * HS, -0.005), 0.012, 0.0035, v3(0, 0, Math.PI / 2)), { color: 0xf2c14e, metal: 1, rough: 0.2, bone: 'head', k: 0.002, tag: 'jewel' });
  if (d.watch) S.add(SH.torus(lerp3(J.L.elbow, J.L.wrist, 0.82), 0.05 * aw, 0.009, eulerY(sub(J.L.wrist, J.L.elbow))), { color: 0xf2c14e, metal: 1, rough: 0.25, bone: 'foreL', k: 0.003, tag: 'jewel' });
  if (d.bandaid) S.add(SH.box(v3(0.05 * HS, eyeY - 0.07 * HS, faceZ + 0.02), v3(0.03, 0.01, 0.01), 0.005, v3(0, 0.3, 0.4)), { color: 0xf0c8a0, bone: 'head', k: 0.004, tag: 'bandaid' });
  if (d.pearls) for (let i = 0; i < 16; i++) {
    const a = (i / 15 - 0.5) * 2.4;
    S.add(SH.sphere(v3(Math.sin(a) * 0.1 * Math.sqrt(W), chestY + 0.035 - Math.cos(a) * 0.02 - (1 - Math.abs(a) / 1.2) * 0.03, 0.055 + Math.cos(a) * 0.07), 0.012), { color: 0xf8f4ec, rough: 0.15, metal: 0.2, bone: 'chest', k: 0.002, tag: 'pearl' });
  }
  if (d.extra) d.extra(S, { J, hcY, chestY, waistY, hipY, kneeY, eyeY, mouthY, faceZ, HS, W });

  return { sculpt: S, meta: { eyeR, eyeX, eyeY, eyeZ, hcY, chestY, waistY, hipY, kneeY, neckY, J, height: hcY + 0.17 * HS, iris: d.iris ?? 0x4a3020, lids: d.lids ?? -0.55, skin, lidColor: d.lidColor ?? skin } };
}

// first-person forearm + hand (rigid), pointing along -Z, palm facing inward (+x for right hand)
export function sculptFPArm(d, side = 1) {
  const S = new Sculpt();
  const skin = d.skin ?? 0xe8b08a, hand = d.gloves ?? skin;
  const top = d.top ?? { color: 0x3355aa };
  const sleeveC = top.coat ?? (top.type === 'tank' || (top.sleeve ?? 1) < 0.7 ? skin : top.color);
  const elbow = [0, 0, 0.32], wrist = [0, 0, 0];
  S.add(SH.cone(elbow, wrist, 0.052, 0.044), { color: skin, k: 0.03, tag: 'arm' });
  if (sleeveC !== skin) {
    S.add(SH.cone(elbow, [0, 0, 0.11], 0.06, 0.054), { color: sleeveC, k: 0.008, tag: 'sleeve', rough: 0.9 });
    S.add(SH.torus([0, 0, 0.11], 0.054, 0.009, [Math.PI / 2, 0, 0]), { color: shadeHex(sleeveC, 0.88), k: 0.005, tag: 'sleeve', rough: 0.9 });
  }
  if (d.watch && side < 0) S.add(SH.torus([0, 0, 0.04], 0.047, 0.009, [Math.PI / 2, 0, 0]), { color: 0xf2c14e, metal: 1, rough: 0.25, k: 0.003 });
  const palm = [0, 0, -0.055];
  S.add(SH.ellipsoid(palm, [0.03, 0.046, 0.052]), { color: hand, k: 0.03, tag: 'hand' });
  for (let f = 0; f < 3; f++) {
    const off = (f - 1) * 0.027;
    const base = [side * -0.006, off, -0.095];
    const mid = [side * -0.016, off * 1.05, -0.135];
    const tip = [side * -0.04, off * 1.05, -0.155];
    S.add(SH.cone(base, mid, 0.019, 0.017), { color: hand, k: 0.012, tag: 'hand' });
    S.add(SH.cone(mid, tip, 0.017, 0.015), { color: hand, k: 0.012, tag: 'hand' });
  }
  S.add(SH.cone([side * -0.012, -0.045, -0.035], [side * -0.03, -0.07, -0.085], 0.02, 0.017), { color: hand, k: 0.014, tag: 'hand' });
  const g = S.build({ cell: 0.006, skin: false });
  return g;
}
function shadeHex(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); }
