// CV03 (WAVE 8, parks lane): Công viên Ba Mẫu (Ba Mau park), OSM centre
// (-1287, 1800), 193 x 390 m. The park is currently only the flat green
// landuse polygon (index.js GREEN_COL) + the lake sheet: no rim path, no
// fence, no benches, no trees, no gate, no name board.
// Scope boundary vs Z11 (lake_shores, UNMERGED): Z11 owns the WATER side
// (kè / railing / walk along 15 lake shores incl. Ba Mau). This module
// builds the LAND-side rim only, from the tile t_-3_3 park ring:
//  - perimeter rim path (2.2 m wide, 3 m inside the fence; the two east
//    edges where the lake nearly touches the boundary are skipped)
//  - post-and-rail fence on the ring with 4 gate gaps (E/N/W/S gates from
//    ring projections) + 4 gate pads
//  - 7 benches (N row faces the lake, W row faces east, SE strip faces west)
//  - 20 trees (trunk + 3 blobs, same recipe as the Y12/Y14 grounds)
//  - name board at the E gate (panel only, no text texture)
// All geometry merges into the caller's vertex-coloured bucket S => +0
// draw calls, ~3.6k tris. Deterministic (no rng). No colliders added (the
// rim stays walkable). Coordinates validated offline against t_-3_3.json
// (inside park, outside lake, >0.8 m from ring and shoreline).

const CP = {
  path: 0xcac4b4, post: 0x9a9488, cap: 0x77726a, rail: 0x2f343a,
  trunk: 0x5a4330, leaf: 0x4f8a3c, wood: 0x8a6a48, leg: 0x3a3f45,
  board: 0x3a6e4a, boardCap: 0x2f343a,
};

// t_-3_3.json green[kind=park] ring, 27 unique verts (first==last dropped)
const RING = [
  [-1308.4, 1613.0], [-1278.1, 1605.6], [-1257.3, 1605.1], [-1247.8, 1608.0],
  [-1236.1, 1621.2], [-1196.1, 1681.5], [-1192.2, 1691.1], [-1190.5, 1709.2],
  [-1194.9, 1907.8], [-1191.7, 1911.2], [-1192.2, 1989.3], [-1194.4, 1992.9],
  [-1199.5, 1995.3], [-1242.2, 1995.1], [-1247.8, 1991.9], [-1370.3, 1870.4],
  [-1376.6, 1861.0], [-1380.0, 1848.3], [-1383.7, 1809.0], [-1380.7, 1780.6],
  [-1376.1, 1765.4], [-1340.7, 1696.0], [-1338.5, 1678.6], [-1336.1, 1646.8],
  [-1332.9, 1634.5], [-1325.7, 1624.1], [-1317.7, 1617.9],
];
const PATH_SKIP = [6, 8];          // east edges: lake within 0.8 m of the shifted line
const POST_SKIP = [3, 6, 10, 11, 19]; // ring verts within 5 m of a gate
const GATES = [[-1192.0, 1693.0], [-1194.4, 1992.9], [-1380.1, 1778.8], [-1250.5, 1607.2]];
const CX = -1283.5, CZ = 1763.0;   // park centroid (shift target for the rim path)

const BENCHES = [ // x, z, ry  (N row faces the lake/south, W row east, SE strip west)
  [-1208, 1974, Math.PI], [-1224, 1974, Math.PI], [-1240, 1972, Math.PI],
  [-1350, 1736, Math.PI / 2], [-1342, 1744, Math.PI / 2],
  [-1242, 1622, -Math.PI / 2], [-1216, 1654, -Math.PI / 2],
];
const TREES = [
  [-1206, 1984], [-1216, 1982], [-1230, 1980], [-1244, 1978], [-1252, 1980],
  [-1198, 1972], [-1204, 1990],
  [-1362, 1752], [-1352, 1742], [-1344, 1732], [-1358, 1762], [-1340, 1750],
  [-1350, 1718], [-1368, 1772], [-1356, 1758],
  [-1252, 1612], [-1246, 1618], [-1238, 1628], [-1230, 1636], [-1224, 1644],
];

function cv03Park(S, T) {
  const gs = [];
  const put = (g, hex) => gs.push([g, hex]);
  const box = (w, h, d, x, y, z, hex, ry) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    if (ry) g.rotateY(ry);
    put(g, hex);
  };
  // world-space box between two ground points (long axis along a->b)
  const seg = (ax, az, bx, bz, w, h, y0, hex) => {
    const L = Math.hypot(bx - ax, bz - az) + 0.6;
    box(L, h, w, (ax + bx) / 2, y0, (az + bz) / 2, hex,
      Math.atan2(bx - ax, bz - az) + Math.PI / 2);
  };
  const shift = (v) => { // 3 m toward the centroid
    const dx = CX - v[0], dz = CZ - v[1], L = Math.hypot(dx, dz);
    return [v[0] + dx / L * 3.0, v[1] + dz / L * 3.0];
  };
  // 1. perimeter rim path (skip the two lake-touching east edges)
  for (let i = 0; i < RING.length; i++) {
    if (PATH_SKIP.includes(i)) continue;
    const a = shift(RING[i]), b = shift(RING[(i + 1) % RING.length]);
    seg(a[0], a[1], b[0], b[1], 2.2, 0.12, 0.02, CP.path);
  }
  // 2. gate pads
  for (const [gx, gz] of GATES) box(4.2, 0.14, 4.2, gx, 0.02, gz, CP.path);
  // 3. fence: posts on the ring (gate verts skipped), 2 rails per open edge
  const hasPost = RING.map((_, i) => !POST_SKIP.includes(i));
  for (let i = 0; i < RING.length; i++) {
    if (!hasPost[i]) continue;
    const [x, z] = RING[i];
    box(0.16, 1.05, 0.16, x, 0, z, CP.post);
    box(0.26, 0.08, 0.26, x, 1.05, z, CP.cap);
  }
  for (let i = 0; i < RING.length; i++) {
    if (!hasPost[i] || !hasPost[(i + 1) % RING.length]) continue;
    const a = RING[i], b = RING[(i + 1) % RING.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.4;
    const ry = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    box(L, 0.06, 0.05, mx, 0.82, mz, CP.rail, ry);
    box(L, 0.06, 0.05, mx, 0.48, mz, CP.rail, ry);
  }
  // 4. benches: seat + back + 2 legs, local +z = facing
  for (const [x, z, ry] of BENCHES) {
    const part = (w, h, d, lx, ly, lz, hex) => {
      const g = new T.BoxGeometry(w, h, d);
      g.translate(lx, ly + h / 2, lz);
      g.rotateY(ry);
      g.translate(x, 0, z);
      put(g, hex);
    };
    part(1.8, 0.08, 0.55, 0, 0.44, 0, CP.wood);
    part(1.8, 0.45, 0.07, 0, 0.62, -0.24, CP.wood);
    part(0.07, 0.44, 0.5, -0.8, 0, 0, CP.leg);
    part(0.07, 0.44, 0.5, 0.8, 0, 0, CP.leg);
  }
  // 5. trees: trunk + 3 blobs (Y12/Y14 recipe), scale varies by index
  TREES.forEach(([x, z], i) => {
    const s = 0.9 + (i % 3) * 0.15;
    const t = new T.CylinderGeometry(0.26, 0.46, 4.0, 6);
    t.translate(x, 2.4, z); put(t, CP.trunk);
    for (const [dx, dy, dz, r] of [[0, 4.9, 0, 2.3], [1.4, 4.2, 0.8, 1.7], [-1.3, 4.4, -0.8, 1.8]]) {
      const g = new T.IcosahedronGeometry(r, 0);
      g.scale(s * 1.15, s * 0.85, s * 1.15);
      g.translate(x + dx * s, 0.5 + dy, z + dz * s); put(g, CP.leaf);
    }
  });
  // 6. name board at the E gate, panel faces the gate (incoming visitor)
  {
    const [bx, bz] = [-1193.6, 1694.2];
    const ry = Math.atan2(-1192.0 - bx, 1693.0 - bz);
    const part = (w, h, d, lx, ly, lz, hex) => {
      const g = new T.BoxGeometry(w, h, d);
      g.translate(lx, ly + h / 2, lz);
      g.rotateY(ry);
      g.translate(bx, 0, bz);
      put(g, hex);
    };
    part(0.12, 1.5, 0.12, -1.05, 0, 0, CP.post);
    part(0.12, 1.5, 0.12, 1.05, 0, 0, CP.post);
    part(2.4, 0.9, 0.1, 0, 0.6, 0, CP.board);
    part(2.7, 0.1, 0.3, 0, 1.5, 0, CP.boardCap);
  }
  for (const [g, hex] of gs) {
    S.add(g, hex);
    g.dispose();
  }
  return gs.length;
}

export { cv03Park };