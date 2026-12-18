// The heist loop: the Don's vague orders, tutorial, delivery runs, random events, hauling, payday split,
// debt milestones, busts + bail, and the Golden Throne takeover finale.
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { CREW, BOSS_CUT, TAG_WORDS, BOSS_OPENERS, BOSS_CLOSERS, EVENTS, TRUCKS } from './data.js';
import { CG } from '../sdk/crazy.js';
import { fmt, K, isTouch } from '../ui/hud.js';

const SITES = { suburbs: ['blue', 'yellow', 'granny'], main: ['quickbuy', 'rewind', 'laundro', 'cluckin'], uptown: ['dmv', 'bowling'] };
const DMULT = { suburbs: 1, main: 1.7, uptown: 2.6, mansion: 3 };
const SKIP_TAGS = new Set(['delivery', 'boss', 'heavy', 'round', 'soft', 'pink', 'snack', 'drink', 'office', 'fashion']);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3();
const DROP = () => (isTouch() ? '<span class="key m">DROP</span>' : K('LMB'));

export class Jobs {
  constructor(game) {
    this.game = game;
    this.job = null;
    this.ringing = false;
    this.ringT = 0;
    this.lastSite = null;
    this.haul = { truck: 0, home: 0 };
    this.scanT = 0;
    this.zoneMesh = null;
  }
  get g() { return this.game; }
  get st() { return this.game.store.s; }
  site(id) { return this.game.town.sites[id]; }

  // ---------------- geometry helpers ----------------
  garageRect() {
    const d = this.site('garage').drop;
    return { x0: Math.min(d.a.x, d.b.x), x1: Math.max(d.a.x, d.b.x), z0: Math.min(d.a.z, d.b.z), z1: Math.max(d.a.z, d.b.z) };
  }
  inDropZone(p) { const r = this.garageRect(); return p.x > r.x0 - 0.2 && p.x < r.x1 + 0.2 && p.z > r.z0 - 0.2 && p.z < r.z1 + 0.2 && p.y < 3; }
  inGarage(p) { const c = this.site('garage').center; return Math.abs(p.x - c.x) < 11 && Math.abs(p.z - c.z) < 11 && p.y < 4.2; }
  truckHome() { const t = this.g.truck; return t && this.inGarage(t.pos(_v)); }
  counted(it) {
    if (!it.alive || it.held || it.id === 'crate') return false;
    const p = this.g.loot.centerPos(it);
    if (this.inDropZone(p)) return true;
    return this.truckHome() && this.g.truck.inBed(p);
  }
  isWanted(it) { const j = this.job; return !!(j && j.wanted && it.tags.some((t) => j.wanted.includes(t))); }

  // ---------------- job generation ----------------
  candidateSites() {
    const out = [];
    for (const d of this.st.districts) for (const id of SITES[d] ?? []) out.push({ id, d, w: d === this.st.districts[this.st.districts.length - 1] ? 2.2 : 1 });
    return out.filter((c) => c.id !== this.lastSite || out.length < 2);
  }
  makeJob() {
    const st = this.st;
    const cands = this.candidateSites();
    let tot = cands.reduce((a, c) => a + c.w, 0), r = Math.random() * tot, ch = cands[0];
    for (const c of cands) { r -= c.w; if (r <= 0) { ch = c; break; } }
    // license day: if uptown is open and someone lacks a license
    const needLic = st.owned.some((id) => this.g.store.license(id) !== 'valid');
    if (st.districts.includes('uptown') && needLic && Math.random() < 0.35) ch = { id: 'dmv', d: 'uptown' };
    if (st.jobsDone >= 2 && Math.random() < 0.2 && ch.id !== 'dmv') return this.makeDelivery(ch);
    return this.makeSteal(ch.id, ch.d);
  }
  makeSteal(siteId, district) {
    const site = this.site(siteId), st = this.st;
    const tagVal = {};
    let total = 0;
    for (const s of site.loot) {
      const d = ITEMS[s.id]; total += d.value;
      for (const t of d.tags) if (!SKIP_TAGS.has(t)) tagVal[t] = (tagVal[t] ?? 0) + d.value + 400;
    }
    const tags = Object.keys(tagVal);
    const wpick = () => { let T = tags.reduce((a, t) => a + Math.sqrt(tagVal[t]), 0), r = Math.random() * T; for (const t of tags) { r -= Math.sqrt(tagVal[t]); if (r <= 0) return t; } return tags[0]; };
    const wanted = [wpick()];
    if (st.jobsDone >= 3 && Math.random() < 0.55) { const t2 = wpick(); if (t2 !== wanted[0]) wanted.push(t2); }
    const mult = DMULT[district] ?? 1;
    const target = Math.max(1000, Math.round((total * mult * (0.3 + Math.random() * 0.15)) / 500) * 500);
    const job = { type: 'steal', siteId, district, wanted, mult, target, event: this.rollEvent(site), license: siteId === 'dmv' };
    job.quote = this.quote(job);
    return job;
  }
  makeDelivery(ch) {
    const site = this.site(ch.id);
    const n = 3 + Math.min(3, Math.floor(this.st.jobsDone / 3));
    const pay = Math.round((1400 * (DMULT[ch.d] ?? 1)) / 100) * 100;
    const job = { type: 'deliver', siteId: ch.id, district: ch.d, n, pay, delivered: 0, wanted: [], mult: 1, target: n * pay, event: null };
    job.quote = `${pick(BOSS_OPENERS)} I got ${n} crates of totally <b>legal</b> merchandise. Drive 'em to ${site.name}. Gently. Very, VERY gently.`;
    return job;
  }
  rollEvent(site) {
    if (this.st.jobsDone < 1 || Math.random() > 0.42) return null;
    const ok = EVENTS.filter((e) => {
      if (e.sites && !(site.granny && e.sites.includes('granny'))) return false;
      if (['sleepy', 'disco', 'donut'].includes(e.id) && !site.guards.length) return false;
      if (e.id === 'powercut' && !site.cams.length && !site.lasers.length && !site.alarmGlass) return false;
      return true;
    });
    return ok.length ? pick(ok) : null;
  }
  wantedWords(tags) { return tags.map((t) => `<b>${pick(TAG_WORDS[t] ?? [t])}</b>`); }
  quote(job) {
    const site = this.site(job.siteId);
    const w = this.wantedWords(job.wanted);
    job.wantedText = w.join(' and ');
    let q = `${pick(BOSS_OPENERS)} Tonight: <b>${site.name}</b>. Bring me ${job.wantedText}.`;
    if (job.license) q += ` And grab their <b>license stamp</b>, so you clowns can drive legal.`;
    return q + ' ' + pick(BOSS_CLOSERS);
  }

  // ---------------- tutorial ----------------
  startTutorial() {
    const g = this.g, site = this.site('blue');
    const job = { type: 'tutorial', siteId: 'blue', district: 'suburbs', wanted: ['shiny'], mult: 1, target: 6000, event: null, step: 0, wantedText: '<b>the Golden Toilet</b>' };
    job.quote = 'Bring me the <b>Golden Toilet</b> from the blue house.';
    this.job = job;
    this.lastSite = 'blue';
    this.spawnSite(job);
    g.security.setup(site, {});
    // crew on the sidewalk in front of the house, truck at the curb
    const at = new THREE.Vector3(site.entry.x, 0.13, site.entry.z + 6.6); // on the sidewalk, in front of the gate
    g.spawnCrew(['tina', 'gus'], at, Math.PI);
    const ts = site.truckSpot;
    g.truck.teleport(ts.p.clone(), ts.ry);
    job.arrived = true;
    setTimeout(() => this.g.hud.call([
      "Ahh, my little pudding cups! Remember me? You owe me <b>ONE MILLION</b> bucks.",
      "Tonight's easy. That blue house has a <b>GOLDEN TOILET</b>. Fit for a king. Fit for ME.",
      "Tina, pick the lock. Gus, carry the throne. Truck it back to the hideout. Don't break nothin'!",
    ]), 600);
  }
  tutorialSteps() {
    const g = this.g, j = this.job, door = g.doors.byId['blue:front'];
    const toilet = g.loot.items.find((it) => it.id === 'goldtoilet');
    const cur = g.crew.current;
    const s = [
      { text: `Pick the front door lock ${K('E')} hold`, done: door && !door.locked },
      { text: 'Find the Golden Toilet', done: j.found },
      { text: `Switch to Gus ${K('TAB')} he's the muscle`, done: j.switched },
      { text: `Carry it to the truck ${K('LMB')}`, done: j.loaded },
      { text: `Drive to the Hideout ${K('E')} at truck`, done: j.home },
      { text: 'Call the Don to cash in 📞', done: false },
    ];
    if (!j.found && toilet && cur && g.loot.centerPos(toilet).distanceTo(cur.actor.pos) < 3.2) j.found = true;
    if (j.found && cur?.id === 'gus') j.switched = true;
    if (toilet && g.truck.inBed(g.loot.centerPos(toilet))) { j.loaded = true; j.switched = true; j.found = true; }
    if (j.loaded && this.truckHome()) j.home = true;
    if (toilet && this.counted(toilet)) { j.loaded = j.home = true; }
    let first = true;
    for (const x of s) if (!x.done && first) { x.cur = true; first = false; }
    return s;
  }

  // ---------------- spawning ----------------
  spawnSite(job) {
    const g = this.g, site = this.site(job.siteId);
    // clear old loot outside the hideout
    g.loot.clear((it) => !it.held && !this.inGarage(g.loot.centerPos(it)));
    const spots = [...site.loot];
    if (job.event?.id === 'goldgnome') {
      const cheap = spots.map((s, i) => [s, i]).filter(([s]) => ['gnome', 'duck', 'teddy', 'cactus', 'flamingo', 'bowlpin', 'chips', 'soda', 'bucket', 'donut'].includes(s.id));
      if (cheap.length) { const [s, i] = pick(cheap); spots[i] = { ...s, id: 'goldgnome' }; }
    }
    for (const s of spots) {
      if (job.type === 'takeover' && s.id === 'bigchair') continue;
      g.loot.spawn(s.id, s.p, s.ry, { mult: job.mult, site: site.id, objective: job.type === 'tutorial' && s.id === 'goldtoilet' });
    }
    if (job.type === 'takeover' && site.throne) g.loot.spawn('bigchair', site.throne, Math.PI, { mult: 1, site: site.id, objective: true });
  }
  needAssets(job) {
    const site = this.site(job.siteId);
    const list = [];
    for (const s of site.loot) if (!ITEMS[s.id].proc) list.push(['prop', s.id]);
    if (job.event?.id === 'goldgnome') list.push(['prop', 'goldgnome']);
    if (job.type === 'takeover') list.push(['prop', 'bigchair']);
    for (const gd of site.guards) list.push(['char', gd.look]);
    for (const s of site.sleepers ?? []) list.push(['char', s.look]);
    if (site.granny) list.push(['char', 'granny']);
    list.push(['char', 'cop']);
    return list;
  }

  // ---------------- flow ----------------
  phoneLabel() {
    if (this.ringing) return 'Answer the phone';
    if (this.job && this.job.type !== 'takeover-done') {
      const v = this.haulNow();
      return v > 0 ? `Cash in & end the night (${fmt(v)})` : 'Call the Don';
    }
    return 'Call the Don';
  }
  haulNow() {
    let v = 0;
    for (const it of this.g.loot.items) if (this.counted(it)) v += this.g.loot.worth(it);
    if (this.job?.type === 'deliver') v += this.job.earned ?? 0;
    return v;
  }
  async usePhone() {
    const g = this.g;
    if (this.ringing) { this.ringing = false; const job = this.makeJob(); await this.begin(job); return; }
    if (this.job) {
      const v = this.haulNow();
      if (v > 0 || (this.job.type === 'deliver' && this.job.delivered > 0)) { await this.cashIn(); return; }
      g.hud.call([this.job.type === 'tutorial' ? "Where's my toilet?! Put it in the <b>yellow zone</b>, or leave it in the truck right here in the garage." : "You call me with EMPTY hands? Bring the loot to the <b>yellow zone</b> in the garage, or park the truck in here. Then call me."]);
      return;
    }
    g.hud.call(["I'm busy. Wait for my call, ya hear?"]);
  }
  async begin(job) {
    const g = this.g;
    this.job = job;
    this.lastSite = job.siteId;
    const site = this.site(job.siteId);
    const ready = g.assets.all(this.needAssets(job));
    await g.screens.bossCall(job, ready);
    await ready;
    // reset night
    g.security.setup(site, this.mods(job));
    if (job.type === 'deliver') this.spawnDelivery(job);
    else this.spawnSite(job);
    job.t0 = g.time;
    job.arrived = false;
    if (job.event) setTimeout(() => g.hud.toast(`${job.event.icon} ${job.event.title}: ${job.event.desc}`, 'gold', 5), 900);
    g.hud.toast('Hop in the truck and drive there! 🚚', 'info', 4);
    CG.setContext({ district: job.district, job: job.type });
    g.save();
  }
  mods(job) {
    const e = job.event?.id;
    return { sleepy: e === 'sleepy', disco: e === 'disco', donut: e === 'donut', bingo: e === 'bingo', grannyAwake: e === 'granny', powercut: e === 'powercut', heat: e === 'heat' };
  }
  spawnDelivery(job) {
    const g = this.g, gs = this.site('garage');
    g.loot.clear((it) => !it.held && !this.inGarage(g.loot.centerPos(it)));
    job.crates = [];
    const r = this.garageRect();
    for (let i = 0; i < job.n; i++) {
      const p = new THREE.Vector3(r.x0 + 1.2 + (i % 3) * 1.1, 0.06, r.z0 + 1.5 + Math.floor(i / 3) * 1.0);
      const it = g.loot.spawn('crate', p, 0, { site: 'garage', objective: true });
      if (it) job.crates.push(it);
    }
    const site = this.site(job.siteId);
    const ts = site.truckSpot.p;
    job.zone = new THREE.Vector3(ts.x, 0.1, ts.z);
    job.earned = 0; job.delivered = 0; job.list = [];
    this.showZone(job.zone);
  }
  showZone(p) {
    if (!this.zoneMesh) {
      const m = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.2), transparent: true, opacity: 0.85, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.14, depthWrite: false }));
      m.add(inner);
      this.zoneMesh = m;
      this.g.scene.add(m);
    }
    this.zoneMesh.visible = !!p;
    if (p) this.zoneMesh.position.set(p.x, p.y + 0.05, p.z);
  }
  // per frame
  update(dt) {
    const g = this.g, j = this.job;
    // phone ringing between jobs
    if (!j && this.ringing) {
      this.ringT -= dt;
      const ph = this.site('garage').phone;
      if (this.ringT <= 0) { this.ringT = 3.2; if (g.crew.current && g.crew.current.actor.pos.distanceTo(ph) < 45) g.audio.phone(); }
      if (g.mode === 'foot' || g.mode === 'drive') {
        g.hud.waypoint('phone', ph.clone().setY(ph.y + 0.6), '📞', 'The Don is calling', 'home');
        g.hud.next(g.mode === 'drive' ? 'The Don is calling! Drive to the <b>Hideout</b> and answer the 📞 phone' : `The Don is calling! Answer the 📞 <b>pay phone</b> ${K('E')}`);
      }
    }
    if (!j) this.bedGlow(0);
    if (!j) { g.hud.setObjective(this.freeObjective()); return; }
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.25;
      let tv = 0, hv = 0;
      const t = g.truck, home = this.truckHome(), loadedNow = [];
      for (const it of g.loot.items) {
        if (!it.alive) continue;
        const p = g.loot.centerPos(it);
        const was = it.inTruck;
        it.inTruck = !it.held && t.inBed(p);
        if (it.inTruck && !was && !home && g.loot.t - it.born > 0.5) loadedNow.push(it);
        if (it.id === 'crate') continue;
        const w = g.loot.worth(it);
        if (it.inTruck && !home) tv += w;
        else if (!it.held && (this.inDropZone(p) || (home && it.inTruck))) hv += w;
      }
      this.haul.truck = tv; this.haul.home = hv;
      if (loadedNow.length && j.type !== 'deliver') this.onLoaded(loadedNow);
      if (j.type === 'deliver') this.deliveryCheck();
    }
    const site = this.site(j.siteId);
    const cur = g.crew.current;
    const near = cur && (g.mode === 'drive' ? g.truck.pos() : cur.actor.pos).distanceTo(site.center) < site.radius + 8;
    if (near && !j.arrived) { j.arrived = true; j.arriveT = g.time; if (j.event?.id === 'mindchange') j.mindT = g.time + 45 + Math.random() * 40; }
    if (j.mindT && g.time > j.mindT && j.type === 'steal') { j.mindT = 0; this.mindChange(); }
    // objective card
    g.hud.setObjective(this.objective());
    // waypoints + the NEXT line
    if (g.mode === 'foot' || g.mode === 'drive') this.guide(j, site, cur);
    else this.bedGlow(0);
    // tutorial progress toasts
    if (j.type === 'tutorial') {
      const steps = this.tutorialSteps();
      const idx = steps.findIndex((s) => s.cur);
      if (idx !== j.lastIdx) {
        if (j.lastIdx != null && idx > j.lastIdx) g.audio.ui('open');
        j.lastIdx = idx;
        if (idx === 2) g.hud.toast(isTouch() ? "That toilet is HEAVY. Gus can lift it — tap his face!" : "That toilet is HEAVY. Gus can lift it — press TAB!", 'warn', 4);
        if (idx === 4) g.hud.toast(isTouch() ? 'Look at the truck and tap DRIVE. Your crew hops in!' : 'Look at the truck and press E to drive. Your crew hops in!', 'info', 4);
        if (idx === 5) g.hud.toast('Now use the 📞 pay phone at the back wall to cash in!', 'good', 4);
      }
    }
  }
  // loot just landed in the truck bed
  onLoaded(items) {
    const g = this.g, j = this.job;
    const w = items.reduce((a, it) => a + g.loot.worth(it), 0);
    for (const it of items) g.fx.sparkle(g.loot.centerPos(it), 0x8dff6a, 12);
    g.audio.ui?.('open');
    if (!j.loadedOnce) {
      j.loadedOnce = true;
      g.hud.toast(`🚚 In the truck! +${fmt(w)} — grab more, or drive it to the Hideout`, 'good', 4.5);
    } else if (g.time - (this.loadToastT ?? -9) > 1.5) g.hud.toast(`🚚 +${fmt(w)} loaded`, 'good', 2);
    this.loadToastT = g.time;
  }
  // glowing outline + floor plate on the truck bed while carrying something (k: 0 hidden, 1 shown, 2 the held item is over it)
  bedGlow(k) {
    const g = this.g, t = g.truck;
    if (!this.glow) {
      if (!k || !t) return;
      const grp = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6aff8a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: 0.9, depthWrite: false }));
      plate.renderOrder = 3; edges.renderOrder = 3;
      grp.add(plate, edges);
      g.scene.add(grp);
      this.glow = { grp, plate, edges };
    }
    const G = this.glow;
    G.grp.visible = !!k && !!t;
    if (!G.grp.visible) return;
    const [sx, sy, sz] = t.bedSize();
    t.bedCenter(G.grp.position, 0.03);
    t.quat(G.grp.quaternion);
    G.plate.scale.set(sx, 1, sz);
    G.edges.scale.set(sx, sy, sz); G.edges.position.y = sy / 2;
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 6);
    G.plate.material.opacity = k === 2 ? 0.55 + 0.25 * pulse : 0.25 + 0.2 * pulse;
    G.edges.material.color.setHex(k === 2 ? 0xffffff : 0x9dffb0);
  }
  // where to go and what to do next: waypoints, the NEXT line and the truck-bed glow
  guide(j, site, cur) {
    const g = this.g, foot = g.mode === 'foot', t = g.truck;
    const garage = this.site('garage'), phone = garage.phone;
    const held = foot && g.player.held?.alive ? g.player.held : null;
    const home = this.truckHome();
    const me = cur ? (foot ? cur.actor.pos : t.pos()) : null;
    const truckD = t && me ? t.pos().distanceTo(me) : 0;
    const siteD = me ? me.distanceTo(site.center) : 0;
    const bed = t ? t.bedCenter(new THREE.Vector3(), 0.9) : null;
    const W = (k, p, icon, label, cls = '') => p && g.hud.waypoint(k, p, icon, label, cls);
    const truckWP = (label) => foot && W('truck', bed, '🚚', label, 'truck');
    const homeWP = () => W('home', garage.center.clone().setY(2), '🏠', 'Hideout', 'home');
    const phoneWP = (label = 'Cash in') => W('home', phone.clone(), '📞', label, 'home');
    let next = null, glow = 0;
    const carry = () => {
      // holding loot: it goes in the truck
      if (home && siteD > site.radius + 10) { next = `Drop it in the <b>truck bed</b> or on the 📦 garage floor ${DROP()}`; return; }
      const over = t && t.inBed(g.loot.centerPos(held));
      glow = over ? 2 : 1;
      if (over) next = `Let go — it lands in the truck! ${DROP()}`;
      else {
        truckWP('Load it here');
        const heavy = held.mass > g.crew.carryStrength(cur, held);
        next = heavy ? `Heavy! Drag it to the <b>TRUCK</b> 🚚 — or switch ${K('TAB')} to someone stronger` : `Carry it to the <b>TRUCK</b> 🚚 and drop it in the back`;
      }
    };
    if (j.type === 'deliver') {
      const left = j.crates.filter((c) => c.alive), nearZone = me && Math.hypot(me.x - j.zone.x, me.z - j.zone.z) < 30;
      if (!left.length) { phoneWP('Call the Don'); next = foot ? `Done! Call the Don at the 📞 <b>Hideout phone</b>` : 'Done! Drive back to the <b>Hideout</b> 🏠'; }
      else if (held) {
        if (nearZone) { W('zone', j.zone.clone().setY(1.5), '📦', 'Drop zone'); next = 'Drop the crate in the <b>green zone</b> 📦'; }
        else { const over = t && t.inBed(g.loot.centerPos(held)); glow = over ? 2 : 1; if (!over) truckWP('Load it here'); next = over ? `Let go — it lands in the truck! ${DROP()}` : 'Put the crate in the <b>TRUCK</b> 🚚'; }
      } else if (nearZone) { W('zone', j.zone.clone().setY(1.5), '📦', site.name); next = foot ? 'Unload the crates into the <b>green zone</b> 📦' : `Park here and hop out ${K('E')} — unload the crates into the green zone`; }
      else if (left.some((c) => !c.inTruck)) { truckWP('Load'); next = 'Load the <b>crates</b> into the truck 🚚 (careful, fragile!)'; }
      else { W('zone', j.zone.clone().setY(1.5), '📦', site.name); if (foot) truckWP('Drive'); next = foot ? `Get in the truck ${K('E')} and drive to the <b>drop zone</b> 📦` : 'Drive to the <b>drop zone</b> 📦'; }
    } else if (j.type === 'tutorial') {
      const steps = this.tutorialSteps(), idx = steps.findIndex((x) => x.cur);
      const toilet = g.loot.items.find((it) => it.id === 'goldtoilet' && it.alive), door = g.doors.byId['blue:front'];
      if (held && idx === 2) next = isTouch() ? 'Too heavy for Tina! <b>Tap Gus\'s face</b> to play as Gus — he\'s the muscle' : `Too heavy for Tina! Press ${K('TAB')} to switch to <b>Gus</b> — he's the muscle`;
      else if (held) carry();
      else if (!foot && idx < 4) next = `Hop out of the truck ${K('E')} — the job is in the <b>Blue House</b>`;
      else if (idx === 0) { if (door) W('door', door.center.clone().setY(door.center.y + 1.1), '🔒', 'Pick the lock'); next = `Go to the red front door and <b>pick the lock</b> — hold ${K('E')}`; }
      else if (idx === 1) { if (toilet) W('item', g.loot.centerPos(toilet).setY(g.loot.centerPos(toilet).y + 1.0), '🚽', 'Golden Toilet', 'item'); next = 'Find the <b>Golden Toilet</b> — it\'s in the bathroom'; }
      else if (idx === 2) next = isTouch() ? 'Too heavy for Tina! <b>Tap Gus\'s face</b> to play as Gus — he\'s the muscle' : `Too heavy for Tina! Press ${K('TAB')} to switch to <b>Gus</b> — he's the muscle`;
      else if (idx === 3) { if (toilet) W('item', g.loot.centerPos(toilet).setY(g.loot.centerPos(toilet).y + 1.0), '🚽', 'Grab it', 'item'); truckWP('Truck'); next = `Grab the toilet ${K('LMB')} and carry it to the <b>TRUCK</b> 🚚`; }
      else if (idx === 4) { if (foot) { truckWP('Drive'); next = `Look at the truck and press ${K('E')} to <b>drive</b> it home`; } else { homeWP(); next = 'Drive to the <b>Hideout</b> 🏠 — follow the green pin'; } }
      else { phoneWP(); next = foot ? `Walk to the 📞 <b>pay phone</b> at the back wall and press ${K('E')}` : `You're home! Hop out ${K('E')} and use the 📞 pay phone`; }
    } else {
      const what = j.type === 'takeover' ? 'the <b>Golden Throne</b> 👑' : j.wantedText;
      const loaded = this.haul.truck > 0;
      if (held) carry();
      else if (!j.arrived) {
        W('site', site.center.clone().setY(2.5), j.type === 'takeover' ? '👑' : '🎯', site.name);
        if (foot && truckD < 70 && siteD > 45) { truckWP('Drive'); next = `Get in the <b>truck</b> 🚚 ${K('E')} and drive to <b>${site.name}</b>`; }
        else next = foot ? `Go to <b>${site.name}</b> 🎯` : `Drive to <b>${site.name}</b> 🎯`;
      } else if (home && this.haul.home > 0) { phoneWP(); next = foot ? `Call the Don at the 📞 <b>pay phone</b> to cash in ${K('E')}` : `You're home! Hop out ${K('E')} and call the Don 📞`; }
      else if (loaded && !home) {
        homeWP();
        if (foot) { truckWP('Drive home'); next = `Steal more ★ — or hop in the truck ${K('E')} and drive to the <b>Hideout</b> 🏠`; }
        else next = 'Drive to the <b>Hideout</b> 🏠';
      } else if (this.haul.home > 0) { phoneWP(); next = `Call the Don at the 📞 <b>pay phone</b> to cash in`; }
      else if (!foot) next = `Park and hop out ${K('E')} — then sneak in and steal ${what}`;
      else {
        next = `Get inside and steal ${what} — look for the ★`;
        if (site.entry && me.distanceTo(site.center) > 7) W('site', site.entry.clone().setY(site.entry.y + 2.2), '🎯', 'Way in');
      }
      // wanted items nearby
      if (foot && cur) {
        for (const it of g.loot.items) {
          if (!it.alive || it.inTruck || it.held || !(this.isWanted(it) || it.objective) || it.id === 'crate') continue;
          const p = g.loot.centerPos(it);
          const eye = new THREE.Vector3(cur.actor.pos.x, cur.actor.pos.y + cur.actor.eye, cur.actor.pos.z);
          const dd = p.distanceTo(eye);
          if (dd < 14 && !this.counted(it) && (dd < 4 || g.phys.los(eye, p))) g.hud.marker('want' + it.col.handle, p.setY(p.y + it.size.y * 0.5 + 0.35), '★', 'star');
        }
      }
    }
    this.bedGlow(glow);
    g.hud.next(next);
  }
  freeObjective() {
    const st = this.st;
    const steps = [];
    if (this.ringing) steps.push({ text: 'Answer the 📞 pay phone', cur: true });
    const recruit = st.recruitable.find((id) => !st.owned.includes(id));
    if (recruit) steps.push({ text: `Recruit ${CREW[recruit].name} at the Lineup board (${fmt(CREW[recruit].cost)})`, done: false });
    if (Object.keys(st.jailed).length) steps.push({ text: 'Bail your buddies out at the Lineup board', done: false });
    if (st.takeover && !st.isBoss) steps.unshift({ text: '👑 Start THE TAKEOVER at the debt board!', cur: true });
    return { head: 'THE HIDEOUT', site: `Night ${st.day}`, quote: st.isBoss ? 'You run this town now, boss.' : 'Lay low. The Don will call.', steps };
  }
  objective() {
    const j = this.job, site = this.site(j.siteId);
    const head = j.type === 'takeover' ? 'THE TAKEOVER' : j.type === 'deliver' ? 'DELIVERY' : 'THE DON WANTS';
    let steps;
    if (j.type === 'tutorial') steps = this.tutorialSteps();
    else if (j.type === 'deliver') {
      const left = j.crates.filter((c) => c.alive).length;
      steps = [
        { text: `Load the ${j.n} crates into the truck`, done: j.crates.every((c) => !c.alive || c.inTruck) || j.delivered > 0 },
        { text: `Deliver them to the zone (${j.delivered}/${j.n})`, done: left === 0 },
        { text: `Call the Don to get paid (${fmt(j.earned)})`, done: false },
      ];
    } else {
      const wantedLoaded = this.g.loot.items.filter((it) => (it.inTruck || this.counted(it)) && this.isWanted(it)).length + (j.wantedDone ?? 0);
      steps = [
        { text: `Go to ${site.name}`, done: j.arrived },
        { text: j.type === 'takeover' ? 'Steal the <b>Golden Throne</b>' : `Steal ${j.wantedText} (${wantedLoaded})`, done: wantedLoaded > 0 },
        ...(j.license ? [{ text: 'Grab the DMV license stamp', done: this.g.loot.items.some((it) => it.id === 'stamp' && (it.inTruck || this.counted(it))) }] : []),
        { text: 'Load the truck & drive to the Hideout', done: this.haul.home > 0 },
        { text: `Call the Don · expects ${fmt(j.target)}`, done: false },
      ];
      let first = true;
      for (const x of steps) if (!x.done && first) { x.cur = true; first = false; }
    }
    return { head, site: site.name, quote: j.type === 'tutorial' ? null : `“${j.type === 'deliver' ? 'Handle with care. Very legal.' : j.type === 'takeover' ? 'Take the throne. Become the Don.' : 'Bring me ' + j.wantedText + '.'}”`, steps, haul: this.haul, event: j.event };
  }
  deliveryCheck() {
    const g = this.g, j = this.job;
    for (const c of j.crates) {
      if (!c.alive || c.held) continue;
      const p = g.loot.centerPos(c);
      if (Math.hypot(p.x - j.zone.x, p.z - j.zone.z) < 2.8 && !c.inTruck) {
        const pay = Math.round((j.pay * (0.3 + 0.7 * c.integrity)) / 10) * 10;
        j.earned += pay; j.delivered++;
        j.list.push({ name: `"Legal" Crate #${j.delivered}`, value: pay, cond: c.integrity });
        g.hud.float(p, '+' + fmt(pay));
        g.fx.sparkle(p, 0xffd35f, 16);
        g.audio.cash();
        g.loot.remove(c);
      }
    }
    if (j.crates.every((c) => !c.alive) && !j.allDone) { j.allDone = true; this.showZone(null); g.hud.toast(j.delivered ? 'All crates handled! Head home and call the Don.' : 'Every crate is gone... the Don will NOT be happy.', j.delivered ? 'good' : 'bad', 4); }
  }
  mindChange() {
    const j = this.job, site = this.site(j.siteId);
    const tags = new Set();
    for (const s of site.loot) for (const t of ITEMS[s.id].tags) if (!SKIP_TAGS.has(t) && !j.wanted.includes(t)) tags.add(t);
    if (!tags.size) return;
    const t = pick([...tags]);
    j.wanted.push(t);
    const w = this.wantedWords([t])[0];
    j.wantedText += ' and ' + w;
    this.g.audio.phone();
    this.g.hud.call([`Change of plans! I ALSO want ${w}. Don't ask why. Capisce?`]);
  }
  onBroken(it) {
    const j = this.job; if (!j) return;
    if (it.objective && j.type === 'tutorial') {
      this.g.hud.call(["You BROKE my GOLDEN TOILET?! ...Fine. There's another one. Go get it."]);
      setTimeout(() => { const s = this.site('blue').loot.find((l) => l.id === 'goldtoilet'); if (s) this.g.loot.spawn('goldtoilet', s.p, s.ry, { site: 'blue', objective: true }); }, 1500);
    }
    if (it.objective && j.type === 'takeover') {
      this.g.hud.call(["THE THRONE! It's... it's still gold. Pick up the biggest piece and GO!"]);
      setTimeout(() => this.g.loot.spawn('bigchair', this.site('mansion').throne, Math.PI, { site: 'mansion', objective: true }), 1200);
    }
  }

  // ---------------- payday ----------------
  async cashIn() {
    const g = this.g, j = this.job, st = this.st;
    const items = [];
    let base = 0, bonus = 0;
    const ev = j.event?.id;
    let throne = false, stamp = false;
    for (const it of [...g.loot.items]) {
      if (!this.counted(it)) continue;
      const w = Math.round(g.loot.worth(it) * (ev === 'lucky' ? 1.5 : 1));
      const want = this.isWanted(it);
      items.push({ name: it.def.name + (it.packed ? ' 📦' : ''), value: w, wanted: want, cond: it.integrity });
      base += w;
      if (want) bonus += Math.round(w * 0.5);
      if (it.id === 'bigchair') throne = true;
      if (it.id === 'stamp') stamp = true;
      st.itemsStolen++;
      g.fx.coinsBurst(g.loot.centerPos(it), 6);
      g.loot.remove(it);
    }
    if (j.type === 'deliver') for (const x of j.list) { items.push(x); base += x.value; }
    const bonuses = [];
    if (bonus) bonuses.push({ name: "The Don's favorites (+50%)", value: bonus });
    const clean = !j.alarmed && j.type !== 'deliver';
    if (clean && base > 0) bonuses.push({ name: 'Ghost bonus (no alarms)', value: Math.round(base * 0.1) });
    if (base >= j.target && j.type !== 'tutorial') bonuses.push({ name: 'Target reached', value: Math.round(j.target * 0.15) });
    if (ev === 'lucky' && base) bonuses.push({ name: '🍀 Lucky night (included)', value: 0 });
    const total = base + bonuses.reduce((a, b) => a + b.value, 0);
    const boss = st.isBoss || throne ? 0 : Math.round(total * BOSS_CUT);
    const gang = total - boss;
    const before = st.debtPaid;
    const reached = this.g.store.payDebt(boss);
    st.cash += gang;
    st.totalStolen += total;
    st.bestHaul = Math.max(st.bestHaul, total);
    st.jobsDone++;
    if (stamp) for (const id of st.owned) st.licenses[id] = 'valid';
    const result = { site: this.site(j.siteId).name, items, bonuses, broken: j.broken ?? [], total, boss, gang, before, after: st.debtPaid, reached, stamp, throne, tutorial: j.type === 'tutorial', target: j.target, isBoss: st.isBoss };
    if (throne) { st.isBoss = true; if (!st.trucksOwned.includes(3)) st.trucksOwned.push(3); }
    if (j.type === 'tutorial') st.tutorial = false;
    CG.completion(this.g.store.completion());
    if (reached.length || throne) CG.happytime();
    this.g.save();
    await g.screens.payday(result);
    if (throne) await g.screens.ending();
    this.endNight();
    // natural break: midgame ad between nights
    if (!result.tutorial) await g.midgameAd();
  }
  endNight() {
    const g = this.g;
    g.hud.endCall();
    this.job = null;
    this.showZone(null);
    g.security.clear();
    this.st.day++;
    g.loot.clear((it) => !this.inGarage(g.loot.centerPos(it)) || it.id === 'crate');
    g.returnHome();
    this.ringing = false;
    setTimeout(() => { if (!this.job) { this.ringing = true; this.ringT = 0; } }, 6000);
    g.save();
  }
  // ---------------- busted ----------------
  bust(m) {
    const g = this.g, st = this.st;
    if (m.mode === 'busted') return;
    const wasCur = m === g.crew.current;
    if (wasCur) g.player.drop();
    m.mode = 'busted';
    m.actor.setEnabled(false);
    const bail = Math.min(12000, 1200 + st.jobsDone * 350);
    st.jailed[m.id] = bail;
    st.timesBusted++;
    if (this.job) this.job.alarmed = true;
    g.hud.big(`${m.name.toUpperCase()} GOT BUSTED!`, `Bail: ${fmt(bail)} at the Lineup board`, '#ff4545');
    g.audio.sad();
    g.fx.dust(m.actor.pos.clone().setY(m.actor.pos.y + 0.8), 14, 0xcfc6ff, 0.6);
    const free = g.crew.members.filter((x) => x.mode !== 'busted');
    if (!free.length) { this.allBusted(); return; }
    if (wasCur) g.crew.switchTo(free.find((x) => x.mode !== 'ride') ?? free[0]);
    g.save();
  }
  async allBusted() {
    const g = this.g, st = this.st;
    // the Don bails out the cheapest member... and adds it to the debt
    const ids = Object.keys(st.jailed).sort((a, b) => st.jailed[a] - st.jailed[b]);
    const freed = ids[0];
    const fee = st.jailed[freed] * 2;
    delete st.jailed[freed];
    st.debt += fee;
    st.jobsFailed++;
    await g.screens.busted({ freed: CREW[freed].name, fee });
    this.job = null;
    this.showZone(null);
    g.security.clear();
    g.loot.clear((it) => !this.inGarage(g.loot.centerPos(it)) || it.id === 'crate');
    st.day++;
    g.returnHome();
    setTimeout(() => { if (!this.job) { this.ringing = true; this.ringT = 0; } }, 5000);
    g.save();
  }
  // ---------------- takeover ----------------
  async startTakeover() {
    const job = { type: 'takeover', siteId: 'mansion', district: 'mansion', wanted: ['shiny', 'boss'], mult: DMULT.mansion, target: 50000, event: null, wantedText: '<b>the Golden Throne</b>' };
    job.quote = "You paid it all?! Hah... Well. Enjoy your freedom. And DON'T you even THINK about my throne.";
    await this.begin(job);
  }
}
