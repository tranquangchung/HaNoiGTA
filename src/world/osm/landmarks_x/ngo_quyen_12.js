// ngo_quyen_12.js — BACKLOG WAVE 7 K09: "12 Ngo Quyen", hand-built for
// ?map=osm. The task line gives an ADDRESS only, so the building TYPE comes
// from local OSM data. ANCHORS: streets.json 'Pho Ngo Quyen' (names idx
// 1775) = cls3 street (359,0)->(359,146.5)->(337,229)->(249,519)->(185.5,
// 727.5)->(75,1065.5) plus a cls4 alley branch at the south end; tile t_0_1
// has exactly ONE kind=government building ring on the whole corridor:
// centroid (78.3,934.9), ~1185 m2, h=12.8, 4 levels, vertices x[58,105.1]
// z[908.2,946.5] (a second, smaller government ring at (137.8,978.4) is
// 63 m NE). The landmark sits on that main block: the mass is placed EAST
// of the street line x=75 (front face x=78.5, ry=-1.57 turns +Z to world
// WEST, toward the street); the OSM ring itself straddles the road, so the
// plaza/footway grazing the centreline is a stylized overlap (K03/K08
// precedent). Site: no water in the tile, no green within 250 m; nearest
// distinctive POIs = The Bookshelf library/books (74,842.9) ~90 m S.
// DISAMBIGUATION (EXISTS check): 0 'ngo quyen' mentions in landmarks.json
// (35 named items) and no ngo/quyen module in landmarks.js/landmarks2.js/
// landmarks_x; ly_thai_to_garden and state_bank are different landmarks.
// Local space: origin = block centre, ground y=0, FRONT=+Z (world west),
// Y up, metres. One vertex-coloured BufferGeometry, never throws.
// Structure: four-storey colonial office — stone ground floor, three cream
// storeys, heavy cornice + parapet cap, projecting central entrance pavilion
// with pediment, dark window rows, steps and courtyard hedges. Flat-roof
// office block (no hip) to read differently from the K08 bank.
export const META = {
  id: 'ngo_quyen_12',
  name: 'Số 12 Phố Ngô Quyền',
  x: 92, z: 927, ry: -1.57,
  width: 40, depth: 33, height: 16,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], wall: [0.72, 0.64, 0.45],
  tile: [0.26, 0.29, 0.27], red: [0.55, 0.16, 0.12], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], gold: [0.80, 0.65, 0.25], bronze: [0.45, 0.36, 0.20],
  dark: [0.15, 0.10, 0.08], wood: [0.35, 0.22, 0.14],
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

    // parcel plaza (front edge meets the street footway)
    boxT(A, 0, 0, 0, 40, 0.25, 33, C.plaza);

    // main block: stone ground floor + three cream storeys + cornice + cap
    boxT(A, 0, 0.25, 0, 38, 3.75, 27, C.stone);
    boxT(A, 0, 4.0, 0, 38, 8.8, 27, C.cream);
    boxT(A, 0, 12.8, 0, 39.6, 0.7, 28.6, C.cream);
    boxT(A, 0, 13.5, 0, 38.4, 0.6, 27.4, C.stone);

    // projecting central entrance pavilion, cap + pediment (above cornice)
    boxT(A, 0, 0.25, 12.5, 10, 13.55, 6, C.cream);
    boxT(A, 0, 13.8, 12.5, 11, 0.5, 7, C.stone);
    tri(A, [-5, 14.3, 15.51], [5, 14.3, 15.51], [0, 15.9, 15.51], 0, 0, 1, C.cream);

    // entrance: tall dark door + steps on the pavilion face (lz=15.5)
    q(A, [-1.4, 0.6, 15.51], [1.4, 0.6, 15.51], [1.4, 4.4, 15.51], [-1.4, 4.4, 15.51], 0, 0, 1, C.dark);
    boxT(A, 0, 0.25, 16.2, 6, 0.35, 1.4, C.stone);

    // facade windows: ground-floor row + three upper rows x 6 bays
    for (const wx of [-16, -12, -8, 8, 12, 16]) {
      q(A, [wx - 0.8, 1.2, 13.51], [wx + 0.8, 1.2, 13.51], [wx + 0.8, 3.4, 13.51], [wx - 0.8, 3.4, 13.51], 0, 0, 1, C.dark);
      q(A, [wx - 0.9, 5.0, 13.51], [wx + 0.9, 5.0, 13.51], [wx + 0.9, 7.4, 13.51], [wx - 0.9, 7.4, 13.51], 0, 0, 1, C.dark);
      q(A, [wx - 0.9, 8.0, 13.51], [wx + 0.9, 8.0, 13.51], [wx + 0.9, 10.4, 13.51], [wx - 0.9, 10.4, 13.51], 0, 0, 1, C.dark);
      q(A, [wx - 0.8, 10.9, 13.51], [wx + 0.8, 10.9, 13.51], [wx + 0.8, 12.6, 13.51], [wx - 0.8, 12.6, 13.51], 0, 0, 1, C.dark);
    }
    // pavilion windows: 2 x 2 on its face
    for (const wx of [-2.6, 2.6]) for (const wy of [5.0, 8.0])
      q(A, [wx - 0.8, wy, 15.51], [wx + 0.8, wy, 15.51], [wx + 0.8, wy + 2.4, 15.51], [wx - 0.8, wy + 2.4, 15.51], 0, 0, 1, C.dark);

    // side windows: 2 rows x 4 bays on each flank (lx = +-19)
    for (const sx of [-1, 1]) for (const wz of [-10, -4, 2, 8])
      for (const wy of [5.0, 8.0])
        q(A, [sx * 19.01, wy, wz - 0.9], [sx * 19.01, wy, wz + 0.9], [sx * 19.01, wy + 2.4, wz + 0.9], [sx * 19.01, wy + 2.4, wz - 0.9], sx, 0, 0, C.dark);

    // courtyard: two lawn hedges flanking the entrance steps
    for (const sx of [-1, 1]) boxT(A, sx * 14, 0.25, 13, 6, 0.9, 1.2, C.lawn);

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
