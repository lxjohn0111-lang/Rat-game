// Main Street shops, uptown (DMV, bowling), the mansion, the garage hideout and the boss' office.
import * as THREE from 'three';
import * as F from './furniture.js';
import { lootSpot, newSite } from './town.js';

const SFY = 0.15; // shop floor
export const GARAGE = { x: 0, z: 23 };
export const OFFICE = { x: 0, z: 420 };

// generic shop shell, local front at +z
function shop(b, M, o) {
  const W = o.W, D = o.D, H = o.H ?? 3.6, t = 0.3;
  const ext = o.ext ?? M.brick, inn = o.inner ?? M.plaster('#e8e4dc');
  b.floor(o.floor ?? M.checker, -W / 2, -D / 2, W / 2, D / 2, SFY);
  const winY = 0.45, winH = Math.min(2.1, H - 1.0);
  const fronts = [];
  const doorX = o.doorX ?? 0;
  fronts.push({ at: doorX, w: 1.4, y: 0, h: 2.3, kind: 'door', color: 0x9ad0e8, glassDoor: true, locked: true, swing: 1, id: o.id + ':front', alarm: true, style: 'glass' });
  const wn = o.windows ?? [];
  for (const wx of wn) fronts.push({ at: wx, w: o.winW ?? 2.8, y: winY, h: winH, kind: 'window', noMullion: true, outSign: 1, alarm: true, glow: o.closed ? 0xffe0b0 : null });
  b.wallX(D / 2, -W / 2 - t / 2, W / 2 + t / 2, SFY, H, t, ext, inn, o.closed ? fronts.map((f) => (f.kind === 'door' ? { ...f, locked: true, id: 'closed' } : f)) : fronts);
  b.wallX(-D / 2, -W / 2 - t / 2, W / 2 + t / 2, SFY, H, t, inn, ext, o.closed ? [] : [{ at: o.backX ?? W / 2 - 1.6, w: 1.1, y: 0, h: 2.2, kind: 'door', color: 0x6a7a8a, locked: true, swing: -1, id: o.id + ':back', style: 'metal' }]);
  b.wallZ(-W / 2, -D / 2 + t / 2, D / 2 - t / 2, SFY, H, t, inn, ext, o.sideWinL ? [{ at: 0, w: 1.6, y: 1.0, h: 1.2, kind: 'window', outSign: -1, alarm: true }] : []);
  b.wallZ(W / 2, -D / 2 + t / 2, D / 2 - t / 2, SFY, H, t, ext, inn, o.sideWinR ? [{ at: 0, w: 1.6, y: 1.0, h: 1.2, kind: 'window', outSign: 1, alarm: true }] : []);
  b.ceiling(o.ceil ?? M.plaster('#f2f0ea'), -W / 2, -D / 2, W / 2, D / 2, SFY + H);
  b.flatRoof(M.concrete, -W / 2 - t / 2, -D / 2 - t / 2, W / 2 + t / 2, D / 2 + t / 2, SFY + H, 0.7, ext);
  // awning
  if (o.awning) {
    const n = Math.floor((W - 1) / 0.5);
    for (let i = 0; i < n; i++) b.tbox(i % 2 ? o.awning : 0xf4f0e6, -W / 2 + 0.5 + (i + 0.5) * ((W - 1) / n), SFY + H - 0.35, D / 2 + 0.75, (W - 1) / n, 0.04, 1.5, { r: 0.004, rx: 0.32 });
    b.tbox(o.awning, 0, SFY + H - 0.62, D / 2 + 1.45, W - 1, 0.22, 0.03, { r: 0.01 });
  }
  // sign board
  if (o.sign) F.bigSign(b, o.sign, 0, SFY + H + 0.85, D / 2 + 0.22, 0, { w: o.signW ?? Math.min(W - 2, 9), glow: o.glow ?? '#ff5fa8', color: o.signColor ?? '#ffffff', back: 0x1a1a24, size: o.signSize ?? 150, sub: o.sub, subSize: 34, lightColor: o.signLight });
  // step + door mat
  b.box(M.sidewalk, doorX, 0.07, D / 2 + 0.5, 2.4, 0.14, 1.0);
  return { W, D, H };
}
function tubes(b, W, D, H, nx, nz, o = {}) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) F.ceilingLamp(b, -W / 2 + (i + 0.5) * (W / nx), -D / 2 + (j + 0.5) * (D / nz), SFY + H, { kind: 'tube', intensity: o.intensity ?? 6, dist: o.dist ?? 10, lightColor: o.color ?? 0xeaf4ff, flicker: o.flicker && i === 0 && j === 0 ? 0.6 : 0 });
}

export function buildShops({ phys, M, sites, finish, Builder }) {
  // ---------------- QuickBuy convenience store ----------------
  {
    const site = (sites.quickbuy = newSite('quickbuy', 'QuickBuy Mart', 'main', { radius: 16, alarmGlass: true }));
    const b = new Builder(phys, 'quickbuy');
    b.push(31, 0, -17, 0);
    const S = shop(b, M, { id: 'quickbuy', W: 18, D: 16, H: 3.6, doorX: -5, windows: [-1.2, 2.6, 6.4], ext: M.brickRed, sign: 'QUICKBUY', glow: '#3ac0ff', awning: 0x2a8ad8, sub: 'OPEN 24/7 (MOSTLY)' });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(-5, 0.15, 9.5);
    // back office wall
    b.wallX(-4.2, -9, 9, SFY, 3.6, 0.16, M.plaster('#e8e4dc'), M.paper('#d8d0c0', '#c0b8a0', 'stripe'), [{ at: 6.5, w: 1.0, y: 0, h: 2.2, kind: 'door', color: 0x8a6a4a, locked: true, swing: -1, id: 'quickbuy:office' }]);
    for (const x of [-5.5, -1.5, 2.5]) F.gondola(b, x, -0.4, Math.PI / 2, { len: 5.2, trim: 0x2a8ad8 });
    F.cooler(b, -6.0, -3.7, 0, { len: 4.8 });
    F.wallShelf(b, -8.7, -0.5, Math.PI / 2, { len: 6, kind: 'jars' });
    F.counter(b, 5.8, 4.4, Math.PI, { len: 3.4, color: 0x2a8ad8, register: false });
    lootSpot(site, b, 'cashreg', 5.2, SFY + 1.045, 4.4, Math.PI);
    F.wallShelf(b, 8.6, 1.5, -Math.PI / 2, { len: 3 });
    F.vending(b, 8.2, 6.6, -Math.PI / 2, { color: 0xd63031 });
    for (const [id, x, z] of [['chips', -4.6, 0.6], ['chips', -2.4, -1.2], ['soda', -0.6, 1.4], ['donut', 1.6, -0.4], ['icecream', 3.4, 1.0], ['chips', 3.0, -2.2], ['soda', -6.4, 2.0]]) lootSpot(site, b, id, x, SFY + 0.02, z);
    // office
    F.desk(b, 4.6, -7.2, 0, { w: 1.4, lamp: true });
    lootSpot(site, b, 'computer', 4.4, SFY + 0.69, -7.3, 0);
    lootSpot(site, b, 'safe', 2.8, SFY, -7.5, 0);
    lootSpot(site, b, 'moneybag', 1.5, SFY, -6.5);
    F.ceilingLamp(b, 5, -6, SFY + 3.6, { kind: 'pendant', shade: 0x3a6a4a, intensity: 4 });
    for (let i = 0; i < 4; i++) F.chair(b, -6 + i * 0.6, -6.5, 0, { color: 0x6a6a6a });
    tubes(b, 18, 12, 3.6, 3, 2, { flicker: true });
    site.cams.push({ p: b.wp(-8.4, SFY + 3.2, 7.4), yaw: b.RY - Math.PI * 0.75, sweep: 0.7 });
    site.guards.push({ look: 'guard', route: [b.wp(-7.2, SFY, 6.5), b.wp(-7.2, SFY, -2.5), b.wp(0.5, SFY, -2.8), b.wp(4.5, SFY, 2.5), b.wp(0.5, SFY, 6.6)] });
    b.mark('truck', -5, 0, 14.8, Math.PI / 2);
    b.pop(); finish(b, 'quickbuy'); site.truckSpot = b.marks.truck;
  }
  // ---------------- Rewind Video ----------------
  {
    const site = (sites.rewind = newSite('rewind', 'Rewind Video', 'main', { radius: 14, alarmGlass: true }));
    const b = new Builder(phys, 'rewind');
    b.push(53, 0, -16, 0);
    shop(b, M, { id: 'rewind', W: 14, D: 14, H: 3.4, doorX: 3.8, windows: [-3.5, 0.2], winW: 3.0, ext: M.brickDark, floor: M.carpetBlue, sign: 'REWIND', glow: '#ff3fa0', signColor: '#ffe0f0', sub: 'VIDEO • GAMES • SNACKS', awning: 0x8e44ad });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(3.8, 0.15, 8.5);
    b.wallX(-3.6, -7, 7, SFY, 3.4, 0.16, M.paper('#2a1a3a', '#ff5fa8', 'diamond'), M.plaster('#d8d0c8'), [{ at: -5.2, w: 1.0, y: 0, h: 2.2, kind: 'door', color: 0x5a3a6a, swing: -1 }]);
    F.wallShelf(b, -6.75, 0.6, Math.PI / 2, { len: 7.4, kind: 'vhs' });
    F.wallShelf(b, 6.75, 0.6, -Math.PI / 2, { len: 4.2, kind: 'vhs' });
    for (const x of [-3, 0.2]) F.gondola(b, x, 0.6, Math.PI / 2, { len: 4.2, kind: 'vhs', trim: 0xff3fa0, h: 1.4 });
    F.counter(b, 5.1, 4.55, -Math.PI / 2, { len: 2.4, color: 0x6c3a8a, register: false });
    lootSpot(site, b, 'cashreg', 5.1, SFY + 1.045, 4.2, -Math.PI / 2);
    site.sleepers.push({ look: 'clerk', p: b.wp(6.05, SFY, 4.6), ry: b.RY - Math.PI / 2, chair: true });
    F.stool(b, 6.05, 4.6, 0, { h: 0.62 });
    F.arcade(b, 6.2, -2.7, -Math.PI / 2, { color: 0x2a8ad8 });
    lootSpot(site, b, 'arcade', 6.1, SFY, -1.6, -Math.PI / 2);
    for (const [x, z] of [[-3, 2.0], [-2.6, -0.6], [0.4, 1.8], [0, -0.8], [-3.1, -1.1], [0.3, 2.4]]) lootSpot(site, b, 'vhs', x, SFY + 1.45, z, Math.random() * 3);
    lootSpot(site, b, 'tv', 1.8, SFY, 5.4, Math.PI);
    // back room
    lootSpot(site, b, 'vhscrate', -2.2, SFY, -5.6);
    lootSpot(site, b, 'vhscrate', -1.4, SFY, -6.2, 0.4);
    lootSpot(site, b, 'boombox', 2.4, SFY + 0.66, -5.6);
    F.table(b, 2.4, -5.6, 0, { w: 1.4, d: 0.8, color: 0x6a6a72 });
    lootSpot(site, b, 'chips', 4.6, SFY, -5.0);
    F.ceilingLamp(b, 0, -5.4, SFY + 3.4, { kind: 'tube', intensity: 4, flicker: 0.5 });
    F.poster(b, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff5f6a'); g.addColorStop(1, '#2a1a4a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 34px sans-serif'; x.textAlign = 'center'; x.fillText('LASER', w / 2, 60); x.fillText('GRANNY 2', w / 2, 100); x.fillStyle = '#ffd35f'; x.beginPath(); x.arc(w / 2, 220, 60, 0, 7); x.fill(); }, -6.9, SFY + 2.6, 4.6, Math.PI / 2, 0.7, 1.0);
    F.poster(b, (x, w, h) => { x.fillStyle = '#0a2a3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#5fe0ff'; x.font = '900 30px sans-serif'; x.textAlign = 'center'; x.fillText('NINJA', w / 2, 60); x.fillText('DENTIST', w / 2, 96); x.fillStyle = '#fff'; x.fillRect(80, 150, 96, 140); }, 6.9, SFY + 2.6, 4.4, -Math.PI / 2, 0.7, 1.0);
    tubes(b, 14, 10, 3.4, 2, 2, { color: 0xffc8f0, intensity: 5 });
    b.light(0, 2.6, 6.5, 0xff3fa0, 3, 7);
    site.cams.push({ p: b.wp(6.6, SFY + 3.0, 6.6), yaw: b.RY + Math.PI * 0.75, sweep: 0.6 });
    b.mark('truck', 3.8, 0, 13.8, Math.PI / 2);
    b.pop(); finish(b, 'rewind'); site.truckSpot = b.marks.truck;
  }
  // ---------------- Suds & Duds laundromat ----------------
  {
    const site = (sites.laundro = newSite('laundro', 'Suds & Duds Laundromat', 'main', { radius: 14, alarmGlass: true }));
    const b = new Builder(phys, 'laundro');
    b.push(75, 0, -16, 0);
    shop(b, M, { id: 'laundro', W: 14, D: 14, H: 3.4, doorX: -4.2, windows: [-0.6, 3.6], winW: 3.2, ext: M.siding(0x7ac0c8), floor: M.checkerBW, inner: M.tileW('#eaf6f8', '#7ac0c8'), sign: 'SUDS & DUDS', glow: '#5fe0ff', signSize: 120, awning: 0x2a9ab0 });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(-4.2, 0.15, 8.5);
    b.wallX(-3.8, -7, 7, SFY, 3.4, 0.16, M.tileW('#eaf6f8', '#7ac0c8'), M.concrete, [{ at: 5.4, w: 1.0, y: 0, h: 2.2, kind: 'door', color: 0x6a7a8a, swing: -1, locked: true, id: 'laundro:back' }]);
    for (let i = 0; i < 7; i++) if (i !== 2 && i !== 5) F.washerStatic(b, -6.4, -3.0 + i * 0.7, Math.PI / 2, { light: i % 3 ? 0x5fff7a : 0xff5f5f });
    lootSpot(site, b, 'washer', -6.4, SFY, -3.0 + 2 * 0.7, Math.PI / 2);
    lootSpot(site, b, 'washer', -6.4, SFY, -3.0 + 5 * 0.7, Math.PI / 2);
    for (let i = 0; i < 6; i++) { F.washerStatic(b, 6.4, -3.0 + i * 0.72, -Math.PI / 2, { color: 0xe8e8e0 }); F.washerStatic(b, 6.4, -3.0 + i * 0.72, -Math.PI / 2, { color: 0xdcdcd4, y: SFY + 0.9, light: 0xffd35f }); }
    for (const [x, z, ry] of [[2.2, 2.0, 0.3], [-2.6, 2.4, -0.4]]) { b.push(x, SFY, z, ry); b.tbox(0x9aa0a8, 0, 0.55, 0, 0.7, 0.5, 0.5, { r: 0.03, metal: 0.6, rough: 0.4, collide: true }); b.tbox(0xf4f4f0, 0, 0.78, 0, 0.6, 0.06, 0.4, { r: 0.03 }); b.tbox(0x7ac0c8, 0.1, 0.84, 0.05, 0.4, 0.12, 0.3, { r: 0.05 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tcyl(0x2a2a2a, sx * 0.3, 0.06, sz * 0.2, 0.05, 0.05, 0.04, { rx: Math.PI / 2, seg: 10 }); b.pop(); }
    F.bench(b, 0.6, 3.4, 0);
    F.plant(b, -6.3, 6.3, 0, { s: 1.2 }); F.plant(b, 6.3, 6.3, 0, { s: 1.2 });
    F.poster(b, (x, w, h) => { x.fillStyle = '#5fe0ff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a2a4a'; x.font = '900 40px sans-serif'; x.textAlign = 'center'; x.fillText('NO DYEING', w / 2, 70); x.fillText('IN THE', w / 2, 120); x.fillText('MACHINES', w / 2, 170); x.fillStyle = '#ff5fa8'; x.beginPath(); x.arc(w / 2, 280, 50, 0, 7); x.fill(); }, 0, SFY + 1.9, -3.71, 0, 0.7, 1.0);
    F.table(b, 0, -0.5, 0, { w: 2.4, d: 1.0, h: 0.8, color: 0xd8dce0 });
    lootSpot(site, b, 'teddy', -0.6, SFY + 0.8, -0.5, 0.4);
    F.vending(b, 3.8, -3.2, 0, { color: 0x2a8ad8 });
    for (let i = 0; i < 4; i++) F.chair(b, -2 + i * 0.7, 5.6, Math.PI, { color: 0xf1c40f, metal: true });
    lootSpot(site, b, 'moneybag', 2.4, SFY, -3.2);
    // back room: the Don's "legal" business
    for (let i = 0; i < 3; i++) lootSpot(site, b, i === 1 ? 'goldbar' : 'crate', -4.5 + i * 1.4, SFY, -5.6);
    lootSpot(site, b, 'safe', 3.6, SFY, -6.1, 0);
    F.ceilingLamp(b, 0, -5.4, SFY + 3.4, { kind: 'pendant', shade: 0x2a2a2a, intensity: 4 });
    tubes(b, 14, 10, 3.4, 2, 2, { intensity: 6 });
    site.guards.push({ look: 'guard2', route: [b.wp(-4.2, SFY, 6.0), b.wp(-4.2, SFY, 0.8), b.wp(4.2, SFY, 0.8), b.wp(4.2, SFY, 6.0)] });
    b.mark('truck', -4.2, 0, 13.8, Math.PI / 2);
    b.pop(); finish(b, 'laundro'); site.truckSpot = b.marks.truck;
  }
  // ---------------- closed Main Street shops ----------------
  const closedShop = (x, z, ry, W, sign, glow, ext, awning) => {
    const b = new Builder(phys, 'closed');
    b.push(x, 0, z, ry);
    shop(b, M, { id: 'closed', closed: true, W, D: 12, H: 3.4, doorX: W / 2 - 2, windows: [-W / 4, W / 8], winW: 2.6, ext, sign, glow, awning, signSize: 130 });
    b.pop(); finish(b, 'closed');
  };
  closedShop(93, -15, 0, 12, 'PAWN KINGS', '#ffd35f', M.brick, 0xd63031);
  closedShop(112, -15, 0, 14, 'DONUT MOON', '#ff8ad8', M.siding(0xf8c8d8), 0xff5fa8);
  closedShop(131, -15, 0, 12, 'SNIP CITY', '#8aff7a', M.brickDark, 0x2a8a4a);
  closedShop(150, -15, 0, 12, 'ARCADE GALAXY', '#a58cff', M.brickRed, 0x6c5ce7);
  closedShop(92, 15, Math.PI, 14, 'MOTEL', '#ff5f5f', M.siding(0xe8d8a8), 0x2a8ad8);
  closedShop(115, 15, Math.PI, 12, 'TAXES & TACOS', '#ffd35f', M.brick, 0xf39c12);

  // ---------------- Cluckin' Bucket ----------------
  {
    const site = (sites.cluckin = newSite('cluckin', "Cluckin' Bucket", 'main', { radius: 15, alarmGlass: true }));
    const b = new Builder(phys, 'cluckin');
    b.push(32, 0, 17, Math.PI);
    shop(b, M, { id: 'cluckin', W: 16, D: 14, H: 3.5, doorX: 4.5, windows: [-4.5, -0.6], winW: 3.2, ext: M.siding(0xf4e0b0), floor: M.checkerRB, inner: M.tileW('#fff8e8', '#e85a3a'), sign: "CLUCKIN' BUCKET", glow: '#ff8a3a', signSize: 110, awning: 0xd63031 });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(4.5, 0.15, 8.5);
    // giant chicken mascot on the roof
    b.push(0, SFY + 3.5 + 0.2, 0, 0);
    b.tsph(0xfafafa, 0, 1.4, 0, 1.2, { sy: 1.1 }); b.tsph(0xfafafa, 0, 2.7, 0.4, 0.7);
    b.tsph(0xd63031, 0, 3.45, 0.35, 0.28, { sx: 0.5, sy: 1.2 }); b.tsph(0xd63031, 0, 2.4, 1.0, 0.18, { sy: 1.4 });
    b.tbox(0xf39c12, 0, 2.7, 1.1, 0.3, 0.16, 0.45, { r: 0.06, rx: 0.1 });
    for (const s of [-1, 1]) { b.tsph(0xffffff, s * 0.28, 2.95, 0.95, 0.16); b.tsph(0x111111, s * 0.3, 2.97, 1.08, 0.07); b.tsph(0xf4f4f4, s * 1.1, 1.5, 0.1, 0.5, { sx: 0.4, sy: 1.1 }); }
    for (const s of [-1, 1]) b.tcyl(0xf39c12, s * 0.4, 0.15, 0.2, 0.07, 0.07, 0.6, { seg: 8 });
    b.light(0, 2, 2.4, 0xffd8a0, 6, 8);
    b.pop();
    F.counter(b, 0, -1.4, Math.PI, { len: 8, color: 0xd63031, register: false });
    lootSpot(site, b, 'cashreg', -2, SFY + 1.045, -1.4, Math.PI);
    lootSpot(site, b, 'cashreg', 2, SFY + 1.045, -1.4, Math.PI);
    for (let i = 0; i < 4; i++) lootSpot(site, b, 'bucket', -3.6 + i * 0.55, SFY + 1.045, -1.2 - (i % 2) * 0.2);
    F.bigSign(b, 'MENU', 0, SFY + 2.6, -4.9, 0, { w: 3.6, glow: '#ffd35f', back: 0x1a1a1a, sub: '1 BUCKET  $5  •  2 BUCKETS  $9', subSize: 30, size: 110, li: 2 });
    // fryers
    for (let i = 0; i < 3; i++) { b.tbox(0xb8c0c8, -3 + i * 1.2, SFY + 0.5, -4.4, 1.0, 1.0, 0.8, { r: 0.03, metal: 0.8, rough: 0.3, collide: true }); b.tbox(0xe8a040, -3 + i * 1.2, SFY + 1.0, -4.4, 0.8, 0.04, 0.6, { r: 0.01, emit: 0.3 }); }
    lootSpot(site, b, 'bucket', 1.8, SFY + 1.02, -4.4);
    for (const [x, z] of [[-5.5, 3.2], [-2.2, 3.2], [1.2, 4.6], [-5.5, 6]]) F.booth(b, x, z, 0, { color: 0xd63031 });
    for (const z of [0.6, 2.8]) { F.table(b, 6.0, z, 0, { round: true, w: 0.8, h: 1.0, color: 0xfafafa }); for (const a of [0, Math.PI]) F.stool(b, 6.0 + Math.sin(a) * 0.65, z + Math.cos(a) * 0.65, 0, { h: 0.74, color: 0xd63031 }); }
    b.tbox(0x8a5a36, 3.0, SFY + 0.5, 4.3, 0.8, 1.0, 0.5, { r: 0.03, collide: true }); for (let i = 0; i < 4; i++) b.tbox([0xd63031, 0xf1c40f, 0xd63031, 0xf1c40f][i], 3.0, SFY + 1.02 + i * 0.03, 4.3, 0.5, 0.025, 0.36, { r: 0.008 });
    F.plant(b, -7.4, 6.4, 0, { s: 1.2 }); F.plant(b, 7.4, -0.6, 0, { s: 1.1 });
    lootSpot(site, b, 'trophy', -6.8, SFY, -5.6);
    lootSpot(site, b, 'safe', 6.6, SFY, -5.5, -Math.PI / 2);
    tubes(b, 16, 12, 3.5, 3, 2, { color: 0xfff0d8 });
    site.cams.push({ p: b.wp(7.5, SFY + 3.1, 6.5), yaw: b.RY + Math.PI * 0.75, sweep: 0.8 });
    b.mark('truck', 4.5, 0, 14.2, Math.PI / 2);
    b.pop(); finish(b, 'cluckin'); site.truckSpot = b.marks.truck;
  }
  // ---------------- DMV (uptown) ----------------
  {
    const site = (sites.dmv = newSite('dmv', 'Department of Motor Vehicles', 'uptown', { radius: 16, alarmGlass: true }));
    const b = new Builder(phys, 'dmv');
    b.push(23, 0, -51, -Math.PI / 2);
    shop(b, M, { id: 'dmv', W: 22, D: 20, H: 3.8, doorX: 0, windows: [-6.5, 6.5], winW: 3.6, ext: M.plaster('#c8c0b0'), floor: M.tileFloor, inner: M.plaster('#d8e0d8'), sign: 'D.M.V.', glow: '#ffffff', signColor: '#e8f0ff', sub: 'WAIT HERE. FOREVER.', awning: null, signLight: 0xdfe8ff });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(0, 0.15, 11.5);
    // counters with dividers
    for (let i = 0; i < 4; i++) {
      const x = -7.5 + i * 5;
      F.counter(b, x, -4.2, Math.PI, { len: 3.2, color: 0x6a8a9a, register: false });
      b.tbox(0x8a9aa8, x + 1.7, SFY + 1.6, -4.2, 0.08, 1.2, 0.8, { r: 0.02 });
      F.bigSign(b, String(i + 1), x, SFY + 2.8, -4.4, 0, { w: 0.9, tw: 256, th: 256, size: 180, glow: '#5fe0ff', back: 0x1a1a24, li: 1, ld: 4 });
      lootSpot(site, b, i % 2 ? 'computer' : 'typewriter', x - 0.6, SFY + 1.045, -4.2, Math.PI);
    }
    F.bigSign(b, 'NOW SERVING  42', 0, SFY + 3.2, 4.0, Math.PI, { w: 3.6, glow: '#ff5f5f', color: '#ffd0d0', back: 0x111111, size: 120, li: 2 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) F.chair(b, -5 + i * 0.7 + (i > 2 ? 1.5 : 0), 1.2 + r * 1.7, Math.PI, { color: 0xd8a040, metal: true });
    F.plant(b, -10, 8.5, 0, { s: 1.4 }); F.plant(b, 10, 8.5, 0, { s: 1.4 }); F.plant(b, -10.3, -5.4, 0, { s: 1.2 }); F.plant(b, 10.3, -5.4, 0, { s: 1.2 });
    // queue ropes in front of the counters, with a gap facing the entrance
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = side * (0.75 + i * 1.5);
      b.tcyl(0xd8b04a, x, SFY + 0.5, -1.5, 0.03, 0.03, 1.0, { seg: 8, metal: 1, rough: 0.25 });
      b.tcyl(0x2a2a2a, x, SFY + 0.02, -1.5, 0.16, 0.16, 0.04, { seg: 14, metal: 0.5 });
      b.tsph(0xd8b04a, x, SFY + 1.02, -1.5, 0.045, { metal: 1, rough: 0.25 });
      if (i < 5) { b.tbox(0xb01a2a, x + side * 0.75, SFY + 0.9, -1.5, 1.42, 0.04, 0.04, { r: 0.015 }); b.col(x + side * 0.75, SFY + 0.5, -1.5, 0.75, 0.5, 0.05); }
    }
    b.tbox(0xe8eef2, 9.9, SFY + 0.55, 6.2, 0.4, 1.1, 0.4, { r: 0.04, collide: true }); b.tcyl(0x9fd8ef, 9.9, SFY + 1.3, 6.2, 0.17, 0.17, 0.42, { seg: 16, rough: 0.05 });
    b.tbox(0xd63031, -1.8, SFY + 0.7, 9.4, 0.5, 1.4, 0.4, { r: 0.05, collide: true }); b.tbox(0xffffff, -1.8, SFY + 1.15, 9.19, 0.3, 0.2, 0.02, { r: 0.01, emit: 0.4, noShadow: true });
    F.bigSign(b, 'TAKE A NUMBER', -1.8, SFY + 1.75, 9.35, Math.PI, { w: 1.2, tw: 512, th: 128, size: 60, glow: '#ffd35f', back: 0x1a1a24, light: false });
    // back office with the license stamp
    b.wallX(-6.2, -11, 11, SFY, 3.8, 0.16, M.plaster('#d8e0d8'), M.paper('#e8e0d0', '#c8b898', 'stripe'), [{ at: 7, w: 1.0, y: 0, h: 2.2, kind: 'door', color: 0x6a8a9a, locked: true, swing: -1, id: 'dmv:office' }]);
    F.desk(b, 2, -8.6, 0, { w: 1.8, lamp: true });
    site.stamp = b.wp(2, SFY + 0.72, -8.4);
    lootSpot(site, b, 'stamp', 1.6, SFY + 0.69, -8.3);
    for (let i = 0; i < 4; i++) b.tbox(0x8a9aa0, -9 + i * 0.7, SFY + 0.7, -9.6, 0.6, 1.4, 0.6, { r: 0.02, metal: 0.6, rough: 0.35, collide: true });
    lootSpot(site, b, 'safe', 5.0, SFY, -9.35, 0);
    lootSpot(site, b, 'globe', -2.5, SFY, -8.8);
    F.ceilingLamp(b, 1, -8, SFY + 3.8, { kind: 'tube', intensity: 5 });
    tubes(b, 22, 14, 3.8, 3, 2, { intensity: 6, flicker: true });
    site.guards.push({ look: 'guard', route: [b.wp(-9, SFY, 8.5), b.wp(-9, SFY, -2.5), b.wp(9, SFY, -2.5), b.wp(9, SFY, 8.5)] });
    site.cams.push({ p: b.wp(-10.5, SFY + 3.4, 9.5), yaw: b.RY - Math.PI * 0.75, sweep: 0.6 }, { p: b.wp(10.5, SFY + 3.4, -5.2), yaw: b.RY + Math.PI * 0.3, sweep: 0.6 });
    b.mark('truck', 0, 0, 16.3, -Math.PI / 2);
    b.pop(); finish(b, 'dmv'); site.truckSpot = b.marks.truck;
  }
  // ---------------- Strike City bowling ----------------
  {
    const site = (sites.bowling = newSite('bowling', 'Strike City Bowling', 'uptown', { radius: 22, alarmGlass: true }));
    const b = new Builder(phys, 'bowling');
    b.push(-29, 0, -86, Math.PI / 2);
    const W = 26, D = 30, H = 4.6;
    shop(b, M, { id: 'bowling', W, D, H, doorX: -8, backX: 10, windows: [-3, 2.6, 8.2], winW: 3.6, ext: M.siding(0x2a2a4a), floor: M.carpetBlue, inner: M.paper('#1e1a3a', '#ff5fa8', 'clouds'), ceil: M.plaster('#2a2440'), sign: 'STRIKE CITY', glow: '#ff3fa0', signW: 12, awning: null, signSize: 160 });
    site.center = b.wp(0, 1, 0); site.entry = b.wp(-8, 0.15, 16.5);
    const laneMat = M.lane;
    for (let i = 0; i < 4; i++) {
      const x = -7.5 + i * 3.0;
      F.bowlingLane(b, laneMat, x, -4.4, 0, { len: 17 });
      // pins (only on two lanes to keep physics light)
      if (i === 1 || i === 2) {
        const pz = -4.4 - 17 / 2 + 1.0;
        const rows = [[0], [-0.15, 0.15], [-0.3, 0, 0.3], [-0.45, -0.15, 0.15, 0.45]];
        rows.forEach((r, ri) => r.forEach((px) => lootSpot(site, b, 'bowlpin', x + px, SFY + 0.08, pz + 0.65 - ri * 0.26)));
      }
      // ball return
      b.tbox(0x3a2a5a, x + 1.45, SFY + 0.35, 6.0, 0.5, 0.7, 1.6, { r: 0.12, collide: true });
      b.tbox(0x5fe0ff, x + 1.45, SFY + 2.6, 4.8, 1.1, 0.7, 0.08, { r: 0.03, emit: 1.0 });
    }
    for (let i = 0; i < 4; i++) lootSpot(site, b, 'bowlball', -6.5 + i * 3.0, SFY + 0.72, 6.0);
    // seating
    for (let i = 0; i < 4; i++) F.couchStatic(b, -7.5 + i * 3.0, 8.4, Math.PI, { color: [0xff5fa8, 0x5fe0ff, 0xffd35f, 0xa58cff][i], w: 1.8 });
    // shoe/snack counter + trophies
    F.counter(b, 9.5, 11.2, Math.PI, { len: 5, color: 0x6c3a8a, register: false });
    lootSpot(site, b, 'cashreg', 8.4, SFY + 1.045, 11.2, Math.PI);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.tbox([0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xffffff][(i + j) % 5], 8 + i * 0.5, SFY + 0.3 + j * 0.3, 13.3, 0.24, 0.12, 0.36, { r: 0.04 });
    b.tbox(0x5a3a2a, 10, SFY + 1.0, 13.6, 4, 2.0, 0.5, { r: 0.02, collide: true });
    for (let i = 0; i < 3; i++) lootSpot(site, b, 'trophy', 11.6, SFY + 0.02, 7.5 + i * 0.9);
    b.tbox(0x5a3a2a, 11.8, SFY + 0.0, 8.4, 0.8, 0.02, 3.2, { r: 0.01 });
    lootSpot(site, b, 'discoball', 0, SFY + 0.0, 10.4);
    F.table(b, 0, 10.4, 0, { round: true, w: 0.9, color: 0x2a2a2a });
    b.tsph(0xdfe4ea, 0, SFY + H - 0.7, 0, 0.45, { metal: 1, rough: 0.1 });
    for (const x of [-11.5, -10.6]) F.arcade(b, x, 12.8, Math.PI, { color: x < -11 ? 0xd63031 : 0x27ae60 });
    lootSpot(site, b, 'arcade', -9.7, SFY, 12.8, Math.PI);
    lootSpot(site, b, 'neon', -12.3, SFY + 0.02, 9, Math.PI / 2);
    for (let i = 0; i < 4; i++) F.ceilingLamp(b, -7.5 + i * 3, 2, SFY + H, { kind: 'dome', color: [0xff5fa8, 0x5fe0ff, 0xffd35f, 0xa58cff][i], lightColor: [0xff7fb8, 0x7fe8ff, 0xffd87f, 0xb59cff][i], intensity: 6, dist: 12 });
    F.ceilingLamp(b, 6, 10, SFY + H, { kind: 'dome', intensity: 6 });
    F.ceilingLamp(b, -6, 10, SFY + H, { kind: 'dome', intensity: 6 });
    site.guards.push({ look: 'guard', route: [b.wp(-11, SFY, 11), b.wp(6, SFY, 11), b.wp(6, SFY, 6.8), b.wp(-11, SFY, 6.8)] });
    site.guards.push({ look: 'guard2', route: [b.wp(11.5, SFY, 4), b.wp(11.5, SFY, -12), b.wp(-11.5, SFY, -12.5), b.wp(-11.5, SFY, 4)] });
    site.cams.push({ p: b.wp(-12.6, SFY + 4.1, 14.5), yaw: b.RY - Math.PI * 0.75, sweep: 0.7 }, { p: b.wp(12.6, SFY + 4.1, -14.5), yaw: b.RY + Math.PI * 0.25, sweep: 0.7 });
    b.mark('truck', -8, 0, 19.4, -Math.PI / 2);
    b.pop(); finish(b, 'bowling'); site.truckSpot = b.marks.truck;
  }
  // closed uptown buildings
  closedShop(22, -88, -Math.PI / 2, 16, 'HOTEL PARADISO', '#ffd35f', M.brickRed, null);
  closedShop(-24, -40, Math.PI / 2, 14, 'BANK OF NOPE', '#5fe0ff', M.plaster('#d8d0c0'), null);
  closedShop(-55, -112, 0, 16, 'CITY HALL', '#ffffff', M.plaster('#e0d8c8'), null);
  closedShop(55, -112, 0, 14, 'GYM 85', '#ff5f5f', M.brickDark, 0x2a2a2a);

  buildMansion({ phys, M, sites, finish, Builder });
  buildGarage({ phys, M, sites, finish, Builder });
  buildOffice({ phys, M, sites, finish, Builder });
}

// ---------------- The mansion: Don Pudding's palace (final heist) ----------------
function buildMansion({ phys, M, sites, finish, Builder }) {
  const site = (sites.mansion = newSite('mansion', "Don Pudding's Mansion", 'mansion', { radius: 30, alarmGlass: true }));
  const b = new Builder(phys, 'mansion');
  b.push(0, 0, -182, 0);
  const W = 40, D = 26, H = 5.2, t = 0.4, FYm = 0.6;
  const gold = 0xf3c33f;
  const ext = M.plaster('#f0e6d6'), inn = M.paper('#5a1a2a', '#c89a3a', 'diamond'), inn2 = M.paper('#1a2a4a', '#c89a3a', 'flower');
  // grounds + fence + gate
  b.box(M.concrete, 0, 0.02, 21, 7, 0.04, 22, { collide: false });
  const fz = 30;
  for (const [x0, x1] of [[-42, -3.6], [3.6, 42]]) {
    const L = x1 - x0, n = Math.floor(L / 0.25);
    for (let i = 0; i <= n; i++) b.tcyl(0x1a1a22, x0 + (i * L) / n, 1.2, fz, 0.025, 0.025, 2.4, { seg: 6, metal: 0.7, rough: 0.4 });
    for (const y of [0.3, 2.1]) b.tbox(0x1a1a22, (x0 + x1) / 2, y, fz, L, 0.06, 0.06, { r: 0.01, metal: 0.7 });
    b.col((x0 + x1) / 2, 1.5, fz, L / 2, 1.5, 0.15);
  }
  for (const x of [-42, 42]) { b.tbox(0x1a1a22, x, 1.2, 4, 0.06, 2.4, 52, { r: 0.01 }); b.col(x, 1.5, 4, 0.15, 1.5, 26); }
  for (const s of [-1, 1]) { b.box(M.brick, s * 4.2, 1.6, fz, 1.0, 3.2, 1.0); b.tsph(gold, s * 4.2, 3.45, fz, 0.35, { metal: 1, rough: 0.2 }); b.light(s * 4.2, 3.9, fz + 0.6, 0xffd890, 6, 10); }
  site.gate = { p: b.wp(0, 0, fz), w: 7.2 };
  b.col(0, 1.5, fz + 0.05, 3.5, 1.5, 0.12, 0, { type: 'gate' });
  b.mark('gate', 0, 0, fz);
  // building
  // plinth: a base under the floor slab plus a brick ledge around it (no face shared with the floor)
  b.box(M.brick, 0, (FYm - 0.2) / 2, 0, W, FYm - 0.2, D, {});
  for (const s of [-1, 1]) {
    b.box(M.brick, 0, FYm / 2, s * (D / 2 + 0.15), W + 0.6, FYm, 0.3, {});
    b.box(M.brick, s * (W / 2 + 0.15), FYm / 2, 0, 0.3, FYm, D, {});
  }
  b.floor(M.checker, -W / 2, -D / 2, W / 2, D / 2, FYm);
  // front steps (end at the ledge instead of overlapping it)
  for (let i = 0; i < 3; i++) { const z0 = D / 2 + 0.3, z1 = D / 2 + 2.0 - i * 0.4; b.box(M.concrete, 0, 0.1 + i * 0.1, (z0 + z1) / 2, 8 - i * 0.6, 0.2 + i * 0.2, z1 - z0, {}); }
  // back steps up to the service door
  for (let i = 0; i < 3; i++) { const z0 = -D / 2 - 0.3, z1 = -D / 2 - 1.5 + i * 0.4; b.box(M.concrete, -14, 0.1 + i * 0.1, (z0 + z1) / 2, 2.2 - i * 0.2, 0.2 + i * 0.2, z0 - z1, {}); }
  const fw = (at) => ({ at, w: 1.6, y: 0.9, h: 2.6, kind: 'window', outSign: 1, alarm: true, shutters: 0x2a4a3a });
  b.wallX(D / 2, -W / 2 - t / 2, W / 2 + t / 2, FYm, H, t, ext, inn, [{ at: 0, w: 2.2, y: 0, h: 3.2, kind: 'door', color: 0x5a2a1a, locked: true, swing: 1, id: 'mansion:front', style: 'front', alarm: true }, fw(-15), fw(-10), fw(-5), fw(5), fw(10), fw(15)]);
  b.wallX(-D / 2, -W / 2 - t / 2, W / 2 + t / 2, FYm, H, t, inn2, ext, [{ at: -14, w: 1.2, y: 0, h: 2.3, kind: 'door', color: 0x6a7a8a, locked: true, swing: -1, id: 'mansion:back', style: 'metal' }]);
  b.wallZ(-W / 2, -D / 2 + t / 2, D / 2 - t / 2, FYm, H, t, inn, ext, [{ at: 4, w: 1.6, y: 0.9, h: 2.6, kind: 'window', outSign: -1, alarm: true }]);
  b.wallZ(W / 2, -D / 2 + t / 2, D / 2 - t / 2, FYm, H, t, ext, inn, [{ at: 4, w: 1.6, y: 0.9, h: 2.6, kind: 'window', outSign: 1, alarm: true }]);
  // fake second floor facade
  b.box(ext, 0, FYm + H + 2.2, D / 2 - 0.1, W + 0.4, 4.4, 0.4, { collide: false });
  for (const x of [-15, -10, -5, 0, 5, 10, 15]) b.windowAt('x', D / 2 + 0.05, x, FYm + H + 1.0, 1.4, 2.2, 0.3, { outSign: 1, glow: 0xffd890, glass: false, shutters: 0x2a4a3a });
  b.box(ext, 0, FYm + H + 2.2, -D / 2 + 0.1, W + 0.4, 4.4, 0.4, { collide: false });
  b.box(ext, -W / 2 + 0.1, FYm + H + 2.2, 0, 0.4, 4.4, D, { collide: false });
  b.box(ext, W / 2 - 0.1, FYm + H + 2.2, 0, 0.4, 4.4, D, { collide: false });
  b.ceiling(M.plaster('#f4ecd8'), -W / 2, -D / 2, W / 2, D / 2, FYm + H);
  b.roof('x', -W / 2 - 0.3, -D / 2 - 0.3, W / 2 + 0.3, D / 2 + 0.3, FYm + H + 4.4, 3.6, 0.7, M.shingles(0x2a3a5a), ext, 0xf0e6d6);
  // golden dome: the long-term goal visible from the whole town
  b.tsph(gold, 0, FYm + H + 8.2, 2, 3.2, { half: true, metal: 1, rough: 0.18, ws: 32, hs: 16 });
  b.tcyl(gold, 0, FYm + H + 11.8, 2, 0.08, 0.2, 1.4, { metal: 1, rough: 0.2 });
  b.tsph(gold, 0, FYm + H + 12.7, 2, 0.4, { metal: 1, rough: 0.15, emit: 0.3 });
  b.tcyl(0xf0e6d6, 0, FYm + H + 7.6, 2, 3.4, 3.4, 1.2, { seg: 32 });
  b.light(0, FYm + H + 6, 8, 0xffd27a, 30, 26, { prio: 3 });
  // columns + pediment
  for (const x of [-6, -3, 3, 6]) { b.tcyl(0xf4efe6, x, FYm + H / 2 + 0.6, D / 2 + 0.7, 0.32, 0.36, H + 1.2, { seg: 20, collide: true }); b.tbox(0xf4efe6, x, FYm + H + 1.3, D / 2 + 0.7, 0.9, 0.25, 0.9, { r: 0.03 }); }
  b.tbox(0xf4efe6, 0, FYm + H + 1.55, D / 2 + 0.7, 14, 0.4, 1.8, { r: 0.05 });
  F.bigSign(b, 'D.P.', 0, FYm + H + 2.6, D / 2 + 0.3, 0, { w: 4, tw: 512, th: 256, size: 200, color: '#ffe8a0', glow: '#ffb020', li: 6, ld: 12 });
  // garden: fountain, hedges, statues
  b.tcyl(0xe8e0d0, 0, 0.3, 21, 3.2, 3.4, 0.6, { seg: 32, collide: true });
  b.tcyl(0x3a9ad8, 0, 0.58, 21, 2.9, 2.9, 0.05, { seg: 32, emit: 0.35, rough: 0.05 });
  b.tcyl(0xe8e0d0, 0, 1.4, 21, 0.3, 0.4, 2.0, { seg: 16 });
  b.tsph(gold, 0, 2.7, 21, 0.6, { metal: 1, rough: 0.2 });
  b.light(0, 1.2, 21, 0x5fc8ff, 6, 9);
  for (const s of [-1, 1]) { F.hedge(b, s * 14, 22, 18); F.hedge(b, s * 14, 16, 18); for (const z of [14, 24]) F.tree(b, s * 30, z, { s: 1.2 }); F.streetLamp(b, s * 5, 10, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
  // ---- interior ----
  // grand hall center x -8..8 ; side rooms: west gallery (x -20..-8), east vault (8..20) ; throne room at back (z -13..-4) center
  b.wallZ(-8, -D / 2 + t / 2, D / 2 - t / 2, FYm, H, 0.25, inn, inn2, [{ at: 6, w: 2.0, y: 0, h: 3.0, kind: 'door', door: false }]);
  b.wallZ(8, -D / 2 + t / 2, D / 2 - t / 2, FYm, H, 0.25, inn2, inn, [{ at: 6, w: 1.3, y: 0, h: 2.4, kind: 'door', color: 0x4a4a52, locked: true, swing: 1, id: 'mansion:vault', style: 'metal' }]);
  b.wallX(-3, -8, 8, FYm, H, 0.25, inn, inn2, [{ at: 0, w: 2.4, y: 0, h: 3.0, kind: 'door', color: 0x6a2a1a, locked: true, swing: -1, id: 'mansion:throne', style: 'front' }]);
  // hall
  b.tbox(0xb01a2a, 0, FYm + 0.01, 3, 2.6, 0.02, 12, { r: 0.004, noShadow: true });
  b.tbox(gold, 0, FYm + 0.005, 3, 2.75, 0.01, 12.1, { r: 0.002, noShadow: true, metal: 1 });
  F.ceilingLamp(b, 0, 4.5, FYm + H, { kind: 'chandelier', intensity: 10, dist: 14 });
  for (const s of [-1, 1]) {
    for (const z of [0, 5, 10]) b.tcyl(0xf4efe6, s * 6.2, FYm + H / 2, z, 0.28, 0.32, H, { seg: 18, collide: true });
    lootSpot(site, b, 'bust', s * 6.9, FYm, 2.5, s * -Math.PI / 2);
    lootSpot(site, b, 'vase', s * 6.9, FYm, 7.5);
    F.painting(b, s * 7.85, FYm + 2.3, 2.5, s * -Math.PI / 2, { art: s > 0 ? 4 : 1, w: 1.2, h: 0.9 });
  }
  lootSpot(site, b, 'clock', -7.4, FYm, 11.8, Math.PI / 2);
  // banquet table on the west side of the hall, lounge corner on the east side (the carpet to the throne door stays clear)
  F.table(b, -4.6, 1.0, Math.PI / 2, { w: 2.4, d: 0.9, h: 0.8, color: 0x5a2a1a, cloth: 0xf8f0e0 });
  for (const z of [0.4, 1.6]) { F.chair(b, -5.35, z, Math.PI / 2, { color: 0x5a2a1a, seat: 0xb01a2a }); F.chair(b, -3.85, z, -Math.PI / 2, { color: 0x5a2a1a, seat: 0xb01a2a }); }
  lootSpot(site, b, 'champagne', -4.5, FYm + 0.82, 0.3);
  lootSpot(site, b, 'cake', -4.65, FYm + 0.82, 1.5);
  F.couchStatic(b, 4.4, -0.6, 0, { color: 0xb01a2a, w: 1.0 });
  F.couchStatic(b, 4.4, 2.4, Math.PI, { color: 0xb01a2a, w: 1.0 });
  F.table(b, 4.4, 0.9, 0, { round: true, w: 0.8, h: 0.6, color: 0x5a2a1a });
  F.rug(b, 4.4, 0.9, Math.PI / 2, { w: 4.0, d: 2.2, color: 0x1a2a4a, c2: 0xc89a3a });
  for (const s of [-1, 1]) F.plant(b, s * 2.2, -2.5, 0, { s: 1.3, pot: 0xc89a3a });
  // gallery (west)
  for (const z of [-9, -3, 3, 9]) { lootSpot(site, b, 'painting', -19.6, FYm + 1.4, z, Math.PI / 2); b.tbox(0x5a2a1a, -19.4, FYm + 1.0, z, 0.5, 0.06, 1.0, { r: 0.01, collide: true }); }
  for (const [x, z] of [[-14, -6], [-14, 6]]) { b.tbox(0xf4efe6, x, FYm + 0.5, z, 1.0, 1.0, 1.0, { r: 0.04, collide: true }); lootSpot(site, b, z < 0 ? 'globe' : 'bust', x, FYm + 1.0, z, Math.PI / 2); }
  lootSpot(site, b, 'guitar', -12, FYm, 11.8);
  lootSpot(site, b, 'jewelry', -14, FYm + 1.0, 0);
  b.tbox(0xf4efe6, -14, FYm + 0.5, 0, 0.8, 1.0, 0.8, { r: 0.04, collide: true });
  F.ceilingLamp(b, -14, 0, FYm + H, { kind: 'chandelier', intensity: 8 });
  site.lasers.push({ a: b.wp(-19.8, FYm + 0.5, -6), b: b.wp(-8.2, FYm + 0.5, -6) }, { a: b.wp(-19.8, FYm + 1.1, 6.5), b: b.wp(-8.2, FYm + 1.1, 6.5) });
  // vault (east)
  b.box(M.metal, 14, FYm + 0.01, 0, 11.6, 0.02, D - 0.6, { collide: false });
  for (let i = 0; i < 4; i++) lootSpot(site, b, 'goldbar', 12 + (i % 2) * 0.5, FYm + 0.82 + Math.floor(i / 2) * 0.09, -8 + (i % 2) * 0.2);
  F.table(b, 12.2, -8, 0, { w: 1.6, d: 0.8, h: 0.8, color: 0x4a4a52 });
  for (const z of [-4, 0, 4]) lootSpot(site, b, 'moneybag', 18.6, FYm, z);
  lootSpot(site, b, 'safe', 18.8, FYm, -10.8, -Math.PI / 2);
  lootSpot(site, b, 'goldgnome', 10, FYm, -10.6);
  F.ceilingLamp(b, 14, 0, FYm + H, { kind: 'tube', intensity: 7 });
  site.lasers.push({ a: b.wp(8.3, FYm + 0.3, 4), b: b.wp(19.8, FYm + 0.3, 4) }, { a: b.wp(8.3, FYm + 0.9, -2), b: b.wp(19.8, FYm + 0.9, -2) });
  // throne room (center back)
  b.tbox(0xb01a2a, 0, FYm + 0.01, -8.5, 3.0, 0.02, 8, { r: 0.004, noShadow: true });
  b.tbox(gold, 0, FYm + 0.2, -11.8, 4, 0.4, 2, { r: 0.05, metal: 1, rough: 0.25, collide: true });
  site.throne = b.wp(0, FYm + 0.4, -11.8);
  lootSpot(site, b, 'bigchair', 0, FYm + 0.4, -11.8, 0);
  for (const s of [-1, 1]) { b.tbox(0xb01a2a, s * 3, FYm + H / 2, -12.7, 1.2, H - 0.4, 0.06, { r: 0.02 }); lootSpot(site, b, 'trophy', s * 2.6, FYm + 0.4, -11.4); }
  F.ceilingLamp(b, 0, -9, FYm + H, { kind: 'chandelier', intensity: 9, lightColor: 0xffd27a });
  site.lasers.push({ a: b.wp(-7.8, FYm + 0.45, -6.5), b: b.wp(7.8, FYm + 0.45, -6.5) }, { a: b.wp(-7.8, FYm + 1.25, -9), b: b.wp(7.8, FYm + 1.25, -9) });
  site.guards.push(
    { look: 'guard', route: [b.wp(-3, FYm, 11), b.wp(-3, FYm, -1.5), b.wp(3, FYm, -1.5), b.wp(3, FYm, 11)] },
    { look: 'guard2', route: [b.wp(-18, FYm, 10), b.wp(-18, FYm, -10), b.wp(-10, FYm, -10), b.wp(-10, FYm, 10)] },
    { look: 'guard', route: [b.wp(10, FYm, 10), b.wp(18, FYm, 10), b.wp(18, FYm, -10), b.wp(10, FYm, -10)] },
    { look: 'guard2', route: [b.wp(-20, 0, 18), b.wp(20, 0, 18), b.wp(20, 0, -16), b.wp(-20, 0, -16)] },
  );
  site.cams.push({ p: b.wp(-7.6, FYm + H - 0.4, 12.4), yaw: b.RY - Math.PI * 0.8, sweep: 0.6 }, { p: b.wp(7.6, FYm + H - 0.4, -12.4), yaw: b.RY + Math.PI * 0.2, sweep: 0.6 }, { p: b.wp(-7.6, FYm + H - 0.4, -4), yaw: b.RY - Math.PI * 0.35, sweep: 0.5 });
  site.center = b.wp(0, 1, 0); site.entry = b.wp(0, 0.6, 16);
  b.mark('truck', 0, 0, 36, Math.PI / 2);
  b.pop(); finish(b, 'mansion'); site.truckSpot = b.marks.truck;
}

// ---------------- The garage hideout ----------------
function buildGarage({ phys, M, sites, finish, Builder }) {
  const site = (sites.garage = newSite('garage', 'The Hideout', 'home', { radius: 12 }));
  const b = new Builder(phys, 'garage');
  b.push(GARAGE.x, 0, GARAGE.z, Math.PI);
  const W = 22, D = 22, H = 4.4, t = 0.35, gy = 0.05;
  b.floor(M.checkerBW, -W / 2, -D / 2, W / 2, D / 2, gy);
  b.wallX(D / 2, -W / 2 - t / 2, W / 2 + t / 2, gy, H, t, M.brick, M.brickDark, [{ at: 0, w: 7.6, y: 0, h: 3.6, kind: 'door', door: false, frame: 0xf2c24a }, { at: -8, w: 2.2, y: 1.4, h: 1.4, kind: 'window', outSign: 1 }, { at: 8, w: 2.2, y: 1.4, h: 1.4, kind: 'window', outSign: 1 }]);
  b.wallX(-D / 2, -W / 2 - t / 2, W / 2 + t / 2, gy, H, t, M.brickDark, M.brick, []);
  b.wallZ(-W / 2, -D / 2 + t / 2, D / 2 - t / 2, gy, H, t, M.brickDark, M.brick, []);
  b.wallZ(W / 2, -D / 2 + t / 2, D / 2 - t / 2, gy, H, t, M.brick, M.brickDark, []);
  b.ceiling(M.metal, -W / 2, -D / 2, W / 2, D / 2, gy + H);
  b.flatRoof(M.concrete, -W / 2 - t / 2, -D / 2 - t / 2, W / 2 + t / 2, D / 2 + t / 2, gy + H, 0.6, M.brick);
  // rolled-up door + stripes
  b.tbox(0x8a8a92, 0, gy + 3.85, D / 2 + 0.1, 7.8, 0.5, 0.5, { r: 0.2, metal: 0.6, rough: 0.4 });
  for (let i = 0; i < 9; i++) b.tbox(i % 2 ? 0x1a1a1a : 0xf2c24a, -3.7 + i * (7.4 / 8), gy + 0.01, D / 2 - 0.2, 0.5, 0.012, 0.3, { r: 0, noShadow: true, rz: 0 });
  F.bigSign(b, 'CROOKED CREW', 0, gy + H + 1.0, D / 2 + 0.25, 0, { w: 8, glow: '#ffb020', color: '#fff4d0', back: 0x1a1a1a, size: 140, li: 6, ld: 10 });
  // drop zone (painted)
  const dz = { x0: -4.2, x1: 4.2, z0: 0.5, z1: 9.5 };
  for (let i = 0; i < 18; i++) {
    const c = i % 2 ? 0x1a1a1a : 0xf2c24a;
    b.tbox(c, dz.x0 + 0.1, gy + 0.008, dz.z0 + (i + 0.5) * 0.5, 0.2, 0.01, 0.5, { r: 0, noShadow: true });
    b.tbox(c, dz.x1 - 0.1, gy + 0.008, dz.z0 + (i + 0.5) * 0.5, 0.2, 0.01, 0.5, { r: 0, noShadow: true });
  }
  for (let i = 0; i < 17; i++) { const c = i % 2 ? 0x1a1a1a : 0xf2c24a; b.tbox(c, dz.x0 + (i + 0.5) * 0.494, gy + 0.008, dz.z0 + 0.1, 0.494, 0.01, 0.2, { r: 0, noShadow: true }); b.tbox(c, dz.x0 + (i + 0.5) * 0.494, gy + 0.008, dz.z1 - 0.1, 0.494, 0.01, 0.2, { r: 0, noShadow: true }); }
  site.drop = { a: b.wp(dz.x0, 0, dz.z0), b: b.wp(dz.x1, 0, dz.z1) };
  // stations
  const st = (site.stations = {});
  // lineup corkboard (left wall, x=-W/2)
  b.push(-W / 2 + t / 2 + 0.05, gy, 0, Math.PI / 2);
  b.tbox(0x6a4a2a, 0, 1.8, 0, 4.2, 2.2, 0.08, { r: 0.03 });
  b.tbox(0xc89a6a, 0, 1.8, 0.05, 3.9, 1.9, 0.04, { r: 0.01 });
  b.tbox(0x3a2a1a, 0, 3.15, 0.1, 4.2, 0.3, 0.12, { r: 0.03 });
  for (let i = 0; i <= 10; i++) b.tbox(0x2a2a2a, -2 + i * 0.4, 1.2, 0.08, 0.02, 0.012, 0.01, { r: 0, noShadow: true });
  b.pop();
  st.lineup = { p: b.wp(-W / 2 + 0.9, gy, 0), look: b.wp(-W / 2, 1.8, 0), label: 'Crew Lineup', key: 'lineup' };
  site.lineupBoard = { p: b.wp(-W / 2 + t / 2 + 0.12, gy + 1.8, 0), ry: b.RY + Math.PI / 2 };
  // debt board / takeover poster (back wall)
  b.push(0, gy, -D / 2 + t / 2 + 0.05, 0);
  b.tbox(0x2a2a2a, 0, 2.1, 0, 3.6, 2.4, 0.08, { r: 0.03 });
  b.pop();
  site.debtBoard = { p: b.wp(0, gy + 2.1, -D / 2 + t / 2 + 0.11), ry: b.RY };
  st.debt = { p: b.wp(0, gy, -D / 2 + 1.2), look: b.wp(0, 2.1, -D / 2), label: 'The Takeover', key: 'debt' };
  // pay phone (back wall right)
  b.push(5.2, gy, -D / 2 + t / 2 + 0.05, 0);
  b.tbox(0x2a5aa8, 0, 1.45, 0.12, 0.5, 0.8, 0.24, { r: 0.05, metal: 0.4, rough: 0.35 });
  b.tbox(0x1a1a1a, 0, 1.52, 0.26, 0.12, 0.42, 0.08, { r: 0.04 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.tbox(0xe8e8e8, -0.08 + j * 0.06, 1.3 + i * 0.06, 0.245, 0.04, 0.04, 0.02, { r: 0.008 });
  b.tbox(0xf2c24a, 0, 1.95, 0.12, 0.6, 0.18, 0.2, { r: 0.04, emit: 0.6 });
  b.pop();
  site.phone = b.wp(5.2, gy + 1.5, -D / 2 + 0.4);
  st.phone = { p: b.wp(5.2, gy, -D / 2 + 1.2), look: site.phone, label: 'Call the Boss', key: 'phone' };
  // workbench (right wall)
  b.push(W / 2 - t / 2 - 0.45, gy, -4, -Math.PI / 2);
  b.tbox(0x8a5a36, 0, 0.9, 0, 3.6, 0.1, 0.9, { r: 0.02, collide: true });
  for (const s of [-1, 1]) b.tbox(0x5a3a20, s * 1.7, 0.45, 0, 0.1, 0.9, 0.85, { r: 0.01 });
  b.tbox(0x5a6a7a, 0, 2.0, -0.42, 3.6, 1.6, 0.04, { r: 0.01 });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) b.tsph(0x2a2a2a, -1.6 + i * 0.4, 1.4 + j * 0.38, -0.39, 0.015);
  for (const [x, y, c, w, h] of [[-1.2, 2.2, 0xd63031, 0.06, 0.5], [-0.6, 2.1, 0x8a8a92, 0.04, 0.6], [0, 2.3, 0xf2c24a, 0.3, 0.08], [0.6, 2.0, 0x2a8ad8, 0.08, 0.45], [1.2, 2.2, 0x8a8a92, 0.25, 0.25]]) b.tbox(c, x, y, -0.36, w, h, 0.04, { r: 0.01, metal: 0.4 });
  b.tbox(0xd63031, -1.2, 1.12, 0.05, 0.5, 0.36, 0.3, { r: 0.03, metal: 0.3 });
  b.tbox(0x3a3a3a, 0.8, 1.0, 0.1, 0.3, 0.1, 0.2, { r: 0.02, metal: 0.6 });
  b.pop();
  st.bench = { p: b.wp(W / 2 - 1.6, gy, -4), look: b.wp(W / 2, 1.2, -4), label: 'Truck Upgrades', key: 'bench' };
  // wardrobe rack (back left)
  b.push(-6.5, gy, -D / 2 + 1.0, 0);
  for (const s of [-1, 1]) b.tcyl(0xc8ccd0, s * 1.2, 0.9, 0, 0.025, 0.025, 1.8, { metal: 1, rough: 0.2 });
  b.tcyl(0xc8ccd0, 0, 1.78, 0, 0.02, 0.02, 2.4, { rz: Math.PI / 2, metal: 1 });
  for (let i = 0; i < 7; i++) b.tbox([0xff5fa8, 0x5fe0ff, 0xffd35f, 0x8aff7a, 0xa58cff, 0xff8a3a, 0xffffff][i], -1.0 + i * 0.33, 1.35, 0, 0.3, 0.75, 0.08, { r: 0.04 });
  b.pop();
  st.wardrobe = { p: b.wp(-6.5, gy, -D / 2 + 2.2), look: b.wp(-6.5, 1.3, -D / 2 + 1), label: "'80s Wardrobe", key: 'wardrobe' };
  // lounge corner (back right), dartboard, weights, fridge, tv
  F.couchStatic(b, 7.2, -2.2 + 5.6, -Math.PI / 2, { color: 0x8a3a3a, w: 2.2 });
  F.coffeeTable(b, 5.6, 3.4, Math.PI / 2, { color: 0x6a4a2a });
  site.payTable = b.wp(5.6, gy + 0.4, 3.4);
  F.tvStand(b, 3.0, 3.4, Math.PI / 2);
  b.tbox(0x1a1a1a, 3.0, gy + 0.8, 3.4, 0.5, 0.6, 0.7, { r: 0.04 });
  b.tbox(0x5fe0ff, 3.26, gy + 0.82, 3.4, 0.01, 0.46, 0.56, { r: 0, emit: 0.7, noShadow: true });
  b.push(W / 2 - t / 2 - 0.05, gy, 7.5, -Math.PI / 2);
  b.tcyl(0x1a1a1a, 0, 1.7, 0.03, 0.26, 0.26, 0.04, { rx: Math.PI / 2, seg: 24 });
  for (let i = 0; i < 4; i++) b.tcyl([0xd63031, 0xf4f0e6, 0x27ae60, 0xd63031][i], 0, 1.7, 0.055, 0.22 - i * 0.055, 0.22 - i * 0.055, 0.012, { rx: Math.PI / 2, seg: 24 });
  b.pop();
  b.push(-8, gy, 6, 0.4);
  b.tbox(0x2a2a2a, 0, 0.4, 0, 0.4, 0.08, 1.3, { r: 0.03, collide: true });
  for (const s of [-1, 1]) b.tbox(0x8a8a92, s * 0.2, 0.2, 0.5, 0.04, 0.4, 0.04, { r: 0.01, metal: 0.8 });
  b.tcyl(0xc8ccd0, 0, 0.95, -0.4, 0.02, 0.02, 1.6, { rz: Math.PI / 2, metal: 1 });
  for (const s of [-1, 1]) b.tcyl(0x1a1a1a, s * 0.7, 0.95, -0.4, 0.2, 0.2, 0.08, { rz: Math.PI / 2, seg: 18 });
  b.pop();
  for (let i = 0; i < 3; i++) b.tcyl(0x1a1a1a, -9.5, gy + 0.15 + i * 0.3, -2 + (i % 2) * 0.1, 0.42, 0.42, 0.28, { seg: 20, rough: 0.8 });
  b.col(-9.5, gy + 0.45, -2, 0.45, 0.45, 0.45);
  for (let i = 0; i < 2; i++) b.tcyl([0x2a6ab0, 0xd63031][i], -9.4 + i * 0.7, gy + 0.45, -4.2, 0.3, 0.3, 0.9, { seg: 16, metal: 0.4, rough: 0.4, collide: true });
  F.arcade(b, -9.8, 8.5, Math.PI / 2, { color: 0xff5fa8 });
  // string lights
  for (let i = 0; i < 24; i++) { const x = -10 + i * (20 / 23); b.tsph([0xff5fa8, 0xffd35f, 0x5fe0ff, 0x8aff7a][i % 4], x, gy + H - 0.4 - Math.sin((i / 23) * Math.PI) * 0.5, -1, 0.05, { emit: 2.5, noShadow: true }); }
  for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) F.ceilingLamp(b, x, z, gy + H, { kind: 'pendant', shade: 0x2a2a2a, intensity: 9, dist: 12, lightColor: 0xffd0a0 });
  b.light(0, 2, 10.5, 0xffb020, 5, 8);
  site.center = b.wp(0, 1, 0);
  b.mark('truckPark', 0, 0, 5.5, Math.PI);
  b.mark('spawn', 0, gy, -3, Math.PI);
  site.idleSpots = [b.wp(6.8, gy, 2.4), b.wp(6.8, gy, 4.4), b.wp(-7.5, gy, 5.2), b.wp(-9, gy, 7.5), b.wp(2, gy, -6), b.wp(-3, gy, -7), b.wp(8.5, gy, -8), b.wp(-5, gy, -2)];
  site.truckSpot = b.marks.truckPark;
  b.pop(); finish(b, 'garage');
  site.spawn = b.marks.spawn;
}

// ---------------- Boss office (cutscene set, far away) ----------------
function buildOffice({ phys, M, sites, finish, Builder }) {
  const site = (sites.office = newSite('office', "Don Pudding's Office", 'office'));
  const b = new Builder(phys, 'office');
  b.push(OFFICE.x, 0, OFFICE.z, 0);
  const W = 10, D = 9, H = 3.4;
  const pap = M.paper('#3a1a2a', '#8a5a3a', 'diamond');
  b.floor(M.carpet, -W / 2, -D / 2, W / 2, D / 2, 0.1);
  b.wallX(D / 2, -W / 2, W / 2, 0.1, H, 0.3, null, pap, []);
  b.wallX(-D / 2, -W / 2, W / 2, 0.1, H, 0.3, pap, null, [{ at: 2.5, w: 2.2, y: 0.9, h: 1.6, kind: 'window', glass: false, outSign: -1 }]);
  b.wallZ(-W / 2, -D / 2, D / 2, 0.1, H, 0.3, pap, null, []);
  b.wallZ(W / 2, -D / 2, D / 2, 0.1, H, 0.3, null, pap, []);
  b.ceiling(M.woodDark, -W / 2, -D / 2, W / 2, D / 2, 0.1 + H);
  // night city outside window
  b.tbox(0x0a0a20, 2.5, 1.7, -D / 2 - 0.6, 3, 2.2, 0.05, { r: 0, emit: 0.2 });
  for (let i = 0; i < 30; i++) b.tbox([0xffd35f, 0xff5fa8, 0x5fe0ff][i % 3], 1.2 + (i * 0.37) % 2.6, 1.0 + ((i * 0.53) % 1.4), -D / 2 - 0.55, 0.06, 0.08, 0.01, { r: 0, emit: 2, noShadow: true });
  for (let i = 0; i < 8; i++) b.tbox(0xc8b890, 2.5, 1.0 + i * 0.2, -D / 2 + 0.2, 2.2, 0.03, 0.08, { r: 0.005, rx: 0.6 });
  F.desk(b, 0, -1.4, 0, { w: 2.4, color: 0x4a2414, lamp: true, papers: true });
  b.tbox(0x7a1a3a, 0, 0.55, -2.6, 0.9, 0.12, 0.8, { r: 0.06 });
  b.tbox(0x7a1a3a, 0, 1.2, -3.0, 0.95, 1.4, 0.2, { r: 0.1 });
  b.tsph(0xf3c33f, -0.4, 1.95, -3.0, 0.07, { metal: 1 }); b.tsph(0xf3c33f, 0.4, 1.95, -3.0, 0.07, { metal: 1 });
  site.bossSeat = { p: b.wp(0, 0.1, -2.55), ry: b.RY };
  for (let i = 0; i < 3; i++) b.tcyl(0xf3c33f, -1.0 + i * 0.25, 0.86, -1.6, 0.05, 0.06, 0.18, { metal: 1, rough: 0.2 });
  b.tcyl(0xe8f0ff, 0.8, 0.86, -1.7, 0.09, 0.09, 0.2, { rough: 0.05, metal: 0.2 });
  for (let i = 0; i < 6; i++) b.tsph([0xff5fa8, 0x5fe0ff, 0xffd35f][i % 3], 0.75 + (i % 3) * 0.05, 0.98, -1.7 + Math.floor(i / 3) * 0.05, 0.04);
  F.bookshelf(b, -4.6, -1, Math.PI / 2, { w: 2.4, h: 2.4 });
  F.plant(b, 4.4, -3.8, 0, { s: 1.4 });
  F.painting(b, -2.0, 2.2, -D / 2 + 0.16, 0, { art: 1, w: 1.0, h: 1.2 });
  // fish tank
  b.tbox(0x2a2a2a, 4.3, 0.45, 1.5, 0.6, 0.9, 1.6, { r: 0.02 });
  b.tbox(0x3ab0ff, 4.3, 1.25, 1.5, 0.55, 0.7, 1.5, { r: 0.02, emit: 0.7, rough: 0.05 });
  for (let i = 0; i < 4; i++) b.tsph(0xff8a3a, 4.3, 1.1 + i * 0.12, 1.1 + i * 0.25, 0.05, { sz: 1.8, emit: 0.4 });
  b.light(4.0, 1.3, 1.5, 0x3ab0ff, 3, 5);
  F.ceilingLamp(b, 0, 0, 0.1 + H, { kind: 'chandelier', intensity: 6 });
  F.rug(b, 0, 0.5, 0, { w: 3.6, d: 2.6, color: 0x5a1a2a, c2: 0xf3c33f });
  site.cam = { p: b.wp(0.6, 1.55, 1.6), look: b.wp(0, 1.25, -2.6) };
  site.center = b.wp(0, 1, 0);
  b.pop(); finish(b, 'office');
}
