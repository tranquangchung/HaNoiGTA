// bach_ma_temple.js — BACKLOG STRONG S10: Đền Bạch Mã (Bach Ma Temple),
// 12 Hàng Buồm, Hoàn Kiếm — one of the "Thăng Long four sacred houses",
// hand-built for ?map=osm. Real OSM footprint (assets/osm/landmarks.json
// places[60], way a≈767 m²): world ring x -170.1..-143.5, z -812.2..-761.6,
// centre (-156.5, -793.7) in the tools/osm/build.mjs equirectangular frame
// (origin Hoan Kiem 21.0288/105.8525, x=east, z=south+). The compound is a
// rectangle ~16.4 m (E-W) x 48.6 m (N-S), long axis tilted 13.3° (south end
// leans east); ry=0.232 turns the local +Z front toward the street that runs
// along the compound's SOUTH edge (~6 m away, the Hang Bo block junction).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: ochre-plaster
// perimeter wall with dark tile coping + south gate house behind a low red
// picket fence, flag-stone court with incense burner and two banyan-style
// trees, then the classic three-hall Vietnamese temple row along the N-S
// axis: hạ điện (front hall), trung điện (main hall on a stone podium, open
// lim-post porch, double brown-red ngói roof w/ đầu dư + gold finial),
// thượng điện (rear hall) — curved ngói-âm-dương roofs throughout [WL06].
export const META = {
  id: 'bach_ma_temple',
  name: 'Đền Bạch Mã',
  x: -156.5, z: -793.7, ry: 0.232,
  width: 16.4, depth: 49.5, height: 10.8,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wallY: [0.76, 0.63, 0.35], wallYd: [0.62, 0.50, 0.28], red: [0.60, 0.15, 0.11],
  redDk: [0.42, 0.10, 0.08], tile: [0.44, 0.27, 0.18], tileDk: [0.31, 0.18, 0.12],
  tileLt: [0.52, 0.33, 0.22], stone: [0.62, 0.60, 0.55], stoneDk: [0.48, 0.46, 0.42],
  fenceR: [0.55, 0.13, 0.10], boardDk: [0.13, 0.11, 0.10],
  conc: [0.70, 0.68, 0.63], dark: [0.10, 0.09, 0.08], gold: [0.82, 0.63, 0.22],
  wood: [0.48, 0.27, 0.17], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  trunk: [0.35, 0.26, 0.18], white: [0.86, 0.84, 0.78], water: [0.24, 0.40, 0.42],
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
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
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
// curved ngói-âm-dương roof [WL06]: concave 2-band slopes (eave flare), ridge
// box + upturned đầu dư scroll-ends; replaces straight hipT on the temple.
function curveRoof(A, w, d, h, cx, y, cz, c, ridgeC) {
  const ay = y + h, ky = y + h * 0.38;
  const ex = w / 2, ez = d / 2, kx = w * 0.38, kz = d * 0.38;
  const E = (sx, sz) => [cx + sx * ex, y, cz + sz * ez];
  const K = (sx, sz) => [cx + sx * kx, ky, cz + sz * kz];
  const ap = [cx, ay, cz];
  q(A, E(-1, 1), E(1, 1), K(1, 1), K(-1, 1), 0, 0.55, 0.84, c);       // south skirt
  q(A, E(1, -1), E(-1, -1), K(-1, -1), K(1, -1), 0, 0.55, -0.84, c);  // north skirt
  q(A, E(1, 1), E(1, -1), K(1, -1), K(1, 1), 0.84, 0.55, 0, c);       // east skirt
  q(A, E(-1, -1), E(-1, 1), K(-1, 1), K(-1, -1), -0.84, 0.55, 0, c);  // west skirt
  tri(A, K(-1, 1), K(1, 1), ap, 0, 0.78, 0.63, c);
  tri(A, K(1, -1), K(-1, -1), ap, 0, 0.78, -0.63, c);
  tri(A, K(1, 1), K(1, -1), ap, 0.78, 0.63, 0, c);
  tri(A, K(-1, -1), K(-1, 1), ap, -0.78, 0.63, 0, c);
  if (ridgeC) {
    boxT(A, cx, ay - 0.10, cz, w * 0.30, 0.22, d * 0.12, ridgeC);     // ridge
    for (const s of [-1, 1])                                          // đầu dư scrolls
      boxT(A, cx + s * w * 0.17, ay + 0.02, cz, 0.22, 0.55, 0.22, ridgeC);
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
    const W = 16.4, D = 48.6;               // local footprint (matches META)
    // ---- perimeter wall: ochre plaster, dark tile coping, gate gap south ----
    const wh = 3.0, wt = 0.5, gy = 2.6;     // wall h/thick, gate opening width
    for (const s of [-1, 1]) {              // side walls + coping
      boxT(A, s * (W / 2 - wt / 2), 0, 0, wt, wh, D, C.wallY);
      boxT(A, s * (W / 2 - wt / 2), wh, 0, wt + 0.24, 0.22, D + 0.24, C.tileDk);
    }
    boxT(A, 0, 0, -D / 2 + wt / 2, W - 2 * wt, wh, wt, C.wallY);          // back wall
    boxT(A, 0, wh, -D / 2 + wt / 2, W + 0.24, 0.22, wt + 0.24, C.tileDk);
    const segW = (W - 2 * wt - gy) / 2;                                    // front: low red fence [WL06]
    for (const s of [-1, 1]) {
      const fx = s * (gy / 2 + segW / 2), fz = D / 2 - wt / 2;
      boxT(A, fx, 0.62, fz, segW, 0.10, 0.14, C.fenceR);                   // top rail
      boxT(A, fx, 0.28, fz, segW, 0.10, 0.14, C.fenceR);                   // mid rail
      const nP = Math.max(3, Math.round(segW));                            // pickets ~1 m
      for (let k = 0; k < nP; k++)
        boxT(A, fx - segW / 2 + (k + 0.5) * (segW / nP), 0, fz, 0.10, 0.95, 0.10, C.fenceR);
    }
    boxT(A, 0, gy - 0.5, D / 2 - wt / 2, gy + 0.4, 0.5, wt, C.wallYd);     // gate lintel
    // ---- gate house over the gap: red posts, small tiled roof ----
    for (const s of [-1, 1]) boxT(A, s * (gy / 2 + 0.2), 0, D / 2 - 1.0, 0.4, 3.6, 0.4, C.red);
    boxT(A, 0, 3.6, D / 2 - 1.0, gy + 1.6, 0.3, 2.2, C.redDk);
    curveRoof(A, gy + 2.6, 3.2, 1.15, 0, 3.9, D / 2 - 1.0, C.tile, C.tileDk);
    // ---- court paving + steps outside the gate ----
    boxT(A, 0, 0, 0, W - 1.4, 0.12, D - 1.0, C.conc);
    for (let i = 0; i < 2; i++)
      boxT(A, 0, 0, D / 2 - 1.6 - i * 0.7, gy + 1.2 - i * 0.3, 0.12, 0.7, C.stoneDk);
    // ---- incense burner + two trees in the court ----
    boxT(A, 0, 0.12, D / 2 - 6.5, 1.5, 1.0, 1.5, C.stoneDk);
    boxT(A, 0, 1.12, D / 2 - 6.5, 1.9, 0.24, 1.9, C.stone);
    boxT(A, 0, 1.36, D / 2 - 6.5, 1.1, 0.5, 1.1, C.water);
    for (const s of [-1, 1]) {
      const tx = s * (W / 2 - 2.2), tz = D / 2 - 12;
      boxT(A, tx, 0.12, tz, 0.5, 2.6, 0.5, C.trunk);
      boxT(A, tx, 2.6, tz, 3.0, 1.3, 3.0, C.leaf);
      boxT(A, tx, 3.9, tz, 2.1, 1.1, 2.1, C.leafDk);
      boxT(A, tx + s * 0.9, 2.2, tz - 0.8, 1.4, 0.9, 1.4, C.leafDk);
    }
    // ---- hạ điện (front hall), z ≈ +9: yellow walls, red posts, tile roof ----
    hall(A, 0, 9.0, 0.12, 10.5, 6.0, 3.3, 0.55, false);
    // ---- trung điện (main hall) on stone podium, z ≈ -3 ----
    boxT(A, 0, 0.12, -3.0, 14.2, 0.85, 11.6, C.stone);            // podium
    boxT(A, 0, 0.97, -3.0, 13.4, 0.2, 10.8, C.stoneDk);
    for (let i = 0; i < 3; i++)                                    // front steps
      boxT(A, 0, 0.12, 3.3 - i * 0.55, 4.2 - i * 0.4, 0.28, 0.55, C.stoneDk);
    hall(A, 0, -3.0, 1.17, 12.6, 9.2, 4.8, 1.0, true);             // main hall
    // ---- thượng điện (rear hall), z ≈ -17 ----
    hall(A, 0, -17.0, 0.12, 9.2, 5.4, 3.0, 0.5, false);
    // ---- rear garden: two more trees + small stone altar block ----
    for (const s of [-1, 1]) {
      boxT(A, s * 5.4, 0, -21.5, 0.45, 2.3, 0.45, C.trunk);
      boxT(A, s * 5.4, 2.3, -21.5, 2.6, 1.2, 2.6, C.leafDk);
    }
    boxT(A, 0, 0, -22.4, 2.2, 0.9, 1.2, C.stoneDk);
    return finish(A, THREE, o);
  } catch (e) { return null; }
}

// one temple hall [WL06]: stone plinth, ochre walls (main hall set back behind
// an open lim-post porch), dark door + wood windows + red panels + đại tự
// board, red lim posts with chồng-rường blocks, curved brown-red ngói roof
// (main = double roof + gold finial)
function hall(A, cx, cz, yb, w, d, wallH, over, main) {
  boxT(A, cx, yb, cz, w + 0.7, 0.3, d + 0.7, C.stone);            // plinth
  const yw = yb + 0.3;
  const porch = main ? 1.5 : 0;                                   // open porch (main)
  const wd = d - porch, wz = cz - porch / 2, zf = wz + wd / 2;    // wall depth/centre/front
  boxT(A, cx, yw, wz, w, wallH, wd, C.wallY);                     // walls
  boxT(A, cx, yw, zf + 0.04, w * 0.2, wallH * 0.72, 0.1, C.dark); // door
  boxT(A, cx, yw + wallH * 0.72, zf + 0.04, w * 0.26, 0.16, 0.12, C.gold);
  for (const s of [-1, 1])                                        // wood windows
    boxT(A, cx + s * w * 0.31, yw + wallH * 0.28, zf + 0.04, w * 0.13, wallH * 0.38, 0.1, C.wood);
  for (const s of [-1, 1])                                        // side windows
    boxT(A, cx + s * (w / 2 + 0.04), yw + wallH * 0.28, wz, 0.1, wallH * 0.38, wd * 0.4, C.wood);
  if (main) {                                                     // panels + board [WL06]
    for (const s of [-1, 1])
      boxT(A, cx + s * w * 0.42, yw + wallH * 0.40, zf + 0.06, w * 0.15, wallH * 0.42, 0.1, C.red);
    boxT(A, cx, yw + wallH * 0.80, zf + 0.10, w * 0.34, 0.5, 0.12, C.boardDk);
  }
  const nP = main ? 6 : 4;                                        // front lim posts
  const pw = main ? 0.5 : 0.34;
  for (let k = 0; k < nP; k++) {
    const x = cx + (k - (nP - 1) / 2) * (w / (nP + 0.6));
    boxT(A, x, yw, cz + d / 2 + over * 0.55, pw, wallH, pw, C.red);
    if (main) boxT(A, x, yw + wallH - 0.45, cz + d / 2 + over * 0.55,
      pw + 0.3, 0.3, pw + 0.3, C.wood);                           // chồng-rường block
  }
  for (const s of [-1, 1]) for (const t of [-0.32, 0.32])         // corner posts
    boxT(A, cx + s * (w / 2 + over * 0.45), yw, cz + t * d, 0.32, wallH, 0.32, C.red);
  const yb2 = yw + wallH;
  boxT(A, cx, yb2, cz, w + 0.55, 0.34, d + 0.55, main ? C.redDk : C.wood); // beam band
  if (!main) {
    curveRoof(A, w + 1.7 + over * 2, d + 1.7 + over * 2, wallH * 0.5 + 1.0, cx, yb2 + 0.34, cz, C.tile, C.tileDk);
    return;
  }
  // main hall: lower eave skirt, clerestory band, upper roof, gold finial
  hipT(A, w + 3.0, d + 3.0, 1.15, cx, yb2 + 0.34, cz, C.tileLt, null);
  boxT(A, cx, yb2 + 1.0, cz, w * 0.66, 0.75, d * 0.66, C.wallYd);
  boxT(A, cx, yb2 + 1.1, cz, w * 0.5, 0.5, d * 0.5, C.red);
  curveRoof(A, w + 1.0, d + 1.0, 1.95, cx, yb2 + 1.75, cz, C.tile, C.tileDk);
  boxT(A, cx, yb2 + 3.55, cz, 0.3, 0.85, 0.3, C.gold);            // finial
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