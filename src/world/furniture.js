// Furniture + street furniture library. Every function authors toy geometry into a Builder
// in local coordinates: f(b, x, z, ry, opts). Floor height is the builder's current frame y.
import * as THREE from 'three';
import { canvasTexture, signTexture } from '../gfx/textures.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const rnd = (() => { let s = 1234567; return (a = 0, b = 1) => { s = (s * 1664525 + 1013904223) >>> 0; return a + (s / 4294967296) * (b - a); }; })();
export const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
export { rnd };
const WOOD = 0x8a5a36, DWOOD = 0x5a3820, LWOOD = 0xb58858, WHITE = 0xf2efe8, CHROME = 0xd8dde4, BLACK = 0x26262c;
const BOOKC = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1, 0x34495e, 0xd35400];
const PRODUCT = [0xe74c3c, 0xf39c12, 0xf1c40f, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe84393, 0x00cec9, 0xfdcb6e, 0xffffff, 0xd63031, 0x6c5ce7];

// place a piece at (x, z); with no explicit y it stands on whatever floor slab is under it
function W(b, x, z, ry, y, fn) {
  b.push(x, y ?? b.groundAt?.(x, z) ?? 0, z, ry || 0);
  b._furn = (b._furn || 0) + 1; // colliders made here are furniture (checked against doorways)
  try { fn(); } finally { b._furn--; b.pop(); }
}

// ---------------- home ----------------
export function bed(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.3, L = 1.75, c = o.color ?? 0x5b7fd1;
    b.tbox(o.wood ?? WOOD, 0, 0.18, 0, w + 0.08, 0.2, L + 0.08, { r: 0.03, collide: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tbox(o.wood ?? WOOD, sx * (w / 2 - 0.02), 0.05, sz * (L / 2 - 0.02), 0.08, 0.1, 0.08, { r: 0.01 });
    b.tbox(WHITE, 0, 0.36, 0, w, 0.18, L, { r: 0.07 });
    b.tbox(c, 0, 0.42, 0.18, w + 0.06, 0.1, L * 0.72, { r: 0.05 });
    b.tbox(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0, 0.47, -0.17, w + 0.07, 0.04, 0.14, { r: 0.02 });
    b.tbox(o.wood ?? WOOD, 0, 0.6, -L / 2 - 0.02, w + 0.12, 0.85, 0.08, { r: 0.04, collide: true });
    b.tbox(new THREE.Color(o.wood ?? WOOD).multiplyScalar(0.8).getHex(), 0, 0.85, -L / 2 + 0.02, w * 0.85, 0.3, 0.02, { r: 0.01 });
    const np = w > 1.1 ? [-w / 4, w / 4] : [0];
    for (const px of np) b.tbox(0xfafafa, px, 0.53, -L / 2 + 0.25, w / np.length - 0.12, 0.12, 0.32, { r: 0.06 });
  });
}
export function nightstand(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(o.wood ?? WOOD, 0, 0.27, 0, 0.42, 0.54, 0.38, { r: 0.02, collide: true });
    b.tbox(new THREE.Color(o.wood ?? WOOD).multiplyScalar(1.12).getHex(), 0, 0.36, 0.19, 0.36, 0.16, 0.02, { r: 0.008 });
    b.tsph(0xd8b04a, 0, 0.36, 0.205, 0.018, { metal: 1, rough: 0.3 });
    if (o.lamp !== false) tableLamp(b, 0.05, 0, 0, { y: 0.54, color: o.lampColor });
  });
}
export function tableLamp(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tcyl(o.base ?? 0xd8b04a, 0, 0.02, 0, 0.07, 0.08, 0.04, { metal: 0.8, rough: 0.3 });
    b.tcyl(o.base ?? 0xd8b04a, 0, 0.16, 0, 0.012, 0.012, 0.26, { metal: 0.8, rough: 0.3 });
    b.tcyl(o.color ?? 0xf6e3b4, 0, 0.32, 0, 0.08, 0.14, 0.16, { emit: 0.85, rough: 0.8, open: false, seg: 20 });
    if (o.light !== false) b.light(0, 0.34, 0, 0xffc98a, 3, 5);
  });
}
export function table(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.2, d = o.d ?? 0.8, h = o.h ?? 0.66, c = o.color ?? WOOD;
    if (o.round) {
      b.tcyl(c, 0, h - 0.025, 0, w / 2, w / 2, 0.05, { seg: 28, collide: true });
      b.tcyl(c, 0, h / 2, 0, 0.05, 0.06, h, { seg: 10 });
      b.tcyl(c, 0, 0.02, 0, 0.25, 0.28, 0.04, { seg: 20 });
    } else {
      b.tbox(c, 0, h - 0.025, 0, w, 0.05, d, { r: 0.02, collide: true });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tbox(c, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06), 0.06, h - 0.05, 0.06, { r: 0.01 });
      b.tbox(new THREE.Color(c).multiplyScalar(0.85).getHex(), 0, h - 0.09, 0, w - 0.1, 0.07, d - 0.1, { r: 0.01 });
    }
    if (o.cloth) b.tbox(o.cloth, 0, h + 0.002, 0, (o.round ? w : w) * 0.7, 0.008, d * 0.7, { r: 0.002 });
  });
}
export function chair(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? WOOD, s = o.seat ?? c;
    b.tbox(s, 0, 0.4, 0, 0.42, 0.05, 0.42, { r: 0.02, collide: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tbox(c, sx * 0.18, 0.19, sz * 0.18, 0.04, 0.38, 0.04, { r: 0.008 });
    b.tbox(c, 0, 0.68, -0.19, 0.42, 0.4, 0.04, { r: 0.015 });
    if (o.metal) b.tbox(CHROME, 0, 0.5, -0.19, 0.38, 0.03, 0.05, { metal: 1, rough: 0.2 });
  });
}
export function stool(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tcyl(o.color ?? 0xd63031, 0, o.h ?? 0.68, 0, 0.17, 0.17, 0.07, { seg: 20, rough: 0.35 });
    b.tcyl(CHROME, 0, (o.h ?? 0.68) / 2, 0, 0.025, 0.025, o.h ?? 0.68, { metal: 1, rough: 0.2 });
    b.tcyl(CHROME, 0, 0.02, 0, 0.16, 0.18, 0.04, { metal: 1, rough: 0.2, collide: true });
  });
}
export function couchStatic(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.9, c = o.color ?? 0x7a4a6a;
    b.tbox(c, 0, 0.25, 0, w, 0.3, 0.8, { r: 0.08, collide: true });
    b.tbox(c, 0, 0.6, -0.32, w, 0.6, 0.2, { r: 0.09, collide: true });
    for (const s of [-1, 1]) b.tbox(c, s * (w / 2 - 0.1), 0.45, 0, 0.22, 0.42, 0.82, { r: 0.09 });
    const n = Math.round(w / 0.7);
    for (let i = 0; i < n; i++) b.tbox(new THREE.Color(c).multiplyScalar(1.1).getHex(), -w / 2 + 0.2 + (i + 0.5) * ((w - 0.4) / n), 0.44, 0.06, (w - 0.4) / n - 0.03, 0.12, 0.62, { r: 0.05 });
    for (const s of [-1, 1]) b.tbox(0x2a2a2a, s * (w / 2 - 0.1), 0.05, 0, 0.06, 0.1, 0.6, { r: 0.01 });
  });
}
export function coffeeTable(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(o.color ?? LWOOD, 0, 0.36, 0, 1.0, 0.05, 0.55, { r: 0.02, collide: true });
    b.tbox(o.color ?? LWOOD, 0, 0.12, 0, 0.9, 0.03, 0.45, { r: 0.01 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tbox(DWOOD, sx * 0.44, 0.18, sz * 0.22, 0.05, 0.36, 0.05, { r: 0.01 });
    b.tbox(0xe74c3c, -0.2, 0.4, 0.05, 0.22, 0.02, 0.3, { r: 0.004 });
    b.tbox(0x3498db, -0.18, 0.415, 0.04, 0.2, 0.012, 0.27, { r: 0.004, ry: 0.2 });
  });
}
export function rug(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 2.2, d = o.d ?? 1.5;
    b.tbox(o.color ?? 0x9b3a4a, 0, 0.006, 0, w, 0.012, d, { r: 0.005, noShadow: true });
    b.tbox(o.c2 ?? 0xe8c36a, 0, 0.012, 0, w - 0.25, 0.012, d - 0.25, { r: 0.005, noShadow: true });
    b.tbox(o.color ?? 0x9b3a4a, 0, 0.018, 0, w - 0.4, 0.012, d - 0.4, { r: 0.005, noShadow: true });
  });
}
export function bookshelf(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.0, h = o.h ?? 1.8, d = 0.34, c = o.color ?? DWOOD;
    b.tbox(c, 0, h / 2, -d / 2 + 0.01, w, h, 0.02, { r: 0, collide: true });
    for (const s of [-1, 1]) b.tbox(c, s * (w / 2 - 0.02), h / 2, 0, 0.04, h, d, { r: 0.01 });
    b.col(0, h / 2, 0, w / 2, h / 2, d / 2);
    const n = Math.max(3, Math.round(h / 0.38));
    for (let i = 0; i <= n; i++) {
      const y = 0.04 + (i * (h - 0.08)) / n;
      b.tbox(c, 0, y, 0, w - 0.06, 0.03, d - 0.02, { r: 0.005 });
      if (i < n && o.books !== false) {
        let bx = -w / 2 + 0.06;
        while (bx < w / 2 - 0.1) {
          const bw = rnd(0.03, 0.06), bh = rnd(0.18, 0.28), tilt = rnd() < 0.08;
          if (rnd() < 0.12) { bx += 0.08; continue; }
          b.tbox(pick(o.colors ?? BOOKC), bx + bw / 2, y + 0.015 + bh / 2, 0.01, bw, bh, d * 0.72, { r: 0.006, rz: tilt ? 0.25 : 0 });
          bx += bw + 0.004 + (tilt ? 0.04 : 0);
        }
      }
    }
  });
}
export function dresser(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.1, c = o.color ?? WOOD;
    b.tbox(c, 0, 0.45, 0, w, 0.86, 0.48, { r: 0.025, collide: true });
    for (let i = 0; i < 3; i++) {
      b.tbox(new THREE.Color(c).multiplyScalar(1.12).getHex(), 0, 0.17 + i * 0.27, 0.245, w - 0.1, 0.22, 0.02, { r: 0.01 });
      for (const s of [-1, 1]) b.tsph(0xd8b04a, s * w * 0.25, 0.17 + i * 0.27, 0.265, 0.02, { metal: 1, rough: 0.3 });
    }
  });
}
export function kitchen(b, x, z, ry = 0, o = {}) {
  // a run of base + upper cabinets along local X, backed against -Z wall
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 3, c = o.color ?? 0x8fc1b5, top = o.top ?? 0xece6da;
    b.tbox(c, 0, 0.4, 0, L, 0.78, 0.56, { r: 0.02, collide: true });
    b.tbox(top, 0, 0.81, 0.01, L + 0.04, 0.05, 0.6, { r: 0.015, rough: 0.3 });
    const n = Math.round(L / 0.5);
    for (let i = 0; i < n; i++) {
      const cx = -L / 2 + (i + 0.5) * (L / n);
      b.tbox(new THREE.Color(c).multiplyScalar(1.08).getHex(), cx, 0.38, 0.285, L / n - 0.03, 0.64, 0.02, { r: 0.01 });
      b.tbox(CHROME, cx + (i % 2 ? -1 : 1) * (L / n / 2 - 0.08), 0.55, 0.3, 0.02, 0.14, 0.02, { metal: 1, rough: 0.2, r: 0.006 });
      if (!o.noUpper) {
        b.tbox(c, cx, 1.62, -0.12, L / n - 0.02, 0.6, 0.34, { r: 0.015 });
        b.tbox(CHROME, cx + (i % 2 ? -1 : 1) * (L / n / 2 - 0.08), 1.42, 0.06, 0.02, 0.1, 0.02, { metal: 1, rough: 0.2, r: 0.006 });
      }
    }
    if (!o.noUpper) b.col(0, 1.62, -0.12, L / 2, 0.3, 0.17);
    // sink (o.sink: x offset along the run, or false)
    const kx = o.sink === false ? null : (o.sink ?? -L * 0.2);
    if (kx !== null) {
      b.tbox(0xb8c0c8, kx, 0.8, 0.02, 0.6, 0.04, 0.42, { metal: 0.9, rough: 0.25, r: 0.01 });
      b.tbox(0x6a7480, kx, 0.79, 0.04, 0.5, 0.05, 0.32, { metal: 0.9, rough: 0.3, r: 0.01 });
      b.tcyl(CHROME, kx, 0.92, -0.2, 0.015, 0.015, 0.24, { metal: 1, rough: 0.15 });
      b.tcyl(CHROME, kx, 1.03, -0.12, 0.012, 0.012, 0.18, { metal: 1, rough: 0.15, rx: Math.PI / 2 });
      if (o.dish !== false) for (let i = 0; i < 4; i++) b.tbox(pick([0xffffff, 0xf6e3b4, 0x9fd8ef]), kx + 0.42, 0.95, -0.12 + i * 0.05, 0.02, 0.2, 0.2, { r: 0.008, rx: 0.15 });
    }
    // stove (o.stove: x offset, or false) with an oven door and a hood when there are upper cabinets
    const sx = o.stove === false ? null : (o.stove ?? L * 0.25);
    if (sx !== null) {
      b.tbox(0x2b2b30, sx, 0.84, 0.0, 0.58, 0.02, 0.5, { r: 0.008, rough: 0.3 });
      for (const [dx, dz] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) b.ttorus(0x55555a, sx + dx, 0.86, dz, 0.07, 0.008, { rx: Math.PI / 2 });
      for (let i = 0; i < 4; i++) b.tcyl(0xeeeeee, sx - 0.18 + i * 0.12, 0.7, 0.3, 0.02, 0.02, 0.03, { rx: Math.PI / 2 });
      b.tbox(0x222226, sx, 0.4, 0.29, 0.52, 0.4, 0.02, { r: 0.01, rough: 0.1 });
      b.tbox(CHROME, sx, 0.62, 0.305, 0.4, 0.02, 0.02, { metal: 1, rough: 0.2, r: 0.006 });
      b.tcyl(0x3a3a40, sx + 0.12, 0.9, 0.1, 0.11, 0.1, 0.1, { seg: 16, metal: 0.5, rough: 0.4 });
      if (!o.noUpper) b.tbox(0xb8c0c8, sx, 1.36, -0.08, 0.64, 0.12, 0.42, { r: 0.02, metal: 0.8, rough: 0.3 });
    }
    // toaster / jars
    if (o.deco !== false) {
      b.tbox(0xd63031, -L / 2 + 0.2, 0.92, -0.12, 0.22, 0.17, 0.14, { r: 0.04, rough: 0.3 });
      for (let i = 0; i < 3; i++) b.tcyl(pick([0xf6e58d, 0xffbe76, 0xbadc58]), L / 2 - 0.12 - i * 0.1, 0.92, -0.18, 0.04, 0.04, 0.17 - i * 0.03, { rough: 0.3 });
    }
  });
}
// hall coat stand with a couple of coats and a hat
export function coatRack(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tcyl(DWOOD, 0, 0.03, 0, 0.17, 0.2, 0.06, { seg: 16 });
    b.tcyl(DWOOD, 0, 0.92, 0, 0.022, 0.028, 1.8, { seg: 10 });
    b.tsph(DWOOD, 0, 1.84, 0, 0.045);
    b.col(0, 0.9, 0, 0.16, 0.9, 0.16);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; b.tcyl(DWOOD, Math.cos(a) * 0.07, 1.68, Math.sin(a) * 0.07, 0.01, 0.01, 0.16, { seg: 6, rz: -Math.cos(a) * 0.9, rx: Math.sin(a) * 0.9 }); }
    const coats = o.coats ?? [0x8a5a3a, 0x2e5fa0];
    coats.forEach((c, i) => {
      const a = i * 2.2 + 0.4;
      b.push(Math.cos(a) * 0.15, 1.18, Math.sin(a) * 0.15, -a + Math.PI / 2);
      b.tbox(c, 0, 0, 0, 0.38, 0.86, 0.12, { r: 0.05 });
      b.tbox(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0, 0.38, 0.02, 0.2, 0.12, 0.14, { r: 0.04 });
      b.pop();
    });
    b.tcyl(o.hat ?? 0x3a3a3a, 0.06, 1.8, 0, 0.09, 0.09, 0.1, { seg: 14 });
    b.tcyl(o.hat ?? 0x3a3a3a, 0.06, 1.75, 0, 0.16, 0.16, 0.015, { seg: 18 });
  });
}
// display pedestal (busts, vases); the top is at o.h (default 0.9)
export function pedestal(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const h = o.h ?? 0.9, c = o.color ?? 0xece6da;
    b.tbox(c, 0, 0.05, 0, 0.5, 0.1, 0.5, { r: 0.02 });
    b.tbox(c, 0, h / 2, 0, 0.34, h - 0.12, 0.34, { r: 0.03, collide: true });
    b.tbox(c, 0, h - 0.04, 0, 0.48, 0.08, 0.48, { r: 0.02, collide: true });
  });
}
// curtains + rod framing a window; (x, z) is the window centre on the wall face, the piece faces +z (into the room)
export function curtains(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const w = o.w ?? 1.3, top = o.top ?? 2.25, h = o.h ?? 1.6, c = o.color ?? 0xc0504a;
    b.tcyl(0xc8a040, 0, top, 0.07, 0.015, 0.015, w + 0.7, { rz: Math.PI / 2, seg: 8, metal: 0.8, rough: 0.3 });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) b.tbox(new THREE.Color(c).multiplyScalar(k === 1 ? 0.88 : 1).getHex(), s * (w / 2 + 0.06 + k * 0.09), top - h / 2 - 0.02, 0.07 + (k % 2) * 0.02, 0.1, h, 0.05, { r: 0.025, noShadow: true });
      b.tbox(o.tie ?? 0xe8c36a, s * (w / 2 + 0.15), top - h * 0.55, 0.1, 0.3, 0.04, 0.03, { r: 0.01, noShadow: true });
    }
  });
}
// towel rail with a towel, on a wall
export function towelRail(b, x, y, z, ry = 0, o = {}) {
  W(b, x, z, ry, y, () => {
    b.tcyl(CHROME, 0, 0, 0.06, 0.012, 0.012, 0.6, { rz: Math.PI / 2, seg: 8, metal: 1, rough: 0.15 });
    for (const s of [-1, 1]) b.tcyl(CHROME, s * 0.3, 0, 0.03, 0.01, 0.01, 0.06, { rx: Math.PI / 2, seg: 6, metal: 1 });
    b.tbox(o.color ?? 0x7ac8d8, 0, -0.2, 0.06, 0.42, 0.42, 0.04, { r: 0.015 });
  });
}
// squashy bean bag
export function beanBag(b, x, z, o = {}) {
  W(b, x, z, 0, o.y, () => {
    b.tsph(o.color ?? 0xe84393, 0, 0.24, 0, 0.42, { sy: 0.62, rough: 0.7 });
    b.tsph(o.color ?? 0xe84393, -0.05, 0.42, -0.12, 0.3, { sy: 0.7, rough: 0.7 });
    b.col(0, 0.22, 0, 0.36, 0.22, 0.36);
  });
}
// small kitchen / bathroom bin
export function bin(b, x, z, o = {}) {
  W(b, x, z, 0, o.y, () => {
    b.tcyl(o.color ?? 0xd8dde4, 0, 0.22, 0, 0.15, 0.13, 0.44, { seg: 16, metal: 0.6, rough: 0.3, collide: true });
    b.tcyl(0x9aa0a8, 0, 0.45, 0, 0.155, 0.155, 0.03, { seg: 16, metal: 0.7, rough: 0.3 });
  });
}
export function bathtub(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(WHITE, 0, 0.26, 0, 1.5, 0.5, 0.72, { r: 0.12, rough: 0.15, collide: true });
    b.tbox(0x9fd8ef, 0, 0.44, 0, 1.3, 0.06, 0.55, { r: 0.08, rough: 0.05 });
    b.tcyl(CHROME, -0.6, 0.62, 0, 0.02, 0.02, 0.2, { metal: 1, rough: 0.15 });
    b.tsph(0xf9ca24, 0.2, 0.49, 0.1, 0.05); b.tsph(0xf9ca24, 0.24, 0.55, 0.1, 0.035); b.tbox(0xf0932b, 0.27, 0.54, 0.1, 0.04, 0.012, 0.025, { r: 0.004 });
  });
}
export function sinkMirror(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(o.color ?? WHITE, 0, 0.38, 0, 0.62, 0.76, 0.42, { r: 0.03, collide: true });
    b.tbox(WHITE, 0, 0.8, 0.02, 0.66, 0.08, 0.46, { r: 0.03, rough: 0.15 });
    b.tbox(0xa8c8d8, 0, 0.8, 0.03, 0.42, 0.06, 0.28, { r: 0.05, rough: 0.05, metal: 0.4 });
    b.tcyl(CHROME, 0, 0.9, -0.16, 0.012, 0.012, 0.16, { metal: 1, rough: 0.15 });
    b.tbox(0xb8d8e8, 0, 1.35, -0.2, 0.5, 0.6, 0.02, { r: 0.01, metal: 1, rough: 0.05 });
    b.tbox(o.frame ?? 0xd8b04a, 0, 1.35, -0.21, 0.56, 0.66, 0.02, { r: 0.01, metal: 0.8, rough: 0.3 });
  });
}
export function plant(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const s = o.s ?? 1;
    b.tcyl(o.pot ?? 0xc0643a, 0, 0.16 * s, 0, 0.16 * s, 0.12 * s, 0.32 * s, { seg: 16, collide: true });
    b.tcyl(0x3a2618, 0, 0.31 * s, 0, 0.14 * s, 0.14 * s, 0.02, { seg: 16 });
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(0, 0.4), r = rnd(0.05, 0.14) * s;
      b.tsph(pick([0x2e8b57, 0x3cb371, 0x228b22, 0x4caf50]), Math.cos(a) * r, (0.45 + rnd(0, 0.35)) * s, Math.sin(a) * r, rnd(0.1, 0.16) * s, { sy: 1.25, rough: 0.7 });
    }
  });
}
export function floorLamp(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tcyl(BLACK, 0, 0.02, 0, 0.16, 0.18, 0.04, { metal: 0.6, rough: 0.4, collide: true });
    b.tcyl(0xc8a040, 0, 0.75, 0, 0.015, 0.015, 1.45, { metal: 1, rough: 0.3 });
    b.tcyl(o.color ?? 0xf8e7c0, 0, 1.45, 0, 0.14, 0.24, 0.28, { emit: 0.8, rough: 0.85, seg: 20 });
    b.light(0, 1.4, 0, 0xffc890, 4, 6);
  });
}
export function ceilingLamp(b, x, z, h, o = {}) {
  W(b, x, z, 0, 0, () => {
    const kind = o.kind ?? 'dome';
    if (kind === 'dome') {
      b.tcyl(0xe0e0e0, 0, h - 0.03, 0, 0.08, 0.08, 0.06, { seg: 12 });
      b.tsph(o.color ?? 0xfff4dd, 0, h - 0.06, 0, 0.22, { sy: 0.45, half: false, emit: 1.0, rough: 0.6, noShadow: true });
    } else if (kind === 'pendant') {
      b.tcyl(BLACK, 0, h - 0.35, 0, 0.006, 0.006, 0.7, { seg: 6 });
      b.tcyl(o.shade ?? 0x2e7d6a, 0, h - 0.75, 0, 0.06, 0.24, 0.2, { seg: 20, rough: 0.4, open: true });
      b.tsph(0xfff1cc, 0, h - 0.82, 0, 0.06, { emit: 1.6, noShadow: true });
    } else if (kind === 'tube') {
      b.tbox(0xdedede, 0, h - 0.04, 0, 1.3, 0.06, 0.22, { r: 0.02 });
      b.tbox(0xf4fbff, 0, h - 0.08, 0, 1.2, 0.04, 0.14, { r: 0.015, emit: 1.6, noShadow: true });
    } else if (kind === 'chandelier') {
      b.tcyl(0xd8b04a, 0, h - 0.4, 0, 0.01, 0.01, 0.8, { metal: 1, rough: 0.3 });
      b.ttorus(0xd8b04a, 0, h - 0.85, 0, 0.45, 0.025, { rx: Math.PI / 2, metal: 1, rough: 0.25, seg: 32 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.tcyl(0xfffaf0, Math.cos(a) * 0.45, h - 0.78, Math.sin(a) * 0.45, 0.018, 0.018, 0.12, { emit: 0.5 });
        b.tsph(0xffe7a8, Math.cos(a) * 0.45, h - 0.7, Math.sin(a) * 0.45, 0.03, { emit: 2.0, sy: 1.5, noShadow: true });
        b.tsph(0xe8f4ff, Math.cos(a) * 0.3, h - 1.0, Math.sin(a) * 0.3, 0.035, { metal: 0.3, rough: 0.05, sy: 1.6 });
      }
      b.tsph(0xe8f4ff, 0, h - 1.05, 0, 0.09, { metal: 0.3, rough: 0.05, sy: 1.4 });
    }
    if (o.light !== false) b.light(0, h - (kind === 'pendant' ? 0.9 : kind === 'chandelier' ? 0.9 : 0.3), 0, o.lightColor ?? 0xffd8a8, o.intensity ?? 7, o.dist ?? 9, { flicker: o.flicker });
  });
}
const paintingCache = [];
function paintingTex(i) {
  if (paintingCache[i]) return paintingCache[i];
  const t = canvasTexture(256, 200, (x, w, h) => {
    const kinds = [
      () => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff9a5a'); g.addColorStop(1, '#6a3a8a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(w / 2, h * 0.62, 40, 0, 7); x.fill(); x.fillStyle = '#2a1a3a'; x.fillRect(0, h * 0.7, w, h); x.fillStyle = '#3a2a4a'; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(k * 50, h * 0.7); x.lineTo(k * 50 + 25, h * 0.45); x.lineTo(k * 50 + 50, h * 0.7); x.fill(); } },
      () => { x.fillStyle = '#e8d8b0'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8a070'; x.beginPath(); x.ellipse(w / 2, h * 0.5, 55, 70, 0, 0, 7); x.fill(); x.fillStyle = '#3a2410'; x.beginPath(); x.ellipse(w / 2, h * 0.22, 60, 26, 0, 0, 7); x.fill(); x.fillStyle = '#222'; x.beginPath(); x.arc(w / 2 - 20, h * 0.45, 6, 0, 7); x.arc(w / 2 + 20, h * 0.45, 6, 0, 7); x.fill(); x.fillStyle = '#4a2a10'; x.beginPath(); x.ellipse(w / 2, h * 0.62, 34, 9, 0, 0, 7); x.fill(); x.fillStyle = '#8a3a5a'; x.fillRect(w / 2 - 70, h * 0.84, 140, 40); },
      () => { x.fillStyle = '#4ab0d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#f8e080'; x.fillRect(0, h * 0.65, w, h); for (let k = 0; k < 3; k++) { x.fillStyle = '#ffd320'; x.beginPath(); x.ellipse(60 + k * 70, h * 0.6, 22, 16, 0, 0, 7); x.fill(); x.beginPath(); x.arc(74 + k * 70, h * 0.48, 11, 0, 7); x.fill(); x.fillStyle = '#ff8a20'; x.fillRect(82 + k * 70, h * 0.47, 10, 5); } },
      () => { x.fillStyle = '#1a1a2a'; x.fillRect(0, 0, w, h); const cs = ['#ff5fa8', '#5fe0ff', '#ffd35f', '#8aff7a']; for (let k = 0; k < 14; k++) { x.fillStyle = cs[k % 4]; x.save(); x.translate(rnd(0, w), rnd(0, h)); x.rotate(rnd(0, 3)); x.fillRect(-20, -6, rnd(30, 90), 12); x.restore(); } },
      () => { x.fillStyle = '#6a8a4a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8e0f0'; x.fillRect(0, 0, w, h * 0.45); x.fillStyle = '#f4f4f4'; x.beginPath(); x.ellipse(w * 0.5, h * 0.62, 60, 30, 0, 0, 7); x.fill(); x.fillStyle = '#222'; x.fillRect(w * 0.42, h * 0.55, 14, 10); x.fillRect(w * 0.6, h * 0.6, 18, 12); x.fillStyle = '#f4c4c4'; x.beginPath(); x.ellipse(w * 0.27, h * 0.56, 18, 14, 0, 0, 7); x.fill(); for (const lx of [0.38, 0.48, 0.56, 0.66]) { x.fillStyle = '#eee'; x.fillRect(w * lx, h * 0.7, 8, 30); } },
    ];
    kinds[i % kinds.length]();
  });
  paintingCache[i] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  return paintingCache[i];
}
const quadGeo = new THREE.PlaneGeometry(1, 1);
export function painting(b, x, y, z, ry = 0, o = {}) {
  W(b, x, z, ry, y, () => {
    const w = o.w ?? 0.7, h = o.h ?? 0.55;
    b.tbox(o.frame ?? 0xc89a3a, 0, 0, -0.01, w + 0.1, h + 0.1, 0.04, { r: 0.012, metal: 0.6, rough: 0.35 });
    const m = b.mesh(quadGeo, paintingTex(o.art ?? Math.floor(rnd(0, 5))), 0, 0, 0.012, { sx: w, sy: h });
  });
}
export function tvStand(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(o.color ?? DWOOD, 0, 0.25, 0, 1.2, 0.5, 0.45, { r: 0.02, collide: true });
    b.tbox(0x1a1a1a, 0.3, 0.25, 0.226, 0.5, 0.3, 0.01, { r: 0.004, rough: 0.2 });
    b.tbox(0x2a2a2a, -0.3, 0.2, 0.16, 0.42, 0.09, 0.28, { r: 0.01 });
    b.tbox(0x3ae374, -0.4, 0.2, 0.301, 0.04, 0.02, 0.004, { r: 0, emit: 2, noShadow: true });
  });
}
export function wardrobe(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? WOOD;
    b.tbox(c, 0, 1.0, 0, 1.1, 2.0, 0.55, { r: 0.03, collide: true });
    for (const s of [-1, 1]) {
      b.tbox(new THREE.Color(c).multiplyScalar(1.1).getHex(), s * 0.27, 1.05, 0.28, 0.5, 1.8, 0.02, { r: 0.01 });
      b.tbox(0xd8b04a, s * 0.05, 1.05, 0.3, 0.02, 0.18, 0.02, { metal: 1, r: 0.006 });
    }
  });
}
export function desk(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? WOOD, w = o.w ?? 1.4;
    b.tbox(c, 0, 0.66, 0, w, 0.06, 0.7, { r: 0.02, collide: true });
    b.tbox(c, -w / 2 + 0.25, 0.32, 0, 0.45, 0.62, 0.64, { r: 0.02, collide: true });
    b.tbox(c, w / 2 - 0.04, 0.32, 0, 0.06, 0.62, 0.64, { r: 0.01 });
    for (let i = 0; i < 3; i++) { b.tbox(new THREE.Color(c).multiplyScalar(1.12).getHex(), -w / 2 + 0.25, 0.12 + i * 0.2, 0.325, 0.4, 0.17, 0.02, { r: 0.008 }); b.tsph(0xd8b04a, -w / 2 + 0.25, 0.12 + i * 0.2, 0.34, 0.015, { metal: 1 }); }
    if (o.lamp) tableLamp(b, w / 2 - 0.25, -0.15, 0, { y: 0.69, color: 0x3a9a6a, base: 0xc8a040 });
    if (o.papers !== false) { b.tbox(0xfafafa, 0, 0.7, 0.05, 0.3, 0.01, 0.22, { r: 0.002, ry: 0.2 }); b.tbox(0xf6f0d0, 0.05, 0.71, 0.08, 0.28, 0.01, 0.2, { r: 0.002, ry: -0.15 }); }
  });
}

// ---------------- shops ----------------
export function gondola(b, x, z, ry = 0, o = {}) {
  // double-sided shop shelf along local X
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 2.4, h = o.h ?? 1.5, c = o.color ?? 0xe8e8ee;
    b.tbox(c, 0, h / 2, 0, L, h, 0.06, { r: 0.01, collide: true });
    b.col(0, h / 2, 0, L / 2, h / 2, 0.42);
    b.tbox(o.trim ?? 0x3a7bd5, 0, 0.08, 0, L, 0.16, 0.86, { r: 0.02 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const y = 0.2 + i * ((h - 0.25) / 4);
      b.tbox(c, 0, y, s * 0.22, L - 0.02, 0.025, 0.4, { r: 0.006 });
      b.tbox(o.trim ?? 0x3a7bd5, 0, y + 0.012, s * 0.42, L - 0.02, 0.04, 0.012, { r: 0.004 });
      if (o.items !== false) {
        let px = -L / 2 + 0.06;
        const kind = o.kind ?? 'mixed';
        while (px < L / 2 - 0.12) {
          const pc = pick(PRODUCT);
          const t = kind === 'vhs' ? 0 : rnd();
          if (kind === 'vhs') {
            const bw = 0.035;
            b.tbox(pick([0x1a1a1a, 0x222222, 0xc0392b, 0x2c3e50, 0x8e44ad, 0x16a085, 0xe67e22]), px, y + 0.13, s * 0.25, bw, 0.22, 0.13, { r: 0.004 });
            b.tbox(pick([0xffffff, 0xf1c40f, 0xe74c3c, 0x3498db]), px, y + 0.18, s * 0.25 + s * 0.066, bw * 0.8, 0.05, 0.002, { r: 0, noShadow: true });
            px += bw + 0.006;
          } else if (t < 0.4) {
            const bw = rnd(0.12, 0.2), bh = rnd(0.16, 0.26);
            for (let k = 0; k < 2; k++) b.tbox(pc, px + bw / 2, y + 0.013 + bh / 2, s * (0.12 + k * 0.16), bw, bh, 0.12, { r: 0.008, rough: 0.5 });
            b.tbox(0xffffff, px + bw / 2, y + 0.013 + bh * 0.6, s * 0.3 + s * 0.061, bw * 0.7, bh * 0.3, 0.002, { r: 0, noShadow: true });
            px += bw + 0.02;
          } else if (t < 0.75) {
            const r = rnd(0.035, 0.05), hh = rnd(0.12, 0.2);
            for (let k = 0; k < 3; k++) b.tcyl(pc, px + r, y + 0.013 + hh / 2, s * (0.1 + k * 0.1), r, r, hh, { seg: 10, rough: 0.35 });
            px += r * 2 + 0.015;
          } else {
            const bw = 0.16;
            b.tbox(pc, px + bw / 2, y + 0.1, s * 0.25, bw, 0.18, 0.2, { r: 0.05, rough: 0.6, sy: 1 });
            px += bw + 0.02;
          }
        }
      }
    }
    b.tbox(o.trim ?? 0x3a7bd5, 0, h + 0.05, 0, L + 0.02, 0.1, 0.12, { r: 0.02 });
  });
}
export function wallShelf(b, x, z, ry = 0, o = {}) {
  // single sided shelf against -Z wall
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 2.4, h = o.h ?? 1.9, c = o.color ?? 0xe8e8ee;
    b.tbox(c, 0, h / 2, -0.2, L, h, 0.04, { r: 0.005 });
    for (const s of [-1, 1]) b.tbox(c, s * L / 2, h / 2, 0, 0.04, h, 0.44, { r: 0.008 });
    b.col(0, h / 2, 0, L / 2, h / 2, 0.22);
    for (let i = 0; i < 5; i++) {
      const y = 0.08 + i * ((h - 0.2) / 5);
      b.tbox(c, 0, y, 0, L, 0.025, 0.42, { r: 0.006 });
      let px = -L / 2 + 0.05;
      while (px < L / 2 - 0.1) {
        if (o.kind === 'vhs') {
          const bw = 0.036;
          b.tbox(pick([0x1a1a1a, 0x222222, 0xc0392b, 0x2c3e50, 0x8e44ad, 0x16a085, 0xe67e22, 0x2980b9]), px, y + 0.13, 0.02, bw, 0.21, 0.13, { r: 0.004 });
          b.tbox(pick([0xffffff, 0xf1c40f, 0xe74c3c, 0x3498db]), px, y + 0.18, 0.087, bw * 0.8, 0.05, 0.002, { r: 0, noShadow: true });
          px += bw + 0.005;
        } else if (o.kind === 'jars') {
          const r = 0.05;
          b.tcyl(pick([0xf6e58d, 0xffbe76, 0xbadc58, 0xff7979, 0x7ed6df]), px + r, y + 0.09, 0.02, r, r, 0.15, { seg: 12, rough: 0.2 });
          b.tcyl(0xd8d8d8, px + r, y + 0.175, 0.02, r * 0.9, r * 0.9, 0.025, { seg: 12, metal: 0.8 });
          px += r * 2 + 0.03;
        } else {
          const bw = rnd(0.1, 0.18), bh = rnd(0.14, 0.24);
          b.tbox(pick(PRODUCT), px + bw / 2, y + 0.013 + bh / 2, 0.02, bw, bh, 0.2, { r: 0.008 });
          px += bw + 0.02;
        }
      }
    }
  });
}
export function cooler(b, x, z, ry = 0, o = {}) {
  // glowing glass-door drinks fridge (static)
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 2.4, h = 2.0;
    b.tbox(0xdfe6ec, 0, h / 2, 0, L, h, 0.7, { r: 0.03, collide: true });
    const n = Math.round(L / 0.8);
    for (let i = 0; i < n; i++) {
      const cx = -L / 2 + (i + 0.5) * (L / n);
      b.tbox(0xdff6ff, cx, 1.0, 0.355, L / n - 0.08, 1.75, 0.04, { r: 0.01, emit: 0.6, rough: 0.1, noShadow: true });
      for (let k = 0; k < 5; k++) for (let j = 0; j < 5; j++) b.tcyl(pick(PRODUCT), cx - 0.26 + j * 0.13, 0.28 + k * 0.33, 0.37, 0.035, 0.035, 0.14, { seg: 8, emit: 0.25, noShadow: true });
      b.tbox(CHROME, cx + L / n / 2 - 0.1, 1.0, 0.39, 0.03, 0.5, 0.03, { metal: 1, r: 0.01 });
    }
    b.tbox(0x2a6ad5, 0, h + 0.1, 0.05, L, 0.2, 0.62, { r: 0.03, emit: 0.4 });
    b.light(0, 1.2, 0.9, 0xbfe8ff, 3, 4);
  });
}
export function counter(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 2.4, c = o.color ?? 0xd35454, top = o.top ?? 0xf0ece4;
    b.tbox(c, 0, 0.5, 0, L, 1.0, 0.6, { r: 0.03, collide: true });
    b.tbox(top, 0, 1.02, 0, L + 0.08, 0.05, 0.7, { r: 0.02, rough: 0.25 });
    b.tbox(new THREE.Color(c).multiplyScalar(0.75).getHex(), 0, 0.06, 0.29, L, 0.12, 0.04, { r: 0.01 });
    for (let i = 0; i < Math.floor(L / 0.6); i++) b.tbox(new THREE.Color(c).multiplyScalar(1.15).getHex(), -L / 2 + 0.3 + i * 0.6, 0.55, 0.305, 0.04, 0.8, 0.01, { r: 0.004 });
    if (o.register !== false) register(b, o.regX ?? L * 0.3, 0, 0, { y: 1.045 });
  });
}
export function register(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(0x4a4a52, 0, 0.06, 0, 0.42, 0.12, 0.36, { r: 0.02 });
    b.tbox(0x5a5a64, 0, 0.17, -0.05, 0.38, 0.1, 0.22, { r: 0.02, rx: -0.4 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.tbox(0xeeeeee, -0.1 + j * 0.06, 0.2 + i * 0.006, -0.03 + i * 0.03, 0.04, 0.015, 0.022, { r: 0.004, rx: -0.4 });
    b.tbox(0x2a2a32, 0, 0.3, -0.13, 0.26, 0.12, 0.05, { r: 0.01 });
    b.tbox(0x5fff9a, 0, 0.3, -0.103, 0.2, 0.06, 0.004, { r: 0, emit: 1.5, noShadow: true });
  });
}
export function booth(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? 0xd63031;
    for (const s of [-1, 1]) {
      b.tbox(c, s * 0.75, 0.22, 0, 0.5, 0.44, 1.3, { r: 0.06, collide: true });
      b.tbox(c, s * 1.0, 0.65, 0, 0.16, 0.9, 1.3, { r: 0.07, collide: true });
      b.tbox(0xf0e8e0, s * 0.75, 0.46, 0, 0.46, 0.06, 1.26, { r: 0.03 });
    }
    table(b, 0, 0, Math.PI / 2, { w: 1.2, d: 0.7, h: 0.7, color: 0xf2efe8 });
    b.tcyl(0xd63031, 0.1, 0.79, 0.2, 0.03, 0.03, 0.15, { seg: 10 }); b.tcyl(0xf1c40f, 0.1, 0.79, 0.3, 0.03, 0.03, 0.15, { seg: 10 });
  });
}
export function vending(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? 0xd63031;
    b.tbox(c, 0, 0.95, 0, 0.9, 1.9, 0.75, { r: 0.04, collide: true });
    b.tbox(0xcdeeff, -0.1, 1.15, 0.38, 0.55, 1.2, 0.02, { r: 0.01, emit: 0.7, noShadow: true });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b.tbox(pick(PRODUCT), -0.3 + j * 0.13, 0.7 + i * 0.22, 0.32, 0.09, 0.12, 0.06, { r: 0.01, emit: 0.2 });
    b.tbox(0x2a2a2a, 0.32, 1.2, 0.38, 0.14, 0.4, 0.02, { r: 0.01 });
    b.tbox(0x2a2a2a, -0.1, 0.3, 0.38, 0.5, 0.16, 0.03, { r: 0.01 });
    b.light(0, 1.2, 0.8, 0xbfe8ff, 2, 3.5);
  });
}
export function washerStatic(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? 0xf4f4f0;
    b.tbox(c, 0, 0.45, 0, 0.64, 0.9, 0.66, { r: 0.04, collide: true });
    b.ttorus(0xc8ccd0, 0, 0.42, 0.335, 0.2, 0.03, { metal: 0.9, rough: 0.2, seg: 28 });
    b.tcyl(0x6ab0d8, 0, 0.42, 0.33, 0.18, 0.18, 0.02, { rx: Math.PI / 2, rough: 0.05, metal: 0.2, seg: 24 });
    b.tbox(0xdedede, 0, 0.83, 0.25, 0.6, 0.1, 0.12, { r: 0.02 });
    b.tcyl(0x888888, 0.18, 0.83, 0.32, 0.03, 0.03, 0.03, { rx: Math.PI / 2 });
    b.tbox(o.light ?? 0x5fff7a, -0.18, 0.83, 0.312, 0.05, 0.02, 0.004, { r: 0, emit: 2, noShadow: true });
  });
}
export function arcade(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? 0x6c5ce7;
    b.tbox(c, 0, 0.9, 0, 0.7, 1.8, 0.7, { r: 0.03, collide: true });
    b.tbox(0x111111, 0, 1.25, 0.26, 0.56, 0.5, 0.2, { r: 0.02, rx: -0.15 });
    b.tbox(pick([0x5fe0ff, 0xff5fa8, 0x8aff7a]), 0, 1.27, 0.37, 0.46, 0.38, 0.01, { r: 0, emit: 1.6, rx: -0.15, noShadow: true });
    b.tbox(0x222222, 0, 0.92, 0.4, 0.6, 0.06, 0.24, { r: 0.02, rx: 0.2 });
    b.tsph(0xe74c3c, -0.15, 0.98, 0.42, 0.03); b.tsph(0xf1c40f, 0.1, 0.97, 0.44, 0.025); b.tsph(0x3498db, 0.18, 0.97, 0.44, 0.025);
    b.tbox(0xffd35f, 0, 1.68, 0.3, 0.6, 0.18, 0.06, { r: 0.02, emit: 1.2 });
    b.light(0, 1.3, 0.8, 0xa58cff, 1.5, 3);
  });
}
export function bowlingLane(b, laneMat, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const L = o.len ?? 16, w = 1.1;
    b.box(laneMat, 0, 0.04, 0, w, 0.08, L, { collide: true });
    for (const s of [-1, 1]) {
      b.tbox(0x2a2a32, s * (w / 2 + 0.12), 0.0, 0, 0.24, 0.06, L, { r: 0.05 });
      b.tbox(0x6a4a3a, s * (w / 2 + 0.3), 0.12, 0, 0.12, 0.24, L, { r: 0.03, collide: true });
    }
    // pin deck & back
    b.tbox(0x1a1a22, 0, 0.6, -L / 2 - 0.6, w + 0.8, 1.2, 0.2, { r: 0.02, collide: true });
    b.tbox(0x2a2440, 0, 1.6, -L / 2 + 0.3, w + 0.8, 0.8, 0.4, { r: 0.04 });
    b.tbox(0xff5fa8, 0, 1.6, -L / 2 + 0.51, w + 0.6, 0.1, 0.01, { r: 0, emit: 2, noShadow: true });
    for (let i = 0; i < 6; i++) b.tbox(0x2a8af0, 0, 0.081, L / 2 - 3.5 - i * 0.04, 0.02, 0.002, 0.02, { noShadow: true });
    for (let i = -2; i <= 2; i++) b.tbox(0x2a8af0, i * 0.18, 0.081, L / 2 - 4.5 + Math.abs(i) * 0.3, 0.03, 0.002, 0.08, { noShadow: true });
  });
}
export function bigSign(b, text, x, y, z, ry, o = {}) {
  // glowing neon text sign on a plane (bloom picks it up)
  const tex = signTexture(text, { w: o.tw ?? 1024, h: o.th ?? 256, size: o.size ?? 150, color: o.color ?? '#ffffff', glow: o.glow ?? '#ff5fa8', blur: 28, stroke: o.stroke, strokeW: o.strokeW, sub: o.sub, subSize: o.subSize, dy: o.dy });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: true, fog: true });
  mat.color.setScalar(o.bright ?? 2.2);
  const w = o.w ?? 4, h = w * ((o.th ?? 256) / (o.tw ?? 1024));
  b.push(x, y, z, ry);
  const m = b.mesh(new THREE.PlaneGeometry(w, h), mat, 0, 0, 0, {});
  m.receiveShadow = false;
  m.renderOrder = 2;
  if (o.back) b.tbox(o.back, 0, 0, -0.06, w * 1.02, h * 0.9, 0.1, { r: 0.04 });
  if (o.light !== false) b.light(0, 0, 0.8, o.lightColor ?? (o.glow ?? 0xff5fa8), o.li ?? 4, o.ld ?? 8);
  b.pop();
  return m;
}
export function poster(b, draw, x, y, z, ry, w = 0.6, h = 0.85) {
  const t = canvasTexture(256, Math.round((256 * h) / w), draw);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
  b.push(x, y, z, ry);
  b.mesh(new THREE.PlaneGeometry(w, h), m, 0, 0, 0.01, {});
  b.pop();
}

// ---------------- street ----------------
export function streetLamp(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const h = o.h ?? 5.2;
    b.tcyl(0x2a2d3a, 0, 0.15, 0, 0.14, 0.17, 0.3, { seg: 12, collide: true, metal: 0.6, rough: 0.4 });
    b.tcyl(0x2a2d3a, 0, h / 2, 0, 0.06, 0.08, h, { seg: 10, metal: 0.6, rough: 0.4 });
    b.col(0, h / 2, 0, 0.1, h / 2, 0.1);
    b.tcyl(0x2a2d3a, 0, h, 0.6, 0.04, 0.04, 1.2, { rx: Math.PI / 2, seg: 8, metal: 0.6 });
    b.tbox(0x2a2d3a, 0, h - 0.05, 1.2, 0.3, 0.12, 0.55, { r: 0.05, metal: 0.6 });
    b.tbox(0xffe0a0, 0, h - 0.12, 1.2, 0.24, 0.02, 0.45, { r: 0.01, emit: 3, noShadow: true });
    b.light(0, h - 0.4, 1.2, 0xffc078, 16, 16, { prio: 1.4 });
  });
}
export function tree(b, x, z, o = {}) {
  W(b, x, z, rnd(0, 6.28), o.y, () => {
    const s = o.s ?? rnd(0.85, 1.25), h = 2.4 * s;
    b.tcyl(0x5a3a26, 0, h / 2, 0, 0.12 * s, 0.2 * s, h, { seg: 9, collide: true, rough: 0.9 });
    b.tcyl(0x5a3a26, 0.25 * s, h * 0.75, 0, 0.05 * s, 0.08 * s, 0.9 * s, { seg: 7, rz: -0.7 });
    const cols = o.colors ?? [0x2f6b3a, 0x3a7d44, 0x2a5e36, 0x467f3a];
    const blobs = [[0, h + 0.5 * s, 0, 1.25], [0.7, h + 0.2 * s, 0.3, 0.9], [-0.6, h + 0.3 * s, -0.4, 0.95], [0.2, h + 1.1 * s, -0.2, 0.9], [-0.3, h + 0.1 * s, 0.6, 0.8], [0.5, h + 0.8 * s, -0.6, 0.75]];
    for (const [bx, by, bz, r] of blobs) {
      let g = new THREE.IcosahedronGeometry(r * s, 3);
      g.deleteAttribute('uv'); g.deleteAttribute('normal');
      g = mergeVertices(g);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 4.1 + bx * 7) * 0.06 + Math.sin(p.getY(i) * 5.3 + bz * 3) * 0.06; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); }
      g.computeVertexNormals();
      b.tgeo(g, pick(cols), bx * s, by, bz * s, { rough: 0.85 });
    }
  });
}
export function pine(b, x, z, o = {}) {
  W(b, x, z, rnd(0, 6.28), o.y, () => {
    const s = o.s ?? rnd(0.9, 1.3);
    b.tcyl(0x4a3020, 0, 0.6 * s, 0, 0.1 * s, 0.14 * s, 1.2 * s, { seg: 8, collide: true });
    for (let i = 0; i < 4; i++) b.tcyl(pick([0x1f4d32, 0x24573a, 0x1a4430]), 0, (1.1 + i * 0.75) * s, 0, 0.05, (1.3 - i * 0.28) * s, 1.3 * s, { seg: 11, rough: 0.85 });
  });
}
export function bush(b, x, z, o = {}) {
  W(b, x, z, 0, o.y, () => {
    const s = o.s ?? rnd(0.7, 1.1);
    for (let i = 0; i < 4; i++) {
      let g = new THREE.IcosahedronGeometry(rnd(0.35, 0.5) * s, 2);
      g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const f = 1 + Math.sin(p.getX(k) * 9 + i) * 0.08 + Math.sin(p.getZ(k) * 11) * 0.06; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f); }
      g.computeVertexNormals();
      b.tgeo(g, pick([0x2f6b3a, 0x3a7d44, 0x355f30]), rnd(-0.4, 0.4) * s, 0.35 * s, rnd(-0.3, 0.3) * s, { rough: 0.85, sy: 0.8 });
    }
    if (o.flowers) for (let i = 0; i < 6; i++) b.tsph(pick([0xff6fa8, 0xffe07a, 0xffffff]), rnd(-0.5, 0.5) * s, rnd(0.5, 0.7) * s, rnd(-0.4, 0.4) * s, 0.05, { emit: 0.15 });
  });
}
export function hedge(b, x, z, len, ry = 0) {
  W(b, x, z, ry, 0, () => {
    b.tbox(0x2f6040, 0, 0.5, 0, len, 1.0, 0.7, { r: 0.25, seg: 3, collide: true, rough: 0.9 });
  });
}
export function picketFence(b, x0, z0, x1, z1, o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
  W(b, (x0 + x1) / 2, (z0 + z1) / 2, ry, o.y, () => {
    const c = o.color ?? 0xf4f0e6, h = o.h ?? 0.9;
    for (const y of [0.25, 0.65]) b.tbox(c, 0, y * h / 0.9, -0.03, L, 0.07, 0.03, { r: 0.008 });
    const n = Math.floor(L / 0.16);
    for (let i = 0; i <= n; i++) {
      const px = -L / 2 + (i * L) / n;
      b.tbox(c, px, h / 2, 0, 0.09, h, 0.025, { r: 0.008 });
      b.tbox(c, px, h + 0.02, 0, 0.064, 0.064, 0.025, { r: 0.004, rz: Math.PI / 4 });
    }
    b.col(0, h / 2, 0, L / 2, h / 2 + 0.1, 0.06);
  });
}
export function mailbox(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    b.tbox(0x6a4a30, 0, 0.5, 0, 0.08, 1.0, 0.08, { r: 0.01, collide: true });
    b.tbox(o.color ?? 0x2e5fb0, 0, 1.08, 0, 0.22, 0.2, 0.42, { r: 0.09 });
    b.tbox(0xe74c3c, 0.12, 1.18, 0.08, 0.02, 0.18, 0.04, { r: 0.006 });
  });
}
export function hydrant(b, x, z, o = {}) {
  W(b, x, z, 0, o.y, () => {
    b.tcyl(0xd63031, 0, 0.3, 0, 0.11, 0.13, 0.6, { seg: 14, collide: true, rough: 0.35 });
    b.tsph(0xd63031, 0, 0.6, 0, 0.11, { half: true, rough: 0.35 });
    b.tcyl(0xd63031, 0, 0.42, 0, 0.05, 0.05, 0.38, { rz: Math.PI / 2, seg: 10 });
    b.tcyl(0xd8d8d8, 0, 0.72, 0, 0.03, 0.04, 0.05, { seg: 8, metal: 0.8 });
  });
}
export function trashcan(b, x, z, o = {}) {
  W(b, x, z, rnd(0, 6), o.y, () => {
    b.tcyl(0x7a8a90, 0, 0.42, 0, 0.27, 0.23, 0.84, { seg: 18, metal: 0.7, rough: 0.35, collide: true });
    for (let i = 0; i < 4; i++) b.ttorus(0x8a9aa0, 0, 0.12 + i * 0.22, 0, 0.24 + i * 0.012, 0.012, { rx: Math.PI / 2, metal: 0.7, seg: 24 });
    b.tcyl(0x8a9aa0, 0, 0.87, 0, 0.29, 0.29, 0.05, { seg: 18, metal: 0.7, rough: 0.35, rz: 0.08 });
    b.tbox(0x5a6a70, 0, 0.92, 0, 0.14, 0.04, 0.04, { r: 0.015, metal: 0.7 });
  });
}
export function dumpster(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? 0x2e7d4a;
    b.tbox(c, 0, 0.65, 0, 2.0, 1.1, 1.1, { r: 0.04, collide: true });
    b.tbox(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0, 1.24, -0.05, 2.04, 0.06, 1.2, { r: 0.02, rx: -0.08 });
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.tcyl(0x222222, s * 0.8, 0.07, t * 0.4, 0.07, 0.07, 0.06, { rx: Math.PI / 2 });
  });
}
export function bench(b, x, z, ry = 0, o = {}) {
  W(b, x, z, ry, o.y, () => {
    for (let i = 0; i < 3; i++) b.tbox(0x9a6a3a, 0, 0.45, -0.12 + i * 0.13, 1.6, 0.04, 0.1, { r: 0.01 });
    for (let i = 0; i < 2; i++) b.tbox(0x9a6a3a, 0, 0.7 + i * 0.14, -0.25, 1.6, 0.1, 0.03, { r: 0.01, rx: -0.15 });
    for (const s of [-1, 1]) { b.tbox(0x2a2d3a, s * 0.7, 0.22, 0, 0.06, 0.44, 0.4, { r: 0.01 }); b.tbox(0x2a2d3a, s * 0.7, 0.65, -0.26, 0.05, 0.5, 0.04, { r: 0.01 }); }
    b.col(0, 0.3, 0, 0.8, 0.3, 0.25);
  });
}
export function stopSign(b, x, z, ry = 0) {
  W(b, x, z, ry, 0, () => {
    b.tcyl(0x9aa0a8, 0, 1.2, 0, 0.03, 0.03, 2.4, { seg: 8, metal: 0.8, collide: true });
    const g = new THREE.CylinderGeometry(0.32, 0.32, 0.03, 8);
    b.tgeo(g, 0xd63031, 0, 2.3, 0.04, { rx: Math.PI / 2, ry: Math.PI / 8, rough: 0.4 });
    b.tbox(0xffffff, 0, 2.3, 0.06, 0.4, 0.09, 0.005, { r: 0, noShadow: true });
  });
}
export function powerPole(b, x, z, ry = 0) {
  W(b, x, z, ry, 0, () => {
    b.tcyl(0x6a4a32, 0, 4.5, 0, 0.12, 0.16, 9, { seg: 8, collide: true, rough: 0.9 });
    b.tbox(0x6a4a32, 0, 8.2, 0, 1.8, 0.12, 0.12, { r: 0.01 });
    for (const s of [-0.75, 0, 0.75]) b.tcyl(0x3a6a4a, s, 8.33, 0, 0.04, 0.05, 0.14, { seg: 8, rough: 0.2 });
    b.tcyl(0x5a5a62, 0.3, 7.4, 0.2, 0.18, 0.18, 0.5, { seg: 12, metal: 0.5 });
  });
}
export function trafficCone(b, x, z) {
  W(b, x, z, 0, 0, () => {
    b.tbox(0xff6a20, 0, 0.02, 0, 0.36, 0.04, 0.36, { r: 0.02 });
    b.tcyl(0xff6a20, 0, 0.3, 0, 0.03, 0.14, 0.56, { seg: 14 });
    b.tcyl(0xffffff, 0, 0.32, 0, 0.085, 0.1, 0.1, { seg: 14 });
  });
}
export function car(b, x, z, ry = 0, o = {}) {
  // parked sedan with rounded body
  W(b, x, z, ry, o.y, () => {
    const c = o.color ?? pick([0x2e86c1, 0xc0392b, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xecf0f1, 0x16a085, 0xe67e22]);
    b.tbox(c, 0, 0.6, 0, 1.75, 0.55, 4.0, { r: 0.22, seg: 3, collide: true, rough: 0.25, metal: 0.4 });
    b.tbox(c, 0, 1.05, -0.25, 1.55, 0.5, 2.0, { r: 0.22, seg: 3, rough: 0.25, metal: 0.4 });
    b.col(0, 1.05, -0.25, 0.78, 0.25, 1.0);
    b.tbox(0x2a3a4a, 0, 1.07, -0.25, 1.58, 0.36, 1.8, { r: 0.14, rough: 0.05, metal: 0.6 });
    b.tbox(CHROME, 0, 0.42, 2.0, 1.7, 0.14, 0.1, { r: 0.05, metal: 1, rough: 0.2 });
    b.tbox(CHROME, 0, 0.42, -2.0, 1.7, 0.14, 0.1, { r: 0.05, metal: 1, rough: 0.2 });
    for (const s of [-1, 1]) {
      b.tsph(0xfff4d0, s * 0.6, 0.65, 1.99, 0.11, { sz: 0.4, emit: 0.4 });
      b.tbox(0xc01010, s * 0.65, 0.68, -2.0, 0.3, 0.12, 0.04, { r: 0.02, emit: 0.3 });
      for (const t of [-1, 1]) {
        b.tcyl(0x1a1a1a, s * 0.82, 0.34, t * 1.3, 0.34, 0.34, 0.24, { rz: Math.PI / 2, seg: 18, rough: 0.8 });
        b.tcyl(0xc8ccd0, s * 0.95, 0.34, t * 1.3, 0.18, 0.18, 0.02, { rz: Math.PI / 2, seg: 14, metal: 1, rough: 0.2 });
      }
    }
  });
}
