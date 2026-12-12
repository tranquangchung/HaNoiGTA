// ma_may_87.js — BACKLOG WAVE 7 K15: "Ma May 87 tube house", hand-built for
// ?map=osm. ANCHORS: the task line gives the name/address; the POSITION comes
// from local OSM data. streets.json "Phố Mã Mây" (names idx 1554, cls 4) runs
// 285.7 m as 7 points (30.5,-802.0)->(46.5,-800.5)->(70,-793)->(83.5,-780.5)
// ->(88,-770)->(98.5,-670)->(93,-555.5), all inside tile t_0_-2 (tile road:
// residential w=5.5, crossers at z~-742.7/-670/-555). The frontage is a dense
// tube-house row (31+ blk rings, h 9.6-16, lots 3-8 m frontage; house-number
// POI "Tạp phẩm 39 mã mây" at (114.5,-739.2) proves numbered addressing on
// this street — "87" itself is NOT in the data, so the address comes from the
// task line and the slot is purely topological: an exhaustive rectangle-
// overlap gap scan (4x12 and 5x16 m footprints vs every ring + road band,
// /tmp/k15/gapscan.py) found ZERO clean 5x16 parcels and exactly one clean
// 4x12 window, s 156..163 on the west side. Chosen: s=157.0, 10.5 m west of
// the centreline -> centre (86.58,-682.94); clearances 1.50 m to the road
// band edge and 1.80 m to the nearest block (h=16, bbox x[66.5,90.8]
// z[-690.0,-685.3]); no other ring within 9 m; no water within 100 m.
// ry=1.675 turns the +Z front to face the roadway to the east-southeast
// (street tangent u=(0.104,0.995), perpendicular v=(0.995,-0.104)). The tight
// 1.5-1.8 m side gaps read as shared party walls, as in a real nhà ống row;
// the 2-storey ridge (9.7 m) stands level with the lowest neighbour (h 9.6)
// and below the 16 m infill. MAP LIMIT ok. DISAMBIGUATION: 0 'ma may'/'87'
// hits in landmarks.json / landmarks.js / landmarks2.js / landmarks_x.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: stone plinth,
// golden-ochre plaster 2 storeys, dark timber shop door + transom + sign
// board + number plate, green shutters, display windows, cornice, shallow
// hipped tile roof with ridge cap.
export const META = {
  id: 'ma_may_87',
  name: 'Nhà ống 87 Mã Mây',
  x: 86.6, z: -682.9, ry: 1.675,
  width: 4, depth: 12, height: 9.7,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wall: [0.71, 0.56, 0.30], stone: [0.44, 0.42, 0.39], cornice: [0.74, 0.68, 0.57],
  wood: [0.32, 0.20, 0.12], dark: [0.13, 0.10, 0.09], green: [0.22, 0.36, 0.28],
  tile: [0.26, 0.28, 0.27], gold: [0.78, 0.62, 0.24],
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
// hipped roof: eave rect w x d at y0 (+ov overhang); ridge along X of
// half-length rx=(w/2+ov)*rf at y0+rh; 2 trapezoid slopes + 2 end triangles
function hip(A, cx, y0, cz, w, d, rh, rf, ov, cT) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, rx = (w / 2 + ov) * rf;
  const Lz = Math.hypot(z1 - cz, rh) || 1, nyz = (z1 - cz) / Lz, nzz = rh / Lz;
  const Lx = Math.hypot(x1 - cx - rx, rh) || 1, nx = (x1 - cx - rx) / Lx, nyx = rh / Lx;
  q(A, [x0, y0, z1], [x1, y0, z1], [cx + rx, yr, cz], [cx - rx, yr, cz], 0, nyz, nzz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [cx - rx, yr, cz], [cx + rx, yr, cz], 0, nyz, -nzz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [cx + rx, yr, cz], nx, nyx, 0, cT);
  tri(A, [x0, y0, z0], [x0, y0, z1], [cx - rx, yr, cz], -nx, nyx, 0, cT);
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
    const FZ = 6.02; // front facade applied-trim plane (wall face at z=6)

    // stone plinth + ochre plaster mass (2 storeys) + string course + cornice
    boxT(A, 0, 0, 0, 4.3, 0.35, 12.3, C.stone);
    boxT(A, 0, 0.35, 0, 4.0, 6.05, 12.0, C.wall);
    boxT(A, 0, 3.30, 0, 4.14, 0.18, 12.14, C.cornice);
    boxT(A, 0, 6.40, 0, 4.5, 0.30, 12.5, C.cornice);

    // shallow hipped tile roof (ridge along the 4 m axis) + ridge cap
    hip(A, 0, 6.70, 0, 4.0, 12.0, 2.9, 0.30, 0.4, C.tile);
    boxT(A, 0, 9.50, 0, 1.7, 0.22, 0.34, C.dark);

    // ---- front facade: timber pilasters, shop door, transom, sign board ----
    for (const sx of [-1, 1])
      q(A, [sx * 1.70, 0.35, FZ], [sx * 2.00, 0.35, FZ], [sx * 2.00, 6.40, FZ], [sx * 1.70, 6.40, FZ], 0, 0, 1, C.wood);
    q(A, [-0.85, 0.35, FZ], [0.85, 0.35, FZ], [0.85, 2.60, FZ], [-0.85, 2.60, FZ], 0, 0, 1, C.wood); // door
    q(A, [-0.85, 2.60, FZ], [0.85, 2.60, FZ], [0.85, 2.95, FZ], [-0.85, 2.95, FZ], 0, 0, 1, C.dark); // transom
    for (const sx of [-1, 1]) // door pulls
      q(A, [sx * 0.15 - 0.03, 1.10, FZ + 0.01], [sx * 0.15 + 0.03, 1.10, FZ + 0.01], [sx * 0.15 + 0.03, 1.70, FZ + 0.01], [sx * 0.15 - 0.03, 1.70, FZ + 0.01], 0, 0, 1, C.gold);
    q(A, [-1.65, 3.00, FZ], [1.65, 3.00, FZ], [1.65, 3.30, FZ], [-1.65, 3.30, FZ], 0, 0, 1, C.wood); // sign board
    q(A, [-1.65, 3.00, FZ + 0.01], [1.65, 3.00, FZ + 0.01], [1.65, 3.06, FZ + 0.01], [-1.65, 3.06, FZ + 0.01], 0, 0, 1, C.gold);
    // display windows flanking the door (sill + glass + lintel)
    for (const sx of [-1, 1]) {
      const cx = sx * 1.28;
      q(A, [cx - 0.475, 0.85, FZ], [cx + 0.475, 0.85, FZ], [cx + 0.475, 0.95, FZ], [cx - 0.475, 0.95, FZ], 0, 0, 1, C.cornice);
      q(A, [cx - 0.375, 0.95, FZ], [cx + 0.375, 0.95, FZ], [cx + 0.375, 2.25, FZ], [cx - 0.375, 2.25, FZ], 0, 0, 1, C.dark);
      q(A, [cx - 0.475, 2.25, FZ], [cx + 0.475, 2.25, FZ], [cx + 0.475, 2.35, FZ], [cx - 0.475, 2.35, FZ], 0, 0, 1, C.wood);
    }
    // number plate "87" right of the door
    q(A, [1.06, 2.45, FZ], [1.50, 2.45, FZ], [1.50, 2.79, FZ], [1.06, 2.79, FZ], 0, 0, 1, C.dark);
    q(A, [1.13, 2.52, FZ + 0.01], [1.43, 2.52, FZ + 0.01], [1.43, 2.72, FZ + 0.01], [1.13, 2.72, FZ + 0.01], 0, 0, 1, C.gold);
    // upper floor: two shuttered windows (green shutters, cream lintel/sill)
    for (const sx of [-1, 1]) {
      const cx = sx * 0.95;
      q(A, [cx - 0.725, 3.93, FZ], [cx + 0.725, 3.93, FZ], [cx + 0.725, 4.05, FZ], [cx - 0.725, 4.05, FZ], 0, 0, 1, C.cornice);
      q(A, [cx - 0.725, 5.45, FZ], [cx + 0.725, 5.45, FZ], [cx + 0.725, 5.57, FZ], [cx - 0.725, 5.57, FZ], 0, 0, 1, C.cornice);
      q(A, [cx - 0.36, 4.05, FZ], [cx + 0.36, 4.05, FZ], [cx + 0.36, 5.45, FZ], [cx - 0.36, 5.45, FZ], 0, 0, 1, C.dark);
      for (const sh of [-1, 1])
        q(A, [cx + sh * 0.54 - 0.18, 4.05, FZ], [cx + sh * 0.54 + 0.18, 4.05, FZ], [cx + sh * 0.54 + 0.18, 5.45, FZ], [cx + sh * 0.54 - 0.18, 5.45, FZ], 0, 0, 1, C.green);
    }

    // ---- side walls: one small dark window per floor per flank ----
    for (const sx of [-1, 1]) for (const wz of [-3.2, 2.4]) for (const wy of [1.15, 4.15])
      q(A, [sx * 2.0, wy, wz - 0.325], [sx * 2.0, wy, wz + 0.325], [sx * 2.0, wy + 0.95, wz + 0.325], [sx * 2.0, wy + 0.95, wz - 0.325], sx, 0, 0, C.dark);

    // ---- back wall: service door + one upper window ----
    q(A, [-0.5, 0.35, -FZ], [0.5, 0.35, -FZ], [0.5, 2.30, -FZ], [-0.5, 2.30, -FZ], 0, 0, -1, C.wood);
    q(A, [-0.45, 4.15, -FZ], [0.45, 4.15, -FZ], [0.45, 5.10, -FZ], [-0.45, 5.10, -FZ], 0, 0, -1, C.dark);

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