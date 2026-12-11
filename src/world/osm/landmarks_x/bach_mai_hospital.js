// bach_mai_hospital.js — BACKLOG WAVE 5 L16: Bệnh viện Bạch Mai, hand-built
// for ?map=osm. Placement is data-driven from the game world's own OSM import:
// streets.json names 'Đường Nguyễn Chí Thanh' = roads #9528/#9530 (delta-
// encoded half-metres, tools/osm/names.mjs), a ~1.9 km arterial running from
// Phố Kim Mã (NE end ~(-4090,-160)) to the Tô Lịch riverside walk (SW end
// ~(-4942,1495)). Along its west side sit 15 OSM amenity=hospital buildings
// (~26,800 m² total, extent ~290 x 370 m) centred (-4638,352) — the hospital
// district of this world; the real 702 Nguyễn Chí Thanh campus is the hospital
// on NCT, so this file upgrades that cluster. Overpass was banned and Nominatim
// unreachable during the build, so real-world coordinates could not be
// re-verified: the plot is the tile cluster, shifted ~90 m east and trimmed to
// 220 x 300 m so the footprint clears the nav.json water band just west
// (ring 12, x -4836..-4744, z 307..592) and the carriageway east. The 10-
// storey inpatient tower, red-cross signage, ER canopy, French-era block and
// helipad are knowledge-based estimates. Nearest NCT point to the plot centre
// is (-4337,461), 320 m east-north-east -> ry=1.224 puts the local +Z front
// (main gate) toward the arterial. Local space: origin = plot centre, ground
// y=0, FRONT=+Z, Y up, metres. One vertex-coloured BufferGeometry, never
// throws. Structure: front fence + gate pillars + name board, driveway to an
// ambulance canopy, U-shaped campus (10-storey white tower with window bands
// + red cross, two 5-storey wings, 2-storey links), 3-storey ochre old block
// with hipped tile roof, helipad annex, courtyard lawns, hedges, tree rows,
// rear parking with a few cars.
export const META = {
  id: 'bach_mai_hospital',
  name: 'Bệnh viện Bạch Mai',
  x: -4550, z: 360, ry: 1.224,
  width: 220, depth: 300, height: 30,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.60, 0.59, 0.56], asphalt: [0.29, 0.29, 0.31], lawn: [0.30, 0.45, 0.25],
  white: [0.92, 0.92, 0.90], pale: [0.80, 0.83, 0.86], stone: [0.66, 0.64, 0.60],
  glass: [0.16, 0.20, 0.26], red: [0.72, 0.13, 0.11], ochre: [0.80, 0.68, 0.40],
  tile: [0.45, 0.27, 0.22], green: [0.34, 0.42, 0.36], iron: [0.55, 0.56, 0.58],
  dark: [0.13, 0.11, 0.10], yellow: [0.85, 0.65, 0.13], blue: [0.20, 0.30, 0.55],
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const BARK = [0.32, 0.24, 0.16];

    // ground slab + front plaza + driveway + courtyard lawns + rear parking
    boxT(A, 0, 0, 0, 219.6, 0.1, 299.6, C.plaza);
    boxT(A, 0, 0.1, 95, 96, 0.2, 108, C.stone);          // forecourt plaza
    boxT(A, 0, 0.1, 95, 18, 0.26, 108, C.asphalt);        // driveway
    boxT(A, 0, 0.1, -45, 64, 0.18, 70, C.lawn);           // courtyard lawn
    for (const sx of [-1, 1]) boxT(A, sx * 88, 0.1, -45, 34, 0.16, 70, C.lawn);
    boxT(A, 0, 0.1, -130, 130, 0.14, 30, C.asphalt);      // rear parking

    // perimeter fence + gate pillars + name board with red cross
    for (const sx of [-1, 1]) {
      boxT(A, sx * 60.5, 0, 149.2, 97, 1.3, 0.5, C.green);
      boxT(A, sx * 109.7, 0, 0, 0.5, 1.3, 298.4, C.green);
      boxT(A, sx * 12, 0, 149.2, 1.8, 3.0, 1.8, C.stone);
      boxT(A, sx * 12, 3.0, 149.2, 2.2, 0.3, 2.2, C.stone);
      boxT(A, sx * 11, 0, 80, 1.2, 0.9, 100, C.green);    // driveway hedges
    }
    boxT(A, 0, 0, -149.2, 219.4, 1.3, 0.5, C.green);
    boxT(A, 0, 3.4, 149.2, 16, 2.8, 0.6, C.white);
    q(A, [-1.0, 3.9, 149.55], [1.0, 3.9, 149.55], [1.0, 5.7, 149.55], [-1.0, 5.7, 149.55], 0, 0, 1, C.red);
    q(A, [-2.9, 4.4, 149.55], [2.9, 4.4, 149.55], [2.9, 5.2, 149.55], [-2.9, 5.2, 149.55], 0, 0, 1, C.red);

    // ambulance canopy + 3 ambulances
    for (const cx of [-11, 11]) for (const cz of [5, 15]) boxT(A, cx, 0.3, cz, 0.7, 5.2, 0.7, C.iron);
    boxT(A, 0, 5.5, 10, 29, 0.5, 15, C.white);
    boxT(A, 0, 5.2, 10, 29.4, 0.35, 15.4, C.red);
    for (const ax of [-8, 0, 8]) {
      boxT(A, ax, 0.3, 26, 2.2, 1.7, 5.0, C.white);
      boxT(A, ax, 2.0, 26, 2.0, 0.5, 4.4, C.pale);
      boxT(A, ax, 2.5, 26, 0.5, 0.3, 0.7, C.yellow);
    }

    // main inpatient tower: plinth, 10-storey white body, parapet, plant room
    boxT(A, 0, 0, -85, 66, 0.5, 28, C.stone);
    boxT(A, 0, 0.5, -85, 64, 27.5, 26, C.white);
    boxT(A, 0, 28, -85, 65, 0.9, 27, C.pale);
    boxT(A, 0, 28.9, -85, 14, 1.0, 8, C.dark);
    for (let i = 0; i < 9; i++) {                          // window bands, 9 floors
      const y = 3.4 + i * 2.6;
      q(A, [-27, y, -71.95], [27, y, -71.95], [27, y + 1.3, -71.95], [-27, y + 1.3, -71.95], 0, 0, 1, C.glass);
      q(A, [27, y, -98.05], [-27, y, -98.05], [-27, y + 1.3, -98.05], [27, y + 1.3, -98.05], 0, 0, -1, C.glass);
      q(A, [32.05, y, -95], [32.05, y, -75], [32.05, y + 1.3, -75], [32.05, y + 1.3, -95], 1, 0, 0, C.glass);
      q(A, [-32.05, y, -75], [-32.05, y, -95], [-32.05, y + 1.3, -95], [-32.05, y + 1.3, -75], -1, 0, 0, C.glass);
    }
    q(A, [-20, 0.5, -71.95], [20, 0.5, -71.95], [20, 3.0, -71.95], [-20, 3.0, -71.95], 0, 0, 1, C.glass);
    // red cross sign on the tower front
    q(A, [-4, 19, -71.9], [4, 19, -71.9], [4, 25, -71.9], [-4, 25, -71.9], 0, 0, 1, C.white);
    q(A, [-1.1, 19.8, -71.85], [1.1, 19.8, -71.85], [1.1, 24.2, -71.85], [-1.1, 24.2, -71.85], 0, 0, 1, C.red);
    q(A, [-3.2, 21.0, -71.85], [3.2, 21.0, -71.85], [3.2, 23.0, -71.85], [-3.2, 23.0, -71.85], 0, 0, 1, C.red);

    // U-shaped wings (5 storeys) + 2-storey links to the tower
    for (const sx of [-1, 1]) {
      const cx = sx * 58;
      boxT(A, cx, 0, -45, 28, 0.5, 82, C.stone);
      boxT(A, cx, 0.5, -45, 26, 16, 80, C.pale);
      boxT(A, cx, 16.5, -45, 27, 0.8, 81, C.white);
      for (let i = 0; i < 4; i++) {
        const y = 3.2 + i * 3.6;
        q(A, [cx - 11, y, -4.95], [cx + 11, y, -4.95], [cx + 11, y + 1.2, -4.95], [cx - 11, y + 1.2, -4.95], 0, 0, 1, C.glass);
        q(A, [cx + 11, y, -85.05], [cx - 11, y, -85.05], [cx - 11, y + 1.2, -85.05], [cx + 11, y + 1.2, -85.05], 0, 0, -1, C.glass);
        q(A, [cx - sx * 13.05, y, -80], [cx - sx * 13.05, y, -10], [cx - sx * 13.05, y + 1.2, -10], [cx - sx * 13.05, y + 1.2, -80], -sx, 0, 0, C.glass);
        q(A, [cx + sx * 13.05, y, -10], [cx + sx * 13.05, y, -80], [cx + sx * 13.05, y + 1.2, -80], [cx + sx * 13.05, y + 1.2, -10], sx, 0, 0, C.glass);
      }
      boxT(A, sx * 40, 0, -78, 18, 6.4, 14, C.white);      // link block
      q(A, [sx * 40 - 7, 3.0, -70.95], [sx * 40 + 7, 3.0, -70.95], [sx * 40 + 7, 4.4, -70.95], [sx * 40 - 7, 4.4, -70.95], 0, 0, 1, C.glass);
    }

    // 3-storey French-era block (ochre, hipped tile roof) west of the forecourt
    boxT(A, -88, 0, 30, 32, 0.4, 20, C.stone);
    boxT(A, -88, 0.4, 30, 30, 9.6, 18, C.ochre);
    boxT(A, -88, 5.0, 30, 30.4, 0.3, 18.4, C.white);
    boxT(A, -88, 9.6, 30, 30.6, 0.4, 18.6, C.white);
    hip(A, -88, 10.0, 30, 30.6, 18.6, 3.2, 0.25, 1.0, C.tile);
    for (let i = 0; i < 5; i++) {
      const wx = -100 + i * 6;
      q(A, [wx - 1.1, 1.4, 39.05], [wx + 1.1, 1.4, 39.05], [wx + 1.1, 3.6, 39.05], [wx - 1.1, 3.6, 39.05], 0, 0, 1, C.dark);
      q(A, [wx - 1.1, 5.8, 39.05], [wx + 1.1, 5.8, 39.05], [wx + 1.1, 8.0, 39.05], [wx - 1.1, 8.0, 39.05], 0, 0, 1, C.dark);
    }

    // helipad annex east of the forecourt
    boxT(A, 86, 0, 34, 28, 0.4, 24, C.stone);
    boxT(A, 86, 0.4, 34, 26, 8.6, 22, C.pale);
    boxT(A, 86, 9.0, 34, 27, 0.7, 23, C.white);
    {
      const cy = 9.75, cx = 86, cz = 34, r = 8.5;
      for (let k = 0; k < 8; k++) {
        const a0 = k * Math.PI / 4, a1 = (k + 1) * Math.PI / 4;
        tri(A, [cx, cy, cz], [cx + r * Math.cos(a0), cy, cz + r * Math.sin(a0)], [cx + r * Math.cos(a1), cy, cz + r * Math.sin(a1)], 0, 1, 0, C.dark);
      }
      boxT(A, cx - 2.4, cy, cz, 1.1, 0.12, 7, C.white);
      boxT(A, cx + 2.4, cy, cz, 1.1, 0.12, 7, C.white);
      boxT(A, cx, cy, cz, 3.7, 0.12, 1.1, C.white);
    }

    // tree rows inside the front fence + 2 flag poles
    for (const tx of [-81, -49, -17, 17, 49, 81]) {
      boxT(A, tx, 0.1, 138, 0.5, 2.6, 0.5, BARK);
      boxT(A, tx, 2.7, 138, 3.4, 2.2, 3.4, C.green);
      boxT(A, tx, 4.9, 138, 2.2, 1.6, 2.2, C.green);
    }
    for (const fx of [-24, 24]) {
      boxT(A, fx, 0.3, 62, 0.3, 10.0, 0.3, C.iron);
      q(A, [fx + 0.15, 10.0, 62.1], [fx + 2.5, 9.6, 62.1], [fx + 2.5, 8.6, 62.1], [fx + 0.15, 9.0, 62.1], 0, 0, 1, C.red);
      q(A, [fx + 0.6, 9.55, 62.16], [fx + 1.2, 9.45, 62.16], [fx + 1.2, 8.9, 62.16], [fx + 0.6, 9.0, 62.16], 0, 0, 1, C.yellow);
    }

    // parked cars in the rear lot
    const carC = [C.white, C.blue, C.red, C.dark];
    for (let i = 0; i < 4; i++) boxT(A, -45 + i * 30, 0.24, -130, 2.0, 1.3, 4.6, carC[i]);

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
