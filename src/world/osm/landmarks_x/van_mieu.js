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
// Structure: brick (gạch vồ) perimeter wall + dark tile cap (south wall leaves a 16 m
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
  // GG04 (THAM_VAN 114-126 + phiếu ảnh GG/02-04): gạch vồ đỏ nâu cho tường bao,
  // lối gạch đỏ, bụi tỉa, chậu cảnh — hex phiếu làm dịu theo thang palette cũ;
  // tán cây dùng lại leafSau của GG02 (một palette lá cho cả quần thể).
  brick: [0.55, 0.27, 0.12], path: [0.63, 0.32, 0.18], hedge: [0.24, 0.40, 0.15],
  hedgeDk: [0.17, 0.30, 0.11], pot: [0.48, 0.24, 0.15],
  // GZ08 (WAVE 85, HN 3/10): grey-white brick paving of the Kue Van Cac forecourt
  // (anh GG/016, 023: len duong gach xanh nhat, khong phai gach do cua truc BAc).
  pave: [0.60, 0.58, 0.53],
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
// perimeter wall run: brick (gạch vồ) body + dark tile cap — GG04
function wall(A, cx, cz, w, d, h) {
  boxT(A, cx, 0, cz, w, h, d, C.brick);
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
  boxT(A, cx, 0, cz, w, 6.2, d, C.brick);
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
// ---- GG04 helpers: props baked into the SAME buffer -> +0 draw calls ----
// push a pre-transformed THREE geometry (already translated/scaled) into A
function pushGeo(A, geo, c) {
  if (!geo || !geo.attributes || !geo.attributes.position || !geo.attributes.normal) return;
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index ? geo.index.array : null;
  const n = idx ? idx.length : pos.count;
  for (let i = 0; i < n; i += 3) {
    const ks = idx ? [idx[i], idx[i + 1], idx[i + 2]] : [i, i + 1, i + 2];
    for (let j = 0; j < 3; j++) {
      const k = ks[j];
      A.p.push(pos.getX(k), pos.getY(k), pos.getZ(k));
      A.n.push(nor.getX(k), nor.getY(k), nor.getZ(k));
      A.c.push(c[0], c[1], c[2]);
      A.u.push(0, 0);
    }
  }
}
// stone lantern ~1.1 m: pedestal, shaft, platform, fire box, tile cap (GG/04)
function lantern(A, cx, cz) {
  boxT(A, cx, 0, cz, 0.55, 0.16, 0.55, C.stone);
  boxT(A, cx, 0.16, cz, 0.2, 0.4, 0.2, C.stone);
  boxT(A, cx, 0.56, cz, 0.5, 0.1, 0.5, C.stone);
  boxT(A, cx, 0.66, cz, 0.4, 0.32, 0.4, C.stone);
  boxT(A, cx, 0.98, cz, 0.62, 0.12, 0.62, C.roofDark);
  boxT(A, cx, 1.1, cz, 0.26, 0.1, 0.26, C.stone);
}
// bonsai in a glazed pot (GG/04); foliage reuses GG02 leafSau
function bonsai(A, THREE, cx, cz) {
  boxT(A, cx, 0, cz, 0.6, 0.34, 0.6, C.pot);
  boxT(A, cx, 0.34, cz, 0.7, 0.08, 0.7, C.pot);
  boxT(A, cx, 0.42, cz, 0.1, 0.2, 0.1, C.trunk);
  pushGeo(A, new THREE.IcosahedronGeometry(0.34, 0).scale(1, 0.7, 1).translate(cx, 0.78, cz), C.leafSau);
}
// clipped square hedge row (GG/04: hàng bụi tỉa vuông vức hai bên lối gạch)
function hedge(A, cx, cz, w, d) {
  boxT(A, cx, 0, cz, w, 0.85, d, C.hedge);
  boxT(A, cx, 0.85, cz, w * 0.72, 0.18, Math.max(0.2, d - 0.2), C.hedgeDk);
}
// GZ08: round-trimmed ornamental shrub (anh GG/05, 08, 21: bụi tròn ~1 m đặt hai
// bên lối đá, 2 tông xanh sáng/tối). r = bán kính phần tán.
function bushT(A, THREE, cx, cz, r) {
  boxT(A, cx, 0, cz, 0.14, 0.30, 0.14, C.trunk);
  const a = new THREE.IcosahedronGeometry(r, 0);
  a.scale(1, 0.84, 1);
  a.translate(cx, 0.30 + r * 0.70, cz);
  pushGeo(A, a, C.hedge);
  const b = new THREE.IcosahedronGeometry(r * 0.60, 0);
  b.scale(1, 0.80, 1);
  b.translate(cx + r * 0.38, 0.30 + r * 1.12, cz - r * 0.30);
  pushGeo(A, b, C.hedgeDk);
}
// openwork stone balustrade: sill + posts + top rail, open panels between (GG/02,03)
function rail(A, cx, cz, len, axis) {
  const hor = axis !== 'z';
  const seg = (o, w, h, d, y0) => hor
    ? boxT(A, cx + o, y0, cz, w, h, d, C.stone)
    : boxT(A, cx, y0, cz + o, w, h, d, C.stone);
  seg(0, hor ? len : 0.24, 0.12, hor ? 0.24 : len, 0);
  const n = Math.max(2, Math.round(len / 2.2) + 1);
  for (let i = 0; i < n; i++) seg(-len / 2 + len * i / (n - 1), 0.16, 0.85, 0.16, 0.12);
  seg(0, hor ? len : 0.26, 0.12, hor ? 0.26 : len, 0.97);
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
// GG02: big old tree — trunk + root flare + canopy. GZ08 (WAVE 85, HN 3/10 SAI-5:
// "cây xanh được tạo khối quá đơn giản") replaces the 5 axis-aligned boxes with
// faceted icosahedron lobes in 3 deterministic tones (base / shade / sun), so the
// crown reads as an irregular mass instead of a stack of boxes (anh GG/05, 08, 17,
// 22: tan bang xe, khong deu, 2-3 sac xanh). s ≈ 2.2–2.6 => ~11–13 m tall, ~6 m
// crown. No rng: every offset/rotation derives from the lobe table.
const CAN = [
  // [offX, offZ, radius, height, tone]  tone 0 = leaf, 1 = shade, 2 = sun
  [0.00, 0.00, 1.02, 1.00, 0], [0.60, 0.22, 0.78, 0.82, 1], [-0.56, 0.34, 0.70, 0.74, 2],
  [0.18, -0.58, 0.74, 0.78, 1], [-0.42, -0.36, 0.66, 0.68, 0], [0.10, 0.14, 1.24, 0.58, 2],
];
function treeT(A, THREE, cx, cz, s, leaf) {
  const dk = [leaf[0] * 0.70, leaf[1] * 0.72, leaf[2] * 0.68];
  const lt = [leaf[0] * 1.16, leaf[1] * 1.14, leaf[2] * 1.18];
  boxT(A, cx, 0, cz, 0.55 * s, 0.45, 0.55 * s, C.trunk);          // root flare
  boxT(A, cx, 0, cz, 0.34 * s, 3.1 * s, 0.34 * s, C.trunk);       // trunk
  for (const [ox, oz, r, h, tone] of CAN) {
    const g = new THREE.IcosahedronGeometry(r * s, 0);
    g.scale(1.12, 0.80 + h * 0.42, 1.06);
    g.rotateY((ox * 7.3 + oz * 13.1) % 3.1416);
    g.translate(cx + ox * s, (2.7 + h * 0.95) * s, cz + oz * s);
    pushGeo(A, g, tone === 1 ? dk : (tone === 2 ? lt : leaf));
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
    hall(A, 22, -10, 20, 11, 4.6, C.roofDark, 0.55);    // Minh Đường — ngói âm dương tối (GG04)
    burner(A, 34, 2);
    // Thái Học courtyard (north): ceremonial gate, main + side halls
    for (const px of [25.5, 34.5]) boxT(A, px, 0, -70, 0.7, 5.2, 0.7, C.red);
    boxT(A, 30, 5.2, -70, 10.4, 0.7, 1.6, C.ochre);
    roofHip(A, 30, 5.9, -70, 11.6, 3.4, 1.7, C.roofDark, 0.5);
    burner(A, 36, -74);
    hall(A, 30, -118, 24, 13, 5.2, C.roofDark, 0.6);    // Thái Học main hall — ngói tối (GG04)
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
    for (const [tx, tz, ts, tc] of TR) treeT(A, THREE, tx, tz, ts, tc);
    wellT(A, -44.7, 109.1);
    // ---- GG04 (THAM_VAN 114-126): lòng quần thể theo ảnh thật GG/02-04 ----
    // (cây cổ thụ đã có từ GG02 treeT; GG04 thêm gạch vồ + lối gạch + tiện cảnh)
    // lối gạch đỏ: nghi môn -> tiền đình -> cổng Đại Mon (khe lx -35.4) -> vườn bia
    boxT(A, -47, 0.02, 165.9, 3.4, 0.08, 11.8, C.path);
    boxT(A, -41.2, 0.02, 160, 12.4, 0.08, 3.0, C.path);
    boxT(A, -35.4, 0.02, 152.7, 3.4, 0.08, 14.5, C.path);
    boxT(A, -35.4, 0.02, 118, 3.4, 0.08, 53, C.path);
    boxT(A, -26, 0.02, 100, 19, 0.08, 3.0, C.path);      // vườn bia ngang
    boxT(A, 10.5, 0.02, 44.5, 3.0, 0.08, 17.0, C.path);  // cầu đá -> trung tâm
    for (const s of [-1, 1]) hedge(A, -35.4 + s * 2.6, 116.5, 0.8, 48);
    for (const lz of [134, 106]) for (const s of [-1, 1]) lantern(A, -35.4 + s * 3.4, lz);
    for (const p of [[-31.6, 139.5], [-39.6, 139.5], [-16.8, 100], [-35.2, 100]]) bonsai(A, THREE, p[0], p[1]);
    rail(A, -26, 82, 17, 'x');                           // khung lan can vườn bia
    rail(A, -26, 118.5, 17, 'x');
    // ---- GZ08 (WAVE 85, HN 3/10 SUA-4): tiền cảnh Khuê Văn Các theo ảnh thật ----
    // Ảnh GG/05, 08, 16, 17, 21, 23: nền sân gạch xám trắng, bụi cảnh tỉa tròn đặt
    // thành hàng hai bên, chậu cảnh men đặt ở góc bệ, đèn đá hai bên lối, hàng bụi
    // thấp ôm hai bên dẫn lên cầu. Toạ độ = manifest lm-16-khue-van-cac:
    // world (-1716.2, 25.15) -> local (13.8, 42.65) với META x=-1730.0, z=-17.5.
    // Mọi khối nằm trong cùng acc của khuôn viên => +0 draw call.
    const KX = 13.8, KZ = 42.65;
    boxT(A, KX, 0.02, 55.6, 30, 0.08, 3.4, C.pave);      // trục sân phía trước (nam)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      bushT(A, THREE, KX + sx * 9.5, KZ + sz * 7.5, 1.15);   // 4 bụi góc bệ
    bushT(A, THREE, KX - 15, KZ, 0.9);                   // bụi hai bên trục ngang
    bushT(A, THREE, KX + 15, KZ, 0.9);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      bonsai(A, THREE, KX + sx * 7.6, KZ + sz * 7.6);    // chậu cảnh men 4 góc bệ
    for (const s of [-1, 1]) lantern(A, KX + s * 9.5, KZ - 13.5);   // đèn đá lối bắc
    for (const s of [-1, 1]) hedge(A, KX + s * 2.6, KZ - 16.5, 0.7, 8); // bụi thấp dẫn lên cầu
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