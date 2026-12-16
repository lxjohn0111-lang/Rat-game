// Attribute-aware mesh decimation (meshoptimizer). Keeps silhouettes, color borders and normals.
import { MeshoptSimplifier } from 'meshoptimizer';

export const simplifierReady = MeshoptSimplifier.ready.then(() => { MeshoptSimplifier.useExperimentalFeatures = true; });

// raw: {attrs:{name:{array,itemSize}}, index}
export function simplifyRaw(raw, ratio = 0.25, error = 0.01) {
  const pos = raw.attrs.position.array;
  const nor = raw.attrs.normal?.array;
  const col = raw.attrs.color?.array;
  const vc = pos.length / 3;
  let idx = raw.index instanceof Uint32Array ? raw.index : new Uint32Array(raw.index);
  const attr = new Float32Array(vc * 6);
  for (let i = 0; i < vc; i++) {
    attr[i * 6] = nor ? nor[i * 3] : 0; attr[i * 6 + 1] = nor ? nor[i * 3 + 1] : 0; attr[i * 6 + 2] = nor ? nor[i * 3 + 2] : 0;
    attr[i * 6 + 3] = col ? col[i * 3] : 0; attr[i * 6 + 4] = col ? col[i * 3 + 1] : 0; attr[i * 6 + 5] = col ? col[i * 3 + 2] : 0;
  }
  const target = Math.max(36, Math.floor((idx.length * ratio) / 3) * 3);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 6, [0.35, 0.35, 0.35, 1.4, 1.4, 1.4], null, target, error, []);
  const [remap, unique] = MeshoptSimplifier.compactMesh(out);
  const attrs = {};
  for (const k in raw.attrs) {
    const a = raw.attrs[k], s = a.itemSize;
    const Arr = a.array.constructor;
    const na = new Arr(unique * s);
    for (let v = 0; v < vc; v++) {
      const r = remap[v];
      if (r === 0xffffffff || r >= unique) continue;
      for (let j = 0; j < s; j++) na[r * s + j] = a.array[v * s + j];
    }
    attrs[k] = { array: na, itemSize: s };
  }
  const index = unique < 65536 ? new Uint16Array(out) : out;
  return { ...raw, attrs, index };
}
