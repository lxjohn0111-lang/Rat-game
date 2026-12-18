// First-person controller: smooth movement, head bob, FOV kick, visible hands, physical carrying, interaction.
import * as THREE from 'three';
import { makeFPArms } from '../models/characters.js';
import { G, groups, ALL } from './physics.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const UP = new THREE.Vector3(0, 1, 0);
const armCache = {};

export class Player {
  constructor(game) {
    this.game = game;
    this.cam = game.render.camera;
    this.yaw = 0; this.pitch = 0;
    this.member = null;
    this.bob = 0; this.bobAmp = 0; this.land = 0; this.fov = 74; this.roll = 0;
    this.tp = false;
    this.held = null; this.holdDist = 1.15; this.holdYaw = 0; this.heavyT = 0;
    this.arms = new THREE.Group();
    this.cam.add(this.arms);
    this.armL = null; this.armR = null; this.armsLook = null;
    this.punchT = 0; this.crouch = 0; this.crouchHeld = false; this.sprinting = false;
    this.aim = null;
    this.jumpQ = 0;
    this.camPos = new THREE.Vector3();
    this.blend = 1; this.blendFrom = new THREE.Vector3(); this.blendFromQ = new THREE.Quaternion();
    this.stepPhase = 0;
    this.sens = 0.0022;
    this.invertY = false;
    this.lookLock = false;
    this.camShake = 0;
  }
  get actor() { return this.member?.actor; }
  possess(member, smooth = true) {
    const prev = this.member;
    if (prev && prev !== member) {
      this.drop();
      prev.actor.rig.mesh.layers.set(0);
      for (const e of prev.actor.rig.eyes) e.parent.traverse((o) => o.layers.set(0));
    }
    this.member = member;
    const a = member.actor;
    // hide own body from the FP camera but keep its shadow
    this.setBodyHidden(!this.tp);
    if (smooth && prev) { this.blend = 0; this.blendFrom.copy(this.cam.position); this.blendFromQ.copy(this.cam.quaternion); }
    this.yaw = a.yaw + Math.PI; this.pitch = 0;
    if (this.armsLook !== member.look) {
      this.armsLook = member.look;
      if (this.armL) { this.arms.remove(this.armL, this.armR); }
      const fa = armCache[member.look] || (armCache[member.look] = makeFPArms(member.look));
      this.armL = fa.L; this.armR = fa.R;
      this.armL.renderOrder = this.armR.renderOrder = 1;
      this.arms.add(this.armL, this.armR);
    }
  }
  setBodyHidden(h) {
    const a = this.actor; if (!a) return;
    const layer = h ? 1 : 0;
    a.rig.mesh.layers.set(layer);
    a.rig.root.traverse((o) => { if (o.isMesh) o.layers.set(layer); });
  }
  toggleView() { this.tp = !this.tp; this.setBodyHidden(!this.tp); }
  fwd(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  strength() { return this.game.crew.carryStrength(this.member, this.held); }

  // ---------------- fixed step ----------------
  fixed(dt) {
    const m = this.member; if (!m) return;
    const g = this.game, inp = g.input, a = m.actor;
    let wish = _v.set(0, 0, 0);
    const canMove = g.mode === 'foot' && a.stun <= 0;
    if (canMove) {
      const mx = inp.moveX(), mz = inp.moveZ();
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      wish.set(-sy * mz + cy * mx, 0, -cy * mz - sy * mx);
      if (wish.lengthSq() > 1) wish.normalize();
      this.crouchHeld = inp.down('KeyC') || inp.down('ControlLeft');
      this.sprinting = (inp.down('ShiftLeft') || inp.down('ShiftRight')) && mz > 0 && !this.crouchHeld;
      let sp = 3.8 * m.def.speed * (this.sprinting ? 1.62 : 1) * (this.crouchHeld ? 0.5 : 1);
      if (m.dashT > 0) sp = 13;
      if (this.held) {
        const ratio = this.held.mass / this.strength();
        sp *= ratio > 1 ? 0.42 : 1 - 0.42 * ratio;
        if (ratio > 1) this.sprinting = false;
      }
      sp *= g.speedMul ?? 1;
      wish.multiplyScalar(sp);
      if (m.dashT > 0) { wish.copy(m.dashDir).multiplyScalar(13); }
    }
    const jump = canMove && this.jumpQ > 0 && !(this.held && this.held.mass > this.strength());
    if (jump && a.grounded) this.jumpQ = 0;
    const heldCol = this.held?.col;
    a.step(dt, wish, { jump, pred: heldCol ? (c) => c.handle !== heldCol.handle : undefined, accel: this.held ? 26 : 40 });
    if (canMove && wish.lengthSq() > 0.25 && g.doors.bumpOpen(a.pos, wish)) g.audio?.door(true);
    if (a.landed) { this.land = Math.min(1, a.landed / 14); a.landed = 0; g.audio?.land(); }
    if (g.mode === 'foot') a.yaw = this.yaw + Math.PI;
    if (this.held) this.carryFixed(dt);
  }
  carryFixed(dt) {
    const it = this.held, g = this.game, a = this.actor;
    if (!it.alive) { this.held = null; return; }
    const eye = _v.set(a.pos.x, a.pos.y + a.eye - this.crouch * 0.35, a.pos.z);
    const pitch = THREE.MathUtils.clamp(this.pitch, -0.75, 0.55);
    const dir = _v2.set(-Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(this.yaw) * Math.cos(pitch));
    const rad = Math.max(it.size.x, it.size.z) * 0.5;
    const dist = this.holdDist + rad + a.r * 0.6;
    const target = eye.clone().addScaledVector(dir, dist);
    target.y -= 0.28 + it.size.y * 0.2;
    const p = g.loot.centerPos(it);
    const S = this.strength();
    const ratio = it.mass / S;
    const body = it.body;
    const lv = body.linvel();
    if (ratio <= 1) {
      body.setGravityScale(0, true);
      const k = 13 - ratio * 5;
      _v.subVectors(target, p).multiplyScalar(k);
      const mx = 11 - ratio * 5;
      if (_v.length() > mx) _v.setLength(mx);
      // smooth toward to avoid spikes
      const sm = 1 - Math.exp(-dt * 28);
      body.setLinvel({ x: lv.x + (_v.x - lv.x) * sm, y: lv.y + (_v.y - lv.y) * sm, z: lv.z + (_v.z - lv.z) * sm }, true);
      // rotate toward upright facing the player's yaw
      const r = body.rotation();
      _q.set(r.x, r.y, r.z, r.w);
      _q2.setFromAxisAngle(UP, this.yaw + this.holdYaw + it.grabYaw);
      _q2.multiply(_q.clone().invert());
      if (_q2.w < 0) { _q2.x *= -1; _q2.y *= -1; _q2.z *= -1; _q2.w *= -1; }
      const ang = 2 * Math.acos(Math.min(1, _q2.w));
      const s = Math.sqrt(Math.max(1e-8, 1 - _q2.w * _q2.w));
      const w = ang * (9 - ratio * 4);
      body.setAngvel({ x: (_q2.x / s) * w, y: (_q2.y / s) * w, z: (_q2.z / s) * w }, true);
      this.heavyT = 0;
    } else {
      body.setGravityScale(1, true);
      // dragging: pull along the floor
      const pull = Math.max(0, 1.6 - ratio * 0.55);
      _v.subVectors(target, p); _v.y = 0;
      _v.multiplyScalar(6 * pull);
      if (_v.length() > 2.4 * pull) _v.setLength(2.4 * pull);
      const sm = 1 - Math.exp(-dt * 10);
      body.setLinvel({ x: lv.x + (_v.x - lv.x) * sm, y: Math.min(lv.y, 0.6), z: lv.z + (_v.z - lv.z) * sm }, true);
      const av = body.angvel();
      body.setAngvel({ x: av.x * 0.85, y: av.y * 0.85, z: av.z * 0.85 }, true);
      if (pull <= 0.05) { this.heavyT += dt; if (this.heavyT > 0.6) { g.hud.toast('Too heavy! Get help from your crew.', 'warn'); this.drop(); } }
    }
    if (p.distanceTo(target) > 2.6 + rad) this.drop();
  }

  // ---------------- per frame ----------------
  update(dt, alpha) {
    const g = this.game, inp = g.input, m = this.member;
    if (!m) return;
    const a = m.actor;
    if (g.mode === 'foot' && inp.locked && !this.lookLock) {
      const s = this.sens * (g.settings?.sens ?? 1);
      this.yaw -= inp.dx * s;
      this.pitch -= inp.dy * s * (g.settings?.invert ? -1 : 1);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);
    }
    if (g.mode !== 'foot') { this.arms.visible = false; return; }
    if (inp.hit('Space')) this.jumpQ = 0.15;
    this.jumpQ -= dt;
    this.crouch += ((this.crouchHeld ? 1 : 0) - this.crouch) * Math.min(1, dt * 12);
    if (inp.hit('KeyV')) this.toggleView();

    // ---- camera ----
    const feet = _v.lerpVectors(a.prev, a.pos, alpha);
    const hs = a.hspeed();
    const moving = a.grounded && hs > 0.4;
    this.bobAmp += ((moving ? Math.min(1, hs / 5) : 0) - this.bobAmp) * Math.min(1, dt * 8);
    const prevPhase = this.stepPhase;
    this.stepPhase += dt * (hs / (0.62 * a.h)) * Math.PI;
    if (moving && Math.floor(prevPhase / Math.PI) !== Math.floor(this.stepPhase / Math.PI)) {
      g.audio?.step(this.sprinting ? 1 : this.crouchHeld ? 0.35 : 0.7);
      if (this.sprinting && m.id !== 'zippy') g.noise(a.pos, 5, 'run');
    }
    this.land = Math.max(0, this.land - dt * 3);
    const bobY = Math.sin(this.stepPhase * 2) * 0.035 * this.bobAmp - this.land * 0.12 * Math.sin(Math.min(1, this.land) * Math.PI);
    const bobX = Math.cos(this.stepPhase) * 0.028 * this.bobAmp;
    const eyeH = a.eye - this.crouch * 0.35;
    const strafe = g.input.moveX();
    this.roll += (-strafe * 0.018 - this.roll) * Math.min(1, dt * 6);
    _e.set(this.pitch + bobY * 0.15, this.yaw, this.roll + bobX * 0.15);
    const camQ = _q.setFromEuler(_e);
    const camP = _v2.set(feet.x, feet.y + eyeH + bobY, feet.z).add(new THREE.Vector3(bobX, 0, 0).applyQuaternion(camQ));
    if (this.tp) {
      const back = new THREE.Vector3(0.45, 0.25, 2.8).applyQuaternion(camQ);
      const head = camP.clone();
      const d = back.length(); back.normalize();
      const hit = g.phys.ray(head, back, d, groups(ALL, G.STATIC | G.VEH | G.DOOR));
      camP.copy(head).addScaledVector(back, hit ? Math.max(0.3, hit.toi - 0.25) : d);
    }
    if (this.camShake > 0) { this.camShake = Math.max(0, this.camShake - dt * 2); camP.x += (Math.random() - 0.5) * this.camShake * 0.1; camP.y += (Math.random() - 0.5) * this.camShake * 0.1; }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt * 2.6);
      const t = this.blend * this.blend * (3 - 2 * this.blend);
      this.cam.position.lerpVectors(this.blendFrom, camP, t);
      this.cam.quaternion.slerpQuaternions(this.blendFromQ, camQ, t);
    } else { this.cam.position.copy(camP); this.cam.quaternion.copy(camQ); }
    const targetFov = (g.settings?.fov ?? 74) + (this.sprinting && hs > 4 ? 7 : 0) + (m.dashT > 0 ? 14 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 6);
    if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    a.rig.lookPitch = -this.pitch * 0.5;

    // ---- aim + interaction ----
    this.updateAim();
    this.handleActions(dt);
    this.animateArms(dt);
  }
  updateAim() {
    const g = this.game, a = this.actor;
    const o = this.cam.getWorldPosition(new THREE.Vector3());
    const d = this.cam.getWorldDirection(new THREE.Vector3());
    const maxD = this.tp ? 6 : 2.9;
    const heldH = this.held?.col.handle;
    const hit = g.phys.ray(o, d, maxD, groups(ALL, G.STATIC | G.LOOT | G.VEH | G.GLASS | G.DOOR | G.NPC), null, (c) => c.handle !== heldH && c.handle !== a.col.handle);
    let aim = null;
    if (hit) {
      const data = g.phys.data(hit.collider);
      const p = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
      const reach = this.tp ? p.distanceTo(new THREE.Vector3(a.pos.x, a.pos.y + a.eye, a.pos.z)) < 2.6 : true;
      if (data && reach) aim = { ...data, point: p, dist: hit.toi, normal: hit.normal };
      else if (reach) aim = { type: 'static', point: p, dist: hit.toi, normal: hit.normal };
    }
    // proximity interactables (stations, truck, stamp desk)
    const near = g.interactables.find(a.pos, d, o);
    if (near && (!aim || aim.type === 'static' || aim.type === 'veh' || aim.dist > 1.2)) aim = { type: 'station', st: near };
    if (this.aim?.item && this.aim.item !== aim?.item) g.loot.setHighlight(this.aim.item, false);
    if (aim?.type === 'loot' && !this.held) g.loot.setHighlight(aim.item, true);
    this.aim = aim;
  }
  handleActions(dt) {
    const g = this.game, inp = g.input, m = this.member, a = m.actor, aim = this.aim;
    const hud = g.hud;
    let prompt = null;
    // pick lock progress
    let picking = false;
    if (this.held) {
      if (inp.mhitB(0) || inp.hit('KeyE') && !(aim?.type === 'station')) this.drop();
      else if (inp.mhitB(2)) this.throwHeld();
      if (inp.hit('KeyR')) this.holdYaw += Math.PI / 2;
      if (inp.wheel) this.holdDist = THREE.MathUtils.clamp(this.holdDist - inp.wheel * 0.12, 0.7, 2.0);
      const it = this.held;
      if (it?.alive) {
        const ratio = it.mass / this.strength();
        const over = g.truck?.inBed(g.loot.centerPos(it));
        prompt = { key: 'LMB', text: over ? 'Drop in truck' : 'Drop', key2: 'RMB', text2: 'Throw', sub: ratio > 1 ? 'Heavy! Dragging...' : over ? '✓ Over the truck bed' : null };
      }
    } else if (aim) {
      if (aim.type === 'loot') {
        const it = aim.item;
        prompt = { key: 'LMB', text: 'Grab', title: it.def.name + (it.packed ? ' (packed)' : ''), value: g.loot.worth(it), kg: it.mass, item: it };
        if (inp.mhitB(0)) this.grab(it);
      } else if (aim.type === 'door') {
        const d = aim.door;
        if (d.locked) {
          const st = g.doorPolicy(d);
          if (st.ok) {
            prompt = { key: 'E', text: m.id === 'tina' ? 'Pick lock (fast)' : 'Hold to pick lock', hold: true };
            if (inp.down('KeyE')) {
              picking = true;
              d.pick += dt / (m.id === 'tina' ? 1.1 : 3.2);
              if (!this.pickSnd || this.pickSnd < 0) { g.audio?.pick(); this.pickSnd = 0.22; }
              this.pickSnd -= dt;
              hud.ring(d.pick, d.center);
              if (d.pick >= 1) { d.locked = false; d.pick = 0; g.audio?.unlock(); hud.ring(-1); g.onDoorUnlocked?.(d); d.toggle(a.pos); }
            } else d.pick = Math.max(0, d.pick - dt * 0.5);
          } else prompt = { text: st.msg, muted: true };
        } else if (!d.broken) {
          prompt = { key: 'E', text: d.open ? 'Close' : 'Open' };
          if (inp.hit('KeyE')) { d.toggle(a.pos); g.audio?.door(d.open); }
        }
      } else if (aim.type === 'station') {
        prompt = { key: 'E', text: aim.st.label, title: aim.st.title };
        if (inp.hit('KeyE')) aim.st.use(m);
      } else if (aim.type === 'glass') {
        prompt = { key: 'LMB', text: 'Smash' };
      } else if (aim.type === 'veh') {
        prompt = { key: 'E', text: 'Drive' };
        if (inp.hit('KeyE')) g.enterTruck(m);
      }
      if (!this.held && inp.mhitB(0) && aim.type !== 'loot') this.punch();
    } else if (inp.mhitB(0)) this.punch();
    if (!picking) hud.ring(-1);
    hud.prompt(prompt);
    // crew commands
    if (inp.hit('Tab')) g.crew.switchNext();
    if (inp.hit('KeyF')) g.crew.toggleFollow();
    if (inp.hit('KeyQ')) g.abilities.use(m);
  }
  grab(it) {
    if (it.held) return;
    const g = this.game;
    const ratio = it.mass / this.strength();
    if (ratio > 3.2) { g.hud.toast(`${it.def.name} is WAY too heavy (${it.mass} kg)!`, 'warn'); g.audio?.grunt(); return; }
    this.held = it;
    it.held = this.member;
    g.loot.setHighlight(it, false);
    it.col.setCollisionGroups(groups(G.LOOT, 0xffff & ~G.CHAR & ~G.NPC));
    it.body.wakeUp();
    const r = it.body.rotation();
    _q.set(r.x, r.y, r.z, r.w);
    _e.setFromQuaternion(_q, 'YXZ');
    it.grabYaw = Math.round((_e.y - this.yaw) / (Math.PI / 2)) * (Math.PI / 2);
    this.holdYaw = 0;
    this.holdDist = it.mass > 30 ? 0.85 : 1.0;
    g.audio?.grab(it.mass);
    g.onGrab?.(it, this.member);
  }
  drop(vel) {
    const it = this.held; if (!it) return;
    this.held = null;
    if (!it.alive) return;
    it.held = null;
    it.body.setGravityScale(1, true);
    const a = this.actor;
    const lv = it.body.linvel();
    if (vel) it.body.setLinvel(vel, true);
    else it.body.setLinvel({ x: lv.x * 0.5, y: Math.min(lv.y, 0.5), z: lv.z * 0.5 }, true);
    // restore collisions with characters a moment later (so it doesn't shove the holder)
    setTimeout(() => { if (it.alive && !it.held) it.col.setCollisionGroups(groups(G.LOOT, 0xffff)); }, 350);
    this.game.onDrop?.(it);
  }
  throwHeld() {
    const it = this.held; if (!it) return;
    const S = this.strength();
    const sp = THREE.MathUtils.clamp((S / it.mass) * 4.5, 1.5, 12);
    const d = this.fwd();
    const av = this.actor.vel;
    this.drop({ x: d.x * sp + av.x * 0.5, y: d.y * sp + 1.8, z: d.z * sp + av.z * 0.5 });
    this.game.audio?.whoosh();
    it.thrownT = 1.0;
    this.punchT = 0.3;
  }
  punch() {
    if (this.punchT > 0.05) return;
    const g = this.game, a = this.actor;
    this.punchT = 0.32;
    g.audio?.whoosh(0.4);
    const o = this.cam.getWorldPosition(new THREE.Vector3());
    const d = this.cam.getWorldDirection(new THREE.Vector3());
    const hit = g.phys.ray(o, d, 1.9, groups(ALL, G.LOOT | G.GLASS | G.DOOR | G.NPC | G.STATIC), null, (c) => c.handle !== a.col.handle);
    if (!hit) return;
    const data = g.phys.data(hit.collider);
    const p = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
    if (data?.type === 'glass') { g.glass.break(data.pane, d); this.camShake = 0.4; }
    else if (data?.type === 'loot') { data.item.body.applyImpulse({ x: d.x * 30, y: 8, z: d.z * 30 }, true); g.audio?.thud(0.5); }
    else if (data?.type === 'actor') { g.onPunchActor?.(data.actor, d); }
    else if (data?.type === 'door') { g.audio?.knock(); g.noise(p, 6, 'knock'); }
    else { g.audio?.thud(0.3); g.fx.dust(p, 2, 0xcfc6b8, 0.15); }
    this.camShake = Math.max(this.camShake, 0.2);
  }
  animateArms(dt) {
    const L = this.armL, R = this.armR;
    if (!L) return;
    this.arms.visible = !this.tp;
    const t = this.game.time;
    this.punchT = Math.max(0, this.punchT - dt);
    const sway = Math.sin(t * 1.3) * 0.006;
    const bob = Math.sin(this.stepPhase * 2) * 0.012 * this.bobAmp, side = Math.cos(this.stepPhase) * 0.01 * this.bobAmp;
    const held = this.held;
    let lp, rp, lr, rr;
    if (held?.alive) {
      const w = THREE.MathUtils.clamp(Math.max(held.size.x, held.size.z) * 0.45, 0.14, 0.42);
      const heavy = held.mass / this.strength() > 1;
      const y = heavy ? -0.42 : -0.3;
      lp = [-w - 0.05, y + bob, -0.5]; rp = [w + 0.05, y + bob, -0.5];
      lr = [0.25, -0.55, 0.3]; rr = [0.25, 0.55, -0.3];
    } else {
      lp = [-0.21 + side, -0.3 + bob + sway, -0.32]; rp = [0.21 + side, -0.3 + bob - sway, -0.32];
      lr = [0.18, 0.1, 0]; rr = [0.18, -0.1, 0];
      if (this.game.input.down('KeyE') && this.aim?.type === 'door' && this.aim.door.locked) {
        const j = Math.sin(t * 30) * 0.01;
        lp = [-0.08, -0.22 + j, -0.38]; rp = [0.08, -0.24 - j, -0.36]; lr = [0.6, -0.4, 0]; rr = [0.6, 0.4, 0];
      }
      if (this.punchT > 0) {
        const k = Math.sin((1 - this.punchT / 0.32) * Math.PI);
        rp = [0.12, -0.2, -0.32 - k * 0.32]; rr = [0.1, -0.15, 0];
      }
    }
    const s = 1 - Math.exp(-dt * 14);
    L.position.x += (lp[0] - L.position.x) * s; L.position.y += (lp[1] - L.position.y) * s; L.position.z += (lp[2] - L.position.z) * s;
    R.position.x += (rp[0] - R.position.x) * s; R.position.y += (rp[1] - R.position.y) * s; R.position.z += (rp[2] - R.position.z) * s;
    L.rotation.x += (lr[0] - L.rotation.x) * s; L.rotation.y += (lr[1] - L.rotation.y) * s; L.rotation.z += (lr[2] - L.rotation.z) * s;
    R.rotation.x += (rr[0] - R.rotation.x) * s; R.rotation.y += (rr[1] - R.rotation.y) * s; R.rotation.z += (rr[2] - R.rotation.z) * s;
  }
}
