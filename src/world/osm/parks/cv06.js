// cv06.js — BACKLOG WAVE 8 CV06: four flower gardens (Vườn hoa Nguyễn Đình
// Thi, Hoàng Cầu, Trần Quang Diệu, Lý Tự Trọng), hand-built for ?map=osm.
// Conventions follow CV02.patch (fp4): ONE self-contained file per task in
// src/world/osm/parks/, exports parkHide(b) (building centroid pip vs the
// park rings -> suppress the stand-in building) and buildPark(THREE) ->
// THREE.Group. The base tree has no parks/ loader; index.js wiring (import +
// filter hunk + glob.add hunk) rides in CV06.patch.
// RINGS = the OSM tile green/park polygons, extracted offline 2026-12-11 from
// play-v5-wip assets/osm: t_-6_-4 green[0] (Nguyen Dinh Thi), t_-7_2 green[1]
// (Hoang Cau), t_-6_3 green[1] (Tran Quang Dieu), t_-4_-4 green[25] (Ly Tu
// Trong). cong_vien_osm.json does not exist in the tree, so the tile data IS
// the OSM position source (same method CV02 used to union its rings).
// House suppression: in t_-4_-4 buildings 42/43/58 have centroids inside the
// Ly Tu Trong ring -> parkHide removes them (WAVE 8 rule "if houses stand on
// the park, remove only those"); the other three gardens have NO building
// centroid inside their ring (probed 2026-12-11, see done.txt).
// Per garden: inner promenade band, 4 radial paths, tree row + benches +
// bollard lamps on the promenade, low railing on the outer edge (gapped at
// the four path entrances) and a name board at the south entrance.
// World metres, ground y=0, Y up. One vertex-coloured BufferGeometry, never
// throws. No colliders (garden is walkable, same call as CV02).
export const GARDENS = [
  { name: 'Vườn hoa Nguyễn Đình Thi', ring: [[-2855.1, -1618.3], [-2873.2, -1613.4], [-2859.3, -1607], [-2799.4, -1573.4], [-2799.9, -1585.8], [-2801.7, -1593.3], [-2804.8, -1601.7], [-2809.3, -1607.7], [-2815.1, -1613.2], [-2821, -1616.7], [-2828.9, -1619.5], [-2842, -1620.2], [-2855.1, -1618.3]] },
  { name: 'Vườn hoa Hoàng Cầu', ring: [[-3282.6, 1367.1], [-3290.7, 1363.4], [-3304.1, 1354.4], [-3312.2, 1345.9], [-3314.6, 1341.9], [-3318.4, 1329.8], [-3319, 1318.5], [-3318.3, 1312.2], [-3314.6, 1299.1], [-3305.8, 1286.3], [-3300.2, 1282], [-3293.6, 1278.4], [-3279.1, 1273.7], [-3272.9, 1273.2], [-3264.1, 1274.5], [-3254.9, 1277.5], [-3246.8, 1281.9], [-3238.2, 1289], [-3233.7, 1295.1], [-3228.3, 1304.6], [-3225.7, 1313.5], [-3225.7, 1324.5], [-3225, 1329.3], [-3223.8, 1331.9], [-3202, 1340.8], [-3190.7, 1343.9], [-3214.7, 1351.7], [-3237.1, 1352.8], [-3253.6, 1355.5], [-3278.1, 1368.6], [-3282.6, 1367.1]] },
  { name: 'Vườn hoa Trần Quang Diệu', ring: [[-2964.4, 1630.9], [-2942.9, 1612], [-2929.3, 1594.9], [-2895.7, 1613.7], [-2870.9, 1575.9], [-2863.2, 1562.4], [-2817.2, 1589.8], [-2827.2, 1605.9], [-2839.5, 1634.7], [-2852, 1650.4], [-2873.1, 1666.3], [-2923.4, 1677], [-2964.4, 1630.9]] },
  { name: 'Vườn hoa Lý Tự Trọng', ring: [[-1825.4, -1636.3], [-1863.8, -1636.6], [-1864.7, -1608.2], [-1866.3, -1593.5], [-1876.8, -1568.5], [-1879.2, -1564.4], [-1883.2, -1560], [-1884.9, -1554.9], [-1885.9, -1546.9], [-1853.5, -1544.8], [-1772.9, -1543.5], [-1759.4, -1544.3], [-1749.9, -1546.1], [-1745.3, -1548.9], [-1742.5, -1552.5], [-1739.8, -1563.2], [-1737.5, -1578], [-1727.1, -1604.1], [-1717.4, -1620.9], [-1714.7, -1627.1], [-1713.9, -1634.3], [-1715.8, -1638.6], [-1720.6, -1641.8], [-1724.1, -1641.7], [-1738.6, -1637.8], [-1750.2, -1635.9], [-1763.2, -1635.1], [-1825.4, -1636.3]] },
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  pave: [0.76, 0.73, 0.66], leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17],
  trunk: [0.35, 0.26, 0.18], wood: [0.48, 0.35, 0.22], post: [0.23, 0.23, 0.23],
  head: [0.95, 0.90, 0.75], board: [0.18, 0.42, 0.20], white: [0.88, 0.86, 0.80],
};
function acc() { return { p: [], n: [], c: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  for (const p of [p0, p1, p2, p0, p2, p3]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
}
// oriented solid: centre (cx,cz), base y0, yaw ry, size w x h x d; top + 4 sides
function boxR(A, cx, y0, cz, ry, w, h, d, c) {
  const co = Math.cos(ry), si = Math.sin(ry), hw = w / 2, hd = d / 2, y1 = y0 + h;
  const px = (lx, lz) => [cx + lx * co + lz * si, cz - lx * si + lz * co];
  const b00 = px(-hw, -hd), b10 = px(hw, -hd), b11 = px(hw, hd), b01 = px(-hw, hd);
  const t = (b) => [b[0], y1, b[1]];
  q(A, t(b00), t(b10), t(b11), t(b01), 0, 1, 0, c);
  q(A, [b01[0], y0, b01[1]], [b11[0], y0, b11[1]], t(b11), t(b01), si, 0, co, c);
  q(A, [b10[0], y0, b10[1]], [b00[0], y0, b00[1]], t(b00), t(b10), -si, 0, -co, c);
  q(A, [b11[0], y0, b11[1]], [b10[0], y0, b10[1]], t(b10), t(b11), co, 0, -si, c);
  q(A, [b00[0], y0, b00[1]], [b01[0], y0, b01[1]], t(b01), t(b00), -co, 0, si, c);
}
// straight path ribbon on the ground, width w, top at y
function seg(A, ax, az, bx, bz, w, y) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ux = -dz / L * w / 2, uz = dx / L * w / 2;
  q(A, [ax + ux, y, az + uz], [ax - ux, y, az - uz], [bx - ux, y, bz - uz], [bx + ux, y, bz + uz], 0, 1, 0, C.pave);
}
// point in ring (even-odd)
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
// WAVE 8 rule: a building whose centroid stands inside a garden ring is a
// stand-in on the park -> suppress it. Returns true = hide.
export function parkHide(b) {
  const rg = b && b.ring;
  if (!rg || rg.length < 3) return false;
  let mx = 0, mz = 0;
  for (const p of rg) { mx += p[0]; mz += p[1]; }
  mx /= rg.length; mz /= rg.length;
  return GARDENS.some((g) => pip(mx, mz, g.ring));
}
// per-vertex outward unit normals (winding-independent)
function normalsOf(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    if (nx * (p[0] - cx) + nz * (p[1] - cz) < 0) { nx = -nx; nz = -nz; }
    return [nx, nz];
  });
}
// arc-length walk of the ring: {x,z,nx,nz,tx,tz} every `step` metres
function ringWalk(ring, nrm, step) {
  let per = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const n = Math.max(8, Math.floor(per / step)), out = [];
  let accLen = 0, i = 0;
  for (let s = 0; s < n; s++) {
    const target = (s / n) * per;
    while (i < ring.length - 1) {
      const a = ring[i], b = ring[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (accLen + L >= target || i === ring.length - 2) break;
      accLen += L; i++;
    }
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = Math.min(1, Math.max(0, (target - accLen) / L));
    const na = nrm[i], nb = nrm[(i + 1) % ring.length];
    out.push({
      x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
      nx: na[0] + (nb[0] - na[0]) * t, nz: na[1] + (nb[1] - na[1]) * t,
      tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L,
    });
  }
  return out;
}
// horizontal ribbon between two normal offsets of a walked ring
function bandWalk(A, pts, offA, offB, y) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], r = pts[i + 1];
    q(A, [p.x + p.nx * offA, y, p.z + p.nz * offA], [p.x + p.nx * offB, y, p.z + p.nz * offB],
      [r.x + r.nx * offB, y, r.z + r.nz * offB], [r.x + r.nx * offA, y, r.z + r.nz * offA], 0, 1, 0, C.pave);
  }
}
// vertical ribbon (railing) at a normal offset, y0..y1, facing outward
function railWalk(A, pts, off, y0, y1, skip) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], r = pts[i + 1];
    if (skip && (skip(p) || skip(r))) continue;
    q(A, [p.x + p.nx * off, y1, p.z + p.nz * off], [r.x + r.nx * off, y1, r.z + r.nz * off],
      [r.x + r.nx * off, y0, r.z + r.nz * off], [p.x + p.nx * off, y0, p.z + p.nz * off],
      p.nx, 0, p.nz, C.post);
  }
}
function h1(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

// ---------------- one garden ------------------------------------------------
function garden(A, g, gi) {
  const ring = g.ring, nrm = normalsOf(ring);
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  // four radial paths: centre -> bbox edge midpoints
  const mids = [[(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]];
  for (const m of mids) seg(A, cx, cz, m[0], m[1], 2.6, 0.06);
  const walk = ringWalk(ring, nrm, 3);
  // inner promenade band (inside the boundary)
  bandWalk(A, walk, -3.6, -0.9, 0.06);
  // tree row + benches + lamps on the promenade
  const tw = ringWalk(ring, nrm, 12);
  tw.forEach((p, i) => {
    const s = 2.6 + h1(gi * 97 + i) * 0.9;
    const x = p.x + p.nx * -6.2, z = p.z + p.nz * -6.2;
    boxR(A, x, 0, z, 0, 0.35, 2.4, 0.35, C.trunk);
    boxR(A, x, 2.4, z, 0, s, 1.5, s, C.leaf);
    boxR(A, x, 3.6, z, 0, s * 0.65, 1.0, s * 0.65, C.leafDk);
  });
  const bw = ringWalk(ring, nrm, 26);
  bw.forEach((p) => {
    const ry = Math.atan2(-p.tz, p.tx), x = p.x + p.nx * -4.6, z = p.z + p.nz * -4.6;
    boxR(A, x, 0.42, z, ry, 1.7, 0.08, 0.45, C.wood);            // seat
    boxR(A, x + p.nx * 0.22, 0.42, z + p.nz * 0.22, ry, 1.7, 0.5, 0.08, C.wood); // back
    boxR(A, x, 0, z, ry, 1.5, 0.42, 0.4, C.post);                // legs block
  });
  const lw = ringWalk(ring, nrm, 45);
  lw.forEach((p) => {
    const x = p.x + p.nx * -4.0, z = p.z + p.nz * -4.0;
    boxR(A, x, 0, z, 0, 0.12, 3.2, 0.12, C.post);
    boxR(A, x, 3.2, z, 0, 0.4, 0.35, 0.4, C.head);
  });
  // low railing on the outer edge, gapped where the paths enter
  const near = (p) => mids.some((m) => {
    const dx = m[0] - cx, dz = m[1] - cz, L = Math.hypot(dx, dz) || 1;
    const t = ((p.x - cx) * dx + (p.z - cz) * dz) / (L * L);
    const px = cx + dx * t, pz = cz + dz * t;
    return t > 0 && Math.hypot(p.x - px, p.z - pz) < 4.5;
  });
  railWalk(A, walk, -0.35, 0.85, 1.0, near);
  railWalk(A, walk, -0.35, 0.45, 0.55, near);
  const pw = ringWalk(ring, nrm, 10);
  pw.forEach((p) => { if (!near(p)) boxR(A, p.x + p.nx * -0.35, 0, p.z + p.nz * -0.35, 0, 0.08, 1.0, 0.08, C.post); });
  // name board at the south entrance (max-z path midpoint)
  const sm = mids[1];
  const sd = Math.atan2(sm[1] - cz, sm[0] - cx);
  const bx = cx + Math.cos(sd) * (Math.hypot(sm[0] - cx, sm[1] - cz) - 6), bz = cz + Math.sin(sd) * (Math.hypot(sm[0] - cx, sm[1] - cz) - 6);
  const ry = -sd + Math.PI / 2;
  for (const s of [-1, 1]) boxR(A, bx + Math.cos(ry) * s * 1.5, 0, bz - Math.sin(ry) * s * 1.5, ry, 0.12, 2.2, 0.12, C.post);
  boxR(A, bx, 1.1, bz, ry, 3.4, 1.0, 0.1, C.board);
  boxR(A, bx, 1.35, bz + 0.0, ry, 3.0, 0.5, 0.12, C.white);
}

export function buildPark(THREE) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    GARDENS.forEach((g, gi) => garden(A, g, gi));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
    geo.computeBoundingSphere();
    const group = new THREE.Group();
    group.name = 'cv06_parks';
    group.add(new THREE.Mesh(geo, kitMat(THREE)));
    return group;
  } catch (e) { return null; }
}