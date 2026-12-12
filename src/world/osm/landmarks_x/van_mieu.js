// van_mieu.js — WAVE 4 L02: Văn Miếu – Quốc Tử Giám (Temple of Literature),
// full-grounds hand-built landmark for ?map=osm. Anchors from the OSM tiles
// (t_-4_0 / t_-4_-1; equirectangular origin Hoan Kiem 21.0288/105.8525,
// x=east z=south+, TILE=500): main-gate blk (-1765.4, 127.6) 10x10 h12.8 —
// hidden by the items.vanMieuMon (-1765.5, 128.7) ring (landmarks.js MODELLED;
// the gate is NOT rebuilt here — lead scope check), POI "Nghi môn" (-1777,
// 156), POI "Khu
// Thái Học" (-1700.3, -92.5); ponds (-1719.1, 8.3) 33x21 + (-1716.8, -5.2)
// 30x12 + stele-garden water (-1774.7, 91.6) / (-1754.2, 36.3) / (-1732.7,
// 106.2); lawns (-1746.3, 105.5) / (-1761.2, 92.8); Thái Học park (-1730.4,
// -94.1) 111x164. Campus axis runs S->N: street-side Nghi Mon, the existing
// modelled Đại Mon gate on the south wall, stele garden + twin ponds + Khue Van Cac centre, Minh Đường and
// the Thái Học courtyard north. Local space: origin = footprint centre
// (-1730, -17.5), ground y=0, FRONT=+Z (south, street side), Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: ochre perimeter wall + dark tile cap (south wall leaves a 16 m
// gap framing the existing modelled Đại Mon gate), free-standing
// 3-arch Nghi Mon, 6 stele pavilions (tortoise base + slab + red canopy) in
// the east garden, stone bridge over the twin ponds, Minh Đường colonnade
// hall, Thái Học courtyard (ceremonial gate, main hall + 2 side halls, bronze
// burners). ~1.1k tris. The Khue Van Cac at the campus centre is NOT rebuilt
// here — the modelled khueVanCac landmark (landmarks2.js, MODELLED list)
// already stands on that spot inside the footprint (lead ruling 2026-12-11:
// skip if exists well — removes a double-render).
export const META = {
  id: 'van_mieu',
  name: 'Văn Miếu – Quốc Tử Giám',
  x: -1730.0, z: -17.5, ry: 0,
  width: 124, depth: 300, height: 14,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  ochre: [0.75, 0.58, 0.26], gold: [0.82, 0.63, 0.16], roofDark: [0.24, 0.23, 0.21],
  red: [0.60, 0.13, 0.10], stone: [0.62, 0.60, 0.55], dark: [0.10, 0.09, 0.08],
  bronze: [0.38, 0.34, 0.20],
  // GG02 (WAVE 50b): foliage sấu/bàng/xà cừ (dark, not bright green), trunk,
  // well timber, mossy well stone.
  leafSau: [0.30, 0.47, 0.20], leafBang: [0.34, 0.50, 0.23], leafXa: [0.25, 0.42, 0.17],
  trunk: [0.33, 0.26, 0.19], wood: [0.45, 0.33, 0.20], stoneMoss: [0.46, 0.45, 0.40],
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
// hip roof, ridge along X: eave rect (w x d) at y0 rising h to a short ridge
// (rf = ridge fraction of w). 4 slope quads (hip faces are thin coplanar
// quads via an edge midpoint, so q()'s winding fix always has 4 distinct pts)
// + dark ridge cap.
function roofHip(A, cx, y0, cz, w, d, h, c, rf) {
  const r = w * (rf == null ? 0.12 : rf) / 2, y1 = y0 + h, ny = 0.72, ns = 0.69;
  const E00 = [cx - w / 2, y0, cz - d / 2], E10 = [cx + w / 2, y0, cz - d / 2];
  const E11 = [cx + w / 2, y0, cz + d / 2], E01 = [cx - w / 2, y0, cz + d / 2];
  const R0 = [cx - r, y1, cz], R1 = [cx + r, y1, cz];
  const mER = [(cx + w / 2 + cx + r) / 2, (y0 + y1) / 2, cz], mWR = [(cx - w / 2 + cx - r) / 2, (y0 + y1) / 2, cz];
  q(A, E00, E10, R1, R0, 0, ny, ns, c);   // south slope
  q(A, E11, E01, R0, R1, 0, ny, -ns, c);  // north slope
  q(A, E10, E11, R1, mER, ns, ny, 0, c);  // east hip
  q(A, E01, E00, R0, mWR, -ns, ny, 0, c); // west hip
  boxT(A, cx, y1 - 0.12, cz, 2 * r + 0.7, 0.42, 0.55, C.roofDark);
}
// perimeter wall run: ochre body + dark tile cap
function wall(A, cx, cz, w, d, h) {
  boxT(A, cx, 0, cz, w, h, d, C.ochre);
  boxT(A, cx, h, cz, w + 0.4, 0.45, d + 0.7, C.roofDark);
}
// Đại Mon gate house on the south wall: solid body (swallows the OSM gate
// blk), 3 dark bays on both faces, red lintel band, dark-tile hip roof
// NOTE: the Đại Mon gate itself is NOT built here — landmarks.js already
// models it (vanMieuMon, MODELLED list; its landmarks.json ring iconHides the
// OSM gate blk). The south wall leaves a 16 m gap at lx -35.4 for that gate.
// Nghi Mon: free-standing 3-arch street gate, tall central arch
function nghiMon(A, cx, cz) {
  const w = 13, d = 3.4;
  boxT(A, cx, 0, cz, w, 6.2, d, C.ochre);
  for (const s of [1, -1]) {
    const zf = cz + s * (d / 2 + 0.02);
    for (const ax of [-4.2, 0, 4.2]) {
      const ah = ax === 0 ? 4.9 : 4.2;
      q(A, [cx + ax - 1.5, 0, zf], [cx + ax + 1.5, 0, zf], [cx + ax + 1.5, ah, zf], [cx + ax - 1.5, ah, zf], 0, 0, s, C.dark);
    }
  }
  boxT(A, cx, 6.2, cz, w + 0.6, 0.6, d + 0.6, C.red);
  roofHip(A, cx, 6.8, cz, w + 2.2, d + 2.6, 2.6, C.roofDark, 0.6);
}
// stele pavilion: tortoise base + dark stele slab + 4 red columns + hip roof
function stele(A, cx, cz) {
  boxT(A, cx, 0, cz, 2.6, 0.7, 3.6, C.stone);
  boxT(A, cx, 0.7, cz, 1.15, 2.7, 0.4, C.dark);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    boxT(A, cx + sx * 1.15, 0.7, cz + sz * 1.6, 0.3, 2.6, 0.3, C.red);
  roofHip(A, cx, 3.3, cz, 3.6, 4.6, 1.5, C.roofDark, 0.1);
}
// walled hall on a stone podium: podium, south colonnade, ochre cella with a
// dark door bay on the +Z face, hip roof (rc = roof colour)
function hall(A, cx, cz, w, d, wallH, rc, rf) {
  boxT(A, cx, 0, cz, w + 2.4, 0.9, d + 2.4, C.stone);
  const n = Math.max(2, Math.round(w / 4));
  for (let i = 0; i < n; i++) {
    const x = cx - w / 2 + 1.2 + (w - 2.4) * i / (n - 1);
    boxT(A, x, 0.9, cz + d / 2 - 0.4, 0.5, wallH, 0.5, C.red);
  }
  boxT(A, cx, 0.9, cz, w - 1.6, wallH, d - 1.6, C.ochre);
  const zf = cz + (d - 1.6) / 2 + 0.02;
  q(A, [cx - 1.9, 0.9, zf], [cx + 1.9, 0.9, zf], [cx + 1.9, 0.9 + wallH * 0.72, zf], [cx - 1.9, 0.9 + wallH * 0.72, zf], 0, 0, 1, C.dark);
  roofHip(A, cx, 0.9 + wallH, cz, w + 3.2, d + 3.2, 1.5 + wallH * 0.42, rc, rf);
}
// bronze incense burner on a stone plinth
function burner(A, cx, cz) {
  boxT(A, cx, 0, cz, 2.6, 0.4, 2.6, C.stone);
  boxT(A, cx, 0.4, cz, 1.5, 1.3, 1.5, C.bronze);
  roofHip(A, cx, 1.7, cz, 2.0, 2.0, 0.9, C.bronze, 0.1);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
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
// GG02: big old tree — trunk + root flare + 5-box clustered canopy (sấu/bàng/xà
// cừ). s ≈ 2.2–2.6 => ~10–12 m tall, ~5–6 m crown. Deterministic offsets (no rng).
const CAN = [[0, 0, 1.00, 1.00], [0.55, 0.20, 0.72, 0.80], [-0.52, 0.34, 0.66, 0.72],
  [0.16, -0.55, 0.70, 0.76], [-0.44, -0.32, 0.62, 0.66]];
function treeT(A, cx, cz, s, leaf) {
  boxT(A, cx, 0, cz, 0.55 * s, 0.45, 0.55 * s, C.trunk);          // root flare
  boxT(A, cx, 0, cz, 0.34 * s, 3.1 * s, 0.34 * s, C.trunk);       // trunk
  for (const [ox, oz, w, h] of CAN) {
    boxT(A, cx + ox * s, (3.0 + h * 0.5) * s, cz + oz * s,
      w * 1.5 * s, h * 1.2 * s, w * 1.4 * s, leaf);
  }
}
// GG02: Giếng Thiên Quang — stone kerb (mossy), dark water pit, timber frame,
// bucket on the crossbeam, small tile cap. Local (-44.7, 109.1) = west side of
// the stele garden; OSM has no well node, placement per done.txt giả định.
function wellT(A, cx, cz) {
  const t = 0.24, o = 1.7;
  boxT(A, cx, 0, cz - o / 2 + t / 2, o, 0.62, t, C.stoneMoss);
  boxT(A, cx, 0, cz + o / 2 - t / 2, o, 0.62, t, C.stoneMoss);
  boxT(A, cx - o / 2 + t / 2, 0, cz, t, 0.62, o - 2 * t, C.stoneMoss);
  boxT(A, cx + o / 2 - t / 2, 0, cz, t, 0.62, o - 2 * t, C.stoneMoss);
  boxT(A, cx, 0.50, cz, o - 2 * t, 0.08, o - 2 * t, C.dark);       // water pit
  for (const sx of [-1, 1]) boxT(A, cx + sx * (o / 2 - 0.1), 0.6, cz, 0.12, 1.5, 0.12, C.wood);
  boxT(A, cx, 2.05, cz, o + 0.3, 0.1, 0.12, C.wood);               // crossbeam
  boxT(A, cx + 0.3, 1.35, cz, 0.22, 0.3, 0.22, C.dark);            // bucket
  roofHip(A, cx, 2.15, cz, o + 0.7, o + 0.7, 0.6, C.roofDark, 0.35);
}
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // perimeter wall (h 4.2); south wall gap at lx -35.4 = modelled vanMieuMon
    wall(A, 0, -148.5, 124.7, 0.7, 4.2);            // north
    wall(A, -62, 0, 0.7, 297.7, 4.2);               // west
    wall(A, 62, 0, 0.7, 297.7, 4.2);                // east
    wall(A, -52.7, 145.1, 18.6, 0.7, 4.2);          // south, west of gate
    wall(A, 17.3, 145.1, 89.4, 0.7, 4.2);           // south, east of gate
    nghiMon(A, -47, 173.5);                         // 3-arch street gate, outside
    // stele garden: 2 rows x 3 pavilions in the east lawns
    for (const lz of [88, 112]) for (const lx of [-33, -26, -19]) stele(A, lx, lz);
    // stone bridge over the twin ponds, leading south to Khue Van Cac
    boxT(A, 10.5, 0.45, 22, 2.8, 0.5, 27, C.stone);
    for (const sx of [-1, 1]) boxT(A, 10.5 + sx * 1.3, 0.95, 22, 0.25, 0.8, 27, C.stone);
    for (const pz of [10, 18, 26, 34]) boxT(A, 10.5, 0, pz, 2.2, 0.5, 1.0, C.stone);
    hall(A, 22, -10, 20, 11, 4.6, C.gold, 0.55);    // Minh Đường
    burner(A, 34, 2);
    // Thái Học courtyard (north): ceremonial gate, main + side halls
    for (const px of [25.5, 34.5]) boxT(A, px, 0, -70, 0.7, 5.2, 0.7, C.red);
    boxT(A, 30, 5.2, -70, 10.4, 0.7, 1.6, C.ochre);
    roofHip(A, 30, 5.9, -70, 11.6, 3.4, 1.7, C.roofDark, 0.5);
    burner(A, 36, -74);
    hall(A, 30, -118, 24, 13, 5.2, C.gold, 0.6);    // Thái Học main hall
    hall(A, 6, -118, 12, 8.5, 3.8, C.roofDark, 0.5);
    hall(A, 52, -118, 12, 8.5, 3.8, C.roofDark, 0.5);
    // GG02 (WAVE 50b): old trees in the grounds + Giếng Thiên Quang — merged into
    // the same acc => +0 draw calls. First two = OSM tree anchors (-1733.5, 85.0)
    // and (-1757.4, 75.3); the rest placed clear of walls/halls/ponds/bridge/
    // stele pavilions (checked per point); species sấu/bàng/xà cừ per street look.
    const TR = [
      [-3.5, 102.5, 2.6, C.leafSau], [-27.4, 92.8, 2.4, C.leafBang],
      [-10, 20, 2.3, C.leafXa], [-9, 32, 2.5, C.leafSau],
      [32, 20, 2.4, C.leafBang], [31, 33, 2.2, C.leafXa],
      [4, 42, 2.6, C.leafBang], [20, 42, 2.4, C.leafSau],
      [-40, 80, 2.5, C.leafXa], [-40, 100, 2.3, C.leafBang],
      [-14, 80, 2.4, C.leafSau], [-14, 104, 2.6, C.leafXa],
      [-16, 126, 2.5, C.leafBang], [-30, 106, 2.3, C.leafSau],
      [20, -60, 2.4, C.leafBang], [40, -60, 2.2, C.leafXa],
      [30, -95, 2.6, C.leafSau], [6, -24, 2.5, C.leafBang],
    ];
    for (const [tx, tz, ts, tc] of TR) treeT(A, tx, tz, ts, tc);
    wellT(A, -44.7, 109.1);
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