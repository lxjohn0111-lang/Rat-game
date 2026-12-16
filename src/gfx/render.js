// Renderer, night sky, fog, lighting rig, light manager and post-processing
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { setAnisotropy } from './textures.js';

export const QUALITY = {
  high: { pr: 1.5, shadow: 2048, bloom: true, msaa: 4, lights: 10 },
  medium: { pr: 1.0, shadow: 1536, bloom: true, msaa: 2, lights: 8 },
  low: { pr: 0.8, shadow: 1024, bloom: false, msaa: 0, lights: 6 },
  mobile: { pr: 1.25, shadow: 1024, bloom: false, msaa: 0, lights: 4 },
};

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.32 }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uSat: { value: 1.12 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; uniform vec4 uFlash; uniform float uSat; uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      vec4 c = texture2D(tDiffuse, uv);
      float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      // cool shadows, warm highlights (night grade)
      c.rgb += vec3(-0.004, 0.0, 0.014) * (1.0 - smoothstep(0.0, 0.5, l));
      vec2 d = uv - 0.5; d.x *= uRes.x / uRes.y;
      float v = smoothstep(0.95, 0.25, length(d));
      c.rgb *= mix(1.0 - uVig, 1.0, v);
      c.rgb = mix(c.rgb, uFlash.rgb, uFlash.a * (0.4 + 0.6 * (1.0 - v)));
      c.rgb += (hash(uv * uRes + uTime) - 0.5) * 0.012;
      gl_FragColor = c;
    }`,
};

export class Render {
  constructor(canvas, qualityName = 'high') {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    setAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x241f44, 0.0105);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900);
    this.scene.add(this.camera);
    this.time = 0;
    this._buildSky();
    this._buildLights();
    this._buildEnv();
    this.lm = new LightManager(this.scene, 10);
    this.setQuality(qualityName);
    this.flash = GradeShader.uniforms.uFlash.value;
    this.flashT = 0;
    window.addEventListener('resize', () => this.resize());
  }
  setQuality(name) {
    this.qName = name;
    this.q = QUALITY[name];
    const r = this.renderer;
    this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.lm.setCount(this.q.lights);
    this._buildComposer();
    this.resize();
  }
  _buildComposer() {
    const r = this.renderer;
    if (this.composer) this.composer.dispose?.();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: this.q.msaa });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
      this.composer.addPass(this.bloom);
    } else this.bloom = null;
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.q.pr) * (this.dynScale ?? 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    if (this.bloom) this.bloom.resolution.set(w * pr * 0.5, h * pr * 0.5);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.grade.uniforms.uRes.value.set(w, h);
  }
  _buildSky() {
    const geo = new THREE.SphereGeometry(800, 48, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color(0x070a22) }, uMid: { value: new THREE.Color(0x2a2058) }, uHor: { value: new THREE.Color(0x7a3e78) }, uMoonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHor, uMoonDir; uniform float uTime; varying vec3 vDir;
        float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 c = mix(uHor, uMid, smoothstep(-0.05, 0.25, y));
          c = mix(c, uTop, smoothstep(0.2, 0.85, y));
          c = mix(c, vec3(0.06,0.05,0.12), smoothstep(0.0, -0.2, y));
          // stars
          vec3 sp = d * 220.0; vec3 id = floor(sp); vec3 f = fract(sp) - 0.5;
          float s = h3(id); float st = step(0.985, s) * smoothstep(0.32, 0.0, length(f)) * smoothstep(0.05, 0.35, y);
          st *= 0.6 + 0.4 * sin(uTime * (2.0 + s * 4.0) + s * 40.0);
          c += vec3(0.9, 0.9, 1.0) * st * 1.6;
          // moon
          float md = dot(d, uMoonDir);
          float disc = smoothstep(0.99935, 0.99955, md);
          vec3 moon = vec3(1.0, 0.96, 0.85) * 3.2 * disc;
          float crater = h3(floor(d * 900.0)); moon *= 0.9 + 0.1 * crater;
          c += moon + vec3(0.55, 0.5, 0.9) * pow(max(md, 0.0), 300.0) * 0.6 + vec3(0.35, 0.3, 0.6) * pow(max(md, 0.0), 18.0) * 0.12;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }
  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0x6c7bd0, 0x2a1d33, 0.95);
    this.scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xb4c0ff, 1.15));
    sun.castShadow = true;
    const S = 34;
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.camera.layers.enable(1); // hidden first-person body still casts its shadow
    this.sunDir = new THREE.Vector3(-0.45, 0.8, -0.5).normalize();
    this.scene.add(sun, sun.target);
    this.amb = new THREE.AmbientLight(0x31285a, 0.35);
    this.scene.add(this.amb);
  }
  _buildEnv() {
    // tiny emissive "room" for reflections: neon panels on a dark purple box
    const pm = new THREE.PMREMGenerator(this.renderer);
    const es = new THREE.Scene();
    es.background = new THREE.Color(0x1a1430);
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: 0x241c40, side: THREE.BackSide }));
    es.add(box);
    const panel = (c, x, y, z, sx, sy, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; m.lookAt(0, 0, 0); es.add(m); };
    panel(new THREE.Color(0xffd9a0).multiplyScalar(3), 0, 4.9, 0, 4, 4);
    panel(new THREE.Color(0xff5fa8).multiplyScalar(2), -4.9, 1, 0, 2.5, 4);
    panel(new THREE.Color(0x5fe0ff).multiplyScalar(2), 4.9, 1, 2, 2.5, 4);
    panel(new THREE.Color(0x8a9cff).multiplyScalar(1.4), 0, 1, -4.9, 6, 3);
    this.env = pm.fromScene(es, 0.03).texture;
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.55;
    pm.dispose();
  }
  // keep the moon shadow box around the camera, snapped to texels to avoid shimmering
  followShadow(p) {
    const s = this.sun;
    const step = (2 * 34) / s.shadow.mapSize.x;
    const cx = Math.round(p.x / step) * step, cz = Math.round(p.z / step) * step;
    s.target.position.set(cx, 0, cz);
    s.position.set(cx + this.sunDir.x * 80, this.sunDir.y * 80, cz + this.sunDir.z * 80);
  }
  doFlash(color, a = 0.6) { this.flash.set(color.r, color.g, color.b, a); }
  render(dt) {
    this.time += dt;
    this.sky.position.copy(this.camera.position);
    this.sky.material.uniforms.uTime.value = this.time;
    this.grade.uniforms.uTime.value = this.time % 100;
    this.flash.w = Math.max(0, this.flash.w - dt * 2.2);
    this.lm.update(this.camera.position, dt);
    this.composer.render(dt);
  }
}

// Fixed pool of point lights assigned each frame to the nearest registered sources.
// Keeps the shader light count constant (no recompiles) while a town can have hundreds of lamps.
export class LightManager {
  constructor(scene, n) {
    this.scene = scene;
    this.sources = [];
    this.pool = [];
    this.setCount(n);
    this.t = 0;
  }
  setCount(n) {
    while (this.pool.length < n) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); this.scene.add(l); this.pool.push(l); }
    while (this.pool.length > n) { const l = this.pool.pop(); this.scene.remove(l); }
    this.n = n;
  }
  add(pos, color, intensity, distance, opts = {}) {
    const s = { pos: new THREE.Vector3().copy(pos), color: new THREE.Color(color), intensity, distance, on: true, flicker: opts.flicker || 0, prio: opts.prio ?? 1, cur: 0, tag: opts.tag, phase: Math.random() * 10 };
    this.sources.push(s);
    return s;
  }
  remove(s) { const i = this.sources.indexOf(s); if (i >= 0) this.sources.splice(i, 1); }
  clearTag(tag) { this.sources = this.sources.filter((s) => s.tag !== tag); }
  update(cam, dt) {
    this.t += dt;
    const arr = [];
    for (const s of this.sources) {
      if (!s.on) continue;
      const d = s.pos.distanceToSquared(cam);
      if (d > 70 * 70) continue;
      arr.push([d / (s.prio * s.intensity * 0.2 + 1), s]);
    }
    arr.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < this.pool.length; i++) {
      const l = this.pool[i];
      const e = arr[i];
      if (!e) { l.intensity = 0; continue; }
      const s = e[1];
      l.position.copy(s.pos);
      l.color.copy(s.color);
      let I = s.intensity;
      if (s.flicker) I *= 1 - s.flicker * (0.5 + 0.5 * Math.sin(this.t * 23 + s.phase)) * (Math.sin(this.t * 3.1 + s.phase) > 0.6 ? 1 : 0.1);
      // fade by rank so swaps are not visible
      const fade = i > this.pool.length - 3 ? 0.5 : 1;
      l.intensity = I * fade;
      l.distance = s.distance;
      l.decay = 1.6;
    }
  }
}
