// cv14.js — BACKLOG WAVE 8 CV14: Vườn hoa Yersin (Yersin flower garden,
// x=842 z=1700, 70x53 m per cong_vien_osm.json). Wiring (import hunk +
// parkHide filter hunk + glob.add hunk) rides in CV14.patch, base play-v4.
// RING = OSM tile green/park polygon t_1_3 green[1] (extracted offline
// 2026-12-11 from play-v4 assets/osm): 10 pts, bbox 807..877 x 1673..1727
// = 70 x 54 m, matching the task 70x53 within 1 m. The ring is a leaning
// triangle (west tip ~(808,1686), NE corner ~(866,1675), SE corner
// ~(877,1723)); the lawn itself is the base green sheet (data.green renders
// it at y=0.035), so this file adds the garden furniture on top:
// inner promenade, 3 radial paths to the entrances, 12 flower beds
// (pip-verified inside the ring with 0.8 m corner margin, an offline script
// beds.py), tree row, benches, bollard lamps, low railing gapped at the
// three entrances, and a name board at the west (main) entrance.
// House suppression: probed 2026-12-11 — NO building centroid inside the
// ring (nearest blk centroids are 30+ m south, z<=1665); the green ring
// already keeps kit houses out (house_kit_build.js addRing). parkHide stays
// wired for safety, same call as CV02/CV13.
// World metres, ground y=0, Y up. One vertex-coloured BufferGeometry, never
// throws. No colliders (garden is walkable, same call as CV02/CV13).
export const GARDENS = [
  { name: "Vườn hoa Yersin", ring: [[808.3, 1684.4], [864.8, 1673.3], [867, 1673.9], [868.5, 1676], [876.8, 1722.3], [875.5, 1724.8], [869.5, 1726.6], [807.7, 1689.5], [807.1, 1686.3], [808.3, 1684.4]] },
];

// entrance points on the ring: west tip (main, faces the 775,1683 road +
// the 809,1688 footway loop), NE corner (808,1673->919,1653 footway side),
// SE corner (869,1724->864,1733 footway). All pip-verified inside.
const ENTRANCES = [[810, 1687.5], [864, 1678], [870, 1718]];

// flower-bed centres: 4 along the west path, 4 along the SE path, 4 along
// the NE path (3.9 m perpendicular offsets, beds.py-verified, all inside
// with margin). Bed yaw 0.44 rad = the park's long (W->SE) axis.
const BEDS = [[833.7, 1688.0], [832.3, 1695.7], [824.9, 1686.3], [823.4, 1694.0],
  [852.5, 1706.5], [857.9, 1700.9], [859.9, 1713.6], [865.3, 1708.0],
  [856.3, 1689.8], [851.2, 1683.9], [861.3, 1685.5], [856.2, 1679.6]];
const BED_RY = 0.44;
const FLOWERS = [
  [0.72, 0.13, 0.10], // fRed    — probe gate counts these
  [0.85, 0.68, 0.10], // fYellow — probe gate
  [0.78, 0.35, 0.50], // fPink   — probe gate
  [0.92, 0.90, 0.84], // fWhite  (report-only, close to lamp head colour)
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  pave: [0.76, 0.73, 0.66], leaf: [0.27, 0.45, 0.22], leafDk: [0.16, 0.30, 0.14],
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

// ---------------- the garden (one merged vertex-coloured mesh) -------------
function garden(A, g, gi) {
  const ring = g.ring, nrm = normalsOf(ring);
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  const sd0 = gi * 977; // jitter seed

  // inner promenade: 3 m walk band just inside the boundary
  const walk = ringWalk(ring, nrm, 3);
  bandWalk(A, walk, -3.6, -0.9, 0.06);

  // radial paths: centre -> the three entrances (y 0.065 > promenade 0.06,
  // no z-fight where they cross)
  for (const e of ENTRANCES) seg(A, cx, cz, e[0], e[1], 2.6, 0.065);

  // tree row along the boundary (12 m spacing, 6.2 m inside)
  const tw = ringWalk(ring, nrm, 12);
  for (let i = 0; i < tw.length; i++) {
    const p = tw[i], j = h1(sd0 + i);
    const x = p.x - p.nx * 6.2, z = p.z - p.nz * 6.2;
    boxR(A, x, 0, z, 0, 0.35, 2.4, 0.35, C.trunk);
    const s = 2.6 + j * 0.9;
    boxR(A, x, 2.4, z, j * 3.14, s, s * 0.85, s, j < 0.5 ? C.leaf : C.leafDk);
    boxR(A, x, 2.4 + s * 0.85 - 0.3, z, j * 2.2, s * 0.6, s * 0.5, s * 0.6, C.leaf);
  }

  // benches facing the middle (26 m spacing, 4.6 m inside)
  const bw = ringWalk(ring, nrm, 26);
  for (let i = 0; i < bw.length; i++) {
    const p = bw[i];
    const ry = Math.atan2(-p.tz, p.tx);
    const x = p.x - p.nx * 4.6, z = p.z - p.nz * 4.6;
    boxR(A, x, 0.4, z, ry, 1.8, 0.09, 0.55, C.wood);                            // seat
    boxR(A, x + p.nx * 0.26, 0.49, z + p.nz * 0.26, ry, 1.8, 0.45, 0.08, C.wood); // back
    boxR(A, x - p.tx * 0.7, 0, z - p.tz * 0.7, ry, 0.1, 0.4, 0.5, C.post);      // legs
    boxR(A, x + p.tx * 0.7, 0, z + p.tz * 0.7, ry, 0.1, 0.4, 0.5, C.post);
  }

  // bollard lamps (45 m spacing, 4 m inside)
  const lw = ringWalk(ring, nrm, 45);
  for (let i = 0; i < lw.length; i++) {
    const p = lw[i];
    const x = p.x - p.nx * 4.0, z = p.z - p.nz * 4.0;
    boxR(A, x, 0, z, 0, 0.12, 3.2, 0.12, C.post);
    boxR(A, x, 3.2, z, 0, 0.3, 0.25, 0.3, C.head);
  }

  // 12 flower beds (the vườn hoa signature): hedge rim + two flower masses
  for (let i = 0; i < BEDS.length; i++) {
    const b = BEDS[i];
    boxR(A, b[0], 0, b[1], BED_RY, 3.6, 0.35, 2.6, C.leafDk);                 // hedge rim
    boxR(A, b[0], 0.35, b[1], BED_RY, 2.9, 0.28, 1.9, FLOWERS[i % 4]);        // flower mass
    boxR(A, b[0], 0.63, b[1], BED_RY, 1.6, 0.22, 1.0, FLOWERS[(i + 2) % 4]);  // inner tuft
  }

  // low railing at the boundary, gapped <4.5 m at the three entrances
  const nearEnt = (p) => ENTRANCES.some((e) => Math.hypot(p.x - e[0], p.z - e[1]) < 4.5);
  railWalk(A, walk, -0.35, 0.85, 1.0, nearEnt);
  railWalk(A, walk, -0.35, 0.45, 0.55, nearEnt);
  const pw = ringWalk(ring, nrm, 10);
  for (const p of pw) {
    if (nearEnt(p)) continue;
    boxR(A, p.x - p.nx * 0.35, 0, p.z - p.nz * 0.35, 0, 0.09, 1.05, 0.09, C.post);
  }

  // name board at the west (main) entrance, facing out to the road; no text
  const W = ENTRANCES[0];
  const sd = Math.atan2(W[1] - cz, W[0] - cx);
  const dW = Math.hypot(W[0] - cx, W[1] - cz);
  const bxp = cx + Math.cos(sd) * (dW - 6), bzp = cz + Math.sin(sd) * (dW - 6);
  const ry = -sd + Math.PI / 2, co = Math.cos(ry), si = Math.sin(ry);
  const put = (lx, lz) => [bxp + lx * co + lz * si, bzp - lx * si + lz * co];
  for (const lx of [-1.5, 1.5]) {
    const p = put(lx, 0);
    boxR(A, p[0], 0, p[1], ry, 0.12, 1.9, 0.12, C.post);
  }
  boxR(A, bxp, 1.0, bzp, ry, 3.4, 1.0, 0.1, C.board);
  const pIn = put(0, 0.07);
  boxR(A, pIn[0], 1.25, pIn[1], ry, 3.0, 0.5, 0.04, C.white);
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
    group.name = 'cv14_parks';
    group.add(new THREE.Mesh(geo, kitMat(THREE)));
    group.userData.tris = A.p.length / 9;
    return group;
  } catch (e) {
    return null;
  }
}