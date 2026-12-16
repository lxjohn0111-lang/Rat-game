// Crew abilities on Q
import * as THREE from 'three';
import { G, groups, ALL } from './physics.js';
import { ABILITY_CD } from './data.js';

export class Abilities {
  constructor(game) { this.game = game; this.grapple = null; }
  ready(m) { return m.cd <= 0; }
  cooldown(m) { return ABILITY_CD[m.def.ability] ?? 5; }
  use(m) {
    const g = this.game, p = g.player, a = m.actor;
    if (g.mode !== 'foot') return;
    if (m.cd > 0) { g.audio?.ui('deny'); return; }
    const ab = m.def.ability;
    const o = g.render.camera.getWorldPosition(new THREE.Vector3());
    const d = g.render.camera.getWorldDirection(new THREE.Vector3());
    let ok = true;
    switch (ab) {
      case 'shove': {
        // blast everything in front
        let n = 0;
        for (const it of g.loot.items) {
          if (it.held) continue;
          const c = g.loot.centerPos(it);
          const v = c.clone().sub(a.pos); v.y = 0;
          const dist = v.length();
          if (dist > 3.5 || v.normalize().dot(new THREE.Vector3(d.x, 0, d.z).normalize()) < 0.4) continue;
          const f = (1 - dist / 3.5) * Math.min(it.mass, 60) * 9;
          it.body.applyImpulse({ x: v.x * f, y: f * 0.35, z: v.z * f }, true); n++;
        }
        for (const n2 of [...g.security.npcs, ...g.security.cops]) {
          const v = n2.pos.clone().sub(a.pos); v.y = 0;
          if (v.length() < 2.6 && v.normalize().dot(new THREE.Vector3(d.x, 0, d.z).normalize()) > 0.4) g.security.knock(n2, v, 3.5);
        }
        for (const pane of g.glass.panes) if (!pane.broken && pane.pos.distanceTo(a.pos.clone().setY(pane.pos.y)) < 2.4) g.glass.break(pane, d);
        g.fx.dust(a.pos.clone().add(new THREE.Vector3(d.x, 0.6, d.z)), 10, 0xd8d0c8, 0.5);
        g.audio?.shove(); p.camShake = 0.7;
        g.noise(a.pos, 8, 'loud');
        break;
      }
      case 'pick': {
        const aim = p.aim;
        if (aim?.type === 'door' && aim.door.locked) {
          const st = g.doorPolicy(aim.door);
          if (!st.ok) { g.hud.toast(st.msg, 'warn'); ok = false; break; }
          aim.door.locked = false; aim.door.toggle(a.pos); g.audio?.unlock(); g.fx.sparkle(aim.door.center, 0xff5fa8, 14);
          g.hud.toast('Click! Tina cracked it instantly.', 'good');
          g.onDoorUnlocked?.(aim.door);
        } else { g.hud.toast('Aim at a locked door.', 'info'); ok = false; }
        break;
      }
      case 'pack': {
        const it = p.held || (p.aim?.type === 'loot' ? p.aim.item : null);
        if (it && !it.packed) { g.loot.pack(it); g.audio?.pack(); g.hud.toast(`${it.def.name} packed! It can't break now.`, 'good'); }
        else { g.hud.toast(it ? 'Already packed.' : 'Hold or aim at loot to pack it.', 'info'); ok = false; }
        break;
      }
      case 'charge': {
        m.dashT = 0.55; m.dashDir.set(d.x, 0, d.z).normalize();
        m.charging = true;
        g.audio?.charge(); p.camShake = 0.6;
        this.chargeM = m; this.chargeT = 0.55;
        break;
      }
      case 'gas': {
        const c = a.pos.clone();
        g.fx.gas(c, 5);
        const n = g.security.gas(c, 6.5);
        g.audio?.gas();
        g.hud.toast(n ? `Stink bomb! ${n} snoozing.` : 'Stink bomb! (nobody nearby)', n ? 'good' : 'info');
        break;
      }
      case 'dash': {
        m.dashT = 0.32; m.dashDir.set(d.x, 0, d.z).normalize();
        g.audio?.whoosh(1);
        break;
      }
      case 'grapple': {
        const hit = g.phys.ray(o, d, 22, groups(ALL, G.STATIC | G.VEH), null, (c) => c.handle !== a.col.handle);
        if (!hit) { g.hud.toast('Nothing to grapple there.', 'info'); ok = false; break; }
        const pt = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z).addScaledVector(new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z), 0.45);
        this.grapple = { m, to: pt, t: 0 };
        this.makeRope(a, pt);
        g.audio?.grapple();
        break;
      }
      case 'emp': {
        const c = a.pos.clone();
        g.security.emp = 30;
        g.fx.zap(c.clone().setY(c.y + 1), 50);
        g.audio?.emp();
        g.hud.toast('EMP! Cameras, lasers and alarms are fried for 30s.', 'good');
        break;
      }
    }
    if (ok) { m.cd = ABILITY_CD[ab]; g.hud.abilityUsed(); }
  }
  makeRope(a, pt) {
    const g = this.game;
    if (!this.rope) {
      this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: 0.8 }));
      g.scene.add(this.rope);
    }
    this.rope.visible = true;
  }
  fixed(dt) {
    const g = this.game;
    // grapple pull
    if (this.grapple) {
      const gr = this.grapple, a = gr.m.actor;
      gr.t += dt;
      const d = gr.to.clone().sub(a.pos);
      const L = d.length();
      if (L < 0.8 || gr.t > 2.2 || gr.m !== g.crew.current) { this.grapple = null; if (this.rope) this.rope.visible = false; a.vel.set(0, 2, 0); }
      else a.vel.copy(d.normalize().multiplyScalar(14));
    }
    // charge: smash whatever is in front
    if (this.chargeT > 0) {
      this.chargeT -= dt;
      const m = this.chargeM, a = m.actor;
      const front = a.pos.clone().add(m.dashDir.clone().multiplyScalar(0.8)).setY(a.pos.y + 1.0);
      const door = g.doors.nearest(front, 1.3);
      if (door && !door.broken) { door.smash(m.dashDir, g.doors); g.audio?.crash(); g.noise(a.pos, 18, 'loud'); g.player.camShake = 1; g.onDoorUnlocked?.(door); g.security.alarmOnDoor?.(door); }
      for (const pane of g.glass.panes) if (!pane.broken && pane.pos.distanceTo(front) < 1.6) g.glass.break(pane, m.dashDir);
      for (const n of [...g.security.npcs, ...g.security.cops]) if (n.pos.distanceTo(a.pos) < 1.4 && n.state !== 'knocked') { g.security.knock(n, m.dashDir, 4); g.audio?.thud(1); }
      for (const it of g.loot.items) if (!it.held && g.loot.centerPos(it).distanceTo(front) < 1.2) it.body.applyImpulse({ x: m.dashDir.x * it.mass * 6, y: it.mass * 2, z: m.dashDir.z * it.mass * 6 }, true);
      if (this.chargeT <= 0) m.charging = false;
    }
  }
  update() {
    if (this.grapple && this.rope) {
      const a = this.grapple.m.actor;
      const from = new THREE.Vector3(a.pos.x, a.pos.y + a.h * 0.7, a.pos.z);
      const to = this.grapple.to;
      const mid = from.clone().add(to).multiplyScalar(0.5);
      this.rope.position.copy(mid);
      this.rope.scale.set(1, from.distanceTo(to), 1);
      this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    }
  }
}
