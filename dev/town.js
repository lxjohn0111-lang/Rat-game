import * as THREE from 'three';
import { initPhysics, Physics } from '../src/game/physics.js';
import { Render } from '../src/gfx/render.js';
import { buildTown } from '../src/world/town.js';
const q = new URLSearchParams(location.search);
await initPhysics();
const phys = new Physics();
const r = new Render(document.getElementById('c'), q.get('q') || 'high');
const t0 = performance.now();
const town = buildTown(phys, r.lm, r.scene);
const tb = performance.now() - t0;
const [x, y, z, lx, ly, lz] = (q.get('cam') || '-55,1.4,-2,-55,1.5,-20').split(',').map(Number);
r.camera.position.set(x, y, z); r.camera.lookAt(lx, ly, lz);
r.followShadow(new THREE.Vector3(x, 0, z));
let tris = 0, calls = 0;
r.scene.traverse((o) => { if (o.isMesh && o.geometry.index) tris += o.geometry.index.count / 3; if (o.isMesh) calls++; });
console.log('build ms', tb.toFixed(0), 'tris', tris, 'meshes', calls, 'colliders', phys.world.colliders.len(), 'doors', town.doors.length, 'glass', town.glass.length, 'lights', r.lm.sources.length);
let n = 0;
function loop() { r.render(1 / 60); if (++n === 5) window.__ready = true; requestAnimationFrame(loop); }
loop();
const per = {};
for (const c of town.chunks) { let t = 0; c.traverse((o) => { if (o.isMesh && o.geometry.index) t += o.geometry.index.count / 3; }); per[c.name] = (per[c.name] || 0) + t; }
console.log('per chunk', JSON.stringify(per));
