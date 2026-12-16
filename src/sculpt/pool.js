// Worker pool for parallel sculpt building
import * as THREE from 'three';

export function rawToGeo(raw) {
  const g = new THREE.BufferGeometry();
  for (const k in raw.attrs) {
    const a = raw.attrs[k];
    g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize));
  }
  g.setIndex(new THREE.BufferAttribute(raw.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

export class SculptPool {
  constructor(n) {
    this.workers = [];
    this.queue = [];
    this.pending = new Map();
    this.jid = 0;
    this.idle = [];
    let ok = true;
    for (let i = 0; i < n; i++) {
      try {
        const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => this._done(w, e.data);
        w.onerror = (e) => { console.warn('sculpt worker error', e.message); };
        this.workers.push(w);
        this.idle.push(w);
      } catch (e) { ok = false; }
    }
    this.ok = ok && this.workers.length > 0;
  }
  build(kind, id, lod = 1) {
    return new Promise((resolve, reject) => {
      const jid = ++this.jid;
      this.pending.set(jid, { resolve, reject });
      this.queue.push({ jid, kind, id, lod });
      this._pump();
    });
  }
  _pump() {
    while (this.idle.length && this.queue.length) {
      const w = this.idle.pop();
      const job = this.queue.shift();
      w.postMessage(job);
    }
  }
  _done(w, msg) {
    const p = this.pending.get(msg.jid);
    this.pending.delete(msg.jid);
    this.idle.push(w);
    this._pump();
    if (!p) return;
    if (msg.ok) p.resolve(msg.out); else p.reject(new Error(msg.err));
  }
  dispose() { this.workers.forEach((w) => w.terminate()); }
}
