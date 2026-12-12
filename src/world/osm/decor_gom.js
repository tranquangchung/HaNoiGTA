// decor_gom.js — gốm stack (PH26 Nghi Tàm ceramic village, WAVE 9:
// "dyke road, ceramic wall, flower market"). Nghi Tàm is a traditional
// pottery village on the north shore of Hồ Tây: unglazed terracotta pots
// cool in stacks beside the kilns, glazed jars wait by the road. Local
// axes match the other decor props: +z along the street (default yaw),
// +x toward the road; footprint ~0.55 m, ~0.5 m tall. Ground kind.
// Low-poly, baked vertex colours, merged once by decor.js geos().
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TERRA = 0xb06a42, TERRA_DK = 0x96562f, GLAZE = 0x6a7a5a, RIM = 0x8a5232;

export function gomStack(THREE) {
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const parts = [];
  // bottom pot: tapered body + rim band (unglazed terracotta)
  parts.push(t(C(0.17, 0.12, 0.20, 10, 0, 0.10, 0), TERRA));
  parts.push(t(C(0.18, 0.18, 0.035, 10, 0, 0.205, 0), RIM));
  // second pot nested on top, slightly smaller
  parts.push(t(C(0.14, 0.10, 0.17, 10, 0.015, 0.31, -0.01), TERRA_DK));
  parts.push(t(C(0.15, 0.15, 0.03, 10, 0.015, 0.40, -0.01), RIM));
  // glazed celadon jar standing beside the stack
  parts.push(t(C(0.075, 0.11, 0.30, 10, -0.24, 0.15, 0.08), GLAZE));
  parts.push(t(C(0.055, 0.075, 0.06, 10, -0.24, 0.32, 0.08), GLAZE));
  // small terracotta bowl in front
  parts.push(t(C(0.10, 0.06, 0.09, 10, 0.16, 0.045, 0.18), TERRA));
  return m(parts);
}