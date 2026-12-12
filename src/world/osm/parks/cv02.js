// cv02.js — CV02 Công viên Indira Gandhi (WAVE 8): the park is a green belt
// around a big central lake (OSM tiles t_-9_1..t_-8_2). Adds what the flat
// green+water sheets lack: stone embankment at the waterline, paved lakeside
// promenade with railing, tree rows, benches, lamps, 4 entrance paths and a
// name board. parkHide() drops the one OSM building standing inside the park.
// Data rings were unioned offline from the tile JSONs (edge-cancellation);
// no colliders (everything walkable, like the Y01 precinct court).

const PARK_C = [-3990, 1106]; // cong_vien_osm.json centre (advisory only)

// ring data generated from tile JSONs (tools: /tmp/fp4/cv02/plot.py union)
const LAKE_RING = [[-4139.30,957.10],[-4124.80,955.40],[-4113.40,955.60],[-4097.40,958.80],[-4088.30,959.60],[-4079.70,958.90],[-4062.00,954.80],[-4040.70,943.40],[-4037.30,942.20],[-4033.70,941.60],[-4013.60,941.40],[-4010.20,942.90],[-4007.20,945.80],[-4000.00,961.40],[-3995.80,970.50],[-3984.60,984.20],[-3968.10,1000.00],[-3957.50,1010.20],[-3938.60,1024.60],[-3902.90,1045.80],[-3837.50,1086.30],[-3834.50,1090.80],[-3833.20,1096.20],[-3833.30,1102.00],[-3835.80,1108.00],[-3876.20,1150.30],[-3888.90,1165.80],[-3899.80,1183.60],[-3913.60,1222.30],[-3917.70,1228.80],[-3924.50,1234.90],[-3933.80,1238.00],[-3944.30,1238.00],[-3954.30,1234.60],[-4000.00,1206.00],[-4010.70,1199.30],[-4012.90,1197.00],[-4014.40,1193.60],[-4017.10,1183.10],[-4019.80,1176.50],[-4023.80,1169.30],[-4030.80,1160.80],[-4036.70,1156.30],[-4043.20,1152.50],[-4056.40,1147.70],[-4058.60,1145.90],[-4071.60,1130.20],[-4082.40,1114.50],[-4097.10,1088.10],[-4103.00,1079.50],[-4110.20,1071.00],[-4122.00,1060.00],[-4127.80,1051.80],[-4144.10,1000.00],[-4144.60,998.50],[-4146.50,987.20],[-4147.80,969.20],[-4147.00,963.30],[-4144.30,959.50]];
const PARK_RINGS = [
  [[-4000.00,919.30],[-4171.00,939.50],[-4168.10,973.10],[-4163.10,1000.00],[-4000.00,1000.00]],
  [[-4163.10,1000.00],[-4159.80,1017.50],[-4153.00,1070.40],[-4171.90,1084.40],[-4181.20,1105.40],[-4157.90,1117.40],[-4127.10,1150.30],[-4102.30,1129.60],[-4036.20,1205.20],[-4059.50,1223.10],[-4092.00,1188.90],[-4112.70,1224.20],[-4000.00,1280.20],[-4000.00,1000.00]],
  [[-3940.30,1000.00],[-3955.60,988.40],[-3981.80,964.50],[-3993.20,943.80],[-3996.30,918.90],[-4000.00,919.30],[-4000.00,1000.00]],
  [[-3957.30,1259.50],[-3900.10,1245.20],[-3873.30,1263.50],[-3799.30,1153.70],[-3834.50,1128.90],[-3815.00,1097.30],[-3819.30,1078.80],[-3861.80,1050.30],[-3924.10,1012.30],[-3940.30,1000.00],[-4000.00,1000.00],[-4000.00,1280.20],[-3975.90,1292.20],[-3957.30,1259.50]],
];


function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// building whose centroid lands in the park belt -> removed (WAVE 8 rule)
export function parkHide(b) {
  const r = b && b.ring;
  if (!r || r.length < 3) return false;
  let cx = 0, cz = 0;
  for (const p of r) { cx += p[0]; cz += p[1]; }
  cx /= r.length; cz /= r.length;
  for (const rg of PARK_RINGS) if (pip(cx, cz, rg)) return true;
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
    // two tris, +Y normal, both windings covered by DoubleSide anyway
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

export function buildPark(THREE) {
  const g = new THREE.Group();
  g.name = 'osm-cv02';
  const M2 = mats(THREE);
  const nrm = normalsOf(LAKE_RING);
  const inPark = (x, z) => PARK_RINGS.some((rg) => pip(x, z, rg));
  const nearPark = (x, z) => inPark(x, z) || inPark(x + 1.5, z) || inPark(x - 1.5, z) || inPark(x, z + 1.5) || inPark(x, z - 1.5);

  // A embankment curb at the waterline + B promenade band outside it
  const A1 = arr(), A2 = arr();
  band(A1, LAKE_RING, nrm, -0.3, 1.5, 0.06);
  band(A2, LAKE_RING, nrm, 2.2, 6.4, 0.05);
  g.add(mesh(THREE, A1, M2.stone, 'cv02-embank'));
  g.add(mesh(THREE, A2, M2.pave, 'cv02-promenade'));

  // C railing: instanced posts + one thin top-rail band at the water side
  const posts = [], railA = arr();
  for (const w of ringWalk(LAKE_RING, nrm, 5.5)) {
    if (!nearPark(w.x + w.nx * 1.6, w.z + w.nz * 1.6)) continue;
    posts.push({ x: w.x + w.nx * 1.6, y: 0.5, z: w.z + w.nz * 1.6 });
  }
  band(railA, LAKE_RING, nrm, 1.52, 1.68, 0.98);
  const pGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.0, 5);
  const pm = inst(THREE, pGeo, M2.rail, posts);
  if (pm) g.add(pm);
  g.add(mesh(THREE, railA, M2.rail, 'cv02-rail'));

  // D tree rows: outer promenade edge, ~13 m apart, jittered crowns
  const trunks = [], crowns = [];
  let ti = 0;
  for (const w of ringWalk(LAKE_RING, nrm, 13)) {
    const x = w.x + w.nx * 8.8, z = w.z + w.nz * 8.8;
    if (!nearPark(x, z)) continue;
    const s = 0.85 + h1(ti * 3.7) * 0.5;
    trunks.push({ x, y: 1.2, z, sy: 0.9 + h1(ti * 1.3) * 0.35 });
    crowns.push({ x, y: 3.4 * trunks[trunks.length - 1].sy, z, sx: s * 1.7, sy: s * 1.35, sz: s * 1.7, ry: h1(ti) * 3.14 });
    ti++;
  }
  const tGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  const cGeo = new THREE.IcosahedronGeometry(1, 1);
  const tm = inst(THREE, tGeo, M2.trunk, trunks), cm = inst(THREE, cGeo, M2.leaf, crowns);
  if (tm) g.add(tm);
  if (cm) g.add(cm);

  // E benches every ~34 m facing the lake; F lamps every ~26 m outside them
  const seats = [], backs = [], lposts = [], lheads = [];
  for (const w of ringWalk(LAKE_RING, nrm, 34)) {
    const x = w.x + w.nx * 2.9, z = w.z + w.nz * 2.9;
    if (!nearPark(x, z)) continue;
    const ry = Math.atan2(-w.nx, -w.nz); // local +z faces the water
    seats.push({ x, y: 0.45, z, ry });
    backs.push({ x: x + w.nx * 0.24, y: 0.72, z: z + w.nz * 0.24, ry });
  }
  for (const w of ringWalk(LAKE_RING, nrm, 26)) {
    const x = w.x + w.nx * 7.4, z = w.z + w.nz * 7.4;
    if (!nearPark(x, z)) continue;
    lposts.push({ x, y: 1.7, z });
    lheads.push({ x, y: 3.5, z });
  }
  const sGeo = new THREE.BoxGeometry(1.7, 0.09, 0.48), bGeo = new THREE.BoxGeometry(1.7, 0.5, 0.08);
  const lpGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.4, 6), lhGeo = new THREE.IcosahedronGeometry(0.24, 0);
  for (const [geo, mat, list] of [[sGeo, M2.wood, seats], [bGeo, M2.wood, backs], [lpGeo, M2.post, lposts], [lhGeo, M2.head, lheads]]) {
    const im = inst(THREE, geo, mat, list);
    if (im) g.add(im);
  }

  // G entrance paths: road side -> promenade at the four belt gaps
  const A3 = arr();
  seg(A3, -4096, 934, -4096, 964, 3, 0.055);
  seg(A3, -4182, 1105, -4146, 1105, 3, 0.055);
  seg(A3, -3960, 1294, -3960, 1238, 3, 0.055);
  seg(A3, -3796, 1100, -3840, 1100, 3, 0.055);
  g.add(mesh(THREE, A3, M2.pave, 'cv02-paths'));

  // H name board at the north entrance (faces the road, +z north-ish)
  const A4 = arr();
  boxArr(A4, 0.12, 1.5, 0.12, -4097.6, 0, 968);
  boxArr(A4, 0.12, 1.5, 0.12, -4094.4, 0, 968);
  boxArr(A4, 3.4, 1.0, 0.1, -4096, 1.3, 968);
  g.add(mesh(THREE, A4, M2.board, 'cv02-board'));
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