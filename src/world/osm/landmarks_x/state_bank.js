// state_bank.js — BACKLOG WAVE 7 K08: "State Bank, 47-49 Ly Thai To",
// hand-built for ?map=osm. RE-ANCHORED per lead K08-rework ruling: canon
// landmark coords win over the user-text address (U01 precedent); geometry
// unchanged from the accepted pass. ANCHORS: landmarks.json places[25]
// 'Ngân hàng Nhà nước Việt Nam' (kind gov, a=2065, lv 0, ring
// x[227.0,299.1] z[763.6,816.5], n=10, bbox centre (263.1,790.1) = META
// x/z) — the SBV HQ ring; places[174] is a SECOND NHNN branch (lv 11,
// x[-2280.1,-2216.8] z[1179.5,1239.4]), NOT the target. Frontage: nearest
// NAMED street = 'Phố Lý Thường Kiệt' (streets.json cls3, 9 pts, nearest pt
// (270.6,753.5), 39.3 m NORTH of the centroid); the two roads nearer than it
// are unnamed cls7 service ways (17.6 / 29.2 m) and are not frontage.
// ry=3.1416: FRONT=+Z faces world NORTH (-Z) at that street — pad front edge
// z=774.1 sits ~20.6 m south of the street nearest point (no graze); module
// world extent x[241.1,285.1] z[774.1,806.1] lies fully inside the ring bbox;
// rear edge clears the south service way (z=807.9) by ~1.8 m. No water within
// 100 m. DISAMBIGUATION HISTORY: the first pass anchored at (424,440) off
// 'Phố Lý Thái Tổ' after an ASCII grep missed the diacritic-bearing
// landmarks.json entry (its "0 NHNN hits" claim was false — retracted);
// ly_thai_to_garden.js (233.5,149.1) is the flower garden, a different
// landmark. Local space: origin = ring bbox centre, ground y=0, FRONT=+Z
// (world north), Y up, metres.
// One vertex-coloured BufferGeometry, never throws. Structure: three-storey
// colonial cream block on a stone base with a hipped tile roof, central
// projecting bay with pediment + gold emblem, three dark entrance doors on
// steps, window rows on facade and sides, courtyard hedges, flagpole.
export const META = {
  id: 'state_bank',
  name: 'Ngân hàng Nhà nước Việt Nam',
  x: 263.1, z: 790.1, ry: 3.1416,
  width: 44, depth: 32, height: 17,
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // parcel plaza: 44 x 32 pad on the OSM block
    boxT(A, 0, 0, 0, 44, 0.25, 32, C.plaza);

    // main block: stone base + two cream storeys + cornice + hipped tile roof
    boxT(A, 0, 0.25, -4, 40.6, 3.35, 20.6, C.stone);
    boxT(A, 0, 3.6, -4, 40, 9.8, 20, C.cream);
    boxT(A, 0, 13.4, -4, 42, 0.8, 22, C.cream);
    hip(A, 0, 14.2, -4, 40, 20, 2.2, 0.55, 0.9, C.tile);

    // central projecting bay (entrance pavilion), its cornice + pediment
    boxT(A, 0, 0.25, 5, 12, 13.95, 6, C.cream);
    boxT(A, 0, 14.2, 5, 13.2, 0.6, 7.2, C.cream);
    tri(A, [-6.4, 14.8, 8.6], [6.4, 14.8, 8.6], [0, 16.5, 8.6], 0, 0, 1, C.cream);
    // gold national emblem on the bay face
    q(A, [-1.2, 10.6, 8.02], [1.2, 10.6, 8.02], [1.2, 12.6, 8.02], [-1.2, 12.6, 8.02], 0, 0, 1, C.gold);

    // entrance: stone steps + three dark doorways on the bay face
    boxT(A, 0, 0.25, 8.8, 10, 0.35, 1.6, C.stone);
    for (const dx of [-3.4, 0, 3.4])
      q(A, [dx - 1.1, 0.6, 8.01], [dx + 1.1, 0.6, 8.01], [dx + 1.1, 4.2, 8.01], [dx - 1.1, 4.2, 8.01], 0, 0, 1, C.dark);

    // facade windows: 3 rows x 6 bays (bay zone |lx|<=6 left clear)
    for (const wx of [-16, -12, -8, 8, 12, 16]) {
      q(A, [wx - 0.9, 4.8, 6.01], [wx + 0.9, 4.8, 6.01], [wx + 0.9, 7.2, 6.01], [wx - 0.9, 7.2, 6.01], 0, 0, 1, C.dark);
      q(A, [wx - 0.9, 8.0, 6.01], [wx + 0.9, 8.0, 6.01], [wx + 0.9, 10.4, 6.01], [wx - 0.9, 10.4, 6.01], 0, 0, 1, C.dark);
      q(A, [wx - 0.9, 11.0, 6.01], [wx + 0.9, 11.0, 6.01], [wx + 0.9, 13.0, 6.01], [wx - 0.9, 13.0, 6.01], 0, 0, 1, C.dark);
    }
    // side windows: 2 rows x 3 bays on each flank (lx = +-20)
    for (const sx of [-1, 1]) for (const wz of [-10, -4, 2]) {
      q(A, [sx * 20.01, 4.8, wz - 0.9], [sx * 20.01, 4.8, wz + 0.9], [sx * 20.01, 7.2, wz + 0.9], [sx * 20.01, 7.2, wz - 0.9], sx, 0, 0, C.dark);
      q(A, [sx * 20.01, 8.0, wz - 0.9], [sx * 20.01, 8.0, wz + 0.9], [sx * 20.01, 10.4, wz + 0.9], [sx * 20.01, 10.4, wz - 0.9], sx, 0, 0, C.dark);
    }

    // courtyard: two lawn hedges flanking the steps, flagpole with gold tip
    for (const sx of [-1, 1]) boxT(A, sx * 14, 0.25, 9.5, 8, 0.9, 1.4, C.lawn);
    boxT(A, 0, 0.25, 10.5, 0.3, 7, 0.3, C.stone);
    boxT(A, 0, 7.25, 10.5, 0.4, 0.5, 0.4, C.gold);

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
