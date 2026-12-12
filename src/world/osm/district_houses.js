// district_houses.js — Đợt 3 D1: kiểu nhà theo khu (district housing styles).
//
// Two overlay styles picked per OSM building from position + footprint area +
// levels, drawn as extra merged meshes on top of the houses.js walls:
//   A. khu tập thể cũ 4-5 tầng (Kim Liên, Trung Tự, Thành Công, Giảng Võ ward
//      circles): weathered yellow walls + drip streaks, iron chuồng-cọp cages,
//      exposed stair tower (cầu thang lộ), laundry lines.
//   B. nhà ống ngoài phố cổ 4-6 tầng: one paint colour per house, parapet
//      band, rooftop tum + stainless water tank (bồn nước inox).
// Selection inputs are OSM-only (kind/levels/area + ward circles + the OQ /
// French district boxes copied from profiles.js). No story logic here.
//
// COUPLING — keep in sync with houses.js buildOne/unitWalls: unitPlan() below
// replays buildOne's unit split EXACTLY (same seed formula, same rng draw
// order, same pickFloors, same fMin rule) so overlay shells land on the
// existing facade units with matching heights. If houses.js changes its unit
// split or the facadeAtlas UV bands (VG/VS), change this file too.
//
// Draw budget: max 3 meshes per tile (shell on mats.wall, deco + inox on
// module-cached materials), merged; deco/inox carry userData.detail so the
// LOD pass hides them on far tiles.
import { mulberry32 } from '../../core/00_const.js';
import { profileAt } from './profiles.js';

const FLOOR = 3.3;      // m per floor (houses.js)
const SHOP_H = 3.2;     // ground-floor shopfront band (houses.js)
const BLOCK_AREA = 600; // m² above which a footprint stays a plain block

// District boxes copied from profiles.js districtAt (not exported there).
const OQ_BOX = [-560, 230, -1130, -240];   // x0 x1 z0 z1
const FR_BOX = [-700, 1000, -240, 900];

// Ward circles for the old Soviet-era apartment estates (world x,z + radius).
const ZONES = [
  ['giang-vo', -2866, 141], ['thanh-cong', -3806, 795],
  ['kim-lien', -2029, -3287], ['trung-tu', -2233, 1986],
];
const ZONE_R = 800;
const KA = new Set(['apartments', 'blk', 'dormitory', 'residential']);
const KB = new Set(['blk', 'apartments', 'house', 'residential', 'yes']);
const SACRED = new Set(['temple', 'church', 'cathedral', 'shrine']);
const SHED = new Set(['shed', 'garage', 'roof', 'hut']);

// Weathered ochre for the khu tập thể (ố vàng) + bright nhà ống paints.
const YELLOW_A = [0xd6c25a, 0xcbb84f, 0xd9c878, 0xc9b458, 0xdfcf8a, 0xbfae55, 0xcfc268];
const PAINT_B = [0xe8a0b4, 0xe89a7a, 0x8ab4d8, 0x6aa8a0, 0xb8cc7a, 0xe8d478,
  0xeee6cc, 0xc97a5a, 0x9aa8d8, 0xa8d0b8, 0xd8b46a, 0x9ab0bc, 0xd88a8a, 0xf0ece0];
const IRON = [0.16, 0.18, 0.2];
const CONCRETE = [0.6, 0.58, 0.54];
const STREAK = [0.3, 0.27, 0.22];
// RGB triples (jr() indexes [0..2]; hex ints here would yield NaN colours)
const CLOTH = [0xf0f0f0, 0xe8d8e0, 0xd8e8f0, 0xf0e8d0, 0x88a8d0, 0xd08888,
  0x88c0a0, 0x404860].map((h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255,
    (h & 255) / 255]);

function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

function arr() { return { pos: [], nrm: [], uv: [], col: [], idx: [] }; }

// One quad p0..p3, explicit normal, uv rect, rgb tint (materials are vertexColors).
function quad(A, p0, p1, p2, p3, nx, ny, nz, u0, v0, u1, v1, c) {
  const b = A.pos.length / 3;
  A.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  A.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
  A.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  // wind so the geometric face normal agrees with the shading normal
  const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
  const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
  if (gx * nx + gy * ny + gz * nz < 0) A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else A.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

// Oriented box: base-centre (ox,oy,oz) on a wall face, w along wall dir (dx,dz),
// h up, dp deep along outward normal. Front/top/2 sides (no back/bottom).
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  quad(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], nx, 0, nz, 0, 0, 1, 1, c);
  quad(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], 0, 1, 0, 0, 0, 1, 1, c);
  quad(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, 0, 0, 1, 1, c);
  quad(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], dx, 0, dz, 0, 0, 1, 1, c);
}

function ringArea(r) {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

function ringBBox(r) {
  let mnx = 1e9, mnz = 1e9, mxx = -1e9, mxz = -1e9;
  for (const p of r) {
    if (p[0] < mnx) mnx = p[0];
    if (p[0] > mxx) mxx = p[0];
    if (p[1] < mnz) mnz = p[1];
    if (p[1] > mxz) mxz = p[1];
  }
  return [mnx, mxx, mnz, mxz];
}

// Hex paint -> vertex-colour multiplier for the cream facadeAtlas base.
function tint(hex, mul) {
  return [((hex >> 16) & 255) / 234 * mul, ((hex >> 8) & 255) / 234 * mul,
    (hex & 255) / 234 * mul];
}

// Road-proximity grid, identical to houses.js roadIndex (hw = width/2 + 2.5).
export function roadIndex(roads) {
  const CELL = 24, grid = new Map();
  const segs = [];
  for (const r of roads) {
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2 + 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const k = segs.length;
      segs.push([a[0], a[1], b[0], b[1], hw]);
      const x0 = Math.floor((Math.min(a[0], b[0]) - hw) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + hw) / CELL);
      const z0 = Math.floor((Math.min(a[1], b[1]) - hw) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + hw) / CELL);
      for (let i2 = x0; i2 <= x1; i2++) for (let j = z0; j <= z1; j++) {
        const key = i2 * 73856 + j;
        let c = grid.get(key);
        if (!c) grid.set(key, (c = []));
        c.push(k);
      }
    }
  }
  return (x, z) => {
    const c = grid.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL));
    if (!c) return false;
    for (const k of c) {
      const s = segs[k], dx = s[2] - s[0], dz = s[3] - s[1];
      const L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((x - s[0]) * dx + (z - s[1]) * dz) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s[0] + dx * t - x, qz = s[1] + dz * t - z;
      if (qx * qx + qz * qz < s[4] * s[4]) return true;
    }
    return false;
  };
}

// floors() — copied verbatim from houses.js so replayed heights match.
function pickFloors(b, r, isOQ, isBlock, shed, sacred) {
  const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
  if (shed) return 1;
  if (isBlock) return Math.max(2, Math.min(9, lv));
  if (sacred) return Math.max(2, Math.min(6, lv));
  if (lv <= 2) return Math.max(1, Math.min(3, lv + (r < 0.25 ? 1 : 0)));
  if (isOQ) return 2 + ((r * 3) | 0);
  return 4 + ((r * 4) | 0);             // 4..7 floors, modern nhà ống
}

// Replay of houses.js buildOne's unit split — same seed, same rng draw order
// (one bPaint draw, one uwE draw per facing non-block edge), same pickFloors,
// same fMin rule for back walls. Returns the per-edge units the facade was
// built from, or null when the building is not a D1 candidate.
//   -> { units, isBlock, cx, cz, fMin, seed, area }
export function unitPlan(b, roadHit) {
  const ring = b.ring;
  if (!ring || ring.length < 4) return null;
  const h = Math.max(2.2, b.h || 10);
  const kind = b.kind || 'yes';
  const area = ringArea(ring);
  const bb = ringBBox(ring);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  const isOQ = cx > OQ_BOX[0] && cx < OQ_BOX[1] && cz > OQ_BOX[2] && cz < OQ_BOX[3];
  const sacred = SACRED.has(kind);
  const shed = SHED.has(kind);
  const isBlock = !sacred && !shed && (area > BLOCK_AREA || (b.levels || 3) > 7);

  const seed = hash01(ring[0][0].toFixed(1) + ',' + ring[0][1].toFixed(1) +
    ':' + h.toFixed(1) + ':' + kind + ':' + area.toFixed(0));
  const rng = mulberry32((seed * 2147483647) | 0);
  rng(); // buildOne draws bPaint first — keep the stream aligned

  const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0],
    ring[0][1] - ring[ring.length - 1][1]) < 0.05;
  const segs = closed ? ring.length - 1 : ring.length;
  const units = [];
  let minH = 1e9;
  for (let e = 0; e < segs; e++) {
    const p0 = ring[e], p1 = ring[(e + 1) % ring.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.9) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;                       // outward normal (away from centroid)
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    const facing = len > 2.2 && roadHit((p0[0] + p1[0]) / 2 + nx * 2.5, (p0[1] + p1[1]) / 2 + nz * 2.5);
    const P = facing ? profileAt((p0[0] + p1[0]) / 2 + nx * 4, (p0[1] + p1[1]) / 2 + nz * 4) : null;
    const house = !isBlock && !sacred && !shed;
    const wr = P && P.house.width;
    const uwE = !facing ? 6 : isBlock ? 5 : wr ? wr[0] + rng() * (wr[1] - wr[0]) : 3.6 + rng() * 1.3;
    const nu = Math.max(1, Math.round(len / uwE));
    for (let u = 0; u < nu; u++) {
      const t0 = u / nu, t1 = (u + 1) / nu;
      const ur = mulberry32((hash01(seed + ':' + e + ':' + u) * 2147483647) | 0);
      let floors = pickFloors(b, ur(), isOQ, isBlock, shed, sacred);
      const fr = P && P.house.floors;
      if (fr && house && !b.levels) floors = fr[0] + Math.floor(ur() * (fr[1] - fr[0] + 0.999));
      const H = SHOP_H + (floors - 1) * FLOOR;
      if (H < minH) minH = H;
      units.push({
        ax: p0[0] + dx * t0, az: p0[1] + dz * t0,
        bx: p0[0] + dx * t1, bz: p0[1] + dz * t1,
        w: len / nu, ux, uz, nx, nz, H, floors, facing, e, u,
      });
    }
  }
  if (!units.length) return null;

  let fMin = 1e9;
  for (const u of units) if (u.facing && u.H < fMin) fMin = u.H;
  if (fMin > 1e8) fMin = minH;
  for (const u of units) {
    if (!u.facing) {
      u.H = fMin; u.floors = Math.max(1, Math.round((fMin - SHOP_H) / FLOOR) + 1);
    }
  }
  return { units, isBlock, cx, cz, fMin, seed, area };
}

// D1 type from position + kind + levels + area (null = leave to houses.js).
export function classify(b, plan) {
  const kind = b.kind || 'yes';
  if (SACRED.has(kind) || SHED.has(kind)) return null;
  const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
  const bb = ringBBox(b.ring);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  let zone = null;
  for (const [nm, zx, zz] of ZONES)
    if (Math.hypot(cx - zx, cz - zz) < ZONE_R) { zone = nm; break; }
  if (zone && KA.has(kind) && lv >= 4 && lv <= 5 && plan.area >= 200) return 'A';
  const inOQ = cx > OQ_BOX[0] && cx < OQ_BOX[1] && cz > OQ_BOX[2] && cz < OQ_BOX[3];
  const inFR = cx > FR_BOX[0] && cx < FR_BOX[1] && cz > FR_BOX[2] && cz < FR_BOX[3];
  if (!zone && !inOQ && !inFR && !plan.isBlock && KB.has(kind) &&
      lv >= 4 && lv <= 6 && plan.area >= 120) return 'B';
  return null;
}

const VG = 0.754, VS = 0.244;             // facadeAtlas band geometry (houses.js)
const vv = (vl) => VG + vl * VS;
const SHELL_DP = 0.03;                    // shell sits in front of the old wall,
                                          // behind shutters (0.05) / glass (0.06)

// Repainted facade: same unit quads + atlas UV bands as houses.js unitWalls,
// offset SHELL_DP along the outward normal. col = per-unit base tint.
function shellWalls(A, u, col, rr) {
  const ucol = (rr() * 4) | 0;
  const u0 = ucol * 0.25 + 0.004, u1 = (ucol + 1) * 0.25 - 0.004;
  const ox = u.nx * SHELL_DP, oz = u.nz * SHELL_DP;
  const cG = [col[0] * 0.95, col[1] * 0.95, col[2] * 0.95];
  quad(A, [u.ax + ox, 0, u.az + oz], [u.bx + ox, 0, u.bz + oz],
    [u.bx + ox, SHOP_H, u.bz + oz], [u.ax + ox, SHOP_H, u.az + oz],
    u.nx, 0, u.nz, u0, vv(0), u1, vv(0.24), cG);
  for (let f = 0; f < u.floors - 1; f++) {
    const y0 = SHOP_H + f * FLOOR, y1 = y0 + FLOOR;
    const v0 = 0.24 + (f % 4) * 0.19;
    const j = 1.02 + rr() * 0.16;
    quad(A, [u.ax + ox, y0, u.az + oz], [u.bx + ox, y0, u.bz + oz],
      [u.bx + ox, y1, u.bz + oz], [u.ax + ox, y1, u.az + oz],
      u.nx, 0, u.nz, u0, vv(v0), u1, vv(v0 + 0.19),
      [col[0] * j, col[1] * j, col[2] * j]);
  }
}

// New parapet band covering the old one (wider +0.12, deeper 0.20 > 0.16,
// top 0.62 > 0.57 → no coplanar faces, old parapet fully hidden).
function parapetBand(A, u, col) {
  box(A, (u.ax + u.bx) / 2, u.H - 0.1, (u.az + u.bz) / 2, u.ux, u.uz,
    u.nx, u.nz, u.w + 0.12, 0.72, 0.2,
    [col[0] * 0.92, col[1] * 0.92, col[2] * 0.92]);
}

const jr = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Type A — vertical rain streaks below the parapet (ố tường), above shutters.
function streaks(A, u, dr) {
  if (u.H < 4.8) return;
  if (dr() >= 0.55) return;
  const ns = 1 + ((dr() * 3) | 0);
  for (let i = 0; i < ns; i++) {
    const t = 0.12 + dr() * 0.76;
    const sx = u.ax + (u.bx - u.ax) * t, sz = u.az + (u.bz - u.az) * t;
    const sw = 0.12 + dr() * 0.22;
    const y0 = 3.4 + dr() * 1.4, y1 = u.H - 0.3 - dr() * 0.6;
    if (y1 <= y0 + 0.6) continue;
    const k = 0.8 + dr() * 0.45;
    quad(A, [sx - u.ux * sw / 2 + u.nx * 0.045, y0, sz - u.uz * sw / 2 + u.nz * 0.045],
      [sx + u.ux * sw / 2 + u.nx * 0.045, y0, sz + u.uz * sw / 2 + u.nz * 0.045],
      [sx + u.ux * sw / 2 + u.nx * 0.045, y1, sz + u.uz * sw / 2 + u.nz * 0.045],
      [sx - u.ux * sw / 2 + u.nx * 0.045, y1, sz - u.uz * sw / 2 + u.nz * 0.045],
      u.nx, 0, u.nz, 0, 0, 1, 1, jr(STREAK, k));
  }
}

// Type A — chuồng cọp: iron cage in front of the windows, floors 1..top.
function cages(A, u, dr) {
  for (let f = 1; f <= u.floors - 2; f++) {
    if (dr() >= (f <= 2 ? 0.55 : 0.35)) continue;
    const yb = SHOP_H + f * FLOOR, ch = 2.55, dp = 0.55;
    const ic = jr(IRON, 0.85 + dr() * 0.4);
    const px = (t) => u.ax + (u.bx - u.ax) * t + u.nx * dp;
    const pz = (t) => u.az + (u.bz - u.az) * t + u.nz * dp;
    const nb = Math.max(2, Math.floor(u.w / 0.28));
    for (let i = 0; i <= nb; i++) {                 // front vertical bars
      const t = 0.02 + 0.96 * i / nb, bw = 0.018;
      const x0 = px(t) - u.ux * bw, z0 = pz(t) - u.uz * bw;
      const x1 = px(t) + u.ux * bw, z1 = pz(t) + u.uz * bw;
      quad(A, [x0, yb + 0.08, z0], [x1, yb + 0.08, z1],
        [x1, yb + ch, z1], [x0, yb + ch, z0], u.nx, 0, u.nz, 0, 0, 1, 1, ic);
    }
    for (const ry of [yb + 0.3, yb + ch - 0.25]) {  // front rails
      quad(A, [px(0.02), ry, pz(0.02)], [px(0.98), ry, pz(0.98)],
        [px(0.98), ry + 0.05, pz(0.98)], [px(0.02), ry + 0.05, pz(0.02)],
        u.nx, 0, u.nz, 0, 0, 1, 1, ic);
    }
    for (const s of [0.02, 0.98]) {                 // side rails (3 per side)
      const ex = u.ax + (u.bx - u.ax) * s, ez = u.az + (u.bz - u.az) * s;
      const sg = s < 0.5 ? -1 : 1;
      for (const ry of [yb + 0.4, yb + 1.3, yb + 2.2]) {
        quad(A, [ex, ry, ez], [ex + u.nx * 0.5, ry, ez + u.nz * 0.5],
          [ex + u.nx * 0.5, ry + 0.04, ez + u.nz * 0.5], [ex, ry + 0.04, ez],
          u.ux * sg, 0, u.uz * sg, 0, 0, 1, 1, ic);
      }
      quad(A, [ex + u.nx * 0.2, yb + 0.08, ez + u.nz * 0.2],
        [ex + u.nx * 0.2, yb + 0.08, ez + u.nz * 0.5],
        [ex + u.nx * 0.2, yb + ch, ez + u.nz * 0.5],
        [ex + u.nx * 0.2, yb + ch, ez + u.nz * 0.2],
        u.ux * sg, 0, u.uz * sg, 0, 0, 1, 1, ic);
    }
  }
}

// Type A — laundry lines with hung clothes on upper floors.
function laundry(A, u, dr) {
  for (let f = 1; f <= Math.min(u.floors - 2, 5); f++) {
    if (dr() >= 0.4) continue;
    const yl = SHOP_H + f * FLOOR + 2.35;
    const l0 = 0.1, l1 = 0.9;
    const lx = (t, dp) => [u.ax + (u.bx - u.ax) * t + u.nx * dp,
      u.az + (u.bz - u.az) * t + u.nz * dp];
    let p0 = lx(l0, 0.35), p1 = lx(l1, 0.35);
    quad(A, [p0[0], yl, p0[1]], [p1[0], yl, p1[1]],
      [p1[0], yl + 0.035, p1[1]], [p0[0], yl + 0.035, p0[1]],
      u.nx, 0, u.nz, 0, 0, 1, 1, [0.18, 0.18, 0.2]);
    const nc = 2 + ((dr() * 4) | 0);
    for (let i = 0; i < nc; i++) {
      const t = 0.14 + 0.72 * (i + 0.5) / nc + (dr() - 0.5) * 0.08;
      const cw = 0.38 + dr() * 0.14, chh = 0.5 + dr() * 0.3;
      const dp = 0.36 + i * 0.006;
      const cx0 = u.ax + (u.bx - u.ax) * t, cz0 = u.az + (u.bz - u.az) * t;
      const hw = cw / 2;
      quad(A, [cx0 - u.ux * hw + u.nx * dp, yl - 0.03, cz0 - u.uz * hw + u.nz * dp],
        [cx0 + u.ux * hw + u.nx * dp, yl - 0.03, cz0 + u.uz * hw + u.nz * dp],
        [cx0 + u.ux * hw + u.nx * dp, yl - 0.03 - chh, cz0 + u.uz * hw + u.nz * dp],
        [cx0 - u.ux * hw + u.nx * dp, yl - 0.03 - chh, cz0 - u.uz * hw + u.nz * dp],
        u.nx, 0, u.nz, 0, 0, 1, 1,
        jr(CLOTH[(dr() * CLOTH.length) | 0], 0.82 + dr() * 0.18));
    }
  }
}

// Type A — cầu thang lộ: exposed stair tower on the longest street-facing
// edge end. Two concrete side walls, a landing at every floor, one slanted
// flight per floor (alternating direction), cap on top. Intersects awnings /
// blade signs on purpose — the tower stands in front of them.
function stairs(A, plan, dr) {
  if (dr() >= 0.85) return;
  let best = null;
  for (const u of plan.units)
    if (u.facing && (!best || u.w > best.w)) best = u;
  if (!best) return;
  const H = best.H;
  const pc = (s, d) => [best.ax + best.ux * s + best.nx * d,
    best.az + best.uz * s + best.nz * d];
  const cc = jr(CONCRETE, 0.9 + dr() * 0.2);
  for (const s of [-1.16, 1.16]) {                 // side walls (normal ±u)
    const sg = s < 0 ? -1 : 1;
    const a = pc(s, 0.0), b = pc(s, 2.15);
    quad(A, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H + 0.55, b[1]],
      [a[0], H + 0.55, a[1]], best.ux * sg, 0, best.uz * sg, 0, 0, 1, 1,
      jr(cc, 0.96));
  }
  const land = pc(0, 0.15);
  for (let f = 0; f <= best.floors - 1; f++) {     // landing slabs
    const y = f === 0 ? 0 : SHOP_H + f * FLOOR;
    box(A, land[0], y, land[1], best.ux, best.uz, best.nx, best.nz,
      2.2, 0.14, 2.0, cc);
  }
  for (let f = 0; f <= best.floors - 2; f++) {     // slanted flight per floor
    const dir = f % 2 ? -1 : 1;
    const yl = (f === 0 ? 0 : SHOP_H + f * FLOOR) + 0.14;
    const P0 = pc(-1.0 * dir, 0.25), P1 = pc(1.0 * dir, 0.25);
    const P3 = pc(-1.0 * dir, 2.05), P2 = pc(1.0 * dir, 2.05);
    const e1 = [P1[0] - P0[0], FLOOR, P1[1] - P0[1]];
    const e2 = [P3[0] - P0[0], 0, P3[1] - P0[1]];
    const qx = e1[1] * e2[2] - e1[2] * e2[1];
    const qy = e1[2] * e2[0] - e1[0] * e2[2];
    const qz = e1[0] * e2[1] - e1[1] * e2[0];
    const L = Math.hypot(qx, qy, qz) || 1;
    quad(A, [P0[0], yl, P0[1]], [P1[0], yl + FLOOR, P1[1]],
      [P2[0], yl + FLOOR, P2[1]], [P3[0], yl, P3[1]],
      qx / L, qy / L, qz / L, 0, 0, 1, 1, jr(cc, 0.88));
  }
  const cap = pc(0, 0.1);
  box(A, cap[0], H + 0.55, cap[1], best.ux, best.uz, best.nx, best.nz,
    2.4, 0.12, 2.15, jr(cc, 0.8));
}

// Merged 10-sided cylinder (sides + top cap) for the inox water tank.
function cyl(A, cx, cz, y0, r, h, c) {
  const SEG = 10, b = A.pos.length / 3;
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    A.pos.push(x0, y0, z0, x1, y0, z1, x1, y0 + h, z1, x0, y0 + h, z0);
    const nx = Math.cos(am), nz = Math.sin(am);
    for (let k = 0; k < 4; k++) { A.nrm.push(nx, 0, nz); A.uv.push(0, 0); A.col.push(c[0], c[1], c[2]); }
    A.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);   // wound for the outward normal
  }
  const cb = A.pos.length / 3;                      // top cap fan
  A.pos.push(cx, y0 + h, cz); A.nrm.push(0, 1, 0); A.uv.push(0.5, 0.5);
  A.col.push(c[0], c[1], c[2]);
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
    A.pos.push(cx + Math.cos(a0) * r, y0 + h, cz + Math.sin(a0) * r,
      cx + Math.cos(a1) * r, y0 + h, cz + Math.sin(a1) * r);
    A.nrm.push(0, 1, 0, 0, 1, 0); A.uv.push(0, 0, 0, 0);
    A.col.push(c[0], c[1], c[2], c[0], c[1], c[2]);
    A.idx.push(cb, cb + 1 + i * 2, cb + 2 + i * 2);
  }
}

// Type B — rooftop tum (small stair/access room) on a support slab, so it
// never floats when the existing roof plate is shallow (1.5..3.2 m deep).
function tum(A, u, col, dr) {
  const mx = (u.ax + u.bx) / 2, mz = (u.az + u.bz) / 2;
  const cc = jr(CONCRETE, 0.85 + dr() * 0.2);
  const q = (s, d, y) => [mx - u.nx * d + u.ux * s, y, mz - u.nz * d + u.uz * s];
  box(A, mx - u.nx * 0.6, u.H - 0.05, mz - u.nz * 0.6, u.ux, u.uz,
    -u.nx, -u.nz, 2.8, 0.1, 1.9, jr(cc, 0.9));      // support slab (inward)
  const wc = [col[0] * 0.98, col[1] * 0.98, col[2] * 0.98];
  box(A, mx - u.nx * 2.45, u.H + 0.05, mz - u.nz * 2.45, u.ux, u.uz,
    u.nx, u.nz, 2.6, 2.2, 1.75, wc);                // room, front 0.7 m inboard
  quad(A, q(-1.3, 2.45, u.H + 0.05), q(1.3, 2.45, u.H + 0.05),
    q(1.3, 2.45, u.H + 2.25), q(-1.3, 2.45, u.H + 2.25),
    -u.nx, 0, -u.nz, 0, 0, 1, 1, wc);               // back wall
  quad(A, q(-0.45, 0.69, u.H + 0.05), q(0.45, 0.69, u.H + 0.05),
    q(0.45, 0.69, u.H + 1.55), q(-0.45, 0.69, u.H + 1.55),
    u.nx, 0, u.nz, 0, 0, 1, 1, [0.22, 0.18, 0.14]); // door
  box(A, mx - u.nx * 2.45, u.H + 2.25, mz - u.nz * 2.45, u.ux, u.uz,
    u.nx, u.nz, 2.8, 0.12, 1.95, jr(cc, 0.8));      // cap
}

// Type B — stainless water tank (bồn nước inox) inboard of the parapet,
// laterally clear of the existing plastic tank at the unit centre.
function inoxTank(A, u, dr) {
  if (u.w < 3.2) return;
  const off = (dr() < 0.5 ? -1 : 1) * (u.w / 2 - 0.6);
  const mx = (u.ax + u.bx) / 2 + u.ux * off - u.nx * 1.15;
  const mz = (u.az + u.bz) / 2 + u.uz * off - u.nz * 1.15;
  cyl(A, mx, mz, u.H + 0.04, 0.5, 1.05, [0.84, 0.85, 0.87]);
}

let mDeco = null, mInox = null;
function decoMats(THREE) {
  if (!mDeco) mDeco = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide });
  if (!mInox) mInox = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide });
  return [mDeco, mInox];
}

// Same mesh contract as houses.js buildHouseMeshes mk(): position/normal/uv/
// color attributes + userData.noCast / userData.detail (LOD hides detail on
// far tiles; the engine reads noCast for shadow casting).
function mk(THREE, A, mat, noCast, detail, name) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  if (A.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name || 'dh';
  m.userData.noCast = !!noCast;
  m.userData.detail = !!detail;
  return m;
}

// Entry point (index.js calls this once per tile, next to buildHouseMeshes).
// Returns up to 3 merged meshes: shell (mats.wall, casts shadows, always
// visible), deco (trim-like, detail) and inox (metal, detail).
// N05: chunked generator (same per-building seeded RNG => identical output at
// any chunk size); chunk <= 0 = one pass, no yields.
export function* districtHousesGen(THREE, mats, data, chunk = 0) {
  const buildings = (data && data.buildings) || [];
  if (!buildings.length) return [];
  const roadHit = roadIndex(data.roads || []);
  const body = arr(), deco = arr(), inox = arr();
  const dhStep = (b) => {
    const plan = unitPlan(b, roadHit);
    if (!plan) return;
    const type = classify(b, plan);
    if (!type) return;
    const dr = mulberry32((hash01(plan.seed + ':dh') * 2147483647) | 0);
    const baseA = tint(YELLOW_A[(dr() * YELLOW_A.length) | 0], 0.9 + dr() * 0.14);
    let tumU = null, tankU = null;
    for (const u of plan.units) {
      const key = plan.seed + ':' + u.e + ':' + u.u;
      const rb = mulberry32((hash01(key + ':dh') * 2147483647) | 0);
      const col = type === 'A' ? baseA
        : tint(PAINT_B[(rb() * PAINT_B.length) | 0], 0.98 + rb() * 0.2);
      u.col = col;
      shellWalls(body, u, col,
        mulberry32((hash01(key + ':sh') * 2147483647) | 0));
      parapetBand(deco, u, col);
      if (type === 'A') {
        const rd = mulberry32((hash01(key + ':dc') * 2147483647) | 0);
        streaks(deco, u, rd);
        cages(deco, u, rd);
        laundry(deco, u, rd);
      } else if (u.facing) {
        if (!tumU || u.H > tumU.H) tumU = u;
        if (u.w >= 3.2 && (!tankU || u.H < tankU.H)) tankU = u;
      }
    }
    if (type === 'A') {
      stairs(deco, plan, dr);
    } else {
      const rd = mulberry32((hash01(plan.seed + ':dc') * 2147483647) | 0);
      if (tumU && tumU !== tankU && rd() < 0.55) tum(deco, tumU, tumU.col, rd);
      if (tankU && tankU !== tumU && rd() < 0.6) inoxTank(inox, tankU, rd);
    }
  };
  if (chunk > 0) {
    // N05fix: time-budget chunks (~24 ms/segment, >= 1 building per yield) —
    // replaces the fixed-count loop whose first chunk ran unbounded.
    for (let i = 0; i < buildings.length; ) {
      const t0 = performance.now();
      let j = i;
      do { dhStep(buildings[j]); j++; } while (j < buildings.length && performance.now() - t0 < 24);
      i = j;
      if (i < buildings.length) yield 'd';
    }
  } else {
    for (const b of buildings) dhStep(b);
  }
  const [mD, mI] = decoMats(THREE);
  const out = [];
  const s = mk(THREE, body, mats.wall, false, false, 'dh-shell');
  if (s) out.push(s);
  const d = mk(THREE, deco, mD, true, true, 'dh-deco');
  if (d) out.push(d);
  const x = mk(THREE, inox, mI, true, true, 'dh-inox');
  if (x) out.push(x);
  return out;
}

// N05: sync drain (chunk 0) — identical output to the old monolithic builder.
export function buildDistrictHouses(THREE, mats, data) {
  const it = districtHousesGen(THREE, mats, data, 0);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}