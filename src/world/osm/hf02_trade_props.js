// hf02_trade_props.js — HF02 (WAVE 15) trade goods for the eight old-quarter
// trade streets. Five ground kinds, fixed palette per kind — deliberately NOT
// in decor.js TINT (per-instance tint would wash the metals/paper colours):
//   silver_display  Hàng Bạc  silver trays, ingots, bracelets + balance scale
//   tin_wares       Hàng Thiếc tin pots, kettle, brass lamp on a crate
//   wood_planks     Tố Tích   plank stacks, sawhorses, half-made chair
//   toy_stand       Lương Văn Can toy cart + coloured blocks and a ball
//   fan_rack        Hàng Quạt hanging paper fans + folded/round fans on a rack
// Built by decor.js geos() (same pattern as ph16_props.js / hangquat_props.js).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// shared woods
const WOOD = 0x8a6a3c, WOOD2 = 0x6b4a2f, WOOD3 = 0xa58252, WOOD4 = 0x5a3d26;
// hàng bạc silvers
const SILVER = 0xd9dee3, SILVER2 = 0xb9c0c8, GOLD = 0xd9a520, CLOTH = 0x8e2f2a;
// hàng thiếc tin/zinc
const TIN = 0xa8adb2, TIN2 = 0x8f959b, STEEL = 0xc0c4c8, BRASS = 0xc9a84c;
// toys
const RED = 0xc0392b, YEL = 0xf0b429, GRN = 0x27ae60, BLU = 0x2f6ea5, PINK = 0xd98aa8;
// fans
const PAPER = 0xe8e0cc, LAC = 0xc42319, POLE = 0x3a2a1a;

export function buildHf02Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const S = (r, seg, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  // --- Hàng Bạc: display table with silver on red cloth + a balance scale ----
  const silverDisplay = () => m([
    t(B(0.95, 0.05, 0.55, 0, 0.70, 0), WOOD),                       // table top
    t(B(0.05, 0.70, 0.05, -0.42, 0.35, -0.22), WOOD2),              // legs
    t(B(0.05, 0.70, 0.05, 0.42, 0.35, -0.22), WOOD2),
    t(B(0.05, 0.70, 0.05, -0.42, 0.35, 0.22), WOOD2),
    t(B(0.05, 0.70, 0.05, 0.42, 0.35, 0.22), WOOD2),
    t(B(1.00, 0.02, 0.60, 0, 0.735, 0), CLOTH),                     // velvet runner
    t(C(0.11, 0.10, 0.03, 12, -0.25, 0.76, 0.02), SILVER),          // trays
    t(C(0.09, 0.08, 0.03, 12, 0.00, 0.76, 0.13), SILVER2),
    t(C(0.07, 0.065, 0.025, 12, 0.22, 0.755, -0.10), SILVER),
    t(B(0.09, 0.03, 0.05, -0.25, 0.79, 0.02), SILVER2),             // ingots
    t(B(0.05, 0.025, 0.04, 0.02, 0.79, -0.13), GOLD),
    t(C(0.045, 0.045, 0.012, 10, 0.31, 0.752, 0.12), SILVER2),      // bracelets
    t(C(0.045, 0.045, 0.012, 10, 0.31, 0.766, 0.12), SILVER),
    t(C(0.012, 0.012, 0.22, 8, -0.40, 0.86, -0.18), GOLD),          // scale post
    t(B(0.24, 0.012, 0.012, -0.40, 0.965, -0.18), GOLD),            // scale beam
    t(C(0.035, 0.03, 0.015, 8, -0.50, 0.905, -0.18), SILVER2),      // pans
    t(C(0.035, 0.03, 0.015, 8, -0.30, 0.905, -0.18), SILVER2),
  ]);

  // --- Hàng Thiếc: tin pots + kettle + brass lamp on an open crate ----------
  const tinWares = () => m([
    t(B(0.85, 0.30, 0.50, 0, 0.15, 0), WOOD2),                      // crate
    t(B(0.89, 0.04, 0.54, 0, 0.30, 0), WOOD),                       // crate rim
    t(C(0.15, 0.13, 0.13, 12, -0.22, 0.385, 0.02), TIN),            // pot stack
    t(C(0.12, 0.11, 0.11, 12, -0.22, 0.505, 0.02), TIN2),
    t(C(0.10, 0.12, 0.17, 12, 0.10, 0.405, 0.05), STEEL),           // kettle body
    t(B(0.03, 0.10, 0.03, 0.20, 0.44, 0.05), STEEL),                // spout
    t(B(0.11, 0.015, 0.015, 0.10, 0.505, 0.05), WOOD4),             // handle
    t(B(0.30, 0.02, 0.22, -0.02, 0.33, -0.17), TIN2),               // tin sheet
    t(C(0.015, 0.02, 0.16, 8, 0.32, 0.40, -0.12), BRASS),           // lamp post
    t(C(0.02, 0.09, 0.09, 10, 0.32, 0.525, -0.12), BRASS),          // lamp shade
    t(C(0.06, 0.06, 0.05, 10, 0.30, 0.345, 0.16), TIN),             // small pot
  ]);

  // --- Tố Tích: plank stacks + sawhorses + a half-made chair -----------------
  const woodPlanks = () => m([
    t(B(1.15, 0.045, 0.16, 0, 0.025, -0.10), WOOD),                 // plank stack L1
    t(B(1.15, 0.045, 0.16, 0.02, 0.072, 0.06), WOOD3),
    t(B(1.10, 0.045, 0.15, -0.02, 0.119, -0.02), WOOD2),
    t(B(1.00, 0.045, 0.15, 0.04, 0.166, 0.02), WOOD),               // L2
    t(B(0.95, 0.045, 0.14, 0.00, 0.213, -0.08), WOOD3),
    t(B(0.04, 0.52, 0.04, -0.51, 0.26, -0.14), WOOD4),              // sawhorse A
    t(B(0.04, 0.52, 0.04, -0.39, 0.26, -0.14), WOOD4),
    t(B(0.04, 0.52, 0.04, -0.51, 0.26, 0.14), WOOD4),
    t(B(0.04, 0.52, 0.04, -0.39, 0.26, 0.14), WOOD4),
    t(B(0.06, 0.05, 0.36, -0.45, 0.545, 0), WOOD2),
    t(B(0.04, 0.52, 0.04, 0.42, 0.26, -0.14), WOOD4),               // sawhorse B
    t(B(0.04, 0.52, 0.04, 0.54, 0.26, -0.14), WOOD4),
    t(B(0.04, 0.52, 0.04, 0.42, 0.26, 0.14), WOOD4),
    t(B(0.04, 0.52, 0.04, 0.54, 0.26, 0.14), WOOD4),
    t(B(0.06, 0.05, 0.36, 0.48, 0.545, 0), WOOD2),
    t(B(0.36, 0.04, 0.36, -0.05, 0.44, 0.42), WOOD3),               // chair seat
    t(B(0.035, 0.42, 0.035, -0.20, 0.21, 0.27), WOOD2),             // chair legs
    t(B(0.035, 0.42, 0.035, 0.10, 0.21, 0.27), WOOD2),
    t(B(0.035, 0.42, 0.035, -0.20, 0.21, 0.57), WOOD2),
    t(B(0.035, 0.42, 0.035, 0.10, 0.21, 0.57), WOOD2),
    t(B(0.035, 0.46, 0.035, -0.20, 0.67, 0.57), WOOD2),             // back posts
    t(B(0.035, 0.46, 0.035, 0.10, 0.67, 0.57), WOOD2),
    t(B(0.34, 0.03, 0.03, -0.05, 0.86, 0.57), WOOD),                // back rail
  ]);

  // --- Lương Văn Can: two-wheeled toy cart, blocks, ball ---------------------
  const toyStand = () => m([
    t(B(0.80, 0.07, 0.50, 0, 0.46, 0), WOOD),                       // cart bed
    t(B(0.80, 0.10, 0.03, 0, 0.54, -0.24), WOOD2),                  // side rails
    t(B(0.80, 0.10, 0.03, 0, 0.54, 0.24), WOOD2),
    t(new THREE.CylinderGeometry(0.20, 0.20, 0.035, 12).rotateX(Math.PI / 2).translate(-0.05, 0.20, -0.30), WOOD4), // wheels
    t(new THREE.CylinderGeometry(0.20, 0.20, 0.035, 12).rotateX(Math.PI / 2).translate(-0.05, 0.20, 0.30), WOOD4),
    t(B(0.50, 0.03, 0.03, 0.62, 0.52, -0.20), WOOD2),               // handles
    t(B(0.50, 0.03, 0.03, 0.62, 0.52, 0.20), WOOD2),
    t(B(0.03, 0.03, 0.43, 0.86, 0.52, 0), WOOD3),                   // handle crossbar
    t(B(0.10, 0.10, 0.10, -0.25, 0.545, -0.10), RED),               // blocks
    t(B(0.10, 0.10, 0.10, -0.12, 0.545, 0.08), YEL),
    t(B(0.09, 0.09, 0.09, -0.25, 0.64, -0.10), GRN),
    t(B(0.09, 0.09, 0.09, 0.02, 0.54, -0.12), BLU),
    t(B(0.08, 0.08, 0.08, 0.14, 0.535, 0.10), RED),
    t(C(0.05, 0.05, 0.13, 10, 0.28, 0.56, -0.02), YEL),             // ring toy
    t(S(0.075, 8, 0.05, 0.57, 0.02), PINK),                         // ball
  ]);

  // --- Hàng Quạt: fan rack — hanging paper fans + folded/round fans ----------
  const fanRack = () => m([
    t(B(0.10, 0.06, 0.50, -0.45, 0.03, 0), POLE),                   // feet
    t(B(0.10, 0.06, 0.50, 0.45, 0.03, 0), POLE),
    t(B(0.05, 1.45, 0.05, -0.45, 0.75, 0), POLE),                   // posts
    t(B(0.05, 1.45, 0.05, 0.45, 0.75, 0), POLE),
    t(B(0.98, 0.05, 0.05, 0, 1.45, 0), POLE),                       // top bar
    t(B(0.90, 0.04, 0.28, 0, 0.55, 0), WOOD),                       // shelf
    t(B(0.15, 0.21, 0.008).rotateY(-0.22).translate(-0.32, 1.28, 0), PAPER), // hanging fans
    t(B(0.15, 0.21, 0.008).rotateY(-0.08).translate(-0.14, 1.28, 0), LAC),
    t(B(0.15, 0.21, 0.008).rotateY(0.06).translate(0.04, 1.28, 0), GOLD),
    t(B(0.15, 0.21, 0.008).rotateY(0.20).translate(0.22, 1.28, 0), PAPER),
    t(B(0.15, 0.21, 0.008).rotateY(0.34).translate(0.38, 1.28, 0), BLU),
    t(B(0.16, 0.025, 0.11, -0.26, 0.585, 0.02), PAPER),             // folded stack
    t(B(0.16, 0.025, 0.11, -0.24, 0.612, 0.00), LAC),
    t(B(0.15, 0.025, 0.10, -0.27, 0.638, 0.03), GOLD),
    t(C(0.11, 0.11, 0.012, 12, 0.26, 0.578, 0), PAPER),             // round fan
    t(B(0.02, 0.10, 0.02, 0.26, 0.60, 0.10), POLE),                 // round-fan handle rest
  ]);

  return {
    silver_display: silverDisplay(),
    tin_wares: tinWares(),
    wood_planks: woodPlanks(),
    toy_stand: toyStand(),
    fan_rack: fanRack(),
  };
}