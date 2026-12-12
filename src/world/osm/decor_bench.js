// decor_bench.js — ghế đá (stone bench) for the PH20 Phan Đình Phùng sấu
// boulevard (WAVE 9). Old French-quarter style: two stone leg blocks, a slab
// seat (top 0.45 m) and a low backrest, proportions echoing the Hồ Gươm
// lakeside benches (lakeside.js benchGeo) but as a street decor kind placed
// under the big tree rows. Local axes match the other decor props: +z along
// the street, seat faces +x (generator sets yaw so +x points at the road).
// Footprint 0.56 x 1.9 m -> bounding circle r ~ 1.0 (checker RADII).
// Low-poly, baked vertex colours, merged once by decor.js geos().
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STONE = 0xb8b4a8, STONE_DK = 0x8e8a7f;

export function stoneBench(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const parts = [];
  // two leg blocks
  parts.push(t(B(0.5, 0.36, 0.16, 0, 0.18, 0.72), STONE_DK));
  parts.push(t(B(0.5, 0.36, 0.16, 0, 0.18, -0.72), STONE_DK));
  // seat slab, top at 0.45
  parts.push(t(B(0.56, 0.09, 1.9, 0, 0.405, 0), STONE));
  // low backrest behind (at -x), posts down to the seat
  parts.push(t(B(0.09, 0.4, 1.9, -0.26, 0.65, 0), STONE));
  parts.push(t(B(0.1, 0.34, 0.1, -0.26, 0.5, 0.85), STONE_DK));
  parts.push(t(B(0.1, 0.34, 0.1, -0.26, 0.5, -0.85), STONE_DK));
  return m(parts);
}