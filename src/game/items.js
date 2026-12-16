// Loot catalogue: value, mass (kg), fragility (0 = unbreakable .. 1 = glass), tags used by the boss' vague requests.
import * as THREE from 'three';
import { ToyKit } from '../world/kit.js';
import { rawToGeo } from '../sculpt/pool.js';
import { canvasTexture } from '../gfx/textures.js';

export const ITEMS = {
  goldtoilet: { name: 'Golden Toilet', value: 12000, mass: 60, fragile: 0.3, tags: ['shiny', 'bathroom', 'porcelain', 'big'] },
  toilet: { name: 'Toilet', value: 450, mass: 32, fragile: 0.6, tags: ['bathroom', 'porcelain'] },
  gnome: { name: 'Garden Gnome', value: 260, mass: 6, fragile: 0.55, tags: ['garden', 'cute', 'porcelain'] },
  goldgnome: { name: 'Golden Gnome', value: 9000, mass: 10, fragile: 0.15, tags: ['shiny', 'garden', 'cute'] },
  teddy: { name: 'Giant Teddy', value: 220, mass: 2, fragile: 0, tags: ['cute', 'soft'] },
  trophy: { name: 'Trophy', value: 1400, mass: 4, fragile: 0.2, tags: ['shiny', 'sports'] },
  vase: { name: 'Antique Vase', value: 3800, mass: 5, fragile: 1, tags: ['fancy', 'antique', 'porcelain'] },
  duck: { name: 'Mega Rubber Duck', value: 160, mass: 1.5, fragile: 0, tags: ['cute', 'bathroom'] },
  bowlpin: { name: 'Bowling Pin', value: 110, mass: 1.5, fragile: 0.1, tags: ['sports'] },
  bowlball: { name: 'Bowling Ball', value: 380, mass: 7, fragile: 0, tags: ['sports', 'round'], shape: 'ball' },
  fish: { name: 'Singing Fish', value: 850, mass: 3, fragile: 0.35, tags: ['weird', 'electronics'] },
  piggy: { name: 'Piggy Bank', value: 1300, mass: 3, fragile: 1, tags: ['cute', 'money', 'porcelain'] },
  bust: { name: 'Marble Bust', value: 6500, mass: 26, fragile: 0.55, tags: ['fancy', 'antique', 'art'] },
  cake: { name: 'Fancy Cake', value: 320, mass: 3, fragile: 0.85, tags: ['food', 'fancy'] },
  globe: { name: 'Antique Globe', value: 750, mass: 4, fragile: 0.3, tags: ['antique', 'fancy'] },
  guitar: { name: 'Rock Guitar', value: 2600, mass: 4, fragile: 0.5, tags: ['music', '80s'] },
  cactus: { name: 'Potted Cactus', value: 90, mass: 3, fragile: 0.25, tags: ['garden', 'weird'] },
  boombox: { name: 'Boombox', value: 1900, mass: 6, fragile: 0.6, tags: ['music', 'electronics', '80s'] },
  goldbar: { name: 'Gold Bar', value: 9500, mass: 12, fragile: 0, tags: ['shiny', 'money'] },
  moneybag: { name: 'Money Bag', value: 5200, mass: 8, fragile: 0, tags: ['money'] },
  flamingo: { name: 'Lawn Flamingo', value: 180, mass: 2, fragile: 0.2, tags: ['garden', 'pink', 'weird'] },
  clock: { name: 'Grandfather Clock', value: 4800, mass: 55, fragile: 0.7, tags: ['antique', 'fancy', 'big'] },
  tv: { name: 'Big CRT TV', value: 1500, mass: 24, fragile: 0.7, tags: ['electronics', 'big', '80s'] },
  safe: { name: 'Safe', value: 8000, mass: 95, fragile: 0, tags: ['money', 'heavy', 'big'] },
  lamp: { name: 'Table Lamp', value: 260, mass: 3, fragile: 0.7, tags: ['home'] },
  bucket: { name: 'Chicken Bucket', value: 70, mass: 2, fragile: 0.3, tags: ['food'] },
  discoball: { name: 'Disco Ball', value: 1700, mass: 5, fragile: 0.8, tags: ['shiny', '80s', 'party'] },
  phone: { name: 'Rotary Phone', value: 420, mass: 2, fragile: 0.4, tags: ['antique', 'electronics'] },
  sofa: { name: 'Velvet Sofa', value: 1600, mass: 60, fragile: 0.15, tags: ['home', 'big', 'comfy'] },
  sofa2: { name: 'Blue Sofa', value: 1300, mass: 60, fragile: 0.15, tags: ['home', 'big', 'comfy'] },
  armchair: { name: 'Armchair', value: 850, mass: 30, fragile: 0.15, tags: ['home', 'comfy'] },
  bigchair: { name: 'The Golden Throne', value: 250000, mass: 110, fragile: 0.25, tags: ['shiny', 'fancy', 'big', 'boss'] },
  washer: { name: 'Washing Machine', value: 1350, mass: 55, fragile: 0.5, tags: ['electronics', 'big', 'home'] },
  fridge: { name: 'Fridge', value: 1700, mass: 75, fragile: 0.5, tags: ['electronics', 'big', 'home', 'food'] },
  // procedural ones
  vhs: { name: 'VHS Tape', value: 45, mass: 0.3, fragile: 0.2, tags: ['80s', 'movies'], proc: true },
  vhscrate: { name: 'Crate of Tapes', value: 900, mass: 14, fragile: 0.3, tags: ['80s', 'movies'], proc: true },
  chips: { name: 'Mega Chips', value: 18, mass: 0.4, fragile: 0, tags: ['food', 'snack'], proc: true },
  soda: { name: 'Soda Six-Pack', value: 25, mass: 2.2, fragile: 0.2, tags: ['food', 'drink'], proc: true },
  cashreg: { name: 'Cash Register', value: 2600, mass: 16, fragile: 0.4, tags: ['money', 'electronics'], proc: true },
  computer: { name: 'Home Computer', value: 2300, mass: 14, fragile: 0.75, tags: ['electronics', '80s'], proc: true },
  microwave: { name: 'Microwave', value: 480, mass: 12, fragile: 0.5, tags: ['electronics', 'home'], proc: true },
  typewriter: { name: 'Typewriter', value: 700, mass: 10, fragile: 0.4, tags: ['antique', 'office'], proc: true },
  painting: { name: 'Fancy Painting', value: 5200, mass: 6, fragile: 0.6, tags: ['art', 'fancy'], proc: true },
  jewelry: { name: 'Jewelry Box', value: 4600, mass: 2, fragile: 0.3, tags: ['shiny', 'fancy'], proc: true },
  records: { name: 'Vinyl Crate', value: 950, mass: 9, fragile: 0.5, tags: ['music', '80s'], proc: true },
  neon: { name: 'Neon Sign', value: 1500, mass: 6, fragile: 0.9, tags: ['80s', 'shiny', 'party'], proc: true },
  lavalamp: { name: 'Lava Lamp', value: 280, mass: 2, fragile: 0.85, tags: ['80s', 'home'], proc: true },
  arcade: { name: 'Arcade Cabinet', value: 4200, mass: 80, fragile: 0.55, tags: ['80s', 'electronics', 'big'], proc: true },
  stamp: { name: 'License Stamp', value: 300, mass: 1.5, fragile: 0, tags: ['office'], proc: true },
  crate: { name: '"Legal" Crate', value: 0, mass: 18, fragile: 0.9, tags: ['delivery'], proc: true },
  box: { name: 'Cardboard Box', value: 5, mass: 1, fragile: 0, tags: [], proc: true },
  pizza: { name: 'Pizza', value: 30, mass: 1, fragile: 0.1, tags: ['food'], proc: true },
  donut: { name: 'Donut Box', value: 25, mass: 1, fragile: 0.1, tags: ['food', 'snack'], proc: true },
  icecream: { name: 'Ice Cream Tub', value: 40, mass: 2, fragile: 0.1, tags: ['food'], proc: true },
  champagne: { name: 'Champagne', value: 1100, mass: 2, fragile: 0.95, tags: ['fancy', 'drink', 'party'], proc: true },
  mannequin: { name: 'Mannequin', value: 600, mass: 12, fragile: 0.3, tags: ['weird', 'fashion'], proc: true },
};
for (const k in ITEMS) ITEMS[k].id = k;

// --------- procedural item meshes (toy format, base at y=0) ---------
const PROC = {
  vhs(k) { k.tbox(0x1d1d22, 0, 0.0125, 0, 0.19, 0.025, 0.105, { r: 0.004 }); k.tbox(0xf2f2f2, 0.0, 0.026, 0.0, 0.12, 0.002, 0.06, { r: 0 }); k.tbox(0xe74c3c, -0.05, 0.026, 0, 0.03, 0.002, 0.06, { r: 0 }); },
  vhscrate(k) {
    crate(k, 0.5, 0.32, 0.36, 0x9a6a3a);
    for (let i = 0; i < 9; i++) k.tbox([0x1d1d22, 0xc0392b, 0x2c3e50, 0x8e44ad, 0x16a085][i % 5], -0.2 + i * 0.05, 0.33, 0, 0.03, 0.2, 0.19, { r: 0.004, rz: (i % 3 - 1) * 0.08 });
  },
  chips(k) {
    const g = new THREE.SphereGeometry(0.15, 16, 12); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * 1.0, y * 1.5, p.getZ(i) * 0.45 * (1 - Math.abs(y) * 2.5)); }
    g.computeVertexNormals();
    k.tgeo(g, 0xf1c40f, 0, 0.22, 0, { rough: 0.3 });
    k.tbox(0xe74c3c, 0, 0.42, 0, 0.26, 0.04, 0.04, { r: 0.01 }); k.tbox(0xe74c3c, 0, 0.02, 0, 0.26, 0.04, 0.04, { r: 0.01 });
    k.tsph(0xd63031, 0, 0.24, 0.065, 0.07, { sz: 0.25 }); k.tsph(0xffffff, 0, 0.24, 0.075, 0.045, { sz: 0.2, emit: 0.1 });
  },
  soda(k) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { k.tcyl(0xd63031, -0.07 + i * 0.07, 0.065, -0.035 + j * 0.07, 0.033, 0.033, 0.13, { seg: 12, metal: 0.6, rough: 0.3 }); k.tcyl(0xd8d8d8, -0.07 + i * 0.07, 0.133, -0.035 + j * 0.07, 0.028, 0.03, 0.008, { seg: 12, metal: 1 }); }
    k.tbox(0xf4f4f4, 0, 0.1, 0, 0.22, 0.04, 0.15, { r: 0.01, rough: 0.2 });
  },
  cashreg(k) {
    k.tbox(0x4a4a52, 0, 0.07, 0, 0.42, 0.14, 0.38, { r: 0.02, metal: 0.3, rough: 0.4 });
    k.tbox(0x5a5a64, 0, 0.19, -0.05, 0.38, 0.1, 0.24, { r: 0.02, rx: -0.4 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.tbox(j === 3 ? 0xe74c3c : 0xeeeeee, -0.12 + j * 0.06, 0.225 + i * 0.006, -0.02 + i * 0.03, 0.04, 0.015, 0.022, { r: 0.004, rx: -0.4 });
    k.tbox(0x2a2a32, 0, 0.33, -0.14, 0.26, 0.12, 0.06, { r: 0.01 });
    k.tbox(0x5fff9a, 0, 0.33, -0.108, 0.2, 0.06, 0.004, { r: 0, emit: 1.5 });
    k.tbox(0x3a3a42, 0, 0.03, 0.2, 0.36, 0.05, 0.04, { r: 0.01 });
  },
  computer(k) {
    k.tbox(0xe8dfc8, 0, 0.06, 0, 0.5, 0.12, 0.42, { r: 0.02 });
    k.tbox(0xe8dfc8, 0, 0.3, -0.03, 0.42, 0.34, 0.36, { r: 0.05 });
    k.tbox(0x1a2a1a, 0, 0.31, 0.15, 0.32, 0.24, 0.02, { r: 0.03 });
    k.tbox(0x4aff7a, 0, 0.31, 0.161, 0.28, 0.2, 0.004, { r: 0.02, emit: 0.9 });
    k.tbox(0x2a2a2a, 0.15, 0.08, 0.21, 0.12, 0.012, 0.01, { r: 0 });
    k.tbox(0xddd4bc, 0, 0.02, 0.32, 0.46, 0.035, 0.16, { r: 0.01, rx: 0.06 });
  },
  microwave(k) {
    k.tbox(0xf0ece4, 0, 0.15, 0, 0.5, 0.3, 0.36, { r: 0.025 });
    k.tbox(0x2a2a32, -0.06, 0.15, 0.18, 0.32, 0.22, 0.01, { r: 0.015, rough: 0.1 });
    k.tbox(0x3a3a42, 0.17, 0.15, 0.18, 0.1, 0.24, 0.01, { r: 0.01 });
    k.tbox(0x5fff9a, 0.17, 0.22, 0.187, 0.07, 0.03, 0.004, { r: 0, emit: 1.5 });
    k.tcyl(0xaaaaaa, 0.17, 0.12, 0.19, 0.02, 0.02, 0.02, { rx: Math.PI / 2 });
  },
  typewriter(k) {
    k.tbox(0x2d5a3a, 0, 0.06, 0, 0.42, 0.12, 0.34, { r: 0.04, metal: 0.4, rough: 0.35 });
    k.tbox(0x2d5a3a, 0, 0.13, -0.06, 0.4, 0.08, 0.2, { r: 0.04, metal: 0.4, rough: 0.35, rx: 0.3 });
    k.tcyl(0x1a1a1a, 0, 0.2, -0.13, 0.035, 0.035, 0.5, { rz: Math.PI / 2, seg: 12 });
    k.tbox(0xfafaf4, 0, 0.3, -0.16, 0.24, 0.2, 0.005, { r: 0, rx: -0.15 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) k.tcyl(0xf0f0f0, -0.16 + j * 0.04, 0.12 + i * 0.012, 0.06 + i * 0.035, 0.014, 0.014, 0.01, { seg: 8 });
  },
  painting(k) {
    k.tbox(0xc89a3a, 0, 0.33, 0, 0.7, 0.66, 0.05, { r: 0.015, metal: 0.7, rough: 0.3 });
    k.tbox(0x3a6a9a, 0, 0.33, 0.022, 0.58, 0.54, 0.01, { r: 0 });
    k.tsph(0xf6c06a, 0.12, 0.42, 0.03, 0.08, { sz: 0.1, emit: 0.2 });
    k.tbox(0x2a5a3a, 0, 0.16, 0.03, 0.56, 0.18, 0.006, { r: 0 });
    k.tbox(0xffffff, -0.12, 0.27, 0.031, 0.12, 0.07, 0.004, { r: 0.02 });
  },
  jewelry(k) {
    k.tbox(0x7a1e3a, 0, 0.07, 0, 0.3, 0.14, 0.2, { r: 0.02, rough: 0.35 });
    k.tbox(0x7a1e3a, 0, 0.2, -0.09, 0.3, 0.16, 0.025, { r: 0.012, rx: -0.35 });
    k.tbox(0xf3c33f, 0, 0.142, 0, 0.27, 0.01, 0.17, { metal: 1, rough: 0.2, r: 0.004 });
    for (let i = 0; i < 6; i++) k.tsph([0xff4a6a, 0x4adfff, 0x7aff7a, 0xffffff][i % 4], -0.09 + (i % 3) * 0.09, 0.16, -0.03 + Math.floor(i / 3) * 0.07, 0.022, { metal: 0.3, rough: 0.05, emit: 0.4 });
    k.ttorus(0xf3c33f, 0.05, 0.16, 0.04, 0.035, 0.008, { metal: 1, rough: 0.15 });
  },
  records(k) {
    crate(k, 0.38, 0.3, 0.36, 0x3a7a9a);
    for (let i = 0; i < 10; i++) k.tbox([0x1a1a1a, 0xd63031, 0xf1c40f, 0x8e44ad, 0x27ae60][i % 5], 0, 0.3, -0.15 + i * 0.033, 0.31, 0.31, 0.012, { r: 0.004, rx: (i % 2 ? 0.08 : -0.05) });
  },
  neon(k) {
    k.tbox(0x1a1a22, 0, 0.3, 0, 0.8, 0.6, 0.06, { r: 0.03 });
    const t = new THREE.TorusGeometry(0.16, 0.018, 8, 24, Math.PI * 1.4);
    k.tgeo(t, 0xff4fa8, -0.15, 0.32, 0.05, { emit: 2.5, rz: 0.4 });
    k.tbox(0x5fe0ff, 0.17, 0.32, 0.05, 0.3, 0.035, 0.035, { r: 0.017, emit: 2.5 });
    k.tbox(0x5fe0ff, 0.17, 0.42, 0.05, 0.035, 0.2, 0.035, { r: 0.017, emit: 2.5 });
  },
  lavalamp(k) {
    k.tcyl(0xc0c0c8, 0, 0.06, 0, 0.05, 0.08, 0.12, { metal: 1, rough: 0.25, seg: 16 });
    k.tcyl(0xff6a3a, 0, 0.25, 0, 0.035, 0.06, 0.28, { emit: 1.2, rough: 0.1, seg: 16 });
    k.tsph(0xffd03a, 0, 0.2, 0, 0.035, { emit: 2 }); k.tsph(0xffd03a, 0.01, 0.31, 0, 0.022, { emit: 2 });
    k.tcyl(0xc0c0c8, 0, 0.42, 0, 0.03, 0.035, 0.06, { metal: 1, rough: 0.25, seg: 16 });
  },
  arcade(k) {
    k.tbox(0x6c5ce7, 0, 0.9, 0, 0.7, 1.8, 0.7, { r: 0.03 });
    k.tbox(0x111111, 0, 1.25, 0.26, 0.56, 0.5, 0.2, { r: 0.02, rx: -0.15 });
    k.tbox(0x5fe0ff, 0, 1.27, 0.37, 0.46, 0.38, 0.01, { r: 0, emit: 1.6, rx: -0.15 });
    k.tbox(0x222222, 0, 0.92, 0.4, 0.6, 0.06, 0.24, { r: 0.02, rx: 0.2 });
    k.tsph(0xe74c3c, -0.15, 0.98, 0.42, 0.03); k.tsph(0xf1c40f, 0.1, 0.97, 0.44, 0.025);
    k.tbox(0xffd35f, 0, 1.68, 0.3, 0.6, 0.18, 0.06, { r: 0.02, emit: 1.2 });
  },
  stamp(k) {
    k.tbox(0x2a2a2a, 0, 0.03, 0, 0.18, 0.06, 0.12, { r: 0.01 });
    k.tbox(0xd63031, 0, 0.065, 0, 0.16, 0.012, 0.1, { r: 0.004 });
    k.tcyl(0xb07a4a, 0, 0.13, 0, 0.025, 0.03, 0.12, { seg: 12 });
    k.tsph(0xd63031, 0, 0.21, 0, 0.045, { rough: 0.3 });
  },
  crate(k) { crate(k, 0.6, 0.45, 0.45, 0xb08050); k.tbox(0xd63031, 0, 0.25, 0.228, 0.3, 0.12, 0.005, { r: 0 }); k.tbox(0xffffff, 0, 0.25, 0.229, 0.22, 0.04, 0.004, { r: 0 }); },
  box(k) { cardboard(k, 0.5, 0.4, 0.4); },
  pizza(k) { k.tbox(0xf0e8d8, 0, 0.025, 0, 0.42, 0.05, 0.42, { r: 0.008 }); k.tbox(0xd63031, 0, 0.051, 0, 0.2, 0.002, 0.1, { r: 0 }); },
  donut(k) {
    k.tbox(0xff9ad0, 0, 0.05, 0, 0.42, 0.1, 0.3, { r: 0.01 });
    for (let i = 0; i < 3; i++) { k.ttorus(0xe8a050, -0.12 + i * 0.12, 0.105, 0, 0.04, 0.022, { rx: Math.PI / 2 }); k.ttorus([0xff6ab0, 0x7a4a2a, 0xffffff][i], -0.12 + i * 0.12, 0.115, 0, 0.04, 0.017, { rx: Math.PI / 2 }); }
  },
  icecream(k) { k.tcyl(0xfafafa, 0, 0.1, 0, 0.12, 0.1, 0.2, { seg: 18 }); k.tcyl(0xff9ad0, 0, 0.205, 0, 0.125, 0.125, 0.02, { seg: 18 }); k.tbox(0x8a5a3a, 0, 0.1, 0.11, 0.1, 0.06, 0.005, { r: 0 }); },
  champagne(k) {
    k.tcyl(0x1e5a2a, 0, 0.14, 0, 0.045, 0.048, 0.28, { seg: 14, rough: 0.1, metal: 0.2 });
    k.tcyl(0x1e5a2a, 0, 0.32, 0, 0.016, 0.045, 0.1, { seg: 14, rough: 0.1 });
    k.tcyl(0xf3c33f, 0, 0.4, 0, 0.018, 0.018, 0.07, { seg: 10, metal: 1, rough: 0.25 });
    k.tcyl(0xf5f0d8, 0, 0.17, 0, 0.049, 0.049, 0.08, { seg: 14 });
  },
  mannequin(k) {
    k.tcyl(0x2a2a2a, 0, 0.02, 0, 0.2, 0.22, 0.04, { seg: 16 });
    k.tcyl(0xc8c8c8, 0, 0.45, 0, 0.02, 0.02, 0.85, { metal: 1, seg: 8 });
    k.tsph(0xf0e0d0, 0, 1.05, 0, 0.2, { sy: 1.4, rough: 0.3 });
    k.tsph(0xf0e0d0, 0, 1.45, 0, 0.11, { sy: 1.2, rough: 0.3 });
    k.tbox(0xe84393, 0, 1.06, 0, 0.4, 0.34, 0.25, { r: 0.1 });
  },
};
function crate(k, w, h, d, c) {
  k.tbox(c, 0, 0.02, 0, w, 0.04, d, { r: 0.006 });
  for (const s of [-1, 1]) { k.tbox(c, s * (w / 2 - 0.01), h / 2, 0, 0.02, h, d, { r: 0.004 }); k.tbox(c, 0, h / 2, s * (d / 2 - 0.01), w, h, 0.02, { r: 0.004 }); }
  for (const s of [-1, 1]) for (const y of [0.25, 0.75]) k.tbox(new THREE.Color(c).multiplyScalar(0.8).getHex(), 0, h * y, s * (d / 2), w + 0.01, 0.06, 0.012, { r: 0.004 });
}
function cardboard(k, w, h, d) {
  k.tbox(0xc8955a, 0, h / 2, 0, w, h, d, { r: 0.012, rough: 0.85 });
  k.tbox(0xd8b07a, 0, h + 0.001, 0, 0.08, 0.004, d + 0.004, { r: 0, rough: 0.5 });
  k.tbox(0xd8b07a, 0, h * 0.8, d / 2 + 0.001, 0.08, h * 0.4, 0.004, { r: 0, rough: 0.5 });
  k.tbox(0x3a2a1a, w * 0.25, h * 0.55, d / 2 + 0.002, 0.1, 0.06, 0.002, { r: 0 });
}

// --------- geometry registry ---------
const GEO = {};
export function provideItemRaw(model, raw) { GEO[model] = rawToGeo(raw); }
export function itemGeometry(id) {
  const def = ITEMS[id];
  if (GEO[id]) return GEO[id];
  if (def.proc) {
    const k = new ToyKit();
    PROC[id](k);
    const g = k.geometry();
    g.computeBoundingBox(); g.computeBoundingSphere();
    return (GEO[id] = g);
  }
  return null; // sculpted, built by worker pool
}
export const isSculpted = (id) => !ITEMS[id].proc;
export function packedBoxGeometry(w, h, d) {
  const k = new ToyKit();
  cardboard(k, w, h, d);
  const g = k.geometry();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
