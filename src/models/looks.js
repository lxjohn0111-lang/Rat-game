// Visual definitions of every character (all original designs)
// ---------------- roster definitions (all original characters) ----------------
export const LOOKS = {
  gus: {
    height: 1.12, width: 1.32, head: 1.08, belly: 0.95, shoulders: 1.08, legs: 0.95, armW: 1.25, legW: 1.2, jaw: 1.1,
    skin: 0xe2a47c, iris: 0x5a3a1a, lids: 0.15,
    hair: { style: 'short', color: 0x3b2414 }, hat: { type: 'capback', color: 0xc8312c, brim: 0x9e2420 },
    nose: { type: 'bulb', size: 1.35, color: 0xe69a7a }, mustache: { size: 1.3 }, brows: { thick: 1.4, angle: -0.01 },
    mouth: { type: 'grin', teeth: 'gap', w: 1.1 }, stubble: true, bandaid: true,
    top: { type: 'flannel', sleeve: 1.1, rolled: true, color: 0xc0392b, color2: 0x1d1d1d, pattern: 'plaid', collar: true, buttons: 0xeeeeee },
    bottom: { type: 'jeans', color: 0x34548f, belt: 0x4a2c18 }, shoes: { type: 'boot', color: 0x7b4a2a, sole: 0x3a2618, laces: false },
  },
  tina: {
    height: 0.82, width: 0.85, head: 1.12, belly: 0.25, legs: 0.88, armW: 0.85, legW: 0.85,
    skin: 0xf3c6a2, iris: 0x2f7d4a, eyeSize: 1.12, blush: true, freckles: true,
    hair: { style: 'curly', color: 0xe0662a, size: 1.18, n: 54 }, glasses: { color: 0x2a2a2a, thick: 1.2 },
    nose: { type: 'button', size: 1.1 }, brows: { thick: 0.8 }, mouth: { type: 'grin', teeth: 'full', w: 0.95 },
    top: { type: 'tshirt', color: 0xf5c33b, sleeve: 0.5 }, bottom: { type: 'overalls', color: 0x2f8a5f, cuffs: true, patch: 0x9bd36a },
    shoes: { color: 0xf2f2f2, sole: 0xe74c3c, stripe: 0xe74c3c }, toolbelt: true,
  },
  benny: {
    height: 0.98, width: 1.12, head: 1.04, belly: 0.85, legs: 0.9, skin: 0xc68b62, iris: 0x3b2a1a, lids: -0.2,
    hair: { style: 'short', color: 0x2a1a10 }, hat: { type: 'cap', color: 0x8a5a2b, brim: 0x6b431e, logo: 0xf2d27a },
    nose: { type: 'bulb', size: 1.0 }, mouth: { type: 'grin', teeth: 'buck', w: 0.9 }, cheeks: 1.15,
    top: { type: 'polo', color: 0x9c6b3a, collar: 0x7b5228, buttons: 0xf2d27a, logo: { color: 0xf2d27a, x: 0.075, r: 0.025 } },
    bottom: { type: 'shorts', color: 0x6b4a2a, belt: 0x2a1a10 }, socks: { color: 0xffffff, top: 0.28, stripe: 0x9c6b3a },
    shoes: { color: 0x3a2a1a, sole: 0x1a1a1a, laces: true, lace: 0x8a6a4a }, tape: true,
  },
  marv: {
    height: 1.1, width: 1.22, head: 1.0, belly: 0.55, shoulders: 1.25, armW: 1.38, legW: 1.1, jaw: 1.25, chin: true, neck: 1.25,
    skin: 0x8d5a3c, iris: 0x2a1a10, lids: -0.05,
    hair: { style: 'bald' }, hat: { type: 'headband', color: 0xe74c3c }, beard: { color: 0x1a1210 },
    nose: { type: 'bulb', size: 1.1, color: 0x8a5438 }, brows: { thick: 1.6, angle: -0.02, color: 0x1a1210 },
    mouth: { type: 'grin', teeth: 'full', w: 1.15, lower: true }, chain: true, earring: true,
    top: { type: 'tank', color: 0x222222 }, bottom: { type: 'jeans', color: 0x6d6f78, cuffs: false },
    shoes: { color: 0xffffff, sole: 0xdddddd, stripe: 0x2266dd },
  },
  lola: {
    height: 0.98, width: 0.92, head: 1.02, belly: 0.2, skin: 0xf0b79a, iris: 0x6b3a8a, eyeSize: 1.05, lids: -0.35,
    hair: { style: 'bob', color: 0x18121a }, hat: { type: 'beret', color: 0x7a3a9a },
    nose: { type: 'long', size: 1.1 }, mouth: { type: 'grin', teeth: 'full', w: 0.85 }, blush: true, goggles: 0x7fd6c8,
    top: { type: 'longsleeve', color: 0x1f2b4a, color2: 0xf4efe0, pattern: 'stripes', rolled: true },
    bottom: { type: 'jeans', color: 0x3a3a3a, cuffs: true }, shoes: { color: 0x9e2a4a, sole: 0xf4efe0 }, backpack: 0x5fb56e,
  },
  zippy: {
    height: 0.86, width: 0.82, head: 1.06, belly: 0.15, legs: 1.06, skin: 0xdca07a, iris: 0x2a6ab0, lids: -0.6,
    hair: { style: 'mullet', color: 0xe8c56a }, hat: { type: 'headband', color: 0xff4fa0 },
    nose: { type: 'button', size: 1.0 }, mouth: { type: 'grin', teeth: 'full', w: 1.05 }, freckles: true, watch: true,
    top: { type: 'jacket', color: 0x1fb5b0, color2: 0xff4fa0, pattern: 'tracksuit', collar: 0xff4fa0, sleeve: 1.1 },
    bottom: { type: 'flare', color: 0x1fb5b0, cuffs: false }, shoes: { color: 0xffffff, sole: 0xffffff, stripe: 0xff4fa0 },
  },
  sal: {
    height: 1.12, width: 0.88, head: 0.98, belly: 0.2, legs: 1.14, arms: 1.12, skin: 0x6e4630, iris: 0x2a1a10, lids: -0.25,
    hair: { style: 'short', color: 0x1a1210 }, hat: { type: 'beanie', color: 0xe8862a, pom: 0xffd35a },
    nose: { type: 'hook', size: 1.0, color: 0x6a422c }, mouth: { type: 'grin', teeth: 'full', w: 0.95 }, stubble: true,
    top: { type: 'hoodie', color: 0x7d8590, collar: 0x6a717b, sleeve: 1.1 }, rope: true,
    bottom: { type: 'jeans', color: 0x4c5a3a, patch: 0x3a4630 }, shoes: { type: 'boot', color: 0x3a3a3a, sole: 0x1a1a1a, laces: true, lace: 0xe8862a },
  },
  doc: {
    height: 0.95, width: 0.95, head: 1.12, belly: 0.5, skin: 0xf6d2b6, iris: 0x3a78b8, eyeSize: 0.95, lids: -0.1,
    hair: { style: 'sides', color: 0xf2f2f2, wild: true }, brows: { color: 0xf2f2f2, thick: 1.5, angle: 0.02 }, mustache: { color: 0xf2f2f2, curl: true },
    nose: { type: 'long', size: 1.25, color: 0xf0b8a0 }, mouth: { type: 'grin', teeth: 'gap', w: 0.85 },
    glasses: { color: 0xc8a050, metal: true, thick: 1.3 },
    top: { type: 'longsleeve', color: 0x6fa8d8, coat: 0xe9efe9, tie: 0xd03030, bowtie: true },
    bottom: { type: 'jeans', color: 0x5a4a3a, cuffs: true }, shoes: { color: 0x4a2a1a, sole: 0x1a1a1a, laces: false, rough: 0.3 },
  },
  // ---------- NPCs ----------
  guard: {
    height: 1.08, width: 1.22, head: 1.0, belly: 0.7, shoulders: 1.12, armW: 1.15, legW: 1.1, skin: 0xd89a72, iris: 0x2a1a10, lids: 0.1,
    hair: { style: 'short', color: 0x2a1a10 }, hat: { type: 'security', color: 0x1e2430, badge: 0xc0c6d0 },
    nose: { type: 'bulb', size: 1.15 }, mustache: { size: 1.1 }, brows: { thick: 1.5, angle: -0.025 }, mouth: { type: 'frown', w: 1 },
    top: { type: 'tshirt', color: 0x1e2430, sleeve: 0.6, backText: 0xf2f2f2, logo: { color: 0xf2d24a, x: -0.08, r: 0.022 } },
    bottom: { type: 'jeans', color: 0x2a2f3a, belt: 0x111111, cuffs: false }, shoes: { type: 'boot', color: 0x151515, sole: 0x0a0a0a, laces: false, rough: 0.35 },
  },
  guard2: {
    height: 1.02, width: 1.1, head: 1.04, belly: 0.4, shoulders: 1.1, skin: 0x6a4530, iris: 0x1a1010, lids: -0.2,
    hair: { style: 'short', color: 0x0e0a08 }, hat: { type: 'security', color: 0x1e2430, badge: 0xc0c6d0 },
    nose: { type: 'bulb', size: 1.05, color: 0x6a4230 }, beard: { color: 0x0e0a08 }, brows: { thick: 1.4, angle: -0.02, color: 0x0e0a08 }, mouth: { type: 'frown', w: 1 },
    top: { type: 'tshirt', color: 0x1e2430, sleeve: 0.6, backText: 0xf2f2f2, logo: { color: 0xf2d24a, x: -0.08, r: 0.022 } },
    bottom: { type: 'jeans', color: 0x2a2f3a, belt: 0x111111, cuffs: false }, shoes: { type: 'boot', color: 0x151515, sole: 0x0a0a0a, laces: false, rough: 0.35 },
  },
  granny: {
    height: 0.78, width: 0.95, head: 1.1, belly: 0.55, legs: 0.82, hunch: true, skin: 0xf2c8b0, iris: 0x4a6a9a, lids: 0.05,
    hair: { style: 'bun', color: 0xe4e4ec }, glasses: { color: 0xd8a8c8, thick: 1.1 }, pearls: true,
    nose: { type: 'hook', size: 1.0, color: 0xeab0a0 }, brows: { color: 0xd8d8e0, thick: 1.2, angle: -0.03 }, mouth: { type: 'frown', w: 0.9 }, blush: true,
    top: { type: 'longsleeve', color: 0xe88aa8, puffy: true, buttons: 0xffffff, collar: 0xffffff },
    bottom: { type: 'skirt', color: 0x6a4a8a }, shoes: { type: 'slipper', color: 0xb07ad8 },
  },
  cop: {
    height: 1.05, width: 1.08, head: 1.0, belly: 0.55, skin: 0xe8b090, iris: 0x2a4a7a, lids: -0.1,
    hair: { style: 'short', color: 0x5a3a20 }, hat: { type: 'police', color: 0x1a2a5a, badge: 0xe9c24c },
    nose: { type: 'bulb', size: 1.1 }, mustache: { size: 1.2, color: 0x5a3a20 }, mouth: { type: 'grin', teeth: 'full', w: 0.9 },
    top: { type: 'tshirt', color: 0x2a4a8a, sleeve: 0.7, collar: 0x1a2a5a, buttons: 0xe9c24c, logo: { color: 0xe9c24c, x: 0.08, r: 0.025 } },
    bottom: { type: 'jeans', color: 0x1a2a5a, belt: 0x111111, cuffs: false }, shoes: { color: 0x111111, sole: 0x0a0a0a, laces: false, rough: 0.2 },
  },
  boss: {
    height: 1.0, width: 1.55, head: 1.15, belly: 1.0, shoulders: 1.05, armW: 1.25, legW: 1.25, legs: 0.85, jaw: 1.2, chin: true,
    skin: 0xf0b898, iris: 0x2a1a10, lids: 0.3, cheeks: 1.3,
    hair: { style: 'slick', color: 0x141018 }, hat: { type: 'fedora', color: 0x5a2a6a, band: 0xf2c14e },
    nose: { type: 'bulb', size: 1.4, color: 0xf0a090 }, mustache: { size: 1.0, curl: true, color: 0x141018 }, brows: { thick: 1.3, angle: -0.02, color: 0x141018 },
    mouth: { type: 'grin', teeth: 'full', w: 1.0 }, blush: true, watch: true,
    top: { type: 'longsleeve', color: 0xf8f4ec, vest: 0x6a2a7a, tie: 0xf2c14e, collar: 0xf8f4ec, cuff: 0xf8f4ec },
    bottom: { type: 'jeans', color: 0x4a1a5a, cuffs: false }, shoes: { color: 0x111111, sole: 0x111111, laces: false, rough: 0.15 },
  },
  pizza: {
    height: 0.94, width: 0.95, head: 1.05, belly: 0.3, skin: 0xe6b28c, iris: 0x2a5a2a, lids: -0.4,
    hair: { style: 'short', color: 0x7a4a2a }, hat: { type: 'cap', color: 0xe23b2b, brim: 0xffffff },
    nose: { type: 'button' }, mouth: { type: 'grin', teeth: 'buck' }, freckles: true,
    top: { type: 'polo', color: 0xe23b2b, collar: 0xffffff, logo: { color: 0xffffff, x: 0.075, r: 0.03 } },
    bottom: { type: 'jeans', color: 0x2a2a2a }, shoes: { color: 0xffffff, sole: 0xe23b2b },
  },
  clerk: {
    height: 0.96, width: 1.05, head: 1.06, belly: 0.5, skin: 0xd9a888, iris: 0x4a4a4a, lids: 0.35,
    hair: { style: 'bob', color: 0x8a8a8a }, glasses: { color: 0x2a2a2a }, nose: { type: 'long' }, mouth: { type: 'frown' },
    top: { type: 'longsleeve', color: 0xb8c8a0, vest: 0x5a6a4a, collar: 0xffffff }, bottom: { type: 'skirt', color: 0x4a4a5a },
    shoes: { color: 0x3a2a1a, sole: 0x1a1a1a, laces: false },
  },
};


// '80s outfit variants: "gus@2" = Gus wearing outfit #2 (palette swap of clothes)
import { OUTFITS } from '../game/data.js';
export function lookDef(id) {
  if (LOOKS[id]) return LOOKS[id];
  const [base, n] = id.split('@');
  const b = LOOKS[base];
  const o = OUTFITS[+n];
  if (!b || !o || !o.top) return b;
  const d = JSON.parse(JSON.stringify(b));
  if (d.top) { d.top.color = o.top; if (d.top.color2 != null) d.top.color2 = o.bottom; if (d.top.coat) d.top.coat = o.top; d.top.pattern = d.top.pattern === 'plaid' ? 'stripes' : d.top.pattern; }
  if (d.bottom) d.bottom.color = o.bottom;
  if (d.hat && d.hat.color != null) { d.hat.color = o.hat; if (d.hat.brim != null) d.hat.brim = o.hat; }
  if (d.shoes) d.shoes.stripe = o.hat;
  return d;
}
