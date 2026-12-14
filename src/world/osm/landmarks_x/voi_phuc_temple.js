// voi_phuc_temple.js — WAVE 7 Y08 (fp3): Đền Voi Phục, Ba Đình.
// KT23 (12/12): SỬA theo task — thêm hệ cây đa/cây đề quy mô lớn quanh khuôn
// viên (16 cây bigTree, +0 draw vì merge mesh duy nhất) + hiệu vật liệu theo
// ảnh thật den-voi-phuc/2.jpg: ngói đất nung đỏ nâu, tường hồ trắng xám.
//
// STATUS: KNOWLEDGE-BASED BUILD — est. coords. No OSM anchor exists (fp6 K24:
// zero 'voi phuc' hits in landmarks.json / streets.json / nav.json 4765 POIs)
// and no stock photos for this subject. Precedent: tay_ho_pagoda (S17).
// SITE (Y08 est. → PU03 FIX, WAVE 23): the estimate x=-4560,z=-235 sat INSIDE
// the t_-10_-1 lake water ring (lm29b 7x7 grid: 38/49 pts water; water surface
// y=0.085 > base y0=0 — the temple stood mid-lake with no road to it). MOVED
// 250 m east to x=-4310, z=-230: dry ground, 19.3 m clear of the lake bank
// (nearest water vertex ≈ x=-4350), residential road (w 5.5 m) runs N-S 8.8 m
// off the FRONT wall → gate faces road + lakeside shore; footprint fully inside
// one tile (t_-9_-1); 0 tile buildings/greens/POIs under FOOTPRINT_WORLD.
// Nearest other lmx = lotte_center 219 m — no footprint overlap (the old
// "400 m clear" claim does NOT hold at the new site; no overlap does).
// ry unchanged (-π/2): FRONT (+Z gate) faces world WEST, real-world alignment
// (Đền Voi Phục, phố Voi Phục, East shore of Thu Le lake — knowledge base).
// INTEGRATOR NOTE (K04/hai_ba_trung precedent): tile buildings under
// FOOTPRINT_WORLD must be suppressed (iconHide-style) or the model z-fights.
// (Verified at delivery: none under the new footprint.)
// Sources: (1) real world — Đền Voi Phục beside Thu Le park/lake, Tây Hồ
// (knowledge base; forest-belt coords cross-checked vs thu_le_zoo_gate.js).
// (2) game data — assets/osm/t_-9_-1.json water rings + roads, offline 7x7
// grid scan /tmp/sl2/pu03/scan3.py (water 0/49, margin 19.3, road 8.8 W).
//
// Layout (local space: origin = grounds centre, ground y=0, FRONT=+Z, Y up, m):
// ochre perimeter wall 62x46 + FRONT gate house; flagstone spirit road
// (đường thần) with pass-through pavilion mid-way; two tree rows line the road;
// main hall (đền chính) on a high stone podium with 5-step stair; east
// subsidiary shrine; rimmed pond (hồ) in the SW court corner.
export const META = {
  id: 'voi_phuc_temple',
  name: 'Đền Voi Phục',
  x: -4310, z: -230, ry: -1.5708,
  width: 62, depth: 46, height: 11,
};
export const FOOTPRINT_WORLD = [
  [-4333, -199], [-4287, -199], [-4287, -261], [-4333, -261],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  // KT23: ảnh thật THAT/2 (den-voi-phuc/2.jpg) — mái ngói đất nung đỏ nâu,
  // tường hồ trắng xám; trước game ngói xám đậm + tường vàng ôu (SAI task)
  wallY: [0.80, 0.78, 0.72], wallYd: [0.66, 0.64, 0.58], red: [0.60, 0.15, 0.11],
  redDk: [0.42, 0.10, 0.08], tile: [0.48, 0.24, 0.16], tileDk: [0.34, 0.16, 0.10],
  tileLt: [0.55, 0.30, 0.20], stone: [0.62, 0.60, 0.55], stoneDk: [0.48, 0.46, 0.42],
  conc: [0.70, 0.68, 0.63], dark: [0.10, 0.09, 0.08], gold: [0.82, 0.63, 0.22],
  wood: [0.48, 0.27, 0.17], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  trunk: [0.35, 0.26, 0.18], water: [0.24, 0.40, 0.42],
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
// hipped tile roof: base rect w x d at y (eave), apex h above; + ridge cap box
function hipT(A, w, d, h, cx, y, cz, c, ridgeC) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, ay = y + h;
  const ap = [cx, ay, cz];
  tri(A, [x0, y, z1], [x1, y, z1], ap, 0, 0.6, 0.8, c);   // south slope
  tri(A, [x1, y, z0], [x0, y, z0], ap, 0, 0.6, -0.8, c);  // north slope
  tri(A, [x1, y, z1], [x1, y, z0], ap, 0.8, 0.6, 0, c);   // east
  tri(A, [x0, y, z0], [x0, y, z1], ap, -0.8, 0.6, 0, c);  // west
  if (ridgeC) boxT(A, cx, ay - 0.12, cz, w * 0.34, 0.24, d * 0.14, ridgeC);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const W = 62, D = 46;              // local footprint (matches META)
    // ---- perimeter wall: ochre plaster, dark tile coping, gate gap FRONT ----
    const wh = 2.6, wt = 0.4, gy = 5;
    for (const s of [-1, 1]) {
      boxT(A, s * (W / 2 - wt / 2), 0, 0, wt, wh, D, C.wallY);
      boxT(A, s * (W / 2 - wt / 2), wh, 0, wt + 0.24, 0.22, D + 0.24, C.tileDk);
    }
    boxT(A, 0, 0, -D / 2 + wt / 2, W - 2 * wt, wh, wt, C.wallY);
    boxT(A, 0, wh, -D / 2 + wt / 2, W + 0.24, 0.22, wt + 0.24, C.tileDk);
    const segW = (W - 2 * wt - gy) / 2;
    for (const s of [-1, 1]) {
      boxT(A, s * (gy / 2 + segW / 2), 0, D / 2 - wt / 2, segW, wh, wt, C.wallY);
      boxT(A, s * (gy / 2 + segW / 2), wh, D / 2 - wt / 2, segW + 0.12, 0.22, wt + 0.24, C.tileDk);
    }
    boxT(A, 0, wh - 0.5, D / 2 - wt / 2, gy + 0.4, 0.5, wt, C.wallYd);
    // ---- gate house (cổng chính) over the gap: red posts, tiled roof ----
    for (const s of [-1, 1])
      boxT(A, s * (gy / 2 + 0.25), 0, D / 2 - 1.2, 0.4, 3.6, 0.4, C.red);
    boxT(A, 0, 3.6, D / 2 - 1.2, gy + 2.0, 0.3, 2.2, C.redDk);
    hipT(A, gy + 3.0, 3.4, 1.4, 0, 3.9, D / 2 - 1.2, C.tile, C.tileDk);
    // ---- court + flagstone spirit road (đường thần) gate -> main hall ----
    boxT(A, 0, 0, 0, W - 1.2, 0.12, D - 0.9, C.conc);
    boxT(A, 0, 0.12, 9.0, 3.0, 0.06, 24.0, C.stoneDk);   // axis z -3..21
    // ---- pass-through pavilion (đình nói) mid-axis at z=8 ----
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      boxT(A, sx * 2.0, 0.12, 8 + sz * 2.0, 0.34, 3.1, 0.34, C.red);
    boxT(A, 0, 3.22, 8, 5.0, 0.28, 5.0, C.redDk);
    hipT(A, 5.8, 5.8, 1.5, 0, 3.5, 8, C.tile, C.tileDk);
    boxT(A, 0, 4.95, 8, 0.26, 0.7, 0.26, C.gold);
    // ---- tree-lined spirit road: two rows flanking the axis ----
    for (const s of [-1, 1]) for (const z of [17, 12, -2])
      tree(A, s * 6.5, z, 3.4);
    // KT23: hệ cây xanh quy mô lớn (cây đa/cây đề) quanh khuôn viên — ảnh
    // THAT/2+THAT/3: tán khổng lồ phủ sân; lm100-3: sân trước trống trơn.
    // Tất cả merge vào MESH DUY NHẤT của module → +0 draw call.
    bigTree(A, -26, 18, 6); bigTree(A, 26, 18, 6);        // front corners (thay cây nhỏ)
    bigTree(A, -16, 18, 6); bigTree(A, 16, 18, 6);        // front-mid shade
    for (const z of [-18, -8, 2]) bigTree(A, -26, z, 6);  // west row
    bigTree(A, -27.5, 13, 5);                             // tây-nam: bóng hồ (né bờ đá)
    for (const z of [-18, -2, 6, 14]) bigTree(A, 26, z, 6);  // east row (né điện phía đông)
    for (const x of [-20, -12, 12, 20]) bigTree(A, x, -19.5, 4.5); // sau điện chính
    // ---- main hall (đền chính) on high stone podium, z ≈ -11 ----
    boxT(A, 0, 0.12, -11, 22, 1.3, 10, C.stone);
    boxT(A, 0, 1.42, -11, 21, 0.22, 9.2, C.stoneDk);
    for (let i = 0; i < 5; i++)                            // 5-step front stair
      boxT(A, 0, 0.12, -5.7 + i * 0.6, 5.2, 1.3 - i * 0.26, 0.6, C.stoneDk);
    hall(A, 0, -11, 1.64, 17, 7.5, 4.6, 1.0, true);
    // ---- east subsidiary shrine ----
    hall(A, 21, -9, 0.12, 7.5, 5.0, 2.8, 0.4, false);
    // ---- pond (hồ) with stone rim, SW court corner ----
    boxT(A, -20, 0.02, 10, 11, 0.1, 8.5, C.water);
    for (const [rx, rz, rw, rd] of [[-20, 5.5, 12, 0.5], [-20, 14.5, 12, 0.5],
      [-26.25, 10, 0.5, 9.5], [-13.75, 10, 0.5, 9.5]])
      boxT(A, rx, 0, rz, rw, 0.4, rd, C.stoneDk);
    return finish(A, THREE, o);
  } catch (e) { return null; }
}

// one temple hall: stone plinth, ochre walls, dark door + wood windows, red
// posts front/sides, beam band, dark tile roof (main = double roof + gold fin)
function hall(A, cx, cz, yb, w, d, wallH, over, main) {
  boxT(A, cx, yb, cz, w + 0.7, 0.3, d + 0.7, C.stone);            // plinth
  const yw = yb + 0.3;
  boxT(A, cx, yw, cz, w, wallH, d, C.wallY);                      // walls
  boxT(A, cx, yw, cz + d / 2 + 0.04, w * 0.2, wallH * 0.72, 0.1, C.dark);   // door
  boxT(A, cx, yw + wallH * 0.72, cz + d / 2 + 0.04, w * 0.26, 0.16, 0.12, C.gold);
  for (const s of [-1, 1])                                        // wood windows
    boxT(A, cx + s * w * 0.31, yw + wallH * 0.28, cz + d / 2 + 0.04, w * 0.13, wallH * 0.38, 0.1, C.wood);
  for (const s of [-1, 1])                                        // side windows
    boxT(A, cx + s * (w / 2 + 0.04), yw + wallH * 0.28, cz, 0.1, wallH * 0.38, d * 0.4, C.wood);
  const nP = main ? 6 : 4;                                        // front posts
  for (let k = 0; k < nP; k++) {
    const x = cx + (k - (nP - 1) / 2) * (w / (nP + 0.6));
    boxT(A, x, yw, cz + d / 2 + over * 0.55, 0.34, wallH, 0.34, C.red);
  }
  for (const s of [-1, 1]) for (const t of [-0.32, 0.32])         // corner posts
    boxT(A, cx + s * (w / 2 + over * 0.45), yw, cz + t * d, 0.32, wallH, 0.32, C.red);
  const yb2 = yw + wallH;
  boxT(A, cx, yb2, cz, w + 0.55, 0.34, d + 0.55, main ? C.redDk : C.wood); // beam band
  if (!main) {
    hipT(A, w + 1.7 + over * 2, d + 1.7 + over * 2, wallH * 0.5 + 1.0, cx, yb2 + 0.34, cz, C.tile, C.tileDk);
    return;
  }
  // main hall: lower eave skirt, clerestory band, upper roof, gold finial
  hipT(A, w + 3.0, d + 3.0, 1.15, cx, yb2 + 0.34, cz, C.tileLt, null);
  boxT(A, cx, yb2 + 1.0, cz, w * 0.66, 0.75, d * 0.66, C.wallYd);
  boxT(A, cx, yb2 + 1.1, cz, w * 0.5, 0.5, d * 0.5, C.red);
  hipT(A, w + 1.0, d + 1.0, 1.95, cx, yb2 + 1.75, cz, C.tile, C.tileDk);
  boxT(A, cx, yb2 + 3.55, cz, 0.3, 0.85, 0.3, C.gold);            // finial
}

function tree(A, x, z, s) {
  boxT(A, x, 0.12, z, 0.5, 2.6 * s / 3.2, 0.5, C.trunk);
  boxT(A, x, 2.6 * s / 3.2, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, (2.6 + 1.3) * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
  boxT(A, x + (x > 0 ? -0.9 : 0.9), 2.2 * s / 3.2, z - 0.8, s * 0.45, 0.9 * s / 3.2, s * 0.45, C.leafDk);
}

// KT23: cây bóng mát quy mô lớn (cây đa/cây đề): thân dày + 4 rễ trụ kiểu
// cây đa + 3 tầng tán rộng (s = 6 → tán ~9 m rộng, ngọn ~9 m; s = 4.5 → ~7 m).
function bigTree(A, x, z, s) {
  const k = s / 3.2;
  boxT(A, x, 0.12, z, 0.9, 2.4 * k, 0.9, C.trunk);                     // thân
  for (const [rx, rz] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]])   // rễ trụ cây đa
    boxT(A, x + rx, 0.12, z + rz, 0.4, 1.5 * k, 0.4, C.trunk);
  boxT(A, x, 2.4 * k, z, s * 1.5, 0.9 * k, s * 1.5, C.leaf);           // tán dưới
  boxT(A, x, 3.3 * k, z, s * 1.1, 0.8 * k, s * 1.1, C.leafDk);         // tán giữa
  boxT(A, x, 4.1 * k, z, s * 0.6, 0.7 * k, s * 0.6, C.leaf);           // tán trên
}

function finish(A, THREE, o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  const tris = g.attributes.position.count / 3;
  let group = null;
  if (THREE.Mesh && THREE.Group) {
    group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(g, (o && o.mats && o.mats.body) || kitMat(THREE)));
  }
  return { group, tris };
}