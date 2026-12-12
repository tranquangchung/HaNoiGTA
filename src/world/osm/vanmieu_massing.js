// vanmieu_massing.js — GG01 (WAVE 50a) HÌNH KHỐI, góc Văn Miếu–Quốc Tử Giám.
// Weathering pass for the houses D1 (district_houses) does NOT paint inside the
// core-corner box: mái tôn cơi nới, bồn nước inox, chảo vệ tinh, điều hoà treo
// ngoài, vệt tường mốc — "không đều từng nhà một kiểu" (NGUOI_HN_SOI #1).
// Placement replays unitPlan()/roadIndex() from district_houses.js so roof/edge
// geometry matches the rendered units exactly (same seed, same rng order).
// Selection is data-driven from the OSM tile (kind/levels/ring) — nothing guessed.
// Budget: <= 2 merged meshes (deco + inox) => +2 draw calls for the whole corner.
import { unitPlan, roadIndex, classify } from './district_houses.js';
import { mulberry32 } from '../../core/00_const.js';

// GG01 core-corner box (van mieu grounds +QTG street frontage), abs tile coords.
const GX0 = -1900, GX1 = -1560, GZ0 = -260, GZ1 = 280;
// Temple-grounds margin (QU04 van_mieu footprint 124x300 @ (-1730,-17.5)) — never detail.
const LX0 = -1806, LX1 = -1654, LZ0 = -182, LZ1 = 148;

const ALLOW = new Set(['blk', 'apartments', 'house', 'residential', 'yes',
  'detached', 'semidetached_house', 'terrace', 'retail', 'commercial', 'office']);

// Weathered tôn / inox / grime, RGB 0..1 (materials are vertexColors).
const TON = [[0.42, 0.45, 0.48], [0.5, 0.47, 0.44], [0.55, 0.4, 0.3],
  [0.38, 0.4, 0.43], [0.47, 0.44, 0.4]];
const ACW = [[0.82, 0.82, 0.78], [0.76, 0.75, 0.7]];
const STREAK = [[0.32, 0.36, 0.28], [0.35, 0.31, 0.25], [0.28, 0.26, 0.24],
  [0.3, 0.34, 0.3]];
const INOX = [0.72, 0.74, 0.76];
const DISH = [0.22, 0.23, 0.25];

function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function arr() { return { pos: [], nrm: [], uv: [], col: [], idx: [] }; }
function quad(A, p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1, c) {
  const b = A.pos.length / 3;
  A.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  A.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
  A.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
  const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
  if (gx * nx + gy * ny + gz * nz < 0) A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else A.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
// Same contract as district_houses box(): base-centre on a wall face/roof line,
// w along (dx,dz), h up, dp deep along (nx,nz). Front/top/2 sides only.
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gxp = bx + nx * dp, gzp = bz + nz * dp;
  const ty = oy + h;
  quad(A, [ax, oy, az], [bx, oy, bz], [gxp, ty, gzp], [fx, ty, fz], nx, 0, nz, 0, 0, 1, 1, c);
  quad(A, [ax, ty, az], [bx, ty, bz], [gxp, ty, gzp], [fx, ty, fz], 0, 1, 0, 0, 0, 1, 1, c);
  quad(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, 0, 0, 1, 1, c);
  quad(A, [bx, oy, bz], [gxp, oy, gzp], [gxp, ty, gzp], [bx, ty, bz], dx, 0, dz, 0, 0, 1, 1, c);
}
function pick(a, r) { return a[(r * a.length) | 0] || a[0]; }

// Per-unit weathering items. u.H = rendered roof line of this unit; inward = -n.
function unitDeco(deco, inox, u, rr) {
  const t = 0.15 + rr() * 0.7;                       // along-edge position
  const mx = u.ax + (u.bx - u.ax) * t, mz = u.az + (u.bz - u.az) * t;
  const inx = -u.nx, inz = -u.nz;                    // inward (into the roof plan)
  const blk = u.isBlock;
  // 1. mái tôn cơi nới — sheet-metal extension shed on the roof
  if (rr() < (blk ? 0.12 : 0.3) && u.w >= 2.2) {
    const off = 0.35, w = 1.6 + rr() * 1.2, dp = 1.4 + rr() * 0.8, h = 1.2 + rr() * 0.8;
    box(deco, mx + inx * (off + dp / 2), u.H, mz + inz * (off + dp / 2),
      u.ux, u.uz, inx, inz, w, h, dp, pick(TON, rr()));
  }
  // 2. bồn nước inox — stainless water tank (metal mesh)
  if (rr() < (blk ? 0.18 : 0.3)) {
    const off = 0.5 + rr() * 1.1, w = 0.78, h = 1.0 + rr() * 0.25;
    box(inox, mx + inx * (off + w / 2), u.H, mz + inz * (off + w / 2),
      u.ux, u.uz, inx, inz, w, h, w, INOX);
  }
  // 3. chảo vệ tinh — satellite dish on a pole
  if (rr() < 0.18) {
    const off = 0.9 + rr() * 0.9;
    box(inox, mx + inx * off, u.H, mz + inz * off,
      u.ux, u.uz, inx, inz, 0.07, 0.45, 0.07, INOX);
    box(deco, mx + inx * (off + 0.05), u.H + 0.42, mz + inz * (off + 0.05),
      u.ux, u.uz, inx, inz, 0.5, 0.4, 0.05, DISH);
  }
  // 4. điều hoà treo ngoài — wall-mounted AC unit under the roof line
  if (rr() < (u.facing ? 0.38 : 0.12) && u.w >= 1.6) {
    const w = 0.7, h = 0.55;
    box(deco, mx, u.H - 0.3 - h, mz, u.ux, u.uz, u.nx, u.nz, w, h, 0.28, pick(ACW, rr()));
  }
  // 5. vệt tường mốc — damp/moss streaks running down the facade
  if (rr() < 0.5) {
    const n = 1 + ((rr() * 2) | 0);
    for (let k = 0; k < n; k++) {
      const tk = 0.1 + rr() * 0.8, w = 0.25 + rr() * 0.4, h = 0.8 + rr() * 1.8;
      const px = u.ax + (u.bx - u.ax) * tk, pz = u.az + (u.bz - u.az) * tk;
      box(deco, px, u.H - 0.25 - h, pz, u.ux, u.uz, u.nx, u.nz, w, h, 0.045,
        pick(STREAK, rr()));
    }
  }
}

let mDeco = null, mInox = null;
function massMats(THREE) {
  if (!mDeco) mDeco = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  if (!mInox) mInox = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide });
  return [mDeco, mInox];
}
function mk(THREE, A, mat, name) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  if (A.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.userData.noCast = true;   // trim-like: no shadow casting (dh convention)
  m.userData.detail = true;   // LOD hides on far tiles
  return m;
}

// Entry point (index.js, right after districtHousesGen). Returns up to 2 merged
// meshes. chunk > 0 = time-budgeted yields (same N05 pattern as D1).
export function* vanmieuMassingGen(THREE, data, chunk = 0) {
  const buildings = (data && data.buildings) || [];
  if (!buildings.length) return [];
  const roadHit = roadIndex(data.roads || []);
  const deco = arr(), inox = arr();
  const ggStep = (b) => {
    const kind = b.kind || 'yes';
    if (!ALLOW.has(kind)) return;
    const plan = unitPlan(b, roadHit);
    if (!plan) return;
    if (classify(b, plan)) return;              // D1 overlay already details it
    const bb = [1e9, -1e9, 1e9, -1e9];
    for (const p of b.ring) {
      if (p[0] < bb[0]) bb[0] = p[0]; if (p[0] > bb[1]) bb[1] = p[0];
      if (p[1] < bb[2]) bb[2] = p[1]; if (p[1] > bb[3]) bb[3] = p[1];
    }
    const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
    if (cx < GX0 || cx > GX1 || cz < GZ0 || cz > GZ1) return;   // core corner only
    if (cx > LX0 && cx < LX1 && cz > LZ0 && cz < LZ1) return;   // temple grounds
    for (const u of plan.units) {
      u.isBlock = plan.isBlock;
      const rr = mulberry32((hash01(plan.seed + ':gg:' + u.e + ':' + u.u) * 2147483647) | 0);
      unitDeco(deco, inox, u, rr);
    }
  };
  if (chunk > 0) {
    for (let i = 0; i < buildings.length; ) {
      const t0 = performance.now();
      let j = i;
      do { ggStep(buildings[j]); j++; } while (j < buildings.length && performance.now() - t0 < 24);
      i = j;
      if (i < buildings.length) yield 'd';
    }
  } else {
    for (const b of buildings) ggStep(b);
  }
  const [mD, mI] = massMats(THREE);
  const out = [];
  const d = mk(THREE, deco, mD, 'gg-massing-deco');
  if (d) out.push(d);
  const x = mk(THREE, inox, mI, 'gg-massing-inox');
  if (x) out.push(x);
  return out;
}