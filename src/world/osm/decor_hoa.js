// decor_hoa.js — Tết flower bucket (PH13 Hàng Lược, WAVE 9 "Tết flower street").
// A galvanised zinc bucket of cut flowers/fruit stands at Old Quarter shopfronts
// in the days before Tết: yellow chrysanthemum, red apricot blossom, kumquat
// sprigs with leaves. Local axes match the other decor props: +z along the
// street (default yaw), +x toward the road; ~0.34 m bucket, ~0.62 m tall.
// Low-poly, baked vertex colours, merged once by decor.js geos().
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ZINC = 0x98a0a6, RIM = 0xb4bcc2, STEM = 0x4a7a3a, LEAF = 0x3f6e34;
const MUM = 0xe8c23e, APRICOT = 0xd9453a, KUMQUAT = 0xe8942e;

export function hoaBucket(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const S = (r, x, y, z, sy = 1) => new THREE.SphereGeometry(r, 6, 4).scale(1, sy, 1).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const parts = [];
  // bucket: tapered body + rim band
  parts.push(t(C(0.16, 0.12, 0.30, 10, 0, 0.15, 0), ZINC));
  parts.push(t(C(0.17, 0.17, 0.035, 10, 0, 0.30, 0), RIM));
  // stems + leaves
  for (const [sx, sz] of [[0, 0], [0.06, 0.04], [-0.05, 0.05], [0.04, -0.06], [-0.06, -0.03]]) {
    parts.push(t(C(0.008, 0.01, 0.26, 4, sx, 0.44, sz), STEM));
  }
  for (const [lx, lz, ly] of [[0.09, 0.02, 0.40], [-0.08, -0.05, 0.42], [0.02, 0.09, 0.38]])
    parts.push(t(S(0.05, lx, ly, lz, 0.4), LEAF));
  // flower heads: 3 chrysanthemum mums, 2 red apricot, 2 kumquat fruit
  for (const [fx, fy, fz, hex, r] of [
    [0, 0.60, 0, MUM, 0.075], [0.07, 0.55, 0.05, MUM, 0.055], [-0.06, 0.54, -0.04, MUM, 0.05],
    [0.05, 0.57, -0.07, APRICOT, 0.05], [-0.07, 0.56, 0.06, APRICOT, 0.045],
    [0.02, 0.50, 0.08, KUMQUAT, 0.035], [-0.03, 0.49, -0.09, KUMQUAT, 0.032],
  ]) parts.push(t(S(r, fx, fy, fz), hex));
  return m(parts);
}