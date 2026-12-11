// ly_thuong_kiet_48.js — BACKLOG WAVE 7 K16: "48 Ly Thuong Kiet", hand-built
// for ?map=osm. Task line gives an ADDRESS only; TYPE from local OSM data.
// ANCHORS (number interpolation, all decoded /2 from streets.json): corridor
// = road 9122 'Pho Ly Thuong Kiet' cls3 1798 m (576.5,845.5)->(-1140.5,316).
// Number anchors: TNGo bike-share POIs "So 19" (352.6,793.8) arc 230,
// "So 32" (-36.4,648.5) arc 645, "So 44B" (-454.6,514.5) arc 1084; alley
// junctions on the corridor (d<1 m): "Ngo 26" arc 537, "Ngo 39" arc 694,
// "Ngo 91B" arc 1760. Between 44B and 91B the density is ~14.5 m/number
// (676 m / 46.5 numbers) and the frontage census confirms a dense row of
// 3-5 storey blocks (arcs 1106/1123/1131/1144, spacings 10-20 m). Prediction
// for 48: 1084 + 3.5*14.5 = arc 1135; tile t_-2_1 buildings[49] (kind blk,
// h=16, 5 levels, ring centroid -520.8,529.1, front edge 14.9 m along the
// street, depth 9.0 m) sits at arc 1144, 2 m from the prediction — chosen.
// Front edge c1(-525.5,521.8)->c2(-512.1,528.3), outward normal (0.436,-0.900)
// -> ry = atan2(0.436,-0.900) = 2.69 turns the +Z front to the street.
// Site: nearest water 367 m, nearest green 410 m, MAP LIMIT inside.
// EXISTS check: 0 'Ly Thuong Kiet'/'48' mentions in landmarks.json (260
// places), landmarks.js, landmarks2.js, landmarks_x (34 files) incl. index.js;
// nearest landmarks_x META = quan_su_pagoda 220 m (>200 m clearance).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: five-storey
// French-colonial shophouse matching the OSM ring scale — stone shopfront
// base, ochre plaster storeys, dark shop glass + red signboard band, entrance
// pavilion with steps, floor-2 balcony with railing, shutter-dark window rows,
// cornice + parapet cap (flat roof, height 16 = OSM h).
export const META = {
  id: 'ly_thuong_kiet_48',
  name: 'Số 48 Phố Lý Thường Kiệt',
  x: -521, z: 529, ry: 2.69,
  width: 15, depth: 9, height: 16,
};

// world-space footprint ring (tile t_-2_1 buildings[49]) for collider/HIDE use
export const FOOTPRINT_WORLD = [
  [-525.5, 521.8], [-512.1, 528.3], [-516.1, 536.4], [-529.5, 530], [-525.5, 521.8],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], stone: [0.60, 0.58, 0.54], ochre: [0.80, 0.66, 0.38],
  cream: [0.85, 0.82, 0.74], dark: [0.13, 0.10, 0.09], wood: [0.42, 0.26, 0.15],
  red: [0.55, 0.16, 0.12], gold: [0.80, 0.65, 0.25],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const FZ = 4.3; // front face local z (depth 8.6 main mass)

    // parcel slab + main mass: stone shopfront base, ochre storeys, cornice, parapet
    boxT(A, 0, 0, 0, 15.4, 0.15, 9.4, C.plaza);
    boxT(A, 0, 0.15, 0, 14.6, 3.6, 8.6, C.stone);
    boxT(A, 0, 3.75, 0, 14.6, 11.25, 8.6, C.ochre);
    boxT(A, 0, 15.0, 0, 15.2, 0.45, 9.2, C.cream);
    boxT(A, 0, 15.45, 0, 14.8, 0.55, 8.8, C.ochre);

    // entrance pavilion projecting from the facade + cap
    boxT(A, 0, 0.15, FZ + 0.3, 4.6, 14.85, 1.2, C.ochre);
    boxT(A, 0, 15.0, FZ + 0.35, 5.2, 0.45, 1.7, C.cream);
    // tall dark door on the pavilion face (lz = FZ+0.9) + steps
    q(A, [-1.2, 0.45, FZ + 0.91], [1.2, 0.45, FZ + 0.91], [1.2, 3.45, FZ + 0.91], [-1.2, 3.45, FZ + 0.91], 0, 0, 1, C.dark);
    q(A, [-1.2, 3.45, FZ + 0.91], [1.2, 3.45, FZ + 0.91], [1.2, 4.25, FZ + 0.91], [-1.2, 4.25, FZ + 0.91], 0, 0, 1, C.wood);
    boxT(A, 0, 0.15, FZ + 1.4, 3.4, 0.3, 1.0, C.stone);

    // red signboard band over the shopfronts + gold stripe
    boxT(A, 0, 3.95, FZ + 0.1, 10.5, 1.0, 0.22, C.red);
    boxT(A, 0, 3.82, FZ + 0.1, 10.7, 0.13, 0.26, C.gold);

    // shop glass: two bays flanking the pavilion on the facade
    for (const wx of [-4.6, 4.6])
      q(A, [wx - 1.5, 0.75, FZ + 0.01], [wx + 1.5, 0.75, FZ + 0.01], [wx + 1.5, 3.45, FZ + 0.01], [wx - 1.5, 3.45, FZ + 0.01], 0, 0, 1, C.dark);
    // ground-floor windows on both flanks (lx = +-7.31)
    for (const sx of [-1, 1]) for (const wz of [-2.0, 1.6])
      q(A, [sx * 7.31, 0.9, wz - 1.0], [sx * 7.31, 0.9, wz + 1.0], [sx * 7.31, 3.3, wz + 1.0], [sx * 7.31, 3.3, wz - 1.0], sx, 0, 0, C.dark);

    // upper window rows (floors 2-5): facade bays outside the pavilion
    const rows = [4.7, 7.5, 10.3, 13.1];
    for (const wy of rows) for (const wx of [-5.2, 5.2]) {
      q(A, [wx - 0.85, wy, FZ + 0.01], [wx + 0.85, wy, FZ + 0.01], [wx + 0.85, wy + 1.9, FZ + 0.01], [wx - 0.85, wy + 1.9, FZ + 0.01], 0, 0, 1, C.dark);
      q(A, [wx - 1.35, wy, FZ + 0.01], [wx - 0.95, wy, FZ + 0.01], [wx - 0.95, wy + 1.9, FZ + 0.01], [wx - 1.35, wy + 1.9, FZ + 0.01], 0, 0, 1, C.wood);
      q(A, [wx + 0.95, wy, FZ + 0.01], [wx + 1.35, wy, FZ + 0.01], [wx + 1.35, wy + 1.9, FZ + 0.01], [wx + 0.95, wy + 1.9, FZ + 0.01], 0, 0, 1, C.wood);
    }
    // pavilion windows: one column, three rows
    for (const wy of [5.1, 7.9, 10.7])
      q(A, [-0.8, wy, FZ + 0.91], [0.8, wy, FZ + 0.91], [0.8, wy + 1.9, FZ + 0.91], [-0.8, wy + 1.9, FZ + 0.91], 0, 0, 1, C.dark);
    // flank windows: 4 rows x 2 bays each side; rear: 4 rows x 3 bays
    for (const wy of rows) {
      for (const sx of [-1, 1]) for (const wz of [-2.0, 1.6])
        q(A, [sx * 7.31, wy, wz - 0.75], [sx * 7.31, wy, wz + 0.75], [sx * 7.31, wy + 1.9, wz + 0.75], [sx * 7.31, wy + 1.9, wz - 0.75], sx, 0, 0, C.dark);
      for (const wx of [-4.2, 0, 4.2])
        q(A, [wx - 0.75, wy, -FZ - 0.01], [wx + 0.75, wy, -FZ - 0.01], [wx + 0.75, wy + 1.9, -FZ - 0.01], [wx - 0.75, wy + 1.9, -FZ - 0.01], 0, 0, -1, C.dark);
    }

    // floor-2 balcony over the shopfronts: slab + rails + 5 posts
    boxT(A, 0, 4.42, FZ + 0.5, 12.6, 0.2, 1.0, C.stone);
    boxT(A, 0, 5.35, FZ + 0.95, 12.6, 0.12, 0.1, C.dark);
    boxT(A, 0, 4.62, FZ + 0.95, 12.6, 0.1, 0.1, C.dark);
    for (const px of [-6.2, -3.1, 0, 3.1, 6.2]) boxT(A, px, 4.62, FZ + 0.95, 0.1, 0.85, 0.1, C.dark);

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
