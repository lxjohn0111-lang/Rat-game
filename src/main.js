// CROOKED CREW — game orchestrator: boot/loading, systems, fixed-step loop, driving, menus, CrazyGames SDK hooks.
import './ui/style.css';
import * as THREE from 'three';
import { CG } from './sdk/crazy.js';
import { initPhysics, Physics, G, groups, R } from './game/physics.js';
import { Render } from './gfx/render.js';
import { buildTown } from './world/town.js';
import { simplifierReady } from './sculpt/simplify.js';
import { Assets } from './game/assets.js';
import { Input } from './game/input.js';
import { Audio } from './audio/audio.js';
import { FX } from './game/fx.js';
import { LootManager } from './game/loot.js';
import { DoorSystem, GlassSystem } from './game/doors.js';
import { Crew } from './game/crew.js';
import { Player } from './game/player.js';
import { Security } from './game/npc.js';
import { Abilities } from './game/abilities.js';
import { Truck } from './game/vehicle.js';
import { Interactables } from './game/interact.js';
import { Jobs } from './game/jobs.js';
import { Store } from './game/state.js';
import { HUD, fmt } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { TouchUI } from './ui/touch.js';
import { IS_TOUCH, IS_MOBILE } from './game/device.js';
import { Portraits } from './ui/portrait.js';
import { CharacterRig } from './models/characters.js';
import { ITEMS, itemGeometry } from './game/items.js';
import { CREW_ORDER, MILESTONES } from './game/data.js';
import { toyMaterial } from './sculpt/toymat.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const TIPS = [
  'Tip: Sneak to stay out of sight. Guards see further when you carry loot.',
  "Tip: Fragile stuff breaks when it bumps. Drive gently. It only counts if it gets there!",
  'Tip: Too heavy? Your crew grabs the other end automatically.',
  'Tip: Tina picks locks 3× faster. Gus carries the big stuff.',
  'Tip: Granny Mabel naps... until something goes CRASH.',
  'Tip: Pay off the debt to unlock new districts, recruits and bigger trucks.',
];

class Game {
  constructor() {
    this.time = 0;
    this.mode = 'loading';
    this.speedMul = 1;
    this.canvas = document.getElementById('c');
  }
  setLoad(f, tip) {
    const b = document.querySelector('#load .bar i');
    if (b) b.style.width = Math.round(f * 100) + '%';
    if (tip) document.querySelector('#load .tip').textContent = tip;
  }
  get settings() { return this.store.s.settings; }
  get state() { return this.store.s; }

  async boot() {
    if (IS_TOUCH) document.body.classList.add('touch');
    // no page scrolling, pinch zoom or double-tap zoom while playing
    // block page pan/zoom, but let menu lists scroll
    const scrolls = (el) => {
      for (; el && el !== document.body; el = el.parentElement) {
        if (el.classList?.contains('tc')) return false;
        if (el.scrollHeight > el.clientHeight + 1) { const o = getComputedStyle(el).overflowY; if (o === 'auto' || o === 'scroll') return true; }
      }
      return false;
    };
    document.addEventListener('touchmove', (e) => { if (e.target?.tagName !== 'INPUT' && !scrolls(e.target)) e.preventDefault(); }, { passive: false });
    for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    this.setLoad(0.03, TIPS[Math.floor(Math.random() * TIPS.length)]);
    await Promise.race([CG.init(), wait(5000)]);
    CG.loadingStart();
    this.store = new Store();
    this.store.load();
    const st = this.store.s;
    await Promise.all([initPhysics(), simplifierReady]);
    this.setLoad(0.08);
    // quality: auto picks from device memory / cores and adapts at runtime
    const q = st.settings.quality === 'auto' ? this.autoQuality() : st.settings.quality;
    this.render = new Render(this.canvas, q);
    this.scene = this.render.scene;
    this.lm = this.render.lm;
    this.phys = new Physics();
    this.assets = new Assets();
    // essential assets build in workers while the town builds on the main thread
    const team = this.teamIds();
    const first = st.tutorial ? ['tina', 'gus', 'boss'] : team.map((id) => this.store.outfitLook(id));
    const props = st.tutorial ? [...new Set(this.blueProps())] : [];
    const ess = [...first.map((id) => ['char', id]), ...props.map((id) => ['prop', id])];
    let done = 0;
    const essP = Promise.all(ess.map(([k, id]) => this.assets.build(k, id).then(() => { done++; this.setLoad(0.35 + (done / ess.length) * 0.55); })));
    await frame();
    this.setLoad(0.15, 'Building Millbrook Heights...');
    await frame();
    this.town = buildTown(this.phys, this.lm, this.scene);
    this.setLoad(0.35, 'Waking up the crew...');
    await frame();
    this.input = new Input(this.canvas);
    this.audio = new Audio();
    this.fx = new FX(this.scene);
    this.loot = new LootManager(this);
    this.doors = new DoorSystem(this, this.town.doors);
    this.glass = new GlassSystem(this, this.town.glass);
    this.portraits = new Portraits();
    this.hud = new HUD(this);
    this.screens = new Screens(this);
    this.touch = new TouchUI(this);
    if (IS_TOUCH) this.touch.enable();
    else window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.input.touch) this.touch.enable(); });
    this.crew = new Crew(this);
    this.player = new Player(this);
    this.security = new Security(this);
    this.abilities = new Abilities(this);
    this.interactables = new Interactables(this);
    this.jobs = new Jobs(this);
    const gs = this.town.sites.garage;
    this.truck = new Truck(this, st.truckLevel, st.truckColor, gs.truckSpot.p.clone(), gs.truckSpot.ry);
    this.setupStations();
    this.setupDebtSign();
    this.phys.onStep.push((dt) => this.afterStep(dt));
    this.input.onLockChange = (locked) => this.onLock(locked);
    CG.onSettings(() => this.applySettings());
    window.addEventListener('resize', () => this.render.resize());
    // resume audio on the first gesture (autoplay policy)
    const unlockAudio = () => { this.audio.init(); this.applySettings(); };
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlockAudio);
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyP' && (this.mode === 'foot' || this.mode === 'drive') && !this.screens.isOpen) this.screens.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.audio.suspend(); else if (!this.adPlaying) this.audio.resume(); });
    await essP;
    this.setLoad(0.95, 'Almost there...');
    // start straight in gameplay
    if (st.tutorial) this.jobs.startTutorial();
    else { this.returnHome(); this.jobs.ringing = true; }
    this.player.possess(this.crew.current, false);
    for (const m of this.crew.members) this.portraits.make(m.look);
    if (this.assets.has('char', 'boss')) this.portraits.make('boss');
    this.hud.crewChanged();
    this.applySettings();
    // warm up shaders
    try { this.render.renderer.compile(this.scene, this.render.camera); } catch (e) {}
    this.mode = 'foot';
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    this.setLoad(1);
    await wait(150);
    const L = document.getElementById('load');
    L.style.opacity = 0; setTimeout(() => L.remove(), 650);
    CG.loadingStop();
    this.hud.ctp.classList.remove('hidden');
    this.dailyBonus();
    // stream everything else in the background
    this.background();
  }
  autoQuality() {
    const mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 4;
    if (IS_MOBILE || CG.deviceType() !== 'desktop') return 'mobile';
    if (mem <= 4 || cores <= 4) return 'medium';
    return 'high';
  }
  blueProps() { return ['goldtoilet', 'tv', 'vase', 'boombox', 'fridge', 'cake', 'teddy', 'duck', 'gnome', 'flamingo']; }
  teamIds() { const st = this.store.s; const t = st.team.filter((id) => st.owned.includes(id) && !st.jailed[id]); return t.length ? t : [st.owned.find((id) => !st.jailed[id]) ?? 'gus']; }
  async background() {
    const st = this.store.s;
    const list = [['char', 'boss'], ['prop', 'bigchair']];
    for (const id of st.owned) list.push(['char', this.store.outfitLook(id)]);
    for (const id of ['granny', 'guard', 'clerk', 'guard2', 'cop']) list.push(['char', id]);
    // props of every site, nearest districts first
    const order = ['blue', 'yellow', 'granny', 'quickbuy', 'rewind', 'laundro', 'cluckin', 'dmv', 'bowling', 'mansion'];
    for (const s of order) for (const l of this.town.sites[s].loot) if (!ITEMS[l.id].proc) list.push(['prop', l.id]);
    list.push(['prop', 'goldgnome']);
    for (const id of CREW_ORDER) list.push(['char', id]);
    const seen = new Set();
    for (const [k, id] of list) {
      const key = k + id; if (seen.has(key)) continue; seen.add(key);
      await this.assets.build(k, id);
      if (k === 'char' && CREW_ORDER.includes(id.split('@')[0]) && !this.portraits.has(id)) { await wait(30); this.portraits.make(id); if (this.crew.members.some((m) => m.look === id)) this.hud.crewChanged(); }
      if (k === 'char' && id === 'boss') this.portraits.make('boss');
      await wait(10);
    }
  }
  dailyBonus() {
    const st = this.store.s;
    const today = new Date().toISOString().slice(0, 10);
    if (st.lastDay === today) return;
    const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const first = !st.lastDay;
    st.streak = st.lastDay === y ? st.streak + 1 : 1;
    st.lastDay = today;
    if (!first && !st.tutorial) {
      const bonus = Math.min(7, st.streak) * 500 * (1 + st.milestones * 0.35);
      st.cash += Math.round(bonus);
      setTimeout(() => this.hud.toast(`🔥 Day ${st.streak} streak! Daily bonus +${fmt(bonus)}`, 'gold', 5), 1500);
    }
    this.save();
  }
  save() { this.store.save(); }

  // ---------------- garage stations ----------------
  setupStations() {
    const gs = this.town.sites.garage, S = gs.stations;
    const I = this.interactables;
    I.add({ ...S.lineup, title: 'THE LINEUP', use: () => this.screens.lineup() });
    I.add({ ...S.bench, title: 'WORKBENCH', use: () => this.screens.bench() });
    I.add({ ...S.wardrobe, title: "'80s WARDROBE", use: () => this.screens.wardrobe() });
    I.add({ ...S.debt, title: 'THE DEBT', use: () => this.screens.debt() });
    I.add({ ...S.phone, title: 'PAY PHONE', labelFn: () => this.jobs.phoneLabel(), use: () => this.jobs.usePhone() });
  }
  // the long-term goal painted big in the hideout: debt left + the throne
  setupDebtSign() {
    const b = this.town.sites.garage.debtBoard;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    this.debtCanvas = c;
    const tex = (this.debtTex = new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.15, 1.15, 1.15) }));
    m.position.copy(b.p); m.rotation.y = b.ry;
    this.scene.add(m);
    this.drawDebtSign();
  }
  drawDebtSign() {
    const st = this.store.s, c = this.debtCanvas, x = c.getContext('2d');
    x.fillStyle = '#1b1530'; x.fillRect(0, 0, 1024, 512);
    x.strokeStyle = '#ffcf3a'; x.lineWidth = 14; x.strokeRect(14, 14, 996, 484);
    x.textAlign = 'center';
    x.font = '700 64px Lilita, Impact, sans-serif'; x.fillStyle = '#ffcf3a';
    x.fillText(st.isBoss ? 'YOU ARE THE DON' : 'WE OWE THE DON', 512, 100);
    x.font = '700 120px Lilita, Impact, sans-serif'; x.fillStyle = '#fff';
    x.fillText(st.isBoss ? '👑 $0 👑' : fmt(st.debt - st.debtPaid), 512, 240);
    const p = st.debtPaid / st.debt;
    x.fillStyle = '#3a2f5c'; x.fillRect(90, 290, 844, 60);
    x.fillStyle = '#ffcf3a'; x.fillRect(90, 290, 844 * p, 60);
    x.strokeStyle = '#000'; x.lineWidth = 6; x.strokeRect(90, 290, 844, 60);
    for (const m of MILESTONES) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(90 + 844 * (m.at / st.debt) - 2, 290, 4, 60); }
    x.font = '700 40px Lilita, Impact, sans-serif'; x.fillStyle = '#ff4f8b';
    const nm = this.store.nextMilestone();
    x.fillText(st.isBoss ? 'Millbrook is ours.' : nm ? `NEXT: ${nm.title}` : 'STEAL THE GOLDEN THRONE!', 512, 420);
    x.font = '600 28px Poppins, sans-serif'; x.fillStyle = '#fff';
    x.fillText('Pay it off → THE TAKEOVER', 512, 470);
    this.debtTex.needsUpdate = true;
  }

  // ---------------- crew / truck management ----------------
  spawnCrew(ids, at, yaw) {
    this.crew.spawn(ids, at, yaw);
    this.crew.current.mode = 'player';
    this.player.possess(this.crew.current, false);
    this.hud.crewChanged();
  }
  returnHome() {
    const gs = this.town.sites.garage;
    if (this.truck.driver) this.forceExitTruck();
    this.truck.teleport(gs.truckSpot.p.clone(), gs.truckSpot.ry);
    this.spawnCrew(this.teamIds(), gs.spawn.p.clone(), gs.spawn.ry);
    this.mode = this.screens?.isOpen ? this.mode : 'foot';
    this.drawDebtSign();
  }
  respawnTeam() {
    const cur = this.crew.current?.actor.pos.clone() ?? this.town.sites.garage.spawn.p.clone();
    const yaw = this.crew.current?.actor.yaw ?? 0;
    const ids = this.teamIds();
    Promise.all(ids.map((id) => this.assets.char(this.store.outfitLook(id)))).then(() => {
      this.spawnCrew(ids, cur, yaw);
      this.hud.toast('New crew lineup ready!', 'good');
    });
  }
  async changeOutfit(id) {
    const look = this.store.outfitLook(id);
    this.hud.toast('Tailoring the new outfit... ✂️', 'info');
    await this.assets.char(look);
    this.portraits.make(look);
    const m = this.crew.members.find((x) => x.id === id);
    if (m && m.mode !== 'ride') {
      const ids = this.crew.members.map((x) => x.id);
      const curId = this.crew.current.id;
      const p = this.crew.current.actor.pos.clone(), yaw = this.crew.current.actor.yaw;
      this.spawnCrew(ids, p, yaw);
      const c = this.crew.members.find((x) => x.id === curId);
      if (c && c !== this.crew.current) this.crew.switchTo(c);
    }
    this.hud.toast(`Lookin' fresh! ✨`, 'good');
  }
  rebuildTruck() {
    const st = this.store.s, gs = this.town.sites.garage;
    this.truck.rebuild(st.truckLevel, st.truckColor);
    this.truck.teleport(gs.truckSpot.p.clone(), gs.truckSpot.ry);
    this.fx.sparkle(this.truck.pos().setY(1.5), 0xffd35f, 30);
  }
  async ensureBoss() {
    if (this.bossRig) return;
    await Promise.all([this.assets.char('boss'), this.assets.prop('bigchair')]);
    const o = this.town.sites.office;
    const throne = new THREE.Mesh(itemGeometry('bigchair'), toyMaterial());
    throne.position.copy(o.bossSeat.p).add(new THREE.Vector3(0, 0, -0.25).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.bossSeat.ry));
    throne.rotation.y = o.bossSeat.ry;
    throne.castShadow = throne.receiveShadow = true;
    this.scene.add(throne);
    this.bossRig = new CharacterRig('boss');
    this.bossRig.root.position.copy(o.bossSeat.p).add(new THREE.Vector3(0, 0.52 - this.bossRig.meta.hipY, 0.05));
    this.bossRig.root.rotation.y = o.bossSeat.ry;
    this.scene.add(this.bossRig.root);
  }
  startCutscene() { this.cutT = 0; this.cutActive = true; this.audio.setScene?.('menu'); }
  endCutscene() { this.cutActive = false; this.audio.setScene?.('game'); }

  // ---------------- driving ----------------
  enterTruck(m) {
    const t = this.truck;
    if (t.driver || this.mode !== 'foot') return;
    if (t.flipT > 0.5) { t.flipUpright(); this.hud.toast('Flipped the truck back over!', 'info'); return; }
    this.player.drop();
    this.mode = 'drive';
    t.driver = m; m.mode = 'ride'; m.seat = t.seats[0];
    m.actor.col.setEnabled(false);
    let si = 1;
    for (const o of this.crew.members) {
      if (o === m || si >= t.seats.length) continue;
      if ((o.mode === 'follow' || o.mode === 'help') && o.actor.pos.distanceTo(m.actor.pos) < 30) { o.mode = 'ride'; o.seat = t.seats[si++]; o.actor.col.setEnabled(false); o.helping = null; }
    }
    t.camPos.copy(this.render.camera.position);
    const f = t.forward(); t.camYaw = 0;
    this.player.arms.visible = false;
    this.player.setBodyHidden(false);
    this.hud.prompt(null); this.hud.ring(-1);
    this.audio.door(true);
    if (!this.crew.licensed(m)) this.hud.toast(`${m.name} has no valid license... steering will be wobbly!`, 'warn', 3.5);
  }
  exitTruck(force = false) {
    const t = this.truck, m = t.driver;
    if (!m) return;
    if (!force && Math.abs(t.speed) > 4) { this.hud.toast('Slow down first! (SPACE to brake)', 'warn'); return; }
    const f = t.forward(), yaw = Math.atan2(f.x, f.z);
    const free = (p) => {
      const hits = [];
      this.phys.world.intersectionsWithShape({ x: p.x, y: p.y + 0.9, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.28), (c) => { hits.push(c); return true; }, undefined, groups(0xffff, G.STATIC | G.VEH | G.DOOR));
      return !hits.length;
    };
    const cands = [t.exitPoint(1), t.exitPoint(-1), t.toWorld(new THREE.Vector3(0, 0.3 - 0.75, t.D.bedZ0 - 1.3)), t.toWorld(new THREE.Vector3(0, 0.3 - 0.75, t.D.zf + 1.4)), t.toWorld(new THREE.Vector3(0, 2.6, 0))];
    const ground = (p) => { const h = this.phys.ray({ x: p.x, y: p.y + 2.5, z: p.z }, { x: 0, y: -1, z: 0 }, 6, groups(0xffff, G.STATIC)); return h ? new THREE.Vector3(p.x, h.point.y + 0.02, p.z) : p.clone(); };
    let spot = null;
    for (const c of cands) { const g = ground(c); if (free(g)) { spot = g; break; } }
    if (!spot) spot = ground(cands[cands.length - 1]);
    this.mode = 'foot';
    t.driver = null;
    m.seat = null; m.mode = 'player';
    m.actor.col.setEnabled(true);
    m.actor.place(spot, yaw);
    m.actor.rig.root.rotation.set(0, yaw, 0);
    let k = 0;
    for (const o of this.crew.members) {
      if (o.mode !== 'ride') continue;
      const off = new THREE.Vector3(Math.cos(k * 1.3) * 1.6, 0, Math.sin(k * 1.3) * 1.6 - 1); k++;
      let p = ground(t.toWorld(new THREE.Vector3(off.x * 1.4 + (off.x > 0 ? 1.4 : -1.4), 0, t.D.bedZ0 - 1 - k * 0.8)));
      if (!free(p)) p = spot.clone().add(new THREE.Vector3(Math.cos(k * 2) * 1.1, 0.1, Math.sin(k * 2) * 1.1));
      o.mode = 'follow'; o.seat = null;
      o.actor.col.setEnabled(true);
      o.actor.place(p, yaw);
      o.actor.rig.root.rotation.set(0, yaw, 0);
    }
    const p = this.player;
    p.blend = 0; p.blendFrom.copy(this.render.camera.position); p.blendFromQ.copy(this.render.camera.quaternion);
    p.yaw = yaw + Math.PI; p.pitch = -0.1;
    p.setBodyHidden(!p.tp);
    this.audio.engine(false);
    this.audio.door(false);
    this.crew.crumbs = [];
    if (this.render.camera.fov !== this.settings.fov) { this.render.camera.fov = this.settings.fov; this.render.camera.updateProjectionMatrix(); }
  }
  forceExitTruck() { if (this.truck.driver) this.exitTruck(true); }
  driveUpdate(dt) {
    const t = this.truck, inp = this.input;
    if (inp.hit('KeyE') || inp.hit('KeyF')) { this.exitTruck(); return; }
    if (inp.hit('KeyH')) { this.audio.horn(this.store.s.upgrades.horn > 0); this.noise(t.pos(), 22, 'loud'); }
    if (inp.hit('KeyR')) { if (t.flipT > 0.3 || Math.abs(t.speed) < 2) { t.flipUpright(); this.audio.whoosh(); } }
    if (t.flipT > 2.5) this.hud.toast(this.input.touch ? 'Truck flipped! Tap FLIP to flip it back.' : 'Truck flipped! Press R to flip it back.', 'warn', 1.5), (t.flipT = 0.4);
    if (inp.hit('Tab')) this.hud.toast("Can't switch while driving. Pull over first!", 'info');
    t.camera(dt, this.render.camera);
    const z = inp.moveZ();
    this.audio.engine(true, Math.min(1, Math.abs(t.speed) / 18), Math.abs(z));
  }
  placeRiders(dt) {
    const t = this.truck;
    t.group.updateMatrixWorld(true);
    for (const m of this.crew.members) {
      if (m.mode !== 'ride' || !m.seat) continue;
      const a = m.actor;
      const p = m.seat.p.clone().applyMatrix4(t.group.matrixWorld);
      p.y -= a.rig.meta.hipY - 0.08;
      a.rig.root.position.copy(p);
      a.rig.root.quaternion.copy(t.group.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.seat.ry));
      a.pos.copy(p); a.prev.copy(p);
      a.body.setNextKinematicTranslation({ x: p.x, y: p.y - 5, z: p.z });
    }
  }

  // ---------------- hooks used by systems ----------------
  noise(pos, r, kind) { if (this.security.site) this.security.noise(pos, r, kind); }
  bust(m) { this.jobs.bust(m); }
  doorPolicy(d) {
    if (d.forever) return { ok: false, msg: 'Locked tight. Nothing for us in there.' };
    const site = (d.id ?? '').split(':')[0];
    const j = this.jobs.job;
    if (site === 'mansion' && !this.store.s.takeover && !(j && j.siteId === 'mansion')) return { ok: false, msg: "The Don's mansion! Pay off the debt first..." };
    if (!j) return { ok: false, msg: 'Not tonight. Wait for the Don\'s call.' };
    if (j.siteId !== site) return { ok: false, msg: `Not on tonight's list. Go to ${this.town.sites[j.siteId].name}!` };
    return { ok: true };
  }
  onDoorUnlocked(d) {
    if (d.alarm && this.security.site && this.security.emp <= 0) this.security.alarm(d.center.clone(), 'DOOR ALARM!', 38);
    this.noise(d.center, 3, 'door');
  }
  onAlarm() { if (this.jobs.job) this.jobs.job.alarmed = true; }
  onGlassBroken(p) {
    this.audio.glass();
    this.noise(p.pos, 14, 'loud');
    const s = this.security.site;
    if (p.alarm && s && p.pos.distanceTo(s.center) < s.radius + 6 && this.security.emp <= 0) this.security.alarm(p.pos.clone(), 'WINDOW ALARM!', 40);
    this.player.camShake = Math.max(this.player.camShake, 0.3);
  }
  onLootImpact(it, dv, p) {
    this.audio.impact(dv, it.mass);
    if (dv > 5.5) this.noise(p, Math.min(16, dv * 1.6), dv > 8 ? 'loud' : 'crash');
  }
  onLootDamaged(it, dmg, p) {
    const lost = Math.round((it.value * 0.75 * Math.min(dmg, it.integrity + dmg)) / 10) * 10;
    if (lost >= 10) this.hud.float(p, '-' + fmt(lost), 'minus');
  }
  onLootBroken(it, p) {
    this.audio.smash();
    this.store.s.itemsBroken++;
    this.hud.toast(`💥 ${it.def.name} smashed! (-${fmt(it.value)})`, 'bad');
    this.player.camShake = Math.max(this.player.camShake, 0.35);
    const j = this.jobs.job;
    if (j && it.id !== 'crate') (j.broken = j.broken || []).push({ name: it.def.name, value: it.value });
    this.jobs.onBroken(it);
    this.noise(p, 12, 'loud');
  }
  onLootRemovedWhileHeld(it) { if (this.player.held === it) this.player.held = null; }
  onGrab(it) { if (it.def.fragile >= 0.8 && !it.packed) this.hud.toast(`Careful, ${it.def.name.toLowerCase()} is super fragile!`, 'warn', 2); }
  onDrop() {}
  onPunchActor(actor, dir) {
    const n = [...this.security.npcs, ...this.security.cops].find((x) => x.actor === actor);
    if (n) {
      this.audio.thud(0.7);
      if (n.kind === 'granny') { this.hud.toast('Granny is unimpressed. 👵', 'warn'); this.security.wake(n, actor.pos); return; }
      if (n.state === 'sleep') { this.security.wake(n, actor.pos); return; }
      actor.extForce.addScaledVector(dir.clone().setY(0).normalize(), 14);
      n.sus = Math.min(1, n.sus + 0.6);
      return;
    }
    actor.extForce.addScaledVector(dir.clone().setY(0).normalize(), 18);
    actor.rig.say(0.6);
    this.audio.grunt();
  }
  afterStep(dt) {
    this.loot.fixedAfter(dt);
    const P = this.phys;
    P.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = P.colliderData.get(h1), b = P.colliderData.get(h2);
      if (!a || !b) return;
      const gl = a.type === 'glass' ? a : b.type === 'glass' ? b : null;
      if (!gl || gl.pane.broken) return;
      const o = gl === a ? b : a;
      let v = null;
      if (o.type === 'loot') { const lv = o.item.body.linvel(); if (Math.hypot(lv.x, lv.y, lv.z) > 3.2 || o.item.mass > 40) v = new THREE.Vector3(lv.x, lv.y, lv.z).normalize(); }
      else if (o.type === 'veh') { if (Math.abs(o.truck.speed) > 2) v = o.truck.forward(); }
      if (v) this.glass.break(gl.pane, v);
    });
  }

  // ---------------- menus / pause / ads ----------------
  enterMenu(mode = 'menu') {
    if (this.mode !== 'menu' && this.mode !== 'cutscene') this.prevMode = this.mode;
    this.mode = mode;
    this.input.unlock();
    this.touch?.cancelAll();
    this.input.keys.clear(); this.input.vkeys.clear();
    CG.gameplayStop();
    this.hud.prompt(null); this.hud.ring(-1);
    this.audio.engine(false);
    this.hud.ctp.classList.add('hidden');
  }
  exitMenu() {
    this.mode = this.prevMode && this.prevMode !== 'loading' ? this.prevMode : 'foot';
    if (this.mode === 'drive' && !this.truck.driver) this.mode = 'foot';
    this.input.lock();
    this.last = performance.now();
  }
  onLock(locked) {
    if (locked) { this.hud.ctp.classList.add('hidden'); if (this.mode === 'foot' || this.mode === 'drive') CG.gameplayStart(); return; }
    if ((this.mode === 'foot' || this.mode === 'drive') && !this.screens.isOpen) {
      setTimeout(() => { if (!this.input.locked && !this.screens.isOpen && (this.mode === 'foot' || this.mode === 'drive')) this.screens.pause(); }, 120);
    }
  }
  // auto quality: render fewer pixels when frames are slow (phones), more when there is headroom
  adaptResolution(raw) {
    if (this.settings.quality !== 'auto' || !(this.mode === 'foot' || this.mode === 'drive') || raw > 0.5) { this.dyn = null; return; }
    const d = (this.dyn ??= { t: 0, n: 0 });
    d.t += raw; d.n++;
    if (d.t < 2) return;
    const fps = d.n / d.t, r = this.render, cur = r.dynScale ?? 1;
    this.dyn = null;
    let next = cur;
    if (fps < 27) next = Math.max(0.5, cur - 0.12);
    else if (fps > 52 && cur < 1) next = Math.min(1, cur + 0.08);
    if (next !== cur) { r.dynScale = next; r.resize(); }
  }
  adStart() { this.adPlaying = true; this.audio.setMuted(true); this.audio.suspend(); this.pausedForAd = true; }
  adEnd() { this.adPlaying = false; this.pausedForAd = false; this.audio.resume(); this.applySettings(); this.last = performance.now(); }
  rewardedAd() { return CG.ad('rewarded', { onStart: () => this.adStart(), onEnd: () => this.adEnd() }); }
  async midgameAd() {
    if (!CG.ready) return;
    const now = performance.now();
    if (this.lastAd && now - this.lastAd < 180000) return;
    this.lastAd = now;
    await CG.ad('midgame', { onStart: () => this.adStart(), onEnd: () => this.adEnd() });
  }
  applySettings(quality = false) {
    const s = this.settings;
    this.audio.vol = s.vol; this.audio.musicVol = s.music;
    this.audio.setMuted(CG.muted || this.adPlaying);
    if (quality) this.render.setQuality(s.quality === 'auto' ? this.autoQuality() : s.quality);
    this.save();
  }

  // ---------------- main loop ----------------
  fixedFn = (fdt) => {
    this.abilities.fixed(fdt);
    this.player.fixed(fdt);
    this.crew.fixed(fdt);
    if (this.security.site) this.security.fixed(fdt);
    this.truck.fixed(fdt);
    this.doors.fixed(fdt);
  };
  // headless testing helper: fast-forward game time without rendering
  simulate(sec) {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      this.time += 1 / 60;
      this.phys.step(1 / 60, this.fixedFn);
      if (this.mode === 'foot') this.player.update(1 / 60, 1);
      else if (this.mode === 'drive') this.driveUpdate(1 / 60);
      this.placeRiders(1 / 60);
      this.crew.render(1, 1 / 60);
      if (this.security.site) this.security.render(1, 1 / 60);
      this.jobs.update(1 / 60);
      this.input.hits.clear(); this.input.mhit = [false, false, false];
    }
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const raw = Math.max(0, (now - this.last) / 1000);
    let dt = Math.min(0.05, raw);
    this.last = now;
    this.adaptResolution(raw);
    if (this.pausedForAd) { this.input.endFrame(); return; }
    const playing = this.mode === 'foot' || this.mode === 'drive';
    if (playing) this.input.edgeTurn(dt);
    const T0 = performance.now();
    if (playing) {
      this.time += dt;
      this.phys.step(dt, this.fixedFn);
    }
    const T1 = performance.now();
    const alpha = this.phys.alpha;
    const cam = this.render.camera;
    if (this.mode === 'cutscene' && this.cutActive) {
      this.cutT += dt;
      const o = this.town.sites.office.cam;
      const k = Math.min(1, this.cutT / 6);
      cam.position.copy(o.p).add(new THREE.Vector3(0.35 - k * 0.5, 0.05 - k * 0.12, 0.6 - k * 0.7));
      cam.lookAt(o.look);
      if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
      this.bossRig?.update(dt, { sit: 1, point: this.bossRig.talk > 0 ? 0.6 : 0 });
    } else if (this.mode === 'drive') {
      this.player.arms.visible = false;
      this.driveUpdate(dt);
    } else if (this.mode === 'foot') {
      this.player.update(dt, alpha);
    }
    if (this.mode === 'drive' || this.mode === 'foot') this.placeRiders(dt);
    this.crew.render(alpha, dt);
    if (this.security.site) this.security.render(alpha, dt);
    this.doors.render();
    this.abilities.update(dt);
    this.truck.update(dt);
    this.fx.update(dt);
    if (playing) this.jobs.update(dt);
    if (this.store.s.debtPaid !== this.lastDebtDrawn) { this.lastDebtDrawn = this.store.s.debtPaid; this.drawDebtSign(); }
    this.touch.update();
    this.hud.update(dt);
    // music intensity
    const sec = this.security;
    const inten = !this.jobs.job ? 0 : sec.heat >= 100 || sec.npcs.some((n) => n.state === 'chase') ? 2 : this.jobs.job.arrived ? 1 : 0;
    this.audio.setIntensity?.(inten);
    if (sec.site && sec.heat >= 100) this.audio.siren(true, sec.cops.length ? 1 : 0.35);
    // lights + shadows follow the camera
    this.lm.update(cam, dt);
    this.render.followShadow(cam.position);
    const T2 = performance.now();
    this.render.render(dt);
    const T3 = performance.now();
    const pf = (this.perf ??= { n: 0, step: 0, upd: 0, ren: 0, dt: 0 });
    pf.n++; pf.step += T1 - T0; pf.upd += T2 - T1; pf.ren += T3 - T2; pf.dt += dt;
    this.input.endFrame();
  }
}

const game = new Game();
window.__game = game;
if (import.meta.env.DEV) window.__THREE = THREE; // dev tools (floor plans)
game.boot().catch((e) => {
  console.error(e);
  const t = document.querySelector('#load .tip');
  if (t) t.textContent = 'Oops, something broke: ' + (e?.message ?? e);
});
