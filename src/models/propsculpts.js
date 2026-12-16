// Sculpted props (loot, decor). Each returns a Sculpt in world meters, base at y=0, centered on x/z.
import { Sculpt, SH, linHex } from '../sculpt/sdf.js';

const GOLD = { color: 0xf3c33f, metal: 1, rough: 0.22 };
const CHROME = { color: 0xdfe4ea, metal: 1, rough: 0.15 };
const PORC = { color: 0xf7f6f1, rough: 0.12 };
const WOOD = (c = 0x8a5a32) => ({ color: c, rough: 0.55 });
const sh = (hex, f) => { const r = ((hex >> 16) & 255) * f, g = ((hex >> 8) & 255) * f, b = (hex & 255) * f; return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b); };
const wood = (S, base = 0x8a5a32) => {
  const a = linHex(base), b = linHex(sh(base, 0.78));
  S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['wood'], fn: (x, y, z) => { const t = 0.5 + 0.5 * Math.sin((x * 3 + z * 2) * 7 + Math.sin(y * 21 + x * 5) * 2.2); return a.map((v, i) => v * t + b[i] * (1 - t)); } });
};

function toilet(mat, seatC) {
  const S = new Sculpt();
  const m = { ...mat, k: 0.03 };
  // pedestal
  S.add(SH.cone([0, 0.01, 0.02], [0, 0.3, 0.06], 0.13, 0.11), m);
  S.add(SH.ellipsoid([0, 0.02, 0.03], [0.17, 0.03, 0.2]), m);
  // bowl
  S.add(SH.ellipsoid([0, 0.33, 0.12], [0.2, 0.1, 0.25]), { ...mat, k: 0.06 });
  S.add(SH.cut(SH.ellipsoid([0, 0.38, 0.12], [0.21, 0.06, 0.26]), [0, -1, 0], -0.33), { ...mat, k: 0.02 });
  S.sub(SH.ellipsoid([0, 0.42, 0.13], [0.15, 0.13, 0.19]), { color: sh(mat.color, 0.85), metal: mat.metal, rough: mat.rough, k: 0.02 });
  // water
  S.add(SH.cut(SH.ellipsoid([0, 0.3, 0.13], [0.1, 0.03, 0.12]), [0, 1, 0], 0.32), { color: 0x7ec8e8, rough: 0.05, k: 0.005 });
  // seat ring + lid (lid raised)
  S.add(SH.torus([0, 0.445, 0.13], 0.165, 0.022, [0, 0, 0]), { color: seatC, rough: 0.35, k: 0.004, tag: 'seat' });
  S.add(SH.ellipsoid([0, 0.66, -0.13], [0.19, 0.23, 0.025], [-0.12, 0, 0]), { color: seatC, rough: 0.35, k: 0.004, tag: 'seat' });
  // tank
  S.add(SH.box([0, 0.62, -0.17], [0.21, 0.2, 0.09], 0.04), { ...mat, k: 0.03 });
  S.add(SH.box([0, 0.83, -0.17], [0.23, 0.025, 0.105], 0.02), { ...mat, k: 0.008 });
  // flush lever
  S.add(SH.capsule([0.17, 0.75, -0.07], [0.24, 0.73, -0.06], 0.012), { ...CHROME, k: 0.005 });
  S.add(SH.cyl([0.17, 0.75, -0.08], 0.022, 0.012, 0.005, [Math.PI / 2, 0, 0]), { ...CHROME, k: 0.004 });
  S.cell = 0.007;
  return S;
}

export const PROP_SCULPTS = {
  toilet: () => toilet(PORC, 0xf2f0ea),
  goldtoilet: () => toilet(GOLD, 0xb0203a),
  gnome: () => gnome(false),
  goldgnome: () => gnome(true),
  teddy() {
    const S = new Sculpt();
    const fur = { color: 0xa8683a, rough: 0.95, k: 0.04, tag: 'fur' };
    S.add(SH.ellipsoid([0, 0.2, 0], [0.16, 0.18, 0.14]), fur);
    S.add(SH.sphere([0, 0.43, 0.01], 0.13), fur);
    S.sym ? null : null;
    for (const s of [1, -1]) {
      S.add(SH.sphere([s * 0.1, 0.54, -0.01], 0.05), fur);
      S.sub(SH.sphere([s * 0.1, 0.54, 0.035], 0.028), { color: 0xe8b88a, k: 0.01 });
      S.add(SH.capsule([s * 0.14, 0.27, 0.02], [s * 0.22, 0.14, 0.08], 0.055), fur);
      S.add(SH.capsule([s * 0.08, 0.08, 0.05], [s * 0.1, 0.05, 0.16], 0.065), fur);
      S.add(SH.ellipsoid([s * 0.1, 0.05, 0.2], [0.04, 0.045, 0.012]), { color: 0xe8b88a, rough: 1, k: 0.01 });
      S.add(SH.sphere([s * 0.045, 0.46, 0.115], 0.018), { color: 0x111111, rough: 0.1, k: 0.004 });
    }
    S.add(SH.ellipsoid([0, 0.4, 0.11], [0.06, 0.045, 0.045]), { color: 0xe8c49a, rough: 1, k: 0.02 });
    S.add(SH.ellipsoid([0, 0.42, 0.155], [0.025, 0.018, 0.015]), { color: 0x2a1a10, rough: 0.2, k: 0.008 });
    S.add(SH.ellipsoid([0, 0.2, 0.12], [0.1, 0.11, 0.03]), { color: 0xe8c49a, rough: 1, k: 0.03 });
    for (const s of [1, -1]) S.add(SH.ellipsoid([s * 0.04, 0.315, 0.12], [0.045, 0.03, 0.02], [0, 0, s * 0.3]), { color: 0xd0303a, rough: 0.5, k: 0.006 });
    S.add(SH.sphere([0, 0.315, 0.13], 0.02), { color: 0xd0303a, rough: 0.5, k: 0.004 });
    S.cell = 0.007;
    return S;
  },
  trophy() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.05, 0], [0.11, 0.05, 0.11], 0.012), { color: 0x1d1d22, rough: 0.3, k: 0.005 });
    S.add(SH.box([0, 0.11, 0], [0.075, 0.012, 0.075], 0.006), { ...GOLD, k: 0.004 });
    S.add(SH.lathe([0, 0.12, 0], [[0.05, 0], [0.03, 0.03], [0.018, 0.1], [0.03, 0.13], [0.09, 0.17], [0.11, 0.26], [0.12, 0.34]], 0.012), { ...GOLD, k: 0.02 });
    S.sub(SH.cone([0, 0.3, 0], [0, 0.48, 0], 0.09, 0.11), { ...GOLD, color: 0xc9982a, k: 0.01 });
    for (const s of [1, -1]) S.add(SH.arc([s * 0.12, 0.36, 0], 0.055, 0.012, 1.4, [Math.PI / 2, 0, s * Math.PI / 2]), { ...GOLD, k: 0.012 });
    S.add(SH.box([0, 0.06, 0.112], [0.06, 0.02, 0.004], 0.003), { ...GOLD, k: 0.002 });
    S.cell = 0.0055;
    return S;
  },
  vase() {
    const S = new Sculpt();
    S.add(SH.lathe([0, 0, 0], [[0.0, 0.0], [0.09, 0.005], [0.11, 0.04], [0.17, 0.2], [0.16, 0.32], [0.08, 0.45], [0.065, 0.52], [0.09, 0.56]], 0.014), { color: 0xf4f2ea, rough: 0.1, k: 0.01, tag: 'porc' });
    S.sub(SH.cone([0, 0.45, 0], [0, 0.6, 0], 0.05, 0.075), { color: 0x2a3a7a, rough: 0.2, k: 0.01 });
    const blue = linHex(0x2a4aa8), white = linHex(0xf4f2ea);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['porc'], fn: (x, y, z) => {
      const a = Math.atan2(x, z);
      const band = Math.abs(y - 0.08) < 0.012 || Math.abs(y - 0.44) < 0.01;
      const flower = Math.sin(a * 6) * Math.sin((y - 0.12) * 30) > 0.55 && y > 0.14 && y < 0.38;
      const vine = Math.abs(Math.sin(a * 3 + y * 18)) < 0.12 && y > 0.12 && y < 0.4;
      return band || flower || vine ? blue : white;
    } });
    S.cell = 0.006;
    return S;
  },
  duck() {
    const S = new Sculpt();
    const y = { color: 0xffd23a, rough: 0.25, k: 0.05 };
    S.add(SH.ellipsoid([0, 0.13, 0], [0.16, 0.12, 0.2]), y);
    S.add(SH.ellipsoid([0, 0.2, -0.16], [0.08, 0.08, 0.06], [-0.6, 0, 0]), y);
    S.add(SH.sphere([0, 0.32, 0.1], 0.1), y);
    S.add(SH.ellipsoid([0, 0.3, 0.205], [0.06, 0.022, 0.06]), { color: 0xff7a1a, rough: 0.3, k: 0.015 });
    for (const s of [1, -1]) {
      S.add(SH.sphere([s * 0.045, 0.35, 0.18], 0.022), { color: 0xffffff, rough: 0.1, k: 0.003 });
      S.add(SH.sphere([s * 0.048, 0.352, 0.198], 0.011), { color: 0x111111, rough: 0.1, k: 0.002 });
      S.add(SH.ellipsoid([s * 0.15, 0.16, -0.01], [0.03, 0.07, 0.11], [0.2, 0, s * 0.2]), y);
    }
    S.cell = 0.006;
    return S;
  },
  bowlpin() {
    const S = new Sculpt();
    S.add(SH.lathe([0, 0, 0], [[0, 0.0], [0.045, 0.01], [0.06, 0.09], [0.058, 0.16], [0.028, 0.25], [0.03, 0.31], [0.033, 0.35], [0, 0.385]], 0.006), { color: 0xfafafa, rough: 0.12, k: 0.01, tag: 'pin' });
    S.paint(SH.custom((x, y) => Math.abs(y - 0.24) - 0.008, [-1, 0, -1, 1, 1, 1]), { color: 0xd02020, tags: ['pin'] });
    S.paint(SH.custom((x, y) => Math.abs(y - 0.265) - 0.008, [-1, 0, -1, 1, 1, 1]), { color: 0xd02020, tags: ['pin'] });
    S.cell = 0.005;
    return S;
  },
  bowlball() {
    const S = new Sculpt();
    S.add(SH.sphere([0, 0.11, 0], 0.11), { color: 0x3a8a3a, rough: 0.08, tag: 'ball' });
    for (const [x, y] of [[-0.022, 0.19], [0.022, 0.19], [0, 0.15]]) S.sub(SH.capsule([x, y + 0.03, 0.06], [x * 0.6, y - 0.05, 0.02], 0.012), { color: 0x0a1a0a, k: 0.006 });
    const a = linHex(0x2f9a3a), b = linHex(0x0e4a2a);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['ball'], fn: (x, y, z) => { const t = 0.5 + 0.5 * Math.sin(x * 60 + Math.sin(y * 50 + z * 40) * 3); return a.map((v, i) => v * t + b[i] * (1 - t)); } });
    S.cell = 0.005;
    return S;
  },
  fish() {
    const S = new Sculpt();
    const sk = { color: 0x7fa8a0, rough: 0.2, k: 0.03, tag: 'fish' };
    S.add(SH.ellipsoid([0, 0.12, 0], [0.07, 0.11, 0.3]), sk);
    S.add(SH.ellipsoid([0, 0.12, -0.3], [0.02, 0.1, 0.06], [0.0, 0, 0]), sk);
    S.add(SH.ellipsoid([0, 0.19, -0.36], [0.015, 0.07, 0.05], [0.8, 0, 0]), sk);
    S.add(SH.ellipsoid([0, 0.05, -0.36], [0.015, 0.07, 0.05], [-0.8, 0, 0]), sk);
    S.add(SH.ellipsoid([0, 0.22, -0.02], [0.012, 0.05, 0.12], [0.3, 0, 0]), sk);
    S.sub(SH.ellipsoid([0, 0.1, 0.3], [0.04, 0.02, 0.05]), { color: 0x6a2a2a, k: 0.01 });
    for (const s of [1, -1]) {
      S.add(SH.sphere([s * 0.05, 0.15, 0.22], 0.026), { color: 0xffffff, rough: 0.1, k: 0.004 });
      S.add(SH.sphere([s * 0.068, 0.155, 0.23], 0.013), { color: 0x111111, rough: 0.1, k: 0.002 });
      S.add(SH.ellipsoid([s * 0.065, 0.08, 0.1], [0.008, 0.04, 0.06], [0.4, 0, s * 0.4]), sk);
    }
    const a = linHex(0x8fb8a8), b = linHex(0x3a5a6a), w = linHex(0xe8eed8);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['fish'], fn: (x, y, z) => { if (y < 0.08) return w; const t = 0.5 + 0.5 * Math.sin(z * 40) * Math.sin(y * 50); return a.map((v, i) => v * t + b[i] * (1 - t)); } });
    S.cell = 0.006;
    return S;
  },
  piggy() {
    const S = new Sculpt();
    const p = { color: 0xf5a0b8, rough: 0.12, k: 0.03 };
    S.add(SH.ellipsoid([0, 0.15, 0], [0.13, 0.12, 0.17]), p);
    S.add(SH.cyl([0, 0.15, 0.18], 0.05, 0.03, 0.012, [Math.PI / 2, 0, 0]), p);
    S.sub(SH.sphere([0.018, 0.15, 0.21], 0.01), { color: 0xa04060, k: 0.004 });
    S.sub(SH.sphere([-0.018, 0.15, 0.21], 0.01), { color: 0xa04060, k: 0.004 });
    for (const s of [1, -1]) {
      S.add(SH.cone([s * 0.07, 0.25, 0.08], [s * 0.1, 0.31, 0.06], 0.035, 0.01), p);
      S.add(SH.sphere([s * 0.05, 0.2, 0.14], 0.016), { color: 0x111111, rough: 0.1, k: 0.004 });
      for (const z of [0.09, -0.09]) S.add(SH.capsule([s * 0.07, 0.06, z], [s * 0.075, 0.0, z], 0.03), p);
    }
    S.sub(SH.box([0, 0.27, -0.02], [0.008, 0.02, 0.05], 0.004), { color: 0x401020, k: 0.004 });
    S.add(SH.torus([0, 0.18, -0.18], 0.02, 0.006, [Math.PI / 2, 0.6, 0]), p);
    S.cell = 0.0055;
    return S;
  },
  bust() {
    const S = new Sculpt();
    const marble = { color: 0xece8e0, rough: 0.35, k: 0.04, tag: 'marble' };
    S.add(SH.box([0, 0.06, 0], [0.13, 0.06, 0.13], 0.02), { ...marble, color: 0x2a2a30, k: 0.01, tag: 'base' });
    S.add(SH.ellipsoid([0, 0.2, 0], [0.18, 0.1, 0.11]), marble);
    S.add(SH.capsule([0, 0.22, 0], [0, 0.32, 0.01], 0.06), marble);
    S.add(SH.ellipsoid([0, 0.4, 0.01], [0.11, 0.12, 0.11]), marble);
    S.add(SH.ellipsoid([0, 0.39, 0.11], [0.03, 0.03, 0.03]), marble);
    for (const s of [1, -1]) {
      S.add(SH.ellipsoid([s * 0.035, 0.355, 0.1], [0.04, 0.015, 0.02], [0, 0, s * 0.4]), marble);
      S.sub(SH.sphere([s * 0.04, 0.43, 0.105], 0.017), { ...marble, k: 0.01 });
      S.add(SH.sphere([s * 0.11, 0.4, 0], 0.025), marble);
    }
    S.add(SH.cut(SH.ellipsoid([0, 0.44, -0.01], [0.115, 0.1, 0.115]), [0, -1, 0], -0.45), marble);
    const a = linHex(0xf2eee6), b = linHex(0xb8b4ae);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['marble'], fn: (x, y, z) => { const t = Math.abs(Math.sin(x * 30 + y * 22 + Math.sin(z * 40) * 2)); return t < 0.06 ? b : a; } });
    S.cell = 0.006;
    return S;
  },
  cake() {
    const S = new Sculpt();
    S.add(SH.cyl([0, 0.012, 0], 0.2, 0.012, 0.005), { color: 0xf0f0f0, rough: 0.1, k: 0.005 });
    S.add(SH.cyl([0, 0.08, 0], 0.16, 0.06, 0.02), { color: 0xf6d6e0, rough: 0.6, k: 0.01, tag: 'cake' });
    S.add(SH.cyl([0, 0.19, 0], 0.11, 0.05, 0.02), { color: 0xf6d6e0, rough: 0.6, k: 0.01, tag: 'cake' });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      S.add(SH.capsule([Math.sin(a) * 0.162, 0.13, Math.cos(a) * 0.162], [Math.sin(a) * 0.162, 0.1 - (i % 3) * 0.015, Math.cos(a) * 0.162], 0.012), { color: 0xfff6fa, rough: 0.4, k: 0.01 });
      if (i % 2 === 0) S.add(SH.sphere([Math.sin(a) * 0.08, 0.255, Math.cos(a) * 0.08], 0.018), { color: 0xd0102a, rough: 0.1, k: 0.004 });
    }
    S.add(SH.torus([0, 0.14, 0], 0.15, 0.014), { color: 0xfff6fa, rough: 0.4, k: 0.01 });
    S.add(SH.cyl([0, 0.3, 0], 0.008, 0.05, 0.003), { color: 0x6ac0ff, rough: 0.4, k: 0.004 });
    S.add(SH.ellipsoid([0, 0.365, 0], [0.008, 0.016, 0.008]), { color: 0xffc040, emit: 1.5, k: 0.003 });
    S.cell = 0.006;
    return S;
  },
  globe() {
    const S = new Sculpt();
    S.add(SH.cyl([0, 0.015, 0], 0.11, 0.015, 0.008), WOOD(0x5a3418));
    S.add(SH.capsule([0, 0.02, 0], [0, 0.08, 0], 0.015), { ...GOLD });
    S.add(SH.arc([0, 0.26, 0], 0.17, 0.008, 1.9, [0, 0, Math.PI / 2 + 0.4]), { ...GOLD, k: 0.004 });
    S.add(SH.sphere([0, 0.26, 0], 0.15), { color: 0x2a6ab8, rough: 0.3, tag: 'globe', k: 0.004 });
    const sea = linHex(0x2a6ab8), land = linHex(0x6ab84a), sand = linHex(0xd8c070);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['globe'], fn: (x, y, z) => { const n = Math.sin(x * 22) * Math.cos(z * 19) + Math.sin(y * 25 + x * 9) * 0.6; return n > 0.75 ? sand : n > 0.35 ? land : sea; } });
    S.cell = 0.006;
    return S;
  },
  guitar() {
    const S = new Sculpt();
    const body = { color: 0xd8873a, rough: 0.25, k: 0.04, tag: 'gbody' };
    S.add(SH.ellipsoid([0, 0.2, 0], [0.19, 0.17, 0.055]), body);
    S.add(SH.ellipsoid([0, 0.42, 0], [0.14, 0.13, 0.055]), body);
    S.sub(SH.cyl([0, 0.38, 0.06], 0.045, 0.03, 0.004, [Math.PI / 2, 0, 0]), { color: 0x1a0e06, k: 0.004 });
    S.add(SH.torus([0, 0.38, 0.05], 0.052, 0.006, [Math.PI / 2, 0, 0]), { color: 0x2a1a0a, k: 0.003 });
    S.add(SH.box([0, 0.2, 0.055], [0.06, 0.012, 0.008], 0.004), { color: 0x2a1a0a, rough: 0.4, k: 0.003 });
    S.add(SH.box([0, 0.75, 0.025], [0.028, 0.25, 0.02], 0.008), { color: 0x4a2a14, rough: 0.4, k: 0.01 });
    S.add(SH.box([0, 1.03, 0.02], [0.045, 0.06, 0.018], 0.01, [-0.15, 0, 0]), { color: 0x2a1a0a, rough: 0.4, k: 0.01 });
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) S.add(SH.capsule([s * 0.045, 1.0 + i * 0.03, 0.02], [s * 0.065, 1.0 + i * 0.03, 0.02], 0.007), { ...CHROME, k: 0.003 });
    const a = linHex(0xe89a4a), b = linHex(0x6a3010);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['gbody'], fn: (x, y) => { const r = Math.hypot(x, (y - 0.3) * 0.8); const t = Math.min(1, Math.max(0, (r - 0.08) / 0.12)); return a.map((v, i) => v * (1 - t) + b[i] * t); } });
    S.cell = 0.0065;
    return S;
  },
  cactus() {
    const S = new Sculpt();
    S.add(SH.lathe([0, 0, 0], [[0.07, 0], [0.11, 0.16], [0.12, 0.18]], 0.012), { color: 0xc8643a, rough: 0.8, k: 0.01 });
    S.add(SH.cyl([0, 0.16, 0], 0.1, 0.01, 0.005), { color: 0x4a3020, rough: 1, k: 0.004 });
    const g = { color: 0x4a9a4a, rough: 0.6, k: 0.04, tag: 'cact' };
    S.add(SH.capsule([0, 0.16, 0], [0, 0.5, 0], 0.06), g);
    S.add(SH.capsule([0.04, 0.3, 0], [0.12, 0.3, 0], 0.035), g);
    S.add(SH.capsule([0.12, 0.3, 0], [0.12, 0.42, 0], 0.035), g);
    S.add(SH.capsule([-0.04, 0.36, 0], [-0.11, 0.36, 0], 0.03), g);
    S.add(SH.capsule([-0.11, 0.36, 0], [-0.11, 0.45, 0], 0.03), g);
    S.add(SH.sphere([0, 0.56, 0.02], 0.025), { color: 0xff5a9a, rough: 0.5, k: 0.01 });
    const a = linHex(0x4a9a4a), b = linHex(0x2f6a32);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['cact'], fn: (x, y, z) => (Math.sin(Math.atan2(x, z) * 8) > 0.6 ? b : a) });
    S.cell = 0.006;
    return S;
  },
  boombox() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.15, 0], [0.3, 0.14, 0.08], 0.04), { color: 0x2a2a30, rough: 0.4, k: 0.01, tag: 'bb' });
    for (const s of [1, -1]) {
      S.sub(SH.cyl([s * 0.17, 0.14, 0.09], 0.09, 0.03, 0.01, [Math.PI / 2, 0, 0]), { color: 0x141418, k: 0.01 });
      S.add(SH.torus([s * 0.17, 0.14, 0.075], 0.092, 0.012, [Math.PI / 2, 0, 0]), { ...CHROME, k: 0.004 });
      S.add(SH.cone([s * 0.17, 0.14, 0.04], [s * 0.17, 0.14, 0.07], 0.07, 0.035), { color: 0x0a0a0c, rough: 0.8, k: 0.01 });
      S.add(SH.sphere([s * 0.17, 0.14, 0.07], 0.022), { ...CHROME, k: 0.006 });
    }
    S.add(SH.box([0, 0.15, 0.075], [0.06, 0.06, 0.012], 0.008), { color: 0x6ac8d8, rough: 0.1, emit: 0.4, k: 0.004 });
    for (let i = 0; i < 4; i++) S.add(SH.box([-0.045 + i * 0.03, 0.26, 0.06], [0.01, 0.008, 0.012], 0.003), { color: 0xd0d0d8, rough: 0.3, k: 0.002 });
    S.add(SH.arc([0, 0.31, 0], 0.22, 0.014, 1.2, [Math.PI / 2, 0, Math.PI]), { ...CHROME, k: 0.01 });
    S.cell = 0.0065;
    return S;
  },
  goldbar() {
    const S = new Sculpt();
    S.add(SH.custom((x, y, z) => { const t = y / 0.07; const hx = 0.12 - t * 0.025, hz = 0.05 - t * 0.012; return Math.max(Math.abs(x) - hx, Math.abs(z) - hz, -y, y - 0.07) - 0.004; }, [-0.13, -0.01, -0.06, 0.13, 0.08, 0.06]), { ...GOLD, k: 0 });
    S.cell = 0.005;
    return S;
  },
  moneybag() {
    const S = new Sculpt();
    const c = { color: 0xc8b07a, rough: 0.95, k: 0.04, tag: 'bag' };
    S.add(SH.ellipsoid([0, 0.17, 0], [0.17, 0.17, 0.16]), c);
    S.add(SH.cone([0, 0.3, 0], [0, 0.36, 0], 0.04, 0.025), c);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; S.add(SH.sphere([Math.sin(a) * 0.04, 0.4, Math.cos(a) * 0.04], 0.03), c); }
    S.add(SH.torus([0, 0.33, 0], 0.035, 0.01), { color: 0x7a4a2a, rough: 0.8, k: 0.006 });
    S.paint(SH.custom((x, y, z) => { if (z < 0.08) return 1; const yy = y - 0.17, xx = x; const sline = Math.abs(xx - Math.sin(yy * 30) * 0.035) - 0.012; const bar = Math.max(Math.abs(xx) - 0.007, Math.abs(yy) - 0.08); return Math.min(Math.max(sline, Math.abs(yy) - 0.06), bar); }, [-1, -1, -1, 1, 1, 1]), { color: 0x2a6a2a, tags: ['bag'] });
    S.cell = 0.006;
    return S;
  },
  flamingo() {
    const S = new Sculpt();
    const p = { color: 0xff6fa8, rough: 0.25, k: 0.04 };
    S.add(SH.capsule([0.03, 0, 0], [0.03, 0.42, 0], 0.007), { color: 0x2a2a2a, k: 0.005 });
    S.add(SH.capsule([-0.03, 0, 0], [-0.02, 0.42, 0], 0.007), { color: 0x2a2a2a, k: 0.005 });
    S.add(SH.ellipsoid([0, 0.5, 0], [0.09, 0.09, 0.17], [0.2, 0, 0]), p);
    S.add(SH.ellipsoid([0, 0.53, -0.17], [0.05, 0.03, 0.08], [0.6, 0, 0]), p);
    S.add(SH.cone([0, 0.55, 0.12], [0, 0.75, 0.14], 0.04, 0.025), p);
    S.add(SH.cone([0, 0.75, 0.14], [0, 0.82, 0.08], 0.025, 0.035), p);
    S.add(SH.sphere([0, 0.83, 0.1], 0.045), p);
    S.add(SH.cone([0, 0.83, 0.14], [0, 0.77, 0.21], 0.02, 0.01), { color: 0x1a1a1a, rough: 0.4, k: 0.01 });
    for (const s of [1, -1]) S.add(SH.sphere([s * 0.033, 0.85, 0.12], 0.011), { color: 0x111111, k: 0.003 });
    S.cell = 0.006;
    return S;
  },
  clock() {
    const S = new Sculpt();
    const w = { color: 0x6b3a1c, rough: 0.45, k: 0.012, tag: 'wood' };
    S.add(SH.box([0, 0.12, 0], [0.26, 0.12, 0.18], 0.02), w);
    S.add(SH.box([0, 0.75, 0], [0.21, 0.52, 0.15], 0.015), w);
    S.add(SH.box([0, 1.5, 0], [0.27, 0.25, 0.19], 0.025), w);
    S.add(SH.cyl([0, 1.8, 0], 0.2, 0.06, 0.03, [Math.PI / 2, 0, 0]), w);
    S.add(SH.sphere([0, 1.9, 0], 0.035), { ...GOLD, k: 0.01 });
    S.sub(SH.box([0, 0.75, 0.16], [0.14, 0.42, 0.04], 0.012), { color: 0x2a1408, k: 0.006 });
    S.add(SH.box([0, 0.75, 0.13], [0.14, 0.42, 0.006], 0.004), { color: 0x9ab8c8, rough: 0.05, metal: 0.3, k: 0 });
    S.add(SH.capsule([0, 1.1, 0.11], [0, 0.6, 0.11], 0.008), { ...GOLD, k: 0.004 });
    S.add(SH.cyl([0, 0.55, 0.11], 0.06, 0.008, 0.004, [Math.PI / 2, 0, 0]), { ...GOLD, k: 0.004 });
    S.add(SH.cyl([0, 1.5, 0.19], 0.16, 0.012, 0.006, [Math.PI / 2, 0, 0]), { color: 0xf4ead0, rough: 0.4, k: 0.004, tag: 'face' });
    S.add(SH.torus([0, 1.5, 0.2], 0.165, 0.012, [Math.PI / 2, 0, 0]), { ...GOLD, k: 0.003 });
    S.add(SH.box([0.03, 1.53, 0.21], [0.006, 0.06, 0.004], 0.003, [0, 0, -0.5]), { color: 0x111111, k: 0 });
    S.add(SH.box([-0.04, 1.49, 0.21], [0.005, 0.09, 0.004], 0.003, [0, 0, -2.2]), { color: 0x111111, k: 0 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; S.add(SH.sphere([Math.sin(a) * 0.13, 1.5 + Math.cos(a) * 0.13, 0.205], 0.008), { color: 0x2a1a10, k: 0.002 }); }
    wood(S, 0x6b3a1c);
    S.cell = 0.009;
    return S;
  },
  tv() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.27, -0.03], [0.3, 0.24, 0.22], 0.06), { color: 0x6a4a30, rough: 0.5, k: 0.02, tag: 'wood' });
    S.add(SH.box([0, 0.25, -0.2], [0.2, 0.16, 0.1], 0.06), { color: 0x2a2a2a, rough: 0.6, k: 0.04 });
    S.sub(SH.box([-0.06, 0.28, 0.22], [0.2, 0.17, 0.05], 0.05), { color: 0x1a1a1a, k: 0.01 });
    S.add(SH.ellipsoid([-0.06, 0.28, 0.15], [0.19, 0.16, 0.04]), { color: 0x22303a, rough: 0.05, metal: 0.2, emit: 0.15, k: 0.01, tag: 'screen' });
    for (let i = 0; i < 2; i++) S.add(SH.cyl([0.22, 0.34 - i * 0.09, 0.19], 0.025, 0.015, 0.006, [Math.PI / 2, 0, 0]), { color: 0xcfcfcf, rough: 0.3, metal: 0.5, k: 0.005 });
    for (let i = 0; i < 4; i++) S.add(SH.box([0.22, 0.14 - i * 0.0, 0.2], [0.04, 0.004 + i * 0, 0.004], 0.002), { color: 0x2a1a10, k: 0 });
    S.add(SH.capsule([0, 0.5, -0.05], [-0.12, 0.75, -0.08], 0.006), CHROME);
    S.add(SH.capsule([0, 0.5, -0.05], [0.14, 0.74, -0.06], 0.006), CHROME);
    S.add(SH.sphere([0, 0.51, -0.05], 0.03), { color: 0x2a2a2a, k: 0.01 });
    for (const x of [-0.24, 0.24]) for (const z of [-0.18, 0.12]) S.add(SH.cone([x, 0.04, z], [x, 0.0, z], 0.015, 0.01), { color: 0x2a1a10, k: 0.005 });
    wood(S, 0x6a4a30);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['screen'], fn: (x, y) => { const t = 0.5 + 0.5 * Math.sin(y * 300); return [0.06 + 0.05 * t, 0.1 + 0.08 * t, 0.12 + 0.1 * t]; } });
    S.cell = 0.008;
    return S;
  },
  safe() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.4, 0], [0.34, 0.38, 0.32], 0.05), { color: 0x3a4a5a, rough: 0.35, metal: 0.7, k: 0.01 });
    S.add(SH.box([0, 0.4, 0.3], [0.28, 0.32, 0.03], 0.03), { color: 0x4a5a6a, rough: 0.3, metal: 0.7, k: 0.008 });
    S.add(SH.cyl([0.05, 0.47, 0.34], 0.08, 0.02, 0.01, [Math.PI / 2, 0, 0]), { ...CHROME, k: 0.004 });
    S.add(SH.cyl([0.05, 0.47, 0.36], 0.05, 0.02, 0.01, [Math.PI / 2, 0, 0]), { color: 0x2a2a2a, rough: 0.3, metal: 0.5, k: 0.004 });
    for (let i = 0; i < 3; i++) { const a = i * 2.094; S.add(SH.capsule([0.05 - 0.17 * 0.5, 0.33, 0.34], [0.05 - 0.17 * 0.5 + Math.cos(a) * 0.05, 0.33 + Math.sin(a) * 0.05, 0.36], 0.01), { ...CHROME, k: 0.004 }); }
    for (const y of [0.18, 0.62]) S.add(SH.box([-0.28, y, 0.33], [0.025, 0.04, 0.02], 0.01), { ...CHROME, k: 0.004 });
    S.add(SH.box([0, 0.03, 0], [0.36, 0.03, 0.34], 0.01), { color: 0x2a3440, rough: 0.5, metal: 0.6, k: 0.004 });
    S.add(SH.box([0, 0.72, 0.335], [0.08, 0.02, 0.004], 0.002), { ...GOLD, k: 0 });
    S.cell = 0.009;
    return S;
  },
  lamp() {
    const S = new Sculpt();
    S.add(SH.lathe([0, 0, 0], [[0, 0], [0.1, 0.005], [0.08, 0.03], [0.04, 0.05], [0.07, 0.15], [0.06, 0.25], [0.02, 0.3], [0.02, 0.36]], 0.008), { color: 0x2a8a8a, rough: 0.15, k: 0.01 });
    S.add(SH.lathe([0, 0.33, 0], [[0.18, 0], [0.11, 0.22]], 0.006), { color: 0xf8e8c8, rough: 0.9, emit: 0.9, k: 0.004 });
    S.cell = 0.006;
    return S;
  },
  bucket() {
    const S = new Sculpt();
    S.add(SH.lathe([0, 0, 0], [[0, 0.005], [0.13, 0.005], [0.17, 0.3]], 0.01), { color: 0xffffff, rough: 0.5, k: 0.01, tag: 'b' });
    S.add(SH.cyl([0, 0.26, 0], 0.16, 0.03, 0.02), { color: 0xd8a050, rough: 0.8, k: 0.02 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, r = 0.08;
      S.add(SH.capsule([Math.sin(a) * r, 0.28, Math.cos(a) * r], [Math.sin(a) * r * 1.6, 0.42, Math.cos(a) * r * 1.6], 0.04), { color: 0xc8782a, rough: 0.9, k: 0.03, tag: 'chick' });
      S.add(SH.capsule([Math.sin(a) * r * 1.6, 0.42, Math.cos(a) * r * 1.6], [Math.sin(a) * r * 1.9, 0.48, Math.cos(a) * r * 1.9], 0.012), { color: 0xf4ead8, rough: 0.5, k: 0.01 });
    }
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['b'], fn: (x, y, z) => (Math.sin(Math.atan2(x, z) * 8) > 0 ? linHex(0xd8202a) : linHex(0xffffff)) });
    S.cell = 0.007;
    return S;
  },
  discoball() {
    const S = new Sculpt();
    S.add(SH.sphere([0, 0.2, 0], 0.18), { color: 0xd8dce8, rough: 0.05, metal: 1, tag: 'disco' });
    S.add(SH.capsule([0, 0.37, 0], [0, 0.42, 0], 0.012), CHROME);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['disco'], fn: (x, y, z) => { const a = Math.floor(Math.atan2(x, z) * 9), b = Math.floor((y - 0.2) * 55); return (a + b) & 1 ? linHex(0xe8ecf8) : linHex(0xa8b0c8); } });
    S.cell = 0.006;
    return S;
  },
  cane() {
    const S = new Sculpt();
    S.add(SH.capsule([0, -0.7, 0], [0, 0, 0], 0.016), { color: 0x6a3a1a, rough: 0.4, k: 0.01 });
    S.add(SH.arc([0, 0.0, 0.06], 0.06, 0.017, 1.6, [Math.PI / 2, Math.PI / 2, 0]), { color: 0x6a3a1a, rough: 0.4, k: 0.01 });
    S.add(SH.cyl([0, -0.71, 0], 0.02, 0.015, 0.006), { color: 0x1a1a1a, k: 0.004 });
    S.cell = 0.005;
    return S;
  },
  flashlight() {
    const S = new Sculpt();
    S.add(SH.cyl([0, 0, 0], 0.022, 0.1, 0.008, [Math.PI / 2, 0, 0]), { color: 0x2a2a30, rough: 0.4, metal: 0.6, k: 0.01 });
    S.add(SH.cone([0, 0, 0.09], [0, 0, 0.15], 0.028, 0.042), { color: 0x2a2a30, rough: 0.4, metal: 0.6, k: 0.01 });
    S.add(SH.cyl([0, 0, 0.15], 0.036, 0.006, 0.003, [Math.PI / 2, 0, 0]), { color: 0xfff6d0, emit: 3, k: 0.002 });
    S.cell = 0.004;
    return S;
  },
  lollipop() {
    const S = new Sculpt();
    S.add(SH.capsule([0, -0.25, 0], [0, 0, 0], 0.008), { color: 0xffffff, rough: 0.4, k: 0.004 });
    S.add(SH.cyl([0, 0.08, 0], 0.09, 0.018, 0.016, [Math.PI / 2, 0, 0]), { color: 0xff4a8a, rough: 0.05, tag: 'pop', k: 0.01 });
    const a = linHex(0xff4a8a), b = linHex(0xfff0f6), c = linHex(0x7ad8ff);
    S.paint(SH.custom(() => -1, [-9, -9, -9, 9, 9, 9]), { tags: ['pop'], fn: (x, y) => { const r = Math.hypot(x, y - 0.08), an = Math.atan2(x, y - 0.08); const t = Math.sin(an * 1 + r * 90); return t > 0.33 ? a : t > -0.33 ? b : c; } });
    S.cell = 0.004;
    return S;
  },
  phone() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.05, 0], [0.11, 0.05, 0.12], 0.04), { color: 0xd02a3a, rough: 0.2, k: 0.02 });
    S.add(SH.cyl([0, 0.1, 0.05], 0.06, 0.008, 0.006, [0.5, 0, 0]), { color: 0xf4f4f4, rough: 0.2, k: 0.006 });
    S.add(SH.capsule([-0.1, 0.13, -0.02], [0.1, 0.13, -0.02], 0.025), { color: 0xd02a3a, rough: 0.2, k: 0.02 });
    for (const s of [1, -1]) S.add(SH.ellipsoid([s * 0.11, 0.14, -0.02], [0.03, 0.035, 0.04]), { color: 0xd02a3a, rough: 0.2, k: 0.02 });
    S.cell = 0.005;
    return S;
  },
  sofa() { return seat(1.9, 0x8a3a5a); },
  sofa2() { return seat(1.9, 0x3a6a8a); },
  armchair() { return seat(0.95, 0x6a8a3a); },
  bigchair() { return throne(); },
  washer() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.45, 0], [0.32, 0.45, 0.32], 0.05), { color: 0xf0f0ec, rough: 0.25, k: 0.01 });
    S.add(SH.box([0, 0.84, 0.0], [0.32, 0.06, 0.32], 0.04), { color: 0xdcdcd8, rough: 0.3, k: 0.01 });
    S.add(SH.torus([0, 0.45, 0.32], 0.17, 0.03, [Math.PI / 2, 0, 0]), { ...CHROME, k: 0.01 });
    S.add(SH.ellipsoid([0, 0.45, 0.3], [0.16, 0.16, 0.04]), { color: 0x6ab8c8, rough: 0.05, metal: 0.2, k: 0.01 });
    S.add(SH.box([0.15, 0.84, 0.31], [0.1, 0.03, 0.02], 0.008), { color: 0x2a2a2a, rough: 0.2, emit: 0.3, k: 0.004 });
    S.add(SH.cyl([-0.18, 0.84, 0.32], 0.03, 0.012, 0.005, [Math.PI / 2, 0, 0]), { ...CHROME, k: 0.004 });
    S.cell = 0.012;
    return S;
  },
  fridge() {
    const S = new Sculpt();
    S.add(SH.box([0, 0.85, 0], [0.38, 0.85, 0.35], 0.08), { color: 0xb8c8f0, rough: 0.3, k: 0.01 });
    S.add(SH.box([0, 1.2, 0.33], [0.36, 0.005, 0.03], 0.003), { color: 0x7a8ab0, k: 0.005 });
    for (const y of [1.45, 0.9]) S.add(SH.capsule([0.3, y - 0.15, 0.39], [0.3, y + 0.1, 0.39], 0.018), { color: 0x9a6ab8, rough: 0.2, k: 0.01 });
    S.cell = 0.014;
    return S;
  },
};

function gnome(gold) {
  const S = new Sculpt();
  const G = (c, r = 0.35) => (gold ? { ...GOLD } : { color: c, rough: r });
  S.add(SH.ellipsoid([0, 0.16, 0], [0.13, 0.15, 0.12]), { ...G(0x3a6ad8), k: 0.04 });
  S.add(SH.cyl([0, 0.03, 0], 0.13, 0.03, 0.015), { ...G(0x6a6a6a, 0.8), k: 0.02 });
  for (const s of [1, -1]) {
    S.add(SH.ellipsoid([s * 0.06, 0.05, 0.05], [0.045, 0.035, 0.07]), { ...G(0x4a2a14), k: 0.02 });
    S.add(SH.capsule([s * 0.12, 0.23, 0.0], [s * 0.1, 0.13, 0.08], 0.035), { ...G(0x3a6ad8), k: 0.03 });
    S.add(SH.sphere([s * 0.09, 0.12, 0.1], 0.03), { ...G(0xf0c0a0), k: 0.01 });
    S.add(SH.sphere([s * 0.04, 0.34, 0.11], 0.016), { ...G(0x111111, 0.1), k: 0.004 });
  }
  S.add(SH.torus([0, 0.14, 0], 0.125, 0.015), { ...G(0x4a2a14), k: 0.01 });
  S.add(SH.sphere([0, 0.33, 0.02], 0.1), { ...G(0xf0c0a0), k: 0.04 });
  S.add(SH.sphere([0, 0.31, 0.12], 0.035), { ...G(0xf09a8a), k: 0.02 });
  S.add(SH.cut(SH.ellipsoid([0, 0.27, 0.06], [0.11, 0.13, 0.09]), [0, 1, 0], 0.3), { ...G(0xf4f4f4, 0.9), k: 0.03 });
  S.add(SH.cone([0, 0.38, 0], [0.02, 0.68, -0.06], 0.115, 0.012), { ...G(0xd02a2a), k: 0.03 });
  S.cell = 0.006;
  return S;
}

function seat(width, color) {
  const S = new Sculpt();
  const w = width / 2;
  const f = { color, rough: 0.92, k: 0.04, tag: 'fab' };
  S.add(SH.box([0, 0.24, 0], [w, 0.14, 0.42], 0.08), f);
  S.add(SH.box([0, 0.55, -0.32], [w, 0.28, 0.12], 0.1), f);
  for (const s of [1, -1]) S.add(SH.box([s * (w - 0.04), 0.42, 0], [0.1, 0.17, 0.42], 0.09), f);
  const n = width > 1.2 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const cx = n === 1 ? 0 : (i - 0.5) * (width - 0.4) / 1;
    S.add(SH.box([cx * 0.92, 0.42, 0.04], [(width - 0.3) / (2 * n) - 0.01, 0.07, 0.34], 0.06), { ...f, k: 0.01 });
    S.add(SH.box([cx * 0.92, 0.62, -0.2], [(width - 0.3) / (2 * n) - 0.01, 0.2, 0.08], 0.07), { ...f, k: 0.01 });
  }
  for (const x of [-w + 0.08, w - 0.08]) for (const z of [-0.34, 0.34]) S.add(SH.cone([x, 0.1, z], [x, 0.0, z], 0.03, 0.022), { color: 0x3a2414, rough: 0.4, k: 0.01 });
  S.cell = 0.016;
  return S;
}
function throne() {
  const S = new Sculpt();
  const v = { color: 0x8a1a3a, rough: 0.9, k: 0.03 };
  S.add(SH.box([0, 0.25, 0], [0.45, 0.15, 0.42], 0.06), { ...GOLD, k: 0.02 });
  S.add(SH.box([0, 0.44, 0.02], [0.38, 0.07, 0.36], 0.06), v);
  S.add(SH.box([0, 0.95, -0.33], [0.42, 0.6, 0.1], 0.08), { ...GOLD, k: 0.02 });
  S.add(SH.box([0, 0.95, -0.24], [0.33, 0.5, 0.05], 0.05), v);
  for (const s of [1, -1]) { S.add(SH.box([s * 0.42, 0.55, 0], [0.06, 0.16, 0.4], 0.05), { ...GOLD, k: 0.02 }); S.add(SH.sphere([s * 0.38, 1.58, -0.33], 0.08), { ...GOLD, k: 0.02 }); }
  S.add(SH.sphere([0, 1.62, -0.33], 0.11), { ...GOLD, k: 0.03 });
  S.cell = 0.014;
  return S;
}
