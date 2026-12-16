// Particles: glass shards, debris, dust/stink puffs, sparkles, coins. Pooled instanced meshes + points.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

class ShardPool {
  constructor(scene, geo, mat, n) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.n = n;
    this.parts = [];
    for (let i = 0; i < n; i++) { this.parts.push({ life: 0 }); this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, _c.set(0xffffff)); }
    this.next = 0;
    scene.add(this.mesh);
  }
  emit(pos, vel, color, size, life, floorY, spin = 8) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    const p = this.parts[i];
    p.life = life; p.max = life; p.pos = pos.clone(); p.vel = vel.clone(); p.size = size; p.floorY = floorY;
    p.rot = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6); p.spin = new THREE.Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin);
    this.mesh.setColorAt(i, _c.set(color));
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.parts[i];
      if (p.life <= 0) continue;
      any = true;
      p.life -= dt;
      p.vel.y -= 16 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < p.floorY + p.size * 0.3) { p.pos.y = p.floorY + p.size * 0.3; p.vel.y *= -0.3; p.vel.x *= 0.6; p.vel.z *= 0.6; p.spin.multiplyScalar(0.6); }
      p.rot.x += p.spin.x * dt; p.rot.y += p.spin.y * dt; p.rot.z += p.spin.z * dt;
      const s = p.size * Math.min(1, p.life / 0.4);
      _q.setFromEuler(p.rot);
      _m.compose(p.pos, _q, _s.set(s, s, s));
      if (p.life <= 0) _m.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, _m);
    }
    if (any || this.dirty) this.mesh.instanceMatrix.needsUpdate = true;
    this.dirty = any;
  }
}

// soft round puffs (dust, stink gas, smoke) rendered as points
class PuffPool {
  constructor(scene, n) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); float a = smoothstep(0.5, 0.1, r); gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    });
    this.mat = m;
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.parts = Array.from({ length: n }, () => ({ life: 0 }));
    this.next = 0;
  }
  emit(pos, vel, color, size, life, grow = 1.5, alpha = 0.7, rise = 0) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    const p = this.parts[i];
    Object.assign(p, { life, max: life, pos: pos.clone(), vel: vel.clone(), color: new THREE.Color(color), s0: size, grow, alpha, rise });
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { this.size[i] = 0; continue; }
      p.life -= dt;
      p.vel.multiplyScalar(Math.exp(-dt * 2));
      p.vel.y += p.rise * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.max;
      this.pos[i * 3] = p.pos.x; this.pos[i * 3 + 1] = p.pos.y; this.pos[i * 3 + 2] = p.pos.z;
      this.col[i * 4] = p.color.r; this.col[i * 4 + 1] = p.color.g; this.col[i * 4 + 2] = p.color.b;
      this.col[i * 4 + 3] = p.alpha * Math.min(1, t * 6) * (1 - t);
      this.size[i] = p.s0 * (1 + t * p.grow);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.75 });
    const tetra = new THREE.TetrahedronGeometry(1, 0);
    tetra.scale(1, 0.25, 1.4);
    this.shards = new ShardPool(scene, tetra, glassMat, 260);
    const deb = new THREE.BoxGeometry(1, 1, 1);
    this.debris = new ShardPool(scene, deb, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 260);
    const coin = new THREE.CylinderGeometry(1, 1, 0.22, 14);
    coin.rotateX(Math.PI / 2);
    this.coins = new ShardPool(scene, coin, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 1 }), 160);
    this.puffs = new PuffPool(scene, 500);
  }
  glass(pos, n = 40, dir = null, floorY = null) {
    const fy = floorY ?? pos.y - 1.4;
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4);
      if (dir) v.addScaledVector(dir, 3 + Math.random() * 3);
      const p = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.0, (Math.random() - 0.5) * 0.8));
      this.shards.emit(p, v, Math.random() < 0.5 ? 0xd8f0ff : 0xa8d8ff, 0.03 + Math.random() * 0.06, 1.6 + Math.random() * 1.2, fy, 14);
    }
    this.dust(pos, 4, 0xdff0ff, 0.4);
  }
  debrisBurst(pos, colors, n = 26, floorY = null, size = 0.05) {
    const fy = floorY ?? pos.y - 1.0;
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 5);
      this.debris.emit(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.4, (Math.random() - 0.5) * 0.4)), v, colors[i % colors.length], size * (0.5 + Math.random()), 1.8 + Math.random(), fy, 12);
    }
    this.dust(pos, 6, 0xc8c0b8, 0.5);
  }
  coinsBurst(pos, n = 20, floorY = null) {
    const fy = floorY ?? pos.y - 1.2;
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 3, (Math.random() - 0.5) * 3);
      this.coins.emit(pos.clone(), v, 0xf3c33f, 0.06, 2 + Math.random(), fy, 18);
    }
  }
  dust(pos, n = 6, color = 0xb8b0a8, size = 0.35, alpha = 0.5) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 0.8, (Math.random() - 0.5) * 2);
      this.puffs.emit(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)), v, color, size * (0.6 + Math.random() * 0.6), 0.8 + Math.random() * 0.6, 1.8, alpha);
    }
  }
  gas(pos, radius = 4) {
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius;
      const p = pos.clone().add(new THREE.Vector3(Math.cos(a) * r * 0.3, 0.3 + Math.random() * 1.2, Math.sin(a) * r * 0.3));
      const v = new THREE.Vector3(Math.cos(a) * r * 0.9, Math.random() * 0.5, Math.sin(a) * r * 0.9);
      this.puffs.emit(p, v, i % 3 ? 0x9ad83a : 0xc8e85a, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2.5, 1.2, 0.45, 0.05);
    }
  }
  sparkle(pos, color = 0xffe07a, n = 12) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3);
      this.puffs.emit(pos.clone(), v, color, 0.12 + Math.random() * 0.1, 0.6 + Math.random() * 0.4, -0.5, 1.0);
    }
  }
  zap(pos, n = 30) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8);
      this.puffs.emit(pos.clone(), v, i % 2 ? 0x5fe0ff : 0xffffff, 0.15, 0.4 + Math.random() * 0.3, 0.5, 1.0);
    }
  }
  exhaust(pos, dir) { this.puffs.emit(pos, dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.4, 0)), 0x8a8a9a, 0.18, 0.9, 2.5, 0.25, 0.3); }
  update(dt) { this.shards.update(dt); this.debris.update(dt); this.coins.update(dt); this.puffs.update(dt); }
  setPointScale(h) { this.puffs.mat.uniforms.uScale.value = h * 0.9; }
}
