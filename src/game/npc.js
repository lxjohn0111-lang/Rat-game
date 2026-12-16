// Opposition: security guards, Granny Mabel, sleepy clerks, cops + police car, security cameras, laser tripwires, heat.
import * as THREE from 'three';
import { Actor, NavGrid } from './actor.js';
import { G, groups, ALL } from './physics.js';
import { ToyKit } from '../world/kit.js';
import { toyMaterial } from '../sculpt/toymat.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const EYE = (a) => new THREE.Vector3(a.pos.x, a.pos.y + a.eye, a.pos.z);
const CHEST = (a) => new THREE.Vector3(a.pos.x, a.pos.y + a.h * 0.62, a.pos.z);

class NPC {
  constructor(sys, look, pos, yaw, kind) {
    this.sys = sys; this.game = sys.game;
    this.kind = kind;
    this.actor = new Actor(sys.game, look, { npc: true, kind });
    this.actor.place(pos, yaw);
    this.home = pos.clone(); this.homeYaw = yaw;
    this.state = 'idle'; this.t = 0;
    this.sus = 0; this.target = null; this.lost = 0;
    this.sleepT = 0; this.path = null; this.pi = 0; this.repath = 0;
    this.speed = 3.2;
    this.icon = null;
  }
  get pos() { return this.actor.pos; }
  moveTo(dt, target, speed, o = {}) {
    const a = this.actor, g = this.game;
    let goal = target;
    const nav = this.sys.nav;
    const direct = g.phys.los(new THREE.Vector3(a.pos.x, a.pos.y + 0.6, a.pos.z), new THREE.Vector3(target.x, target.y + 0.6, target.z), groups(ALL, G.STATIC));
    if (!direct && nav) {
      this.repath -= dt;
      if (!this.path || this.repath <= 0 || (this.pathGoal && this.pathGoal.distanceTo(target) > 1.5)) {
        this.path = nav.path(a.pos, target); this.pi = 0; this.repath = 0.8; this.pathGoal = target.clone();
      }
      if (this.path && this.path.length) {
        while (this.pi < this.path.length - 1 && a.pos.distanceTo(this.path[this.pi]) < 0.6) this.pi++;
        goal = this.path[this.pi];
      }
    } else this.path = null;
    _v.set(goal.x - a.pos.x, 0, goal.z - a.pos.z);
    const d = _v.length();
    const wish = new THREE.Vector3();
    if (d > (o.stop ?? 0.3)) wish.copy(_v).multiplyScalar(speed / d);
    g.doors.autoOpen(a.pos, 1.1);
    a.step(dt, wish, { jump: a.grounded && a.hspeed() < 0.3 && wish.lengthSq() > 1 && this.stuckT > 0.6 });
    this.stuckT = a.hspeed() < 0.3 && wish.lengthSq() > 1 ? (this.stuckT ?? 0) + dt : 0;
    if (wish.lengthSq() > 0.01) a.faceTowards(wish.x, wish.z, dt, 8);
    return d;
  }
  // can this NPC see crew member m?
  sees(m, range, fov) {
    const a = this.actor, b = m.actor;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dy = b.pos.y - a.pos.y;
    const d = Math.hypot(dx, dz);
    if (d > range || Math.abs(dy) > 3) return 0;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const dot = (fx * dx + fz * dz) / Math.max(1e-3, d);
    if (d > 1.4 && dot < Math.cos(fov)) return 0;
    if (!this.game.phys.los(EYE(a), CHEST(b))) return 0;
    return 1 - d / range;
  }
  dispose() { this.actor.dispose(); }
}

export class Security {
  constructor(game) {
    this.game = game;
    this.npcs = [];
    this.cams = [];
    this.lasers = [];
    this.cops = [];
    this.car = null;
    this.heat = 0;
    this.alarmT = 0;
    this.policeT = -1;
    this.nav = null;
    this.site = null;
    this.emp = 0;
    this.mods = {};
    this.chasing = 0;
  }
  // -------- setup per job --------
  setup(site, mods = {}) {
    this.clear();
    const g = this.game;
    this.site = site; this.mods = mods;
    if (!site) return;
    const y = site.center?.y ?? 0.2;
    this.nav = new NavGrid(g.phys, site.center.x, site.center.z, site.radius + 6, 0.45, y);
    for (const gd of site.guards) {
      const n = new NPC(this, gd.look, gd.route[0].clone(), 0, 'guard');
      n.route = gd.route; n.ri = 0; n.state = 'patrol'; n.speed = 2.1;
      if (mods.sleepy) { n.state = 'sleep'; n.sleepT = 9999; }
      if (mods.disco) n.state = 'dance';
      if (mods.donut) { n.state = 'donut'; }
      this.npcs.push(n);
    }
    if (site.granny && !mods.bingo) {
      const gr = new NPC(this, 'granny', site.granny.p.clone(), site.granny.ry, 'granny');
      gr.state = mods.grannyAwake ? 'patrol' : 'sleep';
      gr.sleepT = 9999; gr.speed = 4.9;
      gr.route = [site.granny.p.clone(), site.center.clone().setY(site.granny.p.y)];
      gr.ri = 0;
      this.npcs.push(gr);
    }
    for (const s of site.sleepers ?? []) {
      const n = new NPC(this, s.look, s.p.clone(), s.ry, 'sleeper');
      n.state = 'sleep'; n.sleepT = 9999; n.sit = s.chair;
      this.npcs.push(n);
    }
    for (const c of site.cams) this.cams.push(this.makeCam(c));
    for (const l of site.lasers) this.lasers.push(this.makeLaser(l));
    if (mods.powercut) { this.emp = 9999; g.lm.sources.forEach((s) => { if (s.tag === site.id) s.on = false; }); }
  }
  clear() {
    for (const n of this.npcs) n.dispose();
    for (const c of this.cops) c.dispose();
    this.npcs = []; this.cops = [];
    for (const c of this.cams) c.group.parent?.remove(c.group);
    for (const l of this.lasers) l.mesh.parent?.remove(l.mesh);
    this.cams = []; this.lasers = [];
    if (this.car) { this.car.group.parent?.remove(this.car.group); this.car = null; }
    this.heat = 0; this.alarmT = 0; this.policeT = -1; this.emp = 0;
    if (this.site) this.game.lm.sources.forEach((s) => { if (s.tag === this.site.id) s.on = true; });
    this.site = null; this.nav = null;
    this.game.audio?.siren(false);
    this.game.audio?.alarm(false);
  }
  makeCam(c) {
    const k = new ToyKit();
    k.tbox(0xe8e8ec, 0, 0, -0.18, 0.12, 0.16, 0.08, { r: 0.02 });
    k.tbox(0xe8e8ec, 0, 0, 0, 0.18, 0.16, 0.34, { r: 0.05 });
    k.tcyl(0x1a1a1e, 0, 0, 0.19, 0.06, 0.06, 0.06, { rx: Math.PI / 2, seg: 14 });
    k.tsph(0x3a5a8a, 0, 0, 0.22, 0.04, { rough: 0.05, metal: 0.5 });
    const group = new THREE.Group();
    group.position.copy(c.p);
    const head = new THREE.Mesh(k.geometry(), toyMaterial());
    head.castShadow = true;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.2) }));
    led.position.set(0.06, 0.06, 0.12);
    head.add(led);
    const coneLen = 11;
    const coneGeo = new THREE.ConeGeometry(Math.tan(0.42) * coneLen, coneLen, 24, 1, true);
    coneGeo.translate(0, -coneLen / 2, 0); coneGeo.rotateX(-Math.PI / 2); coneGeo.rotateX(Math.PI);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.z = 0.2;
    head.add(cone);
    group.add(head);
    this.game.scene.add(group);
    return { ...c, group, head, cone, coneMat, led, t: Math.random() * 6, spot: 0, pitch: 0.55 };
  }
  makeLaser(l) {
    const d = new THREE.Vector3().subVectors(l.b, l.a);
    const L = d.length();
    const geo = new THREE.CylinderGeometry(0.012, 0.012, L, 6, 1, true);
    geo.rotateZ(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.15, 0.15), transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(l.a).add(l.b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize());
    this.game.scene.add(mesh);
    return { ...l, mesh, cd: 0 };
  }
  // -------- alarms & heat --------
  addHeat(v, why, pos) {
    if (this.game.mode === 'cutscene') return;
    const before = this.heat;
    this.heat = Math.min(100, this.heat + v * (this.mods.heat ? 1.4 : 1));
    if (why && before < 100) this.game.hud.alert(why);
    if (pos) for (const n of this.npcs) if (n.kind === 'guard' && n.state !== 'sleep' && n.state !== 'chase') { n.state = 'investigate'; n.inv = pos.clone(); n.t = 0; }
    if (this.heat >= 100 && this.policeT < 0 && !this.car) { this.policeT = 9; this.game.hud.alert('POLICE DISPATCHED!'); this.game.audio?.siren(true, 0.25); }
  }
  alarm(pos, why = 'ALARM!', heat = 35) {
    if (this.emp > 0 && this.site && pos && pos.distanceTo(this.site.center) < this.site.radius + 10) return;
    this.alarmT = 20;
    this.game.onAlarm?.(pos, why);
    this.game.audio?.alarm(true);
    this.addHeat(heat, why, pos);
  }
  noise(pos, r, kind) {
    for (const n of this.npcs) {
      const d = n.pos.distanceTo(pos);
      if (d > r) continue;
      if (n.state === 'sleep' && n.sleepT < 9000 && kind !== 'loud') continue; // gassed
      if (n.state === 'sleep') { this.wake(n, pos); continue; }
      if (n.kind === 'guard' && (n.state === 'patrol' || n.state === 'donut') && d < r * 0.9) { n.state = 'investigate'; n.inv = pos.clone(); n.t = 0; n.icon = '?'; }
    }
  }
  wake(n, pos) {
    const g = this.game;
    n.sleepT = 0;
    n.actor.rig.say(1.5);
    if (n.kind === 'granny') { n.state = 'chase'; n.awakeT = 0; g.hud.alert('GRANNY IS AWAKE!'); g.audio?.granny(); n.target = this.nearestCrew(n.pos); }
    else if (n.kind === 'sleeper') { n.state = 'flee'; g.hud.alert('THE CLERK WOKE UP!'); g.audio?.yell(); this.alarm(n.pos, 'CLERK CALLED THE COPS!', 60); }
    else { n.state = 'investigate'; n.inv = pos.clone(); n.t = 0; }
  }
  nearestCrew(p, maxD = 1e9) {
    let best = null, bd = maxD;
    for (const m of this.game.crew.members) {
      if (m.mode === 'busted' || m.mode === 'ride' || !m.actor.active) continue;
      const d = m.actor.pos.distanceTo(p);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  gas(pos, r) {
    let n = 0;
    for (const npc of [...this.npcs, ...this.cops]) if (npc.pos.distanceTo(pos) < r) { npc.state = 'sleep'; npc.sleepT = 25; npc.sus = 0; n++; }
    return n;
  }
  knock(npc, dir, t = 3) { npc.state = 'knocked'; npc.t = t; npc.actor.extForce.addScaledVector(dir, 30); npc.sus = 0; }
  catchCrew(m, by) {
    const g = this.game;
    if (m.mode === 'busted') return;
    const now = g.time;
    if (now - m.catchT > 25) m.catches = 0;
    m.catchT = now; m.catches++;
    if (m === g.crew.current) g.player.drop();
    if (by.kind === 'cop' || m.catches >= 2) { g.bust(m); return; }
    m.actor.stun = 1.4;
    m.actor.extForce.addScaledVector(new THREE.Vector3(m.actor.pos.x - by.pos.x, 0, m.actor.pos.z - by.pos.z).normalize(), 28);
    g.hud.toast(`${m.name} got grabbed! One more and it's jail!`, 'bad');
    g.audio?.thud(1); g.player.camShake = 0.8;
  }
  // -------- update --------
  fixed(dt) {
    const g = this.game;
    this.emp = Math.max(0, this.emp - dt);
    this.alarmT = Math.max(0, this.alarmT - dt);
    if (this.alarmT <= 0) g.audio?.alarm(false);
    // police dispatch timer
    if (this.policeT > 0) { this.policeT -= dt; if (this.policeT <= 0) this.spawnPolice(); }
    let anyChase = false;
    const crew = g.crew.members.filter((m) => m.mode !== 'busted' && m.mode !== 'ride' && m.actor.active);
    for (const n of [...this.npcs, ...this.cops]) {
      const a = n.actor;
      n.t += dt;
      let anim = {};
      if (n.state === 'sleep') {
        n.sleepT -= dt;
        if (n.sleepT <= 0 && n.sleepT > -1) { n.state = n.kind === 'cop' ? 'chase' : n.kind === 'granny' ? 'patrol' : n.kind === 'sleeper' ? 'flee' : 'patrol'; n.sleepT = -2; }
        a.step(dt, _v.set(0, 0, 0));
        anim = { sleep: 1, sit: n.sit ? 1 : 0 };
        n.icon = 'z';
      } else if (n.state === 'knocked') {
        a.step(dt, _v.set(0, 0, 0));
        anim = { knock: 1 };
        n.icon = '★';
        if (n.t <= 0 || (n.t -= dt * 2) <= 0) { n.state = n.kind === 'cop' ? 'chase' : 'patrol'; n.t = 0; }
      } else if (n.state === 'dance') {
        a.step(dt, _v.set(0, 0, 0)); anim = { dance: 1 }; n.icon = '♪';
      } else if (n.state === 'donut') {
        const c = this.site.center.clone().setY(n.pos.y);
        const ang = this.npcs.indexOf(n) * 2.1;
        c.x += Math.cos(ang) * 0.8; c.z += Math.sin(ang) * 0.8;
        const d = n.moveTo(dt, c, 2.0, { stop: 0.4 });
        if (d < 0.5) a.faceTowards(this.site.center.x - n.pos.x, this.site.center.z - n.pos.z, dt, 4);
        anim = { speed: a.hspeed() };
        this.detect(n, crew, dt, 0.45);
        if (this.alarmT > 0) n.state = 'patrol';
      } else if (n.state === 'patrol') {
        if (n.kind === 'granny') {
          // grumpy granny wanders between chair and middle of the house
          const tp = n.route[n.ri];
          const d = n.moveTo(dt, tp, 1.4);
          if (d < 0.5) n.ri = (n.ri + 1) % n.route.length;
          anim = { speed: a.hspeed() };
          const t = crew.find((m) => n.sees(m, 9, 1.0) > 0 || m.actor.pos.distanceTo(n.pos) < 2.5);
          if (t) { n.state = 'chase'; n.target = t; n.awakeT = n.awakeT ?? 0; g.audio?.granny(); }
          n.icon = null;
        } else {
          const tp = n.route[n.ri];
          const d = n.moveTo(dt, tp, n.speed);
          if (d < 0.45) { n.ri = (n.ri + 1) % n.route.length; n.pause = 1.2 + Math.random() * 1.5; }
          if (n.pause > 0) { n.pause -= dt; a.vel.x *= 0.8; a.vel.z *= 0.8; }
          anim = { speed: a.hspeed() };
          this.detect(n, crew, dt, 1);
        }
      } else if (n.state === 'investigate') {
        const d = n.moveTo(dt, n.inv, n.speed * 1.4, { stop: 0.8 });
        anim = { speed: a.hspeed(), squint: 1 };
        n.icon = '?';
        if (d < 1.0) { a.yaw += Math.sin(n.t * 2) * dt * 1.5; if (n.t > 6) { n.state = 'patrol'; n.icon = null; } }
        if (n.t > 14) { n.state = 'patrol'; n.icon = null; }
        this.detect(n, crew, dt, 1.3);
      } else if (n.state === 'chase') {
        anyChase = true;
        if (!n.target || n.target.mode === 'busted' || n.target.mode === 'ride' || !n.target.actor.active) n.target = this.nearestCrew(n.pos, 40);
        if (!n.target) { n.state = n.kind === 'cop' ? 'leave' : 'patrol'; continue; }
        const tp = n.target.actor.pos;
        const dist = n.moveTo(dt, tp, n.kind === 'granny' ? 4.9 : n.kind === 'cop' ? 5.0 : 4.5, { stop: 0.2 });
        const sees = n.sees(n.target, 25, 1.4) > 0;
        n.lost = sees ? 0 : n.lost + dt;
        n.icon = '!';
        anim = { speed: a.hspeed(), run: 1, point: n.kind === 'cop' ? 1 : 0, swing: n.kind === 'granny' && dist < 2 ? 1 : 0, panic: 0 };
        n.hitCd = (n.hitCd ?? 0) - dt;
        if (dist < 1.0 + n.target.actor.r && n.hitCd <= 0 && Math.abs(tp.y - n.pos.y) < 1.2) {
          n.hitCd = 1.6;
          if (n.kind === 'granny') {
            this.game.audio?.whack(); this.game.fx.sparkle(CHEST(n.target.actor), 0xffffff, 10);
            n.target.actor.stun = 1.2;
            n.target.actor.extForce.addScaledVector(new THREE.Vector3(tp.x - n.pos.x, 0, tp.z - n.pos.z).normalize(), 32);
            if (n.target === g.crew.current) { g.player.drop(); g.player.camShake = 1; }
            g.hud.toast(['BONK!', 'WHACK!', '"Get off my lawn!"', '"Young hooligans!"'][Math.floor(Math.random() * 4)], 'bad');
          } else this.catchCrew(n.target, n);
        }
        if (n.kind === 'granny') {
          n.awakeT += dt;
          if (n.awakeT > 12 && !n.called) { n.called = true; this.addHeat(100, 'GRANNY CALLED THE COPS!'); }
          if (n.target.actor.pos.distanceTo(this.site.center) > this.site.radius + 8) { n.state = 'patrol'; }
        } else if (n.lost > (n.kind === 'cop' ? 8 : 6)) { n.state = n.kind === 'cop' ? 'search' : 'patrol'; n.t = 0; n.sus = 0.4; }
      } else if (n.state === 'flee') {
        const away = n.pos.clone().add(new THREE.Vector3(Math.sin(n.t) * 3, 0, Math.cos(n.t * 0.7) * 3));
        n.moveTo(dt, away, 3.5);
        anim = { speed: a.hspeed(), panic: 1, run: 1 };
        n.icon = '!';
      } else if (n.state === 'search') {
        const tp = this.car ? this.car.p : n.home;
        n.moveTo(dt, tp, 2.5, { stop: 1 });
        anim = { speed: a.hspeed() };
        this.detect(n, crew, dt, 1.4);
        if (n.t > 10) n.state = 'leave';
      } else if (n.state === 'leave') {
        const tp = this.car ? this.car.p : n.home;
        const d = n.moveTo(dt, tp, 3, { stop: 1 });
        anim = { speed: a.hspeed() };
        if (d < 2) { n.gone = true; }
      } else {
        a.step(dt, _v.set(0, 0, 0));
      }
      n.anim = anim;
    }
    this.chasing = anyChase;
    // cops: leaving
    if (this.cops.length && this.cops.every((c) => c.gone || c.state === 'leave' || c.state === 'search')) {
      this.leaveT = (this.leaveT ?? 0) + dt;
      if (this.leaveT > 4 && this.cops.every((c) => c.gone || c.state === 'leave')) this.despawnPolice();
    } else this.leaveT = 0;
    // heat decay
    if (!anyChase && this.policeT < 0 && !this.cops.length) this.heat = Math.max(0, this.heat - dt * (this.heat > 60 ? 1.5 : 3));
    // cameras
    for (const c of this.cams) {
      const off = this.emp > 0;
      c.t += dt;
      const yaw = c.yaw + Math.sin(c.t * 0.45) * c.sweep;
      c.head.rotation.set(-c.pitch * 0.6, yaw, 0, 'YXZ');
      c.cone.visible = !off;
      c.led.visible = !off || Math.sin(c.t * 10) > 0.6;
      if (off) { c.spot = 0; continue; }
      const fwd = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(c.pitch * 0.6, yaw, 0, 'YXZ'));
      let seen = null;
      for (const m of crew) {
        const p = CHEST(m.actor);
        const d = p.clone().sub(c.p);
        const L = d.length();
        if (L > 12) continue;
        if (d.normalize().dot(fwd) < Math.cos(0.42)) continue;
        if (!g.phys.los(c.p.clone().addScaledVector(fwd, 0.3), p)) continue;
        seen = m; break;
      }
      c.spot = seen ? c.spot + dt : Math.max(0, c.spot - dt);
      c.coneMat.color.setHex(c.spot > 0 ? 0xff3030 : 0xffe066);
      c.coneMat.opacity = c.spot > 0 ? 0.14 : 0.06;
      if (c.spot > 0.7 && this.alarmT <= 0) { this.alarm(seen.actor.pos, 'CAMERA SPOTTED YOU!', 40); c.spot = 0; }
    }
    // lasers
    for (const l of this.lasers) {
      const off = this.emp > 0;
      l.mesh.visible = !off;
      l.cd -= dt;
      if (off || l.cd > 0) continue;
      for (const m of crew) {
        const p = m.actor.pos;
        const d = distSegCapsule(l.a, l.b, p, m.actor.h, m.actor.r);
        if (d) { this.alarm(p.clone(), 'LASER TRIPPED!', 50); l.cd = 4; break; }
      }
    }
    // police car approach
    if (this.car) this.updateCar(dt);
  }
  detect(n, crew, dt, mul) {
    const g = this.game;
    let best = null, bs = 0;
    const dark = this.mods.powercut ? 0.6 : 1;
    for (const m of crew) {
      const crouch = m === g.crew.current ? g.player.crouch : (m.mode === 'wait' ? 0.4 : 0);
      const range = (11 - crouch * 4.5) * dark;
      const s = n.sees(m, range, 0.95);
      if (s > bs) { bs = s; best = m; }
    }
    if (best) {
      const carry = best === g.crew.current && g.player.held ? 1.5 : 1;
      n.sus += dt * (0.55 + bs * 2.6) * carry * mul;
      n.actor.faceTowards(best.actor.pos.x - n.pos.x, best.actor.pos.z - n.pos.z, dt, 3 * n.sus);
      n.icon = n.sus > 0.05 ? '?' : null;
      if (n.sus >= 1) {
        n.state = 'chase'; n.target = best; n.lost = 0; n.sus = 0;
        n.actor.rig.say(1.2);
        g.audio?.yell();
        this.alarm(best.actor.pos.clone(), 'SPOTTED BY SECURITY!', 45);
      }
    } else { n.sus = Math.max(0, n.sus - dt * 0.25); if (n.sus <= 0 && n.state === 'patrol') n.icon = null; }
  }
  // -------- police --------
  spawnPolice() {
    const g = this.game;
    const focus = (g.crew.current?.actor.pos ?? g.truck.pos()).clone();
    // pick the road point 60m away from focus along nearest road
    const roadPts = [];
    for (let x = -170; x <= 170; x += 20) roadPts.push(new THREE.Vector3(x, 0, 2));
    for (let z = -115; z <= -10; z += 20) roadPts.push(new THREE.Vector3(-2, 0, z));
    for (let x = -90; x <= 90; x += 20) roadPts.push(new THREE.Vector3(x, 0, -123));
    roadPts.sort((a, b) => Math.abs(a.distanceTo(focus) - 55) - Math.abs(b.distanceTo(focus) - 55));
    const start = roadPts[0];
    const dest = (this.site?.truckSpot?.p ?? focus).clone();
    const group = new THREE.Group();
    const k = new ToyKit();
    k.tbox(0x1a1a2a, 0, 0.6, 0, 1.8, 0.55, 4.2, { r: 0.22, seg: 3, metal: 0.4, rough: 0.25 });
    k.tbox(0xf4f4f4, 0, 0.62, 0, 1.82, 0.3, 2.0, { r: 0.1, metal: 0.3, rough: 0.3 });
    k.tbox(0x1a1a2a, 0, 1.08, -0.2, 1.6, 0.5, 2.1, { r: 0.2, seg: 3 });
    k.tbox(0x2a3a4a, 0, 1.1, -0.2, 1.63, 0.34, 1.9, { r: 0.14, rough: 0.05, metal: 0.6 });
    for (const s of [-1, 1]) for (const t of [-1, 1]) { k.tcyl(0x111111, s * 0.83, 0.34, t * 1.35, 0.34, 0.34, 0.24, { rz: Math.PI / 2, seg: 16 }); k.tcyl(0xc8ccd0, s * 0.96, 0.34, t * 1.35, 0.17, 0.17, 0.02, { rz: Math.PI / 2, seg: 12, metal: 1 }); }
    k.tbox(0xffffff, 0, 0.66, 2.1, 1.4, 0.1, 0.05, { r: 0.02, emit: 1.5 });
    k.tbox(0x2a2a2a, 0, 1.38, -0.2, 1.1, 0.06, 0.3, { r: 0.02 });
    const car = new THREE.Mesh(k.geometry(), toyMaterial());
    car.castShadow = true;
    group.add(car);
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.2, 0.2) }));
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.4, 4) }));
    red.position.set(0.28, 1.47, -0.2); blue.position.set(-0.28, 1.47, -0.2);
    group.add(red, blue);
    const lr = new THREE.PointLight(0xff2020, 0, 14, 1.6), lb = new THREE.PointLight(0x2040ff, 0, 14, 1.6);
    lr.position.set(0.5, 1.8, -0.2); lb.position.set(-0.5, 1.8, -0.2);
    group.add(lr, lb);
    group.position.copy(start);
    g.scene.add(group);
    this.car = { group, red, blue, lr, lb, p: start.clone(), dest, t: 0, arrived: false, waypoints: this.carRoute(start, dest) };
    g.audio?.siren(true, 1);
    g.hud.alert('COPS ARE HERE!');
  }
  carRoute(a, b) {
    // drive along roads: to road row, then to near destination
    const pts = [];
    const onMaple = Math.abs(a.z) < 6;
    if (onMaple && b.z < -10) { pts.push(new THREE.Vector3(-2, 0, 2)); pts.push(new THREE.Vector3(-2, 0, Math.max(b.z, -120))); }
    else if (!onMaple && Math.abs(b.z) < 30) { pts.push(new THREE.Vector3(a.x < -5 || a.x > 5 ? a.x : -2, 0, a.z)); pts.push(new THREE.Vector3(-2, 0, 2)); }
    const near = b.clone(); near.y = 0;
    pts.push(new THREE.Vector3(onMaple || Math.abs(b.z) < 30 ? near.x : -2, 0, Math.abs(b.z) < 30 ? 2 * Math.sign(b.z || 1) : near.z));
    pts.push(near);
    return pts;
  }
  updateCar(dt) {
    const c = this.car, g = this.game;
    c.t += dt;
    const ph = Math.sin(c.t * 14) > 0;
    c.red.visible = ph; c.blue.visible = !ph;
    c.lr.intensity = ph ? 9 : 0; c.lb.intensity = ph ? 0 : 9;
    if (!c.arrived) {
      const wp = c.waypoints[0];
      if (!wp) { c.arrived = true; this.spawnCops(); return; }
      const d = new THREE.Vector3().subVectors(wp, c.p); d.y = 0;
      const L = d.length();
      if (L < 1.5 || (c.waypoints.length === 1 && L < 6)) { c.waypoints.shift(); return; }
      const sp = 16;
      c.p.addScaledVector(d.normalize(), Math.min(L, sp * dt));
      const yaw = Math.atan2(d.x, d.z);
      c.group.rotation.y += Math.atan2(Math.sin(yaw - c.group.rotation.y), Math.cos(yaw - c.group.rotation.y)) * Math.min(1, dt * 6);
      c.group.position.copy(c.p);
      if (c.t > 25) { c.arrived = true; this.spawnCops(); }
    }
  }
  spawnCops() {
    const c = this.car;
    for (let i = 0; i < 2; i++) {
      const p = c.p.clone().add(new THREE.Vector3((i ? 1 : -1) * 1.6, 0.1, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.group.rotation.y));
      const cop = new NPC(this, 'cop', p, c.group.rotation.y, 'cop');
      cop.state = 'chase'; cop.target = this.nearestCrew(p); cop.hitCd = 1.2;
      this.cops.push(cop);
    }
    this.game.audio?.yell();
  }
  despawnPolice() {
    for (const c of this.cops) c.dispose();
    this.cops = [];
    if (this.car) { this.car.group.parent?.remove(this.car.group); this.car = null; }
    this.policeT = -1;
    this.heat = 55;
    this.game.audio?.siren(false);
    this.game.hud.toast('The cops gave up. Phew!', 'good');
  }
  render(alpha, dt) {
    for (const n of [...this.npcs, ...this.cops]) {
      n.actor.render(alpha, dt, n.anim);
      if (n.icon) this.game.hud.marker('npc' + n.actor.col.handle, new THREE.Vector3(n.actor.pos.x, n.actor.pos.y + n.actor.h + 0.35, n.actor.pos.z), n.icon, n.icon === '!' ? 'alert' : n.icon === 'z' ? 'zzz' : n.icon === '?' ? 'sus' : 'star', n.sus);
    }
    for (const c of this.cops) if (c.gone) { c.actor.setEnabled(false); }
  }
}

// does a vertical capsule (feet p, height h, radius r) touch segment ab?
function distSegCapsule(a, b, p, h, r) {
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    if (y < p.y || y > p.y + h) continue;
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  // finer: closest point in XZ
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz), 0, 1);
  const x = a.x + abx * t, z = a.z + abz * t, y = a.y + (b.y - a.y) * t;
  return (x - p.x) ** 2 + (z - p.z) ** 2 < r * r && y > p.y && y < p.y + h;
}
