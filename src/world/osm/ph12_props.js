// ph12_props.js — PH12 (WAVE 9) props for Hàng Cân / Thuốc Bắc / Hàng Vải.
// ladder: bamboo ladder leaning against a shop wall (Hàng Cân — thang tre)
// herb_cabinet: apothecary drawer cabinet (Thuốc Bắc — tủ thuốc nam)
// fabric_bolts: stacked rolled fabric bolts (Hàng Vải — cuộn vải)
// All ground kinds, fixed palette — deliberately NOT in decor.js TINT.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BAM = 0xc9a35f, BAM2 = 0xb8934f;                  // bamboo stringers / rungs
const WOOD = 0x6b4a2f, WOOD2 = 0x8a6a3c, WOOD3 = 0x5a3d26; // cabinet woods
const GOLD = 0xd9a520;                                   // drawer label strips
const FAB = [0x3a5a78, 0xa83246, 0xc9a35f, 0x2f7a6e];    // indigo/crimson/gold/teal cloth

export function buildPh12Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  // --- ladder: 2 stringers + 6 rungs, ~2.4 m; top leans toward local -z (wall) ---
  const rungs = [];
  for (let i = 0; i < 6; i++) {
    const y = 0.25 + i * 0.39, z = 0.30 - 0.171 * (y - 0.02);
    rungs.push(t(C(0.022, 0.022, 0.40, 5).rotateZ(Math.PI / 2).translate(0, y, z), BAM2));
  }
  const ladder = m([
    t(B(0.05, 2.4, 0.07).rotateX(-0.18).translate(-0.18, 1.19, 0), BAM),
    t(B(0.05, 2.4, 0.07).rotateX(-0.18).translate(0.18, 1.19, 0), BAM),
    ...rungs,
  ]);

  // --- herb_cabinet: 0.95 x 1.82 x 0.48 m, 4x5 drawer grid with gold labels ---
  const cab = [t(B(0.95, 1.7, 0.42, 0, 0.9, 0), WOOD), t(B(1.0, 0.06, 0.48, 0, 1.78, 0), WOOD3),
    t(B(0.9, 0.1, 0.38, 0, 0.05, 0), WOOD3)];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 5; r++) {
    const x = -0.33 + c * 0.22, y = 0.28 + r * 0.30;
    cab.push(t(B(0.19, 0.26, 0.03, x, y, 0.22), WOOD2));
    cab.push(t(B(0.10, 0.03, 0.012, x, y + 0.06, 0.242), GOLD));
  }
  const herb_cabinet = m(cab);

  // --- fabric_bolts: 6 rolled bolts stacked 3+2+1, axes along local x ---
  const bolts = [];
  let n = 0;
  for (const [cnt, y] of [[3, 0.085], [2, 0.233], [1, 0.381]]) {
    for (let k = 0; k < cnt; k++) {
      const x = (k - (cnt - 1) / 2) * 0.18;
      bolts.push(t(C(0.085, 0.085, 0.62, 7).rotateZ(Math.PI / 2).translate(x, y, 0), FAB[n++ % FAB.length]));
    }
  }
  const fabric_bolts = m(bolts);

  return { ladder, herb_cabinet, fabric_bolts };
}