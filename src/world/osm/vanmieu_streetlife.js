// vanmieu_streetlife.js — GG02 (WAVE 50b) ĐỜI SỐNG PHỐ, góc Văn Miếu–Quốc Tử Giám.
// hf04_life.js chỉ spawn life cho street 'oq'/'narrow' (:204-212); các phố quanh
// QTG là 'outer' => góc này không có vida nào nếu không có pass riêng. KHÔNG sửa
// hf04_life.js (global) — module này chỉ phủ dải lề của các đường THẬT trong
// box góc, lấy từ roads[] của tile (đã kiểm: tertiary 6.6m Phố QTG +
// residential 6.6m Phố Văn Miếu). Placement seeded, không đoán toạ độ.
// Budget: <= 3 merged mesh (cột+dây / xe máy / ghế+xe hàng) => +3 draw call/cả góc.
import { mulberry32 } from '../../core/00_const.js';

// Corner box: QTG street frontage + Van Mieu street (abs tile coords).
const CX0 = -1784, CX1 = -1686, CZ0 = 76, CZ1 = 194;

// Vertex-colour palettes, RGB 0..1.
const POLE_C = [0.55, 0.54, 0.50];                 // concrete
const WIRE_C = [0.13, 0.13, 0.14];
const BIKE_C = [[0.12, 0.12, 0.13], [0.35, 0.08, 0.07], [0.55, 0.56, 0.58],
  [0.10, 0.22, 0.45], [0.20, 0.20, 0.18], [0.45, 0.38, 0.15]];
const SEAT_C = [0.10, 0.09, 0.08];
const STOOL_C = [[0.10, 0.32, 0.72], [0.72, 0.14, 0.10], [0.15, 0.45, 0.25],
  [0.75, 0.55, 0.10]];                             // xanh / đỏ / xanh lá / vàng
const TABLE_C = [0.35, 0.24, 0.16];
const CART_C = [[0.52, 0.52, 0.50], [0.40, 0.42, 0.45]];
const TARP_C = [[0.15, 0.40, 0.25], [0.20, 0.35, 0.60], [0.65, 0.55, 0.20]];
const GOODS_C = [[0.80, 0.45, 0.10], [0.35, 0.55, 0.20], [0.75, 0.70, 0.55]];
const WOOD_C = [0.45, 0.33, 0.20];

function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function arr() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
// Axis-aligned box: centred (cx,cz), y0 = bottom; top + 4 sides (same as van_mieu).
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// Oriented box (yaw ry about Y) + part() = box offset in the box's own frame.
function boxR(A, cx, y0, cz, w, h, d, ry, c) {
  const cs = Math.cos(ry), sn = Math.sin(ry), hx = w / 2, hz = d / 2, y1 = y0 + h;
  const P = (sx, sz, y) => [cx + sx * hx * cs - sz * hz * sn, y, cz + sx * hx * sn + sz * hz * cs];
  const b00 = P(-1, -1, y0), b10 = P(1, -1, y0), b11 = P(1, 1, y0), b01 = P(-1, 1, y0);
  const t00 = P(-1, -1, y1), t10 = P(1, -1, y1), t11 = P(1, 1, y1), t01 = P(-1, 1, y1);
  q(A, t00, t10, t11, t01, 0, 1, 0, c);                       // top
  q(A, b10, b11, t11, t10, cs, 0, sn, c);                     // +x face
  q(A, b01, b11, t11, t01, -sn, 0, cs, c);                    // +z face
  q(A, b10, b00, t00, t10, sn, 0, -cs, c);                    // -z face
  q(A, b00, b01, t01, t00, -cs, 0, -sn, c);                   // -x face
}
function part(A, cx, cz, ry, ox, oz, y0, w, h, d, c) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  boxR(A, cx + ox * cs - oz * sn, y0, cz + ox * sn + oz * cs, w, h, d, ry, c);
}
// One straight thin wire chord (yaw-aligned box). Sag = caller passes 2 chords
// through a lowered midpoint.
function wire(A, ax, ay, az, bx, by, bz, t) {
  const dx = bx - ax, dz = bz - az;
  const hw = Math.sqrt(dx * dx + dz * dz) / 2;
  if (hw < 1e-3) return;
  boxR(A, (ax + bx) / 2, (ay + by) / 2 - t / 2, (az + bz) / 2,
    hw * 2, t, t, Math.atan2(dz, dx), WIRE_C);
}
function wireSag(A, ax, ay, az, bx, by, bz, drop, t) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ay + by) / 2 - drop;
  wire(A, ax, ay, az, mx, my, mz, t);
  wire(A, mx, my, mz, bx, by, bz, t);
}

// Clip a road segment to the corner box (Liang–Barsky on t∈[0,1]).
function clipSeg(ax, az, bx, bz) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  const pairs = [[ax, dx, CX0, CX1], [az, dz, CZ0, CZ1]];
  for (const [p, d, lo, hi] of pairs) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    let ta = (lo - p) / d, tb = (hi - p) / d;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t1 <= t0) return null;
  }
  return [ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1];
}
function hit(bbs, x, z, m) {
  for (const b of bbs) {
    if (x > b[0] - m && x < b[1] + m && z > b[2] - m && z < b[3] + m) return true;
  }
  return false;
}

// One row of concrete poles + along-row 3-wire bundle. Returns pole positions.
function poleRow(A, s, ux, uz, nx, nz, side, off, dEnd, step, bbs) {
  const row = [];
  for (let d0 = 7; d0 < dEnd; d0 += step) {
    const px = s.ax + ux * d0 + nx * off * side;
    const pz = s.az + uz * d0 + nz * off * side;
    if (hit(bbs, px, pz, 0.35)) { row.push(null); continue; }
    boxT(A, px, 0, pz, 0.34, 0.35, 0.34, POLE_C);                       // base
    boxT(A, px, 0.35, pz, 0.16, 6.15, 0.16, POLE_C);                    // shaft
    boxR(A, px, 6.15, pz, 1.0, 0.09, 0.09, Math.atan2(nz, nx), POLE_C); // crossarm
    boxT(A, px, 6.5, pz, 0.5, 0.22, 0.5, POLE_C);                       // canopy box
    row.push([px, pz]);
  }
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1], b = row[i];
    if (!a || !b) continue;
    for (const [o, y] of [[-0.38, 6.18], [0, 6.30], [0.38, 6.18]]) {
      wireSag(A, a[0] + nx * o, y, a[1] + nz * o,
        b[0] + nx * o, y, b[1] + nz * o, 0.2, 0.035);
    }
  }
  return row;
}
// Poles + wires: single row on short segments, DOUBLE row + crossing wires on
// long ones (NGUOI_HN_SOI #3 — "bó dây chằng chịt trên cột bê tông").
function polePass(A, s, bbs) {
  const rng = mulberry32((hash01(s.seed + ':pole') * 2147483647) | 0);
  const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
  if (L < 10) return;
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const sides = L > 28 ? [1, -1] : [rng() < 0.5 ? 1 : -1];
  const rows = sides.map((side, i) =>
    poleRow(A, s, ux, uz, nx, nz, side, s.w / 2 + 0.55 + i * 0.3, L - 4, 12, bbs));
  if (rows.length === 2) {
    const n = Math.min(rows[0].length, rows[1].length);
    for (let i = 0; i < n; i++) {
      const a = rows[0][i], b = rows[1][i];
      if (!a || !b) continue;
      wireSag(A, a[0], 6.25, a[1], b[0], 6.25, b[1], 0.18, 0.035);
      wireSag(A, a[0] + nx * 0.3, 6.42, a[1] + nz * 0.3,
        b[0] + nx * 0.3, 6.42, b[1] + nz * 0.3, 0.18, 0.03);
    }
  }
}

// Parked scooters, dense clusters, slightly diagonal (vỉa hè bị lấn).
function bikePass(A, s, bbs) {
  const rng = mulberry32((hash01(s.seed + ':bike') * 2147483647) | 0);
  const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
  if (L < 8) return;
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const roadA = Math.atan2(dz, dx);
  for (let d0 = 4; d0 < L - 2; d0 += 6.5) {
    if (rng() < 0.24) continue;
    const cluster = 1 + ((rng() * 4) | 0);
    const side = rng() < 0.5 ? 1 : -1;
    for (let k = 0; k < cluster; k++) {
      const dk = d0 + k * 1.15 + rng() * 0.3;
      const lat = s.w / 2 + 1.25 + rng() * 1.0;
      const px = s.ax + ux * dk + nx * lat * side;
      const pz = s.az + uz * dk + nz * lat * side;
      if (hit(bbs, px, pz, 0.65)) continue;
      const ry = roadA + (rng() - 0.5) * 0.7;
      const col = BIKE_C[(rng() * BIKE_C.length) | 0];
      part(A, px, pz, ry, 0, 0, 0.16, 1.35, 0.30, 0.44, col);           // deck/body
      part(A, px, pz, ry, 0.52, 0, 0.40, 0.16, 0.62, 0.40, col);        // front shield
      part(A, px, pz, ry, 0.48, 0, 0.98, 0.09, 0.09, 0.62, SEAT_C);     // handlebar
      part(A, px, pz, ry, -0.18, 0, 0.46, 0.60, 0.13, 0.38, SEAT_C);    // seat
      part(A, px, pz, ry, 0.52, 0, 0.0, 0.30, 0.30, 0.10, WIRE_C);      // front wheel
      part(A, px, pz, ry, -0.50, 0, 0.0, 0.30, 0.30, 0.10, WIRE_C);     // rear wheel
    }
  }
}

// Plastic stools + low tables + vendor carts on the kerb (hàng rong, quán).
function propPass(A, s, bbs) {
  const rng = mulberry32((hash01(s.seed + ':prop') * 2147483647) | 0);
  const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
  if (L < 8) return;
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const roadA = Math.atan2(dz, dx);
  for (let d0 = 6; d0 < L - 3; d0 += 12) {
    if (rng() < 0.4) continue;
    const side = rng() < 0.5 ? 1 : -1;
    const lat = s.w / 2 + 1.7 + rng() * 1.1;
    const px = s.ax + ux * d0 + nx * lat * side;
    const pz = s.az + uz * d0 + nz * lat * side;
    if (hit(bbs, px, pz, 0.8)) continue;
    if (rng() < 0.28) {
      // xe hàng rong: cart + tarp canopy + goods
      const cc = CART_C[(rng() * CART_C.length) | 0];
      const tc = TARP_C[(rng() * TARP_C.length) | 0];
      part(A, px, pz, roadA, 0, 0, 0.32, 1.90, 0.55, 1.05, cc);         // cart bed
      part(A, px, pz, roadA, 0, 0, 0.87, 0.95, 0.24, 0.55, GOODS_C[(rng() * GOODS_C.length) | 0]);
      for (const ox of [-0.75, 0.75]) {
        part(A, px, pz, roadA, ox, 0, 1.40, 0.06, 1.10, 0.06, WOOD_C);  // canopy posts
      }
      part(A, px, pz, roadA, 0, 0, 1.50, 2.10, 0.06, 1.25, tc);         // tarp roof
      part(A, px, pz, roadA, 0, 0.55, 0.02, 0.62, 0.30, 0.08, WIRE_C);  // wheels
      part(A, px, pz, roadA, 0, -0.55, 0.02, 0.62, 0.30, 0.08, WIRE_C);
    } else {
      // quán: low table + ring of green/red/blue plastic stools
      boxT(A, px, 0, pz, 0.55, 0.34, 0.55, TABLE_C);
      const nS = 3 + ((rng() * 4) | 0);
      for (let k = 0; k < nS; k++) {
        const a = (k / nS) * Math.PI * 2 + rng() * 0.8;
        const r = 0.62 + rng() * 0.3;
        boxT(A, px + Math.cos(a) * r, 0, pz + Math.sin(a) * r,
          0.30, 0.36, 0.30, STOOL_C[(rng() * STOOL_C.length) | 0]);
      }
    }
  }
}

let mPole = null, mBike = null, mProp = null;
function streetMats(THREE) {
  if (!mPole) mPole = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  if (!mBike) mBike = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
  if (!mProp) mProp = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return [mPole, mBike, mProp];
}
function mk(THREE, A, mat, name) {
  if (!A.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.userData.noCast = true;   // street props: no shadow casting (kit convention)
  m.userData.detail = true;   // LOD hides on far tiles
  return m;
}

// Entry point (index.js, after districtHousesGen). <= 3 merged meshes.
// chunk > 0 = time-budgeted yields (same N05 pattern as D1).
export function* vanmieuStreetlifeGen(THREE, data, chunk = 0) {
  const roads = (data && data.roads) || [];
  const segs = [];
  for (const r of roads) {
    const pts = r.pts || [];
    if (pts.length < 2) continue;
    const cls = r.cls || '';
    if (cls === 'footway' || cls === 'path' || cls === 'pedestrian' || cls === 'steps') continue;
    const w = r.width || 5;
    if (w < 5) continue;
    for (let i = 0; i < pts.length - 1; i++) {
      const c = clipSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (!c) continue;
      segs.push({ ax: c[0], az: c[1], bx: c[2], bz: c[3], w,
        seed: pts[i][0] + ':' + pts[i][1] + ':' + i });
    }
  }
  if (!segs.length) return [];
  // building bboxes in the extended box => props never land inside a wall
  const bbs = [];
  for (const b of (data.buildings || [])) {
    const ring = b.ring;
    if (!ring || ring.length < 3) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of ring) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    if (x1 < CX0 - 8 || x0 > CX1 + 8 || z1 < CZ0 - 8 || z0 > CZ1 + 8) continue;
    bbs.push([x0, x1, z0, z1]);
  }
  const poleA = arr(), bikeA = arr(), propA = arr();
  const step = (s) => { polePass(poleA, s, bbs); bikePass(bikeA, s, bbs); propPass(propA, s, bbs); };
  if (chunk > 0) {
    for (let i = 0; i < segs.length; ) {
      const t0 = performance.now();
      let j = i;
      do { step(segs[j]); j++; } while (j < segs.length && performance.now() - t0 < 24);
      i = j;
      if (i < segs.length) yield 'd';
    }
  } else {
    for (const s of segs) step(s);
  }
  const [mP, mB, mR] = streetMats(THREE);
  const out = [];
  const a = mk(THREE, poleA, mP, 'gg2-street-poles');
  if (a) out.push(a);
  const b = mk(THREE, bikeA, mB, 'gg2-street-bikes');
  if (b) out.push(b);
  const c = mk(THREE, propA, mR, 'gg2-street-props');
  if (c) out.push(c);
  return out;
}