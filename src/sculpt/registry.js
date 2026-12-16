// Registry of everything that is sculpted with the SDF engine. Runs in workers or main thread.
import { sculptHuman, sculptFPArm } from '../models/human.js';
import { lookDef } from '../models/looks.js';
import { PROP_SCULPTS } from '../models/propsculpts.js';
import { simplifyRaw } from './simplify.js';

export const CHAR_SCALE = 1.22;

function pack(geo) {
  const attrs = {};
  for (const k in geo.attributes) {
    const a = geo.attributes[k];
    attrs[k] = { array: a.array, itemSize: a.itemSize };
  }
  return { attrs, index: geo.index.array };
}

export function buildRaw(kind, id, lod = 1) {
  if (kind === 'char') {
    const def = lookDef(id);
    const { sculpt, meta } = sculptHuman(def);
    const geo = sculpt.build({ cell: (def.cell ?? 0.0095) * lod, skinSharp: 0.016 });
    geo.scale(CHAR_SCALE, CHAR_SCALE, CHAR_SCALE);
    const bones = sculpt.bones.map((b) => ({ name: b.name, parent: b.parent, pos: b.pos.map((v) => v * CHAR_SCALE) }));
    const m = { ...meta };
    delete m.J;
    for (const k of ['eyeR', 'eyeX', 'eyeY', 'eyeZ', 'hcY', 'chestY', 'waistY', 'hipY', 'kneeY', 'neckY', 'height']) m[k] *= CHAR_SCALE;
    const fpL = simplifyRaw(pack(sculptFPArm(def, -1)), 0.3, 0.002), fpR = simplifyRaw(pack(sculptFPArm(def, 1)), 0.3, 0.002);
    return { ...simplifyRaw(pack(geo), 0.26, 0.0025), bones, meta: m, fpL, fpR };
  }
  if (kind === 'prop') {
    const S = PROP_SCULPTS[id]();
    const geo = S.build({ cell: (S.cell ?? 0.008) * lod, skin: false });
    return simplifyRaw(pack(geo), S.ratio ?? 0.14, S.err ?? 0.003);
  }
  throw new Error('unknown kind ' + kind);
}
