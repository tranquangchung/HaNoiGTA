// decor_props.js — extra decor prop geometry beyond the built-in decor.js set.
// PH01 (Hang Ma, votive-paper street): 'vangma' = stack of gold-paper votive
// bundles with red bands, the street's signature pavement goods. Low-poly,
// baked vertex colours, merged once by decor.js geos(). Local +z = street
// direction (decor.js default yaw); ground at y=0; footprint r ~0.3 m, h ~0.42 m.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function vangmaGeo(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour (same recipe as decor.js)
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const parts = [
    // bottom bundle + red band, middle bundle + band, top bundle (slight offset)
    t(B(0.46, 0.14, 0.32, 0, 0.07), 0xe0a832), t(B(0.47, 0.05, 0.33, 0, 0.07), 0xc8352a),
    t(B(0.42, 0.13, 0.30, 0, 0.21), 0xf0c040), t(B(0.43, 0.045, 0.31, 0, 0.21), 0xb8301e),
    t(B(0.36, 0.12, 0.26, 0.03, 0.34, 0.01), 0xe8b23e),
  ];
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  return merged;
}