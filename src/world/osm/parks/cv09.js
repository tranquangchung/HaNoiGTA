// CV09 (WAVE 8, parks lane): four OSM gardens that play-v4 leaves as bare
// green polygons — no paths, benches, trees, beds or name boards:
//  1. Công viên Con Voi   (-2011, 2036) 116x71 m, tiles t_-5_4 + t_-4_4
//     (two rings sharing the x=-2000 tile edge; one park, two ring polys)
//  2. Vườn hoa Vạn Xuân   (-642, -1252) 165x63 m, tile t_-2_-3
//  3. Vườn hoa Cửa Nam    (-958, 76)    39x29 m,  tile t_-2_0
//  4. Vườn hoa Phùng Hưng (-705, -575)  26x66 m,  tile t_-2_-2
// Ring data read offline from the tile JSONs (green/kind=park rings, see
// /tmp/sl1/cv09/scan4.out). All feature coords validated offline against
// those rings + road/building/POI/grass polylines from the same tiles:
// trees/benches/boards >=2.5 m inside the ring, paths >=1.5-2 m, and
// >=3 m from road centrelines (Vườn hoa Vạn Xuân / Cửa Nam loop roads hug
// the ring), >=4 m from the Van Xuan grass strips, >=2 m from the two OSM
// building blocks that stand inside the parks. parkHide() drops those two
// blocks (Con Voi east blk (-1973.5,2047.4), Cửa Nam blk (-962.8,76.7))
// through the index.js bData filter — same method as CV02/CV05.
// Pure instancing: 9 InstancedMeshes total, unit box + trunk cylinder +
// crown icosahedron, per-item scale/ry. Deterministic (no rng). No
// colliders (everything walkable). node --check + stub-THREE probe clean.

// ---- tile rings (x, z), first != last (closing dup dropped) -------------
const RING_PH = [[-701.3, -605.2], [-692.3, -546.7], [-693.2, -544.4], [-695.2, -543.1], [-715.9, -542.1], [-717.4, -542.9], [-718.2, -544.3], [-708.5, -605.6], [-706.7, -607.3], [-704.7, -607.8], [-702.6, -607]];
const RING_CN = [[-966.7, 66.6], [-960.5, 60.7], [-948.6, 61.7], [-938.1, 65.9], [-938.1, 73.2], [-945.6, 82.9], [-956.2, 87.6], [-969.4, 90.2], [-977.4, 85.8], [-976, 75.9]];
const RING_VX = [[-656.7, -1231.5], [-613.7, -1221.9], [-606.4, -1221.1], [-598.1, -1221.7], [-578.3, -1225], [-566, -1231.3], [-561.8, -1236.8], [-558.9, -1245.9], [-559.2, -1252.7], [-561.5, -1259.2], [-565.5, -1264.7], [-570.9, -1268.8], [-576.9, -1270.3], [-678, -1276], [-700.5, -1281], [-710.7, -1284.2], [-713.8, -1283.4], [-715.4, -1281.7], [-724.2, -1254.6], [-724.2, -1249.5], [-721.1, -1245.9], [-717.1, -1243.9]];
const RING_CW = [[-2000, 2056.6], [-2068.6, 2056.7], [-2003.9, 2000.6], [-2000, 2004.9]];
const RING_CE = [[-1985.1, 2047.3], [-1996.9, 2056.6], [-2000, 2056.6], [-2000, 2004.9], [-1953.3, 2056], [-1953, 2060.7], [-1965.1, 2071.1]];
const PARK_RINGS = [RING_PH, RING_CN, RING_VX, RING_CW, RING_CE];

export function parkHide(b) {
  const r = b && b.ring;
  if (!r || r.length < 3) return false;
  let cx = 0, cz = 0;
  for (const p of r) { cx += p[0]; cz += p[1]; }
  cx /= r.length; cz /= r.length;
  for (const rg of PARK_RINGS) if (pip(cx, cz, rg)) return true;
  return false;
}

import { onCarriageway } from '../trunk_guard.js'; // TR01: trunk-on-carriageway guard

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ---- materials (module-level cache, CV02 recipe) -------------------------
let _m = null;
function mats(THREE) {
  if (_m) return _m;
  const M = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  _m = {
    pave: M(0xcac4b4), earth: M(0x5f4a33), leaf: M(0x3f7a35),
    trunk: M(0x5a4330), wood: M(0x7a5a38), metal: M(0x3a3a3a),
    board: M(0x2f6b33), cap: M(0x2f343a),
  };
  return _m;
}

function inst(THREE, geo, mat, list) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((it, i) => {
    q.setFromAxisAngle(up, it.ry || 0);
    p.set(it.x, it.y, it.z);
    s.set(it.sx || 1, it.sy || 1, it.sz || 1);
    mm.compose(p, q, s);
    im.setMatrixAt(i, mm);
  });
  im.instanceMatrix.needsUpdate = true;
  im.userData.noCast = true;
  return im;
}

function h1(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

// ---- item builders (unit BoxGeometry(1,1,1); local +x = length axis) -----
const strip = (x0, z0, x1, z1, w, y = 0.05) => ({
  x: (x0 + x1) / 2, y, z: (z0 + z1) / 2,
  ry: Math.atan2(-(z1 - z0), x1 - x0),
  sx: Math.hypot(x1 - x0, z1 - z0) + 0.3, sy: 0.12, sz: w,
});
const bed = (x0, z0, x1, z1, w = 0) => {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const L = w ? Math.hypot(x1 - x0, z1 - z0) : Math.abs(x1 - x0);
  const W = w || Math.abs(z1 - z0);
  const ry = w ? Math.atan2(-(z1 - z0), x1 - x0) : 0;
  return { x: cx, y: 0.24, z: cz, ry, sx: L, sy: 0.48, sz: W };
};
// bench: seat + back (wood), 2 legs (metal); facing = local +z rotated by ry
function bench(wood, metal, x, z, ry) {
  const fx = Math.sin(ry), fz = Math.cos(ry);       // facing
  const rx = Math.cos(ry), rz = -Math.sin(ry);      // right (local +x)
  wood.push({ x, y: 0.45, z, ry, sx: 1.7, sy: 0.09, sz: 0.48 });
  wood.push({ x: x - 0.24 * fx, y: 0.68, z: z - 0.24 * fz, ry, sx: 1.7, sy: 0.42, sz: 0.07 });
  for (const s of [0.75, -0.75]) metal.push({ x: x + s * rx, y: 0.22, z: z + s * rz, ry, sx: 0.07, sy: 0.44, sz: 0.5 });
}
// tree: trunk cylinder(0.16,0.26,2.4) + crown icosahedron(r1), scale varies
function tree(trunks, crowns, x, z, i) {
  if (onCarriageway(x, z)) return; // TR01: no trunk on the carriageway
  const s = 0.85 + h1(i * 3.7) * 0.4;
  trunks.push({ x, y: 1.2 * s, z, ry: h1(i + 7.3) * 6.28, sx: s, sy: s, sz: s });
  crowns.push({ x, y: 3.35 * s, z, ry: h1(i + 3.1) * 6.28, sx: 1.7 * s, sy: 1.35 * s, sz: 1.7 * s });
}
// name board: 2 posts + panel (metal/panel) + cap
function board(posts, panels, caps, x, z, ry) {
  const rx = Math.cos(ry), rz = -Math.sin(ry);
  for (const s of [1.05, -1.05]) posts.push({ x: x + s * rx, y: 0.75, z: z + s * rz, ry, sx: 0.12, sy: 1.5, sz: 0.12 });
  panels.push({ x, y: 1.05, z, ry, sx: 2.4, sy: 0.9, sz: 0.1 });
  caps.push({ x, y: 1.55, z, ry, sx: 2.7, sy: 0.1, sz: 0.3 });
}
// shifted perimeter path items for a ring (1.5 m toward centroid)
function rimPath(list, ring, cx, cz, w) {
  const sh = ring.map(([vx, vz]) => {
    const dx = cx - vx, dz = cz - vz, L = Math.hypot(dx, dz);
    return [vx + (dx / L) * 1.5, vz + (dz / L) * 1.5];
  });
  for (let i = 0; i < sh.length; i++) {
    const a = sh[i], b = sh[(i + 1) % sh.length];
    list.push(strip(a[0], a[1], b[0], b[1], w));
  }
}

const plaza = (x, z, sx, sz) => ({ x, y: 0.05, z, ry: 0, sx, sy: 0.1, sz });

export function buildPark(THREE) {
  const M = mats(THREE);
  const pave = [], earth = [], hedge = [], trunks = [], crowns = [];
  const wood = [], metal = [], panels = [], caps = [];

  // -- 1. Phùng Hưng (wedge 24 m N -> 7 m S): rim path + central axis -----
  rimPath(pave, RING_PH, -704.8, -575.1, 1.5);
  pave.push(strip(-704, -548, -705, -572, 2.0));
  earth.push(bed(-711.5, -554.5, -706.5, -551.5, 3));
  earth.push(bed(-702, -566.25, -698, -563.75, 2.5));
  [[-712, -560], [-710, -570], [-700, -556], [-709, -582], [-703, -590], [-706, -599]]
    .forEach(([x, z], i) => tree(trunks, crowns, x, z, i));
  bench(wood, metal, -707, -560, Math.PI / 2);
  bench(wood, metal, -703, -584, -Math.PI / 2);
  bench(wood, metal, -706, -595, 0.043);
  board(metal, panels, caps, -704.5, -546, Math.PI);

  // -- 2. Vạn Xuân (165x63): two plazas + axis + entrance stub + round bed -
  pave.push(plaza(-645, -1246, 28, 14));          // plaza A (west, main)
  pave.push(plaza(-592, -1243, 16, 10));          // plaza B (east)
  pave.push(strip(-631, -1246, -600, -1244, 2.5)); // axis A -> B
  pave.push(strip(-656.5, -1233.5, -650, -1252, 2)); // entrance stub (road #267)
  earth.push({ x: -645, y: 0.22, z: -1246, ry: 0, sx: 6.4, sy: 0.44, sz: 6.4 });
  for (let k = 0; k < 14; k++) {                   // circular hedge, r 3.5
    const a = (k * Math.PI * 2) / 14;
    hedge.push({
      x: -645 + 3.5 * Math.cos(a), y: 0.55, z: -1246 + 3.5 * Math.sin(a),
      ry: Math.atan2(-Math.cos(a), -Math.sin(a)), sx: 1.77, sy: 0.66, sz: 0.4,
    });
  }
  earth.push(bed(-665, -1250, -660, -1242));       // side bed W 5x8
  earth.push(bed(-630, -1250, -625, -1242));       // side bed E 5x8
  earth.push(bed(-596, -1236.75, -588, -1234.25)); // plaza B bed N 8x2.5
  earth.push(bed(-596, -1251.75, -588, -1249.25)); // plaza B bed S 8x2.5
  [[-660.5, -1254.5], [-629.5, -1254.5], [-660.5, -1237.5],
   [-629.5, -1237.5], [-602, -1250.5], [-582, -1235.5]]
    .forEach(([x, z], i) => tree(trunks, crowns, x, z, i + 6));
  bench(wood, metal, -657.5, -1246, Math.PI / 2);
  bench(wood, metal, -645, -1255.5, 0);
  bench(wood, metal, -645, -1236.5, Math.PI);
  bench(wood, metal, -585.5, -1243, -Math.PI / 2);
  board(metal, panels, caps, -658, -1256, 0.367);

  // -- 3. Cửa Nam (39x29): central plaza + bed + 3 trees + 2 benches ------
  pave.push(plaza(-952, 74.5, 6, 6));
  earth.push(bed(-948.5, 71, -946.5, 75, 2));
  [[-955, 81.5], [-946, 71], [-951, 80]].forEach(([x, z], i) => tree(trunks, crowns, x, z, i + 12));
  bench(wood, metal, -952.5, 72.5, 0.245);
  bench(wood, metal, -948.5, 77, -2.19);
  board(metal, panels, caps, -963, 85.5, 0);

  // -- 4. Con Voi west piece: 3 paths + 7 trees + 2 benches ---------------
  pave.push(strip(-2058, 2054.6, -2002, 2054.6, 1.8)); // N promenade
  pave.push(strip(-2002, 2010, -2002, 2054, 1.8));     // E link (tile edge)
  pave.push(strip(-2055, 2051, -2006, 2006, 1.8));     // diagonal (NW slope)
  [[-2010, 2050], [-2020, 2048], [-2030, 2046], [-2040, 2044],
   [-2015, 2040], [-2025, 2036], [-2010, 2032]]
    .forEach(([x, z], i) => tree(trunks, crowns, x, z, i + 15));
  bench(wood, metal, -2012, 2046, 0);
  bench(wood, metal, -2028, 2042, 0);

  // -- 5. Con Voi east piece (notch ring around the suppressed blk): ------
  //    4 trees + 2 benches + the park name board (NE corner, faces SW)
  [[-1972, 2058], [-1960, 2054], [-1966, 2052], [-1957, 2057]]
    .forEach(([x, z], i) => tree(trunks, crowns, x, z, i + 22));
  bench(wood, metal, -1968, 2055.5, -2.54);
  bench(wood, metal, -1963, 2056, -2.26);
  board(metal, panels, caps, -1959, 2062.5, -2.37);

  // -- meshes: 9 InstancedMeshes ------------------------------------------
  const g = new THREE.Group();
  g.name = 'cv09';
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const add = (im) => { if (im) g.add(im); };
  add(inst(THREE, box, M.pave, pave));
  add(inst(THREE, box, M.earth, earth));
  add(inst(THREE, box, M.leaf, hedge));
  add(inst(THREE, cyl, M.trunk, trunks));
  add(inst(THREE, ico, M.leaf, crowns));
  add(inst(THREE, box, M.wood, wood));
  add(inst(THREE, box, M.metal, metal));
  add(inst(THREE, box, M.board, panels));
  add(inst(THREE, box, M.cap, caps));
  return g;
}