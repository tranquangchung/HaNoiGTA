// military_museum.js — BACKLOG STRONG S22: Bảo tàng Lịch sử Quân sự Việt Nam
// (National Museum of Military History), hand-built for ?map=osm. Real
// position: OSM node 1148571536 (tourism=museum, "Bảo tàng Lịch sử Quân sự
// Việt Nam", Đại lộ Thăng Long, phường Xuân Phương) -> world (-10161.4,
// 1903.3) in the tools/osm/build.mjs equirectangular frame (origin Hoan
// Kiem 21.0288/105.8525, x=east, z=south+). VERIFIED by Photon reverse
// geocode at that point. CAVEATS for the integrator: (1) the site is ~4.8 km
// west of the extracted map — no t_*_3 tile covers it and it is outside
// index.json world bounds (x0 -4935.5), i.e. beyond the ground plane; same
// situation as hanoi_museum (S08, x -6877.6). Needs world-bounds growth or
// a clamp decision. (2) OSM has NO building footprint for it (point node
// only; no reachable Overpass mirror), so size/orientation below are an
// estimate from press descriptions of the complex (long dark-granite block
// along the boulevard + tall central entrance section). ry=PI: front faces
// north with the long axis east-west, parallel to Thang Long Blvd.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// Structure: forecourt with flag poles + planters, podium, 5-storey main
// block with glass floor bands + pilasters, two forward wings, central
// entrance section with glass curtain wall, red sign band, gold star,
// canopy on steel posts, parapets + roof plant.
export const META = {
  id: 'military_museum',
  name: 'Bảo tàng Lịch sử Quân sự Việt Nam',
  x: -10161.4, z: 1903.3, ry: Math.PI,
  width: 177, depth: 98, height: 37,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  stone: [0.24, 0.23, 0.22], stoneLt: [0.34, 0.33, 0.31], glass: [0.16, 0.24, 0.30],
  steel: [0.55, 0.57, 0.59], plaza: [0.70, 0.68, 0.63], red: [0.70, 0.10, 0.08],
  gold: [0.85, 0.65, 0.13], dark: [0.12, 0.11, 0.10], roof: [0.30, 0.30, 0.29],
  leaf: [0.28, 0.45, 0.22], planter: [0.50, 0.46, 0.40], letter: [0.92, 0.90, 0.86],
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
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(0, 0); }
}
// flat 5-point star in the XY plane at depth z, centre (cx,cy), facing +Z
function star(A, cx, cy, z, R, c) {
  const r = R * 0.42, pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), z]);
  }
  for (let i = 0; i < 10; i++) tri(A, [cx, cy, z], pts[i], pts[(i + 1) % 10], 0, 0, 1, c);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // FRONT = +Z (world north). Half-extents x ±75, z ±32.

    // forecourt plaza + planters + benches + 3 flag poles
    boxT(A, 0, 0, 50, 176, 0.15, 30, C.plaza);
    for (const px of [-34, -52, 34, 52]) {
      boxT(A, px, 0.15, 58, 3.4, 0.7, 1.4, C.planter);
      boxT(A, px, 0.85, 58, 2.9, 0.55, 1.0, C.leaf);
    }
    for (const bx of [-22, 22]) boxT(A, bx, 0.15, 60, 2.8, 0.5, 0.7, C.stoneLt);
    for (const fx of [-14, 0, 14]) {
      boxT(A, fx, 0.15, 62, 0.3, 12, 0.3, C.steel);
      q(A, [fx + 0.15, 11.9, 62.1], [fx + 2.6, 11.5, 62.1], [fx + 2.6, 10.4, 62.1], [fx + 0.15, 10.8, 62.1], 0, 0, 1, C.red);
    }

    // podium + 5-storey main block (dark granite, y 0.6..20.6)
    boxT(A, 0, 0, 2, 156, 0.6, 68, C.stoneLt);
    boxT(A, 0, 0.6, 0, 150, 20, 58, C.stone);
    // glass floor bands wrapping the block
    for (let i = 0; i < 5; i++) boxT(A, 0, 3.0 + i * 3.6, 0, 150.5, 1.6, 58.5, C.glass);
    // pilasters: front every 15 m + 4 per side
    for (const x of [-67.5, -52.5, -37.5, -22.5, 22.5, 37.5, 52.5, 67.5])
      boxT(A, x, 0.6, 29.3, 1.4, 20, 0.7, C.stoneLt);
    for (const sx of [-1, 1]) for (const z of [-19, -6.5, 6.5, 19])
      boxT(A, sx * 75.3, 0.6, z, 0.7, 20, 1.4, C.stoneLt);

    // two forward wings (x ±62), y 0.6..23.6, fronts at z=+36
    for (const sx of [-1, 1]) {
      boxT(A, sx * 62, 0.6, 4, 24, 23, 64, C.stone);
      boxT(A, sx * 62, 23.6, 4, 24.8, 1.4, 64.8, C.stoneLt);
      boxT(A, sx * 62, 3.0, 36.3, 18, 1.8, 0.5, C.glass);
      q(A, [sx * 74.1, 0.6, -6], [sx * 74.1, 0.6, 6], [sx * 74.1, 6.6, 6], [sx * 74.1, 6.6, -6], sx, 0, 0, C.dark);
      // red sign plate on the wing front
      boxT(A, sx * 62, 20.2, 36.2, 16, 1.8, 0.4, C.red);
    }

    // central entrance section: 44 wide, forward to z=+35, top y=34.6
    boxT(A, 0, 0.6, 2, 44, 34, 66, C.stone);
    boxT(A, 0, 0.6, 33.3, 38, 26, 0.6, C.glass);   // curtain wall
    for (const x of [-9.5, 0, 9.5]) boxT(A, x, 0.6, 33.7, 0.5, 26, 0.3, C.steel);
    for (const y of [7.1, 13.6, 20.1]) boxT(A, 0, y, 33.7, 38, 0.5, 0.3, C.steel);
    // red sign band + gold star on the tower face
    boxT(A, 0, 27.4, 33.6, 40, 2.2, 0.5, C.red);
    for (const x of [-15, -9, -3, 3, 9, 15]) boxT(A, x, 27.9, 33.9, 3.2, 1.1, 0.16, C.letter);
    star(A, 0, 32.2, 33.6, 2.4, C.gold);
    // entrance doors + canopy on 4 posts
    boxT(A, 0, 0.6, 33.9, 20, 4.4, 0.3, C.dark);
    boxT(A, 0, 9.4, 38.5, 48, 0.4, 9, C.stoneLt);
    for (const cx of [-21, -7, 7, 21]) boxT(A, cx, 0.15, 42.2, 0.5, 9.25, 0.5, C.steel);

    // roof: main parapet ring, tower parapet, plant, skylight strips
    boxT(A, 0, 20.6, 28.7, 150.5, 1.4, 0.8, C.stoneLt);
    boxT(A, 0, 20.6, -28.7, 150.5, 1.4, 0.8, C.stoneLt);
    for (const sx of [-1, 1]) boxT(A, sx * 74.9, 20.6, 0, 0.8, 1.4, 58.5, C.stoneLt);
    boxT(A, 0, 34.6, 34.6, 44.8, 1.6, 0.8, C.stoneLt);
    boxT(A, 0, 34.6, -30.6, 44.8, 1.6, 0.8, C.stoneLt);
    for (const sx of [-1, 1]) boxT(A, sx * 21.9, 34.6, 2, 0.8, 1.6, 66, C.stoneLt);
    boxT(A, 0, 34.85, -14, 16, 2.2, 9, C.roof);
    boxT(A, 0, 20.85, -12, 30, 1.0, 6, C.glass);
    for (const sx of [-1, 1]) boxT(A, sx * 44, 20.85, 8, 3, 1.2, 2.2, C.steel);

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