// quan_su_pagoda.js — BACKLOG STRONG S11: Chùa Quán Sứ (Quán Sứ Pagoda,
// headquarters of the Vietnam Buddhist Sangha), hand-built for ?map=osm.
// Real OSM 704134588 (amenity/place_of_worship, 73 Phố Quán Sứ): Photon
// gives only a point, lon 105.8454189 lat 21.0244671 -> world x=-735.8
// z=479.1 in the tools/osm/build.mjs equirectangular projection (origin Hoan
// Kiem 21.0288/105.8525, x=east, z=south+). OSM maps it point-only (no
// building extent), so the 55 x 85 m walled compound is a knowledge-based
// estimate typical of an Old-Quarter temple block; ry=pi puts the front gate
// toward the street to the north.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// WL04 fidelity pass (THAM_VAN "Chua Quan Su -- 2/10"): rebuilt the flat
// 2-pillar gate into a 3-tier tam quan with a central bell tower (lau chuong)
// + bronze bell + name plaque; dropped the guessed 19 m rear worship tower for
// a LOW rear range (the real pagoda is a low temple glimpsed among trees);
// turmeric (vang nghe) walls, red-brown tile roofs, brick court, ancient trees.
// Structure: turmeric wall + 3-tier tam quan gate; brick court with burner +
// lion plinths + ancient trees; main hall on a stepped platform (red body, 3
// door bays, couplet panels, tile roof); side ranges; low rear range.
export const META = {
  id: 'quan_su_pagoda',
  name: 'Chùa Quán Sứ',
  x: -735.8, z: 479.1, ry: 3.14,
  width: 55, depth: 85, height: 11,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wall: [0.80, 0.64, 0.30], tile: [0.47, 0.25, 0.17], ridge: [0.30, 0.16, 0.11],
  red: [0.55, 0.16, 0.12], wood: [0.35, 0.22, 0.14], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], bronze: [0.45, 0.36, 0.20], gold: [0.80, 0.65, 0.25],
  dark: [0.15, 0.10, 0.08], white: [0.84, 0.82, 0.77], brick: [0.56, 0.31, 0.23],
  green: [0.24, 0.42, 0.20], green2: [0.17, 0.33, 0.15], // ancient court trees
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

    // WL04: 3-tier tam quan north gate (ba tang mai) + central bell tower
    // (lau chuong) with bronze bell + Quoc-ngu name plaque. Spans the 7 m wall
    // opening at the gate line z~40, facing +Z (street). Tallest solid ~10.4 m.
    boxT(A, 0, 0, 40.2, 17.0, 0.4, 4.0, C.stone);                    // stylobate
    for (const sx of [-1, 1]) {                                      // side bays
      boxT(A, sx * 7.0, 0, 41.1, 0.6, 3.6, 0.6, C.red);
      boxT(A, sx * 7.0, 0, 39.3, 0.6, 3.6, 0.6, C.red);
      gable(A, sx * 7.0, 3.6, 40.2, 5.0, 3.4, 0.9, 0.55, C.tile, C.red);
    }
    for (const sx of [-1, 1]) {                                      // central bay
      boxT(A, sx * 2.9, 0, 41.2, 0.8, 4.4, 0.8, C.red);
      boxT(A, sx * 2.9, 0, 39.2, 0.8, 4.4, 0.8, C.red);
    }
    boxT(A, 0, 4.4, 41.2, 7.2, 0.5, 0.5, C.wood);                    // lintels
    boxT(A, 0, 4.4, 39.2, 7.2, 0.5, 0.5, C.wood);
    boxT(A, 0, 3.5, 41.5, 5.2, 1.0, 0.22, C.dark);                   // name plaque
    boxT(A, 0, 3.66, 41.63, 4.6, 0.68, 0.08, C.gold);                // plaque inset
    gable(A, 0, 4.6, 40.2, 10.0, 4.2, 1.3, 0.85, C.tile, C.ridge);   // roof tier 1
    for (const sx of [-1, 1]) for (const sz of [-1, 1])              // bell-tower posts
      boxT(A, sx * 2.1, 5.7, 40.2 + sz * 1.1, 0.34, 1.3, 0.34, C.red);
    boxT(A, 0, 6.85, 40.2, 3.0, 0.24, 0.42, C.wood);                 // bell beam
    boxT(A, 0, 6.4, 40.2, 0.46, 0.5, 0.46, C.bronze);                // bell yoke
    boxT(A, 0, 5.9, 40.2, 1.0, 0.6, 1.0, C.bronze);                  // bell body
    boxT(A, 0, 5.7, 40.2, 1.24, 0.22, 1.24, C.bronze);               // bell lip
    gable(A, 0, 7.0, 40.2, 6.6, 3.3, 1.2, 0.7, C.tile, C.ridge);     // roof tier 2
    boxT(A, 0, 8.2, 40.2, 1.6, 0.45, 1.6, C.red);                    // neck storey
    gable(A, 0, 8.6, 40.2, 4.2, 2.3, 1.0, 0.55, C.tile, C.ridge);    // roof tier 3
    boxT(A, 0, 9.6, 40.2, 0.42, 0.5, 0.42, C.gold);                  // finial
    boxT(A, 0, 10.05, 40.2, 0.24, 0.32, 0.24, C.bronze);             // finial tip

    // courtyard: bronze incense burner + 2 stone lion plinths
    boxT(A, 0, 0, 24, 2.2, 0.5, 2.2, C.stone);
    boxT(A, 0, 0.5, 24, 1.6, 0.9, 1.6, C.bronze);
    boxT(A, 0, 1.4, 24, 0.5, 0.6, 0.5, C.bronze);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 4.5, 0, 40, 1.0, 1.2, 1.0, C.stone);
      boxT(A, sx * 4.5, 1.2, 40, 0.7, 0.8, 0.7, C.stone);
    }

    // main hall on a stepped stone platform: red body, 3 dark door bays,
    // couplet panels flanking the doors, tile roof (WL04: buoc than / steps)
    boxT(A, 0, 0, -5, 26, 1.2, 18, C.stone);
    boxT(A, 0, 0.0, 6.6, 12.0, 0.4, 1.2, C.stone);   // 3-step stair up to hall
    boxT(A, 0, 0.4, 5.4, 12.0, 0.4, 1.2, C.stone);
    boxT(A, 0, 0.8, 4.2, 12.0, 0.4, 1.2, C.stone);
    boxT(A, 0, 1.2, -5, 20, 4.5, 13, C.red);
    for (const dx of [-3.5, 0, 3.5])
      q(A, [dx - 1.4, 1.4, 1.55], [dx + 1.4, 1.4, 1.55], [dx + 1.4, 4.4, 1.55], [dx - 1.4, 4.4, 1.55], 0, 0, 1, C.dark);
    for (const sx of [-1, 1]) {                       // doi (couplet) panels
      boxT(A, sx * 5.2, 1.5, 1.62, 0.7, 3.0, 0.14, C.red);
      boxT(A, sx * 5.2, 1.7, 1.71, 0.42, 2.6, 0.06, C.gold);
    }
    gable(A, 0, 5.7, -5, 20, 13, 2.8, 1.8, C.tile, C.wood);
    boxT(A, 0, 8.5, -5, 21.5, 0.5, 0.7, C.ridge);

    // flanking single-storey side buildings (white wall + tile roof cap)
    for (const sx of [-1, 1]) {
      boxT(A, sx * 20.5, 0, 8, 9, 3.2, 26, C.white);
      boxT(A, sx * 20.5, 3.2, 8, 10, 0.4, 27, C.tile);
    }

    // WL04: LOW rear range (nha tho To / monk quarters) replaces the guessed
    // 19 m worship tower -- the real pagoda is a low temple glimpsed among
    // trees (THAM_VAN). Single storey, red body + tile roof, top y ~ 5.9.
    boxT(A, 0, 0, -31, 22.0, 0.5, 11.0, C.stone);            // stylobate
    boxT(A, 0, 0.5, -31, 18.0, 3.4, 8.0, C.red);             // red body
    for (const dx of [-6, -2, 2, 6])                         // door/window bays
      q(A, [dx - 1.0, 0.9, -26.9], [dx + 1.0, 0.9, -26.9], [dx + 1.0, 3.2, -26.9], [dx - 1.0, 3.2, -26.9], 0, 0, 1, C.dark);
    gable(A, 0, 3.9, -31, 18.0, 8.0, 1.6, 1.2, C.tile, C.wood);   // tile roof
    boxT(A, 0, 5.5, -31, 19.0, 0.4, 0.6, C.ridge);           // ridge band

    // WL04: brick-paved court (san gach rong) + six ANCIENT trees (cay co thu)
    // so the temple reads low and glimpsed among green (THAM_VAN 2/10). Canopy
    // = stacked gables (house-kit idiom); lot neighbours removed in t_-2_0.json.
    // Tree top ~ 9.9 m < META.height.
    boxT(A, 0, 0.02, -2, 52, 0.12, 78, C.brick);
    const tree = (tx, tz, s) => {
      boxT(A, tx, 0, tz, 0.7 * s, 4.2 * s, 0.7 * s, C.wood);          // thick trunk
      gable(A, tx, 3.4 * s, tz, 6.4 * s, 6.0 * s, 2.8 * s, 0.4, C.green, C.green2);
      gable(A, tx, 5.6 * s, tz, 4.6 * s, 4.2 * s, 2.2 * s, 0.3, C.green2, C.green);
      gable(A, tx, 7.4 * s, tz, 2.8 * s, 2.6 * s, 1.6 * s, 0.2, C.green, C.green2);
    };
    tree(-11, 13, 1.0); tree(11, 13, 1.0);             // flank the front court
    tree(-16, 29, 1.1); tree(16, 29, 1.1);             // larger, near the gate
    tree(-13, -18, 0.95); tree(13, -18, 0.95);         // rear court flanks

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