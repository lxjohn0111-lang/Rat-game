// The town of Millbrook Heights: streets, suburbs, Main Street, uptown, the mansion, the hideout and the boss' office.
import * as THREE from 'three';
import { Builder } from './kit.js';
import { texMat } from '../gfx/textures.js';
import * as F from './furniture.js';
import { buildShops } from './shops.js';

export const FY = 0.2; // house floor height
export const WALL_H = 2.7;

export function mats() {
  return {
    asphalt: texMat('asphalt', { scale: 7, roughness: 0.82 }),
    sidewalk: texMat('sidewalk', { scale: 2.6 }),
    grass: texMat('grass', { scale: 6 }),
    concrete: texMat('concrete', { scale: 4 }),
    brick: texMat('brick', { scale: 2.4 }),
    brickRed: texMat('brick', { scale: 2.4, color: 0xd88a70 }),
    brickDark: texMat('brick', { scale: 2.4, color: 0x9a8a9a }),
    siding: (c) => texMat('siding', { scale: 2.2, color: c }),
    shingles: (c) => texMat('shingles', { scale: 2.0, color: c }),
    wood: texMat('woodfloor', { scale: 2.4 }),
    woodDark: texMat('woodfloor', { scale: 2.4, color: 0x9a7a6a }),
    checker: texMat('checker', { scale: 3.2 }, '#efe9dc', '#2b2b3a', 8),
    checkerRB: texMat('checker', { scale: 3.2 }, '#e8e0d0', '#c03a3a', 8),
    checkerBW: texMat('checker', { scale: 2.6 }, '#f2f2f2', '#1e1e26', 8),
    tileFloor: texMat('checker', { scale: 1.6, roughness: 0.3 }, '#dfe8ec', '#c8d8e0', 8),
    carpet: texMat('carpet', { scale: 3 }),
    carpetBlue: texMat('carpet', { scale: 3 }, '#1e3a7a', '#e0c02a', '#0e1e46'),
    carpetGreen: texMat('carpet', { scale: 3 }, '#1e5a3a', '#e07aa0', '#0e2e1a'),
    paper: (base, ink, kind) => texMat('wallpaper', { scale: 1.6 }, base, ink, kind),
    plaster: (c = '#cfc6b8') => texMat('plaster', { scale: 3 }, c),
    tile: texMat('tilewall', { scale: 1.8, roughness: 0.25 }),
    tileW: (a, b) => texMat('tilewall', { scale: 1.8, roughness: 0.25 }, a, b),
    lane: texMat('lane', { scale: 1.1, roughness: 0.12 }),
    metal: texMat('metal', { scale: 2 }),
  };
}

export function lootSpot(site, b, id, x, y, z, ry = 0) {
  const s = { id, p: b.wp(x, y, z), ry: b.RY + ry };
  site.loot.push(s);
  (b.lootPts ||= []).push(s);
}
export function newSite(id, name, district, o = {}) {
  return { id, name, district, loot: [], guards: [], cams: [], lasers: [], granny: null, doors: [], center: null, radius: o.radius ?? 18, alarmGlass: !!o.alarmGlass, sleepers: [], ...o };
}

// ---------------------------------------------------------------- houses
// one-story suburban house. Local frame: front faces +z, centered at origin.
export function house(b, M, o) {
  const W = o.W ?? 13, D = o.D ?? 10, sx = o.split ?? 1, t = 0.26, it = 0.14, H = WALL_H;
  const sid = M.siding(o.siding ?? 0x6fa3d8);
  const P = o.papers ?? [M.paper('#e8dcc0', '#d4c49c', 'stripe'), M.paper('#d8ecd8', '#b8d4b8', 'dots'), M.paper('#e8d0d8', '#d4b0bc', 'flower'), M.tile];
  const [pLiv, pKit, pBed, pBath] = P;
  const dx = o.doorX ?? -2.6;
  const closed = !!o.closed;
  // foundation + floors
  // brick skirt around the floor slabs (not under them, so it never shares the floor's top plane)
  for (const s of [-1, 1]) {
    b.box(M.brickDark, 0, FY / 2 - 0.02, s * (D / 2 + 0.03), W + 0.12, FY + 0.04, 0.06, { collide: false });
    b.box(M.brickDark, s * (W / 2 + 0.03), FY / 2 - 0.02, 0, 0.06, FY + 0.04, D, { collide: false });
  }
  if (closed) b.floor(M.wood, -W / 2, -D / 2, W / 2, D / 2, FY);
  else {
    b.floor(o.fLiv ?? M.wood, -W / 2, 0, sx, D / 2, FY);
    b.floor(o.fKit ?? M.checker, -W / 2, -D / 2, sx, 0, FY);
    b.floor(o.fBed ?? M.carpet, sx, 0, W / 2, D / 2, FY);
    b.floor(o.fBath ?? M.tileFloor, sx, -D / 2, W / 2, 0, FY);
  }
  const win = (at, extra = {}) => ({ at, w: 1.3, y: 0.85, h: 1.2, kind: 'window', shutters: o.shutters, glow: closed ? 0xffd9a0 : null, ...extra });
  const inner = closed ? null : undefined;
  // front wall (+z outside)
  b.wallX(D / 2, -W / 2 - t / 2, sx, FY, H, t, sid, closed ? M.plaster() : pLiv, [{ at: dx, w: 1.1, y: 0, h: 2.15, kind: 'door', color: o.door ?? 0xc0392b, locked: true, swing: 1, id: closed ? 'closed' : o.id + ':front', style: 'front' }, win(-W / 2 + 1.6, { outSign: 1 })]);
  b.wallX(D / 2, sx, W / 2 + t / 2, FY, H, t, sid, closed ? M.plaster() : pBed, [win((sx + W / 2) / 2, { outSign: 1 })]);
  // back wall (-z outside)
  b.wallX(-D / 2, -W / 2 - t / 2, sx, FY, H, t, closed ? M.plaster() : pKit, sid, [{ at: -W / 2 + 1.5, w: 1.0, y: 0, h: 2.1, kind: 'door', color: 0xf0e8d8, locked: true, swing: -1, id: closed ? 'closed' : o.id + ':back', style: 'back' }, win(sx - 1.6, { outSign: -1 })]);
  b.wallX(-D / 2, sx, W / 2 + t / 2, FY, H, t, closed ? M.plaster() : pBath, sid, [win((sx + W / 2) / 2, { outSign: -1, w: 0.8, y: 1.3, h: 0.7, noMullion: true })]);
  // left wall (x = -W/2, outside -x)
  b.wallZ(-W / 2, -D / 2 + t / 2, 0, FY, H, t, closed ? M.plaster() : pKit, sid, [win(-D / 4, { outSign: -1 })]);
  b.wallZ(-W / 2, 0, D / 2 - t / 2, FY, H, t, closed ? M.plaster() : pLiv, sid, [win(D / 4, { outSign: -1 })]);
  // right wall (x = +W/2, outside +x)
  b.wallZ(W / 2, -D / 2 + t / 2, 0, FY, H, t, sid, closed ? M.plaster() : pBath, [win(-D / 4, { outSign: 1, w: 0.8, y: 1.3, h: 0.7, noMullion: true })]);
  b.wallZ(W / 2, 0, D / 2 - t / 2, FY, H, t, sid, closed ? M.plaster() : pBed, [win(D / 4, { outSign: 1 })]);
  if (!closed) {
    // interior walls
    b.wallX(0, -W / 2 + t / 2, sx - it / 2, FY, H, it, pLiv, pKit, [{ at: -W / 2 + 2.8, w: 1.4, y: 0, h: 2.15, kind: 'door', door: false }]);
    b.wallX(0, sx + it / 2, W / 2 - t / 2, FY, H, it, pBed, pBath, []);
    b.wallZ(sx, 0, D / 2 - t / 2, FY, H, it, pBed, pLiv, [{ at: D / 4 - 0.6, w: 0.95, y: 0, h: 2.1, kind: 'door', color: 0xf4efe6, swing: 1 }]);
    b.wallZ(sx, -D / 2 + t / 2, 0, FY, H, it, pBath, pKit, [{ at: -D / 4, w: 0.95, y: 0, h: 2.1, kind: 'door', color: 0xf4efe6, swing: 1 }]);
    // baseboards
  }
  b.ceiling(M.plaster('#efe9df'), -W / 2, -D / 2, W / 2, D / 2, FY + H);
  // roof
  b.roof('x', -W / 2 - t / 2, -D / 2 - t / 2, W / 2 + t / 2, D / 2 + t / 2, FY + H + 0.15, o.rise ?? 2.1, 0.55, M.shingles(o.roof ?? 0x6a4a5a), sid, o.trim ?? 0xf4f0e6);
  // chimney
  b.box(M.brickRed, W / 2 - 2.2, FY + H + 1.8, -1.6, 0.9, 3.0, 0.9, { collide: false });
  b.tbox(0x3a3a3a, W / 2 - 2.2, FY + H + 3.35, -1.6, 1.0, 0.12, 1.0, { r: 0.02 });
  // porch
  b.box(M.concrete, dx, 0.1, D / 2 + 0.9, 2.6, 0.2, 1.7);
  b.box(M.concrete, dx, 0.05, D / 2 + 2.0, 2.0, 0.1, 0.6);
  for (const s of [-1, 1]) b.tbox(o.trim ?? 0xf4f0e6, dx + s * 1.15, FY + 1.2, D / 2 + 1.55, 0.14, 2.4, 0.14, { r: 0.03, collide: true });
  b.tbox(o.roof2 ?? 0x5a3a4a, dx, FY + 2.48, D / 2 + 0.95, 2.9, 0.12, 1.9, { r: 0.03, rx: 0.12 });
  b.tbox(0xfff1cc, dx + 0.75, FY + 2.0, D / 2 + 0.17, 0.14, 0.22, 0.12, { r: 0.04, emit: 1.6, noShadow: true });
  b.light(dx + 0.75, FY + 2.0, D / 2 + 0.6, 0xffc890, 4, 6);
  // path + yard
  b.box(M.concrete, dx, 0.02, D / 2 + 4.0, 1.3, 0.04, 3.6, { collide: false });
  F.bush(b, -W / 2 + 1.2, D / 2 + 1.0, { flowers: true });
  F.bush(b, W / 2 - 1.0, D / 2 + 1.0, { flowers: !!o.flowers });
  F.bush(b, W / 2 - 2.6, D / 2 + 1.0);
  return { W, D, sx, dx };
}

// ---------------------------------------------------------------- street furniture
function roadsAndGround(b, M) {
  b.box(M.grass, 0, -0.5, -70, 420, 1.0, 320, {});
  const road = (x0, z0, x1, z1) => b.quad(M.asphalt, (x0 + x1) / 2, 0.012, (z0 + z1) / 2, x1 - x0, z1 - z0, {});
  road(-185, -4.5, 185, 4.5);
  road(-4.5, -120.5, 4.5, -4.5);
  road(-100, -129.5, 100, -120.5);
  road(-3.5, -152, 3.5, -129.5);
  b.box(M.concrete, 0, 0.012, 9.3, 8, 0.024, 9.6, { collide: false });
  // lane markings
  const dash = (x, z, alongX, len) => b.tbox(0xf2c24a, x, 0.02, z, alongX ? len : 0.14, 0.01, alongX ? 0.14 : len, { r: 0, noShadow: true, rough: 0.6 });
  for (let x = -180; x < 180; x += 6) if (Math.abs(x) > 8) dash(x, 0, true, 3);
  for (let z = -118; z < -8; z += 6) dash(0, z, false, 3);
  for (let x = -95; x < 95; x += 6) if (Math.abs(x) > 8) dash(x, -125, true, 3);
  // crosswalks
  const zebra = (cx, cz, alongX) => { for (let i = -3; i <= 3; i++) b.tbox(0xf2f2f2, alongX ? cx + i * 0.9 : cx, 0.018, alongX ? cz : cz + i * 0.9, alongX ? 0.45 : 2.6, 0.01, alongX ? 2.6 : 0.45, { r: 0, noShadow: true }); };
  zebra(0, -7.5 + 0.2, true); zebra(-7, 0, false); zebra(7, 0, false); zebra(0, -117.5, true);
  // sidewalks + curbs
  const walk = (x0, z0, x1, z1) => { b.box(M.sidewalk, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, x1 - x0, 0.12, z1 - z0); };
  walk(-185, -7.1, -7.1, -4.5); walk(7.1, -7.1, 185, -4.5);
  walk(-185, 4.5, -4, 7.1); walk(4, 4.5, 185, 7.1);
  walk(-7.1, -117.9, -4.5, -7.1); walk(4.5, -117.9, 7.1, -7.1);
  walk(-100, -120.5, -7.1, -117.9); walk(7.1, -120.5, 100, -117.9);
  walk(-100, -132.1, -3.5, -129.5); walk(3.5, -132.1, 100, -129.5);
  // world border: pines + invisible walls
  for (let x = -195; x <= 195; x += 9) { F.pine(b, x + F.rnd(-2, 2), -215 + F.rnd(-3, 3)); F.pine(b, x + F.rnd(-2, 2), 62 + F.rnd(-3, 3)); }
  for (let z = -210; z <= 60; z += 9) { F.pine(b, -198 + F.rnd(-2, 2), z); F.pine(b, 198 + F.rnd(-2, 2), z); }
  b.col(0, 5, -219, 210, 10, 1); b.col(0, 5, 66, 210, 10, 1); b.col(-202, 5, -75, 1, 10, 150); b.col(202, 5, -75, 1, 10, 150);
  // street lamps
  for (let x = -170; x <= 170; x += 26) { if (Math.abs(x) < 10) continue; F.streetLamp(b, x, -6.6, Math.PI); F.streetLamp(b, x + 13, 6.6, 0); }
  for (let z = -105; z <= -20; z += 26) { F.streetLamp(b, -6.6, z, Math.PI / 2); F.streetLamp(b, 6.6, z - 13, -Math.PI / 2); }
  for (let x = -90; x <= 90; x += 26) { if (Math.abs(x) < 10) continue; F.streetLamp(b, x, -118.4, 0); F.streetLamp(b, x + 13, -131.6, Math.PI); }
  F.stopSign(b, -5.3, -8, 0); F.stopSign(b, 5.3, -118, Math.PI);
  for (const x of [-140, -92, -45, 30, 75, 120]) F.hydrant(b, x, -5.2);
  for (const x of [-118, -70, -20, 52, 98, 150]) F.trashcan(b, x, 5.4);
  for (const [x, z] of [[18, -6], [44, -6], [70, -6], [-8, -60], [8, -90]]) F.bench(b, x, z, Math.PI);
  // parked cars
  for (const [x, z, ry] of [[-140, 3, Math.PI / 2], [-98, -3, -Math.PI / 2], [-20, 3, Math.PI / 2], [92, -3, -Math.PI / 2], [130, 3, Math.PI / 2], [160, -3, -Math.PI / 2], [-3, -70, Math.PI], [3, -100, 0], [-60, -123, Math.PI / 2], [55, -127, -Math.PI / 2]]) F.car(b, x, z, ry);
  for (let i = 0; i < 6; i++) F.car(b, 48 + i * 3.2, 18, 0);
  b.quad(M.asphalt, 56, 0.015, 17, 26, 18, {});
  for (let i = 0; i <= 8; i++) b.tbox(0xf2f2f2, 46.4 + i * 3.2, 0.02, 17, 0.12, 0.01, 5, { r: 0, noShadow: true });
}

// ---------------------------------------------------------------- town
export function buildTown(phys, lm, scene) {
  const M = mats();
  const sites = {};
  const chunks = [];
  const allDoors = [], allGlass = [], allOpenings = [];
  const lightsFrom = (b, tag) => { for (const l of b.lights) lm.add(l.pos, l.color, l.intensity, l.dist, { ...l.opts, tag }); };
  const finish = (b, tag) => {
    b.finish(scene);
    chunks.push(b.group);
    lightsFrom(b, tag);
    for (const d of b.doors) { d.site = tag; allDoors.push(d); }
    for (const g of b.glass) { g.site = tag; allGlass.push(g); }
    for (const o of b.openings) { o.site = tag; allOpenings.push(o); }
    return b;
  };

  // ground, roads, lamps
  { const b = new Builder(phys, 'streets'); roadsAndGround(b, M); finish(b, 'street'); }

  // ---------- suburbs ----------
  const houseColors = [
    { siding: 0xe8c86a, roof: 0x7a4a3a, door: 0x2e6fb0, shutters: 0x2e6fb0 },
    { siding: 0xd88a9a, roof: 0x4a3a5a, door: 0xf4f0e6, shutters: 0x8a3a5a },
    { siding: 0x9ad0a8, roof: 0x5a3a3a, door: 0xc0392b, shutters: 0x3a6a4a },
    { siding: 0xe8e2d4, roof: 0x3a4a6a, door: 0x2a8a6a, shutters: 0x2a4a7a },
    { siding: 0xb8a0d8, roof: 0x4a3a4a, door: 0xf2c24a, shutters: 0x5a3a8a },
    { siding: 0xf0a868, roof: 0x5a3a2a, door: 0x4a2a1a, shutters: 0x6a3a1a },
  ];
  let ci = 0;
  const filler = (x, z, ry) => {
    const b = new Builder(phys, 'house');
    b.push(x, 0, z, ry);
    const c = houseColors[ci++ % houseColors.length];
    house(b, M, { ...c, id: 'filler' + ci, closed: true, W: 12 + (ci % 2), D: 10 });
    F.mailbox(b, 2.6, 10.3, 0, { color: c.door });
    F.tree(b, -5, 8.6); if (ci % 2) F.tree(b, 6.5, 8.8);
    F.picketFence(b, -12, 10.7, -3.5, 10.7); F.picketFence(b, -1.7, 10.7, 12, 10.7);
    if (ci % 3 === 0) F.car(b, 8.5, 9, 0.1);
    b.pop();
    finish(b, 'filler');
  };
  filler(-30, -18, 0); filler(-80, -18, 0); filler(-130, -18, 0); filler(-155, -18, 0);
  filler(-35, 18, Math.PI); filler(-60, 18, Math.PI); filler(-115, 18, Math.PI); filler(-145, 18, Math.PI);

  // Blue house (tutorial: golden toilet)
  {
    const site = (sites.blue = newSite('blue', 'The Blue House', 'suburbs', { radius: 14 }));
    const b = new Builder(phys, 'blue');
    b.push(-55, 0, -18, 0);
    const h = house(b, M, { id: 'blue', siding: 0x6fa3d8, roof: 0x3a3a5a, door: 0xd63031, shutters: 0xf4f0e6, flowers: true,
      papers: [M.paper('#f0e2c0', '#dcc89a', 'stripe'), M.paper('#dff0e8', '#bcd8c8', 'dots'), M.paper('#e6dcf0', '#c8b8dc', 'flower'), M.tileW('#e8f4f8', '#9ac8d8')] });
    site.center = b.wp(0, 1, 0);
    site.entry = b.wp(h.dx, 0.2, 6.5);
    // Interior faces: outer walls x ±6.37 / z ±4.87, inner walls z ±0.07 and x 0.93 / 1.07.
    // Kept clear: front door → arch (x -4.4..-3), the arch → back door, and both side doors.
    // living room (x -6.4..0.9, z 0.1..4.9): TV on the left wall, sofa facing it
    F.rug(b, -5.0, 3.75, Math.PI / 2, { w: 2.2, d: 1.7, color: 0x2e5fa0, c2: 0xe8c36a });
    F.tvStand(b, -6.13, 3.85, Math.PI / 2);
    lootSpot(site, b, 'tv', -6.1, FY + 0.5, 3.85, Math.PI / 2);
    F.painting(b, -6.35, FY + 1.75, 3.85, Math.PI / 2, { art: 0, w: 0.8 });
    F.couchStatic(b, -4.0, 3.85, -Math.PI / 2, { color: 0xc06a4a });
    F.coffeeTable(b, -5.15, 3.85, Math.PI / 2);
    lootSpot(site, b, 'vase', -5.15, FY + 0.39, 3.55);
    F.couchStatic(b, -5.2, 1.7, -0.35, { color: 0x6a8a5a, w: 1.0 });
    lootSpot(site, b, 'boombox', -6.0, FY, 2.65, Math.PI / 2);
    F.bookshelf(b, -5.55, 0.25, 0, { w: 1.4, h: 1.7 });
    F.floorLamp(b, -6.15, 0.75);
    F.curtains(b, -4.9, 4.86, Math.PI, { color: 0xd8a040, y: FY });
    F.curtains(b, -6.36, 2.5, Math.PI / 2, { color: 0xd8a040, y: FY });
    F.coatRack(b, -1.55, 4.6, 0.3);
    F.bookshelf(b, -0.55, 4.7, Math.PI, { w: 1.2, h: 1.2 });
    F.plant(b, 0.55, 4.5);
    F.dresser(b, -1.3, 0.32, 0, { w: 1.3, color: 0x6a4a3a });
    F.tableLamp(b, -0.85, 0.3, 0, { y: FY + 0.88, color: 0xf6c8a0 });
    F.painting(b, -1.4, FY + 1.6, 0.08, 0, { art: 2, w: 0.8 });
    F.plant(b, 0.5, 0.45, 0, { s: 0.8 });
    F.ceilingLamp(b, -3.0, 2.5, FY + WALL_H, { kind: 'dome' });
    // kitchen (x -6.4..0.9, z -4.9..-0.1)
    F.kitchen(b, -2.6, -4.59, 0, { len: 2.6, color: 0x8fc1b5, sink: false, stove: 0.45 });
    F.kitchen(b, -0.2, -4.59, 0, { len: 2.2, color: 0x8fc1b5, noUpper: true, stove: false, sink: -0.4, deco: false });
    lootSpot(site, b, 'microwave', -3.45, FY + 0.84, -4.62, 0);
    lootSpot(site, b, 'fridge', -5.97, FY, -0.6, Math.PI / 2);
    F.bookshelf(b, -6.2, -4.2, Math.PI / 2, { w: 1.0, h: 1.9, color: 0xe8e0d0, colors: [0xf6e58d, 0xffbe76, 0xbadc58, 0xd63031, 0xffffff] });
    F.bin(b, -4.15, -4.6);
    F.plant(b, -6.1, -2.5, 0, { s: 0.7 });
    F.table(b, -1.7, -2.3, 0, { w: 1.3, d: 0.85, cloth: 0xf2e8d0 });
    for (const x of [-2.0, -1.4]) { F.chair(b, x, -1.45, Math.PI, { color: 0xb5835a }); F.chair(b, x, -3.15, 0, { color: 0xb5835a }); }
    lootSpot(site, b, 'cake', -1.7, FY + 0.66, -2.3);
    F.ceilingLamp(b, -1.7, -2.3, FY + WALL_H, { kind: 'pendant', shade: 0xd63031 });
    F.ceilingLamp(b, -4.6, -2.5, FY + WALL_H, { kind: 'dome', intensity: 4 });
    // bedroom (x 1.1..6.4, z 0.1..4.9)
    F.rug(b, 3.4, 2.5, 0, { w: 1.7, d: 2.2, color: 0x6a5acd, c2: 0xf0d8a0 });
    F.bed(b, 5.42, 2.5, -Math.PI / 2, { color: 0x6a5acd, w: 1.4 });
    lootSpot(site, b, 'teddy', 5.0, FY + 0.5, 2.5, -Math.PI / 2);
    F.nightstand(b, 6.1, 1.25, -Math.PI / 2);
    F.nightstand(b, 6.1, 3.75, -Math.PI / 2);
    F.dresser(b, 2.2, 4.63, Math.PI, { w: 1.2 });
    lootSpot(site, b, 'jewelry', 2.2, FY + 0.88, 4.6, Math.PI);
    F.painting(b, 2.2, FY + 1.65, 4.86, Math.PI, { art: 4, w: 0.7 });
    F.desk(b, 4.2, 4.52, Math.PI, { w: 1.1 });
    F.chair(b, 4.2, 3.85, 0, { color: 0xf2efe8 });
    F.wardrobe(b, 2.3, 0.35, 0);
    F.plant(b, 3.6, 0.35, 0, { s: 0.9 });
    F.curtains(b, 3.75, 4.86, Math.PI, { color: 0x9a8ad8, y: FY });
    F.ceilingLamp(b, 3.8, 2.5, FY + WALL_H, { kind: 'dome', intensity: 5 });
    // bathroom (x 1.1..6.4, z -4.9..-0.1)
    F.bathtub(b, 5.98, -2.7, Math.PI / 2);
    lootSpot(site, b, 'duck', 6.0, FY + 0.5, -3.1);
    F.sinkMirror(b, 2.6, -4.6, 0);
    lootSpot(site, b, 'goldtoilet', 4.1, FY, -4.35, 0);
    F.rug(b, 4.6, -2.6, Math.PI / 2, { w: 0.9, d: 0.6, color: 0x7ac8d8, c2: 0xffffff });
    F.towelRail(b, 3.9, FY + 1.15, -0.08, Math.PI);
    F.bin(b, 1.5, -4.55, { color: 0xf8f8f8 });
    F.ceilingLamp(b, 3.8, -2.5, FY + WALL_H, { kind: 'dome', intensity: 5, lightColor: 0xdff0ff });
    // yard
    lootSpot(site, b, 'gnome', -5.0, 0.02, 7.5, 0.4);
    lootSpot(site, b, 'flamingo', 4.5, 0.02, 7.0, -0.5);
    lootSpot(site, b, 'flamingo', 5.3, 0.02, 7.6, -0.9);
    F.mailbox(b, 1.0, 10.3, 0, { color: 0xd63031 });
    F.tree(b, -5.5, 10); F.tree(b, 7, 9.5);
    F.picketFence(b, -12, 10.7, -3.5, 10.7); F.picketFence(b, -1.7, 10.7, 12, 10.7);
    b.mark('truck', -2.6, 0, 15.8, Math.PI / 2);
    b.pop();
    finish(b, 'blue');
    site.truckSpot = b.marks.truck;
  }

  // Yellow house (teen stuff, electronics)
  {
    const site = (sites.yellow = newSite('yellow', 'The Yellow House', 'suburbs', { radius: 14 }));
    const b = new Builder(phys, 'yellow');
    b.push(-105, 0, -18, 0);
    const h = house(b, M, { id: 'yellow', siding: 0xf2d06a, roof: 0x6a3a3a, door: 0x2a6ab0, shutters: 0x2a6ab0, doorX: -2.2,
      papers: [M.paper('#e8e0f0', '#cfc0e0', 'diamond'), M.paper('#f8f0d8', '#e8d8b0', 'stripe'), M.paper('#1e2440', '#ff5fa8', 'clouds'), M.tileW('#f8e8f0', '#e8a8c8')], fBed: M.carpetBlue });
    site.center = b.wp(0, 1, 0);
    site.entry = b.wp(h.dx, 0.2, 6.5);
    // living room: TV on the left wall, the blue sofa (loot) facing it; front door → arch kept clear
    F.rug(b, -5.0, 3.75, Math.PI / 2, { w: 2.2, d: 1.7, color: 0x8a3a5a, c2: 0xf0c0a0 });
    F.tvStand(b, -6.13, 3.85, Math.PI / 2, { color: 0x2a2a2a });
    lootSpot(site, b, 'tv', -6.1, FY + 0.5, 3.85, Math.PI / 2);
    F.painting(b, -6.35, FY + 1.75, 3.85, Math.PI / 2, { art: 3, w: 0.9 });
    lootSpot(site, b, 'sofa2', -4.0, FY, 3.85, -Math.PI / 2);
    F.coffeeTable(b, -5.15, 3.85, Math.PI / 2, { color: 0x3a3a3a });
    F.beanBag(b, -5.3, 1.8, { color: 0xff5fa8 });
    lootSpot(site, b, 'guitar', -6.05, FY, 0.6, Math.PI / 2);
    F.bookshelf(b, -4.9, 0.25, 0, { w: 1.0, h: 0.9 });
    F.curtains(b, -4.9, 4.86, Math.PI, { color: 0x2a6ab0, y: FY });
    F.curtains(b, -6.36, 2.5, Math.PI / 2, { color: 0x2a6ab0, y: FY });
    F.coatRack(b, -1.15, 4.6, 0.3, { coats: [0xd63031, 0x2a2a2a], hat: 0x2a6ab0 });
    F.bookshelf(b, -0.2, 4.7, Math.PI, { w: 1.0, h: 1.6 });
    F.plant(b, 0.55, 0.45, 0, { s: 1.2 });
    F.dresser(b, -1.3, 0.32, 0, { w: 1.3, color: 0x3a3a3a });
    F.tableLamp(b, -1.75, 0.3, 0, { y: FY + 0.88, color: 0xff9ae0 });
    F.ceilingLamp(b, -3, 2.5, FY + WALL_H, {});
    // kitchen
    F.kitchen(b, -2.6, -4.59, 0, { len: 2.6, color: 0xe88a6a, sink: false, stove: 0.45 });
    F.kitchen(b, -0.2, -4.59, 0, { len: 2.2, color: 0xe88a6a, noUpper: true, stove: false, sink: -0.4, deco: false });
    lootSpot(site, b, 'fridge', -5.97, FY, -0.6, Math.PI / 2);
    F.bookshelf(b, -6.2, -4.2, Math.PI / 2, { w: 1.0, h: 1.9, color: 0xf2efe8, colors: [0xf6e58d, 0xffbe76, 0xbadc58, 0xd63031, 0xffffff] });
    F.bin(b, -4.15, -4.6, { color: 0xe88a6a });
    F.table(b, -1.7, -2.3, 0, { round: true, w: 1.1, color: 0xf2efe8 });
    F.chair(b, -2.5, -2.3, Math.PI / 2, { color: 0xd63031, metal: true }); F.chair(b, -0.9, -2.3, -Math.PI / 2, { color: 0xd63031, metal: true }); F.chair(b, -1.7, -1.5, Math.PI, { color: 0xd63031, metal: true });
    lootSpot(site, b, 'soda', -1.7, FY + 0.66, -2.3);
    F.ceilingLamp(b, -1.7, -2.3, FY + WALL_H, { kind: 'pendant', shade: 0x2a6ab0 });
    F.ceilingLamp(b, -4.6, -2.5, FY + WALL_H, { kind: 'dome', intensity: 4 });
    // teen bedroom
    F.rug(b, 3.4, 2.4, 0, { w: 1.6, d: 2.0, color: 0x1e2440, c2: 0xff5fa8 });
    F.bed(b, 5.42, 2.5, -Math.PI / 2, { color: 0xff5fa8, w: 1.0 });
    F.nightstand(b, 6.1, 1.4, -Math.PI / 2, { lamp: false, wood: 0x3a3a3a });
    lootSpot(site, b, 'lavalamp', 6.1, FY + 0.54, 1.4);
    F.desk(b, 2.4, 4.52, Math.PI, { w: 1.3, color: 0x3a3a3a });
    lootSpot(site, b, 'computer', 2.4, FY + 0.69, 4.5, Math.PI);
    F.chair(b, 2.4, 3.8, 0, { color: 0xff5fa8, metal: true });
    F.dresser(b, 4.0, 0.32, 0, { w: 1.1, color: 0x3a3a3a });
    lootSpot(site, b, 'neon', 4.0, FY + 0.88, 0.32, 0);
    lootSpot(site, b, 'records', 1.8, FY, 0.55, Math.PI / 2);
    F.beanBag(b, 4.2, 3.6, { color: 0x5fe0ff });
    F.poster(b, (x, w, h) => { x.fillStyle = '#1a1a2a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff5fa8'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.fillText('RAD', w / 2, 70); x.fillStyle = '#5fe0ff'; x.beginPath(); x.moveTo(30, 300); x.lineTo(w / 2, 120); x.lineTo(w - 30, 300); x.fill(); }, 6.36, FY + 1.6, 4.1, -Math.PI / 2);
    F.poster(b, (x, w, h) => { x.fillStyle = '#ffd35f'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a1a2a'; x.font = '900 40px sans-serif'; x.textAlign = 'center'; x.fillText('SKATE', w / 2, 60); x.fillText('OR DIE', w / 2, 340); x.fillStyle = '#e84393'; x.fillRect(40, 160, w - 80, 30); for (const cx of [70, w - 70]) { x.beginPath(); x.arc(cx, 210, 22, 0, 7); x.fill(); } }, 1.08, FY + 1.55, 3.6, Math.PI / 2);
    F.curtains(b, 3.75, 4.86, Math.PI, { color: 0x5fe0ff, y: FY });
    F.ceilingLamp(b, 3.8, 2.5, FY + WALL_H, { lightColor: 0xff9ae0, intensity: 5 });
    // bathroom
    F.bathtub(b, 5.98, -2.7, Math.PI / 2);
    lootSpot(site, b, 'duck', 6.0, FY + 0.5, -3.1);
    F.sinkMirror(b, 2.6, -4.6, 0, { color: 0xf8c8d8 });
    lootSpot(site, b, 'toilet', 4.1, FY, -4.35, 0);
    F.rug(b, 4.6, -2.6, Math.PI / 2, { w: 0.9, d: 0.6, color: 0xe8a8c8, c2: 0xffffff });
    F.towelRail(b, 3.9, FY + 1.15, -0.08, Math.PI, { color: 0xff9ae0 });
    F.ceilingLamp(b, 3.8, -2.5, FY + WALL_H, { intensity: 5, lightColor: 0xdff0ff });
    lootSpot(site, b, 'gnome', -4.2, 0.02, 7.2, 0.4);
    lootSpot(site, b, 'cactus', 4.4, 0.02, 6.8, 0);
    F.mailbox(b, 1.2, 10.3, 0, { color: 0x2a6ab0 });
    F.tree(b, 6.5, 9.5); F.tree(b, -8, 8);
    F.picketFence(b, -12, 10.7, -3.1, 10.7); F.picketFence(b, -1.3, 10.7, 12, 10.7, { color: 0xf2d06a });
    b.mark('truck', -2.2, 0, 15.8, Math.PI / 2);
    b.pop();
    finish(b, 'yellow');
    site.truckSpot = b.marks.truck;
  }

  // Granny's cottage (antiques + an angry granny)
  {
    const site = (sites.granny = newSite('granny', "Granny Mabel's Cottage", 'suburbs', { radius: 13 }));
    const b = new Builder(phys, 'granny');
    b.push(-88, 0, 18, Math.PI);
    const h = house(b, M, { id: 'granny', W: 11, D: 9, split: 0.5, siding: 0xe0b8c8, roof: 0x4a5a4a, door: 0x6a8a5a, shutters: 0x6a8a5a, doorX: -2.2, rise: 2.4, flowers: true,
      papers: [M.paper('#e8d8c0', '#c8a888', 'flower'), M.paper('#f0e8c8', '#e0c898', 'dots'), M.paper('#d8c8e0', '#b8a0c8', 'flower'), M.tileW('#f0f0e0', '#c8d8a8')], fLiv: M.carpetGreen, fBed: M.carpetGreen });
    site.center = b.wp(0, 1, 0);
    site.entry = b.wp(h.dx, 0.2, 6);
    // Interior faces: x ±5.37 / z ±4.37, inner walls z ±0.07 and x 0.43 / 0.57.
    // living (x -5.4..0.4, z 0.1..4.4): granny's armchair facing the TV on the left wall
    F.rug(b, -4.4, 3.4, Math.PI / 2, { w: 2.0, d: 1.6, color: 0x7a3a2a, c2: 0xd8b080 });
    F.tvStand(b, -5.14, 3.5, Math.PI / 2, { color: 0x6a4a2a });
    lootSpot(site, b, 'tv', -5.1, FY + 0.5, 3.5, Math.PI / 2);
    F.painting(b, -5.35, FY + 1.75, 3.5, Math.PI / 2, { art: 1 });
    F.couchStatic(b, -3.75, 3.5, -Math.PI / 2, { color: 0x8a6a9a, w: 1.0 });
    site.granny = { p: b.wp(-4.1, FY, 3.5), ry: b.RY - Math.PI / 2, chair: true };
    F.table(b, -3.8, 2.4, 0, { round: true, w: 0.6, h: 0.6, color: 0x6a4a2a, cloth: 0xf8f0f0 });
    F.tableLamp(b, -3.85, 2.55, 0, { y: FY + 0.6, color: 0xf0c0d0 });
    lootSpot(site, b, 'phone', -3.7, FY + 0.6, 2.25, 0.5);
    lootSpot(site, b, 'clock', -4.9, FY, 0.3, 0);
    F.floorLamp(b, -5.05, 1.2, 0, { color: 0xf0c0d0 });
    F.bookshelf(b, -0.55, 4.2, Math.PI, { w: 1.2, h: 1.9, color: 0x6a4a2a, colors: [0xffffff, 0xd8e8f8, 0xf8d8e8, 0xe8c36a] });
    lootSpot(site, b, 'globe', -0.2, FY, 3.25);
    F.dresser(b, -0.9, 0.32, 0, { w: 1.0, color: 0x6a4a2a });
    F.tableLamp(b, -0.6, 0.3, 0, { y: FY + 0.88, color: 0xf0c0d0 });
    F.painting(b, -0.9, FY + 1.6, 0.08, 0, { art: 4, w: 0.6, h: 0.45 });
    F.coatRack(b, -1.2, 4.1, 0.3, { coats: [0xc87ab0, 0x6a8a5a], hat: 0xe8a0c8 });
    F.curtains(b, -3.9, 4.36, Math.PI, { color: 0xe8a0b8, y: FY });
    F.curtains(b, -5.36, 2.25, Math.PI / 2, { color: 0xe8a0b8, y: FY });
    F.ceilingLamp(b, -2.6, 2.2, FY + WALL_H, { intensity: 4, lightColor: 0xffc890 });
    // kitchen (x -5.4..0.4, z -4.4..-0.1)
    F.kitchen(b, -2.5, -4.09, 0, { len: 1.4, color: 0xc8d8a8, top: 0xf8f0e8, sink: false, stove: 0, deco: false });
    F.kitchen(b, -0.7, -4.09, 0, { len: 2.2, color: 0xc8d8a8, top: 0xf8f0e8, noUpper: true, stove: false, sink: -0.4 });
    lootSpot(site, b, 'cake', 0.05, FY + 0.84, -4.1);
    lootSpot(site, b, 'fridge', -4.97, FY, -0.55, Math.PI / 2);
    F.bookshelf(b, -5.2, -3.7, Math.PI / 2, { w: 1.0, h: 1.9, color: 0xf8f0e8, colors: [0xf6e58d, 0xffbe76, 0xbadc58, 0xd8a8b8] });
    F.table(b, -1.5, -2.1, 0, { w: 1.1, d: 0.8, cloth: 0xd8a8b8 });
    F.chair(b, -1.5, -1.3, Math.PI); F.chair(b, -2.3, -2.1, Math.PI / 2);
    lootSpot(site, b, 'piggy', -1.5, FY + 0.66, -2.1);
    F.ceilingLamp(b, -1.5, -2.1, FY + WALL_H, { kind: 'pendant', shade: 0x8aa860, intensity: 4 });
    // bedroom (x 0.6..5.4, z 0.1..4.4)
    F.rug(b, 2.4, 2.25, 0, { w: 1.6, d: 2.0, color: 0xe8a0b8, c2: 0xf8f0e0 });
    F.bed(b, 4.43, 2.25, -Math.PI / 2, { color: 0xe8a0b8, w: 1.2, wood: 0x6a4a2a });
    F.nightstand(b, 5.1, 1.2, -Math.PI / 2, { wood: 0x6a4a2a });
    F.nightstand(b, 5.1, 3.3, -Math.PI / 2, { wood: 0x6a4a2a, lamp: false });
    lootSpot(site, b, 'vase', 5.1, FY + 0.54, 3.3);
    F.dresser(b, 1.8, 4.13, Math.PI, { color: 0x6a4a2a });
    lootSpot(site, b, 'jewelry', 1.8, FY + 0.88, 4.1, Math.PI);
    F.pedestal(b, 1.1, 0.45, 0);
    lootSpot(site, b, 'bust', 1.1, FY + 0.9, 0.45, 0.5);
    F.wardrobe(b, 2.9, 0.35, 0, { color: 0x6a4a2a });
    F.chair(b, 4.5, 3.9, -2.4, { color: 0x6a4a2a, seat: 0xe8a0b8 });
    F.curtains(b, 3.0, 4.36, Math.PI, { color: 0xc8d8a8, y: FY });
    F.ceilingLamp(b, 3, 2.3, FY + WALL_H, { intensity: 4 });
    // bathroom
    F.bathtub(b, 5.0, -2.2, Math.PI / 2);
    F.sinkMirror(b, 1.6, -4.1, 0, { frame: 0xc8a0b0 });
    lootSpot(site, b, 'toilet', 3.2, FY, -3.85, 0);
    F.rug(b, 3.6, -2.2, Math.PI / 2, { w: 0.9, d: 0.6, color: 0xc8d8a8, c2: 0xffffff });
    F.towelRail(b, 3.0, FY + 1.15, -0.08, Math.PI, { color: 0xe8a0b8 });
    F.ceilingLamp(b, 2.8, -2.3, FY + WALL_H, { intensity: 4 });
    lootSpot(site, b, 'gnome', -3.8, 0.02, 6.5, 0.2);
    lootSpot(site, b, 'gnome', 3.6, 0.02, 6.2, -0.4);
    lootSpot(site, b, 'flamingo', 4.4, 0.02, 7.0, -0.4);
    F.mailbox(b, 1.4, 10.3, 0, { color: 0x6a8a5a });
    F.tree(b, -6, 9.5, { colors: [0xc87ab0, 0xe8a0c8, 0xb86a9a] }); F.tree(b, 6, 8.5);
    F.hedge(b, -7.5, 10.7, 9); F.hedge(b, 6.7, 10.7, 10);
    b.mark('truck', -2.2, 0, 15.8, Math.PI / 2);
    b.pop();
    finish(b, 'granny');
    site.truckSpot = b.marks.truck;
  }

  // shops, uptown, mansion, garage, boss office
  buildShops({ phys, M, sites, finish, Builder });

  // global sign: the mansion glows on the hill as the long-term goal (seen from everywhere)
  return { sites, chunks, doors: allDoors, glass: allGlass, openings: allOpenings, M };
}
