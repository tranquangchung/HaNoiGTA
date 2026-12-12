// decor_mosaic.js — ceramic mosaic panel (PH37 Trần Quang Khải / Trần Nhật
// Duật, WAVE 9: "dyke road, bus, ceramic mosaic"). A flat paving-mosaic
// panel like the tile inlays of the French-quarter sidewalks and boulevard
// plazas: a pale stone slab with a 3x4 grid of raised glazed ceramic tiles
// (cobalt / white / terracotta / celadon). Local axes match the other decor
// props: +z along the street (default yaw), +x toward the road. Footprint
// ~0.60 x 0.90 m, ~0.07 m tall. Ground kind (no tint, fixed pattern).
// Low-poly, baked vertex colours, merged once by decor.js geos().
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GROUT = 0xcfc9ba, SLAB = 0xb9b3a4;
const COBALT = 0x2f4d8a, WHITE = 0xe9e4d6, TERRA = 0xb06a42, CELADON = 0x7a9a7e;

export function mosaicPanel(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const parts = [];
  // base slab (slightly raised to avoid z-fighting with the ground plane)
  parts.push(t(B(0.60, 0.05, 0.90, 0, 0.025), SLAB));
  // grout bed the tiles sit in
  parts.push(t(B(0.52, 0.012, 0.82, 0, 0.056), GROUT));
  // 3 x 4 tile grid: symmetric motif — celadon/white centre column, cobalt
  // and terracotta corners, like colonial-era pavement inlay.
  const cols = [COBALT, CELADON, COBALT];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      const hex = (r === 0 || r === 3) ? (c === 1 ? WHITE : TERRA) : cols[c];
      parts.push(t(B(0.15, 0.018, 0.185, (c - 1) * 0.17, 0.068, (r - 1.5) * 0.2), hex));
    }
  }
  return m(parts);
}