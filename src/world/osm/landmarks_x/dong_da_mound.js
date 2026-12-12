// dong_da_mound.js — BACKLOG WAVE 7 K03: "Dong Da mound + Quang Trung statue",
// hand-built for ?map=osm. ANCHORS (nav.json POIs, tile t_-6_3): 'Tượng đài
// Quang Trung' [artwork] @ (-2963.4, 1770.2) = the equestrian statue, taken
// EXACTLY as the compound centre; 'TNGo - Gò Đống Đa' [bicycle_rental] @
// (-2829.7, 1960.2), 232 m SE, names the district/mound. Site facts from the
// tile: residential road (w5.5) 50 m N at the T-junction (-2970.7,1720.5)
// → the gate faces it (ry=π turns the +Z front to world north); tertiary
// w6.6 68 m SE; a service lane grazes the NE edge (~25 m) and a footway the
// SE edge (~16 m) — stylized overlap accepted, no water within 120 m (lake
// bbox starts 123 m S); an OSM building corner lies 13 m NW of the POI and
// grazes the compound's NW corner (point-only OSM, no footprint to clear).
// DISAMBIGUATION: not the real-world-only 'Phủ Thủ tướng'/'Nhà hát Kim Mã'
// rings in landmarks.json (200+ m away, ring-only); zero landmarks_x/
// landmarks.js/landmarks2.js hits for 'dong da|quang trung'; no landmark
// module within 400 m. The mound (Gò Đống Đa) is the burial hill of the
// 1789 victory; here it is the stepped lawn pyramid SW of the statue with a
// stone stele on top. Local space: origin = statue, ground y=0, FRONT=+Z
// (world north), Y up, metres. One vertex-coloured BufferGeometry, never
// throws. Structure: walled stone precinct, north gate (pillars + tile
// lintel), central equestrian bronze statue on a 3-step stone pedestal,
// stepped grass mound with stele, two lawn flanks by the gate.
export const META = {
  id: 'dong_da_mound',
  name: 'Gò Đống Đa – Tượng đài Quang Trung',
  x: -2963.4, z: 1770.2, ry: 3.1416,
  width: 64, depth: 64, height: 10,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], wall: [0.72, 0.64, 0.45],
  tile: [0.26, 0.29, 0.27], red: [0.55, 0.16, 0.12], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], gold: [0.80, 0.65, 0.25], bronze: [0.45, 0.36, 0.20],
  dark: [0.15, 0.10, 0.08], wood: [0.35, 0.22, 0.14],
  leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17], trunk: [0.35, 0.26, 0.18],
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

    // precinct: stone plaza + low stone walls, gate gap on the north front
    boxT(A, 0, 0, 0, 64, 0.3, 64, C.plaza);
    for (const sx of [-1, 1]) boxT(A, sx * 20, 0.3, 32, 24, 1.6, 0.5, C.stone);
    boxT(A, 0, 0.3, -32, 64, 1.6, 0.5, C.stone);
    for (const sx of [-1, 1]) boxT(A, sx * 32, 0.3, 0, 0.5, 1.6, 63, C.stone);
    for (const sx of [-1, 1]) boxT(A, sx * 20, 0.3, 22, 14, 0.12, 12, C.lawn);

    // north gate: stone pillars + tile lintel with dark ridge (faces the road)
    for (const sx of [-1, 1]) boxT(A, sx * 8, 0.3, 32, 1.4, 3.9, 1.4, C.stone);
    boxT(A, 0, 4.2, 32, 17.4, 0.6, 1.6, C.tile);
    boxT(A, 0, 4.8, 32, 17.8, 0.35, 0.7, C.dark);

    // equestrian statue of Quang Trung at the POI: 3-step stone pedestal
    boxT(A, 0, 0.3, 0, 7.6, 0.9, 7.6, C.stone);
    boxT(A, 0, 1.2, 0, 5.2, 3.2, 5.2, C.stone);
    boxT(A, 0, 4.4, 0, 6.2, 0.5, 6.2, C.stone);
    // bronze horse, facing the gate (+Z): legs, body, neck, head, tail
    for (const [lx, lz] of [[-1.1, 1.2], [1.1, 1.2], [-1.1, -1.2], [1.1, -1.2]])
      boxT(A, lx, 4.9, lz, 0.3, 1.5, 0.3, C.bronze);
    boxT(A, 0, 6.4, 0, 1.4, 1.3, 3.8, C.bronze);
    boxT(A, 0, 6.9, -2.0, 0.3, 1.0, 0.3, C.bronze);
    boxT(A, 0, 7.5, 1.6, 0.7, 1.6, 0.7, C.bronze);
    boxT(A, 0, 8.6, 2.2, 0.55, 0.6, 1.0, C.bronze);
    // rider: dark tunic + head, one arm raised toward the gate
    boxT(A, 0, 7.7, -0.2, 0.6, 1.2, 0.5, C.dark);
    boxT(A, 0, 8.9, -0.2, 0.4, 0.45, 0.4, C.dark);
    boxT(A, 0.42, 8.3, 0.1, 0.25, 0.9, 0.25, C.dark);

    // Gò Đống Đa mound (SW quadrant): Y08 realism pass — the real gò is a
    // SOFT grassy burial hill, not a ziggurat; 5 low broad tiers (28->4 m)
    // read as a mound, stone stele on top.
    boxT(A, 17, 0.3, -16, 28, 0.9, 28, C.lawn);
    boxT(A, 17, 1.2, -16, 22, 0.9, 22, C.lawn);
    boxT(A, 17, 2.1, -16, 16, 0.9, 16, C.lawn);
    boxT(A, 17, 3.0, -16, 10, 0.9, 10, C.lawn);
    boxT(A, 17, 3.9, -16, 4, 0.8, 4, C.lawn);
    boxT(A, 17, 4.7, -16, 1.2, 2.2, 0.6, C.stone);
    boxT(A, 17, 6.9, -16, 1.6, 0.3, 0.9, C.stone);
    // Y08: mature shade trees ring the plaza (the real precinct is leafy);
    // kept off the N gate axis and clear of the mound (x 3..31, z -30..-2)
    tree(A, -27, 27, 3.6); tree(A, 27, 27, 3.4);
    tree(A, -29, 3, 3.2); tree(A, 29, 3, 3.5);
    tree(A, -27, -27, 3.8); tree(A, 0, -30, 3.4);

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

// Y08: plaza shade tree (trunk + 3 canopy boxes), base at plaza top y=0.3
function tree(A, x, z, s) {
  const y0 = 0.3, t = 2.6 * s / 3.2;
  boxT(A, x, y0, z, 0.5, t, 0.5, C.trunk);
  boxT(A, x, y0 + t, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, y0 + t + 1.3 * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
  boxT(A, x + (x > 0 ? -0.9 : 0.9), y0 + 2.2 * s / 3.2, z - 0.8, s * 0.45, 0.9 * s / 3.2, s * 0.45, C.leafDk);
}
