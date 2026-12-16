// Streams sculpted characters/props: worker pool builds, IndexedDB cache (fast repeat loads), dedupe, priorities.
import { SculptPool } from '../sculpt/pool.js';
import { buildRaw } from '../sculpt/registry.js';
import { provideCharRaw } from '../models/characters.js';
import { provideItemRaw } from './items.js';
import { IS_MOBILE } from './device.js';

const VER = 'cc3';
const DB = 'crookedcrew_assets';

function idb() {
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('raw');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
}

export class Assets {
  constructor() {
    // phones: fewer threads (memory, heat) and coarser sculpts that build about twice as fast
    const n = Math.max(2, Math.min(IS_MOBILE ? 3 : 6, (navigator.hardwareConcurrency || 4) - 1));
    this.lod = IS_MOBILE ? 1.25 : 1;
    this.pool = new SculptPool(n);
    this.p = new Map();
    this.done = new Set();
    this.dbp = idb();
  }
  async getCached(key) {
    const db = await this.dbp; if (!db) return null;
    return new Promise((res) => {
      try {
        const tx = db.transaction('raw', 'readonly');
        const q = tx.objectStore('raw').get(VER + ':' + key);
        q.onsuccess = () => res(q.result || null);
        q.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  }
  async putCached(key, raw) {
    const db = await this.dbp; if (!db) return;
    try { db.transaction('raw', 'readwrite').objectStore('raw').put(raw, VER + ':' + key); } catch (e) {}
  }
  build(kind, id) {
    const key = kind + ':' + id;
    if (this.p.has(key)) return this.p.get(key);
    const ckey = this.lod === 1 ? key : key + '@' + this.lod;
    const pr = (async () => {
      let raw = await this.getCached(ckey);
      if (!raw) {
        if (this.pool.ok) { try { raw = await this.pool.build(kind, id, this.lod); } catch (e) { console.warn('worker build failed', key, e); } }
        if (!raw) raw = buildRaw(kind, id, this.lod);
        this.putCached(ckey, raw);
      }
      if (kind === 'char') provideCharRaw(id, raw); else provideItemRaw(id, raw);
      this.done.add(key);
      return true;
    })();
    this.p.set(key, pr);
    return pr;
  }
  char(id) { return this.build('char', id); }
  prop(id) { return this.build('prop', id); }
  has(kind, id) { return this.done.has(kind + ':' + id); }
  all(list) { return Promise.all(list.map(([k, id]) => this.build(k, id))); }
}
