// tay_ho_pagoda.js — BACKLOG STRONG S17: "Tay Ho temple" = Chùa Trấn Quốc
// (Trấn Quốc Pagoda, Đường Thanh Niên, Tây Hồ district), hand-built for
// ?map=osm. DISAMBIGUATION: OSM has no feature literally named "Chùa Tây
// Hồ"; Photon's top answer for that name is OSM 220302249
// (amenity/place_of_worship, "Chùa Trấn Quốc"), the ~1500-year-old pagoda on
// the shore of West Lake (Hồ Tây) — the famous temple of the Tây Hồ district,
// so it is built here (lead may re-route S17 if Chùa Hà was meant).
// Point lon 105.8368375 lat 21.0478837 -> world x=-1627.6 z=-2110.2 in the
// tools/osm/build.mjs equirectangular projection (origin Hoan Kiem
// 21.0288/105.8525, x=east, z=south+); point matches the east shore of West
// Lake next to the boats-test dock (-1647,-1867). OSM is point-only, so
// the 90 x 130 m compound and the 21 m five-storey tower are knowledge-based
// estimates; ry=1.57 puts the three-door gate (+Z front) toward the street
// to the east, lake behind.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: walled compound (concrete plaza + lawn patches), tam quan gate
// with tile roof, courtyard bronze burner, main hall on a stone platform with
// a hipped tile roof, five-storey square worship tower with gold spire,
// stele pavilion on 4 red columns.
export const META = {
  id: 'tay_ho_pagoda',
  name: 'Chùa Trấn Quốc',
  x: -1627.6, z: -2110.2, ry: 1.57,
  width: 90, depth: 130, height: 22,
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

    // compound: concrete plaza, two lawn flanks, ochre wall, front gate gap
    boxT(A, 0, 0, 0, 89, 0.3, 129, C.plaza);
    for (const sx of [-1, 1]) boxT(A, sx * 35, 0.3, -15, 14, 0.12, 70, C.lawn);
    boxT(A, 0, 0, -64.5, 89, 2.5, 0.6, C.wall);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 44.5, 0, 0, 0.6, 2.5, 129, C.wall);
      boxT(A, sx * 26.25, 0, 64.5, 36.5, 2.5, 0.6, C.wall);
    }

    // tam quan gate: 4 red pillars + tile roof slab with ridge
    for (const gx of [-7, -2.5, 2.5, 7]) boxT(A, gx, 0.3, 58, 0.8, 4.9, 0.8, C.red);
    boxT(A, 0, 5.2, 58, 17, 0.5, 3.4, C.tile);
    boxT(A, 0, 5.7, 58, 17.5, 0.4, 0.8, C.dark);

    // courtyard: bronze incense burner on a stone base
    boxT(A, 0, 0.3, 40, 2.6, 0.5, 2.6, C.stone);
    boxT(A, 0, 0.8, 40, 1.8, 1.0, 1.8, C.bronze);
    boxT(A, 0, 1.8, 40, 0.55, 0.7, 0.55, C.bronze);

    // main hall: stone platform, red body, dark door bays, hipped tile roof
    boxT(A, 0, 0.3, 8, 26, 1.2, 18, C.stone);
    boxT(A, 0, 1.5, 8, 21, 4.6, 13, C.red);
    for (const dx of [-6, -2, 2, 6])
      q(A, [dx - 1.3, 1.7, 14.55], [dx + 1.3, 1.7, 14.55], [dx + 1.3, 4.9, 14.55], [dx - 1.3, 4.9, 14.55], 0, 0, 1, C.dark);
    hip(A, 0, 6.1, 8, 21, 13, 3.4, 0.42, 1.6, C.tile);
    boxT(A, 0, 9.5, 8, 18, 0.5, 0.8, C.dark);

    // five-storey square worship tower, cream bodies + tile bands + gold spire
    boxT(A, 0, 0.3, -35, 11, 1.2, 11, C.stone);
    for (let i = 0; i < 5; i++) {
      const y0 = 1.5 + i * 3.4, w = 8.4 - i * 0.6;
      boxT(A, 0, y0, -35, w, 2.8, w, C.cream);
      boxT(A, 0, y0 + 2.8, -35, w + 1.3, 0.35, w + 1.3, C.tile);
    }
    boxT(A, 0, 18.65, -35, 1.2, 1.7, 1.2, C.gold);
    boxT(A, 0, 20.35, -35, 0.6, 1.2, 0.6, C.gold);

    // stele pavilion: stone base, 4 red columns, hipped roof
    boxT(A, -27, 0.3, 20, 8, 0.5, 8, C.stone);
    for (const [px, pz] of [[-30, 17], [-24, 17], [-30, 23], [-24, 23]])
      boxT(A, px, 0.8, pz, 0.7, 3.6, 0.7, C.red);
    hip(A, -27, 4.4, 20, 7.5, 7.5, 2.2, 0.2, 1.0, C.tile);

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