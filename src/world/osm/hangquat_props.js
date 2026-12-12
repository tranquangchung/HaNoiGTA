// hangquat_props.js — PH05 Hàng Quạt street props (WAVE 9, owner hint: altar
// goods, red/gold worship items, flags). Two GROUND decor kinds built by
// decor.js geos(): flag_bundle (cờ hội — festival red-flag stand outside
// worship-goods shops) and altar_stack (đồ thờ — stacked red-lacquer offering
// trays with a gold box + red candles). Low-poly, vertex colours baked like
// the other decor.js kinds. Fixed palette: deliberately NOT in TINT — a
// per-instance tint would wash out the red/gold.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildHangquatProps(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const RED = 0xc42319, LAC = 0xa81f16, GOLD = 0xd9a520, GOLD2 = 0xe8c25a;
  const POLE = 0x3a2a1a, WOOD = 0x8a6a3c, WOOD2 = 0x7a5c34, CANDLE = 0xd8452f;

  // flag_bundle: wooden crate base + 3 poles (h ~1.4-1.8 m) with plain red
  // festival flags trimmed gold. Footprint r 0.3 m, faces (sin yaw, cos yaw).
  const flag = (x, z, h, w) => [
    t(C(0.014, 0.014, h, 4, x, 0.2 + h / 2, z), POLE),
    t(B(w, 0.42, 0.014, x + w / 2 + 0.01, 0.2 + h - 0.24, z), RED),
    t(B(w, 0.05, 0.016, x + w / 2 + 0.01, 0.2 + h - 0.43, z), GOLD),
  ];
  const flag_bundle = m([
    t(B(0.42, 0.2, 0.32, 0, 0.1, 0), WOOD),
    t(B(0.44, 0.04, 0.34, 0, 0.21, 0), WOOD2),
    ...flag(-0.13, -0.06, 1.5, 0.3),
    ...flag(0.0, 0.07, 1.72, 0.34),
    ...flag(0.13, -0.05, 1.42, 0.28),
  ]);

  // altar_stack: three stacked red-lacquer trays with gold rims, gold box +
  // lid on top, two red candles. Footprint r 0.35 m.
  const tray = (w, d, y) => [t(B(w, 0.07, d, 0, y + 0.035), LAC), t(B(w + 0.03, 0.025, d + 0.03, 0, y + 0.082), GOLD)];
  const altar_stack = m([
    ...tray(0.52, 0.36, 0.0),
    ...tray(0.42, 0.3, 0.1),
    t(B(0.3, 0.14, 0.22, 0, 0.275), GOLD),
    t(B(0.32, 0.03, 0.24, 0, 0.36), GOLD2),
    t(C(0.03, 0.03, 0.16, 6, -0.11, 0.455, 0.05), CANDLE),
    t(C(0.035, 0.035, 0.03, 6, -0.11, 0.39, 0.05), GOLD2),
    t(C(0.03, 0.03, 0.13, 6, 0.1, 0.44, -0.05), CANDLE),
    t(C(0.035, 0.035, 0.03, 6, 0.1, 0.39, -0.05), GOLD2),
  ]);

  return { flag_bundle, altar_stack };
}