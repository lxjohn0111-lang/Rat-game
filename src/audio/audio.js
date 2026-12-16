// Fully procedural audio: Web Audio synthesized SFX, gibberish voices and an adaptive funky heist soundtrack.
export class Audio {
  constructor() {
    this.ctx = null;
    this.vol = 0.8; this.musicVol = 0.55; this.muted = false;
    this.intensity = 0; this.musicOn = true;
    this.loops = {};
  }
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.connect(this.master);
    // room reverb for sfx
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(1.4, 2.5);
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.18;
    this.verb.connect(this.verbGain).connect(this.master);
    this.noiseBuf = this.makeNoise(2);
    this.applyVolume();
    this.startMusic();
  }
  applyVolume() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.vol, t, 0.05);
    this.mus.gain.setTargetAtTime(this.musicVol * 0.55, t, 0.1);
  }
  setMuted(m) { this.muted = m; this.applyVolume(); }
  suspend() { this.ctx?.suspend(); }
  resume() { if (this.ctx && !this.muted) this.ctx.resume(); }
  makeNoise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  impulse(sec, decay) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  // ---- primitives ----
  env(g, t, a, peak, dur, end = 0.0001) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + dur);
  }
  tone(freq, dur, { type = 'sine', vol = 0.3, attack = 0.005, slide = 0, delay = 0, verb = 0.3, out, detune = 0, filter } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + attack + dur);
    const g = c.createGain();
    this.env(g, t, attack, vol, dur);
    let n = o;
    if (filter) { const f = c.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.f; f.Q.value = filter.q ?? 1; o.connect(f); n = f; }
    n.connect(g);
    g.connect(out || this.sfx);
    if (verb) { const vg = c.createGain(); vg.gain.value = verb; g.connect(vg).connect(this.verb); }
    o.start(t); o.stop(t + attack + dur + 0.05);
  }
  noise(dur, { vol = 0.3, f = 2000, q = 1, type = 'bandpass', attack = 0.002, delay = 0, slideTo, verb = 0.2, out } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (slideTo) fl.frequency.exponentialRampToValueAtTime(slideTo, t + attack + dur);
    const g = c.createGain();
    this.env(g, t, attack, vol, dur);
    s.connect(fl).connect(g).connect(out || this.sfx);
    if (verb) { const vg = c.createGain(); vg.gain.value = verb; g.connect(vg).connect(this.verb); }
    s.start(t, Math.random()); s.stop(t + attack + dur + 0.05);
  }
  // ---- sfx ----
  step(k = 0.7) { this.noise(0.05, { vol: 0.08 * k, f: 700 + Math.random() * 400, q: 1.5, verb: 0.05 }); this.tone(70 + Math.random() * 20, 0.06, { vol: 0.1 * k, verb: 0 }); }
  land() { this.tone(60, 0.15, { vol: 0.35, slide: 0.6, verb: 0.1 }); this.noise(0.1, { vol: 0.15, f: 400 }); }
  grab(mass = 5) { const p = Math.max(0.4, 1.2 - mass / 80); this.noise(0.08, { vol: 0.12, f: 1200 * p, q: 0.8 }); this.tone(180 * p, 0.08, { vol: 0.12, slide: 1.3 }); }
  thud(k = 1) { this.tone(90, 0.18, { vol: 0.35 * k, slide: 0.5, verb: 0.2 }); this.noise(0.08, { vol: 0.2 * k, f: 500, q: 0.7 }); }
  impact(dv, mass) { const k = Math.min(1, (dv - 2) / 8) * Math.min(1, 0.3 + mass / 40); if (k > 0.05) { this.tone(50 + 120 / Math.sqrt(mass + 1), 0.2, { vol: 0.4 * k, slide: 0.6 }); this.noise(0.1, { vol: 0.25 * k, f: 300 + 2000 / (mass + 2), q: 0.8 }); } }
  glass() {
    this.noise(0.35, { vol: 0.5, f: 5000, q: 0.6, type: 'highpass', verb: 0.5 });
    for (let i = 0; i < 14; i++) this.tone(2000 + Math.random() * 5000, 0.08 + Math.random() * 0.3, { vol: 0.06, delay: Math.random() * 0.4, type: 'sine', verb: 0.6 });
  }
  smash() {
    this.noise(0.4, { vol: 0.45, f: 1800, q: 0.5, verb: 0.4 });
    this.tone(120, 0.25, { vol: 0.35, slide: 0.4 });
    for (let i = 0; i < 8; i++) this.tone(800 + Math.random() * 3000, 0.1 + Math.random() * 0.2, { vol: 0.05, delay: 0.05 + Math.random() * 0.3, type: 'triangle' });
  }
  pick() { this.tone(2400 + Math.random() * 800, 0.025, { vol: 0.08, type: 'square', verb: 0.1, filter: { f: 3000, type: 'bandpass', q: 3 } }); }
  unlock() { this.tone(900, 0.05, { vol: 0.2, type: 'square', filter: { f: 2000 } }); this.tone(500, 0.12, { vol: 0.25, delay: 0.06, type: 'square', filter: { f: 1200 } }); this.noise(0.05, { vol: 0.2, f: 3000, delay: 0.06 }); }
  door(open) { const f = open ? 1 : 0.8; this.tone(220 * f, 0.4, { type: 'sawtooth', vol: 0.05, slide: 1.5, filter: { f: 900, type: 'bandpass', q: 6 }, verb: 0.3 }); if (!open) this.thud(0.5); }
  knock() { this.tone(160, 0.06, { vol: 0.3 }); this.tone(150, 0.06, { vol: 0.3, delay: 0.14 }); }
  whoosh(k = 0.7) { this.noise(0.22, { vol: 0.18 * k, f: 500, slideTo: 2200, q: 1.2, attack: 0.04 }); }
  shove() { this.whoosh(1); this.tone(80, 0.3, { vol: 0.5, slide: 0.5 }); }
  charge() { this.noise(0.6, { vol: 0.3, f: 200, slideTo: 900, q: 1.5, attack: 0.05 }); this.tone(60, 0.5, { vol: 0.4, type: 'sawtooth', filter: { f: 300 } }); }
  crash() { this.noise(0.5, { vol: 0.6, f: 800, q: 0.4, verb: 0.5 }); this.tone(55, 0.5, { vol: 0.6, slide: 0.5 }); for (let i = 0; i < 6; i++) this.tone(300 + Math.random() * 600, 0.1, { vol: 0.08, delay: Math.random() * 0.3, type: 'triangle' }); }
  gas() { this.noise(1.6, { vol: 0.25, f: 3000, q: 0.5, type: 'highpass', attack: 0.05 }); this.tone(90, 0.6, { vol: 0.25, type: 'sawtooth', slide: 0.6, filter: { f: 400 } }); }
  emp() { this.tone(1800, 0.5, { vol: 0.2, type: 'sawtooth', slide: 0.05, filter: { f: 4000 } }); this.noise(0.4, { vol: 0.25, f: 6000, type: 'highpass' }); }
  grapple() { this.tone(400, 0.25, { vol: 0.2, type: 'triangle', slide: 3 }); this.noise(0.2, { vol: 0.15, f: 3000, slideTo: 6000 }); }
  pack() { this.noise(0.35, { vol: 0.25, f: 2500, q: 2, slideTo: 4000, attack: 0.02 }); this.tone(300, 0.08, { vol: 0.15, delay: 0.35 }); }
  whack() { this.tone(700, 0.08, { vol: 0.4, type: 'triangle', slide: 0.6 }); this.tone(350, 0.12, { vol: 0.3, delay: 0.02, type: 'square', filter: { f: 1500 } }); }
  cash() { [1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.5, { vol: 0.15, delay: 0.05 + i * 0.06, type: 'triangle', verb: 0.4 })); this.noise(0.12, { vol: 0.2, f: 4000 }); }
  coin(i = 0) { this.tone(1800 + (i % 5) * 120, 0.18, { vol: 0.08, type: 'square', filter: { f: 4000 }, verb: 0.2 }); this.tone(2700 + (i % 5) * 160, 0.25, { vol: 0.06, delay: 0.05, type: 'sine' }); }
  ui(kind = 'click') {
    if (kind === 'deny') { this.tone(200, 0.12, { vol: 0.15, type: 'square', filter: { f: 800 } }); this.tone(150, 0.15, { vol: 0.15, delay: 0.1, type: 'square', filter: { f: 800 } }); return; }
    if (kind === 'buy') { this.cash(); return; }
    if (kind === 'switch') { this.tone(500, 0.08, { vol: 0.12, type: 'triangle', slide: 1.6 }); this.tone(900, 0.1, { vol: 0.1, delay: 0.06, type: 'triangle' }); return; }
    if (kind === 'open') { this.tone(660, 0.07, { vol: 0.1, type: 'triangle' }); this.tone(990, 0.1, { vol: 0.1, delay: 0.05, type: 'triangle' }); return; }
    if (kind === 'hover') { this.tone(1200, 0.03, { vol: 0.04, type: 'triangle', verb: 0 }); return; }
    this.tone(880, 0.05, { vol: 0.1, type: 'triangle', verb: 0.05 });
  }
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => { this.tone(f, 0.35, { vol: 0.13, delay: i * 0.11, type: 'square', filter: { f: 3000 }, verb: 0.5 }); this.tone(f / 2, 0.35, { vol: 0.1, delay: i * 0.11, type: 'triangle' }); });
  }
  sad() { [392, 370, 349, 330].forEach((f, i) => this.tone(f, 0.45, { vol: 0.12, delay: i * 0.32, type: 'sawtooth', filter: { f: 1200 }, slide: i === 3 ? 0.8 : 1 })); }
  horn(cucaracha) {
    if (cucaracha) { const n = [392, 392, 392, 523, 659, 392, 392, 392, 523, 659]; n.forEach((f, i) => this.tone(f, 0.12, { vol: 0.18, delay: i * 0.13 + (i > 4 ? 0.25 : 0), type: 'square', filter: { f: 2500 } })); return; }
    this.tone(330, 0.4, { vol: 0.2, type: 'square', filter: { f: 1800 } }); this.tone(415, 0.4, { vol: 0.16, type: 'square', filter: { f: 1800 } });
  }
  phone() { for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) this.tone(i % 2 ? 1300 : 1600, 0.04, { vol: 0.1, delay: r * 0.6 + i * 0.045, type: 'square', filter: { f: 3500 } }); }
  // gibberish voice (animalese-ish)
  talk(pitch = 1, syll = 8, { vol = 0.12, gruff = 0 } = {}) {
    if (!this.ctx) return;
    for (let i = 0; i < syll; i++) {
      const f = (140 + Math.random() * 90) * pitch;
      const d = i * (0.075 + Math.random() * 0.03);
      this.tone(f, 0.06, { vol, delay: d, type: gruff ? 'sawtooth' : 'square', filter: { f: 900 + Math.random() * 1500, type: 'bandpass', q: 3 }, slide: 0.9 + Math.random() * 0.25, verb: 0.15 });
    }
  }
  yell() { this.talk(1.1, 3, { vol: 0.2, gruff: 1 }); }
  granny() { this.talk(2.2, 6, { vol: 0.18 }); }
  grunt() { this.talk(0.6, 2, { vol: 0.15, gruff: 1 }); }
  // ---- loops ----
  loop(name, on, make) {
    if (!this.ctx) return;
    const L = this.loops[name];
    if (on && !L) this.loops[name] = make();
    else if (!on && L) { L.stop(); delete this.loops[name]; }
    return this.loops[name];
  }
  alarm(on) {
    this.loop('alarm', on, () => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'square'; o.frequency.value = 760;
      lfo.type = 'square'; lfo.frequency.value = 3; lg.gain.value = 180;
      lfo.connect(lg).connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
      g.gain.value = 0.045;
      o.connect(f).connect(g).connect(this.sfx);
      o.start(); lfo.start();
      return { stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => { o.stop(); lfo.stop(); }, 300); } };
    });
  }
  siren(on, vol = 1) {
    const L = this.loop('siren', on, () => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 900;
      lfo.type = 'sine'; lfo.frequency.value = 0.45; lg.gain.value = 320;
      lfo.connect(lg).connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.8;
      g.gain.value = 0.0;
      o.connect(f).connect(g).connect(this.sfx);
      o.start(); lfo.start();
      return { g, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.2); setTimeout(() => { o.stop(); lfo.stop(); }, 900); } };
    });
    if (on && L) L.g.gain.setTargetAtTime(0.05 * vol, this.ctx.currentTime, 0.5);
  }
  engine(on, rpm = 0, load = 0) {
    const L = this.loop('engine', on, () => {
      const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 40; o2.frequency.value = 20;
      f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 3;
      g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g).connect(this.sfx);
      o.start(); o2.start();
      return { o, o2, f, g, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.1); setTimeout(() => { o.stop(); o2.stop(); }, 500); } };
    });
    if (on && L) {
      const t = this.ctx.currentTime, fr = 38 + rpm * 70;
      L.o.frequency.setTargetAtTime(fr, t, 0.08); L.o2.frequency.setTargetAtTime(fr / 2, t, 0.08);
      L.f.frequency.setTargetAtTime(300 + rpm * 500 + load * 400, t, 0.1);
      L.g.gain.setTargetAtTime(0.05 + load * 0.04, t, 0.1);
    }
  }
  // ---- music: funky heist groove with adaptive intensity ----
  startMusic() {
    const c = this.ctx;
    this.bpm = 102;
    this.step16 = 0;
    this.nextT = c.currentTime + 0.1;
    // chord progression (Dm9 - G13 - Cmaj9 - A7#9), bass roots
    this.prog = [
      { root: 38, chord: [50, 53, 57, 60, 64] },
      { root: 43, chord: [53, 57, 59, 64] },
      { root: 36, chord: [52, 55, 59, 62] },
      { root: 45, chord: [49, 55, 60, 61] },
    ];
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextT < this.ctx.currentTime + 0.15) { this.schedule(this.step16, this.nextT); this.nextT += 60 / this.bpm / 4; this.step16++; }
      this._mt = setTimeout(tick, 30);
    };
    tick();
  }
  setIntensity(i) { this.intensity = i; this.bpm = i >= 2 ? 118 : 102; }
  setScene(s) { this.scene = s; }
  mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  schedule(s, t) {
    if (!this.musicOn) return;
    const c = this.ctx, I = this.intensity, bar = Math.floor(s / 16) % 4, st = s % 16, out = this.mus;
    const ch = this.prog[bar];
    const delay = t - c.currentTime;
    const calm = this.scene === 'menu';
    // drums
    if (st === 0 || st === 10 || (I >= 1 && st === 7)) this.kick(t);
    if ((st === 4 || st === 12) && !calm) this.snare(t, I >= 2 ? 0.16 : 0.1);
    if (st % 2 === 0 || I >= 2) this.hat(t, st % 4 === 2 ? 0.05 : 0.025);
    if (I >= 2 && st % 4 === 3) this.noise(0.03, { vol: 0.03, f: 9000, type: 'highpass', delay, out, verb: 0 });
    // bass: syncopated funk line
    const bassPat = [0, null, 12, null, null, 0, null, 7, 0, null, 10, 12, null, 7, null, 5];
    const bn = bassPat[st];
    if (bn != null) this.tone(this.mtof(ch.root + bn), 0.16, { type: 'sawtooth', vol: 0.12, attack: 0.005, delay, out, verb: 0, filter: { f: 500 + I * 200, q: 4 } });
    // keys stabs
    if (st === 2 || st === 6 || (I < 2 && st === 11) || (I >= 2 && st === 14)) for (const n of ch.chord) this.tone(this.mtof(n), 0.14, { type: 'triangle', vol: 0.028, delay, out, verb: 0.4, filter: { f: 2600 } });
    // sneaky lead (pizzicato) when calm/sneaking
    if (I === 1 && (st === 3 || st === 9 || st === 13) && Math.random() < 0.7) this.tone(this.mtof(ch.chord[Math.floor(Math.random() * ch.chord.length)] + 12), 0.08, { type: 'sine', vol: 0.05, delay, out, verb: 0.5 });
    // chase brass
    if (I >= 2 && (st === 0 || st === 3 || st === 6) && bar % 2 === 0) this.tone(this.mtof(ch.root + 24 + (st === 3 ? 3 : st === 6 ? 5 : 0)), 0.14, { type: 'sawtooth', vol: 0.05, delay, out, verb: 0.3, filter: { f: 1800, q: 2 } });
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(this.mus); o.start(t); o.stop(t + 0.3);
  }
  snare(t, v) { this.noise(0.12, { vol: v, f: 1800, q: 0.7, delay: t - this.ctx.currentTime, out: this.mus, verb: 0.2 }); this.tone(190, 0.08, { vol: v * 0.8, delay: t - this.ctx.currentTime, out: this.mus, verb: 0 }); }
  hat(t, v) { this.noise(0.03, { vol: v, f: 8000, type: 'highpass', delay: t - this.ctx.currentTime, out: this.mus, verb: 0 }); }
}
