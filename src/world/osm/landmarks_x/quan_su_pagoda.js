// quan_su_pagoda.js — BACKLOG STRONG S11: Chùa Quán Sứ (Quán Sứ Pagoda,
// headquarters of the Vietnam Buddhist Sangha), hand-built for ?map=osm.
// Real OSM 704134588 (amenity/place_of_worship, 73 Phố Quán Sứ): Photon
// gives only a point, lon 105.8454189 lat 21.0244671 -> world x=-735.8
// z=479.1 in the tools/osm/build.mjs equirectangular projection (origin Hoan
// Kiem 21.0288/105.8525, x=east, z=south+). OSM maps it point-only (no
// building extent), so the 55 x 85 m walled compound and the 19 m five-storey
// worship tower are knowledge-based estimates typical of an Old-Quarter
// temple block; ry=pi puts the front gate toward the street to the north.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: ochre perimeter wall with north gate (2 pillars + tile gable),
// front courtyard with bronze incense burner + stone lion plinths, main hall
// on a stone platform (red lacquer body, 3 dark door bays, tile gable roof),
// flanking single-storey side buildings, rear five-storey square tower with
// tile roof bands and a bronze finial.
export const META = {
  id: 'quan_su_pagoda',
  name: 'Chùa Quán Sứ',
  x: -735.8, z: 479.1, ry: 3.14,
  width: 55, depth: 85, height: 19,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wall: [0.72, 0.64, 0.45], tile: [0.26, 0.29, 0.27], ridge: [0.20, 0.22, 0.21],
  red: [0.55, 0.16, 0.12], wood: [0.35, 0.22, 0.14], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], bronze: [0.45, 0.36, 0.20], gold: [0.80, 0.65, 0.25],
  dark: [0.15, 0.10, 0.08], white: [0.84, 0.82, 0.77],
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // ochre perimeter wall (compound 55 x 85), gate opening 7 m wide on +Z
    boxT(A, 0, 0, -42.2, 55, 3.0, 0.6, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 27.2, 0, 0, 0.6, 3.0, 85, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 15.5, 0, 42.2, 24, 3.0, 0.6, C.wall);

    // north gate: 2 red pillars, lintel, tile gable roof
    for (const sx of [-1, 1]) boxT(A, sx * 2.6, 0, 41, 0.7, 4.2, 0.7, C.red);
    boxT(A, 0, 3.6, 41, 6.0, 0.5, 0.5, C.wood);
    gable(A, 0, 4.2, 41, 7.0, 1.6, 1.0, 0.7, C.tile, C.red);

    // courtyard: bronze incense burner + 2 stone lion plinths
    boxT(A, 0, 0, 24, 2.2, 0.5, 2.2, C.stone);
    boxT(A, 0, 0.5, 24, 1.6, 0.9, 1.6, C.bronze);
    boxT(A, 0, 1.4, 24, 0.5, 0.6, 0.5, C.bronze);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 4.5, 0, 40, 1.0, 1.2, 1.0, C.stone);
      boxT(A, sx * 4.5, 1.2, 40, 0.7, 0.8, 0.7, C.stone);
    }

    // main hall on a stone platform: red body, 3 dark door bays, tile roof
    boxT(A, 0, 0, -5, 26, 1.2, 18, C.stone);
    boxT(A, 0, 1.2, -5, 20, 4.5, 13, C.red);
    for (const dx of [-3.5, 0, 3.5])
      q(A, [dx - 1.4, 1.4, 1.55], [dx + 1.4, 1.4, 1.55], [dx + 1.4, 4.4, 1.55], [dx - 1.4, 4.4, 1.55], 0, 0, 1, C.dark);
    gable(A, 0, 5.7, -5, 20, 13, 2.8, 1.8, C.tile, C.wood);
    boxT(A, 0, 8.5, -5, 21.5, 0.5, 0.7, C.ridge);

    // flanking single-storey side buildings (white wall + tile roof cap)
    for (const sx of [-1, 1]) {
      boxT(A, sx * 20.5, 0, 8, 9, 3.2, 26, C.white);
      boxT(A, sx * 20.5, 3.2, 8, 10, 0.4, 27, C.tile);
    }

    // rear five-storey square worship tower: cream bodies, tile roof bands,
    // bronze finial (top y = 18.75 <= META.height 19)
    boxT(A, 0, 0, -30, 10, 1.0, 10, C.stone);
    for (let i = 0; i < 5; i++) {
      const y0 = 1.0 + i * 3.2, w = 7.0 - i * 0.5;
      boxT(A, 0, y0, -30, w, 2.6, w, C.cream);
      boxT(A, 0, y0 + 2.6, -30, w + 1.2, 0.35, w + 1.2, C.tile);
    }
    boxT(A, 0, 16.75, -30, 1.0, 1.4, 1.0, C.gold);
    boxT(A, 0, 18.15, -30, 0.6, 0.6, 0.6, C.bronze);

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