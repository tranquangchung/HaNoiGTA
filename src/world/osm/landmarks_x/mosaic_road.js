// mosaic_road.js — BACKLOG WAVE 7 K12: "ceramic mosaic road, Yen Phu-Tran
// Nhat Duat", hand-built for ?map=osm. ANCHORS: tile t_-1_-3 holds the ONLY
// cls=pedestrian road of the whole Yen Phu / Tran Nhat Duat junction zone:
// pts (-219.5,-1281.8)->(-210.3,-1267.5)->(-240.9,-1297.6)->(-241.6,
// -1300.8)->(-221.9,-1282.3)->close — a thin walkway loop on the NW-SE
// diagonal, w=7. The two named corridors meet exactly at (-269,-1314)
// (streets.json idx 2279 'Pho Yen Phu' arm + idx 1741 'Duong Tran Nhat
// Duat' arm share that vertex; tile primary w9.9 diagonals continue
// (-269.2,-1314.3)->(-234.9,-1283.1)->(-192,-1240)). Corner gardens:
// GREEN[0] kind=garden x[-262,-249] z[-1339,-1326] + GREEN[2] grass
// x[-270,-252] z[-1352,-1340], ringed by the densest footway cluster of the
// tile; dense 3-5 storey blk housing west of the walkway. A decorative
// ceramic-mosaic pavement belongs on a PEDESTRIAN way, not a carriageway,
// so the strip is laid along the walkway diagonal: centre (-226,-1284),
// strip axis (31.3,33.3) -> ry=-0.8175 turns local +X to that direction;
// ends (-237.0,-1295.7)..(-215.0,-1272.3), inside the walkway bbox
// x[-241.6,-210.3] z[-1300.8,-1267.5]; the 6.4 m slab may graze the loop
// legs (stylized overlap, K03/K08 precedent). EXISTS check: 0 'mosaic'
// mentions in landmarks.json / landmarks.js / landmarks2.js /
// landmarks_x/index.js, no mosaic module. Local space: origin = strip
// centre, ground y=0, FRONT=+Z, Y up, metres; strip runs along local X.
// One vertex-coloured BufferGeometry, never throws. Structure: low stone
// curb slab, 20x3 ceramic tile field (terracotta/cream checker + teal
// accents), two terracotta/teal medallion diamonds, stone end steps, two
// planted wall-planters.
export const META = {
  id: 'mosaic_road',
  name: 'Lối gạch men Yên Phụ – Trần Nhật Duật',
  x: -226, z: -1284, ry: -0.8175,
  width: 33, depth: 6.4, height: 1.1,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], wall: [0.72, 0.64, 0.45],
  tile: [0.26, 0.29, 0.27], red: [0.55, 0.16, 0.12], stone: [0.66, 0.64, 0.60],
  cream: [0.78, 0.75, 0.68], gold: [0.80, 0.65, 0.25], bronze: [0.45, 0.36, 0.20],
  dark: [0.15, 0.10, 0.08], wood: [0.35, 0.22, 0.14],
  terracotta: [0.72, 0.36, 0.22], teal: [0.18, 0.42, 0.45],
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

    // low stone curb slab the mosaic is set into (33 x 6.4, 0.22 high)
    boxT(A, 0, 0, 0, 33, 0.22, 6.4, C.stone);

    // ceramic tile field: 20 x 3 tiles of 1.55 x 1.6 m at y=0.23,
    // terracotta/cream checker with a teal accent every 4th centre tile
    for (let c = 0; c < 20; c++) {
      const x0 = -15.5 + c * 1.55, x1 = x0 + 1.55;
      for (let r = 0; r < 3; r++) {
        const z0 = -2.4 + r * 1.6, z1 = z0 + 1.6;
        let col = ((c + r) % 2 === 0) ? C.terracotta : C.cream;
        if (r === 1 && c % 4 === 2) col = C.teal;
        q(A, [x0, 0.23, z0], [x1, 0.23, z0], [x1, 0.23, z1], [x0, 0.23, z1], 0, 1, 0, col);
      }
    }

    // two medallion diamonds (4 tris each) straddling the centre line
    for (const mx of [-11, 11]) {
      const cc = [mx, 0.24, 0], cw = [mx - 1.6, 0.24, 0], ce = [mx + 1.6, 0.24, 0];
      const cn = [mx, 0.24, -1.6], cs = [mx, 0.24, 1.6];
      tri(A, cc, cw, cn, 0, 1, 0, C.terracotta);
      tri(A, cc, cn, ce, 0, 1, 0, C.teal);
      tri(A, cc, ce, cs, 0, 1, 0, C.terracotta);
      tri(A, cc, cs, cw, 0, 1, 0, C.teal);
    }

    // stone end steps closing both ends of the strip
    for (const sx of [-1, 1]) boxT(A, sx * 16.9, 0, 0, 0.8, 0.35, 6.4, C.stone);

    // two wall-planters with lawn tops near the ends
    for (const sx of [-1, 1]) {
      boxT(A, sx * 13.5, 0.22, 0, 2.0, 0.65, 2.0, C.wall);
      boxT(A, sx * 13.5, 0.87, 0, 1.6, 0.18, 1.6, C.lawn);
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
