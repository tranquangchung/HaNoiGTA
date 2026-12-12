// university_of_pharmacy.js — BACKLOG STRONG S21: Hanoi University of
// Pharmacy (Trường Đại học Dược Hà Nội), Indochina main hall, hand-built for
// ?map=osm. OSM 704159203 (amenity=university, "15 Lê Thánh Tông", Cửa Nam,
// Hoàn Kiếm): point lon 105.8591481 lat 21.0211244 -> world x=690.9 z=848.7
// in the tools/osm/build.mjs equirectangular projection (origin Hoan Kiem
// 21.0288/105.8525, x=east, z=south+). The bus stop "Đối diện Đại học Dược
// Hà Nội" (osm 738815407) sits ~45 m north across the street, so the hall
// stands south of Lê Thánh Tông and ry=3.14 puts the local +Z front (main
// entrance) toward the street. OSM is point-only: the 90 x 80 m plot and the
// 3-storey 16 m hall are knowledge-based estimates (long mustard colonial
// block, tile hipped roof, arched-window bays, columned entrance).
// Local space: origin = plot centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: front plaza + lawns, street fence with gate pillars, central
// 3-storey ochre hall (white bands, dark window bays, hipped tile roof),
// columned entrance portico with steps, 2 flag poles.
export const META = {
  id: 'university_of_pharmacy',
  name: 'Đại học Dược Hà Nội',
  x: 641.8, z: 847.0, ry: 3.14,
  width: 90, depth: 80, height: 16.5,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], ochre: [0.80, 0.68, 0.40],
  white: [0.90, 0.88, 0.82], stone: [0.66, 0.64, 0.60], tile: [0.48, 0.26, 0.20],
  dark: [0.13, 0.11, 0.10], iron: [0.55, 0.56, 0.58], red: [0.68, 0.16, 0.12],
  yellow: [0.85, 0.65, 0.13], green: [0.36, 0.44, 0.38],
  // Y18 grounds: pavement + tree palette (photo ct-64 showed a blank plaza)
  pave: [0.52, 0.50, 0.47], trunk: [0.40, 0.28, 0.19],
  leaf: [0.31, 0.47, 0.23], leaf2: [0.40, 0.56, 0.27],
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
// Y18 street tree: trunk + 2 canopy boxes (30 tris), base at ground y0
function tree(A, x, y0, z) {
  boxT(A, x, y0, z, 0.5, 2.6, 0.5, C.trunk);
  boxT(A, x, y0 + 2.6, z, 3.4, 2.4, 3.4, C.leaf);
  boxT(A, x, y0 + 5.0, z, 2.2, 1.5, 2.2, C.leaf2);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // plot: front plaza, side/rear lawns, street fence with gate pillars
    boxT(A, 0, 0, 12, 89, 0.25, 55, C.plaza);
    for (const sx of [-1, 1]) boxT(A, sx * 39, 0, -18, 11, 0.2, 42, C.lawn);
    boxT(A, 0, 0, -38, 89, 0.2, 4, C.lawn);
    boxT(A, 0, 0, 39.4, 89, 1.2, 0.5, C.green);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 44.4, 0, 0, 0.5, 1.2, 79.3, C.green);
      boxT(A, sx * 8, 0, 39.4, 1.4, 2.4, 1.4, C.stone);
      boxT(A, sx * 8, 2.4, 39.4, 1.8, 0.3, 1.8, C.stone);
    }

    // Y18 grounds (photo ct-64: plaza was bare white): gate->portico axis
    // path, forecourt band, tree rows along the front and side fences
    boxT(A, 0, 0.25, 20.5, 6, 0.06, 38, C.pave);
    boxT(A, 0, 0.25, 3.5, 26, 0.06, 7, C.pave);
    for (const tx of [-36, -26, -16, 16, 26, 36]) tree(A, tx, 0.25, 35.5);
    for (const tz of [6, 22]) { tree(A, -41.5, 0.25, tz); tree(A, 41.5, 0.25, tz); }

    // main hall: stone plinth, ochre 3-storey body, white bands + cornice
    boxT(A, 0, 0.25, -8, 72, 0.6, 19, C.stone);
    boxT(A, 0, 0.85, -8, 68, 10.5, 16, C.ochre);
    boxT(A, 0, 4.2, -8, 68.4, 0.3, 16.4, C.white);
    boxT(A, 0, 7.6, -8, 68.4, 0.3, 16.4, C.white);
    boxT(A, 0, 11.0, -8, 68.8, 0.4, 16.8, C.white);
    hip(A, 0, 11.4, -8, 68.8, 16.8, 4.2, 0.3, 1.2, C.tile);
    boxT(A, 0, 15.6, -8, 69.5, 0.5, 0.9, C.dark);

    // window bays: 12 per floor on the front (centre ground bay = door)
    for (let i = 0; i < 12; i++) {
      const wx = -30.25 + i * 5.5;
      if (i === 5 || i === 6) {
        q(A, [wx - 1.5, 0.85, 0.05], [wx + 1.5, 0.85, 0.05], [wx + 1.5, 4.0, 0.05], [wx - 1.5, 4.0, 0.05], 0, 0, 1, C.dark);
        q(A, [wx - 1.5, 5.8, 0.05], [wx + 1.5, 5.8, 0.05], [wx + 1.5, 8.0, 0.05], [wx - 1.5, 8.0, 0.05], 0, 0, 1, C.dark);
      } else {
        q(A, [wx - 1.0, 2.2, 0.05], [wx + 1.0, 2.2, 0.05], [wx + 1.0, 4.0, 0.05], [wx - 1.0, 4.0, 0.05], 0, 0, 1, C.dark);
        q(A, [wx - 1.0, 5.8, 0.05], [wx + 1.0, 5.8, 0.05], [wx + 1.0, 8.0, 0.05], [wx - 1.0, 8.0, 0.05], 0, 0, 1, C.dark);
        q(A, [wx - 1.0, 8.9, 0.05], [wx + 1.0, 8.9, 0.05], [wx + 1.0, 10.7, 0.05], [wx - 1.0, 10.7, 0.05], 0, 0, 1, C.dark);
      }
    }
    // flanks: 5 bays per floor each side
    for (const sx of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const wz = -14 + i * 3.4;
        for (const wy of [2.2, 5.8, 8.9])
          q(A, [sx * 34.05, wy, wz - 0.9], [sx * 34.05, wy, wz + 0.9], [sx * 34.05, wy + 1.8, wz + 0.9], [sx * 34.05, wy + 1.8, wz - 0.9], sx, 0, 0, C.dark);
      }

    // entrance portico: 2 white columns, canopy, twin steps
    for (const cx of [-2.6, 2.6]) boxT(A, cx, 0.85, 1.6, 1.0, 4.6, 1.0, C.white);
    boxT(A, 0, 5.45, 1.5, 8.5, 0.4, 3.4, C.white);
    boxT(A, 0, 0.25, 2.9, 9, 0.35, 1.6, C.stone);
    boxT(A, 0, 0.6, 2.3, 8.4, 0.3, 1.4, C.stone);

    // 2 flag poles flanking the plaza
    for (const fx of [-14, 14]) {
      boxT(A, fx, 0.25, 26, 0.3, 10.0, 0.3, C.iron);
      q(A, [fx + 0.15, 10.0, 26.1], [fx + 2.5, 9.6, 26.1], [fx + 2.5, 8.6, 26.1], [fx + 0.15, 9.0, 26.1], 0, 0, 1, C.red);
      q(A, [fx + 0.6, 9.55, 26.16], [fx + 1.2, 9.45, 26.16], [fx + 1.2, 8.9, 26.16], [fx + 0.6, 9.0, 26.16], 0, 0, 1, C.yellow);
    }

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