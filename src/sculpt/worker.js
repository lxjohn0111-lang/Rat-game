// Builds sculpted geometry off the main thread. Receives {jid, kind, id}; returns typed arrays.
import { buildRaw } from './registry.js';
import { simplifierReady } from './simplify.js';
const ready = simplifierReady;
self.onmessage = async (e) => {
  const { jid, kind, id, lod } = e.data;
  await ready;
  try {
    const out = buildRaw(kind, id, lod ?? 1);
    const transfer = [];
    for (const k in out.attrs) transfer.push(out.attrs[k].array.buffer);
    transfer.push(out.index.buffer);
    self.postMessage({ jid, ok: true, out }, transfer);
  } catch (err) {
    self.postMessage({ jid, ok: false, err: String(err && err.stack || err) });
  }
};
