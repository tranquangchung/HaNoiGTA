// vincom_ba_trieu.js — BACKLOG STRONG S12: Vincom Center Bà Triệu (mall,
// 540 Đ. Bà Triệu, Hai Bà Trưng), hand-built for ?map=osm. Real position:
// OSM way 11534793 (shop=mall) centre lon 105.8494705 lat 21.0111892 (Photon
// geocoder) -> world (-314.8, 1947.3) in the tools/osm/build.mjs
// equirectangular frame (origin Hoan Kiem 21.0288/105.8525, x=east,
// z=south+). The game's own OSM extract carries the building as tile
// t_-1_3 buildings[0], ring x[-340.1,-285.5] z[1887.8,1987.7], 7 levels
// (h 22.4) — centre (-312.8, 1937.8), long axis N-S, facade WEST onto
// Bà Triệu street (secondary road at x≈-352; bus stop "Đối diện Vincom
// Tower - Bà Triệu" world (-361.7, 1929.9)). META centre/size follow that
// ring; ry=-PI/2 turns the local +Z front toward world -X (the street).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up,
// metres. One vertex-coloured BufferGeometry, never throws.
// NOTE for the registry integrator: tile t_-1_3 buildings[0] (centroid
// -312.8,1937.8) sits under this model — it must be suppressed (iconHide-
// style) or the two z-fight. FOOTPRINT_WORLD below is that ring for wiring.
export const META = {
  id: 'vincom_ba_trieu',
  name: 'Vincom Center Bà Triệu',
  x: -312.8, z: 1937.8, ry: -Math.PI / 2,
  width: 109, depth: 63, height: 25.2,
};

// world-space footprint ring (tile t_-1_3 buildings[0]) for collider/HIDE use
export const FOOTPRINT_WORLD = [
  [-339.1, 1928.7], [-338.6, 1908.1], [-320.8, 1887.8], [-288.2, 1888.7],
  [-288.4, 1894], [-285.5, 1894.1], [-285.9, 1907.2], [-288.8, 1907.1],
  [-290.6, 1970.4], [-287.9, 1970.5], [-288.3, 1983.7], [-291.3, 1983.6],
  [-291.4, 1987.7], [-325.1, 1986.8], [-340.1, 1965.9], [-339.1, 1928.7],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  white: [0.93, 0.92, 0.89], glass: [0.20, 0.32, 0.40], glassAt: [0.27, 0.41, 0.49],
  glassDk: [0.13, 0.20, 0.26], stone: [0.80, 0.77, 0.70], plinth: [0.33, 0.32, 0.30],
  steel: [0.62, 0.64, 0.66], roof: [0.55, 0.54, 0.52], roofDk: [0.42, 0.42, 0.40],
  red: [0.85, 0.15, 0.11], walk: [0.72, 0.70, 0.66], planter: [0.55, 0.50, 0.44],
  leaf: [0.30, 0.48, 0.23], stoneDk: [0.45, 0.43, 0.40],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // FRONT = +Z (world west, Bà Triệu street). Half-extents: x ±50, z ±27.5.

    // forecourt sidewalk + planters + benches (thin, walkable)
    boxT(A, 0, 0, 30.6, 108, 0.15, 7.2, C.walk);
    for (const px of [-42, -22, 22, 42]) {
      boxT(A, px, 0.15, 32.4, 3.2, 0.7, 1.3, C.planter);
      boxT(A, px, 0.85, 32.4, 2.7, 0.55, 0.9, C.leaf);
    }
    for (const bx of [-32, 32]) boxT(A, bx, 0.15, 33.4, 2.6, 0.5, 0.7, C.stoneDk);

    // plinth + ground-floor stone mass (y 0.55..5.0)
    boxT(A, 0, 0, 0, 100.8, 0.55, 55.8, C.plinth);
    boxT(A, 0, 0.55, 0, 99.6, 4.45, 54.6, C.stone);

    // storefront glazing skins (front / sides / back) + white piers
    boxT(A, 0, 1.2, 27.38, 90, 3.2, 0.16, C.glassDk);
    for (const s of [-1, 1]) boxT(A, s * 49.88, 1.2, 0, 0.16, 3.2, 44, C.glassDk);
    boxT(A, 0, 1.2, -27.38, 60, 3.2, 0.16, C.glassDk);
    for (const x of [-40, -29, -18, 18, 29, 40]) boxT(A, x, 0.55, 27.44, 0.9, 4.45, 0.3, C.white);

    // main entrance: glass doors + canopy on steel posts
    boxT(A, 0, 0.55, 27.46, 16, 3.6, 0.18, C.glassDk);
    boxT(A, 0, 4.35, 29.7, 20, 0.28, 4.8, C.white);
    for (const s of [-1, 1]) boxT(A, s * 8.5, 0.15, 31.4, 0.3, 4.2, 0.3, C.steel);

    // central full-height atrium: projecting glass + steel grid (the mall's face)
    boxT(A, 0, 0.55, 27.62, 28, 21.85, 0.24, C.glassAt);
    for (const x of [-14, -7, 0, 7, 14]) boxT(A, x, 0.55, 27.82, 0.28, 21.85, 0.22, C.steel);
    for (const y of [5.0, 9.0, 13.0, 17.0, 21.0]) boxT(A, 0, y, 27.82, 28.4, 0.26, 0.22, C.steel);

    // upper mass: glass block y 5..22.4 wrapped by 6 white spandrel bands
    boxT(A, 0, 5.0, 0, 99.2, 17.4, 54.2, C.glass);
    for (let i = 0; i < 6; i++) boxT(A, 0, 5.0 + i * 2.9, 0, 100.4, 1.0, 55.4, C.white);
    // curtain-wall mullions: front wings + both sides
    for (const x of [-45, -38, -31, -24, -17, 17, 24, 31, 38, 45]) boxT(A, x, 5.0, 27.22, 0.24, 17.4, 0.2, C.steel);
    for (const s of [-1, 1]) for (const z of [-18, -9, 0, 9, 18]) boxT(A, s * 49.72, 5.0, z, 0.2, 17.4, 0.24, C.steel);
    // white corner piers
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxT(A, sx * 49.6, 0.55, sz * 26.9, 1.4, 21.85, 1.4, C.white);

    // roof: deck, parapet walls, plant, skylight over the atrium
    boxT(A, 0, 22.4, 0, 98.8, 0.25, 53.8, C.roof);
    boxT(A, 0, 22.4, 27.35, 100.4, 1.6, 0.7, C.white);
    boxT(A, 0, 22.4, -27.35, 100.4, 1.6, 0.7, C.white);
    for (const s of [-1, 1]) boxT(A, s * 49.85, 22.4, 0, 0.7, 1.6, 55.4, C.white);
    boxT(A, 0, 22.65, -14, 18, 2.4, 10, C.roofDk);
    for (const s of [-1, 1]) boxT(A, s * 24, 22.65, -20, 2.4, 1.1, 1.8, C.steel);
    boxT(A, 0, 22.65, 18, 24, 0.5, 7, C.glassAt);

    // red VINCOM sign band on the front parapet + abstract white lettering
    boxT(A, 0, 22.75, 27.86, 24, 1.15, 0.3, C.red);
    for (const x of [-7.5, -2.5, 2.5, 7.5]) boxT(A, x, 22.95, 28.06, 2.2, 0.75, 0.12, C.white);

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