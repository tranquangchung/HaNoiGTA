// ga_hanoi_station.js — BACKLOG WAVE 7 Y16: Ga Hà Nội (Hanoi railway station),
// hand-built for ?map=osm. ANCHORS (local data only, WAVE 7 rule):
//   landmarks.json items.gaHaNoi {kind train_station} ring 21 pts, bbox
//     x[-1197.9,-1172.2] z[358,633.4] = 25.7 x 275.4 m, long axis N-S;
//     identical ring in tile t_-3_0 buildings[1] (kind train_station, h 16,
//     levels 5) = the data stand-in UNDER this model (integrator: suppress it,
//     iconHide-style, K04/long_bien precedent, else z-fight);
//   tile t_-3_0 rail: 65 chains, the yard ones run N-S at x[-1252,-1230]
//     z[287,500+] = ~40 m WEST of the ring (track side);
//   tile t_-3_0 roads: narrow (w4) streets meet the ring EAST edge at
//     z[426,500] = forecourt side; POIs (hotels/cafes/marts) cluster east;
//   stock/thamkhao/ga-ha-noi/{1,2,3}.jpg (REAL photos): 2.jpg night front =
//     cream Indochine block, deep white cornice, FLAT roofline, central
//     section carries the big gold-letter name board + parapet balustrade;
//     3.jpg = tree-lined town street beside the station.
// Local space: origin = ring bbox centre, ground y=0, FRONT=+X (east, town),
// Y up, metres. One vertex-coloured BufferGeometry, never throws.
// HN05 (ngo-hanoi3, WAVE 11): cream palette, ground-floor arcade + pier
//   rhythm on the town face, pilaster division, moulding sill/hood lines,
//   lattice screen + gold name board, double-row forecourt trees.
// WL08 (hunt-c, WAVE 13): de-dup (file was doubled => SyntaxError => station
//   not rendered); hall 264->176 m visual; wings 3 storeys (~10 m), TALLER
//   4-storey central block (~15 m) protruding on the town face; per-window
//   hoods + sills; layered cornice + parapet balustrade. META height 16.
// PV01 (leaktests, WAVE 24, 2026-12-12): CONSULTATION rebuild, score 2/10.
//   SỬA items addressed (verbatim list in BACKLOG.md:511):
//   (1) more phào/cột/cửa vòm: arched heads on the wing 2F window gallery
//       (42 arcs), arched 2F windows + big arched portal with keystone on the
//       central block, 4 free-standing columns + entablature portico, dentil
//       course, extra string courses, impost blocks;
//   (2) beige/khaki lime-stucco palette (stucco/stuccoLt/stuccoDk replace
//       cream), per SỬA "vôi vữa ... vàng kem (beige/khaki)";
//   (3) dark roof: roofDk decks on wing + central block (visible over the
//       balustrades), dark end-wall caps, dark canopy slate;
//   (4) surroundings: raised track-side PLATFORM with coping + safety line +
//       west stairs + 3 hall doors, canopy ribs, 2 gable-roof sheds (phụ trợ)
//       on the gravel apron, forecourt kiosk, 4 lamp standards, 4 extra trees;
//   (5) lighting: opening palette lifted (dark 0.12->0.23), facade albedo up,
//       bright lamp heads; SCENE light/shadow itself is engine-side — out of
//       one-file scope, reason recorded in done.txt.
//   Rails stay tile-data/Z23 (west, ~40 m out) + PS12 train loop (unmerged
//   patch) — NOT duplicated here. Ring footprint + META UNCHANGED, still ONE
//   merged geometry = 1 draw call. Census in group.userData.pv01.
export const META = {
  id: 'ga_hanoi_station',
  name: 'Ga Hà Nội',
  x: -1185.05, z: 495.7, ry: 0,
  width: 26, depth: 275, height: 16, colH: 13,
};
// rotated-META rect for wiring (ry=0): world AABB of the footprint
export const FOOTPRINT_WORLD = [
  [-1198.05, 358.2], [-1172.05, 358.2], [-1172.05, 633.2], [-1198.05, 633.2],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  stucco: [0.84, 0.78, 0.62], stuccoLt: [0.91, 0.87, 0.75], stuccoDk: [0.71, 0.65, 0.50],
  white: [0.93, 0.90, 0.82], roofDk: [0.15, 0.16, 0.17], roofDk2: [0.20, 0.22, 0.22],
  dark: [0.23, 0.25, 0.28], darkDp: [0.17, 0.18, 0.21],
  stone: [0.66, 0.64, 0.60], stoneDk: [0.52, 0.50, 0.47], conc: [0.62, 0.60, 0.56],
  gravel: [0.55, 0.53, 0.50], gold: [0.80, 0.65, 0.25], line: [0.85, 0.83, 0.72],
  lamp: [0.95, 0.90, 0.65], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  trunk: [0.35, 0.26, 0.18],
};
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}
// PV01 helpers --------------------------------------------------------------
// semicircular arch head in facade plane x=xf, outward +sgn*X: dark fill fan
// + stuccoLt trim band (cửa vòm, SỬA item 1)
function arcHead(A, xf, ySpr, zc, r, sgn, segs, cFill, cBand) {
  const rb = r + 0.22;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs, a1 = (Math.PI * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    tri(A, [xf, ySpr, zc], [xf, ySpr + r * s0, zc + r * c0], [xf, ySpr + r * s1, zc + r * c1], sgn, 0, 0, cFill);
    q(A, [xf, ySpr + r * s0, zc + r * c0], [xf, ySpr + r * s1, zc + r * c1],
      [xf, ySpr + rb * s1, zc + rb * c1], [xf, ySpr + rb * s0, zc + rb * c0], sgn, 0, 0, cBand);
  }
}
// column: plinth + shaft + echinus + abacus (cột, SỬA item 1)
function colUnit(A, x, z, y0, h, w, cShaft, cCap) {
  boxT(A, x, y0, z, w * 1.35, 0.22, w * 1.35, cCap);
  boxT(A, x, y0 + 0.22, z, w, h - 0.52, w, cShaft);
  boxT(A, x, y0 + h - 0.30, z, w * 1.30, 0.20, w * 1.30, cCap);
  boxT(A, x, y0 + h - 0.10, z, w * 1.45, 0.10, w * 1.45, cCap);
}
// gable roof, ridge along Z, eaves at y, ridge y+hr, small overhang passed in w/d
function gableZ(A, cx, y, cz, w, d, hr, cRoof, cGable) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, yr = y + hr;
  q(A, [x0, y, z0], [x0, y, z1], [cx, yr, z1], [cx, yr, z0], -hr, w / 2, 0, cRoof);
  q(A, [cx, yr, z0], [cx, yr, z1], [x1, y, z1], [x1, y, z0], hr, w / 2, 0, cRoof);
  tri(A, [x0, y, z0], [x1, y, z0], [cx, yr, z0], 0, 0, -1, cGable);
  tri(A, [x1, y, z1], [x0, y, z1], [cx, yr, z1], 0, 0, 1, cGable);
}
// dentil course (phào) under a cornice: small blocks along Z at facade xf
function dentilRow(A, xf, y, z0, z1, step, c) {
  for (let z = z0; z <= z1 + 1e-6; z += step) boxT(A, xf, y, z, 0.30, 0.30, 0.36, c);
}
// forecourt lamp standard (SỬA item 5 mitigation: bright head)
function lampPost(A, x, z) {
  boxT(A, x, 0.14, z, 0.22, 3.40, 0.22, C.stoneDk);
  boxT(A, x, 3.54, z, 0.50, 0.42, 0.50, C.lamp);
  boxT(A, x, 3.96, z, 0.62, 0.12, 0.62, C.roofDk);
}
// forecourt shade tree (trunk + 2 canopy boxes), base at plaza top y=0.14
function tree(A, x, z, s) {
  const y0 = 0.14, t = 2.6 * s / 3.2;
  boxT(A, x, y0, z, 0.5, t, 0.5, C.trunk);
  boxT(A, x, y0 + t, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, y0 + t + 1.3 * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}

export function build(THREE) {
try {
  const A = acc();
  let arcs = 0, cols = 0, sheds = 0, lamps = 0, trees = 0;

  // ---- ground: gravel apron (track side) + concrete under the hall ----
  boxT(A, -29, 0, 0, 10, 0.10, 268, C.gravel);   // x -34..-24
  boxT(A, 0, 0, 0, 26, 0.12, 268, C.conc);

  // ---- main hall: 3 storeys, 176 m long (WL08 massing) ----
  boxT(A, -1, 0.12, 0, 21, 9.9, 176, C.stucco);          // walls, top 10.02
  boxT(A, -1, 0.12, 0, 21.4, 1.10, 176.4, C.stuccoDk);   // plinth
  // town-face (+X) ground arcade: recessed dark band + piers + string course
  boxT(A, 9.62, 0.12, 0, 0.24, 3.10, 172, C.dark);
  for (let z = -84; z <= 84 + 1e-6; z += 8) boxT(A, 9.75, 0.12, z, 0.55, 3.30, 1.1, C.stuccoLt);
  boxT(A, 9.70, 3.22, 0, 0.40, 0.30, 173, C.stuccoLt);
  for (const sx of [-1, 1]) {
    const xf = -1 + sx * 10.5;
    boxT(A, xf, 3.90, 0, 0.35, 2.00, 168, C.dark);       // 2F window gallery
    boxT(A, xf, 3.72, 0, 0.50, 0.18, 169, C.stuccoDk);   // 2F sill line
    boxT(A, xf, 6.92, 0, 0.50, 0.18, 169, C.stuccoDk);   // 3F sill line
    boxT(A, xf, 7.10, 0, 0.35, 2.00, 168, C.dark);       // 3F gallery 7.28..9.28
    for (let z = -84; z <= 80 + 1e-6; z += 8) {
      arcHead(A, -1 + sx * 10.70, 5.90, z, 0.95, sx, 5, C.dark, C.stuccoLt); arcs++;
      boxT(A, -1 + sx * 10.78, 9.33, z, 0.56, 0.22, 2.6, C.stuccoDk);  // 3F hood
      boxT(A, -1 + sx * 10.62, 3.40, z + 4, 0.45, 6.60, 0.9, C.stuccoLt); // pilaster between bays
    }
  }
  // cornice stack + dark roof deck + parapet balustrades
  boxT(A, -1, 10.02, 0, 22.0, 0.45, 177.2, C.stuccoDk);
  boxT(A, -1, 10.47, 0, 22.6, 0.55, 177.8, C.white);
  boxT(A, -1, 11.02, 0, 19.6, 0.30, 174.5, C.roofDk);   // flat dark roof, top 11.32
  for (const sx of [-1, 1]) {
    boxT(A, -1 + sx * 10.9, 11.02, 0, 0.45, 0.75, 176, C.stuccoLt);
    boxT(A, -1 + sx * 10.9, 11.77, 0, 0.60, 0.12, 176.4, C.white);
  }
  for (const sz of [-1, 1]) {                            // end walls + dark caps
    boxT(A, -1, 0.12, sz * 88.6, 22.0, 9.90, 1.4, C.stucco);
    boxT(A, -1, 10.02, sz * 88.6, 22.4, 0.40, 1.8, C.roofDk2);
    boxT(A, -1, 0.12, sz * 88.0, 21.4, 1.10, 0.6, C.stuccoDk);
  }

  // ---- central block: 4 storeys, protrudes east, carries portal + board ----
  boxT(A, 10.0, 0.12, 0, 7.0, 12.90, 26, C.stucco);     // x 6.5..13.5, top 13.02
  boxT(A, 10.0, 0.12, 0, 7.4, 1.10, 26.4, C.stuccoDk);  // plinth
  boxT(A, 13.52, 3.22, 0, 0.34, 0.28, 26.2, C.stuccoLt);// string course 2F
  for (const sz of [-1, 1]) {                            // 2F arched windows
    boxT(A, 13.44, 3.90, sz * 6, 0.12, 1.60, 2.4, C.dark);
    arcHead(A, 13.50, 5.50, sz * 6, 1.20, 1, 6, C.dark, C.stuccoLt); arcs++;
    boxT(A, 13.52, 3.72, sz * 6, 0.34, 0.18, 3.0, C.stuccoDk);
  }
  for (const sz of [-1, 1]) {                            // 4F windows (rect + hood)
    boxT(A, 13.44, 10.35, sz * 10.5, 0.12, 1.90, 2.2, C.dark);
    boxT(A, 13.52, 10.17, sz * 10.5, 0.34, 0.18, 2.8, C.stuccoDk);
    boxT(A, 13.52, 12.30, sz * 10.5, 0.34, 0.22, 2.8, C.stuccoDk);
  }
  // entry portal: stylobate + steps + arched opening + keystone + pilasters
  boxT(A, 15.0, 0.12, 0, 3.2, 0.80, 10.4, C.conc);      // stylobate, top 0.92
  for (let i = 0; i < 3; i++) boxT(A, 17.0 + i * 0.85, 0.12, 0, 0.85, 0.60 - i * 0.20, 8.0, C.stone);
  boxT(A, 13.42, 0.92, 0, 0.36, 4.20, 5.9, C.dark);     // door y 0.92..5.12
  arcHead(A, 13.60, 5.12, 0, 3.00, 1, 8, C.darkDp, C.stuccoLt); arcs++;
  boxT(A, 13.66, 7.75, 0, 0.55, 0.85, 0.55, C.stuccoLt);// keystone
  for (const sz of [-1, 1]) {
    boxT(A, 13.64, 0.92, sz * 3.45, 0.42, 4.20, 0.90, C.stuccoLt);
    boxT(A, 13.66, 5.12, sz * 3.45, 0.50, 0.26, 1.15, C.stuccoLt); // impost
  }
  // portico: 4 free-standing columns + entablature (cột + phào)
  for (const zc of [-4.4, -1.7, 1.7, 4.4]) { colUnit(A, 15.6, zc, 0.92, 4.68, 0.8, C.stuccoLt, C.white); cols++; }
  boxT(A, 15.6, 5.60, 0, 1.5, 0.42, 10.4, C.stuccoLt);  // architrave
  boxT(A, 15.6, 6.02, 0, 1.8, 0.24, 10.8, C.white);     // cornice
  boxT(A, 15.6, 6.26, 0, 0.35, 0.40, 10.4, C.stuccoLt); // parapet
  // lattice screen + name board, raised clear of the portal arch
  boxT(A, 13.44, 8.60, 0, 0.12, 2.80, 18.0, C.dark);
  for (let z = -8.8; z <= 8.8 + 1e-6; z += 1.6) boxT(A, 13.54, 8.60, z, 0.10, 2.80, 0.12, C.stuccoLt);
  for (const yy of [8.60, 9.50, 10.40, 11.28]) boxT(A, 13.54, yy, 0, 0.10, 0.12, 18.0, C.stuccoLt);
  boxT(A, 13.62, 9.15, 0, 0.26, 1.50, 14.0, C.white);   // board panel
  boxT(A, 13.68, 9.45, 0, 0.20, 0.90, 12.0, C.gold);    // gold letter band
  // block cornice + dentils + dark deck + parapet + finials
  boxT(A, 10.0, 13.02, 0, 8.0, 0.50, 27.2, C.stuccoDk);
  boxT(A, 10.0, 13.52, 0, 8.6, 0.60, 27.8, C.white);
  dentilRow(A, 13.66, 12.68, -12.5, 12.5, 1.25, C.stuccoLt);
  boxT(A, 10.0, 14.12, 0, 8.0, 0.75, 26.8, C.white);
  boxT(A, 10.0, 14.87, 0, 8.4, 0.12, 27.2, C.white);
  boxT(A, 10.0, 14.99, 0, 7.2, 0.20, 25.0, C.roofDk);   // dark deck, top 15.19
  for (const sz of [-1, 1]) boxT(A, 10.0, 14.99, sz * 12.6, 0.5, 0.80, 0.5, C.gold);
  // flanking piers + gold finials
  for (const sz of [-1, 1]) {
    boxT(A, 10.2, 0.12, sz * 14.4, 5.6, 11.60, 2.2, C.stucco);
    boxT(A, 10.2, 11.72, sz * 14.4, 6.0, 0.50, 2.6, C.stuccoDk);
    boxT(A, 10.2, 12.22, sz * 14.4, 1.1, 0.90, 1.1, C.gold);
  }

  // ---- track side (-X): raised platform + canopy + sheds ----
  boxT(A, -17.7, 0, 0, 12.6, 1.00, 252, C.conc);        // platform x -24..-11.4 (0.1 into wall)
  boxT(A, -23.70, 1.00, 0, 0.60, 0.18, 252, C.stuccoLt);// coping
  boxT(A, -22.90, 1.00, 0, 0.30, 0.05, 248, C.line);    // safety line
  for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) // west stairs z +-60
    boxT(A, -24.4 - i * 0.8, 0, sz * 60, 0.80, 0.75 - i * 0.25, 5.0, C.stone);
  for (const zc of [-40, 0, 40]) {                      // hall doors on west wall
    boxT(A, -11.62, 1.00, zc, 0.30, 3.00, 2.2, C.dark);
    boxT(A, -11.66, 4.00, zc, 0.42, 0.22, 2.8, C.stuccoLt);
  }
  boxT(A, -15.2, 5.00, 0, 6.4, 0.35, 252, C.roofDk2);   // canopy slab
  boxT(A, -18.3, 4.60, 0, 0.30, 0.75, 252, C.roofDk);   // fascia
  for (let z = -120; z <= 120 + 1e-6; z += 20) {
    boxT(A, -17.6, 1.00, z, 0.35, 4.00, 0.35, C.stoneDk);
    boxT(A, -12.6, 1.00, z, 0.35, 4.00, 0.35, C.stoneDk);
    boxT(A, -15.2, 4.72, z, 6.0, 0.28, 0.25, C.roofDk); // rib under slab
  }
  for (const zc of [-100, 95]) {                        // gable sheds (phụ trợ)
    boxT(A, -29, 0.10, zc, 6.0, 3.00, 8.0, C.stuccoDk);
    gableZ(A, -29, 3.10, zc, 6.8, 8.8, 1.5, C.roofDk, C.stuccoDk); sheds++;
    boxT(A, -25.95, 0.10, zc, 0.15, 2.20, 1.6, C.dark); // door, platform side
  }

  // ---- forecourt (+X): plaza, trees, planters, bollards, lamps, kiosk ----
  boxT(A, 25, 0, 0, 24, 0.14, 200, C.conc);             // x 13..37
  boxT(A, 36.6, 0.14, 0, 0.80, 0.50, 200, C.stoneDk);   // kerb
  for (let z = -80; z <= 80 + 1e-6; z += 20) { tree(A, 34, z, 3.6); trees++; }
  for (let z = -72; z <= 72 + 1e-6; z += 24) { tree(A, 35.5, z, 3.0); trees++; }
  for (const sz of [-1, 1]) {
    tree(A, 25, sz * 96, 3.4); tree(A, 19.5, sz * 7.5, 3.0); trees += 2;
    boxT(A, 16.2, 0.14, sz * 9.5, 2.2, 0.65, 2.2, C.stone);   // planter
    boxT(A, 16.2, 0.79, sz * 9.5, 1.7, 0.55, 1.7, C.leaf);
    boxT(A, 16.5, 0.14, sz * 50, 0.30, 3.40, 0.30, C.stoneDk); // bollard
    boxT(A, 16.5, 3.54, sz * 50, 0.70, 0.50, 0.70, C.gold);
    lampPost(A, 18.5, sz * 36); lampPost(A, 18.5, sz * 72); lamps += 2;
  }
  boxT(A, 33, 0.14, -92, 2.6, 2.60, 2.6, C.stuccoDk);   // kiosk
  boxT(A, 33, 2.74, -92, 3.2, 0.25, 3.2, C.roofDk);
  boxT(A, 31.62, 1.10, -92, 0.16, 1.10, 1.8, C.dark);   // counter, west face

  // ---- finish: ONE merged geometry = 1 draw call ----
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, kitMat(THREE));
  mesh.name = 'ga-hanoi-mesh';
  const group = new THREE.Group();
  group.name = META.id;
  group.add(mesh);
  group.userData.pv01 = { arcs, cols, sheds, lamps, trees, doors: 3, verts: A.p.length / 3 };
  return { group, tris: A.p.length / 9 };
} catch (e) { return null; }
}