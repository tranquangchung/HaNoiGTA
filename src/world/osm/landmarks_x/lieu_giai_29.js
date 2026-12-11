// lieu_giai_29.js — BACKLOG WAVE 7 K22: "29 Lieu Giai", hand-built for
// ?map=osm. Task line gives an ADDRESS only, so the building TYPE comes from
// local OSM data (K09/K18 precedent). ANCHORS: streets.json 'Phố Liễu Giai'
// (names idx 84) is the corridor; its longest arm runs due north-south at
// x=-3906 (pts (-3906,0)->(-3906,-929)->...). Tile t_-8_-1 holds the tallest
// UNCOVERED distinctive ring on the whole corridor: kind=school, h=22.4,
// 7 levels, a clean rotated rectangle ~81x39 m, vertices (-3945.0,-364.4)/
// (-3866.9,-341.6)/(-3855.8,-379.3)/(-3933.9,-402.0), centroid (-3909.3,
// -370.3). The main arm x=-3906 cuts THROUGH the ring's east half, so the
// module occupies the west half only: origin (-3925,-378) = centroid of the
// west trapezoid, 38 m (local X = world north-south, along the street) x
// 24 m deep, front wall at world x=-3913 (~7 m west of the road centreline,
// ~2 m footway). ry=1.5708: FRONT=+Z faces world EAST at the street; the
// projecting entrance pavilion + steps graze the road edge (stylized overlap,
// K09/K18 precedent). Site: green grass/forest patches 0-30 m NORTH of the
// ring (x[-3967,-3822] z[-500,-395]); no water within 80 m; nearest existing
// landmark module = lotte_center (-4145.2,-373.9, footprint 120.3x87 over
// its own ring) 236 m WEST — that Lotte zone (podium ring + h=48 tower ring)
// is deliberately avoided. EXISTS: 0 'lieu giai' in landmarks.js/landmarks2.
// js/landmarks_x/index.js, no lieu|giai module file; landmarks.json holds 6
// name strings and ZERO ring entries; keangnam_landmark_72 is 1.9 km away.
// Local space: origin = module centre, ground y=0, FRONT=+Z (world east),
// Y up, metres. One vertex-coloured BufferGeometry, never throws. Structure:
// seven-storey school — stone ground floor, six cream storeys with dark
// window rows on three faces, heavy cornice + parapet (top 22.4 = OSM h),
// projecting two-storey entrance pavilion with sign band + flag pole, roof
// stair box, entrance steps and two lawn hedges.
export const META = {
  id: 'lieu_giai_29',
  name: 'Số 29 Phố Liễu Giai',
  x: -3925, z: -378, ry: 1.5708,
  width: 38, depth: 28, height: 22.4,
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

    // parcel pad 40 x 28 (building 38 x 24 + front yard strip)
    boxT(A, 0, 0, 0, 40, 0.25, 28, C.plaza);

    // main block: stone ground floor (y0.25..3.85) + six cream storeys
    // (y3.85..21.4) + cornice/parapet band (y21.4..22.4 = OSM h)
    boxT(A, 0, 0.25, 0, 38, 3.6, 24, C.stone);
    boxT(A, 0, 3.85, 0, 38, 17.55, 24, C.cream);
    boxT(A, 0, 21.4, 0, 39, 1.0, 25, C.stone);
    // roof stair box (top stays <= 22.4)
    boxT(A, 0, 21.4, -6, 6, 1.0, 4, C.dark);

    // projecting two-storey entrance pavilion (front wall z=12, pavilion
    // z 11.5..14) + cap + sign band + dark door + shallow steps
    boxT(A, 0, 0.25, 12.75, 9, 7.75, 2.5, C.cream);
    boxT(A, 0, 8.0, 12.75, 10, 0.5, 3.0, C.stone);
    q(A, [-2, 0.6, 14.01], [2, 0.6, 14.01], [2, 4.6, 14.01], [-2, 4.6, 14.01], 0, 0, 1, C.dark);
    q(A, [-3.5, 5.4, 14.02], [3.5, 5.4, 14.02], [3.5, 6.6, 14.02], [-3.5, 6.6, 14.02], 0, 0, 1, C.sign);
    boxT(A, 0, 0.25, 14.3, 6, 0.3, 0.6, C.stone);
    // flag pole + red flag on the front yard corner (local +X = world north)
    boxT(A, 12, 0.25, 13.2, 0.4, 9.0, 0.4, C.stone);
    q(A, [12.2, 7.6, 13.2], [13.6, 7.6, 13.2], [13.6, 8.5, 13.2], [12.2, 8.5, 13.2], 0, 0, 1, C.red);

    // upper-floor window rows (6 storeys, y 4.7 + i*2.9 .. +1.9):
    // front 6 bays (pavilion zone skipped), flanks 5 bays, rear 4 bays
    for (let i = 0; i < 6; i++) {
      const yA = 4.7 + i * 2.9, yB = yA + 1.9;
      for (const wx of [-15, -11, -7, 7, 11, 15])
        q(A, [wx - 0.9, yA, 12.01], [wx + 0.9, yA, 12.01], [wx + 0.9, yB, 12.01], [wx - 0.9, yB, 12.01], 0, 0, 1, C.dark);
      for (const sx of [-1, 1]) for (const wz of [-8, -4, 0, 4, 8])
        q(A, [sx * 19.01, yA, wz - 0.9], [sx * 19.01, yA, wz + 0.9], [sx * 19.01, yB, wz + 0.9], [sx * 19.01, yB, wz - 0.9], sx, 0, 0, C.dark);
      for (const wx of [-13.5, -4.5, 4.5, 13.5])
        q(A, [wx - 0.9, yA, -12.01], [wx + 0.9, yA, -12.01], [wx + 0.9, yB, -12.01], [wx - 0.9, yB, -12.01], 0, 0, -1, C.dark);
    }
    // ground-floor window band: front 6 + flanks 4 each + rear 4
    for (const wx of [-15, -11, -7, 7, 11, 15])
      q(A, [wx - 0.9, 1.3, 12.01], [wx + 0.9, 1.3, 12.01], [wx + 0.9, 3.3, 12.01], [wx - 0.9, 3.3, 12.01], 0, 0, 1, C.dark);
    for (const sx of [-1, 1]) for (const wz of [-8, -3, 2, 7])
      q(A, [sx * 19.01, 1.3, wz - 0.9], [sx * 19.01, 1.3, wz + 0.9], [sx * 19.01, 3.3, wz + 0.9], [sx * 19.01, 3.3, wz - 0.9], sx, 0, 0, C.dark);
    for (const wx of [-13.5, -4.5, 4.5, 13.5])
      q(A, [wx - 0.9, 1.3, -12.01], [wx + 0.9, 1.3, -12.01], [wx + 0.9, 3.3, -12.01], [wx - 0.9, 3.3, -12.01], 0, 0, -1, C.dark);

    // front yard: two lawn hedges flanking the pavilion
    for (const sx of [-1, 1]) boxT(A, sx * 12, 0.25, 13, 8, 0.9, 1.4, C.lawn);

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
