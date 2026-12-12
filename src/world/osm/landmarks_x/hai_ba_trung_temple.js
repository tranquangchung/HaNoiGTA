// hai_ba_trung_temple.js — WAVE 7 K04: Đền Hai Bà Trưng (Hai Ba Trung temple,
// "Dong Nhan"), hand-built for ?map=osm. ANCHOR (local data only, per WAVE 7):
// streets.json marks entry ['Đền Hai Bà Trưng', 'Hai Bà Trưng Temple', 'temple',
// 269, 1837, 2] — and that mark is exactly the centroid of tile t_0_3
// buildings[638] (kind 'blk', h 12.8, 4 levels, ring a 44.49 x 19.42 m
// rectangle, long axis E-W tilted 8.5°): the OSM extract mapped the temple as
// a generic block, so this file replaces the stand-in. NOT EXISTS (checked):
// zero hits 'hai'/'trưng'/'dong nhân' in landmarks.json (items 35 + places
// 260), landmarks.js, landmarks2.js, landmarks_x (34 files); ENTRIES has no
// hai_ba_trung; nav.json has no place_of_worship POI within 150 m; nearest
// named place 273.6 m; the only mark within 200 m is this one; nearest
// landmark_x = vincom_ba_trieu ~583 m. Centre/size follow the tile ring
// (vincom_ba_trieu precedent), centre (269.2, 1836.9) inside the MAP LIMIT
// (x -4935..1818, z -5108..2079). Surroundings: Phố Đồng Nhân (the namesake
// cls-4 street) 117.5 m NNW (bearing -169.5°); cross streets Phố Hương Viên
// 67.5 m due E, Phố Lê Gia Đỉnh 63.3 m due W. ry = -2.993 turns local +X onto
// the ring long axis (-0.988, +0.148) AND local +Z (FRONT, gate side) NNW
// toward Phố Đồng Nhân (2° off its bearing). Real compound (58 Quang Trung,
// Đồng Nhân ward): walled precinct, gate house, incense court, central hall
// row with side shrines — layout knowledge-based (OSM carries no floor plan),
// cited like kim_lien_pagoda (K02).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: ochre-plaster
// perimeter wall with dark tile coping + NNW gate house (red posts, tiled
// roof), flag-stone court with bronze burner and four trees, central axis
// hạ điện (front hall) then trung điện (main hall on a stone podium, red
// columns, double dark-tile roof, gold finial), east bia shrine (stele
// pavilion), west subsidiary shrine.
// NOTE for the registry integrator (vincom_ba_trieu precedent): tile t_0_3
// buildings[638] (centroid 269.2, 1836.9, h 12.8) sits under this model — it
// must be suppressed (iconHide-style) or the two z-fight. FOOTPRINT_WORLD
// below is that ring for wiring.
export const META = {
  id: 'hai_ba_trung_temple',
  name: 'Đền Hai Bà Trưng',
  x: 269.2, z: 1836.9, ry: -2.993,
  width: 44.5, depth: 19.4, height: 10.1,
};
export const FOOTPRINT_WORLD = [
  [289.7, 1824], [292.6, 1843.2], [248.6, 1849.8], [245.7, 1830.6],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wallY: [0.76, 0.63, 0.35], wallYd: [0.62, 0.50, 0.28], red: [0.60, 0.15, 0.11],
  redDk: [0.42, 0.10, 0.08], tile: [0.25, 0.22, 0.19], tileDk: [0.18, 0.16, 0.14],
  tileLt: [0.33, 0.29, 0.25], stone: [0.62, 0.60, 0.55], stoneDk: [0.48, 0.46, 0.42],
  conc: [0.70, 0.68, 0.63], dark: [0.10, 0.09, 0.08], gold: [0.82, 0.63, 0.22],
  wood: [0.48, 0.27, 0.17], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  lawn: [0.30, 0.45, 0.25],
  trunk: [0.35, 0.26, 0.18], bronze: [0.36, 0.32, 0.22], water: [0.24, 0.40, 0.42],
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
    const W = 44.5, D = 19.4;              // local footprint (matches META)
    // ---- perimeter wall: ochre plaster, dark tile coping, gate gap FRONT ----
    const wh = 2.8, wt = 0.45, gy = 4.2;   // wall h/thick, gate opening width
    for (const s of [-1, 1]) {             // side walls + coping
      boxT(A, s * (W / 2 - wt / 2), 0, 0, wt, wh, D, C.wallY);
      boxT(A, s * (W / 2 - wt / 2), wh, 0, wt + 0.24, 0.22, D + 0.24, C.tileDk);
    }
    boxT(A, 0, 0, -D / 2 + wt / 2, W - 2 * wt, wh, wt, C.wallY);           // back wall
    boxT(A, 0, wh, -D / 2 + wt / 2, W + 0.24, 0.22, wt + 0.24, C.tileDk);
    const segW = (W - 2 * wt - gy) / 2;                                     // front wall
    for (const s of [-1, 1]) {
      boxT(A, s * (gy / 2 + segW / 2), 0, D / 2 - wt / 2, segW, wh, wt, C.wallY);
      boxT(A, s * (gy / 2 + segW / 2), wh, D / 2 - wt / 2, segW + 0.12, 0.22, wt + 0.24, C.tileDk);
    }
    boxT(A, 0, wh - 0.5, D / 2 - wt / 2, gy + 0.4, 0.5, wt, C.wallYd);      // gate lintel
    // ---- gate house (đại môn) over the gap: two red posts, tiled roof ----
    for (const s of [-1, 1])
      boxT(A, s * (gy / 2 + 0.25), 0, 8.6, 0.38, 3.5, 0.38, C.red);
    boxT(A, 0, 3.5, 8.6, gy + 1.8, 0.3, 2.1, C.redDk);
    boxT(A, 0, 3.8, 8.6, gy + 1.0, 0.22, 1.5, C.wallYd);
    hipT(A, gy + 2.8, 3.3, 1.3, 0, 4.02, 8.6, C.tile, C.tileDk);
    // ---- court paving + steps inside the gate ----
    boxT(A, 0, 0, 0, W - 1.2, 0.12, D - 0.9, C.conc);
    for (let i = 0; i < 2; i++)
      boxT(A, 0, 0, 7.4 - i * 0.65, gy + 1.0 - i * 0.3, 0.12, 0.65, C.stoneDk);
    // Y08 realism: planted lawn strips along the side walls + darker flagstone
    // processional axis gate -> hạ điện (real delta-temple courts = flags+green)
    for (const s of [-1, 1])
      boxT(A, s * 19.6, 0.12, 1.5, 3.0, 0.1, 7.0, C.lawn);
    boxT(A, 0, 0.12, 2.6, 2.6, 0.06, 9.6, C.stoneDk);
    // ---- bronze incense burner (lư) + four trees ----
    boxT(A, 0, 0.12, 6.1, 1.7, 0.9, 1.7, C.stoneDk);
    boxT(A, 0, 1.02, 6.1, 2.1, 0.34, 2.1, C.bronze);
    boxT(A, 0, 1.36, 6.1, 1.5, 0.16, 1.5, C.dark);
    for (const s of [-1, 1]) {
      tree(A, s * 15.5, 6.2, 3.2);
      tree(A, s * 20.2, -8.3, 2.0);
    }
    // ---- hạ điện (front hall), z ≈ +2.2 ----
    hall(A, 0, 2.2, 0.12, 12.5, 5.0, 3.0, 0.5, false);
    // ---- trung điện (main hall) on stone podium, z ≈ -4.6 ----
    boxT(A, 0, 0.12, -4.6, 17.0, 0.85, 6.4, C.stone);
    boxT(A, 0, 0.97, -4.6, 16.2, 0.2, 5.8, C.stoneDk);
    for (let i = 0; i < 3; i++)
      boxT(A, 0, 0.12, -1.0 - i * 0.55, 4.4 - i * 0.4, 0.28, 0.55, C.stoneDk);
    // Y08: stone balustrade flanking the podium steps (real temples have them)
    for (const s of [-1, 1]) {
      boxT(A, s * 5.6, 0.97, -1.62, 5.2, 0.14, 0.24, C.stoneDk);
      for (let k = 0; k < 3; k++)
        boxT(A, s * (3.5 + k * 2.0), 0.97, -1.62, 0.22, 0.62, 0.22, C.stone);
    }
    hall(A, 0, -4.6, 1.17, 14.5, 5.6, 4.2, 1.0, true);
    // ---- east: bia shrine (stele pavilion) ----
    boxT(A, 17.6, 0, -4.6, 5.6, 0.45, 5.6, C.stone);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      boxT(A, 17.6 + sx * 2.2, 0.45, -4.6 + sz * 2.2, 0.34, 3.0, 0.34, C.red);
    boxT(A, 17.6, 3.45, -4.6, 5.4, 0.28, 5.4, C.redDk);
    hipT(A, 6.2, 6.2, 1.5, 17.6, 3.73, -4.6, C.tile, C.tileDk);
    boxT(A, 17.6, 0.45, -4.6, 1.3, 0.4, 0.9, C.stoneDk);                    // stele base
    boxT(A, 17.6, 0.85, -4.6, 0.85, 1.9, 0.3, C.stone);                     // stele
    boxT(A, 17.6, 2.75, -4.6, 1.0, 0.22, 0.42, C.stoneDk);                  // stele cap
    // ---- west: subsidiary shrine ----
    hall(A, -17.6, -4.6, 0.12, 7.5, 5.0, 2.7, 0.4, false);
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
