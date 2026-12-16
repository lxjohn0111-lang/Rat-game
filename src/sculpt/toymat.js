// Shared physically based "vinyl toy" material.
// Reads per-vertex color + (roughness, metalness, emissive) and adds a soft
// fresnel rim light so characters pop against the night like the reference art.
import * as THREE from 'three';

export const RIM = {
  uRimColor: { value: new THREE.Color(0x8a9cff) },
  uRim: { value: 0.55 },
};

const cache = new Map();

export function toyMaterial(opts = {}) {
  const key = JSON.stringify(opts);
  if (cache.has(key) && !opts.unique) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    envMapIntensity: opts.env ?? 1,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColor = RIM.uRimColor;
    sh.uniforms.uRim = RIM.uRim;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rme;\nvarying vec3 vRme;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme = rme;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRme;\nuniform vec3 uRimColor;\nuniform float uRim;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vRme.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vRme.y;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vRme.z * 2.2;
        float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += uRimColor * rimF * uRim * ${(opts.rim ?? 1).toFixed(2)} * (0.12 + diffuseColor.rgb) * (1.0 - vRme.y * 0.7);
        ${opts.hl ? 'totalEmissiveRadiance += vec3(1.0, 0.78, 0.3) * (0.10 + pow(rimF, 0.7) * 1.4);' : ''}`
      );
  };
  m.customProgramCacheKey = () => 'toy' + (opts.doubleSide ? 'D' : '') + (opts.transparent ? 'T' : '') + (opts.rim ?? 1) + (opts.hl ? 'H' : '');
  if (!opts.unique) cache.set(key, m);
  return m;
}

// Convert a regular geometry into toy-format: adds color + rme attributes
export function paintGeo(geo, hex, rough = 0.6, metal = 0, emit = 0) {
  const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const col = new Float32Array(n * 3), r = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    r[i * 3] = rough; r[i * 3 + 1] = metal; r[i * 3 + 2] = emit;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('rme', new THREE.BufferAttribute(r, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
