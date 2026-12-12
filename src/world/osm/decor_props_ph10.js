// decor_props_ph10.js — PH10 (WAVE 9) new street model: the banyan tree (cây đa).
// Signature of the Hang Bông / Hàng Gai junction corner: multi-trunk, prop roots,
// wide flat canopy. Low-poly, baked vertex colours, same conventions as the
// geos() table in decor.js (module must stay side-effect free; geometry cached
// by the caller via geos()). ~328 tris. VISUAL ONLY — no collider.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function banyanGeo(THREE) {
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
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

  const BARK = 0x6b4f2a, BARK_DK = 0x57401f, LEAF = 0x2f6e33, LEAF_DK = 0x26592b;
  const parts = [];
  // three main trunks in a leaning triangle (the cây đa signature)
  parts.push(t(C(0.34, 0.52, 4.4, 7, 0, 2.2, 0), BARK));                    // main
  parts.push(t(C(0.24, 0.40, 3.9, 6, 0.85, 1.95, 0.5).rotateZ(-0.10), BARK)); // east lean
  parts.push(t(C(0.22, 0.38, 3.7, 6, -0.75, 1.85, -0.55).rotateZ(0.12), BARK_DK)); // west lean
  // prop / buttress roots: thin tapered cylinders leaning outward from the trunks
  const roots = [[1.15, 0.2], [-1.05, 0.75], [0.3, -1.15], [-0.4, 1.05], [0.9, -0.7]];
  for (const [rx, rz] of roots) {
    parts.push(t(C(0.05, 0.13, 2.1, 4).rotateZ(-rx * 0.2).rotateX(rz * 0.2)
      .translate(rx * 0.5, 1.0, rz * 0.5), BARK_DK));
  }
  // root flare at the base
  parts.push(t(C(0.5, 0.72, 0.5, 8, 0, 0.25), BARK_DK));
  // wide flat canopy: 6 squashed icosahedron blobs, ~7 m across, y 4.4..6.1
  parts.push(t(I(2.1, 0, 5.1, 0, 0.52), LEAF));
  parts.push(t(I(1.7, 1.9, 4.8, 0.9, 0.55), LEAF_DK));
  parts.push(t(I(1.6, -1.8, 4.9, -1.0, 0.55), LEAF));
  parts.push(t(I(1.5, 0.6, 4.7, -2.0, 0.5), LEAF_DK));
  parts.push(t(I(1.4, -0.9, 4.6, 1.9, 0.5), LEAF));
  parts.push(t(I(1.2, 2.6, 5.4, -1.4, 0.5), LEAF_DK));
  parts.push(t(I(1.1, -2.4, 5.5, 1.3, 0.5), LEAF));
  return m(parts);
}