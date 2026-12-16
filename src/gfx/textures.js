// Procedural canvas textures + normal maps (no image downloads needed)
import * as THREE from 'three';

let anisotropy = 4;
export function setAnisotropy(a) { anisotropy = a; }
const cache = {};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function noiseFill(ctx, w, h, base, amt, r, scale = 1) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amt;
    d[i] = Math.max(0, Math.min(255, d[i] + n * scale));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * scale));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * scale));
  }
  ctx.putImageData(img, 0, 0);
}
// height canvas -> normal map canvas
function normalFrom(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
    const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255;
    img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
    img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return out;
}
function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const GEN = {
  asphalt() {
    const w = 512, c = canvas(w, w), x = c.getContext('2d'), r = rnd(7);
    x.fillStyle = '#3a3a44'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '20,20,26' : '90,90,100'},${0.15 + r() * 0.3})`; x.fillRect(r() * w, r() * w, 1 + r() * 3, 1 + r() * 3); }
    x.strokeStyle = 'rgba(20,20,24,0.5)'; x.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { x.beginPath(); let px = r() * w, py = r() * w; x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(30,30,36,0.35)'; x.beginPath(); x.ellipse(r() * w, r() * w, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); x.fill(); }
    noiseFill(x, w, w, 0, 26, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.drawImage(c, 0, 0);
    return { map: tex(c), normalMap: tex(normalFrom(h, 3), false), roughness: 0.85 };
  },
  sidewalk() {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(3);
    x.fillStyle = '#8a8a96'; x.fillRect(0, 0, w, w);
    noiseFill(x, w, w, 0, 30, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#fff'; hx.fillRect(0, 0, w, w);
    x.strokeStyle = 'rgba(40,40,50,0.7)'; hx.strokeStyle = '#000'; x.lineWidth = hx.lineWidth = 3;
    for (const ctx of [x, hx]) { ctx.strokeRect(1.5, 1.5, w - 3, w - 3); ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, w); ctx.moveTo(0, w / 2); ctx.lineTo(w, w / 2); ctx.stroke(); }
    return { map: tex(c), normalMap: tex(normalFrom(h, 2), false), roughness: 0.9 };
  },
  grass() {
    const w = 512, c = canvas(w, w), x = c.getContext('2d'), r = rnd(11);
    x.fillStyle = '#2d5a32'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const g = 60 + r() * 70; x.strokeStyle = `rgba(${g * 0.5},${g},${g * 0.45},0.5)`; x.lineWidth = 1; x.beginPath(); const px = r() * w, py = r() * w; x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 3 - r() * 5); x.stroke(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(20,50,25,0.25)`; x.beginPath(); x.arc(r() * w, r() * w, 10 + r() * 40, 0, 7); x.fill(); }
    const h = canvas(w, w); h.getContext('2d').drawImage(c, 0, 0);
    return { map: tex(c), normalMap: tex(normalFrom(h, 2.5), false), roughness: 0.95 };
  },
  siding() {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(5);
    const h = canvas(w, w), hx = h.getContext('2d');
    const n = 8;
    for (let i = 0; i < n; i++) {
      const y0 = (i * w) / n, bh = w / n;
      const g = x.createLinearGradient(0, y0, 0, y0 + bh);
      g.addColorStop(0, '#d8d8d8'); g.addColorStop(0.85, '#f4f4f4'); g.addColorStop(1, '#9a9a9a');
      x.fillStyle = g; x.fillRect(0, y0, w, bh);
      const hg = hx.createLinearGradient(0, y0, 0, y0 + bh);
      hg.addColorStop(0, '#202020'); hg.addColorStop(0.9, '#ffffff'); hg.addColorStop(1, '#000000');
      hx.fillStyle = hg; hx.fillRect(0, y0, w, bh);
    }
    noiseFill(x, w, w, 0, 10, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 3.5), false), roughness: 0.7 };
  },
  brick() {
    const w = 512, c = canvas(w, w), x = c.getContext('2d'), r = rnd(9);
    const h = canvas(w, w), hx = h.getContext('2d');
    x.fillStyle = '#c8c0b8'; x.fillRect(0, 0, w, w); hx.fillStyle = '#000'; hx.fillRect(0, 0, w, w);
    const rows = 16, bw = w / 4, bh = w / rows;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 5; i++) {
      const ox = (j & 1) * bw * 0.5 + i * bw;
      const t = 0.8 + r() * 0.35;
      x.fillStyle = `rgb(${150 * t},${62 * t},${48 * t})`;
      x.fillRect(ox + 3, j * bh + 3, bw - 6, bh - 6);
      hx.fillStyle = `rgb(${200 + r() * 55},${200},${200})`; hx.fillRect(ox + 3, j * bh + 3, bw - 6, bh - 6);
    }
    noiseFill(x, w, w, 0, 22, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 2.2), false), roughness: 0.9 };
  },
  shingles() {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(13);
    const h = canvas(w, w), hx = h.getContext('2d');
    const rows = 8, sw = w / 6;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 7; i++) {
      const ox = i * sw + (j & 1) * sw * 0.5, oy = j * (w / rows);
      const t = 0.75 + r() * 0.4;
      x.fillStyle = `rgb(${120 * t},${120 * t},${130 * t})`; x.fillRect(ox + 1, oy, sw - 2, w / rows);
      const g = hx.createLinearGradient(0, oy, 0, oy + w / rows); g.addColorStop(0, '#111'); g.addColorStop(1, '#eee');
      hx.fillStyle = g; hx.fillRect(ox + 1, oy, sw - 2, w / rows);
    }
    noiseFill(x, w, w, 0, 14, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 3), false), roughness: 0.85 };
  },
  woodfloor() {
    const w = 512, c = canvas(w, w), x = c.getContext('2d'), r = rnd(17);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#fff'; hx.fillRect(0, 0, w, w);
    const planks = 8, pw = w / planks;
    for (let i = 0; i < planks; i++) {
      let y = -r() * w;
      while (y < w) {
        const L = 120 + r() * 200, t = 0.8 + r() * 0.3;
        x.fillStyle = `rgb(${168 * t},${108 * t},${62 * t})`; x.fillRect(i * pw, y, pw, L);
        for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(80,45,20,${0.1 + r() * 0.15})`; x.beginPath(); const gx = i * pw + r() * pw; x.moveTo(gx, y); x.bezierCurveTo(gx + (r() - 0.5) * 8, y + L / 3, gx + (r() - 0.5) * 8, y + L * 0.6, gx + (r() - 0.5) * 6, y + L); x.stroke(); }
        hx.fillStyle = '#000'; hx.fillRect(i * pw, y, pw, 2);
        y += L;
      }
      hx.fillStyle = '#000'; hx.fillRect(i * pw, 0, 2, w);
      x.fillStyle = 'rgba(40,20,10,0.6)'; x.fillRect(i * pw, 0, 2, w);
    }
    noiseFill(x, w, w, 0, 8, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 1.5), false), roughness: 0.45 };
  },
  checker(a = '#e8e4da', b = '#2a2a38', n = 8) {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(19);
    const s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) & 1 ? b : a; x.fillRect(i * s, j * s, s, s); }
    x.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, w); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); }
    noiseFill(x, w, w, 0, 8, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#fff'; hx.fillRect(0, 0, w, w); hx.strokeStyle = '#000'; hx.lineWidth = 2;
    for (let i = 0; i <= n; i++) { hx.beginPath(); hx.moveTo(i * s, 0); hx.lineTo(i * s, w); hx.moveTo(0, i * s); hx.lineTo(w, i * s); hx.stroke(); }
    return { map: tex(c), normalMap: tex(normalFrom(h, 1.5), false), roughness: 0.25 };
  },
  carpet(a = '#7a1e2a', b = '#e07a2a', c2 = '#3a0e16') {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(23);
    x.fillStyle = a; x.fillRect(0, 0, w, w);
    x.lineWidth = 14; x.strokeStyle = b;
    for (let i = -1; i < 5; i++) { x.beginPath(); for (let t = 0; t <= w; t += 4) { const yy = i * 64 + Math.sin((t / w) * Math.PI * 4) * 18; t === 0 ? x.moveTo(t, yy) : x.lineTo(t, yy); } x.stroke(); }
    x.lineWidth = 5; x.strokeStyle = c2;
    for (let i = -1; i < 5; i++) { x.beginPath(); for (let t = 0; t <= w; t += 4) { const yy = i * 64 + 32 + Math.sin((t / w) * Math.PI * 4 + Math.PI) * 14; t === 0 ? x.moveTo(t, yy) : x.lineTo(t, yy); } x.stroke(); }
    noiseFill(x, w, w, 0, 30, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#888'; hx.fillRect(0, 0, w, w); noiseFill(hx, w, w, 0, 120, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 1.2), false), roughness: 1 };
  },
  wallpaper(base = '#d8c8a0', ink = '#b8a478', kind = 'stripe') {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(29);
    x.fillStyle = base; x.fillRect(0, 0, w, w);
    x.fillStyle = ink; x.strokeStyle = ink;
    if (kind === 'stripe') { for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 4, 0, 10, w); }
    else if (kind === 'dots') { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 32 + 16 + (j & 1) * 16, j * 32 + 16, 5, 0, 7); x.fill(); } }
    else if (kind === 'flower') { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const cx = i * 64 + 32 + (j & 1) * 32, cy = j * 64 + 32; for (let p = 0; p < 6; p++) { x.beginPath(); x.ellipse(cx + Math.cos(p) * 9, cy + Math.sin(p) * 9, 7, 4, p, 0, 7); x.fill(); } } }
    else if (kind === 'diamond') { x.lineWidth = 3; for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + w, w); x.moveTo(i * 32 + w, 0); x.lineTo(i * 32, w); x.stroke(); } }
    else if (kind === 'clouds') { for (let i = 0; i < 14; i++) { const cx = r() * w, cy = r() * w; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(cx + k * 9, cy + (k & 1) * 4, 9, 0, 7); x.fill(); } } }
    noiseFill(x, w, w, 0, 8, r);
    return { map: tex(c), roughness: 0.85 };
  },
  plaster(base = '#cfc6b8') {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(31);
    x.fillStyle = base; x.fillRect(0, 0, w, w); noiseFill(x, w, w, 0, 14, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#888'; hx.fillRect(0, 0, w, w); noiseFill(hx, w, w, 0, 60, r);
    return { map: tex(c), normalMap: tex(normalFrom(h, 0.6), false), roughness: 0.9 };
  },
  concrete() {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(37);
    x.fillStyle = '#6a6a72'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '40,40,46' : '120,120,128'},0.12)`; x.beginPath(); x.arc(r() * w, r() * w, 6 + r() * 30, 0, 7); x.fill(); }
    noiseFill(x, w, w, 0, 22, r);
    const h = canvas(w, w); h.getContext('2d').drawImage(c, 0, 0);
    return { map: tex(c), normalMap: tex(normalFrom(h, 1.2), false), roughness: 0.8 };
  },
  lane() {
    const w = 256, c = canvas(w, w * 2), x = c.getContext('2d'), r = rnd(41);
    for (let i = 0; i < 16; i++) { const t = 0.85 + r() * 0.25; x.fillStyle = `rgb(${210 * t},${160 * t},${100 * t})`; x.fillRect(i * 16, 0, 16, w * 2); x.fillStyle = 'rgba(90,50,20,0.35)'; x.fillRect(i * 16, 0, 1, w * 2); }
    x.fillStyle = '#2a2a2a'; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(40 + i * 30, 300); x.lineTo(32 + i * 30, 320); x.lineTo(48 + i * 30, 320); x.fill(); }
    noiseFill(x, w, w * 2, 0, 8, r);
    return { map: tex(c), roughness: 0.15 };
  },
  tilewall(a = '#e8f0f4', b = '#b8c8d0') {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(43);
    const n = 8, s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = (j < 3) ? b : a; x.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); }
    x.fillStyle = '#7a8a92'; for (let i = 0; i <= n; i++) { x.fillRect(i * s - 1, 0, 2, w); x.fillRect(0, i * s - 1, w, 2); }
    noiseFill(x, w, w, 0, 6, r);
    return { map: tex(c), roughness: 0.2 };
  },
  metal() {
    const w = 256, c = canvas(w, w), x = c.getContext('2d'), r = rnd(47);
    x.fillStyle = '#7a8088'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < w; i += 32) { x.fillStyle = 'rgba(20,20,26,0.5)'; x.fillRect(0, i, w, 3); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, i + 3, w, 2); }
    noiseFill(x, w, w, 0, 16, r);
    const h = canvas(w, w), hx = h.getContext('2d'); hx.fillStyle = '#fff'; hx.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 32) { hx.fillStyle = '#000'; hx.fillRect(0, i, w, 4); }
    return { map: tex(c), normalMap: tex(normalFrom(h, 2), false), roughness: 0.5, metalness: 0.4 };
  },
};

export function getTex(name, ...args) {
  const key = name + JSON.stringify(args);
  if (!cache[key]) cache[key] = GEN[name](...args);
  return cache[key];
}

const matCache = {};
// textured material; repeat is controlled through world-space UVs, so textures are 1 tile per `scale` meters
export function texMat(name, opts = {}, ...args) {
  const key = name + JSON.stringify(args) + JSON.stringify(opts);
  if (matCache[key]) return matCache[key];
  const t = getTex(name, ...args);
  const m = new THREE.MeshStandardMaterial({
    map: t.map, normalMap: t.normalMap || null, roughness: opts.roughness ?? t.roughness ?? 0.8, metalness: opts.metalness ?? t.metalness ?? 0,
    color: opts.color ?? 0xffffff, normalScale: new THREE.Vector2(opts.ns ?? 1, opts.ns ?? 1), envMapIntensity: opts.env ?? 0.6,
    polygonOffset: !!opts.offset, polygonOffsetFactor: opts.offset ? -1 : 0, polygonOffsetUnits: opts.offset ? -1 : 0,
  });
  m.userData.texScale = opts.scale ?? 1;
  m.name = key;
  matCache[key] = m;
  return m;
}

// ---------- sign / label textures ----------
export function signTexture(text, opts = {}) {
  const w = opts.w ?? 512, h = opts.h ?? 128;
  const c = canvas(w, h), x = c.getContext('2d');
  if (opts.bg) { x.fillStyle = opts.bg; x.fillRect(0, 0, w, h); }
  x.font = `${opts.weight ?? ''} ${opts.size ?? 80}px ${opts.font ?? 'Lilita One, Impact, sans-serif'}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (opts.glow) { x.shadowColor = opts.glow; x.shadowBlur = opts.blur ?? 18; }
  if (opts.stroke) { x.lineWidth = opts.strokeW ?? 10; x.strokeStyle = opts.stroke; x.lineJoin = 'round'; x.strokeText(text, w / 2, h / 2 + (opts.dy ?? 4)); }
  x.fillStyle = opts.color ?? '#fff';
  x.fillText(text, w / 2, h / 2 + (opts.dy ?? 4));
  if (opts.sub) { x.font = `${opts.subSize ?? 30}px Poppins, sans-serif`; x.fillText(opts.sub, w / 2, h * 0.82); }
  return tex(c, true, false);
}

export function canvasTexture(w, h, draw, repeat = false) {
  const c = canvas(w, h);
  draw(c.getContext('2d'), w, h);
  return tex(c, true, repeat);
}
