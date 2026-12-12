// pc09.js — PC09 (WAVE 18, old quarter max detail) craft props for four trade
// streets. Built by decor.js geos() (same pattern as hf02_trade_props.js /
// hangquat_props.js / ph12_props.js). Ground kinds, fixed palette per kind —
// deliberately NOT in decor.js TINT (per-instance tint would wash the metal /
// lacquer / paper colours). No colliders: decor.js is VISUAL ONLY by design
// (header line 14) — parity with PH05 / HF02 / PH12 accepted deliveries.
// Sources: street_profiles refs (pho_12 + REF_NOTES_phoco.md §3 established OQ
// trade facts); web per-street photos unreachable (REF_NOTES §1 network block,
// sandbox curl dead 2026-12-11). Invented shop context only — no real people,
// no real brands.
//   tin_sheets    Hang Thiec   leaning corrugated tin-sheet stack + stove /
//                              chimney-pipe bundle + funnel (the tin smith's
//                              yard goods beside HF02's tin_wares)
//   altar_censer  Hang Quat    bronze censer (lu huong) with lid on a low wood
//                              stand + red candle pair + gold-paper stack
//                              (complements PH05 altar_stack / flag_bundle)
//   wood_lathe    To Tich      wood turner: bench lathe with treadle, bowl
//                              blank in the jaws, turned-bowl stack, spoon
//                              rack (beside HF02 wood_planks)
//   herb_counter  Lan Ong      apothecary counter: drawer tray with label
//                              strips, brass scale, stone mortar + pestle,
//                              paper packets (complements PH12 herb_cabinet)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// tin / zinc (Hang Thiec family, matches HF02)
const TIN = 0xa8adb2, TIN2 = 0x8f959b, STEEL = 0xc0c4c8, RUST = 0x8a5a3a;
// lacquer + gold + bronze (Hang Quat family, matches hangquat_props)
const LAC = 0xc42319, GOLD = 0xd9a520, GOLD2 = 0xe8c25a, CANDLE = 0xd8452f;
const BRONZE = 0x7a5a2a, BRONZE2 = 0x8f6d33, POLE = 0x3a2a1a;
// shared woods (matches hf02 / ph12)
const WOOD = 0x8a6a3c, WOOD2 = 0x6b4a2f, WOOD3 = 0xa58252, WOOD4 = 0x5a3d26;
// apothecary extras
const STONE = 0x8f8f86, PAPER = 0xe8e0cc;

export function buildPc09Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const S = (r, seg, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).translate(x, y, z);
  // rotated variants: lean sheets, lay pipes/turnings along x
  const BX = (w, h, d, ax, x, y, z) => new THREE.BoxGeometry(w, h, d).rotateX(ax).translate(x, y, z);
  const CX = (rt, rb, h, seg, x, y, z) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateZ(Math.PI / 2).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  // --- Hang Thiec: corrugated tin sheets leaning + chimney-pipe bundle --------
  const tinSheets = () => m([
    t(BX(0.85, 1.25, 0.025, -0.13, 0, 0.64, -0.16), TIN),            // leaning sheet 1
    t(BX(0.85, 1.25, 0.025, -0.13, 0.03, 0.64, -0.12), TIN2),        // sheet 2
    t(BX(0.80, 1.20, 0.025, -0.13, -0.02, 0.615, -0.08), STEEL),     // sheet 3
    t(BX(0.75, 1.15, 0.025, -0.13, 0.02, 0.59, -0.04), TIN),         // sheet 4
    t(B(0.90, 0.03, 0.10, 0, 0.015, -0.20), WOOD4),                  // sleeper under the stack
    t(B(0.34, 0.02, 0.24, -0.28, 0.03, 0.10), TIN2),                 // flat sheet on ground
    t(C(0.055, 0.055, 0.55, 10, 0.48, 0.275, -0.10), TIN2),          // chimney pipe upright A
    t(C(0.055, 0.055, 0.55, 10, 0.60, 0.275, 0.02), STEEL),          // pipe upright B
    t(C(0.05, 0.05, 0.16, 10, 0.48, 0.62, -0.10), TIN),              // pipe A collar
    t(CX(0.05, 0.05, 0.50, 10, 0.72, 0.05, 0.16), TIN2),             // laid pipe along x
    t(C(0.05, 0.05, 0.14, 10, 0.30, 0.07, 0.14), RUST),              // short rusted elbow riser
    t(C(0.045, 0.045, 0.12, 10, 0.30, 0.16, 0.20), RUST),            // elbow neck
    t(C(0.10, 0.025, 0.17, 10, -0.28, 0.185, 0.10), TIN),            // funnel cone on the flat sheet
    t(C(0.018, 0.018, 0.10, 8, -0.28, 0.09, 0.10), TIN2),            // funnel spout
  ]);

  // --- Hang Quat: bronze censer on a low stand + candle pair + gold paper ----
  const altarCenser = () => m([
    t(B(0.70, 0.05, 0.42, 0, 0.525, 0), WOOD),                       // stand top
    t(B(0.05, 0.50, 0.05, -0.30, 0.25, -0.16), WOOD2),               // legs
    t(B(0.05, 0.50, 0.05, 0.30, 0.25, -0.16), WOOD2),
    t(B(0.05, 0.50, 0.05, -0.30, 0.25, 0.16), WOOD2),
    t(B(0.05, 0.50, 0.05, 0.30, 0.25, 0.16), WOOD2),
    t(B(0.62, 0.03, 0.36, 0, 0.565, 0), LAC),                        // red cloth runner
    t(C(0.13, 0.10, 0.15, 12, 0, 0.66, 0), BRONZE),                  // censer body
    t(C(0.145, 0.145, 0.02, 12, 0, 0.745, 0), BRONZE2),              // rim
    t(C(0.03, 0.03, 0.05, 8, -0.09, 0.575, 0.06), BRONZE),           // three feet
    t(C(0.03, 0.03, 0.05, 8, 0.09, 0.575, 0.06), BRONZE),
    t(C(0.03, 0.03, 0.05, 8, 0, 0.575, -0.09), BRONZE),
    t(C(0.02, 0.125, 0.06, 12, 0, 0.785, 0), BRONZE2),               // lid cone
    t(S(0.022, 8, 0, 0.825, 0), GOLD),                               // lid knob
    t(C(0.004, 0.004, 0.17, 5, -0.02, 0.85, 0.01), POLE),            // incense sticks
    t(C(0.004, 0.004, 0.15, 5, 0.02, 0.84, -0.01), POLE),
    t(C(0.045, 0.055, 0.05, 10, -0.26, 0.60, 0.02), GOLD),           // candle holders
    t(C(0.045, 0.055, 0.05, 10, 0.26, 0.60, 0.02), GOLD),
    t(C(0.024, 0.024, 0.20, 8, -0.26, 0.72, 0.02), CANDLE),          // red candles
    t(C(0.024, 0.024, 0.17, 8, 0.26, 0.705, 0.02), CANDLE),
    t(B(0.13, 0.035, 0.10, 0.02, 0.60, -0.13), GOLD2),               // gold-paper stack
  ]);

  // --- To Tich: bench lathe + bowl blank + turned bowls + spoon rack ---------
  const woodLathe = () => m([
    t(B(0.05, 0.50, 0.05, -0.55, 0.25, -0.16), WOOD4),               // leg frame A
    t(B(0.05, 0.50, 0.05, -0.55, 0.25, 0.16), WOOD4),
    t(B(0.05, 0.50, 0.05, 0.55, 0.25, -0.16), WOOD4),                // leg frame B
    t(B(0.05, 0.50, 0.05, 0.55, 0.25, 0.16), WOOD4),
    t(B(1.30, 0.08, 0.13, 0, 0.54, 0), WOOD2),                       // bed beam
    t(B(0.14, 0.17, 0.14, -0.48, 0.665, 0), WOOD4),                  // headstock
    t(B(0.09, 0.11, 0.11, 0.38, 0.635, 0), WOOD3),                   // tailstock
    t(CX(0.045, 0.045, 0.34, 10, -0.22, 0.665, 0), WOOD3),           // bowl blank (turning)
    t(CX(0.085, 0.06, 0.05, 10, -0.10, 0.665, 0), WOOD),             // blank shoulder
    t(B(0.30, 0.03, 0.10, 0, 0.13, 0.20), WOOD2),                    // treadle pedal
    t(B(0.02, 0.34, 0.02, -0.05, 0.31, 0.13), WOOD4),                // pitman rod
    t(C(0.10, 0.065, 0.055, 12, 0.78, 0.03, 0.10), WOOD3),           // finished bowl 1
    t(C(0.105, 0.105, 0.02, 12, 0.78, 0.068, 0.10), WOOD),
    t(C(0.085, 0.055, 0.05, 12, 0.78, 0.108, 0.10), WOOD2),          // bowl 2 (nested)
    t(C(0.09, 0.06, 0.05, 12, 0.78, 0.03, -0.16), WOOD),             // finished bowl 3
    t(B(0.03, 0.42, 0.20, -0.80, 0.21, 0), WOOD2),                   // spoon rack board
    t(B(0.015, 0.015, 0.13, -0.775, 0.30, -0.05), WOOD3),            // spoon handles
    t(S(0.026, 8, -0.775, 0.285, 0.03), WOOD3),                      // spoon bowls
    t(B(0.015, 0.015, 0.12, -0.775, 0.18, 0.04), WOOD3),
    t(S(0.024, 8, -0.775, 0.165, -0.04), WOOD),
  ]);

  // --- Lan Ong: apothecary counter with drawer tray + scale + mortar ---------
  const herbCounter = () => m([
    t(B(0.92, 0.05, 0.52, 0, 0.715, 0), WOOD),                       // counter top
    t(B(0.05, 0.69, 0.05, -0.41, 0.345, -0.21), WOOD2),              // legs
    t(B(0.05, 0.69, 0.05, 0.41, 0.345, -0.21), WOOD2),
    t(B(0.05, 0.69, 0.05, -0.41, 0.345, 0.21), WOOD2),
    t(B(0.05, 0.69, 0.05, 0.41, 0.345, 0.21), WOOD2),
    t(B(0.36, 0.17, 0.28, -0.24, 0.825, 0), WOOD3),                  // drawer tray unit
    t(B(0.10, 0.06, 0.02, -0.33, 0.79, 0.145), WOOD2),               // drawer fronts
    t(B(0.10, 0.06, 0.02, -0.21, 0.79, 0.145), WOOD2),
    t(B(0.10, 0.06, 0.02, -0.09, 0.79, 0.145), WOOD2),
    t(B(0.10, 0.06, 0.02, -0.33, 0.865, 0.145), WOOD2),
    t(B(0.10, 0.06, 0.02, -0.21, 0.865, 0.145), WOOD2),
    t(B(0.10, 0.06, 0.02, -0.09, 0.865, 0.145), WOOD2),
    t(B(0.08, 0.012, 0.006, -0.33, 0.79, 0.157), GOLD),              // label strips
    t(B(0.08, 0.012, 0.006, -0.21, 0.79, 0.157), GOLD),
    t(B(0.08, 0.012, 0.006, -0.09, 0.79, 0.157), GOLD),
    t(C(0.014, 0.014, 0.20, 8, 0.16, 0.84, -0.10), GOLD),            // scale post
    t(B(0.22, 0.012, 0.012, 0.16, 0.935, -0.10), GOLD),              // scale beam
    t(C(0.004, 0.004, 0.045, 6, 0.07, 0.908, -0.10), GOLD),          // hanger wires
    t(C(0.004, 0.004, 0.045, 6, 0.25, 0.908, -0.10), GOLD),
    t(C(0.033, 0.028, 0.014, 8, 0.07, 0.885, -0.10), GOLD),          // pans
    t(C(0.033, 0.028, 0.014, 8, 0.25, 0.885, -0.10), GOLD),
    t(C(0.085, 0.065, 0.10, 12, 0.30, 0.79, 0.10), STONE),           // mortar
    t(C(0.014, 0.014, 0.17, 8, 0.36, 0.87, 0.16), WOOD3),            // pestle (angled)
    t(B(0.10, 0.022, 0.075, -0.02, 0.752, 0.14), PAPER),             // paper packets
    t(B(0.095, 0.02, 0.07, 0.06, 0.75, 0.16), PAPER),
    t(B(0.09, 0.018, 0.065, 0.01, 0.772, 0.10), PAPER),
    t(B(0.03, 0.006, 0.03, 0.01, 0.784, 0.10), LAC),                 // red seal on top packet
  ]);

  return {
    tin_sheets: tinSheets(),
    altar_censer: altarCenser(),
    wood_lathe: woodLathe(),
    herb_counter: herbCounter(),
  };
}