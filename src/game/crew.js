// Crew members on the field: AI followers (breadcrumbs), waiting, helping carry, riding in the truck, switching (TAB).
import * as THREE from 'three';
import { Actor } from './actor.js';
import { CREW } from './data.js';

const _v = new THREE.Vector3();
const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();

export class CrewMember {
  constructor(game, id) {
    this.game = game;
    this.id = id;
    this.look = game.store?.outfitLook(id) ?? id;
    this.def = CREW[id];
    this.actor = new Actor(game, this.look, { kind: 'crew' });
    this.mode = 'follow'; // follow | wait | help | ride | busted | idle
    this.cd = 0; this.dashT = 0; this.dashDir = new THREE.Vector3();
    this.helping = null;
    this.seat = null;
    this.knock = 0;
    this.catches = 0; this.catchT = 0;
    this.say = 0;
  }
  get name() { return this.def.name; }
}

export class Crew {
  constructor(game) {
    this.game = game;
    this.members = [];
    this.current = null;
    this.crumbs = [];
    this.lastCrumb = new THREE.Vector3(1e9, 0, 0);
  }
  spawn(ids, at, yaw = 0) {
    this.clear();
    ids.forEach((id, i) => {
      const m = new CrewMember(this.game, id);
      const off = new THREE.Vector3(Math.cos(i * 2.1) * 1.2 * (i ? 1 : 0), 0, Math.sin(i * 2.1) * 1.2 * (i ? 1 : 0));
      m.actor.place(at.clone().add(off), yaw);
      this.members.push(m);
    });
    this.current = this.members[0];
    this.crumbs = [];
    return this.members;
  }
  clear() {
    for (const m of this.members) m.actor.dispose();
    this.members = []; this.current = null;
  }
  active() { return this.members.filter((m) => m.mode !== 'busted'); }
  licensed(m) { return !!m && this.game.store.license(m.id) === 'valid'; }
  carryStrength(m, item) {
    let S = m.def.strength;
    for (const o of this.members) if (o !== m && o.mode === 'help' && o.helping === item && o.helpReady) S += o.def.strength * 0.85;
    return S;
  }
  switchTo(m) {
    if (!m || m === this.current || m.mode === 'busted' || m.mode === 'ride') return false;
    const prev = this.current;
    if (prev && prev.mode === 'player') { prev.mode = 'follow'; }
    this.current = m;
    m.mode = 'player';
    this.game.player.possess(m, true);
    this.game.hud.crewChanged();
    this.game.audio?.ui('switch');
    return true;
  }
  switchNext() {
    if (this.game.mode !== 'foot') return;
    const act = this.members.filter((m) => m.mode !== 'busted' && m.mode !== 'ride');
    if (act.length < 2) { this.game.hud.toast(this.members.length < 2 ? 'Recruit more crew at the lineup board!' : 'Nobody else to switch to.', 'info'); return; }
    const i = act.indexOf(this.current);
    this.switchTo(act[(i + 1) % act.length]);
  }
  toggleFollow() {
    const others = this.members.filter((m) => m !== this.current && (m.mode === 'follow' || m.mode === 'wait' || m.mode === 'help'));
    if (!others.length) return;
    const anyFollow = others.some((m) => m.mode === 'follow' || m.mode === 'help');
    for (const m of others) { m.mode = anyFollow ? 'wait' : 'follow'; m.helping = null; }
    this.game.hud.toast(anyFollow ? 'Crew: "We\'ll wait here, boss."' : 'Crew: "Right behind ya!"', 'info');
    this.game.audio?.ui('cmd');
    for (const m of others) m.actor.rig.say(0.8);
  }
  fixed(dt) {
    const g = this.game, cur = this.current;
    if (!cur) return;
    // breadcrumbs of the controlled member
    const cp = cur.actor.pos;
    if (cp.distanceTo(this.lastCrumb) > 4) { this.crumbs.length = 0; this.lastCrumb.copy(cp); for (const o of this.members) o.ftT = 0; }
    if (g.mode === 'foot' && cp.distanceTo(this.lastCrumb) > 0.55) {
      this.crumbs.push(cp.clone());
      this.lastCrumb.copy(cp);
      if (this.crumbs.length > 90) this.crumbs.shift();
    }
    const followers = this.members.filter((m) => m !== cur && (m.mode === 'follow' || m.mode === 'help'));
    const held = g.player.held;
    const needHelp = held && held.mass > cur.def.strength;
    let fi = 0;
    for (const m of this.members) {
      if (m === cur) continue;
      const a = m.actor;
      m.cd = Math.max(0, m.cd - dt);
      if (m.mode === 'ride' || m.mode === 'busted') continue;
      if (a.stun > 0) { a.stun -= dt; a.step(dt, _v.set(0, 0, 0)); continue; }
      let wish = _v.set(0, 0, 0);
      let speed = 3.8 * m.def.speed;
      // helping carry
      if (needHelp && (m.mode === 'follow' || m.mode === 'help') && !this.members.some((o) => o !== m && o.helping === held && o.mode === 'help')) {
        if (a.pos.distanceTo(cp) < 14) { m.mode = 'help'; m.helping = held; m.helpReady = false; }
      }
      if (m.mode === 'help' && (!held || m.helping !== held || !held.alive)) { m.mode = 'follow'; m.helping = null; m.helpReady = false; }
      if (m.mode === 'help') {
        const ip = g.loot.centerPos(held);
        const side = new THREE.Vector3().subVectors(ip, cp).setY(0);
        if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
        side.normalize();
        const target = ip.clone().addScaledVector(side, Math.max(held.size.x, held.size.z) * 0.5 + a.r + 0.25);
        target.y = a.pos.y;
        const d = target.clone().sub(a.pos); d.y = 0;
        const dist = d.length();
        m.helpReady = a.pos.distanceTo(ip) < Math.max(held.size.x, held.size.z) * 0.5 + 1.4;
        if (dist > 0.15) wish.copy(d).normalize().multiplyScalar(Math.min(speed * 1.4, dist * 4));
        a.step(dt, wish, { pred: (c) => c.handle !== held.col.handle });
        a.faceTowards(ip.x - a.pos.x, ip.z - a.pos.z, dt, 12);
        a.anim = { speed: a.hspeed(), carry: m.helpReady ? 1 : 0 };
        if (m.helpReady && !m.saidHelp) { m.saidHelp = true; a.rig.say(0.8); g.hud.toast(`${m.name} grabs the other end!`, 'good'); }
        continue;
      }
      m.saidHelp = false;
      if (m.mode === 'follow' && g.mode === 'foot') {
        const spacing = 1.7 + fi * 1.2;
        fi++;
        const dCur = a.pos.distanceTo(cp);
        if (dCur > 40) {
          // catch up: appear behind the leader
          const back = new THREE.Vector3(Math.sin(cur.actor.yaw), 0, Math.cos(cur.actor.yaw)).multiplyScalar(-1.6 - fi * 0.8);
          a.place(cp.clone().add(back), cur.actor.yaw);
          continue;
        }
        if (dCur > spacing) {
          const target = this.followTarget(m, cp, spacing, dt);
          const d = target.clone().sub(a.pos); d.y = 0;
          const urgency = THREE.MathUtils.clamp((dCur - spacing) / 3, 0.3, 1.7);
          if (d.lengthSq() > 0.01) wish.copy(d).normalize().multiplyScalar(speed * urgency);
          g.doors.autoOpen(a.pos, 1.2);
        }
        // separation
        for (const o of this.members) {
          if (o === m || o.mode === 'ride' || o.mode === 'busted') continue;
          const dx = a.pos.x - o.actor.pos.x, dz = a.pos.z - o.actor.pos.z, dd = dx * dx + dz * dz;
          if (dd < 0.7 && dd > 1e-5) { wish.x += (dx / dd) * 0.6; wish.z += (dz / dd) * 0.6; }
        }
        const jump = a.grounded && wish.lengthSq() > 1 && cur.actor.pos.y - a.pos.y > 0.5 && a.hspeed() < 0.6;
        a.step(dt, wish, { jump });
        if (wish.lengthSq() > 0.05) a.faceTowards(wish.x, wish.z, dt, 9);
        else a.faceTowards(cp.x - a.pos.x, cp.z - a.pos.z, dt, 3);
        a.anim = { speed: a.hspeed(), run: a.hspeed() > 4.5 ? 1 : 0 };
      } else {
        a.step(dt, wish);
        a.faceTowards(cp.x - a.pos.x, cp.z - a.pos.z, dt, 2);
        a.anim = { speed: a.hspeed(), crouch: m.mode === 'wait' && g.mode === 'foot' ? 0.4 : 0 };
      }
    }
    // controlled member
    if (cur.dashT > 0) cur.dashT -= dt;
  }
  // where a follower should walk: straight to the leader when visible, else along the leader's breadcrumbs
  followTarget(m, cp, spacing, dt) {
    const a = m.actor, g = this.game, cr = this.crumbs;
    m.ftT = (m.ftT ?? 0) - dt;
    if (m.ftT > 0 && m.ft && m.ft.distanceTo(a.pos) > 0.6) return m.ft;
    m.ftT = 0.18;
    const eye = _e1.set(a.pos.x, a.pos.y + 0.8, a.pos.z);
    const dCur = a.pos.distanceTo(cp);
    if (dCur < 14 && g.phys.los(eye, _e2.set(cp.x, cp.y + 0.8, cp.z))) return (m.ft = cp);
    // nearest crumb to the follower
    let k = -1, nd = 1e9;
    for (let i = 0; i < cr.length; i++) { const d = cr[i].distanceToSquared(a.pos); if (d < nd) { nd = d; k = i; } }
    if (k < 0 || nd > 64) return (m.ft = cp);
    // furthest crumb along the trail that is still visible
    let best = Math.min(cr.length - 1, k + 1), tests = 0;
    for (let j = k + 1; j < cr.length && tests < 16; j++) {
      const c = cr[j];
      if (c.distanceTo(cp) < spacing - 0.3) break;
      tests++;
      if (g.phys.los(eye, _e2.set(c.x, c.y + 0.8, c.z))) best = j; else break;
    }
    return (m.ft = cr[best]);
  }
  render(alpha, dt) {
    const g = this.game, cur = this.current;
    for (const m of this.members) {
      if (m.mode === 'busted') continue;
      const a = m.actor;
      if (m.mode === 'ride') {
        a.rig.update(dt, { sit: 1, drive: m.seat?.drive ? 1 : 0 });
        continue;
      }
      if (m === cur) {
        const hs = a.hspeed();
        a.render(alpha, dt, { speed: hs, run: g.player.sprinting ? 1 : 0, carry: g.player.held ? 1 : 0, crouch: g.player.crouch, swing: g.player.punchT > 0 ? 1 : 0 });
      } else a.render(alpha, dt);
    }
  }
}
