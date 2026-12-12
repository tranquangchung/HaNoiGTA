// kim_ngan_dinh.js — PH02 (WAVE 9, fp3): Đình Kim Ngân (Kim Ngân communal
// house), the one unique landmark of Phố Hàng Bạc (silver/jewellery street).
// Knowledge-based estimate of a small Old-Quarter đình: stone podium, ochre
// plaster hall with red lacquer front pillars, two dark door bays, DOUBLE
// tile roof (lower eave roof + upper storey roof) with bronze ridge-end
// finials and a gold top ornament, small front gate (cổng) on a raised step
// block, bronze incense burner + stone plinths in front. No real house
// number or person referenced.
// Site: game-world selection — free 12 x 10 m rect on the SOUTH side of the
// street, 15.1 m from the Hàng Bạc centreline (segment-exact scan vs all
// building/water/green/rail rings of tiles t_-1_-2 + t_0_-2: zero hits),
// mid-street at x=-34 so the front (+Z, ry=0) faces the road.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
export const META = {
  id: 'kim_ngan_dinh',
  name: 'Đình Kim Ngân',
  x: -34, z: -581, ry: 0,
  width: 12, depth: 10, height: 9,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaster: [0.76, 0.68, 0.52], tile: [0.27, 0.30, 0.28], ridge: [0.20, 0.22, 0.21],
  red: [0.55, 0.16, 0.12], wood: [0.35, 0.22, 0.14], stone: [0.66, 0.64, 0.60],
  bronze: [0.45, 0.36, 0.20], gold: [0.80, 0.65, 0.25], dark: [0.15, 0.10, 0.08],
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
// gable roof: eave rect w x d at y0 (+ov overhang), ridge along X at y0+rh;
// 2 tile slopes + 2 gable-end triangles in cR
function gable(A, cx, y0, cz, w, d, rh, ov, cT, cR) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, L = Math.hypot(d / 2 + ov, rh) || 1;
  const ny = (d / 2 + ov) / L, nz = rh / L;
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, yr, cz], [x0, yr, cz], 0, ny, nz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, yr, cz], [x1, yr, cz], 0, ny, -nz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [x1, yr, cz], 1, 0, 0, cR);
  tri(A, [x0, y0, z0], [x0, y0, z1], [x0, yr, cz], -1, 0, 0, cR);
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

    // stone podium 12 x 10 + raised front step block (gate stands on it)
    boxT(A, 0, 0, 0, 12, 0.5, 10, C.stone);
    boxT(A, 0, 0.5, 4.2, 5.0, 0.3, 1.6, C.stone);

    // front gate (cổng): 2 red pillars + lintel + small tile gable (top 4.2)
    for (const sx of [-1, 1]) boxT(A, sx * 1.5, 0.8, 4.15, 0.4, 2.6, 0.4, C.red);
    boxT(A, 0, 3.2, 4.15, 3.4, 0.3, 0.3, C.wood);
    gable(A, 0, 3.5, 4.15, 3.8, 1.0, 0.7, 0.3, C.tile, C.red);

    // incense burner + 2 stone plinths on the podium, in front of the doors
    boxT(A, 0, 0.5, 3.1, 1.0, 0.3, 1.0, C.stone);
    boxT(A, 0, 0.8, 3.1, 0.8, 0.6, 0.8, C.bronze);
    boxT(A, 0, 1.4, 3.1, 0.5, 0.25, 0.5, C.bronze);
    for (const sx of [-1, 1]) boxT(A, sx * 2.2, 0.5, 3.1, 0.6, 0.8, 0.6, C.stone);

    // hall body: ochre plaster 9 x 6.2, y 0.5..3.9, centre z=-0.8
    boxT(A, 0, 0.5, -0.8, 9.0, 3.4, 6.2, C.plaster);
    // 4 red lacquer front pillars (proud of the facade)
    for (const px of [-3.5, -1.2, 1.2, 3.5]) boxT(A, px, 0.5, 2.55, 0.5, 3.4, 0.5, C.red);
    // 2 dark door bays on the front face
    for (const dx of [-1.75, 1.75])
      q(A, [dx - 0.75, 0.7, 2.31], [dx + 0.75, 0.7, 2.31], [dx + 0.75, 3.2, 2.31], [dx - 0.75, 3.2, 2.31], 0, 0, 1, C.dark);
    // side windows: 2 dark panes per side wall
    for (const sx of [-1, 1]) for (const wz of [-2.2, 0.6])
      q(A, [sx * 4.51, 1.6, wz - 0.6], [sx * 4.51, 1.6, wz + 0.6], [sx * 4.51, 2.9, wz + 0.6], [sx * 4.51, 2.9, wz - 0.6], sx, 0, 0, C.dark);

    // lower tile roof: eaves y 3.9, ridge y 5.4 along X; ridge beam + 2
    // bronze upturned ridge-end finials
    gable(A, 0, 3.9, -0.8, 9.4, 6.6, 1.5, 0.9, C.tile, C.wood);
    boxT(A, 0, 5.4, -0.8, 10.0, 0.35, 0.5, C.ridge);
    for (const sx of [-1, 1]) boxT(A, sx * 5.0, 5.75, -0.8, 0.45, 0.7, 0.45, C.bronze);

    // upper storey + upper tile roof: eaves y 6.5, ridge y 7.8; gold top
    // ornament (top y = 8.85 <= META.height 9) + 2 small bronze finials
    boxT(A, 0, 5.4, -0.8, 5.4, 1.1, 3.8, C.plaster);
    gable(A, 0, 6.5, -0.8, 5.8, 4.2, 1.3, 0.7, C.tile, C.wood);
    boxT(A, 0, 7.8, -0.8, 6.2, 0.3, 0.4, C.ridge);
    boxT(A, 0, 8.1, -0.8, 0.5, 0.6, 0.5, C.gold);
    for (const sx of [-1, 1]) boxT(A, sx * 3.0, 8.0, -0.8, 0.35, 0.5, 0.35, C.bronze);

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    }
    return { group, tris };
  } catch (e) { return null; }
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}
