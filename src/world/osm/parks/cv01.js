// cv01.js — CV01 Vườn bách thảo Hà Nội / Hanoi Botanical Gardens (WAVE 8):
// the big green park at (-2205,-1254), tile JSONs t_-5_-3 + t_-4_-3. The tile
// data already lays the lawn sheets, the lakes and the footway network; this
// module adds the park furniture the flat sheets lack: stone waterline curbs
// and a paved promenade at the west lake, railing at both lakes (north lake:
// north shore only, so the 8 m isthmus between the lakes stays passable; the
// east end of the north lake is tile-clipped at x=-2000 and skipped there),
// ~180 scattered trees in 3 foliage tints, lakeside benches, the main
// (south) entrance name board and a short stub path from the board to the
// service road. parkHide1() drops the 9 unnamed OSM buildings standing
// inside the park rings (WAVE 8 rule: named buildings are never removed).
// Data rings/positions were generated offline from the tile JSONs
// (cv01_data.js). No colliders, no lamps (everything walkable, Y01 precedent).

import { GREEN, LAKE_BIG, LAKE_NORTH, TREES, BENCHES, BOARD, STUB } from './cv01_data.js';
import { onCarriageway } from '../trunk_guard.js'; // TR01: trunk-on-carriageway guard

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// building whose centroid lands in a park green ring -> removed (WAVE 8 rule)
export function parkHide1(b) {
  const r = b && b.ring;
  if (!r || r.length < 3) return false;
  if (b.name) return false; // named buildings (shops, cafes) stay
  let cx = 0, cz = 0;
  for (const p of r) { cx += p[0]; cz += p[1]; }
  cx /= r.length; cz /= r.length;
  for (const rg of GREEN) if (pip(cx, cz, rg)) return true;
  return false;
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

// horizontal band between ring offsets offA..offB (DoubleSide mats, +Y normals);
// skip(x,z) may drop a segment (tile-clip / shore gating)
function bandSkip(A, ring, nrm, offA, offB, y, skip) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p = ring[i], q = ring[j], na = nrm[i], nb = nrm[j];
    const ax = p[0] + na[0] * offA, az = p[1] + na[1] * offA;
    const bx = p[0] + na[0] * offB, bz = p[1] + na[1] * offB;
    const cx2 = q[0] + nb[0] * offB, cz2 = q[1] + nb[1] * offB;
    const dx2 = q[0] + nb[0] * offA, dz2 = q[1] + nb[1] * offA;
    if (skip && skip((ax + bx + cx2 + dx2) / 4, (az + bz + cz2 + dz2) / 4)) continue;
    // two tris, +Y normal, both windings covered by DoubleSide anyway
    A.pos.push(ax, y, az, bx, y, bz, cx2, y, cz2);
    A.pos.push(ax, y, az, cx2, y, cz2, dx2, y, dz2);
    for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
  }
}

// straight ribbon a->b, width w (entrance stub path)
function seg(A, ax, az, bx, bz, w, y) {
  let dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const nx = -dz * w / 2, nz = dx * w / 2;
  A.pos.push(ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz);
  A.pos.push(ax - nx, y, az - nz, bx + nx, y, bz + nz, ax + nx, y, az + nz);
  for (let k = 0; k < 6; k++) A.nrm.push(0, 1, 0);
}

// axis-aligned box into a bucket (name board)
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

const arr = () => ({ pos: [], nrm: [] });

let M = null;
function mats(THREE) {
  if (M) return M;
  const std = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  M = {
    stone: std(0x8f8a80), pave: std(0xcac4b4), rail: std(0xe8e4da),
    trunk: std(0x5a4330), wood: std(0x7a5a38), board: std(0x2f6b33),
    leafA: std(0x6f9c4c), leafB: std(0x5c8a42), leafC: std(0x86aa58),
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

function mesh(THREE, A, mat, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name; m.userData.noCast = true;
  return m;
}

// north-lake east end is clipped by the tile seam at x=-2000: skip bands/posts
// whose midpoint runs past it (water continues in t_-4_-3, no curb across it)
const clipN = (x) => x > -2008;
// north lake: railing on the north shore only (z < lake mid), isthmus side open
const northOnly = (z) => z > -1357.2;

export function buildPark1(THREE) {
  const g = new THREE.Group();
  g.name = 'osm-cv01';
  const M2 = mats(THREE);
  const nrmB = normalsOf(LAKE_BIG);
  const nrmN = normalsOf(LAKE_NORTH);

  // A waterline curb at both lakes; paved promenade band at the west lake
  // (the north lake's shore footway already exists 13 m out in the tile data)
  const A1 = arr(), A2 = arr();
  bandSkip(A1, LAKE_BIG, nrmB, -0.3, 1.5, 0.06, null);
  bandSkip(A2, LAKE_BIG, nrmB, 2.2, 6.4, 0.05, null);
  bandSkip(A1, LAKE_NORTH, nrmN, -0.3, 1.5, 0.06, clipN);
  g.add(mesh(THREE, A1, M2.stone, 'cv01-curb'));
  g.add(mesh(THREE, A2, M2.pave, 'cv01-promenade'));

  // B railing: instanced posts + thin top-rail band at the water side
  const posts = [], railA = arr();
  for (const w of ringWalk(LAKE_BIG, nrmB, 5.5)) {
    posts.push({ x: w.x + w.nx * 1.6, y: 0.5, z: w.z + w.nz * 1.6 });
  }
  for (const w of ringWalk(LAKE_NORTH, nrmN, 5.5)) {
    const px = w.x + w.nx * 1.6, pz = w.z + w.nz * 1.6;
    if (clipN(px) || northOnly(pz)) continue;
    posts.push({ x: px, y: 0.5, z: pz });
  }
  bandSkip(railA, LAKE_BIG, nrmB, 1.52, 1.68, 0.98, null);
  bandSkip(railA, LAKE_NORTH, nrmN, 1.52, 1.68, 0.98, (x, z) => clipN(x) || northOnly(z));
  const pGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.0, 5);
  const pm = inst(THREE, pGeo, M2.rail, posts);
  if (pm) g.add(pm);
  g.add(mesh(THREE, railA, M2.rail, 'cv01-rail'));

  // C trees: 180 pre-scattered positions (offline exclusions: water, roads,
  // kept buildings, POIs), trunks + crowns in 3 foliage tints
  const trunks = [], crowns = [[], [], []];
  TREES.forEach(([x, z, s, c], ti) => {
    if (onCarriageway(x, z)) return; // TR01: no trunk on the carriageway
    const sy = 0.9 + h1(ti * 1.3) * 0.35;
    trunks.push({ x, y: 1.2, z, sy });
    crowns[c % 3].push({ x, y: 3.4 * sy, z, sx: s * 1.7, sy: s * 1.35, sz: s * 1.7, ry: h1(ti) * 3.14 });
  });
  const tGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  const cGeo = new THREE.IcosahedronGeometry(1, 1);
  const tm = inst(THREE, tGeo, M2.trunk, trunks);
  if (tm) g.add(tm);
  [M2.leafA, M2.leafB, M2.leafC].forEach((mat, ci) => {
    const im = inst(THREE, cGeo, mat, crowns[ci]);
    if (im) g.add(im);
  });

  // D benches facing the water (data ry = atan2 toward the nearest shore pt)
  const seats = [], backs = [];
  for (const [x, z, ry] of BENCHES) {
    seats.push({ x, y: 0.45, z, ry });
    backs.push({ x: x - Math.sin(ry) * 0.24, y: 0.72, z: z - Math.cos(ry) * 0.24, ry });
  }
  const sGeo = new THREE.BoxGeometry(1.7, 0.09, 0.48), bGeo = new THREE.BoxGeometry(1.7, 0.5, 0.08);
  for (const [geo, mat, list] of [[sGeo, M2.wood, seats], [bGeo, M2.wood, backs]]) {
    const im = inst(THREE, geo, mat, list);
    if (im) g.add(im);
  }

  // E entrance stub: name board -> service road (main south entrance)
  const A3 = arr();
  seg(A3, STUB[0], STUB[1], STUB[2], STUB[3], 2.4, 0.055);
  g.add(mesh(THREE, A3, M2.pave, 'cv01-paths'));

  // F name board at the main entrance; panel faces east toward the road
  const A4 = arr();
  boxArr(A4, 0.12, 1.5, 0.12, BOARD[0], 0, BOARD[1] - 1.6);
  boxArr(A4, 0.12, 1.5, 0.12, BOARD[0], 0, BOARD[1] + 1.6);
  boxArr(A4, 0.1, 1.0, 3.4, BOARD[0], 1.3, BOARD[1]);
  g.add(mesh(THREE, A4, M2.board, 'cv01-board'));
  return g;
}
