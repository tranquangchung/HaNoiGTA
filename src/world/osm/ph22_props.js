// ph22_props.js — PH22 (WAVE 9) props: level-crossing furniture for the
// Phố Trần Phú + Phố Nguyễn Thái Học rail crossings (unique street feature).
// rail_xbar: raised striped half-barrier on a post (red/white, ~2.9 m tall)
// rail_xsign: crossbuck warning sign on a post (~2.1 m), boards face along
//             the road (local ±Z) so approaching traffic sees them.
// Both ground kinds, fixed vertex-colour palette — deliberately NOT in decor.js TINT.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const IRON = 0x4a4d52, RED = 0xc0392b, WHITE = 0xe8e4da, DARK = 0x3a3d42;

export function buildPh22Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  // --- rail_xbar: base plate + post + pivot head + raised 4-segment bar ---
  const bar = [];
  for (let i = 0; i < 4; i++) {
    bar.push(t(B(0.09, 0.42, 0.09, 0, 1.31 + i * 0.43, 0), i % 2 ? WHITE : RED));
  }
  const rail_xbar = m([
    t(B(0.36, 0.12, 0.36, 0, 0.06, 0), DARK),          // base plate
    t(B(0.12, 1.02, 0.12, 0, 0.63, 0), IRON),          // post
    t(B(0.18, 0.18, 0.14, 0, 1.19, 0), RED),           // pivot head
    ...bar,                                            // bar raised, tip ~3.0 m
    t(B(0.11, 0.11, 0.11, 0, 3.02, 0), WHITE),         // bar tip cap
  ]);

  // --- rail_xsign: post + white crossbuck boards (±45°) + red hub + yellow plate ---
  const b1 = t(B(1.02, 0.15, 0.04)); b1.rotateZ(0.785); b1.translate(0, 1.74, 0);
  const b2 = t(B(1.02, 0.15, 0.04)); b2.rotateZ(-0.785); b2.translate(0, 1.74, 0);
  const rail_xsign = m([
    t(B(0.08, 2.0, 0.08, 0, 1.0, 0), IRON),            // post
    t(B(0.2, 0.06, 0.2, 0, 0.03, 0), DARK),            // foot plate
    b1, b2,                                            // crossbuck, faces ±Z (along road)
    t(B(0.17, 0.17, 0.05, 0, 1.74, 0), RED),           // hub
    t(B(0.36, 0.26, 0.03, 0, 1.18, 0.02), 0xf0b429),   // warning plate below
  ]);

  return { rail_xbar, rail_xsign };
}