// decor_props_ph19.js — PH19 (WAVE 9) new street model: the market stall (sạp chợ).
// Signature of the Phố Huế market stretch: striped tarpaulin gable canopy on four
// posts, goods table + lower shelf, produce blobs, sacks at the base. Low-poly,
// baked vertex colours, same conventions as the geos() table in decor.js
// (module stays side-effect free; geometry cached by the caller via geos()).
// Local axes: z = along the street (length 2.1 m), x = across (depth ~1.6 m
// under the canopy eaves), ridge at y 2.45 m. ~340 tris. VISUAL ONLY — no collider.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function stallGeo(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const I = (r, x, y, z, sy = 1) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    if (sy !== 1) g.scale(1, sy, 1);
    return g.translate(x, y, z);
  };
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  const WOOD = 0x8a6a3c, WOOD_DK = 0x6d5230, TOP = 0xa08050;
  const RED = 0xc62828, CREAM = 0xf2ede0, RIDGE = 0x8a2a1e;
  const parts = [];
  // four short legs + goods table + lower shelf
  for (const [lx, lz] of [[0.52, 0.9], [-0.52, 0.9], [0.52, -0.9], [-0.52, -0.9]]) {
    parts.push(t(B(0.07, 0.78, 0.07, lx, 0.39, lz), WOOD));
  }
  parts.push(t(B(1.3, 0.06, 2.1, 0, 0.81), TOP));
  parts.push(t(B(1.1, 0.04, 1.9, 0, 0.3), WOOD_DK));
  // four canopy posts up to the eaves/ridge line
  for (const [px, pz] of [[0.55, 0.95], [-0.55, 0.95], [0.55, -0.95], [-0.55, -0.95]]) {
    parts.push(t(B(0.06, 2.15, 0.06, px, 1.07, pz), WOOD_DK));
  }
  // striped gable canopy: 4 z-segments x 2 sloped panels, alternating red/cream.
  // panel slope: ridge (0, 2.45) -> eave (+-0.8, 2.12); half-angle atan(0.33/0.8) ~ 0.39
  const ZC = [-0.79, -0.26, 0.27, 0.8];
  ZC.forEach((zc, i) => {
    const col = i % 2 === 0 ? RED : CREAM;
    parts.push(t(B(0.92, 0.04, 0.53).rotateZ(0.39).translate(-0.4, 2.28, zc), col));
    parts.push(t(B(0.92, 0.04, 0.53).rotateZ(-0.39).translate(0.4, 2.28, zc), col));
  });
  parts.push(t(B(0.12, 0.07, 2.2, 0, 2.47), RIDGE));
  // produce on the table + a crate on the shelf + two sacks at the base
  parts.push(t(I(0.14, -0.22, 0.96, -0.5), 0x4c8a3f));
  parts.push(t(I(0.13, 0.26, 0.95, 0.12), 0xe07b00));
  parts.push(t(I(0.14, -0.16, 0.96, 0.62), 0xc0392b));
  parts.push(t(B(0.42, 0.28, 0.36, 0.24, 0.46, -0.42), 0x9a7a48));
  parts.push(t(I(0.2, 0.56, 0.15, 0.78, 0.7), 0xc9b280));
  parts.push(t(I(0.18, -0.6, 0.13, -0.72, 0.7), 0xb8a070));
  return m(parts);
}