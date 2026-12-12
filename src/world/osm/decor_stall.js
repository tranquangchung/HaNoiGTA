// decor_stall.js — ô mai glass-jar display stall (PH06 Hàng Buồm, WAVE 9).
// The unique model for this street: a tiered wooden shelf of glass jars holding
// candied fruit / sweets (ô mai), the Old Quarter trade Hàng Buồm is known for
// (BACKLOG PH06 hint "sweets"). Local axes match the other decor props: +z
// along the street (default yaw), +x toward the road; ~1.0 m wide, 0.56 m deep,
// ~1.5 m tall. Low-poly, baked vertex colours, merged once by decor.js geos().
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WOOD = 0x8a6a3c, WOOD2 = 0x9a7a48, LID = 0x7a5a3a;
// jar contents: candied haw red, apricot yellow-green, lotus green, amber...
const JARS = [0xd9453a, 0xe8b23e, 0x4a8a58, 0xb98d4f, 0xc8453a, 0xd98e2e];

export function omaiStall(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const parts = [];
  // four legs + three shelf boards + top board + red canopy
  for (const sz of [-0.44, 0.44]) for (const sx of [-0.22, 0.22]) parts.push(t(B(0.06, 1.3, 0.06, sx, 0.65, sz), WOOD));
  for (const y of [0.35, 0.72, 1.09]) parts.push(t(B(0.5, 0.04, 1.0, 0, y), WOOD2));
  parts.push(t(B(0.6, 0.05, 1.06, 0, 1.42), WOOD));
  parts.push(t(B(0.66, 0.03, 1.12, 0, 1.47), 0xc8453a));
  // back panel; the road side (+x) stays open so the jars face the street
  parts.push(t(B(0.03, 1.05, 1.0, -0.26, 0.75), WOOD));
  // glass jars of ô mai on the two upper shelves (6-seg cylinders + lids)
  let ji = 0;
  for (const y of [0.44, 0.81]) for (const z of [-0.3, 0, 0.3]) {
    parts.push(t(C(0.055, 0.055, 0.14, 6, 0.02, y, z), JARS[ji++ % JARS.length]));
    parts.push(t(C(0.06, 0.06, 0.025, 6, 0.02, y + 0.08, z), LID));
  }
  // paper boxes / small crate on the bottom shelf
  parts.push(t(B(0.18, 0.13, 0.24, 0.05, 0.44, -0.22), 0xc9b98a));
  parts.push(t(B(0.16, 0.11, 0.2, 0.05, 0.435, 0.18), 0xb5442e));
  return m(parts);
}