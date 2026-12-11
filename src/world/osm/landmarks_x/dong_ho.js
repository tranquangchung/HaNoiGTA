// dong_ho.js — L19: Đồng hồ hữu nghị Thụy Sĩ (Swiss Friendship flower clock),
// hand-built landmark_x file for ?map=osm. A small round plaza flower clock: a
// circular planted bed (kerb ring + soil + concentric rings of red/white/yellow
// blooms over green foliage) around a central stone clock pillar whose head
// carries a white dial with a dark rim + hour/minute hands on the +Z (front) and
// -Z (back) faces. Abstract blocks only — a clock, no likeness, no people.
//
// LOCAL COORDS (landmarks_x contract): origin = footprint centre, +Z = front,
// Y up, ground y=0, metres. Canon OSM ring (assets/osm/landmarks.json items.
// dongHo, kind=monument, 20-pt ring, (C) OpenStreetMap contributors, ODbL):
// 11.0 x 11.0 m, world centre (53, 333) — inside the WAVE 6 map limit
// (x -4935..1818, z -5108..2079). The model sits on an 11 m square paving
// slab; the planted bed is an ~8.5 m circle. colH=0.7: a planted monument —
// keep the auto collider a low solid slab so the bed is walked around, not
// through (the clock post stands inside the blocked area). One vertex-coloured
// BufferGeometry, never throws.
export const META = {
  id: 'dong_ho',
  name: 'Đồng hồ hữu nghị Thụy Sĩ',
  x: 53, z: 333, ry: 0,
  width: 10, depth: 10, height: 3.5, colH: 0.7,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  pave: [0.66, 0.64, 0.60], kerb: [0.58, 0.56, 0.52], soil: [0.30, 0.21, 0.13],
  red: [0.76, 0.20, 0.17], white: [0.90, 0.89, 0.85], yellow: [0.88, 0.72, 0.16],
  leaf: [0.20, 0.42, 0.22], stone: [0.70, 0.68, 0.62], stoneDk: [0.48, 0.46, 0.42],
  iron: [0.20, 0.20, 0.22], face: [0.93, 0.92, 0.86], dark: [0.12, 0.12, 0.13],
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
// axis-aligned solid: centred (cx,cz), from y0 up h; top + 4 sides (no bottom)
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
const TAU = Math.PI * 2;
// horizontal disc (normal +Y) at height y — soil / paving fans
function fanY(A, cx, cz, r, y, c, seg) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    tri(A, [cx, y, cz], [cx + r * Math.cos(a0), y, cz + r * Math.sin(a0)],
      [cx + r * Math.cos(a1), y, cz + r * Math.sin(a1)], 0, 1, 0, c);
  }
}
// vertical disc (normal +Zs, Zs = +/-1) in the X-Y plane at depth cz — clock dials
function fanZ(A, cx, cy, cz, r, Zs, c, seg) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    tri(A, [cx, cy, cz], [cx + r * Math.cos(a0), cy + r * Math.sin(a0), cz],
      [cx + r * Math.cos(a1), cy + r * Math.sin(a1), cz], 0, 0, Zs, c);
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

    // 11 m square paving slab the clock stands on
    boxT(A, 0, 0, 0, 11, 0.16, 11, C.pave);

    // circular planted bed: soil disc + kerb ring of blocks
    fanY(A, 0, 0, 4.0, 0.17, C.soil, 20);
    const KR = 4.25, KSEG = 16;
    for (let i = 0; i < KSEG; i++) {
      const a = (i / KSEG) * TAU;
      boxT(A, KR * Math.cos(a), 0.16, KR * Math.sin(a), 0.66, 0.42, 0.34, C.kerb);
    }

    // blooms: outer ring (foliage pad + red/white/yellow bloom) + inner ring
    const ring = [C.red, C.white, C.yellow];
    const OR = 3.35, OSEG = 14;
    for (let i = 0; i < OSEG; i++) {
      const a = (i / OSEG) * TAU + 0.1;
      const bx = OR * Math.cos(a), bz = OR * Math.sin(a);
      boxT(A, bx, 0.17, bz, 0.66, 0.16, 0.66, C.leaf);
      boxT(A, bx, 0.30, bz, 0.46, 0.30, 0.46, ring[i % 3]);
    }
    const IR = 2.1, ISEG = 8;
    for (let i = 0; i < ISEG; i++) {
      const a = (i / ISEG) * TAU + 0.35;
      boxT(A, IR * Math.cos(a), 0.17, IR * Math.sin(a), 0.42, 0.30, 0.42, ring[(i + 1) % 3]);
    }

    // central stone clock pillar + head + cap
    boxT(A, 0, 0.17, 0, 0.95, 0.30, 0.95, C.stoneDk);  // plinth
    boxT(A, 0, 0.47, 0, 0.80, 1.50, 0.80, C.stone);    // shaft
    boxT(A, 0, 1.97, 0, 1.50, 1.15, 1.00, C.stoneDk);  // clock head housing
    boxT(A, 0, 3.12, 0, 1.70, 0.16, 1.20, C.stoneDk);  // cap lip
    boxT(A, 0, 3.28, 0, 0.30, 0.22, 0.30, C.iron);     // finial

    // dials on +Z and -Z: dark rim, white face, hour+minute hands, hub
    const FY = 2.54;
    for (const Zs of [1, -1]) {
      const zf = Zs * 0.51;
      fanZ(A, 0, FY, Zs * 0.505, 0.60, Zs, C.iron, 18);   // rim
      fanZ(A, 0, FY, zf, 0.50, Zs, C.face, 18);           // white face
      boxT(A, 0, FY - 0.04, zf + Zs * 0.012, 0.07, 0.34, 0.03, C.dark);   // minute (up)
      boxT(A, 0.13, FY - 0.035, zf + Zs * 0.012, 0.30, 0.07, 0.03, C.dark); // hour (right)
      boxT(A, 0, FY - 0.05, zf + Zs * 0.02, 0.10, 0.10, 0.04, C.dark);    // hub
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
