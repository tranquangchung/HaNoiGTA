// thuy_khue_10.js — BACKLOG WAVE 7 K18: "10 Thuy Khue", hand-built for
// ?map=osm. Task line gives an ADDRESS only, so the building TYPE comes from
// local OSM data (K09 precedent). ANCHORS: streets.json 'Đường Thụy Khuê'
// (names idx 846, cls2) is the corridor, 106 pts (-1730,0)->(-4788,-2200);
// at the chosen site it runs due east-west (segment (-2679.5,-1387.5)->
// (-2712,-1387.5), 11.5-13.5 m NORTH of the parcel). Tile t_-6_-3 holds the
// single tallest + largest distinctive ring on the whole 3 km corridor:
// kind=apartments, h=67.2, 21 levels, a 36x36 m SQUARE ROTATED ~30 deg,
// centroid (-2719.2,-1376.0), vertices (-2725.7,-1400.6)/(-2743.9,-1369.3)/
// (-2712.6,-1351.5)/(-2694.5,-1382.7). POIs inside the ring: 'MB' [bank]
// (-2700,-1384) + 'MB CRM' [atm] (-2716,-1393) -> ground-floor bank
// storefront. Site: lake 93 m N (bbox x[-2759,-2505] z[-1500,-1469]), no
// water on the parcel; parallel service w4 + footway w1.8 between street and
// lake; WinMart+/WinMart 68-83 m E; zero landmarks.json rings within 200 m.
// ry=2.6151: local +X aligned with the OSM north-face edge (-0.865,-0.497),
// FRONT=+Z faces NNE (0.503,-0.866) at the street; the pad therefore covers
// the rotated OSM square exactly. The OSM ring itself reaches 13 m past the
// road centreline, so the podium front grazing the road corner is a
// stylized overlap (K03/K08/K09 precedent). DISAMBIGUATION (EXISTS): 0
// 'thuy khue' mentions in landmarks.js/landmarks2.js/landmarks_x/index.js,
// no thuy|khue module file; the single 'khue' hit in landmarks.json is
// 'khuevancac' (ring-only, ~1 km NE) — a different landmark. Local space:
// origin = ring centroid, ground y=0, FRONT=+Z (world NNE), Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: 21-storey
// apartment tower — stone podium with glass bank storefront + blue sign,
// cream tower with 19 glass ribbon bands, corner fins, roof parapet +
// mechanical box, entrance steps + canopy + lawn hedges.
export const META = {
  id: 'thuy_khue_10',
  name: 'Số 10 Phố Thụy Khuê',
  x: -2719.2, z: -1376.0, ry: 2.6151,
  width: 36, depth: 36, height: 67.2,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], wall: [0.72, 0.64, 0.45],
  tile: [0.26, 0.29, 0.27], red: [0.55, 0.16, 0.12], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], gold: [0.80, 0.65, 0.25], bronze: [0.45, 0.36, 0.20],
  dark: [0.15, 0.10, 0.08], wood: [0.35, 0.22, 0.14],
  glass: [0.18, 0.28, 0.36], sign: [0.16, 0.32, 0.58],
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // parcel pad: 36 x 36 (covers the rotated OSM square exactly)
    boxT(A, 0, 0, 0, 36, 0.25, 36, C.plaza);

    // podium: two commercial storeys (h 6.4) + stone cornice ring
    boxT(A, 0, 0.25, 0, 32, 6.15, 32, C.wall);
    boxT(A, 0, 6.4, 0, 33.2, 0.45, 33.2, C.stone);

    // ground floor front (lz=16): glass bank storefront + door + sign band
    q(A, [-14, 1.0, 16.01], [-4, 1.0, 16.01], [-4, 4.4, 16.01], [-14, 4.4, 16.01], 0, 0, 1, C.glass);
    q(A, [4, 1.0, 16.01], [14, 1.0, 16.01], [14, 4.4, 16.01], [4, 4.4, 16.01], 0, 0, 1, C.glass);
    q(A, [-2.2, 0.6, 16.01], [2.2, 0.6, 16.01], [2.2, 4.2, 16.01], [-2.2, 4.2, 16.01], 0, 0, 1, C.dark);
    q(A, [-7, 4.9, 16.02], [7, 4.9, 16.02], [7, 6.0, 16.02], [-7, 6.0, 16.02], 0, 0, 1, C.sign);
    // podium level-2 glass bands on the flanks + rear
    for (const sx of [-1, 1])
      q(A, [sx * 16.01, 3.8, -13], [sx * 16.01, 3.8, 13], [sx * 16.01, 5.6, 13], [sx * 16.01, 5.6, -13], sx, 0, 0, C.glass);
    q(A, [-13, 3.8, -16.01], [13, 3.8, -16.01], [13, 5.6, -16.01], [-13, 5.6, -16.01], 0, 0, -1, C.glass);

    // entrance: steps, canopy, two lawn hedges flanking
    boxT(A, 0, 0.25, 16.9, 6, 0.3, 1.8, C.stone);
    boxT(A, 0, 4.4, 17.0, 7, 0.35, 2.2, C.stone);
    for (const sx of [-1, 1]) boxT(A, sx * 9, 0.25, 16.8, 4.5, 0.8, 1.2, C.lawn);

    // tower: 19 storeys cream (y 6.4..66.2) with glass ribbon bands,
    // one band per storey on all four faces (26 x 26 plan, half 13)
    boxT(A, 0, 6.4, 0, 26, 59.8, 26, C.cream);
    for (let i = 0; i < 19; i++) {
      const y0 = 6.4 + i * 3.1579, yA = y0 + 0.9, yB = y0 + 2.3;
      q(A, [-11, yA, 13.01], [11, yA, 13.01], [11, yB, 13.01], [-11, yB, 13.01], 0, 0, 1, C.glass);
      q(A, [13.01, yA, -11], [13.01, yA, 11], [13.01, yB, 11], [13.01, yB, -11], 1, 0, 0, C.glass);
      q(A, [-13.01, yA, -11], [-13.01, yA, 11], [-13.01, yB, 11], [-13.01, yB, -11], -1, 0, 0, C.glass);
      q(A, [-11, yA, -13.01], [11, yA, -13.01], [11, yB, -13.01], [-11, yB, -13.01], 0, 0, -1, C.glass);
    }

    // corner fins + roof parapet + mechanical box (top 67.2 = OSM h)
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      boxT(A, sx * 12.6, 6.4, sz * 12.6, 1.2, 59.8, 1.2, C.wall);
    boxT(A, 0, 66.2, 12.85, 26.6, 1.0, 0.5, C.cream);
    boxT(A, 0, 66.2, -12.85, 26.6, 1.0, 0.5, C.cream);
    boxT(A, 12.85, 66.2, 0, 0.5, 1.0, 26.6, C.cream);
    boxT(A, -12.85, 66.2, 0, 0.5, 1.0, 26.6, C.cream);
    boxT(A, 0, 66.2, -3, 14, 0.9, 9, C.dark);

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
