// Renders real 3D character portraits (polaroid faces, full-body mugshots) for the UI with a small offscreen renderer.
import * as THREE from 'three';
import { CharacterRig } from '../models/characters.js';
import { itemGeometry } from '../game/items.js';
import { toyMaterial } from '../sculpt/toymat.js';

export class Portraits {
  constructor() {
    this.cache = {};
    this.r = null;
    this.ready = new Set();
    this.listeners = [];
  }
  init() {
    if (this.r) return;
    const c = document.createElement('canvas');
    this.r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setPixelRatio(1);
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.05;
    const s = (this.scene = new THREE.Scene());
    s.add(new THREE.HemisphereLight(0xdfe6ff, 0x50404a, 1.6));
    const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(1.5, 2.5, 3); s.add(k);
    const rim = new THREE.DirectionalLight(0xff9ad0, 1.6); rim.position.set(-2.5, 1.5, -1.5); s.add(rim);
    const rim2 = new THREE.DirectionalLight(0x8ad0ff, 1.2); rim2.position.set(2.5, 1, -2); s.add(rim2);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
  }
  has(look) { return !!this.cache[look + ':face']; }
  // kind: 'face' (head & shoulders, colored bg) | 'body' (transparent full body)
  get(look, kind = 'face') { return this.cache[look + ':' + kind] || null; }
  make(look, opts = {}) {
    if (this.cache[look + ':face'] && !opts.force) return;
    this.init();
    let rig;
    try { rig = new CharacterRig(look); } catch (e) { console.warn('portrait failed', look, e); return; }
    this.scene.add(rig.root);
    rig.update(0.016, {});
    for (let i = 0; i < 4; i++) rig.update(0.1, {});
    rig.root.updateMatrixWorld(true);
    const m = rig.meta, h = rig.height;
    // face
    this.r.setSize(256, 256, false);
    this.cam.aspect = 1; this.cam.fov = 26; this.cam.updateProjectionMatrix();
    rig.root.rotation.y = 0.32;
    rig.root.updateMatrixWorld(true);
    this.cam.position.set(0.25, m.eyeY + 0.02, 1.35);
    this.cam.lookAt(0, m.eyeY - 0.1, 0);
    this.scene.background = new THREE.Color(opts.bg ?? 0x3a3060);
    this.r.render(this.scene, this.cam);
    this.cache[look + ':face'] = this.r.domElement.toDataURL('image/png');
    // full body (mugshot)
    this.r.setSize(320, 480, false);
    this.cam.aspect = 320 / 480; this.cam.fov = 24; this.cam.updateProjectionMatrix();
    rig.root.rotation.y = 0.12;
    rig.root.updateMatrixWorld(true);
    this.cam.position.set(0, h * 0.62, 4.6);
    this.cam.lookAt(0, 0.86, 0);
    this.scene.background = null;
    this.r.render(this.scene, this.cam);
    this.cache[look + ':body'] = this.r.domElement.toDataURL('image/png');
    this.scene.remove(rig.root);
    rig.mesh.skeleton?.dispose?.();
    this.listeners.forEach((f) => f(look));
  }
  // a loot prop on a transparent background (used for the takeover poster)
  prop(id) {
    const k = id + ':prop';
    if (this.cache[k]) return this.cache[k];
    const geo = itemGeometry(id); if (!geo) return null;
    this.init();
    const m = new THREE.Mesh(geo, toyMaterial());
    geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
    m.position.set(-c.x, -c.y, -c.z);
    const g = new THREE.Group(); g.add(m); g.rotation.y = 0.5;
    this.scene.add(g);
    this.r.setSize(420, 420, false);
    this.cam.aspect = 1; this.cam.fov = 28; this.cam.updateProjectionMatrix();
    const d = Math.max(sz.x, sz.y, sz.z) * 2.3;
    this.cam.position.set(0, sz.y * 0.25, d); this.cam.lookAt(0, 0, 0);
    this.scene.background = null;
    this.r.render(this.scene, this.cam);
    this.cache[k] = this.r.domElement.toDataURL('image/png');
    this.scene.remove(g);
    return this.cache[k];
  }
}
