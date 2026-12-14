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
// GH79 (WAVE GH, 2026-12-12, landmarks30c): HN chấm 1/10 "khối hộp vuông vức
// hiện đại" — ROOT CAUSE: ring hide của buildings[638] chưa từng được authored
// (fix: landmarks.js, pattern Y11/PV13) + mái hipT thẳng không ra đền cổ.
// File này dựng lại theo stock/thamkhao/den-hai-ba-trung/3.jpg (trung điện:
// mái ngói đỏ cam cong, nóc xám đầu dư, cột gỗ sẫm, sân gạch đỏ) + 2.jpg
// (cổng đá) + style-ref den-bach-ma/1.jpg, den-quan-thanh/1.jpg: mái cong
// concave + mũi diềm nhô (curbRoof), đầu dư (ddOrn), dải vì kèo lộ dưới diềm
// (viKeo: tie beam + đầu rafter), sọc ngói âm dương alternating tone, đế đá
// chân cột. Scope phần 1/3: CHỈ HÌNH DÁNG — palette giữ nguyên (GH80 sở hữu
// vật liệu gỗ sẫm + ngói đỏ), mái đại môn + bia đường giữ hipT (GH81 sở
// hữu cổng). 1 BufferGeometry / 1 mesh / 1 material như cũ = +0 draw call.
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
  redDk: [0.42, 0.10, 0.08], tile: [0.58, 0.27, 0.15], tileDk: [0.18, 0.16, 0.14],
  tileLt: [0.78, 0.40, 0.20], stone: [0.62, 0.60, 0.55], stoneDk: [0.48, 0.46, 0.42],
  conc: [0.70, 0.68, 0.63], dark: [0.10, 0.09, 0.08], gold: [0.82, 0.63, 0.22],
  wood: [0.48, 0.27, 0.17], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  lawn: [0.30, 0.45, 0.25],
  // KT04: religious red-wood hall walls + terracotta tile (photos 2.jpg/3.jpg)
  // NT v1 3/10: roof "toi xi" -> terracotta red-orange like that/w_3.jpg;
  // gate "khop don son" -> white carved stone pylons like that/w_2.jpg.
  wallR: [0.44, 0.19, 0.15], tileR: [0.70, 0.30, 0.15],
  stoneLt: [0.80, 0.78, 0.73],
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
// GH79: curved tile roof (mái cong) — ridge along local X, two slopes, each
// split seg strips x nx columns. Profile concave (y = h*t^1.6: phẳng ở diềm,
// dốc ở nóc) và đường diềm nhô lên về hai đầu hồi (lift * |t|^3, fades về
// ridge) = cong mũi diềm như ảnh 3.jpg / den-bach-ma/1.jpg. Strip alternates
// c/cAlt gợi hàng ngói âm dương; ridgeC = nóc xám (cap box); 2 tam giác hồi.
function curbRoof(A, w, d, h, cx, y, cz, c, cAlt, ridgeC, lift, seg) {
  const P = 1.6, x0 = cx - w / 2, x1 = cx + w / 2, yt = y + h, nx = 4;
  const lf = (x) => { const t = (x - cx) / (w / 2); return t < 0 ? -t * t * t : t * t * t; };
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const f0 = Math.pow(t0, P), f1 = Math.pow(t1, P);
    const zf = d / 2 * (1 - t0), zb = d / 2 * (1 - t1);   //dist from ridge, front/back
    const cc = i % 2 ? cAlt : c;
    for (let j = 0; j < nx; j++) {
      const xa = x0 + j * w / nx, xb = xa + w / nx;
      const la = lf(xa), lb = lf(xb);
      const ya0 = y + h * f0 + lift * la * (1 - f0), yb0 = y + h * f0 + lift * lb * (1 - f0);
      const ya1 = y + h * f1 + lift * la * (1 - f1), yb1 = y + h * f1 + lift * lb * (1 - f1);
      q(A, [xa, ya0, cz + zf], [xb, yb0, cz + zf], [xb, yb1, cz + zb], [xa, ya1, cz + zb], 0, 0.6, 0.8, cc);
      q(A, [xa, ya0, cz - zf], [xb, yb0, cz - zf], [xb, yb1, cz - zb], [xa, ya1, cz - zb], 0, 0.6, -0.8, cc);
    }
  }
  const ye = y + lift;                                    // eave ends kicked up
  tri(A, [x0, ye, cz + d / 2], [x0, ye, cz - d / 2], [x0, yt, cz], -1, 0, 0, cAlt);
  tri(A, [x1, ye, cz + d / 2], [x1, ye, cz - d / 2], [x1, yt, cz], 1, 0, 0, cAlt);
  if (ridgeC) boxT(A, cx, yt - 0.10, cz, w * 0.94, 0.24, 0.36, ridgeC);
}
// GH79: ridge-end ornament (đầu dư) — stepped scroll rising up + outward at
// the ridge ends; dir = ±1 along X, s = size scale, c = grey stone/plaster.
function ddOrn(A, x, y, z, s, dir, c) {
  boxT(A, x + dir * 0.22 * s, y + 0.10 * s, z, 0.46 * s, 0.44 * s, 0.30 * s, c);
  boxT(A, x + dir * 0.52 * s, y + 0.44 * s, z, 0.34 * s, 0.42 * s, 0.24 * s, c);
  boxT(A, x + dir * 0.72 * s, y + 0.78 * s, z, 0.22 * s, 0.40 * s, 0.18 * s, c);
}
// GH79: exposed truss band under the eaves (vì kèo) — tie beam along front +
// back eave + rafter ends every ~1.2 m poking past the wall face (wood).
function viKeo(A, cx, ye, cz, w, d, c) {
  boxT(A, cx, ye, cz + d / 2, w, 0.2, 0.24, c);
  boxT(A, cx, ye, cz - d / 2, w, 0.2, 0.24, c);
  const n = Math.max(4, Math.round(w / 1.2));
  for (let k = 0; k <= n; k++) {
    const x = cx - w / 2 + k * (w / n);
    boxT(A, x, ye, cz + d / 2 + 0.18, 0.14, 0.22, 0.55, c);
    boxT(A, x, ye, cz - d / 2 - 0.18, 0.14, 0.22, 0.55, c);
  }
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
    // ---- perimeter wall: grey-white plaster (photo 2.jpg), dark tile coping,
    // gate gap FRONT ----
    const wh = 2.8, wt = 0.45, gy = 4.2;   // wall h/thick, gate opening width
    for (const s of [-1, 1]) {             // side walls + coping
      boxT(A, s * (W / 2 - wt / 2), 0, 0, wt, wh, D, C.conc);
      boxT(A, s * (W / 2 - wt / 2), wh, 0, wt + 0.24, 0.22, D + 0.24, C.tileDk);
    }
    boxT(A, 0, 0, -D / 2 + wt / 2, W - 2 * wt, wh, wt, C.conc);           // back wall
    boxT(A, 0, wh, -D / 2 + wt / 2, W + 0.24, 0.22, wt + 0.24, C.tileDk);
    const segW = (W - 2 * wt - gy) / 2;                                     // front wall
    for (const s of [-1, 1]) {
      boxT(A, s * (gy / 2 + segW / 2), 0, D / 2 - wt / 2, segW, wh, wt, C.conc);
      boxT(A, s * (gy / 2 + segW / 2), wh, D / 2 - wt / 2, segW + 0.12, 0.22, wt + 0.24, C.tileDk);
    }
    boxT(A, 0, wh - 0.5, D / 2 - wt / 2, gy + 0.4, 0.5, wt, C.wallYd);      // gate lintel
    // ---- gate house (đại môn) over the gap: NT v1 SAI "khop hop don son" ->
    // that/w_2.jpg: tall WHITE STONE pylons (truc da trang) with carved relief
    // panels + stepped cap ornaments, red banner board with gold trim across,
    // terracotta roof. Pylons 5.6 m so the gate reads from outside the wall.
    for (const s of [-1, 1]) {
      const gx = s * (gy / 2 + 0.45);
      boxT(A, gx, 0, 8.6, 1.05, 0.5, 1.05, C.stoneDk);            // pedestal
      boxT(A, gx, 0.5, 8.6, 0.78, 4.3, 0.78, C.stoneLt);          // shaft
      boxT(A, gx, 1.1, 8.6 + 0.40, 0.5, 2.6, 0.06, C.stone);      // relief panel front
      boxT(A, gx, 1.1, 8.6 - 0.40, 0.5, 2.6, 0.06, C.stone);      // relief panel back
      boxT(A, gx, 4.8, 8.6, 0.95, 0.28, 0.95, C.stoneDk);         // collar
      ddOrn(A, gx, 5.08, 8.6, 0.7, s, C.stoneLt);                 // cap scroll
      boxT(A, gx + s * 0.5, 5.08, 8.6, 0.2, 0.75, 0.2, C.stoneLt);// cap horn
    }
    boxT(A, 0, 4.35, 8.6, gy + 1.2, 0.55, 0.16, C.red);           // banner board
    boxT(A, 0, 4.35, 8.6 + 0.09, gy + 0.9, 0.3, 0.05, C.gold);    // gold trim
    boxT(A, 0, 4.9, 8.6, gy + 1.6, 0.24, 1.7, C.redDk);           // eave beam
    hipT(A, gy + 2.8, 3.3, 1.25, 0, 5.14, 8.6, C.tileR, C.tileDk);
    // ---- court paving + steps inside the gate ----
    boxT(A, 0, 0, 0, W - 1.2, 0.12, D - 0.9, C.conc);
    for (let i = 0; i < 2; i++)
      boxT(A, 0, 0, 7.4 - i * 0.65, gy + 1.0 - i * 0.3, 0.12, 0.65, C.stoneDk);
    // Y08 realism: planted lawn strips along the side walls + darker flagstone
    // processional axis gate -> hạ điện (real delta-temple courts = flags+green)
    for (const s of [-1, 1])
      boxT(A, s * 19.6, 0.12, 1.5, 3.0, 0.1, 7.0, C.lawn);
    boxT(A, 0, 0.12, 2.6, 2.6, 0.06, 9.6, C.stoneDk);
    // ---- bronze incense burner (lư) + trees ----
    // NT v1 SAI "san trong tron": burner + stone screen + elephant pair moved
    // to the court centre axis (that/w_3.jpg: lu huong dat giua san, tuong da
    // cham loc phia sau), trees raised so crowns clear the 2.8 m wall.
    boxT(A, 0, 0.12, 5.6, 1.5, 0.5, 1.5, C.stoneDk);              // burner plinth
    boxT(A, 0, 0.62, 5.6, 1.9, 0.8, 1.9, C.bronze);               // burner body
    boxT(A, 0, 1.42, 5.6, 1.3, 0.18, 1.3, C.dark);                // lid rim
    boxT(A, 0, 1.60, 5.6, 0.5, 0.35, 0.5, C.bronze);              // lid knob
    boxT(A, 0, 0.12, 7.0, 4.6, 1.5, 0.28, C.stoneLt);             // carved screen
    boxT(A, 0, 1.62, 7.0, 4.2, 0.22, 0.4, C.stone);               // screen cap
    for (const s of [-1, 1]) {
      tree(A, s * 15.5, 6.2, 4.6);
      tree(A, s * 20.2, -8.3, 3.4);
      tree(A, s * 8.5, 7.6, 3.0);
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
    hipT(A, 6.2, 6.2, 1.5, 17.6, 3.73, -4.6, C.tileR, C.tileDk);
    boxT(A, 17.6, 0.45, -4.6, 1.3, 0.4, 0.9, C.stoneDk);                    // stele base
    boxT(A, 17.6, 0.85, -4.6, 0.85, 1.9, 0.3, C.stone);                     // stele
    boxT(A, 17.6, 2.75, -4.6, 1.0, 0.22, 0.42, C.stoneDk);                  // stele cap
    // ---- west: subsidiary shrine ----
    hall(A, -17.6, -4.6, 0.12, 7.5, 5.0, 2.7, 0.4, false);
    // ---- KT04: altar table, stone elephant pair, flag pole, column banners
    // (photo 3.jpg: wood Hương án table in court, two crouching stone elephants
    // flanking the burner, tall pole with gold+red flag, yellow banners on the
    // hall front posts). RE-CUT on GH79 layout: hạ điện now stands on the old
    // table/pole/banners spots, so props move to the east court + front-hall
    // posts; all positions re-checked clear of paths, burner, lawn, trees.
    boxT(A, 10.6, 0.12, 0.8, 3.4, 0.95, 1.2, C.wood);              // hương án table
    boxT(A, 10.6, 1.07, 0.8, 3.7, 0.12, 1.4, C.dark);              // table top slab
    for (const s of [-1, 1]) {                                     // stone elephants
      // NT v1: elephants too dark/small to read -> C.stoneLt + bigger, flanking
      // the burner axis like that/w_3.jpg (cặp voi đá trắng nằm trước chính điện)
      boxT(A, s * 5.0, 0.12, 4.6, 1.9, 1.5, 2.6, C.stoneLt);       // body
      boxT(A, s * 5.0, 1.35, 5.9, 1.15, 1.15, 0.9, C.stoneLt);     // head
      boxT(A, s * 5.0, 0.12, 6.25, 0.3, 1.2, 0.3, C.stoneLt);      // trunk
      boxT(A, s * 5.0, 1.5, 4.6, 1.5, 0.35, 2.0, C.stone);         // saddle cloth
    }
    for (const s of [-1, 1]) {                                     // cờ lọng poles
      // NT v1 SAI "thieu co mau trang tri tren san": tiered ceremonial parasols
      // (3 disc tiers red/gold) on 6.5 m poles, crowns above the wall line.
      boxT(A, s * 13.5, 0.12, 4.2, 0.14, 6.4, 0.14, C.wood);
      boxT(A, s * 13.5, 5.2, 4.2, 2.6, 0.12, 2.6, C.red);
      boxT(A, s * 13.5, 5.7, 4.2, 2.0, 0.12, 2.0, C.gold);
      boxT(A, s * 13.5, 6.2, 4.2, 1.4, 0.12, 1.4, C.red);
      boxT(A, s * 13.5, 6.5, 4.2, 0.3, 0.5, 0.3, C.gold);          // finial
    }
    boxT(A, 12.8, 0.12, 3.6, 0.16, 9.0, 0.16, C.stoneDk);          // flag pole
    q(A, [12.88, 8.9, 3.6], [14.68, 8.9, 3.6], [14.68, 7.6, 3.6],
      [12.88, 7.6, 3.6], 0, 0, 1, C.gold);
    q(A, [12.88, 8.45, 3.62], [14.68, 8.45, 3.62], [14.68, 7.95, 3.62],
      [12.88, 7.95, 3.62], 0, 0, 1, C.red);
    for (const s of [-1, 1])                                       // yellow banners
      q(A, [s * 4.08 - 0.2, 1.5, 5.25], [s * 4.08 + 0.2, 1.5, 5.25],
        [s * 4.08 + 0.2, 3.7, 5.25], [s * 4.08 - 0.2, 3.7, 5.25], 0, 0, 1, C.gold);
    return finish(A, THREE, o);
  } catch (e) { return null; }
}

// one temple hall: stone plinth, ochre walls, dark door + wood windows, red
// posts front/sides, beam band, dark tile roof (main = double roof + gold fin)
function hall(A, cx, cz, yb, w, d, wallH, over, main) {
  boxT(A, cx, yb, cz, w + 0.7, 0.3, d + 0.7, C.stone);            // plinth
  const yw = yb + 0.3;
  boxT(A, cx, yw, cz, w, wallH, d, C.wallR);                      // walls
  boxT(A, cx, yw, cz + d / 2 + 0.04, w * 0.2, wallH * 0.72, 0.1, C.dark);   // door
  boxT(A, cx, yw + wallH * 0.72, cz + d / 2 + 0.04, w * 0.26, 0.16, 0.12, C.gold);
  for (const s of [-1, 1])                                        // wood windows
    boxT(A, cx + s * w * 0.31, yw + wallH * 0.28, cz + d / 2 + 0.04, w * 0.13, wallH * 0.38, 0.1, C.wood);
  for (const s of [-1, 1])                                        // side windows
    boxT(A, cx + s * (w / 2 + 0.04), yw + wallH * 0.28, cz, 0.1, wallH * 0.38, d * 0.4, C.wood);
  const nP = main ? 6 : 4;                                        // front posts
  for (let k = 0; k < nP; k++) {
    const x = cx + (k - (nP - 1) / 2) * (w / (nP + 0.6));
    const z = cz + d / 2 + over * 0.55;
    boxT(A, x, yw, z, 0.52, 0.18, 0.52, C.stoneDk);               // GH79 đế đá
    boxT(A, x, yw + 0.18, z, 0.34, wallH - 0.18, 0.34, C.red);    // GH79 cột gỗ
  }
  for (const s of [-1, 1]) for (const t of [-0.32, 0.32]) {       // corner posts
    const x = cx + s * (w / 2 + over * 0.45), z = cz + t * d;
    boxT(A, x, yw, z, 0.5, 0.18, 0.5, C.stoneDk);
    boxT(A, x, yw + 0.18, z, 0.32, wallH - 0.18, 0.32, C.red);
  }
  if (main) {
    // NT v1 SAI "thieu chi tiet cham lac mat tien": red vertical banner strips
    // (quyến đỏ) flanking the door + gold frieze band, like that/w_3.jpg
    for (const fx of [-0.34, -0.16, 0.16, 0.34])
      boxT(A, cx + fx * w, yw + wallH * 0.22, cz + d / 2 + 0.06, 0.42, wallH * 0.6, 0.06, C.red);
    boxT(A, cx, yw + wallH * 0.88, cz + d / 2 + 0.05, w * 0.86, 0.24, 0.08, C.gold);
  }
  const yb2 = yw + wallH;
  boxT(A, cx, yb2, cz, w + 0.55, 0.34, d + 0.55, main ? C.redDk : C.wood); // beam band
  const ye = yb2 + 0.34;                                          // GH79 vì kèo
  viKeo(A, cx, ye, cz, w + over * 1.2, d + over * 1.2, C.wood);
  if (!main) {
    const rw = w + 1.7 + over * 2, rd = d + 1.7 + over * 2, rh = wallH * 0.5 + 1.0;
    curbRoof(A, rw, rd, rh, cx, ye + 0.2, cz, C.tileR, C.tileLt, C.stone, 0.16, 4);
    ddOrn(A, cx - rw * 0.46, ye + 0.2 + rh, cz, 0.5, -1, C.stone);
    ddOrn(A, cx + rw * 0.46, ye + 0.2 + rh, cz, 0.5, 1, C.stone);
    return;
  }
  // main hall: lower eave skirt, clerestory band, upper roof, gold finial
  curbRoof(A, w + 3.0, d + 3.0, 1.15, cx, ye + 0.2, cz, C.tileR, C.tile, C.stone, 0.12, 3);
  boxT(A, cx, yb2 + 1.0, cz, w * 0.66, 0.75, d * 0.66, C.wallR);
  boxT(A, cx, yb2 + 1.1, cz, w * 0.5, 0.5, d * 0.5, C.red);
  const uw = w + 1.0, uh = 1.95;
  curbRoof(A, uw, d + 1.0, uh, cx, yb2 + 1.75, cz, C.tileR, C.tileDk, C.stone, 0.2, 4);
  ddOrn(A, cx - uw * 0.46, yb2 + 1.75 + uh, cz, 0.8, -1, C.stone);
  ddOrn(A, cx + uw * 0.46, yb2 + 1.75 + uh, cz, 0.8, 1, C.stone);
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
