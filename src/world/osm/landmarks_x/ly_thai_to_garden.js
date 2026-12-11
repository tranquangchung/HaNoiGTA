// ly_thai_to_garden.js — BACKLOG STRONG S18: Vườn hoa Lý Thái Tổ (Ly Thai To
// flower garden), hand-built for ?map=osm. OSM leisure=park polygon (tile
// t_0_0): a strip 226 m (long axis, ~8 deg S of E) x ~56 m wide running
// parallel to the east shore of Hoan Kiem lake, world x 120.5..346.5,
// z 105.8..192.3. The Ly Thai To statue POI (207.9, 145.0) sits inside it,
// ~26 m west of the strip centre; a bike-rental POI named "Vườn hoa Lý Thái
// Tổ" confirms the identity. bbox centre (233.5, 149.1), ry=-0.14 lays the
// local +X long axis along the strip; local +Z (front) faces the south-side
// road. Local space: origin = footprint centre, ground y=0, metres, FRONT=+Z.
// colH=0.6: this is a walkable garden, not a building — keep the auto
// collider a thin slab (landmarks30c/lead may override).
// Structure: lawn + kerb, gravel paths (2 long + 3 cross + statue plaza),
// 6 patterned flower beds, 18 trees in two rows, the stylised bronze king-
// on-horseback statue on a stone pedestal (abstract blocks, no likeness),
// 6 lamps, 5 benches. One vertex-coloured BufferGeometry, never throws.
export const META = {
  id: 'ly_thai_to_garden',
  name: 'Vườn hoa Lý Thái Tổ',
  x: 233.5, z: 149.1, ry: -0.14,
  width: 220, depth: 55, height: 7.6, colH: 0.6,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  grass: [0.30, 0.50, 0.25], curb: [0.62, 0.60, 0.55], gravel: [0.72, 0.68, 0.58],
  soil: [0.33, 0.23, 0.14], red: [0.78, 0.22, 0.18], yellow: [0.88, 0.72, 0.16],
  pink: [0.85, 0.48, 0.55], trunk: [0.36, 0.27, 0.18], leaf: [0.17, 0.38, 0.19],
  leafLt: [0.26, 0.50, 0.24], stone: [0.68, 0.66, 0.60], stoneDk: [0.50, 0.48, 0.44],
  dark: [0.14, 0.13, 0.12], bronze: [0.33, 0.34, 0.26], bronzeDk: [0.24, 0.25, 0.19],
  iron: [0.32, 0.32, 0.34], lampC: [0.95, 0.92, 0.75], wood: [0.52, 0.38, 0.23],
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
const PSEG = 16;
function fanAt(A, cx, cz, r, y, c) {
  for (let i = 0; i < PSEG; i++) {
    const a0 = (i / PSEG) * Math.PI * 2, a1 = ((i + 1) / PSEG) * Math.PI * 2;
    tri(A, [cx, y, cz], [cx + r * Math.cos(a0), y, cz + r * Math.sin(a0)],
      [cx + r * Math.cos(a1), y, cz + r * Math.sin(a1)], 0, 1, 0, c);
  }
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
    const GY = 0.18; // lawn top; everything below sits on it

    // lawn + perimeter kerb
    boxT(A, 0, 0, 0, 220, GY, 55, C.grass);
    boxT(A, 0, GY, -27.25, 220, 0.35, 0.5, C.curb);
    boxT(A, 0, GY, 27.25, 220, 0.35, 0.5, C.curb);
    boxT(A, -109.75, GY, 0, 0.5, 0.35, 54, C.curb);
    boxT(A, 109.75, GY, 0, 0.5, 0.35, 54, C.curb);

    // gravel paths: 2 long (z=±20), 3 cross (x=-80/35/80), plaza links
    boxT(A, 0, GY, -20, 216, 0.06, 3, C.gravel);
    boxT(A, 0, GY, 20, 216, 0.06, 3, C.gravel);
    for (const cx of [-80, 35, 80]) boxT(A, cx, GY, 0, 3, 0.06, 37, C.gravel);
    boxT(A, -25.9, GY, -14, 3, 0.06, 9, C.gravel);
    boxT(A, -25.9, GY, 13.5, 3, 0.06, 10, C.gravel);
    fanAt(A, -25.9, -0.5, 9, 0.245, C.gravel); // statue plaza

    // 6 patterned flower beds (soil rim + coloured bloom layer)
    const beds = [[-55, 9.5, 34, 11, C.red], [5, 9.5, 30, 11, C.yellow], [57, 9.5, 34, 11, C.pink],
      [-55, -9.5, 34, 11, C.pink], [5, -9.5, 30, 11, C.red], [57, -9.5, 34, 11, C.yellow]];
    for (const [bx, bz, bw, bd, bc] of beds) {
      boxT(A, bx, GY, bz, bw, 0.35, bd, C.soil);
      boxT(A, bx, GY + 0.35, bz, bw - 1.0, 0.3, bd - 1.0, bc);
    }

    // 18 trees in two rows (z=±24.5)
    for (const tz of [-24.5, 24.5])
      for (let tx = -100; tx <= 100; tx += 25) {
        boxT(A, tx, GY, tz, 0.5, 2.6, 0.5, C.trunk);
        boxT(A, tx, GY + 2.6, tz, 3.4, 2.2, 3.4, C.leaf);
        boxT(A, tx, GY + 4.8, tz, 2.4, 1.6, 2.4, C.leafLt);
      }

    // statue: stylised bronze king on horseback, facing local -X (the lake),
    // on a 2-step stone pedestal with a dark plaque — abstract blocks only
    const sx = -25.9, sz = -0.5, y0 = 0.18;
    boxT(A, sx, y0, sz, 7.4, 0.9, 4.4, C.stoneDk);
    boxT(A, sx, y0 + 0.9, sz, 5.6, 2.5, 3.2, C.stone);
    boxT(A, sx, y0 + 3.4, sz, 6.2, 0.25, 3.8, C.stoneDk);
    boxT(A, sx - 2.88, y0 + 1.35, sz, 0.12, 1.3, 2.2, C.dark);
    const hy = y0 + 3.65; // horse ground line
    for (const [dx, dz] of [[-0.85, -0.28], [-0.85, 0.28], [0.85, -0.28], [0.85, 0.28]])
      boxT(A, sx + dx, hy, sz + dz, 0.24, 0.9, 0.24, C.bronzeDk);
    boxT(A, sx, hy + 0.9, sz, 2.5, 0.95, 0.9, C.bronze);
    boxT(A, sx - 1.35, hy + 1.52, sz, 0.55, 0.85, 0.6, C.bronze);   // neck
    boxT(A, sx - 1.65, hy + 2.17, sz, 0.85, 0.42, 0.44, C.bronze);  // head
    boxT(A, sx + 1.32, hy + 1.17, sz, 0.18, 0.75, 0.2, C.bronzeDk); // tail
    boxT(A, sx + 0.15, hy + 1.85, sz, 0.55, 0.95, 0.5, C.bronze);   // rider
    boxT(A, sx + 0.15, hy + 2.8, sz, 0.34, 0.36, 0.34, C.bronze);
    boxT(A, sx + 0.15, hy + 3.16, sz, 0.44, 0.1, 0.44, C.bronzeDk); // crown/hat

    // 6 lamps + 5 benches along the paths
    for (const [lx, lz] of [[-95, 17.2], [-45, 17.2], [10, 17.2], [60, 17.2], [-60, -17.2], [45, -17.2]]) {
      boxT(A, lx, GY, lz, 0.16, 3.7, 0.16, C.iron);
      boxT(A, lx, GY + 3.7, lz, 0.5, 0.5, 0.5, C.lampC);
    }
    for (const [bx, bz, sgn] of [[-62, 16.6, 1], [8, 16.6, 1], [55, 16.6, 1], [-55, -16.6, -1], [40, -16.6, -1]]) {
      boxT(A, bx - 0.7, GY, bz, 0.12, 0.45, 0.5, C.iron);
      boxT(A, bx + 0.7, GY, bz, 0.12, 0.45, 0.5, C.iron);
      boxT(A, bx, GY + 0.45, bz, 1.9, 0.12, 0.55, C.wood);
      boxT(A, bx, GY + 0.57, bz + sgn * 0.28, 1.9, 0.55, 0.1, C.wood);
    }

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