// Building kit: accumulates world geometry per material (merged into few draw calls) + static colliders.
// Everything is placed inside a transform stack (push/pop) so buildings & furniture are authored locally.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paintGeo, toyMaterial } from '../sculpt/toymat.js';
import { R, G, groups, ALL } from '../game/physics.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const rbCache = new Map();

export const toyMat = () => toyMaterial({ rim: 0.35 });

function localUV(g, cx, cy, cz, scale) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, y = p.getY(i) + cy, z = p.getZ(i) + cz;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
    uv.setXY(i, u / scale, v / scale);
  }
  g.setAttribute('uv', uv);
  return g;
}

export class Builder {
  constructor(phys, name = 'chunk') {
    this.phys = phys;
    this.name = name;
    this.mats = new Map();
    this.toy = [];
    this.toyNoShadow = [];
    this.stack = [new THREE.Matrix4()];
    this.rots = [0];
    this.colliders = [];
    this.lights = [];
    this.glass = [];
    this.doors = [];
    this.marks = {}; // named points
    this.extra = []; // separate objects (signs etc.)
    this.floors = []; // world-space floor slabs, for placing furniture on top
    this.openings = []; // walk-through openings (doorways), for layout checks
  }
  get M() { return this.stack[this.stack.length - 1]; }
  get RY() { return this.rots[this.rots.length - 1]; }
  push(x, y, z, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry);
    m.setPosition(x, y, z);
    this.stack.push(this.M.clone().multiply(m));
    this.rots.push(this.RY + ry);
    return this;
  }
  pop() { this.stack.pop(); this.rots.pop(); return this; }
  wp(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  mark(name, x, y, z, ry = 0) { this.marks[name] = { p: this.wp(x, y, z), ry: this.RY + ry }; return this.marks[name]; }

  _xf(o, x, y, z) {
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    return new THREE.Matrix4().multiplyMatrices(this.M, _m);
  }
  addMat(mat, geo) {
    if (!this.mats.has(mat)) this.mats.set(mat, []);
    this.mats.get(mat).push(geo);
  }
  // textured box (center coords)
  box(mat, x, y, z, sx, sy, sz, o = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    localUV(g, x, y, z, mat.userData.texScale ?? 1);
    g.applyMatrix4(this._xf(o, x, y, z));
    this.addMat(mat, g);
    if (o.collide !== false) this.col(x, y, z, sx / 2, sy / 2, sz / 2, o.ry || 0, o.data, o.group);
    return g;
  }
  // flat textured quad on floor / wall (decals, rugs, posters). normal +Y by default
  quad(mat, x, y, z, sx, sz, o = {}) {
    const g = new THREE.PlaneGeometry(sx, sz);
    g.rotateX(-Math.PI / 2);
    if (o.uv01) { /* keep 0..1 uvs */ } else localUV(g, x, y, z, mat.userData.texScale ?? 1);
    g.applyMatrix4(this._xf(o, x, y, z));
    this.addMat(mat, g);
    return g;
  }
  // toy (vertex colored) rounded box
  tbox(color, x, y, z, sx, sy, sz, o = {}) {
    const mn = Math.min(sx, sy, sz);
    let r = Math.min(o.r ?? 0.02, sx / 2 - 1e-4, sy / 2 - 1e-4, sz / 2 - 1e-4);
    if (mn < 0.1 && !o.keepRound) r = 0;
    const seg = o.seg ?? (r < 0.03 ? 1 : 2);
    const key = `${sx.toFixed(3)},${sy.toFixed(3)},${sz.toFixed(3)},${r.toFixed(3)},${seg}`;
    let base = rbCache.get(key);
    if (!base) {
      base = r > 0.004 ? new RoundedBoxGeometry(sx, sy, sz, seg, r) : new THREE.BoxGeometry(sx, sy, sz);
      base.deleteAttribute('uv');
      if (!base.index) base = base.toNonIndexed();
      rbCache.set(key, base);
    }
    const g = base.clone();
    paintGeo(g, color, o.rough ?? 0.6, o.metal ?? 0, o.emit ?? 0);
    g.applyMatrix4(this._xf(o, x, y, z));
    (o.noShadow ? this.toyNoShadow : this.toy).push(g);
    if (o.collide) this.col(x, y, z, sx / 2, sy / 2, sz / 2, o.ry || 0, o.data, o.group);
    return g;
  }
  tcyl(color, x, y, z, rt, rb, h, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 16, 1, !!o.open);
    g.deleteAttribute('uv');
    paintGeo(g, color, o.rough ?? 0.55, o.metal ?? 0, o.emit ?? 0);
    g.applyMatrix4(this._xf(o, x, y, z));
    (o.noShadow ? this.toyNoShadow : this.toy).push(g);
    if (o.collide) {
      const w = this.wp(x, y, z);
      const r = Math.max(rt, rb);
      if (o.rx || o.rz) this.col(x, y, z, r, h / 2, r, o.ry || 0);
      else {
        this.colliders.push(this.phys.addStaticCyl(w.x, w.y, w.z, h / 2, r, o.data));
        if (this._furn > 0) (this.furnCols ||= []).push({ p: w, hx: r, hy: h / 2, hz: r, ry: 0 });
      }
    }
    return g;
  }
  tsph(color, x, y, z, r, o = {}) {
    const g = new THREE.SphereGeometry(r, o.ws ?? 14, o.hs ?? 10, 0, Math.PI * 2, 0, o.half ? Math.PI / 2 : Math.PI);
    g.deleteAttribute('uv');
    paintGeo(g, color, o.rough ?? 0.5, o.metal ?? 0, o.emit ?? 0);
    g.applyMatrix4(this._xf(o, x, y, z));
    (o.noShadow ? this.toyNoShadow : this.toy).push(g);
    return g;
  }
  ttorus(color, x, y, z, R0, r, o = {}) {
    const g = new THREE.TorusGeometry(R0, r, 8, o.seg ?? 20, o.arc ?? Math.PI * 2);
    g.deleteAttribute('uv');
    paintGeo(g, color, o.rough ?? 0.4, o.metal ?? 0, o.emit ?? 0);
    g.applyMatrix4(this._xf(o, x, y, z));
    this.toy.push(g);
    return g;
  }
  // arbitrary geometry (will be painted)
  tgeo(geo, color, x, y, z, o = {}) {
    const g = geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.color) paintGeo(g, color, o.rough ?? 0.55, o.metal ?? 0, o.emit ?? 0);
    else if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'rme'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(this._xf(o, x, y, z));
    (o.noShadow ? this.toyNoShadow : this.toy).push(g);
    return g;
  }
  // geometry with its own material (not merged with toys); textured signs etc.
  mesh(geo, mat, x, y, z, o = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.applyMatrix4(this._xf(o, x, y, z));
    m.castShadow = !!o.cast; m.receiveShadow = o.receive ?? true;
    this.extra.push(m);
    return m;
  }
  col(x, y, z, hx, hy, hz, ry = 0, data = null, group = G.STATIC) {
    const w = this.wp(x, y, z);
    const c = this.phys.addStaticBox(w.x, w.y, w.z, hx, hy, hz, this.RY + ry, data, group);
    this.colliders.push(c);
    if (this._furn > 0) (this.furnCols ||= []).push({ p: w, hx, hy, hz, ry: this.RY + ry });
    return c;
  }
  light(x, y, z, color, intensity, dist, opts = {}) {
    this.lights.push({ pos: this.wp(x, y, z), color, intensity, dist, opts });
  }

  // ---------- architecture ----------
  // wall along X at z, +z side gets matP, -z side gets matN. openings: [{at, w, y, h, kind}] (at = center x)
  wallX(z, x0, x1, y0, h, t, matP, matN, openings = [], o = {}) { this._wall('x', z, x0, x1, y0, h, t, matP, matN, openings, o); }
  wallZ(x, z0, z1, y0, h, t, matP, matN, openings = [], o = {}) { this._wall('z', x, z0, z1, y0, h, t, matP, matN, openings, o); }
  _wall(axis, f, a0, a1, y0, h, t, matP, matN, ops, o) {
    const segs = [];
    const sorted = [...ops].sort((a, b) => a.at - b.at);
    let cur = a0;
    for (const op of sorted) {
      const s = op.at - op.w / 2, e = op.at + op.w / 2;
      if (s > cur + 1e-3) segs.push([cur, s, 0, h]);
      if (op.y > 1e-3) segs.push([s, e, 0, op.y]);
      if (op.y + op.h < h - 1e-3) segs.push([s, e, op.y + op.h, h]);
      cur = e;
    }
    if (a1 > cur + 1e-3) segs.push([cur, a1, 0, h]);
    for (const [s, e, ya, yb] of segs) {
      const L = e - s, H = yb - ya, c = (s + e) / 2, cy = y0 + (ya + yb) / 2;
      const half = t / 2;
      if (axis === 'x') {
        if (matP) this.box(matP, c, cy, f + half / 2, L, H, half, { collide: false });
        if (matN) this.box(matN, c, cy, f - half / 2, L, H, half, { collide: false });
        if (o.collide !== false) this.col(c, cy, f, L / 2, H / 2, half);
      } else {
        if (matP) this.box(matP, f + half / 2, cy, c, half, H, L, { collide: false });
        if (matN) this.box(matN, f - half / 2, cy, c, half, H, L, { collide: false });
        if (o.collide !== false) this.col(f, cy, c, half, H / 2, L / 2);
      }
    }
    // trims for openings
    for (const op of sorted) {
      if (op.kind === 'window') this.windowAt(axis, f, op.at, y0 + op.y, op.w, op.h, t, op);
      else if (op.kind === 'door') {
        this.doorFrame(axis, f, op.at, y0 + op.y, op.w, op.h, t, op);
        if (op.y < 0.3) this.openings.push({ p: axis === 'x' ? this.wp(op.at, y0 + op.y, f) : this.wp(f, y0 + op.y, op.at), ry: this.RY + (axis === 'x' ? 0 : Math.PI / 2), w: op.w, t, id: op.id ?? null, door: op.door !== false, hu: axis === 'x' ? -1 : 1 });
      }
    }
  }
  windowAt(axis, f, at, y, w, h, t, op = {}) {
    const fc = op.frame ?? 0xf4f0e6, d = t + 0.06, fw = 0.07;
    const B = (cx, cy, sx, sy, sz, col = fc) => (axis === 'x' ? this.tbox(col, cx, cy, f, sx, sy, sz, { r: 0.015 }) : this.tbox(col, f, cy, cx, sz, sy, sx, { r: 0.015 }));
    B(at, y - fw / 2 + 0.01, w + 0.2, fw, d + 0.08); // sill
    B(at, y + h + fw / 2 - 0.012, w + 0.14, fw, d);
    B(at - w / 2 - fw / 2 + 0.01, y + h / 2, fw, h + 0.1, d);
    B(at + w / 2 + fw / 2 - 0.01, y + h / 2, fw, h + 0.1, d);
    if (!op.noMullion) {
      B(at, y + h / 2, 0.035, h, 0.05);
      B(at, y + h * 0.5, w, 0.035, 0.05);
    }
    if (op.shutters) {
      for (const s of [-1, 1]) {
        const sx = at + s * (w / 2 + 0.25);
        const off = (op.outSign ?? 1) * (t / 2 + 0.03);
        if (axis === 'x') this.tbox(op.shutters, sx, y + h / 2, f + off, 0.36, h + 0.1, 0.04, { r: 0.01 });
        else this.tbox(op.shutters, f + off, y + h / 2, sx, 0.04, h + 0.1, 0.36, { r: 0.01 });
      }
    }
    if (op.glass !== false) {
      const gp = axis === 'x' ? this.wp(at, y + h / 2, f) : this.wp(f, y + h / 2, at);
      const ry = this.RY + (axis === 'x' ? 0 : Math.PI / 2);
      this.glass.push({ pos: gp, ry, w, h, value: op.value ?? 0, alarm: op.alarm });
    }
    if (op.glow) {
      // lit room behind (for closed buildings): warm emissive curtain
      const inS = -(op.outSign ?? 1) * (t / 2 + 0.02);
      if (axis === 'x') this.tbox(op.glow, at, y + h / 2, f + inS, w, h, 0.02, { r: 0, emit: 0.9, rough: 0.9, noShadow: true });
      else this.tbox(op.glow, f + inS, y + h / 2, at, 0.02, h, w, { r: 0, emit: 0.9, rough: 0.9, noShadow: true });
    }
  }
  doorFrame(axis, f, at, y, w, h, t, op = {}) {
    const fc = op.frame ?? 0xf4f0e6, d = t + 0.05, fw = 0.08;
    const B = (cx, cy, sx, sy, sz) => (axis === 'x' ? this.tbox(fc, cx, cy, f, sx, sy, sz, { r: 0.015 }) : this.tbox(fc, f, cy, cx, sz, sy, sx, { r: 0.015 }));
    B(at, y + h + fw / 2 - 0.012, w + fw * 2, fw, d);
    B(at - w / 2 - fw / 2 + 0.012, y + h / 2, fw, h, d);
    B(at + w / 2 + fw / 2 - 0.012, y + h / 2, fw, h, d);
    if (op.door !== false) {
      // hinge at left end (at - w/2), door closed along the wall direction
      const hingeLocal = axis === 'x' ? [at - w / 2 + 0.02, y, f] : [f, y, at - w / 2 + 0.02];
      this.doors.push({
        hinge: this.wp(...hingeLocal), ry: this.RY + (axis === 'x' ? 0 : -Math.PI / 2), w: w - 0.04, h: h - 0.02, t: 0.07,
        color: op.color ?? 0x8a5a3a, locked: !!op.locked, swing: op.swing ?? 1, style: op.style ?? 'panel', glassDoor: !!op.glassDoor, id: op.id, alarm: op.alarm, knob: op.knob ?? 0xd8b04a,
      });
    }
  }
  floor(mat, x0, z0, x1, z1, y, t = 0.2, o = {}) {
    this.box(mat, (x0 + x1) / 2, y - t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0, o);
    const a = this.wp(x0, y, z0), c = this.wp(x1, y, z1);
    this.floors.push({ x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z), y: a.y });
  }
  // height of the floor under local (x, z), relative to the current frame (0 when standing on the ground)
  groundAt(x, z) {
    const p = this.wp(x, 0, z);
    let best = 0;
    for (const f of this.floors) {
      if (p.x < f.x0 - 1e-3 || p.x > f.x1 + 1e-3 || p.z < f.z0 - 1e-3 || p.z > f.z1 + 1e-3) continue;
      const dy = f.y - p.y;
      if (dy > 0.01 && dy < 1.2) best = Math.max(best, dy);
    }
    return best;
  }
  // the ceiling hangs 2 cm below y so its underside never shares a plane with a roof slab resting on the walls
  ceiling(mat, x0, z0, x1, z1, y, t = 0.15) { this.box(mat, (x0 + x1) / 2, y - 0.02 + t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0); }
  // gable roof: ridge along X (axis 'x') or Z
  roof(axis, x0, z0, x1, z1, y, rise, over, mat, gableMat, trim = 0xf4f0e6) {
    const T = 0.14;
    if (axis === 'x') {
      const zc = (z0 + z1) / 2, half = (z1 - z0) / 2 + over, slope = Math.atan2(rise, (z1 - z0) / 2);
      const L = half / Math.cos(slope);
      const yM = y + rise - (half * Math.tan(slope)) / 2;
      for (const s of [-1, 1]) {
        this.box(mat, (x0 + x1) / 2, yM + T / 2, zc + (s * half) / 2, x1 - x0 + over * 2, T, L, { rx: s * slope, collide: false });
        this.tbox(trim, (x0 + x1) / 2, y + rise - half * Math.tan(slope) - 0.02, zc + s * half, x1 - x0 + over * 2 + 0.04, 0.16, 0.06, { r: 0.01 });
      }
      this.col((x0 + x1) / 2, y + rise / 2, zc, (x1 - x0) / 2, rise / 2, (z1 - z0) / 2);
      if (gableMat) for (const x of [x0, x1]) this.gable('z', x, z0, z1, y, rise, gableMat);
    } else {
      const xc = (x0 + x1) / 2, half = (x1 - x0) / 2 + over, slope = Math.atan2(rise, (x1 - x0) / 2);
      const L = half / Math.cos(slope);
      const yM = y + rise - (half * Math.tan(slope)) / 2;
      for (const s of [-1, 1]) {
        this.box(mat, xc + (s * half) / 2, yM + T / 2, (z0 + z1) / 2, L, T, z1 - z0 + over * 2, { rz: -s * slope, collide: false });
        this.tbox(trim, xc + s * half, y + rise - half * Math.tan(slope) - 0.02, (z0 + z1) / 2, 0.06, 0.16, z1 - z0 + over * 2 + 0.04, { r: 0.01 });
      }
      this.col(xc, y + rise / 2, (z0 + z1) / 2, (x1 - x0) / 2, rise / 2, (z1 - z0) / 2);
      if (gableMat) for (const z of [z0, z1]) this.gable('x', z, x0, x1, y, rise, gableMat);
    }
  }
  gable(axis, f, a0, a1, y, rise, mat) {
    const ac = (a0 + a1) / 2;
    const pts = axis === 'z' ? [[f, y, a0], [f, y, a1], [f, y + rise, ac]] : [[a0, y, f], [a1, y, f], [ac, y + rise, f]];
    const pos = [], nor = [], uv = [];
    const sc = mat.userData.texScale ?? 1;
    for (const side of [1, -1]) {
      const tri = side > 0 ? pts : [pts[0], pts[2], pts[1]];
      for (const p of tri) {
        pos.push(...p);
        if (axis === 'z') { nor.push(side, 0, 0); uv.push(p[2] / sc, p[1] / sc); } else { nor.push(0, 0, -side); uv.push(p[0] / sc, p[1] / sc); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 1, 2, 3, 4, 5]);
    // fix winding per axis
    g.computeVertexNormals();
    g.applyMatrix4(this.M);
    this.addMat(mat, g);
  }
  // flat roof slab + parapet
  flatRoof(mat, x0, z0, x1, z1, y, parapet = 0.6, trimMat = null) {
    this.box(mat, (x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, x1 - x0 + 0.2, 0.2, z1 - z0 + 0.2);
    if (parapet > 0 && trimMat) {
      const t = 0.25;
      this.box(trimMat, (x0 + x1) / 2, y + 0.2 + parapet / 2, z0, x1 - x0 + 0.2, parapet, t);
      this.box(trimMat, (x0 + x1) / 2, y + 0.2 + parapet / 2, z1, x1 - x0 + 0.2, parapet, t);
      this.box(trimMat, x0, y + 0.2 + parapet / 2, (z0 + z1) / 2, t, parapet, z1 - z0);
      this.box(trimMat, x1, y + 0.2 + parapet / 2, (z0 + z1) / 2, t, parapet, z1 - z0);
    }
  }

  // ---------- finalize ----------
  // warn when furniture or loot stands in front of a doorway (1.1 m deep on both sides)
  checkLayout() {
    const BIG = { sofa2: 0.9, fridge: 0.5, arcade: 0.55, tv: 0.4, goldtoilet: 0.4, toilet: 0.4, bigchair: 0.8, clock: 0.35, vhscrate: 0.4, guitar: 0.35, bust: 0.3 };
    const issues = [];
    for (const o of this.openings) {
      const n = [Math.sin(o.ry), Math.cos(o.ry)], tg = [Math.cos(o.ry), -Math.sin(o.ry)];
      // the walk-through zone, plus (for hinged doors) the strip just past the hinge that the door sweeps when it opens ~100°
      const zones = [[-o.w / 2 + 0.05, o.w / 2 - 0.05, 0.12, 1.15]];
      if (o.door) { const h = (o.hu * o.w) / 2; zones.push([Math.min(h - o.hu * 0.02, h + o.hu * 0.25), Math.max(h - o.hu * 0.02, h + o.hu * 0.25), 0.4, o.w + 0.1]); }
      for (const side of [1, -1]) for (const [u0, u1, v0, v1] of zones) {
        const frame = (x, z) => { const dx = x - o.p.x, dz = z - o.p.z; return [dx * tg[0] + dz * tg[1], side * (dx * n[0] + dz * n[1])]; };
        for (const c of this.furnCols ?? []) {
          if (c.p.y - c.hy > o.p.y + 1.6 || c.p.y + c.hy < o.p.y + 0.08) continue;
          const cs = Math.cos(c.ry), sn = Math.sin(c.ry);
          let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
          for (const [ex, ez] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const lx = ex * c.hx, lz = ez * c.hz;
            const [u, v] = frame(c.p.x + lx * cs + lz * sn, c.p.z - lx * sn + lz * cs);
            a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v);
          }
          if (a1 > u0 && a0 < u1 && b1 > v0 && b0 < v1) issues.push(`furniture at (${c.p.x.toFixed(1)}, ${c.p.z.toFixed(1)})`);
        }
        for (const s of this.lootPts ?? []) {
          if (Math.abs(s.p.y - o.p.y) > 1.2) continue;
          const r = BIG[s.id] ?? 0.25, [u, v] = frame(s.p.x, s.p.z);
          if (u > u0 - r && u < u1 + r && v > v0 - r && v < v1 + r) issues.push(`loot '${s.id}'`);
        }
        if (issues.length) { console.warn(`[layout] ${this.name}: ${issues.join(', ')} in front of ${o.id || (o.door ? 'a door' : 'an archway')} at (${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)})`); issues.length = 0; }
      }
    }
  }
  finish(parent) {
    this.checkLayout();
    const group = new THREE.Group();
    group.name = this.name;
    for (const [mat, geos] of this.mats) {
      const norm = geos.map((g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()])));
      const merged = mergeGeometries(norm, false);
      if (!merged) { console.warn('merge failed', this.name, mat); continue; }
      merged.computeBoundingSphere();
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = !mat.transparent; m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      group.add(m);
    }
    const addToy = (list, cast) => {
      if (!list.length) return;
      // split into chunks to keep < 4M verts and allow culling
      const merged = mergeGeometries(list.map((g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]))), false);
      if (!merged) { console.warn('toy merge failed', this.name); return; }
      merged.computeBoundingSphere();
      const m = new THREE.Mesh(merged, toyMat());
      m.castShadow = cast; m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      group.add(m);
    };
    addToy(this.toy, true);
    addToy(this.toyNoShadow, false);
    for (const e of this.extra) group.add(e);
    group.updateMatrixWorld(true);
    if (parent) parent.add(group);
    this.group = group;
    // free source geos
    this.mats.clear(); this.toy = []; this.toyNoShadow = [];
    return group;
  }
}

// small helper: merge painted geos into one toy-format geometry (for props / dynamic meshes)
export function mergeToy(list) {
  return mergeGeometries(list.map((g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]))), false);
}
// a builder that only collects toy geometry (no physics), returns merged geometry
export class ToyKit extends Builder {
  constructor() { super({ addStaticBox: () => null, addStaticCyl: () => null }, 'toykit'); }
  col() { return null; }
  geometry() { return mergeToy([...this.toy, ...this.toyNoShadow]); }
}
