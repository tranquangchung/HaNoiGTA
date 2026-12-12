// cv12.js — CV12 four parks (WAVE 8): Vườn hoa Cổ Tân, Vườn hoa Thi Sách,
// Music Garden, Vườn hoa Bắc Long Biên. OSM tiles already draw the flat green
// lawn sheet; this adds what it lacks: stone curb + paved promenade loop
// inside each park ring, entrance paths from the nearest roads, tree rows,
// benches, lamps and a name board per park. Stricter ring rule than CV07: a
// ring counts only if its centroid is inside the site rect, so the 19-8 park
// ring touching Music Garden (CV11/fp3 claim) is NOT touched here. parkHide()
// drops the one OSM building inside a park ring (Music Garden, 9.6 m blk at
// 515.7,537.8). The thin 29x3 m sliver south of Bắc Long Biên is hide-only
// (no promenade furniture — too narrow). Rings/paths/boards generated offline
// from the tile JSONs (/tmp/cv12/gen.cjs). No colliders (walkable, like CV02).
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
  // outward normals via signed-area winding (robust for CW and CCW rings;
  // the old per-vertex radial test never flipped on long-radius edges)
  const n = ring.length, out = [];
  let A = 0;
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  const s = A > 0 ? 1 : -1; // CCW: outward=(dz,-dx); CW: outward=(-dz,dx)
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    out.push([s * dz, -s * dx]);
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
// --- data (generated offline from tile JSONs; see /tmp/cv12/gen.cjs) ---
const HIDE_RINGS = [
  [[533.8,461],[594.4,446.9],[577.4,384.2],[575.5,381.3],[573.8,380.7],[570.5,382],[519.5,442.3],[517.9,446.5],[517.7,451.1],[519.1,455.5],[521.7,459.2],[525.5,461.8]], // coTan
  [[224.6,1636.8],[207,1639.9],[203.3,1633.4],[209.3,1608.2],[211.7,1592.1],[212.7,1571.4]], // thiSach
  [[509.3,524.8],[500.5,555.7],[554.2,570.8],[587.2,552.1],[588.6,547.1]], // musicGarden
  [[1334.8,-1904.8],[1371.4,-1919.4],[1379.1,-1925.4],[1385.9,-1932.3],[1396.3,-1947.5],[1399,-1954.1],[1400.9,-1966.1],[1400.5,-1977.2],[1398.2,-1983.5],[1392.9,-1990.3],[1386.3,-1996.3],[1379.2,-2000],[1350.2,-2000],[1345.1,-1998.1],[1335.1,-1992.7],[1328.9,-1985.3],[1323.7,-1976.2],[1321.1,-1955.9],[1321.9,-1935.5],[1324.8,-1923.6]], // bacLongBien
  [[1379.2,-2000],[1376,-2001.7],[1365.3,-2002.8],[1353.9,-2001.4],[1350.2,-2000]], // bacLongBien
];
const DECO = [
  [[533.8,461],[594.4,446.9],[577.4,384.2],[575.5,381.3],[573.8,380.7],[570.5,382],[519.5,442.3],[517.9,446.5],[517.7,451.1],[519.1,455.5],[521.7,459.2],[525.5,461.8]], // coTan
  [[224.6,1636.8],[207,1639.9],[203.3,1633.4],[209.3,1608.2],[211.7,1592.1],[212.7,1571.4]], // thiSach
  [[509.3,524.8],[500.5,555.7],[554.2,570.8],[587.2,552.1],[588.6,547.1]], // musicGarden
  [[1334.8,-1904.8],[1371.4,-1919.4],[1379.1,-1925.4],[1385.9,-1932.3],[1396.3,-1947.5],[1399,-1954.1],[1400.9,-1966.1],[1400.5,-1977.2],[1398.2,-1983.5],[1392.9,-1990.3],[1386.3,-1996.3],[1379.2,-2000],[1350.2,-2000],[1345.1,-1998.1],[1335.1,-1992.7],[1328.9,-1985.3],[1323.7,-1976.2],[1321.1,-1955.9],[1321.9,-1935.5],[1324.8,-1923.6]], // bacLongBien
];
const PATHS = [
  [529.81,461.38,530.2,465.4],
  [592.97,441.62,599.3,439.9],
  [211.73,1591.41,207.3,1591.2],
  [207,1639.9,204.8,1644.2],
  [509.3,524.8,506.7,521.4],
  [500.5,555.7,497.4,565.3],
  [1333.7,-1991.02,1330.5,-1993.7],
  [1398.2,-1983.5,1402.8,-1986.6],
];
const BOARDS = [
  { x: 530.8, z: 459.41, ry: -0.099 }, // coTan
  { x: 211.87, z: 1593.61, ry: -2.056 }, // thiSach
  { x: 511.14, z: 526, ry: -2.374 }, // musicGarden
  { x: 1335.2, z: -1989.42, ry: -2.31 }, // bacLongBien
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
  g.name = 'osm-cv12';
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

  g.add(mesh(THREE, curbA, M2.stone, 'cv12-curb'));
  g.add(mesh(THREE, paveA, M2.pave, 'cv12-pave'));
  g.add(mesh(THREE, pathA, M2.pave, 'cv12-paths'));
  g.add(mesh(THREE, boardA, M2.board, 'cv12-boards'));
  const tGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  const cGeo = new THREE.IcosahedronGeometry(1, 1);
  const sGeo = new THREE.BoxGeometry(1.7, 0.09, 0.48), bGeo = new THREE.BoxGeometry(1.7, 0.5, 0.08);
  const lpGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.4, 6), lhGeo = new THREE.IcosahedronGeometry(0.24, 0);
  for (const [name, geo, mat, list] of [
    ['cv12-trees', tGeo, M2.trunk, trunks], ['cv12-crowns', cGeo, M2.leaf, crowns],
    ['cv12-benches', sGeo, M2.wood, seats], ['cv12-backs', bGeo, M2.wood, backs],
    ['cv12-lposts', lpGeo, M2.post, lposts], ['cv12-lheads', lhGeo, M2.head, lheads],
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
