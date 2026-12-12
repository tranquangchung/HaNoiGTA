// cv07.js — CV07 four flower-garden parks (WAVE 8): Vườn hoa 1-6, Vườn hoa
// Mai Xuân Thưởng, Vườn hoa Lê Trực, Vườn Giám. OSM tiles already draw the flat
// green lawn sheet; this adds what it lacks: stone curb + paved promenade loop
// inside each park ring, entrance paths from the nearest roads, tree rows,
// benches, lamps and a name board per park. parkHide() drops the one OSM
// building standing inside a park ring (Vườn Giám N, 9.6 m blk at -1822.8,81.5);
// the 12.8 m blk on the neighbour Thai Hoc grass SE of Vườn Giám is NOT park
// and stays. Rings/paths/boards generated offline from the tile JSONs
// (/tmp/cv07/gen.cjs). No colliders (everything walkable, like CV02).

import { onCarriageway } from '../trunk_guard.js'; // TR01: trunk-on-carriageway guard

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// outward unit normal at ring vertex i (sign fixed away from ring centroid)
function normalsOf(ring) {
  const n = ring.length, out = [];
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let nx = dz, nz = -dx; // perp
    if ((ring[i][0] + nx - cx) * (ring[i][0] - cx) + (ring[i][1] + nz - cz) * (ring[i][1] - cz) < 0) { nx = -nx; nz = -nz; }
    out.push([nx, nz]);
  }
  return out;
}

// sample a closed ring at arc-length s with its normal
function ringWalk(ring, nrm, step) {
  const n = ring.length, pts = [];
  let acc = 0;
  const segL = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segL.push(L); total += L;
  }
  let s = 0, i = 0;
  while (s < total) {
    while (i < n && s > acc + segL[i]) { acc += segL[i]; i++; }
    if (i >= n) break;
    const t = segL[i] > 0 ? (s - acc) / segL[i] : 0;
    const a = ring[i], b = ring[(i + 1) % n], na = nrm[i], nb = nrm[(i + 1) % n];
    pts.push({
      x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
      nx: na[0] + (nb[0] - na[0]) * t, nz: na[1] + (nb[1] - na[1]) * t,
      tx: (b[0] - a[0]) / (segL[i] || 1), tz: (b[1] - a[1]) / (segL[i] || 1),
    });
    s += step;
  }
  return pts;
}

// horizontal band between ring offsets offA..offB (DoubleSide mats, +Y normals)
function band(A, ring, nrm, offA, offB, y) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p = ring[i], q = ring[j], na = nrm[i], nb = nrm[j];
    const ax = p[0] + na[0] * offA, az = p[1] + na[1] * offA;
    const bx = p[0] + na[0] * offB, bz = p[1] + na[1] * offB;
    const cx2 = q[0] + nb[0] * offB, cz2 = q[1] + nb[1] * offB;
    const dx2 = q[0] + nb[0] * offA, dz2 = q[1] + nb[1] * offA;
    A.pos.push(ax, y, az, bx, y, bz, cx2, y, cz2);
    A.pos.push(ax, y, az, cx2, y, cz2, dx2, y, dz2);
    for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
  }
}

// straight ribbon a->b, width w (entrance paths)
function seg(A, ax, az, bx, bz, w, y) {
  let dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const nx = -dz * w / 2, nz = dx * w / 2;
  A.pos.push(ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz);
  A.pos.push(ax - nx, y, az - nz, bx + nx, y, bz + nz, ax + nx, y, az + nz);
  for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
}

// axis-aligned box into a bucket
function boxArr(A, w, h, d, x, y, z) {
  const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 3, 2, 1, 0, -1, 0], [4, 5, 6, 7, 0, 1, 0], [0, 1, 5, 4, 0, 0, -1], [2, 3, 7, 6, 0, 0, 1], [1, 2, 6, 5, 1, 0, 0], [3, 0, 4, 7, -1, 0, 0]];
  for (const [a, b, c, d2, nx, ny, nz] of f) {
    A.pos.push(...v[a], ...v[b], ...v[c]);
    A.pos.push(...v[a], ...v[c], ...v[d2]);
    for (let k = 0; k < 6; k++) A.nrm.push(nx, ny, nz);
  }
}

// Y-rotated box (name-board slab); local +z maps to world (sin ry, cos ry)
function rotBox(A, w, h, d, x, y, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (px, py, pz) => [x + px * c + pz * s, y + py, z - px * s + pz * c];
  const N = (nx, ny, nz) => [nx * c + nz * s, ny, -nx * s + nz * c];
  const x0 = -w / 2, x1 = w / 2, y1 = h, z0 = -d / 2, z1 = d / 2;
  const v = [P(x0, 0, z0), P(x1, 0, z0), P(x1, 0, z1), P(x0, 0, z1), P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
  const f = [[0, 3, 2, 1, 0, -1, 0], [4, 5, 6, 7, 0, 1, 0], [0, 1, 5, 4, 0, 0, -1], [2, 3, 7, 6, 0, 0, 1], [1, 2, 6, 5, 1, 0, 0], [3, 0, 4, 7, -1, 0, 0]];
  for (const [a, b, cc, d2, nx, ny, nz] of f) {
    const n = N(nx, ny, nz);
    A.pos.push(...v[a], ...v[b], ...v[cc]);
    A.pos.push(...v[a], ...v[cc], ...v[d2]);
    for (let k = 0; k < 6; k++) A.nrm.push(n[0], n[1], n[2]);
  }
}

const arr = () => ({ pos: [], nrm: [] });

let M = null;
function mats(THREE) {
  if (M) return M;
  const std = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  M = {
    stone: std(0x8f8a80), pave: std(0xcac4b4), rail: std(0xe8e4da),
    trunk: std(0x5a4330), leaf: std(0x3f7a35), wood: std(0x7a5a38),
    post: std(0x3a3a3a), head: std(0xf2e6c0), board: std(0x2f6b33),
  };
  return M;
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

// hash jitter for tree/crown variety (deterministic)
const h1 = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
// --- data (generated offline from tile JSONs; see /tmp/cv07/gen.cjs) ---
const HIDE_RINGS = [
  [[-2686.5,1379.1],[-2592.3,1431],[-2547.8,1346.1],[-2643,1299]], // vuon1-6
  [[-1700.6,-1495.1],[-1703.1,-1500],[-1798.6,-1500],[-1798.7,-1473.4],[-1796.7,-1454.3],[-1792.8,-1447.6],[-1785.5,-1444.6],[-1758.7,-1440.6],[-1720.4,-1433.6],[-1707.6,-1433.3],[-1702.3,-1439],[-1698.2,-1470.1],[-1698.2,-1484]], // maiXuanThuong
  [[-1703.1,-1500],[-1710.2,-1513.6],[-1721.5,-1522.2],[-1738.3,-1529.6],[-1756,-1531.1],[-1777.8,-1529.9],[-1789.9,-1525.1],[-1796.8,-1518.6],[-1798.5,-1509.4],[-1798.6,-1500]], // maiXuanThuong
  [[-2000,-453.1],[-1989.7,-452.6],[-1987.3,-451.1],[-1986.8,-449.2],[-1994.9,-402.1],[-1997.3,-398],[-1999.2,-396.6],[-2000,-396.3]], // leTruc
  [[-2027.7,-449.2],[-2027.4,-452.7],[-2024.5,-454.4],[-2000,-453.1],[-2000,-396.3],[-2001.3,-395.8],[-2005.6,-396.1],[-2007.7,-397.3],[-2009.2,-399.5]], // leTruc
  [[-1810.2,0],[-1743,-105.3],[-1705.8,-161.6],[-1699.6,-163.9],[-1714.9,-127.2],[-1710.9,-125.6],[-1722.3,-97],[-1723,-97.2],[-1724,-94.6],[-1723.1,-94.2],[-1723.5,-92.8],[-1734.5,-63.7],[-1760.1,0]], // vuonGiam
  [[-1758.7,116.4],[-1760.4,120.7],[-1758.3,121.4],[-1758,122.2],[-1749.1,125.2],[-1747,124.2],[-1739.1,101.6],[-1736.1,95.2],[-1733.8,92.3],[-1732.4,88.3],[-1735.8,87.5],[-1736.6,84.7],[-1744.4,81.5]], // vuonGiam
  [[-1754,77.5],[-1755.1,79.4],[-1760.7,78],[-1761.4,79.2],[-1762.7,83.3],[-1762.1,86.7],[-1772.7,116],[-1772.3,117.1],[-1767.6,119.1],[-1763.8,119.5],[-1747.5,80.3]], // vuonGiam
  [[-1777,146.6],[-1798.7,137.6],[-1793.1,124.3],[-1771.4,133.3]], // vuonGiam
  [[-1864.8,115.8],[-1871.7,108],[-1871.2,100.4],[-1864.7,85.3],[-1810.2,0],[-1760.1,0],[-1763.4,8.3],[-1755.1,11.4],[-1771.5,56.9],[-1804.1,139.9],[-1851.7,121.7]], // vuonGiam
];
const DECO = [
  [[-2686.5,1379.1],[-2592.3,1431],[-2547.8,1346.1],[-2643,1299]], // vuon1-6
  [[-1700.6,-1495.1],[-1703.1,-1500],[-1798.6,-1500],[-1798.7,-1473.4],[-1796.7,-1454.3],[-1792.8,-1447.6],[-1785.5,-1444.6],[-1758.7,-1440.6],[-1720.4,-1433.6],[-1707.6,-1433.3],[-1702.3,-1439],[-1698.2,-1470.1],[-1698.2,-1484]], // maiXuanThuong
  [[-1703.1,-1500],[-1710.2,-1513.6],[-1721.5,-1522.2],[-1738.3,-1529.6],[-1756,-1531.1],[-1777.8,-1529.9],[-1789.9,-1525.1],[-1796.8,-1518.6],[-1798.5,-1509.4],[-1798.6,-1500]], // maiXuanThuong
  [[-2000,-453.1],[-1989.7,-452.6],[-1987.3,-451.1],[-1986.8,-449.2],[-1994.9,-402.1],[-1997.3,-398],[-1999.2,-396.6],[-2000,-396.3]], // leTruc
  [[-2027.7,-449.2],[-2027.4,-452.7],[-2024.5,-454.4],[-2000,-453.1],[-2000,-396.3],[-2001.3,-395.8],[-2005.6,-396.1],[-2007.7,-397.3],[-2009.2,-399.5]], // leTruc
  [[-1810.2,0],[-1743,-105.3],[-1705.8,-161.6],[-1699.6,-163.9],[-1714.9,-127.2],[-1710.9,-125.6],[-1722.3,-97],[-1723,-97.2],[-1724,-94.6],[-1723.1,-94.2],[-1723.5,-92.8],[-1734.5,-63.7],[-1760.1,0]], // vuonGiam
  [[-1864.8,115.8],[-1871.7,108],[-1871.2,100.4],[-1864.7,85.3],[-1810.2,0],[-1760.1,0],[-1763.4,8.3],[-1755.1,11.4],[-1771.5,56.9],[-1804.1,139.9],[-1851.7,121.7]], // vuonGiam
];
const PATHS = [
  [-2686.5,1379.1,-2690.7,1378.9],
  [-2643,1299,-2646.1,1296.1],
  [-1714.2,-1433.45,-1714.3,-1429],
  [-1793.09,-1448.11,-1797.4,-1445.6],
  [-1757.8,-1500,-1757.8,-1495.6],
  [-1737.2,-1500,-1737.2,-1495],
  [-2000,-453.1,-2000,-457.1],
  [-2000,-397,-2005.4,-397],
  [-2000,-402.3,-1995.9,-402.3],
  [-2027.67,-449.56,-2032.8,-450],
  [-1795.16,-23.57,-1798.8,-25.9],
  [-1714.1,-117.57,-1705.9,-114.3],
  [-1871.37,102.94,-1876.6,102.6],
  [-1864.8,115.8,-1867.1,120.6],
];
const BOARDS = [
  { x: -2684.35, z: 1378.62, ry: -1.527 }, // vuon1-6
  { x: -1715.6, z: -1435.15, ry: 0.208 }, // maiXuanThuong
  { x: -2000.91, z: -451.1, ry: 2.991 }, // leTruc
  { x: -1793.67, z: -25.19, ry: -1.708 }, // vuonGiam
];
// building whose centroid lands in a park ring -> removed (WAVE 8 rule)
export function parkHide(b) {
  const r = b && b.ring;
  if (!r || r.length < 3) return false;
  let cx = 0, cz = 0;
  for (const p of r) { cx += p[0]; cz += p[1]; }
  cx /= r.length; cz /= r.length;
  for (const rg of HIDE_RINGS) if (pip(cx, cz, rg)) return true;
  return false;
}

export function buildPark(THREE) {
  const g = new THREE.Group();
  g.name = 'osm-cv07';
  const M2 = mats(THREE);
  const inPark = (x, z) => HIDE_RINGS.some((rg) => pip(x, z, rg));

  // one bucket per material across all 4 parks -> ~10 draw calls total
  const curbA = arr(), paveA = arr(), pathA = arr(), boardA = arr();
  const trunks = [], crowns = [], seats = [], backs = [], lposts = [], lheads = [];
  let ti = 0;

  for (const ring of DECO) {
    const nrm = normalsOf(ring);
    // stone curb + paved promenade loop just inside the boundary
    band(curbA, ring, nrm, -0.35, -1.15, 0.07);
    band(paveA, ring, nrm, -1.2, -4.4, 0.05);
    // tree row further inside, ~14 m apart, jittered crowns
    for (const w of ringWalk(ring, nrm, 14)) {
      const x = w.x - w.nx * 7.6, z = w.z - w.nz * 7.6;
      if (!inPark(x, z)) continue;
      if (onCarriageway(x, z)) continue; // TR01: no trunk on the carriageway
      const s = 0.85 + h1(ti * 3.7) * 0.5;
      const sy = 0.9 + h1(ti * 1.3) * 0.35;
      trunks.push({ x, y: 1.2, z, sy });
      crowns.push({ x, y: 3.4 * sy, z, sx: s * 1.7, sy: s * 1.35, sz: s * 1.7, ry: h1(ti) * 3.14 });
      ti++;
    }
    // benches on the promenade facing the park centre
    for (const w of ringWalk(ring, nrm, 36)) {
      const x = w.x - w.nx * 3.1, z = w.z - w.nz * 3.1;
      if (!inPark(x, z)) continue;
      const ry = Math.atan2(-w.nx, -w.nz); // local +z faces inward
      seats.push({ x, y: 0.45, z, ry });
      backs.push({ x: x + w.nx * 0.24, y: 0.72, z: z + w.nz * 0.24, ry });
    }
    // lamps between promenade and tree row
    for (const w of ringWalk(ring, nrm, 28)) {
      const x = w.x - w.nx * 5.6, z = w.z - w.nz * 5.6;
      if (!inPark(x, z)) continue;
      lposts.push({ x, y: 1.7, z });
      lheads.push({ x, y: 3.5, z });
    }
  }

  // entrance paths: ring edge -> road point. y=0.105 clears every ROAD_Y
  // sheet (street.js max = motorway 0.10) so paths stay visible where they
  // meet roads; ~3.5 cm above residential 0.07 is negligible.
  for (const [ax, az, bx, bz] of PATHS) seg(pathA, ax, az, bx, bz, 3, 0.105);

  // name board per park: 2 posts + rotated slab, facing the road
  for (const b of BOARDS) {
    const c = Math.cos(b.ry), s2 = Math.sin(b.ry);
    const loc = (lx, lz) => [b.x + lx * c + lz * s2, b.z - lx * s2 + lz * c];
    const p1 = loc(-1.6, 0), p2 = loc(1.6, 0);
    boxArr(boardA, 0.12, 1.5, 0.12, p1[0], 0, p1[1]);
    boxArr(boardA, 0.12, 1.5, 0.12, p2[0], 0, p2[1]);
    rotBox(boardA, 3.4, 1.0, 0.1, b.x, 1.3, b.z, b.ry);
  }

  g.add(mesh(THREE, curbA, M2.stone, 'cv07-curb'));
  g.add(mesh(THREE, paveA, M2.pave, 'cv07-pave'));
  g.add(mesh(THREE, pathA, M2.pave, 'cv07-paths'));
  g.add(mesh(THREE, boardA, M2.board, 'cv07-boards'));
  const tGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  const cGeo = new THREE.IcosahedronGeometry(1, 1);
  const sGeo = new THREE.BoxGeometry(1.7, 0.09, 0.48), bGeo = new THREE.BoxGeometry(1.7, 0.5, 0.08);
  const lpGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.4, 6), lhGeo = new THREE.IcosahedronGeometry(0.24, 0);
  for (const [name, geo, mat, list] of [
    ['cv07-trees', tGeo, M2.trunk, trunks], ['cv07-crowns', cGeo, M2.leaf, crowns],
    ['cv07-benches', sGeo, M2.wood, seats], ['cv07-backs', bGeo, M2.wood, backs],
    ['cv07-lposts', lpGeo, M2.post, lposts], ['cv07-lheads', lhGeo, M2.head, lheads],
  ]) {
    const im = inst(THREE, geo, mat, list);
    if (im) { im.name = name; g.add(im); }
  }
  return g;
}

function mesh(THREE, A, mat, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name; m.userData.noCast = true;
  return m;
}
