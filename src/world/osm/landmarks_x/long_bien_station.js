// long_bien_station.js — WAVE 7 K14: Ga Long Biên (Long Bien railway station),
// hand-built for ?map=osm. ANCHOR (local data only, per WAVE 7): streets.json
// marks entry ['Ga Long Biên', 'Long Bien Station', 'train', -254.5, -1222.5,
// 1] — 1.0 m from tile t_-1_-3 buildings[25] (kind 'train_station', h 12.8,
// centroid (-254.0, -1222.3), ring 44.1 x 20.1 m, long axis along the rail).
// Rail (tile r. rail chain): (-441.1,-1157.1)->(-224.9,-1246.7) dir (0.920,
// -0.381) = -22.5 deg, passes ~12 m S of the building; the station footway +
// steps ((-240.4,-1236.2)->(-233.7,-1220.6), steps (-238.7,-1231.8)->(-236.7,
// -1232.6)) meet the building at its ENE end on the rail side (local +19.8,
// -2.9). Primary road (-269.2,-1314.3)->(-234.9,-1283.1)->(-192,-1240)->(-157.9,
// -1205.1) runs SE of the forecourt. ry = +0.393 turns local +X onto the rail
// direction ENE AND local +Z (FRONT) NNE, away from the tracks: canopy side =
// -Z (rail), entrance porch at the +X (ENE) gable end aligned with the
// footway/steps, main door + signboard on the +Z forecourt facade. NOT EXISTS
// (checked 2026-12-11): landmarks.json items+places 0 hits 'long'/'bien';
// landmarks_x 34 files, no long_bien id (only ham_long_church.js contains
// 'long'); ENTRIES has no long_bien_station; nearest landmarks_x 357 m
// (o_quan_chuong) — clear. Centre (-254.5,-1222.5) inside the MAP LIMIT
// (x -4935..1818, z -5108..2079). Layout knowledge-based (French-colonial
// single-storey station: ochre plaster, slate gable roof, cream trim, platform
// canopy on posts) — OSM carries no floor plan, cited like kim_lien_pagoda.
// Local space: origin = mark, ground y=0, FRONT=+Z (forecourt), Y up, metres.
// NOTE for the registry integrator (vincom/K04 precedent): tile t_-1_-3
// buildings[25] (train_station stand-in) sits under this model — it must be
// suppressed (iconHide-style) or the two z-fight. FOOTPRINT_WORLD below is
// the rotated META rect for wiring.
export const META = {
  id: 'long_bien_station',
  name: 'Ga Long Biên',
  x: -254.5, z: -1222.5, ry: 0.393,
  width: 44, depth: 19, height: 9.6,
};
export const FOOTPRINT_WORLD = [
  [-278.5, -1222.9], [-237.8, -1239.7], [-230.5, -1222.1], [-271.2, -1205.3],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wallY: [0.78, 0.68, 0.42], wallYd: [0.62, 0.52, 0.32], trim: [0.87, 0.84, 0.75],
  roof: [0.24, 0.26, 0.29], roofDk: [0.16, 0.18, 0.20], conc: [0.66, 0.65, 0.61],
  stone: [0.60, 0.58, 0.54], stoneDk: [0.46, 0.44, 0.41], dark: [0.12, 0.12, 0.13],
  glass: [0.14, 0.17, 0.21], wood: [0.44, 0.29, 0.18], iron: [0.22, 0.23, 0.24],
  lamp: [0.95, 0.86, 0.56], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  trunk: [0.35, 0.26, 0.18],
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
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// gable roof, ridge along X: eave rect w x d at y, ridge h above; gable-end
// triangles at cx +/- gx (default = roof edge; null gableC = open ends),
// optional ridge cap. Unit normals on the slopes.
function gableT(A, w, d, h, cx, y, cz, c, gableC, ridgeC, gx) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, ay = y + h;
  const L = Math.hypot(d / 2, h), ny = (d / 2) / L, nz = h / L;
  q(A, [x0, y, z1], [x1, y, z1], [x1, ay, cz], [x0, ay, cz], 0, ny, nz, c);    // +Z slope
  q(A, [x1, y, z0], [x0, y, z0], [x0, ay, cz], [x1, ay, cz], 0, ny, -nz, c);   // -Z slope
  if (gableC) {
    const g = gx == null ? w / 2 : gx;
    tri(A, [cx + g, y, z0], [cx + g, y, z1], [cx + g, ay, cz], 1, 0, 0, gableC);
    tri(A, [cx - g, y, z1], [cx - g, y, z0], [cx - g, ay, cz], -1, 0, 0, gableC);
  }
  if (ridgeC) boxT(A, cx, ay - 0.12, cz, w + 0.08, 0.24, 0.3, ridgeC);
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
    // ---- ground slab (forecourt side + platform apron) ----
    boxT(A, 0, 0, -0.25, 42, 0.1, 18, C.conc);
    // ---- main station building: stone plinth, ochre walls, cream trim ----
    boxT(A, 0, 0, 1.0, 29, 0.35, 11.5, C.stone);                       // plinth
    boxT(A, 0, 0.35, 1.0, 28, 5.6, 10.5, C.wallY);                     // walls
    for (const s of [-1, 1])                                           // corner pilasters
      boxT(A, s * 13.5, 0.35, 6.31, 0.5, 5.6, 0.18, C.trim);
    boxT(A, 0, 5.95, 1.0, 28.6, 0.32, 11.1, C.trim);                   // cornice
    gableT(A, 29.6, 11.9, 2.9, 0, 6.27, 1.0, C.roof, C.wallY, C.roofDk, 14);
    // ---- front facade (+Z): door, transom, 4 windows, name board ----
    boxT(A, 0, 0.35, 6.29, 3.4, 3.5, 0.06, C.trim);                    // door surround
    boxT(A, 0, 0.35, 6.33, 2.4, 3.0, 0.1, C.dark);                     // double door
    boxT(A, 0, 2.75, 6.39, 2.4, 0.14, 0.12, C.trim);                   // transom bar
    for (const s of [-1, 1]) for (const dx of [4.6, 9.0]) {            // tall windows
      const x = s * dx;
      boxT(A, x, 1.7, 6.29, 1.5, 2.2, 0.06, C.trim);
      boxT(A, x, 1.9, 6.32, 1.2, 1.8, 0.08, C.glass);
      boxT(A, x, 1.58, 6.31, 1.7, 0.12, 0.14, C.trim);                 // sill
    }
    boxT(A, 0, 4.15, 6.30, 7.5, 1.4, 0.06, C.trim);                    // name board frame
    boxT(A, 0, 4.35, 6.36, 7.1, 1.0, 0.1, C.dark);                     // name board
    // ---- ENE end porch (footway/steps side) + side door ----
    boxT(A, 16.2, 0, -2.9, 4, 0.3, 4.4, C.stoneDk);                    // porch slab
    for (const s of [-1, 1])
      boxT(A, 17.8, 0.3, -2.9 + s * 1.7, 0.24, 3.4, 0.24, C.iron);     // posts
    gableT(A, 4.8, 5.2, 1.0, 16.2, 3.7, -2.9, C.roof, C.wallY, C.roofDk);
    boxT(A, 14.06, 0.35, -2.9, 0.1, 3.0, 2.0, C.dark);                 // side door
    boxT(A, 19.6, 0, -2.9, 3.4, 0.14, 1.8, C.stoneDk);                 // step down
    // ---- WSW annex (goods office) ----
    boxT(A, -17.2, 0, 1.0, 7.6, 0.3, 5.6, C.stone);
    boxT(A, -17.2, 0.3, 1.0, 7, 3.4, 5, C.wallY);
    boxT(A, -17.2, 1.5, 3.54, 1.5, 1.7, 0.06, C.trim);
    boxT(A, -17.2, 1.7, 3.57, 1.2, 1.4, 0.08, C.glass);
    boxT(A, -17.2, 3.7, 1.0, 7.4, 0.2, 5.4, C.trim);
    gableT(A, 8.2, 6.2, 1.5, -17.2, 3.9, 1.0, C.roof, C.wallY, C.roofDk, 3.5);
    // ---- platform + canopy on the rail side (-Z) ----
    boxT(A, 0, 0, -7.0, 37, 0.3, 4.4, C.conc);                         // platform slab
    boxT(A, 0, 0.3, -9.0, 37, 0.06, 0.4, C.stoneDk);                   // edge strip
    for (let i = 0; i < 5; i++)
      boxT(A, -16 + i * 8, 0.3, -6.4, 0.22, 4.0, 0.22, C.iron);        // posts
    gableT(A, 35.5, 4.8, 0.8, 0, 4.3, -6.9, C.roof, null, C.roofDk);   // canopy
    boxT(A, 0, 4.16, -9.25, 35.5, 0.26, 0.1, C.roofDk);                // fascias
    boxT(A, 0, 4.16, -4.55, 35.5, 0.26, 0.1, C.roofDk);
    for (const x of [-10, 0, 10])                                      // benches
      boxT(A, x, 0.3, -7.2, 1.9, 0.4, 0.55, C.wood);
    // ---- forecourt: planters, lamps, trees ----
    for (const s of [-1, 1]) {
      boxT(A, s * 8.5, 0.1, 7.6, 1.6, 0.5, 1.6, C.stone);
      boxT(A, s * 8.5, 0.6, 7.6, 1.3, 0.1, 1.3, C.dark);
      boxT(A, s * 8.5, 0.7, 7.6, 1.2, 0.7, 1.2, C.leafDk);
    }
    for (const s of [-1, 1]) lamp(A, s * 14.5, 7.8);
    tree(A, -19.5, 6.5, 2.2);
    tree(A, 20, 5.5, 2.2);
    return finish(A, THREE, o);
  } catch (e) { return null; }
}

function lamp(A, x, z) {
  boxT(A, x, 0.1, z, 0.16, 3.4, 0.16, C.iron);
  boxT(A, x, 3.5, z, 0.42, 0.5, 0.42, C.lamp);
  boxT(A, x, 4.0, z, 0.52, 0.08, 0.52, C.iron);
}
function tree(A, x, z, s) {
  boxT(A, x, 0.1, z, 0.5, 2.6 * s / 3.2, 0.5, C.trunk);
  boxT(A, x, 2.6 * s / 3.2, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, (2.6 + 1.3) * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}

function finish(A, THREE, o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  const tris = g.attributes.position.count / 3;
  let group = null;
  if (THREE.Mesh && THREE.Group) {
    group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(g, (o && o.mats && o.mats.body) || kitMat(THREE)));
  }
  return { group, tris };
}
