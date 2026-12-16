// Signed-distance-field sculpting engine.
// Every character and organic prop is described as a set of SDF shapes that are
// blended together with smooth unions / subtractions and then meshed into ONE
// continuous surface (naive surface nets + Newton projection). Because the result
// is a single watertight skin, limbs grow out of bodies like a real sculpt —
// no visible seams or "lego" joints. Colors are painted per vertex, roughness /
// metalness / emissive are stored per vertex, and skin weights are derived from
// distance to the bone-owned shapes so joints bend smoothly.
import * as THREE from 'three';

const BIG = 1e3;

// ---------- small math helpers ----------
function eulerMat(rx = 0, ry = 0, rz = 0) {
  // returns row-major 3x3 of R (XYZ order) — we use its transpose to go world->local
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const e = m.elements; // column-major
  return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
}
function rotBox(lmin, lmax, R, c) {
  // conservative world AABB of a rotated local box
  let mn = [BIG, BIG, BIG], mx = [-BIG, -BIG, -BIG];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? lmax[0] : lmin[0], y = i & 2 ? lmax[1] : lmin[1], z = i & 4 ? lmax[2] : lmin[2];
    const wx = R[0] * x + R[1] * y + R[2] * z + c[0];
    const wy = R[3] * x + R[4] * y + R[5] * z + c[1];
    const wz = R[6] * x + R[7] * y + R[8] * z + c[2];
    mn = [Math.min(mn[0], wx), Math.min(mn[1], wy), Math.min(mn[2], wz)];
    mx = [Math.max(mx[0], wx), Math.max(mx[1], wy), Math.max(mx[2], wz)];
  }
  return [...mn, ...mx];
}
// wraps a local-space distance fn with translation + rotation
function placed(c, rot, lmin, lmax, fl) {
  if (!rot || (rot[0] === 0 && rot[1] === 0 && rot[2] === 0)) {
    const [cx, cy, cz] = c;
    return { f: (x, y, z) => fl(x - cx, y - cy, z - cz), box: [lmin[0] + cx, lmin[1] + cy, lmin[2] + cz, lmax[0] + cx, lmax[1] + cy, lmax[2] + cz] };
  }
  const R = eulerMat(rot[0], rot[1], rot[2]);
  const [cx, cy, cz] = c;
  return {
    f: (x, y, z) => {
      const px = x - cx, py = y - cy, pz = z - cz;
      // local = R^T * p
      return fl(R[0] * px + R[3] * py + R[6] * pz, R[1] * px + R[4] * py + R[7] * pz, R[2] * px + R[5] * py + R[8] * pz);
    },
    box: rotBox(lmin, lmax, R, c),
  };
}

// ---------- primitive shapes ----------
export const SH = {
  sphere(c, r) {
    return placed(c, null, [-r, -r, -r], [r, r, r], (x, y, z) => Math.sqrt(x * x + y * y + z * z) - r);
  },
  ellipsoid(c, rad, rot) {
    const [a, b, cc] = rad;
    const ia = 1 / a, ib = 1 / b, ic = 1 / cc, ia2 = ia * ia, ib2 = ib * ib, ic2 = ic * ic, mr = Math.min(a, b, cc);
    return placed(c, rot, [-a, -b, -cc], [a, b, cc], (x, y, z) => {
      const k0 = Math.sqrt(x * x * ia2 + y * y * ib2 + z * z * ic2);
      const k1 = Math.sqrt(x * x * ia2 * ia2 + y * y * ib2 * ib2 + z * z * ic2 * ic2);
      if (k1 < 1e-9) return -mr;
      return (k0 * (k0 - 1)) / k1;
    });
  },
  // round cone between a and b with radii ra, rb (capsule when equal)
  cone(a, b, ra, rb = ra) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const l2 = bax * bax + bay * bay + baz * baz || 1e-9;
    const rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
    const rmax = Math.max(ra, rb);
    const box = [Math.min(a[0], b[0]) - rmax, Math.min(a[1], b[1]) - rmax, Math.min(a[2], b[2]) - rmax,
      Math.max(a[0], b[0]) + rmax, Math.max(a[1], b[1]) + rmax, Math.max(a[2], b[2]) + rmax];
    const ax = a[0], ay = a[1], az = a[2];
    return {
      box,
      f: (x, y, z) => {
        const pax = x - ax, pay = y - ay, paz = z - az;
        const yy = pax * bax + pay * bay + paz * baz;
        const zz = yy - l2;
        const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
        const x2 = qx * qx + qy * qy + qz * qz;
        const y2 = yy * yy * l2, z2 = zz * zz * l2;
        const k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
        if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
        return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
      },
    };
  },
  capsule(a, b, r) { return SH.cone(a, b, r, r); },
  // rounded box: half extents (outer), corner radius r
  box(c, half, r = 0.01, rot) {
    const [hx, hy, hz] = half;
    const bx = hx - r, by = hy - r, bz = hz - r;
    return placed(c, rot, [-hx, -hy, -hz], [hx, hy, hz], (x, y, z) => {
      const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
    });
  },
  // rounded cylinder along local Y: radius ra, half height hh, edge rounding rb
  cyl(c, ra, hh, rb = 0.005, rot) {
    return placed(c, rot, [-ra, -hh, -ra], [ra, hh, ra], (x, y, z) => {
      const dx = Math.sqrt(x * x + z * z) - ra + rb, dy = Math.abs(y) - hh + rb;
      const mx = Math.max(dx, 0), my = Math.max(dy, 0);
      return Math.min(Math.max(dx, dy), 0) + Math.sqrt(mx * mx + my * my) - rb;
    });
  },
  // torus in local XZ plane
  torus(c, R, r, rot) {
    return placed(c, rot, [-R - r, -r, -R - r], [R + r, r, R + r], (x, y, z) => {
      const q = Math.sqrt(x * x + z * z) - R;
      return Math.sqrt(q * q + y * y) - r;
    });
  },
  // capped torus segment (arc) in XZ plane, angle sc = half opening
  arc(c, R, r, halfAngle, rot) {
    const s = Math.sin(halfAngle), co = Math.cos(halfAngle);
    return placed(c, rot, [-R - r, -r, -R - r], [R + r, r, R + r], (x, y, z) => {
      const px = Math.abs(x);
      const k = co * px > s * z ? px * s + z * co : Math.sqrt(px * px + z * z);
      return Math.sqrt(x * x + y * y + z * z + R * R - 2 * R * k) - r;
    });
  },
  // half space: points where dot(n,p) > d are outside
  plane(n, d) {
    const l = Math.hypot(n[0], n[1], n[2]);
    const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
    return { f: (x, y, z) => x * nx + y * ny + z * nz - d, box: [-BIG, -BIG, -BIG, BIG, BIG, BIG], infinite: true };
  },
  // lathe profile: revolve a 2D polyline (r,y) about local Y — handy for vases & bowls
  lathe(c, pts, thick = 0.004, rot) {
    let rmax = 0, ymin = BIG, ymax = -BIG;
    for (const [r, y] of pts) { rmax = Math.max(rmax, r); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
    rmax += thick; ymin -= thick; ymax += thick;
    return placed(c, rot, [-rmax, ymin, -rmax], [rmax, ymax, rmax], (x, y, z) => {
      const r = Math.sqrt(x * x + z * z);
      let best = BIG;
      for (let i = 0; i < pts.length - 1; i++) {
        const [r0, y0] = pts[i], [r1, y1] = pts[i + 1];
        const ex = r1 - r0, ey = y1 - y0;
        const wx = r - r0, wy = y - y0;
        let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = wx - ex * t, dy = wy - ey * t;
        const d = dx * dx + dy * dy;
        if (d < best) best = d;
      }
      return Math.sqrt(best) - thick;
    });
  },
};

// clip a shape with a half-space (keeps the side where dot(n,p) < d)
SH.cut = (shape, n, d, r = 0.006) => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return { box: shape.box, f: (x, y, z) => smaxR(shape.f(x, y, z), x * nx + y * ny + z * nz - d, r) };
};
const smaxR = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
SH.smaxR = smaxR;
// arbitrary shape from function + box
SH.custom = (f, box) => ({ f, box });
// union of shapes without smoothing (for paint regions)
SH.union = (...shapes) => {
  const box = [BIG, BIG, BIG, -BIG, -BIG, -BIG];
  for (const s of shapes) for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], s.box[i]); box[i + 3] = Math.max(box[i + 3], s.box[i + 3]); }
  return { box, f: (x, y, z) => { let d = BIG; for (const s of shapes) d = Math.min(d, s.f(x, y, z)); return d; } };
};
export const linHex = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

function hexToLin(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// ---------- the sculpt ----------
export class Sculpt {
  constructor() {
    this.parts = [];
    this.paints = [];
    this.bones = []; // {name,parent,pos}
  }
  bone(name, parent, pos) { this.bones.push({ name, parent, pos }); return this; }
  // opts: color (hex), rough, metal, emit, bone, k (blend), op: add|sub|inter, tag
  add(shape, o = {}) {
    this.parts.push({
      shape, op: o.op || 'add', k: o.k ?? 0.02,
      col: hexToLin(o.color ?? 0xcccccc), rme: [o.rough ?? 0.6, o.metal ?? 0, o.emit ?? 0],
      bone: o.bone || null, tag: o.tag || null, noColor: !!o.noColor,
    });
    return this;
  }
  sub(shape, o = {}) { return this.add(shape, { ...o, op: 'sub' }); }
  inter(shape, o = {}) { return this.add(shape, { ...o, op: 'inter' }); }
  // paint a region: color applies to vertices inside shape (d<feather). opts.tags filter nearest-part tags
  paint(shape, o = {}) {
    this.paints.push({ shape, fn: o.fn || null, col: hexToLin(o.color ?? 0xffffff), rme: o.rough !== undefined || o.metal !== undefined || o.emit !== undefined ? [o.rough ?? 0.6, o.metal ?? 0, o.emit ?? 0] : null, tags: o.tags || null, notTags: o.notTags || null, feather: o.feather ?? 0 });
    return this;
  }
  // mirror helper: calls fn(sign, side) for +x (L) and -x (R)
  sym(fn) { fn(1, 'L'); fn(-1, 'R'); return this; }

  evalAt(x, y, z, margin) {
    let d = BIG;
    for (const p of this.parts) {
      const b = p.shape.box;
      if (!p.shape.infinite && p.op !== 'inter') {
        const m = margin + p.k;
        if (x < b[0] - m || y < b[1] - m || z < b[2] - m || x > b[3] + m || y > b[4] + m || z > b[5] + m) continue;
      }
      const v = p.shape.f(x, y, z);
      if (p.op === 'add') d = smin(d, v, p.k);
      else if (p.op === 'sub') d = smax(d, -v, p.k);
      else d = smax(d, v, p.k);
    }
    return d;
  }

  build(opts = {}) {
    const cell = opts.cell ?? 0.01;
    const parts = this.parts;
    if (!parts.length) throw new Error('empty sculpt');
    // bounds from additive parts
    let mn = [BIG, BIG, BIG], mx = [-BIG, -BIG, -BIG];
    for (const p of parts) {
      if (p.op !== 'add' || p.shape.infinite) continue;
      const b = p.shape.box;
      for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], b[i] - p.k); mx[i] = Math.max(mx[i], b[i + 3] + p.k); }
    }
    const pad = cell * 2.5;
    const ox = mn[0] - pad, oy = mn[1] - pad, oz = mn[2] - pad;
    const nx = Math.ceil((mx[0] - mn[0] + pad * 2) / cell) + 1;
    const ny = Math.ceil((mx[1] - mn[1] + pad * 2) / cell) + 1;
    const nz = Math.ceil((mx[2] - mn[2] + pad * 2) / cell) + 1;
    const N = nx * ny * nz;
    const vals = new Float32Array(N).fill(BIG);
    const sxy = nx * ny;
    const margin = cell * 2.5;

    // region-limited evaluation, applied in part order
    for (const p of parts) {
      let i0 = 0, j0 = 0, k0 = 0, i1 = nx - 1, j1 = ny - 1, k1 = nz - 1;
      if (!p.shape.infinite && p.op !== 'inter') {
        const b = p.shape.box, m = margin + p.k;
        i0 = Math.max(0, Math.floor((b[0] - m - ox) / cell)); i1 = Math.min(nx - 1, Math.ceil((b[3] + m - ox) / cell));
        j0 = Math.max(0, Math.floor((b[1] - m - oy) / cell)); j1 = Math.min(ny - 1, Math.ceil((b[4] + m - oy) / cell));
        k0 = Math.max(0, Math.floor((b[2] - m - oz) / cell)); k1 = Math.min(nz - 1, Math.ceil((b[5] + m - oz) / cell));
        if (i0 > i1 || j0 > j1 || k0 > k1) continue;
      }
      const f = p.shape.f, k = p.k, op = p.op;
      for (let kk = k0; kk <= k1; kk++) {
        const z = oz + kk * cell;
        for (let jj = j0; jj <= j1; jj++) {
          const y = oy + jj * cell;
          let idx = kk * sxy + jj * nx + i0;
          for (let ii = i0; ii <= i1; ii++, idx++) {
            const v = f(ox + ii * cell, y, z);
            const a = vals[idx];
            if (op === 'add') vals[idx] = smin(a, v, k);
            else if (op === 'sub') vals[idx] = smax(a, -v, k);
            else vals[idx] = smax(a, v, k);
          }
        }
      }
    }

    // ---- surface nets: one vertex per sign-changing cell ----
    const cx = nx - 1, cy = ny - 1, cz = nz - 1;
    const cellIdx = new Int32Array(cx * cy * cz).fill(-1);
    const pos = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const v8 = new Float32Array(8);
    for (let k = 0; k < cz; k++) {
      for (let j = 0; j < cy; j++) {
        for (let i = 0; i < cx; i++) {
          const base = k * sxy + j * nx + i;
          v8[0] = vals[base]; v8[1] = vals[base + 1]; v8[2] = vals[base + nx]; v8[3] = vals[base + nx + 1];
          v8[4] = vals[base + sxy]; v8[5] = vals[base + sxy + 1]; v8[6] = vals[base + sxy + nx]; v8[7] = vals[base + sxy + nx + 1];
          let mask = 0;
          for (let c = 0; c < 8; c++) if (v8[c] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255) continue;
          let sx = 0, sy = 0, sz = 0, n = 0;
          for (const [a, b] of E) {
            const va = v8[a], vb = v8[b];
            if ((va < 0) === (vb < 0)) continue;
            const t = va / (va - vb);
            const A = CO[a], B = CO[b];
            sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++;
          }
          cellIdx[k * cx * cy + j * cx + i] = pos.length / 3;
          pos.push(ox + (i + sx / n) * cell, oy + (j + sy / n) * cell, oz + (k + sz / n) * cell);
        }
      }
    }
    const cid = (i, j, k) => cellIdx[k * cx * cy + j * cx + i];
    const idx = [];
    const P = pos;
    const pushQuad = (a, b, c, d, ax, sgn) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      const dac = (P[a * 3] - P[c * 3]) ** 2 + (P[a * 3 + 1] - P[c * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[c * 3 + 2]) ** 2;
      const dbd = (P[b * 3] - P[d * 3]) ** 2 + (P[b * 3 + 1] - P[d * 3 + 1]) ** 2 + (P[b * 3 + 2] - P[d * 3 + 2]) ** 2;
      const tris = dac < dbd ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const t of tris) {
        // orientation check against expected normal (axis * sgn)
        const ux = P[t[1] * 3] - P[t[0] * 3], uy = P[t[1] * 3 + 1] - P[t[0] * 3 + 1], uz = P[t[1] * 3 + 2] - P[t[0] * 3 + 2];
        const vx = P[t[2] * 3] - P[t[0] * 3], vy = P[t[2] * 3 + 1] - P[t[0] * 3 + 1], vz = P[t[2] * 3 + 2] - P[t[0] * 3 + 2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx][ax];
        if (n * sgn >= 0) idx.push(t[0], t[1], t[2]); else idx.push(t[0], t[2], t[1]);
      }
    };
    for (let k = 1; k < nz - 1; k++) {
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const b = k * sxy + j * nx + i;
          const v0 = vals[b];
          const in0 = v0 < 0;
          // x edge
          if (i < cx && (vals[b + 1] < 0) !== in0) pushQuad(cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k), 0, in0 ? 1 : -1);
          if (j < cy && (vals[b + nx] < 0) !== in0) pushQuad(cid(i - 1, j, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i - 1, j, k), 1, in0 ? 1 : -1);
          if (k < cz && (vals[b + sxy] < 0) !== in0) pushQuad(cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k), 2, in0 ? 1 : -1);
        }
      }
    }

    // ---- project vertices onto the surface (grid trilinear) & analytic normals ----
    const vc = pos.length / 3;
    const position = new Float32Array(pos);
    const normal = new Float32Array(vc * 3);
    const sample = (x, y, z) => {
      let fx = (x - ox) / cell, fy = (y - oy) / cell, fz = (z - oz) / cell;
      let i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
      i = Math.max(0, Math.min(nx - 2, i)); j = Math.max(0, Math.min(ny - 2, j)); k = Math.max(0, Math.min(nz - 2, k));
      const tx = Math.max(0, Math.min(1, fx - i)), ty = Math.max(0, Math.min(1, fy - j)), tz = Math.max(0, Math.min(1, fz - k));
      const b = k * sxy + j * nx + i;
      const c00 = vals[b] + (vals[b + 1] - vals[b]) * tx;
      const c10 = vals[b + nx] + (vals[b + nx + 1] - vals[b + nx]) * tx;
      const c01 = vals[b + sxy] + (vals[b + sxy + 1] - vals[b + sxy]) * tx;
      const c11 = vals[b + sxy + nx] + (vals[b + sxy + nx + 1] - vals[b + sxy + nx]) * tx;
      const c0 = c00 + (c10 - c00) * ty, c1 = c01 + (c11 - c01) * ty;
      return c0 + (c1 - c0) * tz;
    };
    const ev = (x, y, z) => this.evalAt(x, y, z, margin);
    const eps = cell * 0.3;
    for (let v = 0; v < vc; v++) {
      let x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2];
      for (let it = 0; it < (opts.project ?? 2); it++) {
        const d = sample(x, y, z);
        let gx = sample(x + cell * 0.5, y, z) - sample(x - cell * 0.5, y, z);
        let gy = sample(x, y + cell * 0.5, z) - sample(x, y - cell * 0.5, z);
        let gz = sample(x, y, z + cell * 0.5) - sample(x, y, z - cell * 0.5);
        const gl = Math.hypot(gx, gy, gz) || 1;
        const step = Math.max(-cell * 0.5, Math.min(cell * 0.5, d));
        x -= (gx / gl) * step; y -= (gy / gl) * step; z -= (gz / gl) * step;
      }
      const gx = ev(x + eps, y, z) - ev(x - eps, y, z);
      const gy = ev(x, y + eps, z) - ev(x, y - eps, z);
      const gz = ev(x, y, z + eps) - ev(x, y, z - eps);
      const gl = Math.hypot(gx, gy, gz) || 1;
      position[v * 3] = x; position[v * 3 + 1] = y; position[v * 3 + 2] = z;
      normal[v * 3] = gx / gl; normal[v * 3 + 1] = gy / gl; normal[v * 3 + 2] = gz / gl;
    }

    // ---- color / material / skin ----
    const color = new Float32Array(vc * 3);
    const rme = new Float32Array(vc * 3);
    const boneNames = this.bones.map((b) => b.name);
    const skin = boneNames.length > 0 && opts.skin !== false;
    const skinIndex = skin ? new Uint16Array(vc * 4) : null;
    const skinWeight = skin ? new Float32Array(vc * 4) : null;
    const boneOf = parts.map((p) => (p.bone ? boneNames.indexOf(p.bone) : -1));
    const sharp = opts.skinSharp ?? 0.018;
    const bd = new Float32Array(boneNames.length);
    const bw = cell * (opts.colorBlend ?? 1.3);
    const aoOn = opts.ao !== false, aoStep = opts.aoStep ?? Math.max(cell * 1.2, 0.009), aoK = opts.aoK ?? 0.75 / (aoStep * 3.1);
    for (let v = 0; v < vc; v++) {
      const x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2];
      let best = BIG, bp = 0, best2 = BIG, bp2 = -1;
      if (skin) bd.fill(BIG);
      for (let pi = 0; pi < parts.length; pi++) {
        const p = parts[pi];
        if (p.op === 'inter') continue;
        const b = p.shape.box, m = 0.06;
        if (!p.shape.infinite && (x < b[0] - m || y < b[1] - m || z < b[2] - m || x > b[3] + m || y > b[4] + m || z > b[5] + m)) continue;
        const d = p.shape.f(x, y, z);
        const dd = Math.abs(d);
        if (!p.noColor) {
          if (dd < best) {
            if (bp2 < 0 || parts[bp].col !== p.col) { best2 = best; bp2 = bp; }
            best = dd; bp = pi;
          } else if (dd < best2 && parts[bp].col !== p.col && (parts[bp].col[0] !== p.col[0] || parts[bp].col[1] !== p.col[1] || parts[bp].col[2] !== p.col[2])) { best2 = dd; bp2 = pi; }
        }
        if (skin && p.op === 'add' && boneOf[pi] >= 0 && d < bd[boneOf[pi]]) bd[boneOf[pi]] = d;
      }
      const part = parts[bp];
      let col = part.col.slice(), mat = part.rme.slice();
      if (bp2 >= 0 && best2 < BIG) {
        const p2 = parts[bp2];
        const t = Math.min(1, (best2 - best) / bw);
        const w1 = 0.5 + 0.5 * t;
        for (let i = 0; i < 3; i++) { col[i] = col[i] * w1 + p2.col[i] * (1 - w1); mat[i] = mat[i] * w1 + p2.rme[i] * (1 - w1); }
      }
      for (const pt of this.paints) {
        if (pt.tags && !pt.tags.includes(part.tag)) continue;
        if (pt.notTags && pt.notTags.includes(part.tag)) continue;
        const pd = pt.shape.f(x, y, z);
        const fw = Math.max(pt.feather, bw * 0.5);
        if (pd > fw) continue;
        const w = Math.min(1, Math.max(0, 0.5 - pd / (2 * fw)));
        const pc = pt.fn ? pt.fn(x, y, z, col) : pt.col;
        for (let i = 0; i < 3; i++) col[i] = col[i] * (1 - w) + pc[i] * w;
        if (pt.rme) for (let i = 0; i < 3; i++) mat[i] = mat[i] * (1 - w) + pt.rme[i] * w;
      }
      if (aoOn) {
        const nx0 = normal[v * 3], ny0 = normal[v * 3 + 1], nz0 = normal[v * 3 + 2];
        let occ = 0, sc = 1;
        for (let i = 1; i <= 5; i++) {
          const hh = aoStep * i;
          const dd = Math.min(hh, sample(x + nx0 * hh, y + ny0 * hh, z + nz0 * hh));
          occ += (hh - dd) * sc; sc *= 0.75;
        }
        const ao = Math.max(0.3, Math.min(1, 1 - occ * occ * aoK * aoK * 0.9));
        const aw = 0.5 + 0.5 * ao;
        col[0] *= ao * aw; col[1] *= ao * aw; col[2] *= ao * aw;
      }
      color[v * 3] = col[0]; color[v * 3 + 1] = col[1]; color[v * 3 + 2] = col[2];
      rme[v * 3] = mat[0]; rme[v * 3 + 1] = mat[1]; rme[v * 3 + 2] = mat[2];
      if (skin) {
        let dmin = BIG;
        for (let b = 0; b < bd.length; b++) if (bd[b] < dmin) dmin = bd[b];
        // top 4 bones
        const top = [];
        for (let b = 0; b < bd.length; b++) {
          if (bd[b] >= BIG) continue;
          const w = Math.exp(-(bd[b] - dmin) / sharp);
          if (w < 0.01) continue;
          top.push([b, w]);
        }
        top.sort((a, c) => c[1] - a[1]);
        let sum = 0;
        for (let t = 0; t < 4 && t < top.length; t++) sum += top[t][1];
        if (!top.length) { skinIndex[v * 4] = 0; skinWeight[v * 4] = 1; }
        for (let t = 0; t < 4 && t < top.length; t++) {
          skinIndex[v * 4 + t] = top[t][0];
          skinWeight[v * 4 + t] = top[t][1] / sum;
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('rme', new THREE.BufferAttribute(rme, 3));
    if (skin) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    }
    g.setIndex(vc > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// Build a THREE.Skeleton from the sculpt's bone list (bind pose = world positions given)
export function makeSkeleton(sculpt) {
  const map = {};
  const bones = sculpt.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    map[b.name] = bone;
    return bone;
  });
  sculpt.bones.forEach((b, i) => {
    const bone = bones[i];
    const parent = b.parent ? sculpt.bones.find((x) => x.name === b.parent) : null;
    const pp = parent ? parent.pos : [0, 0, 0];
    bone.position.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]);
    if (parent) map[b.parent].add(bone);
  });
  const roots = bones.filter((b, i) => !sculpt.bones[i].parent);
  return { bones, map, roots };
}
