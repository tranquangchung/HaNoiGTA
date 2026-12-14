// hang_day_stadium.js — K05 (WAVE 7): Sân vận động Hang Day, Phố Trịnh Hoài Đức.
//
// DATA ANCHOR (never invent — every coordinate below comes from the game's OSM data):
// Three kind:stadium tile buildings form ONE ring-shaped stadium complex open to
// the north (≈97 m gap) with a small ≈13 m gap west-southwest:
//   t_-5_-1 buildings[0] h16 levels5 (west band):
//     (-2116.8,-67.4) (-2110.4,-68.6) (-2108.1,-75.9) (-2102.3,-74.0)
//     (-2061.4,-196.5) (-2067.4,-198.5) (-2066.4,-202.0) (-2071.5,-206.4)
//   t_-5_-1 buildings[7] h16 levels5 (south band):
//     (-2114.0,-54.6) (-2106.4,-59.2) (-2102.7,-53.1) (-2086.1,-47.8)
//     (-2087.6,-43.0) (-2030.3,-26.1) (-2023.3,-19.0) (-2026.1,-17.2) (-2106.6,-42.3)
//   t_-4_-1 buildings[2] h9.6 levels3 (east C-arc, joins the south band at (-2023.3,-19.0)):
//     (-2029.0,-33.0) (-2030.3,-26.1) (-2023.3,-19.0) (-2013.5,-25.1) (-2011.1,-21.2)
//     (-1986.4,-37.0) (-1973.6,-77.7) (-1977.1,-78.6) (-1976.3,-81.1) (-1972.8,-80.2)
//     (-1961.2,-115.2) (-1964.6,-116.2) (-1963.8,-118.7) (-1960.4,-117.8)
//     (-1947.8,-158.2) (-1960.1,-184.2) (-1965.1,-192.6) (-1976.4,-196.2)
//     (-1979.6,-186.5) (-1964.6,-156.4) (-2000.4,-49.5)
// Streets (verified outside the bands, infield road-free): Phố Trịnh Hoài Đức
// (way 9000, cls 3) runs NNW–SSE ~6 m west of the west band's footway; a
// residential 5.5 m way hugs the south band; a service road runs E–W straight
// through the north gap (the main entrance side).
//
// INTERNAL TRUTH: the real Hang Day stadium sits at lat ≈21.007, OUTSIDE the map
// limits (lat 21.01..21.075). The game's own OSM data places this complex on
// Phố Trịnh Hoài Đức inside the limits — the data is authoritative here, same
// precedent as thu_le_zoo_gate.js.
//
// COLLIDER NOTE: META width/depth = the complex bbox (x -2116.8..-1947.8,
// z -206.4..-17.2). houses.js already gives every tile building a bbox-AABB
// collider, and the west band's box already clips the street shoulder (street
// centreline lies inside that bbox for z -92..-206), so the complex-bbox
// collider blocks no street beyond existing data behaviour; colH 18 = stand
// height (floodlight masts are thin, excluded from the collider).
//
// The model extrudes the three exact OSM rings (inflated 0.6 m outward so the
// shells swallow the tile boxes without coplanar z-fighting) to heights above
// the tile heights (17.5 > 16, 11 > 9.6), adds cornices/ribbons, an infield
// pitch+track, 4 floodlight masts, the north gate across the gap, fences and a
// WSW kiosk. ExtrudeGeometry/ShapeGeometry precedent: osm/landmarks.js.
//
// GZ23 REBUILD (WAVE 86b, THAM_VAN v10 cham 2/10 — "kín mít hộp chữ nhật"):
// the sealed box becomes an open stadium bowl — tiered spectator decks +
// steel canopies with ribbed soffit along the inner face of each band (anh
// 1/2: hang ghế xanh dương, vòm bê tông vàng-be), perimeter mesh fence on the
// outer face, north gate passage OPENED with a club banner (canvas face,
// node-safe null), bowl seat tiers + lane-marked track + goals + big screen,
// walkway apron out to the stands, extra entrance-road trees. META /
// footprint / collider UNCHANGED — bands still cover the tile boxes (17.5 >
// 16, 11 > 9.6). Draws: 1 merged mesh + 2 banner faces.
export const META = {
  id: 'hang_day_stadium',
  name: 'Sân vận động Hang Day',
  x: -2032.3, z: -101.8, ry: 0,
  width: 170, depth: 190, height: 32, colH: 18,
};

const CX = -2032.3, CZ = -101.8; // world → local: lx = wx - CX, lz = wz - CZ
const LX = (x) => x - CX, LZ = (z) => z - CZ;

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  conc: [0.62, 0.60, 0.56], concLt: [0.74, 0.72, 0.67], wall: [0.80, 0.78, 0.73],
  white: [0.87, 0.86, 0.82], trim: [0.91, 0.90, 0.86], glass: [0.16, 0.22, 0.28],
  seatB: [0.20, 0.38, 0.55], seatG: [0.22, 0.42, 0.28], pitch: [0.25, 0.48, 0.24],
  track: [0.60, 0.32, 0.22], iron: [0.55, 0.56, 0.58], dark: [0.12, 0.11, 0.10],
  red: [0.68, 0.16, 0.12], yellow: [0.85, 0.65, 0.13], lamp: [0.95, 0.93, 0.80],
  roof: [0.45, 0.47, 0.50],
  // GZ23 (anh that): be tong vang-be, ghe do, thp, luoi hàng rào, xanh CLB
  beige: [0.79, 0.72, 0.54], beigeLt: [0.85, 0.79, 0.66], seatR: [0.55, 0.16, 0.13],
  steel: [0.48, 0.49, 0.51], fence: [0.16, 0.18, 0.19], clubB: [0.09, 0.21, 0.37],
  // Y16 (fp3) gate-plaza shading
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
const SEG = 28;
function ep(a, b, i) { const t = (i / SEG) * Math.PI * 2; return [a * Math.cos(t), b * Math.sin(t)]; }
// elliptical band between ring r1@y1 (lower) and r2@y2 (upper), centred (cx,cz);
// mode: 'wall' radial normal, 'flat' up normal
function ringC(A, cx, cz, r1, y1, r2, y2, c, mode) {
  for (let i = 0; i < SEG; i++) {
    const tm = ((i + 0.5) / SEG) * Math.PI * 2, ct = Math.cos(tm), st = Math.sin(tm);
    const p1 = ep(r1[0], r1[1], i), p2 = ep(r1[0], r1[1], i + 1);
    const p3 = ep(r2[0], r2[1], i + 1), p4 = ep(r2[0], r2[1], i);
    const P1 = [p1[0] + cx, y1, p1[1] + cz], P2 = [p2[0] + cx, y1, p2[1] + cz];
    const P3 = [p3[0] + cx, y2, p3[1] + cz], P4 = [p4[0] + cx, y2, p4[1] + cz];
    if (mode === 'flat') q(A, P1, P2, P3, P4, 0, 1, 0, c);
    else q(A, P1, P2, P3, P4, ct, 0, st, c);
  }
}
// elliptical disc centred (cx,cz) at height y
function fanC(A, cx, cz, a, b, y, c) {
  for (let i = 0; i < SEG; i++) {
    const p1 = ep(a, b, i), p2 = ep(a, b, i + 1);
    tri(A, [cx, y, cz], [p1[0] + cx, y, p1[1] + cz], [p2[0] + cx, y, p2[1] + cz], 0, 1, 0, c);
  }
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

// ---------------- the three OSM rings (world metres → local) ----------------
const RING_W = [[-2116.8, -67.4], [-2110.4, -68.6], [-2108.1, -75.9], [-2102.3, -74.0],
  [-2061.4, -196.5], [-2067.4, -198.5], [-2066.4, -202.0], [-2071.5, -206.4]]
  .map((p) => [LX(p[0]), LZ(p[1])]);
const RING_S = [[-2114.0, -54.6], [-2106.4, -59.2], [-2102.7, -53.1], [-2086.1, -47.8],
  [-2087.6, -43.0], [-2030.3, -26.1], [-2023.3, -19.0], [-2026.1, -17.2], [-2106.6, -42.3]]
  .map((p) => [LX(p[0]), LZ(p[1])]);
const RING_E = [[-2029.0, -33.0], [-2030.3, -26.1], [-2023.3, -19.0], [-2013.5, -25.1],
  [-2011.1, -21.2], [-1986.4, -37.0], [-1973.6, -77.7], [-1977.1, -78.6], [-1976.3, -81.1],
  [-1972.8, -80.2], [-1961.2, -115.2], [-1964.6, -116.2], [-1963.8, -118.7], [-1960.4, -117.8],
  [-1947.8, -158.2], [-1960.1, -184.2], [-1965.1, -192.6], [-1976.4, -196.2], [-1979.6, -186.5],
  [-1964.6, -156.4], [-2000.4, -49.5]].map((p) => [LX(p[0]), LZ(p[1])]);
const BANDS = [[RING_W, 17.5], [RING_S, 17.5], [RING_E, 11]];
const MASTS = [[-30, -70], [35, -55], [-55, 35], [25, 46]]; // infield floodlights
const PC = [-2, -8]; // pitch/track centre (local)

// push every vertex outward from the ring centroid by d (shells the tile box)
function inflate(ring, d) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  return ring.map((p) => {
    const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / L) * d, p[1] + (dz / L) * d];
  });
}
// extruded stand band: THREE.Shape ring → ExtrudeGeometry (y-up) → tint → acc
function band(THREE, A, ring, depth, y0, inf, wallC, roofC) {
  const pts = inflate(ring, inf);
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], -pts[i][1]);
  s.closePath();
  let g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // shape (x, -z) plane → world x/z, extrusion → +y
  g.translate(0, y0, 0);
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position, n = pos.count;
  const col = new Float32Array(n * 3), yTop = y0 + depth;
  for (let i = 0; i < n; i++) {
    const c = pos.getY(i) > yTop - 0.05 ? roofC : wallC;
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  pushGeo(A, g);
  g.dispose();
}
// merge a non-indexed geometry (position/normal/uv/color) into acc A
function pushGeo(A, g) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  const uv = g.attributes.uv ? g.attributes.uv.array : null, col = g.attributes.color.array;
  for (let i = 0; i < pos.length; i += 3) {
    const k = (i / 3) * 2;
    A.p.push(pos[i], pos[i + 1], pos[i + 2]);
    A.n.push(nor[i], nor[i + 1], nor[i + 2]);
    A.c.push(col[i], col[i + 1], col[i + 2]);
    if (uv) A.u.push(uv[k], uv[k + 1]); else A.u.push(0, 0);
  }
}
// Y16 (fp3): shade tree, trunk + 2 canopy boxes, base at ground y=0
function tree(A, x, z, s) {
  const t = 2.6 * s / 3.2;
  boxT(A, x, 0, z, 0.5, t, 0.5, C.trunk);
  boxT(A, x, t, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, t + 1.3 * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}
// low wall: vertical quad + thin top cap along (x0,z0)→(x1,z1)
function wallQ(A, x0, z0, x1, z1, y0, y1, c) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
  const nx = dz / L, nz = -dx / L;
  q(A, [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], nx, 0, nz, c);
  q(A, [x0, y1, z0], [x1, y1, z1], [x1 + nx * 0.5, y1, z1 + nz * 0.5], [x0 + nx * 0.5, y1, z0 + nz * 0.5], 0, 1, 0, c);
}

// ---- GZ23 helpers: open bowl (THAM_VAN v10) -------------------------------
// inward normal of ring edge i (toward the pitch centre PC)
function edgeN(p0, p1) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1;
  let nx = dz / L, nz = -dx / L;
  const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
  if ((PC[0] - mx) * nx + (PC[1] - mz) * nz < 0) { nx = -nx; nz = -nz; }
  return [nx, nz, dx / L, dz / L];
}
// tiered spectator decks along the inner face of a band (anh 2: blue seats,
// red accent tier); rear facade closes the gap up to the cornice
function standsRing(A, ring, h) {
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
    if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 6) continue;
    const [nx, nz] = edgeN(p0, p1);
    for (let k = 0; k < 3; k++) {
      const o0 = 0.8 + k * 2.3, o1 = 0.8 + (k + 1) * 2.3, y = 0.9 + k * 1.35;
      const seatC = k === 1 ? C.seatR : C.seatB;
      q(A, [p0[0] + nx * o0, y, p0[1] + nz * o0], [p1[0] + nx * o0, y, p1[1] + nz * o0],
        [p1[0] + nx * o1, y, p1[1] + nz * o1], [p0[0] + nx * o1, y, p0[1] + nz * o1], 0, 1, 0, seatC);
      q(A, [p0[0] + nx * o1, y, p0[1] + nz * o1], [p1[0] + nx * o1, y, p1[1] + nz * o1],
        [p1[0] + nx * o1, y + 1.35, p1[1] + nz * o1], [p0[0] + nx * o1, y + 1.35, p0[1] + nz * o1], nx, 0, nz, C.conc);
    }
    q(A, [p0[0] + nx * 0.75, 4.95, p0[1] + nz * 0.75], [p1[0] + nx * 0.75, 4.95, p1[1] + nz * 0.75],
      [p1[0] + nx * 0.75, h - 1.2, p1[1] + nz * 0.75], [p0[0] + nx * 0.75, h - 1.2, p0[1] + nz * 0.75], nx, 0, nz, C.beige);
  }
}
// steel-frame canopy over the seated stand (anh 1: ribbed beige soffit, no
// sealed flat roof); columns stand on the top tier deck
function canopyRing(A, ring, h) {
  const backY = h - 2.2, frontY = h - 4.6;
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1;
    if (L < 8) continue;
    const [nx, nz] = edgeN(p0, p1);
    const b0 = [p0[0] - nx * 1.2, backY, p0[1] - nz * 1.2], b1 = [p1[0] - nx * 1.2, backY, p1[1] - nz * 1.2];
    const f0 = [p0[0] + nx * 7.6, frontY, p0[1] + nz * 7.6], f1 = [p1[0] + nx * 7.6, frontY, p1[1] + nz * 7.6];
    q(A, b0, b1, f1, f0, 0, 1, 0, C.beigeLt);
    q(A, [b0[0], b0[1] - 0.22, b0[2]], [b1[0], b1[1] - 0.22, b1[2]],
      [f1[0], f1[1] - 0.22, f1[2]], [f0[0], f0[1] - 0.22, f0[2]], 0, -1, 0, C.beige);
    q(A, f0, f1, [f1[0], f1[1] - 0.7, f1[2]], [f0[0], f0[1] - 0.7, f0[2]], nx, 0, nz, C.trim);
    for (let te = 0.15; te < 0.95; te += 0.26) {
      const s0 = [b0[0] + (b1[0] - b0[0]) * te, backY - 0.26, b0[2] + (b1[2] - b0[2]) * te];
      const s1 = [f0[0] + (f1[0] - f0[0]) * te, frontY - 0.26, f0[2] + (f1[2] - f0[2]) * te];
      const ex = (dx / L) * 0.18, ez = (dz / L) * 0.18;
      q(A, [s0[0] - ex, s0[1], s0[2] - ez], [s0[0] + ex, s0[1], s0[2] + ez],
        [s1[0] + ex, s1[1], s1[2] + ez], [s1[0] - ex, s1[1], s1[2] - ez], 0, -1, 0, C.conc);
    }
    const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
    boxT(A, mx + nx * 6.8, 3.6, mz + nz * 6.8, 0.45, frontY - 0.7 - 3.6, 0.45, C.steel);
  }
}
// perimeter mesh fence: dark panel + steel posts on the OUTER face of each band
function fenceRing(A, ring) {
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1;
    if (L < 8) continue;
    let [nx, nz] = edgeN(p0, p1);
    nx = -nx; nz = -nz; // outward (away from the bowl)
    const o = 0.85;
    q(A, [p0[0] + nx * o, 0.3, p0[1] + nz * o], [p1[0] + nx * o, 0.3, p1[1] + nz * o],
      [p1[0] + nx * o, 2.3, p1[1] + nz * o], [p0[0] + nx * o, 2.3, p0[1] + nz * o], nx, 0, nz, C.fence);
    for (let t = 0.08; t < 0.99; t += 0.24) {
      boxT(A, p0[0] + dx * t + nx * o, 0, p0[1] + dz * t + nz * o, 0.22, 2.5, 0.22, C.steel);
    }
  }
}
// white goal frame + dark net hint, at the pitch ends (anh 2)
function goal(A, x, z, s) {
  boxT(A, x, 0.22, z - 3.6, 0.35, 2.4, 0.35, C.white);
  boxT(A, x, 0.22, z + 3.6, 0.35, 2.4, 0.35, C.white);
  boxT(A, x, 2.62, z, 0.35, 0.35, 7.55, C.white);
  q(A, [x + s * 0.4, 0.22, z - 3.6], [x + s * 0.4, 0.22, z + 3.6],
    [x + s * 0.4, 2.6, z + 3.6], [x + s * 0.4, 2.6, z - 3.6], s, 0, 0, C.fence);
}
// club banner on the gate beam (anh 1: blue ground, white text + round
// emblem); canvas face = +1 draw each; returns null under node (no document)
function bannerFace(THREE, text, z, ry) {
  try {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 64;
    const g = cv.getContext('2d');
    if (!g) return null;
    g.fillStyle = '#16365f'; g.fillRect(0, 0, 512, 64);
    g.strokeStyle = '#e8e6e0'; g.lineWidth = 3; g.strokeRect(3, 3, 506, 58);
    g.beginPath(); g.arc(40, 32, 20, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(40, 32, 12, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8e6e0'; g.font = 'bold 28px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 286, 34);
    const tx = new THREE.CanvasTexture(cv);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.4), new THREE.MeshBasicMaterial({ map: tx }));
    mesh.rotation.y = ry;
    mesh.position.set(8, 10.3, z);
    return mesh;
  } catch (e) { return null; }
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    if (!THREE.Shape || !THREE.ExtrudeGeometry) return null;
    const A = acc();
    // --- 3 OSM stand bands: beige concrete shell + white cornice + reveal ---
    for (const [ring, h] of BANDS) {
      band(THREE, A, ring, h, 0, 0.6, C.beige, C.beigeLt);
      band(THREE, A, ring, 1.35, h - 1.0, 0.85, C.trim, C.trim);
      band(THREE, A, ring, 0.7, h * 0.55, 0.72, C.conc, C.conc);
      standsRing(A, ring, h); // GZ23 tiered spectator decks (anh 2)
      canopyRing(A, ring, h); // GZ23 steel canopy, ribbed soffit (anh 1)
      fenceRing(A, ring);     // GZ23 perimeter mesh fence, outer face
    }
    // --- infield: walkway, track + lanes, pitch, touchline, bowl seat tiers ---
    ringC(A, PC[0], PC[1], [46.5, 34.5], 0.16, [57, 43], 0.16, C.concLt, 'flat');
    ringC(A, PC[0], PC[1], [44, 32], 0.18, [46.5, 34.5], 0.18, C.conc, 'flat');
    ringC(A, PC[0], PC[1], [36, 24], 0.26, [44, 32], 0.26, C.track, 'flat');
    ringC(A, PC[0], PC[1], [38.6, 26.2], 0.28, [39.0, 26.6], 0.28, C.white, 'flat');
    ringC(A, PC[0], PC[1], [41.4, 28.6], 0.28, [41.8, 29.0], 0.28, C.white, 'flat');
    fanC(A, PC[0], PC[1], 34, 22, 0.22, C.pitch);
    ringC(A, PC[0], PC[1], [33, 21], 0.30, [33.8, 21.8], 0.30, C.white, 'flat');
    ringC(A, PC[0], PC[1], [47.2, 35.4], 0.20, [47.2, 35.4], 1.10, C.seatB, 'wall');
    ringC(A, PC[0], PC[1], [47.2, 35.4], 1.10, [49.2, 37.0], 1.10, C.seatB, 'flat');
    ringC(A, PC[0], PC[1], [49.2, 37.0], 1.10, [49.2, 37.0], 2.00, C.seatR, 'wall');
    ringC(A, PC[0], PC[1], [49.2, 37.0], 2.00, [51.0, 38.4], 2.00, C.seatB, 'flat');
    goal(A, PC[0] - 32.5, PC[1], -1);
    goal(A, PC[0] + 32.5, PC[1], 1);
    // --- big screen on the east walkway (anh 2) ---
    boxT(A, 52.5, 0, -12.5, 0.6, 9.5, 0.6, C.steel);
    boxT(A, 52.5, 0, -3.5, 0.6, 9.5, 0.6, C.steel);
    boxT(A, 52.5, 9.5, -8, 1.0, 5.5, 9.6, C.dark);
    boxT(A, 52.5, 15.0, -8, 1.2, 0.5, 10.0, C.trim);
    // --- 4 floodlight masts ---
    for (const [mx, mz] of MASTS) {
      boxT(A, mx, 0, mz, 1.8, 30, 1.8, C.iron);
      boxT(A, mx, 30, mz, 5, 1.3, 2.4, C.dark);
      const dx = PC[0] - mx, dz = PC[1] - mz;
      if (Math.abs(dx) > Math.abs(dz)) {
        const xf = mx + Math.sign(dx) * 2.56;
        q(A, [xf, 30.1, mz - 2], [xf, 30.1, mz + 2], [xf, 31.2, mz + 2], [xf, 31.2, mz - 2], Math.sign(dx), 0, 0, C.lamp);
      } else {
        const zf = mz + Math.sign(dz) * 1.26;
        q(A, [mx - 2, 30.1, zf], [mx + 2, 30.1, zf], [mx + 2, 31.2, zf], [mx - 2, 31.2, zf], 0, 0, Math.sign(dz), C.lamp);
      }
    }
    // --- north gate across the ≈97 m gap: pylons + beam + club banner,
    //     passage OPEN (THAM_VAN sai #2: the sealed wall blocked the entry) ---
    boxT(A, -14, 0, -98.5, 4.5, 9, 4.5, C.beigeLt);
    boxT(A, 30, 0, -98.5, 4.5, 9, 4.5, C.beigeLt);
    boxT(A, 8, 9.0, -98.5, 48, 2.6, 3.4, C.beigeLt);
    boxT(A, 8, 11.6, -98.5, 49, 0.5, 4.0, C.trim);
    boxT(A, 8, 7.8, -100.4, 30, 1.2, 0.4, C.clubB); // sits on the pylon line, under the beam
    wallQ(A, -39, -104.4, -16, -100, 0, 3.2, C.concLt);
    wallQ(A, 32, -98.3, 55.7, -94.6, 0, 3.2, C.concLt);
    // --- Y16 (fp3) realism pass: flag poles flanking the gate pylons (gate
    // line z=-98.5, ~3 m clear of the wall ends) + 2 shade trees on the road
    // side; insertion-only, no existing vertex touched ---
    for (const fx of [-19, 35]) {
      boxT(A, fx, 0, -98.5, 0.3, 8, 0.3, C.iron);
      q(A, [fx + 0.15, 7.8, -98.6], [fx + 2.2, 7.45, -98.6], [fx + 2.2, 6.6, -98.6], [fx + 0.15, 6.95, -98.6], 0, 0, -1, C.red);
    }
    tree(A, -26, -107, 3.4); tree(A, 42, -104, 3.4);
    tree(A, -40, -110, 3.0); tree(A, 20, -112, 3.0); // GZ23 entrance-road shade
    // --- WSW kiosk in the ≈13 m gap between west and south bands (kept as
    //     the secondary gatehouse; main gate opened above) ---
    boxT(A, -80, 0, 40, 10, 5, 8, C.white);
    boxT(A, -80, 5, 40, 11, 0.7, 9, C.red);
    q(A, [-83, 0, 35.94], [-77, 0, 35.94], [-77, 3, 35.94], [-83, 3, 35.94], 0, 0, -1, C.dark);
    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    const group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    // GZ23 club banner on the gate beam, both faces (node-safe: null in smoke)
    const bfO = bannerFace(THREE, 'CÂU LẠC BỘ BÓNG ĐÁ HÀ NỘI', -100.35, Math.PI);
    const bfI = bannerFace(THREE, 'CÂU LẠC BỘ BÓNG ĐÁ HÀ NỘI', -96.65, 0);
    if (bfO) group.add(bfO);
    if (bfI) group.add(bfI);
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
