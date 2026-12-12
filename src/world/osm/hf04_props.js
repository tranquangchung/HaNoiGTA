// hf04_props.js — HF04 (WAVE 15) pavement-life props for the OSM decor kit.
// tea_stall  : plastic-stool tea stall (quán nước.ve) — table, 2 stools, tarp awning, teapot
// bike_row   : two parked bikes side by side (xe đạp row along the kerb)
// pho_cart   : mobile pho/noodle cart — steel body, big wheels, canopy, steam pot
// lang_fence : white concrete fence run (Lăng Chủ tịch Hồ Chí Minh precinct, 4 m)
// guard_post : precinct guard bollard with red reflector band
// All ground kinds, fixed palette (deliberately NOT in decor.js TINT), base at
// y=0, +z along the street, front faces +x (hf04_life.js flips yaw for side<0).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ENAMEL = 0xe8e4d8, METAL = 0x8a8f94, ALU = 0xb8bcc0, WOOD = 0x6b4a2f;
const BLUE = 0x2f6ea5, GREEN = 0x27865a, RED = 0xc0392b, TARP = 0x3a6ea5;
const DARK = 0x262626, FRAME = 0x333333, BROWN = 0x5a3d26;
const WHITE = 0xece7da, WHITE2 = 0xf5f2e8, GRAY = 0xc9c5b8, STEEL = 0xc8ccd0;

export function buildHf04Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const I = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so the decor material shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const wheel = (r, x, y, z) => t(new THREE.CylinderGeometry(r, r, 0.05, 8).rotateZ(Math.PI / 2).translate(x, y, z), DARK);

  // --- tea_stall: 0.72 m table, 2 plastic stools, red tarp on 2 poles ---------
  const tea_stall = m([
    t(B(0.72, 0.05, 0.72, 0, 0.70, 0), ENAMEL),                 // table top
    t(B(0.045, 0.68, 0.045, -0.30, 0.34, -0.30), METAL),        // 4 legs
    t(B(0.045, 0.68, 0.045, 0.30, 0.34, -0.30), METAL),
    t(B(0.045, 0.68, 0.045, -0.30, 0.34, 0.30), METAL),
    t(B(0.045, 0.68, 0.045, 0.30, 0.34, 0.30), METAL),
    t(C(0.15, 0.17, 0.34, 6, 0.62, 0.17, 0.20), BLUE),          // stool 1
    t(C(0.15, 0.17, 0.34, 6, -0.62, 0.17, -0.20), GREEN),       // stool 2
    t(B(0.05, 2.05, 0.05, -0.58, 1.02, -0.50), METAL),          // awning poles
    t(B(0.05, 2.05, 0.05, -0.58, 1.02, 0.50), METAL),
    t(B(1.55, 0.04, 1.30, 0.12, 2.06, 0), RED),                 // tarp
    t(B(0.04, 0.16, 1.30, 0.88, 1.97, 0), RED),                 // front valance
    t(C(0.07, 0.09, 0.13, 7, 0.10, 0.79, 0.08), ALU),           // teapot
    t(I(0.03, 0.10, 0.88, 0.08), METAL),                        // lid knob
    t(C(0.028, 0.032, 0.05, 6, -0.12, 0.755, 0.16), ENAMEL),    // tea glasses
    t(C(0.028, 0.032, 0.05, 6, -0.12, 0.755, -0.16), ENAMEL),
  ]);

  // --- bike_row: two bikes side by side, facing +z -----------------------------
  const bike = (x0) => {
    const F = (w, h, d, x, y, z, rx = 0) => {
      const g = B(w, h, d);
      if (rx) g.rotateX(rx);
      return t(g.translate(x0 + x, y, z), FRAME);
    };
    return [
      wheel(0.33, x0, 0.33, -0.50), wheel(0.33, x0, 0.33, 0.52), // wheels
      F(0.045, 0.045, 0.95, 0, 0.66, 0.02),                      // top tube
      F(0.04, 1.00, 0.04, 0, 0.55, 0.05, 1.05),                  // down tube
      F(0.04, 0.40, 0.04, 0, 0.82, -0.38),                       // seat post
      t(B(0.13, 0.05, 0.26).translate(x0, 1.02, -0.40), BROWN),  // saddle
      t(B(0.035, 0.25, 0.035).translate(x0, 0.90, 0.50), DARK),  // stem
      t(B(0.42, 0.035, 0.035).translate(x0, 1.02, 0.50), DARK),  // handlebar
    ];
  };
  const bike_row = m([...bike(-0.36), ...bike(0.36)]);

  // --- pho_cart: steel body on 2 wheels, canopy, steam pot --------------------
  const pho_cart = m([
    t(B(0.60, 0.52, 1.05, 0, 0.63, 0), STEEL),                   // body
    t(B(0.52, 0.04, 0.95, 0, 0.30, 0), WOOD),                    // lower shelf
    wheel(0.30, -0.34, 0.30, -0.10), wheel(0.30, 0.34, 0.30, -0.10),
    t(B(0.035, 1.05, 0.035, -0.24, 1.42, -0.42), METAL),         // canopy poles
    t(B(0.035, 1.05, 0.035, 0.24, 1.42, -0.42), METAL),
    t(B(0.035, 1.05, 0.035, -0.24, 1.42, 0.42), METAL),
    t(B(0.035, 1.05, 0.035, 0.24, 1.42, 0.42), METAL),
    t(B(0.80, 0.035, 1.28, 0, 1.96, 0), TARP),                   // canopy
    t(C(0.17, 0.19, 0.20, 8, 0, 0.99, 0.22), ALU),               // steam pot
    t(C(0.20, 0.20, 0.03, 8, 0, 1.10, 0.22), ALU),               // pot lid
    t(B(0.035, 0.035, 0.50, -0.18, 0.88, -0.72), METAL),         // push handles
    t(B(0.035, 0.035, 0.50, 0.18, 0.88, -0.72), METAL),
    t(C(0.085, 0.065, 0.05, 6, 0, 0.915, -0.28), ENAMEL),        // bowl stack
    t(C(0.085, 0.065, 0.05, 6, 0, 0.965, -0.28), ENAMEL),
  ]);

  // --- lang_fence: 4 m white concrete run (posts + 2 rails + skirt) ------------
  const lang_fence = m([
    t(B(0.09, 1.10, 0.09, 0, 0.55, -1.9), WHITE),
    t(B(0.09, 1.10, 0.09, 0, 0.55, 0), WHITE),
    t(B(0.09, 1.10, 0.09, 0, 0.55, 1.9), WHITE),
    t(B(0.055, 0.07, 3.98, 0, 0.92, 0), WHITE2),
    t(B(0.055, 0.07, 3.98, 0, 0.52, 0), WHITE2),
    t(B(0.18, 0.14, 3.98, 0, 0.07, 0), GRAY),
  ]);

  // --- guard_post: bollard + cap + red reflector band --------------------------
  const guard_post = m([
    t(B(0.13, 0.95, 0.13, 0, 0.475, 0), WHITE),
    t(B(0.18, 0.05, 0.18, 0, 0.975, 0), GRAY),
    t(B(0.145, 0.09, 0.145, 0, 0.76, 0), RED),
  ]);

  return { tea_stall, bike_row, pho_cart, lang_fence, guard_post };
}