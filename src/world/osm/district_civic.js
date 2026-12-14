// district_civic.js — Đợt 3 / D2 district pass for ?map=osm (MAP_DISTRICTS.md).
//
// 1. French villas — Ba Đình / Phan Đình Phùng / Ngọc Hà / embassy belt:
//    yellow walls, blue shutters, steep tile roof, low garden fence, trees.
// 2. Civic buildings — French colonial (old quarter + Ba Đình) and Soviet
//    slab style (Kim Mã government quarter, university areas): schools,
//    government offices, universities.
// 3. Glass towers & new apartment blocks — Kim Mã / Liễu Giai / Giảng Võ.
//
// Single entry point districtCivicPass(), called from index.js buildTileMeshes
// BEFORE the nhà ống pass: matched buildings are removed from bData.buildings
// (houses.js never sees them) and re-drawn here as merged per-style geometry —
// at most 3 extra draw calls per tile, zero outside the zones. kit.js supplies
// the villa / school / hotel templates; everything else is local merged
// geometry sharing one vertex-coloured material (places.js pattern).

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildByKind } from './kit.js';
import { mulberry32 } from '../../core/00_const.js';
import { onCarriageway } from './trunk_guard.js'; // TR01: trunk-on-carriageway guard
import { applyWinLight } from './house_kit_build.js'; // E05: kit-window night glow on civic buildings

// ---------------- zones (world metres; x east / z south) -------------------------------

const BOX_VILLA_A = [-2500, -550, -1650, -950];  // Ba Đình core + Phan Đình Phùng
const BOX_VILLA_B = [-1750, -1050, -900, -150];  // Điện Biên Phủ embassy belt
const BOX_FRENCH = [-1000, 500, -1600, 400];     // old quarter + lake shore
const BOX_TOWER_KM = [-4936, -3100, -450, 150];  // Kim Mã corridor
const BOX_TOWER_LG = [-4200, -3830, -980, -100]; // Liễu Giai corridor
const BOX_TOWER_GV = [-3450, -2560, -120, 680];  // Giảng Võ corridor

const inBox = (x, z, b) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3];

// building kinds
const CIVIC_KINDS = { government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1, university: 1, college: 1 };
const TOWER_KINDS = { office: 1, commercial: 1, tower: 1, hotel: 1, apartments: 1, residential: 1 };
const VILLA_KINDS = { house: 1, detached: 1, residential: 1, terrace: 1, blk: 1 };

// ---------------- palette (0..1 floats, same scale as kit.js) ----------------------------

const C = {
  yellow: [0.88, 0.78, 0.35], cream: [0.87, 0.82, 0.72], white: [0.92, 0.92, 0.9],
  ochre: [0.8, 0.66, 0.3], stone: [0.8, 0.78, 0.72], concrete: [0.62, 0.6, 0.56],
  tileDk: [0.3, 0.2, 0.17], glass: [0.15, 0.21, 0.27], glass2: [0.19, 0.27, 0.34],
  glassDk: [0.1, 0.15, 0.2], spandrel: [0.55, 0.57, 0.6], mullion: [0.3, 0.32, 0.35],
  sovWall: [0.78, 0.77, 0.72], sovWall2: [0.71, 0.71, 0.69], sovTrim: [0.88, 0.87, 0.82],
  sovGlass: [0.2, 0.24, 0.26], wood: [0.3, 0.2, 0.12], leaf: [0.2, 0.42, 0.3],
  leaf2: [0.27, 0.49, 0.32], trunk: [0.36, 0.27, 0.18], fence: [0.85, 0.84, 0.8],
};
const VILLA_PAINTS = [C.yellow, C.cream, C.yellow, C.ochre, C.cream];
const SOV_PAINTS = [C.sovWall, C.sovWall2, C.sovWall, C.sovTrim];
const TOWER_PAINTS = [C.glass, C.glass2, C.glass, C.glassDk];

// ---------------- tiny geometry writer (kit.js idioms, local copy) -----------------------

function acc() { return { p: [], n: [], c: [], u: [] }; }

// Quad a-b-c-d (triangulated a-b-c + a-c-d) re-ordered to face n; uv 0..1.
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; }
  }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) {
    A.p.push(t[i][0], t[i][1], t[i][2]);
    A.n.push(nx, ny, nz);
    A.c.push(c[0], c[1], c[2]);
    A.u.push(uv[i][0], uv[i][1]);
  }
}

function xprod(e1, e2) {
  return [e1[1] * e2[2] - e1[2] * e2[1],
    e1[2] * e2[0] - e1[0] * e2[2],
    e1[0] * e2[1] - e1[1] * e2[0]];
}

function tri(A, p0, p1, p2, nx, ny, nz, c) {
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const g = xprod(e1, e2);
  if (g[0] * nx + g[1] * ny + g[2] * nz < 0) { const t = p1; p1 = p2; p2 = t; }
  A.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  A.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  A.c.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  A.u.push(0, 0, 1, 0, 0.5, 1);
}

function qo(A, p0, p1, p2, p3, nx, ny, nz, c) {
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const g = xprod(e1, e2);
  if (g[0] * nx + g[1] * ny + g[2] * nz < 0) q(A, p0, p3, p2, p1, nx, ny, nz, c);
  else q(A, p0, p1, p2, p3, nx, ny, nz, c);
}

// Oriented box: base centre (ox,oy,oz), w along (dx,dz), h up, dp along (nx,nz).
function box(A, ox, oy, oz, dx, dz, nx, nz, w, h, dp, c) {
  const ax = ox - dx * w / 2, az = oz - dz * w / 2;
  const bx = ox + dx * w / 2, bz = oz + dz * w / 2;
  const fx = ax + nx * dp, fz = az + nz * dp;
  const gx = bx + nx * dp, gz = bz + nz * dp;
  const ty = oy + h;
  q(A, [ax, oy, az], [bx, oy, bz], [gx, ty, gz], [fx, ty, fz], nx, 0, nz, c);
  q(A, [ax, ty, az], [bx, ty, bz], [gx, ty, gz], [fx, ty, fz], 0, 1, 0, c);
  q(A, [ax, oy, az], [fx, oy, fz], [fx, ty, fz], [ax, ty, az], -dx, 0, -dz, c);
  q(A, [bx, oy, bz], [gx, oy, gz], [gx, ty, gz], [bx, ty, bz], dx, 0, dz, c);
}

// Vertical frustum (tree canopies, columns): r0 at y, r1 at y+h, seg sides + cap.
function cone(A, x, y, z, r0, r1, h, c, seg) {
  seg = seg || 7;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = x + Math.cos(a0) * r0, z0 = z + Math.sin(a0) * r0;
    const x1 = x + Math.cos(a1) * r0, z1 = z + Math.sin(a1) * r0;
    const u0 = x + Math.cos(a0) * r1, v0 = z + Math.sin(a0) * r1;
    const u1 = x + Math.cos(a1) * r1, v1 = z + Math.sin(a1) * r1;
    qo(A, [x0, y, z0], [x1, y, z1], [u1, y + h, v1], [u0, y + h, v0],
      (x0 + x1) / 2 - x, r0 - r1, (z0 + z1) / 2 - z, c);
    if (r1 > 0.05) tri(A, [x, y + h, z], [u0, y + h, v0], [u1, y + h, v1], 0, 1, 0, c);
  }
}

// ---------------- footprint helpers --------------------------------------------------------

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

function ringCentroid(r) {
  let x = 0, z = 0;
  for (const p of r) { x += p[0]; z += p[1]; }
  return [x / r.length, z / r.length];
}

// Edge frames: midpoint, unit dir, outward normal (away from centroid), length.
function edgesOf(ring) {
  const [cx, cz] = ringCentroid(ring);
  const out = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % n];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    out.push({ mx: (p0[0] + p1[0]) / 2, mz: (p0[1] + p1[1]) / 2, ux, uz, nx, nz, len });
  }
  return out;
}

function longestEdge(ring) {
  let best = null;
  for (const e of edgesOf(ring)) if (!best || e.len > best.len) best = e;
  return best;
}

// Perimeter wall quads y0..y1.
function walls(A, ring, y0, y1, c) {
  for (const e of edgesOf(ring)) {
    const p0 = [e.mx - e.ux * e.len / 2, y0, e.mz - e.uz * e.len / 2];
    const p1 = [e.mx + e.ux * e.len / 2, y0, e.mz + e.uz * e.len / 2];
    qo(A, p0, p1, [p1[0], y1, p1[2]], [p0[0], y1, p0[2]], e.nx, 0, e.nz, c);
  }
}

function flatRoof(A, ring, y, c) {
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  qo(A, [mnx, y, mnz], [mxx, y, mnz], [mxx, y, mxz], [mnx, y, mxz], 0, 1, 0, c);
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  return g;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------------- D2.1 villa garden: low fence + yard trees -------------------------------

function tree(A, x, z, s, rng) {
  const leaf = rng() < 0.5 ? C.leaf : C.leaf2;
  box(A, x, 0, z, 1, 0, 0, 1, 0.26 * s, 1.5 * s, 0.26 * s, C.trunk);
  // KR24: foliage skirt down to the ground + canopy base lowered (was 1.1s).
  // A 1.5s-wide canopy starting at 1.1s on a 0.26s trunk read as hovering
  // over the low fence; rng stream untouched (no extra draws).
  cone(A, x, 0.05 * s, z, 1.3 * s, 0.85 * s, 0.9 * s, C.leaf2);
  cone(A, x, 0.95 * s, z, 1.5 * s, 0.55 * s, 2.3 * s, leaf);
  cone(A, x, 2.6 * s, z, 0.95 * s, 0.12 * s, 1.5 * s, leaf);
}

// Low pale wall + posts around the plot; gate gap on the longest side; trees in corners.
// fence + yard in the lot's own orientation (longest wall), not the world axes
function buildFenceAndTrees(A, r, rng) {
  const e = longestEdge(r);
  const c = e ? e.ux : 1, k = e ? e.uz : 0, n0 = A.p.length;
  const fc = fenceBox(A, r.map((p) => [p[0] * c + p[1] * k, -p[0] * k + p[1] * c]), rng);
  for (const arr of [A.p, A.n]) for (let i = n0; i < arr.length; i += 3) {
    const x = arr[i], z = arr[i + 2];
    arr[i] = x * c - z * k; arr[i + 2] = x * k + z * c;
  }
  // TR01: yard trees in WORLD coords, skipped when the trunk would stand on the
  // carriageway. fenceBox works in the rotated lot frame; the corners get the
  // same inverse rotation as the fence verts. Draw/gate order matches the old
  // in-frame calls so the per-building rng stream is preserved.
  if (fc) for (let i = 0; i < 2; i++) {
    if (i === 1 && rng() >= 0.6) continue;
    const lx = i === 0 ? fc.x0 + 0.7 : fc.x1 - 0.7, lz = i === 0 ? fc.z0 + 0.7 : fc.z1 - 0.7;
    const wx = lx * c - lz * k, wz = lx * k + lz * c;
    if (onCarriageway(wx, wz)) continue;
    tree(A, wx, wz, 0.5 + rng() * 0.25, rng);
  }
}
function fenceBox(A, r, rng) {
  const [mnx, mxx, mnz, mxz] = ringBBox(r);
  const g = 1.5;
  const x0 = mnx - g, x1 = mxx + g, z0 = mnz - g, z1 = mxz + g;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const H = 0.9;
  const sides = [
    { ox: cx, oz: z0, dx: 1, dz: 0, nx: 0, nz: -1, len: x1 - x0 },
    { ox: cx, oz: z1, dx: 1, dz: 0, nx: 0, nz: 1, len: x1 - x0 },
    { ox: x0, oz: cz, dx: 0, dz: 1, nx: -1, nz: 0, len: z1 - z0 },
    { ox: x1, oz: cz, dx: 0, dz: 1, nx: 1, nz: 0, len: z1 - z0 },
  ];
  let gi = 0;
  for (let i = 1; i < 4; i++) if (sides[i].len > sides[gi].len) gi = i;
  for (let i = 0; i < 4; i++) {
    const s = sides[i];
    if (s.len < 1.5) continue;
    let a = -s.len / 2, b = s.len / 2;
    if (i === gi) {
      const gw = 2.8;
      const gc = (rng() - 0.5) * s.len * 0.3;
      const runs = [[a, gc - gw / 2], [gc + gw / 2, b]];
      for (const [ra, rb] of runs) {
        const rl = rb - ra;
        if (rl < 0.4) continue;
        const mx = s.ox + s.dx * (ra + rb) / 2, mz = s.oz + s.dz * (ra + rb) / 2;
        box(A, mx, 0, mz, s.dx, s.dz, s.nx, s.nz, rl, H, 0.12, C.fence);
        const np = Math.max(1, Math.round(rl / 3.4));
        for (let p = 0; p <= np; p++) {
          const t = ra + (rl * p) / np;
          box(A, s.ox + s.dx * t, 0, s.oz + s.dz * t, s.dx, s.dz, s.nx, s.nz, 0.24, H + 0.28, 0.24, C.stone);
        }
      }
      for (const t of [gc - gw / 2, gc + gw / 2]) {
        box(A, s.ox + s.dx * t, 0, s.oz + s.dz * t, s.dx, s.dz, s.nx, s.nz, 0.34, H + 0.5, 0.34, C.stone);
      }
    } else {
      box(A, s.ox, 0, s.oz, s.dx, s.dz, s.nx, s.nz, s.len, H, 0.12, C.fence);
      const np = Math.max(1, Math.round(s.len / 3.4));
      for (let p = 0; p <= np; p++) {
        const t = -s.len / 2 + (s.len * p) / np;
        box(A, s.ox + s.dx * t, 0, s.oz + s.dz * t, s.dx, s.dz, s.nx, s.nz, 0.24, H + 0.28, 0.24, C.stone);
      }
    }
  }
  return { x0, z0, x1, z1 }; // TR01: yard trees moved to buildFenceAndTrees (world coords + carriageway guard)
}

// ---------------- D2.2 Soviet civic slab (offices, state schools outside French zone) ------

const SOV_F = 3.1;

function buildSoviet(A, r, lv, c, rng) {
  lv = clamp(lv || 3, 2, 6);
  const H = lv * SOV_F;
  walls(A, r, 0, H, c);
  flatRoof(A, r, H, C.concrete);
  for (const e of edgesOf(r)) {
    for (let f = 1; f < lv; f++) {
      box(A, e.mx, f * SOV_F - 0.1, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.16, 0.18, C.sovTrim);
    }
    const nb = Math.max(1, Math.floor(e.len / 3.4));
    for (let f = 0; f < lv; f++) {
      for (let b = 0; b < nb; b++) {
        const t = ((b + 0.5) / nb - 0.5) * e.len;
        const px = e.mx + e.ux * t + e.nx * 0.04, pz = e.mz + e.uz * t + e.nz * 0.04;
        const y0 = f * SOV_F + 0.95, y1 = y0 + 1.5;
        const w = Math.min(1.5, e.len / nb * 0.55);
        q(A, [px - e.ux * w, y0, pz - e.uz * w], [px + e.ux * w, y0, pz + e.uz * w],
          [px + e.ux * w, y1, pz + e.uz * w], [px - e.ux * w, y1, pz - e.uz * w], e.nx, 0, e.nz, C.sovGlass);
        box(A, px, y0 - 0.14, pz, e.ux, e.uz, e.nx, e.nz, w * 2 + 0.3, 0.14, 0.1, C.sovTrim);
      }
    }
    box(A, e.mx, H, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.55, 0.2, C.sovTrim);
  }
  const e = longestEdge(r);
  if (e) {
    box(A, e.mx + e.nx * 1.1, 0, e.mz + e.nz * 1.1, e.ux, e.uz, e.nx, e.nz, 3.6, 0.42, 2.2, C.stone);
    box(A, e.mx + e.nx * 0.9, 2.55, e.mz + e.nz * 0.9, e.ux, e.uz, e.nx, e.nz, 3.2, 0.18, 1.8, C.sovTrim);
    const dx = e.mx + e.nx * 0.05, dz = e.mz + e.nz * 0.05;
    q(A, [dx - e.ux * 0.85, 0.42, dz - e.uz * 0.85], [dx + e.ux * 0.85, 0.42, dz + e.uz * 0.85],
      [dx + e.ux * 0.85, 2.5, dz + e.uz * 0.85], [dx - e.ux * 0.85, 2.5, dz - e.uz * 0.85], e.nx, 0, e.nz, C.wood);
    if (rng() < 0.6) {
      const [mnx, mxx, mnz, mxz] = ringBBox(r);
      const bx = mnx + (mxx - mnx) * (0.25 + rng() * 0.5), bz = mnz + (mxz - mnz) * (0.25 + rng() * 0.5);
      box(A, bx, H, bz, 1, 0, 0, 1, 2.2, 1.4, 1.6, C.concrete);
    }
  }
}

// ---------------- D2.3 glass curtain-wall tower (Kim Mã / Liễu Giai / Giảng Võ) ------------

const GL_F = 3.4;

function buildGlass(A, r, lv, c, rng) {
  lv = clamp(lv || 12, 9, 34);
  const pod = clamp(Math.floor(lv / 8), 1, 3);
  const podH = pod * 3.6;
  const H = podH + (lv - pod) * GL_F;
  walls(A, r, 0, podH, C.spandrel);
  for (const e of edgesOf(r)) {
    // shaft glass, per-floor spandrel bands, vertical mullions
    qo(A, [e.mx - e.ux * e.len / 2, podH, e.mz - e.uz * e.len / 2],
      [e.mx + e.ux * e.len / 2, podH, e.mz + e.uz * e.len / 2],
      [e.mx + e.ux * e.len / 2, H, e.mz + e.uz * e.len / 2],
      [e.mx - e.ux * e.len / 2, H, e.mz - e.uz * e.len / 2], e.nx, 0, e.nz, c);
    for (let f = pod; f < lv; f++) {
      const y = podH + (f - pod) * GL_F;
      box(A, e.mx, y, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.85, 0.07, C.spandrel);
    }
    const nm = Math.max(1, Math.round(e.len / 2.9));
    for (let m = 0; m <= nm; m++) {
      const t = (m / nm - 0.5) * e.len;
      box(A, e.mx + e.ux * t + e.nx * 0.04, podH, e.mz + e.uz * t + e.nz * 0.04,
        e.ux, e.uz, e.nx, e.nz, 0.12, H - podH, 0.1, C.mullion);
    }
    // podium storefront glazing
    const np = Math.max(1, Math.floor(e.len / 4));
    for (let p = 0; p < np; p++) {
      const t = ((p + 0.5) / np - 0.5) * e.len;
      const px = e.mx + e.ux * t + e.nx * 0.05, pz = e.mz + e.uz * t + e.nz * 0.05;
      q(A, [px - e.ux * 1.5, 0.3, pz - e.uz * 1.5], [px + e.ux * 1.5, 0.3, pz + e.uz * 1.5],
        [px + e.ux * 1.5, 2.9, pz + e.uz * 1.5], [px - e.ux * 1.5, 2.9, pz - e.uz * 1.5], e.nx, 0, e.nz, C.glassDk);
    }
  }
  // crown: parapet + roof plant
  for (const e of edgesOf(r)) {
    box(A, e.mx, H, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.9, 0.18, C.spandrel);
  }
  flatRoof(A, r, H, C.mullion);
  const [mnx, mxx, mnz, mxz] = ringBBox(r);
  const bx = mnx + (mxx - mnx) * (0.3 + rng() * 0.4), bz = mnz + (mxz - mnz) * (0.3 + rng() * 0.4);
  box(A, bx, H, bz, 1, 0, 0, 1, (mxx - mnx) * 0.3, 2.6, (mxz - mnz) * 0.3, C.concrete);
  // entrance canopy on longest edge
  const e = longestEdge(r);
  if (e) box(A, e.mx + e.nx * 1.4, 3.0, e.mz + e.nz * 1.4, e.ux, e.uz, e.nx, e.nz, 5.0, 0.22, 2.8, C.spandrel);
}

// ---------------- classification ----------------------------------------------------------

function classify(kind, lvIn, hIn, r) {
  const [mnx, mxx, mnz, mxz] = ringBBox(r);
  const cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2;
  const villaZone = inBox(cx, cz, BOX_VILLA_A) || inBox(cx, cz, BOX_VILLA_B);
  const towerZone = inBox(cx, cz, BOX_TOWER_KM) || inBox(cx, cz, BOX_TOWER_LG) || inBox(cx, cz, BOX_TOWER_GV);
  const french = villaZone || inBox(cx, cz, BOX_FRENCH);
  const lv = lvIn || (hIn > 0 ? Math.round(hIn / 3.2) : 0);
  if (CIVIC_KINDS[kind]) {
    if (kind === 'university' || kind === 'college') return { style: 'soviet', lv: clamp(lv || 3, 2, 5) };
    if (french) {
      if (kind === 'school' || kind === 'kindergarten') {
        return { style: 'school', lv: clamp(lv || 2, kind === 'kindergarten' ? 1 : 2, 3) };
      }
      return { style: 'frenchCivic', lv: clamp(lv || 3, 2, 4) };
    }
    return { style: 'soviet', lv: clamp(lv || 3, 2, 6) };
  }
  if (towerZone && (TOWER_KINDS[kind] || kind === 'blk')) {
    if (lv >= 9 || (lv === 0 && hIn >= 30)) {
      return { style: 'glass', lv: lv || clamp(Math.round(hIn / GL_F), 9, 34) };
    }
    if (TOWER_KINDS[kind] && (lv >= 4 || hIn >= 13)) {
      return { style: 'newap', lv: clamp(lv || Math.round(hIn / 3.0), 4, 8) };
    }
  }
  if (villaZone && VILLA_KINDS[kind]) {
    const a = (mxx - mnx) * (mxz - mnz);
    // OSM has no real storeys here (a flat default): two thirds of the lots are the
    // 2-3 storey villas this quarter is known for, the rest stay town houses
    const h = Math.abs(Math.round(cx) * 73 + Math.round(cz) * 37) % 100;
    const lvv = lv > 3 && h < 66 ? 2 + (h & 1) : lv || 2;
    if (a >= 60 && a <= 1100 && lvv <= 3 && (lvIn > 0 || hIn <= 10.5)) {
      return { style: 'villa', lv: clamp(lvv, 1, 3) };
    }
  }
  return null;
}

// ---------------- main pass -----------------------------------------------------------------

let civicMat = null;

function getMat(THREE) {
  if (!civicMat) {
    civicMat = applyWinLight(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
    }));
  }
  return civicMat;
}

const BUCKET = { villa: 'villa', school: 'civic', frenchCivic: 'civic', soviet: 'civic', glass: 'tower', newap: 'tower' };
const FORCE_STYLES = { villa: 1, school: 1, frenchCivic: 1, soviet: 1, glass: 1, newap: 1 }; // ZN00: allowed b.forceStyle names (= BUCKET keys)

// Called from index.js buildTileMeshes between the bData filter and buildHouseMeshes:
// pulls D2-matched buildings out of bData.buildings so the nhà ống pass skips them,
// then merges per-style geometry into at most 3 meshes. Returns mesh count added.
export function* districtCivicPass(THREE, group, meshes, bData, colliders, extra) { // HF03: extra = merged geos (school yards); [F8-slice2] generator: yield per building
  const list = bData.buildings;
  if ((!list || !list.length) && !(extra && extra.length)) return 0;
  const buckets = { villa: [], civic: [], tower: [] };
  const keep = [];
  let n = 0;
  for (const b of list || []) {
    const r = b.ring;
    if (!r || r.length < 3) { keep.push(b); continue; }
    const cls = FORCE_STYLES[b.forceStyle] ? { style: b.forceStyle, lv: Math.max(1, Math.min(6, b.levels || 3)) } // ZN00: rule-handler restyle passthrough
      : classify(b.kind || 'blk', b.levels || 0, b.h || 0, r);
    if (!cls) { keep.push(b); continue; }
    const [mnx, mxx, mnz, mxz] = ringBBox(r);
    const seed = ((Math.round((mnx + mxx) / 2) * 73856093) ^ (Math.round((mnz + mxz) / 2) * 19349663)) >>> 0;
    const rng = mulberry32(seed);
    const bk = BUCKET[cls.style];
    let g = null;
    let ch = 8;
    const A = acc();
    if (cls.style === 'villa') {
      const paint = VILLA_PAINTS[(rng() * VILLA_PAINTS.length) | 0];
      g = buildByKind(THREE, 'villa', r, { seed, levels: cls.lv, h: cls.lv * 3.1, paint });
      buildFenceAndTrees(A, r, rng);
      ch = cls.lv * 3.1 + 3.2;
    } else if (cls.style === 'school') {
      g = buildByKind(THREE, 'school', r, { seed, levels: cls.lv });
      ch = cls.lv * 3.2 + 1.6;
    } else if (cls.style === 'frenchCivic') {
      const paint = rng() < 0.5 ? C.cream : C.ochre;
      g = buildByKind(THREE, 'villa', r, { seed, levels: cls.lv, h: cls.lv * 3.1, paint });
      ch = cls.lv * 3.1 + 3.2;
    } else if (cls.style === 'soviet') {
      const paint = SOV_PAINTS[(rng() * SOV_PAINTS.length) | 0];
      buildSoviet(A, r, cls.lv, paint, rng);
      ch = clamp(cls.lv, 2, 6) * SOV_F + 0.7;
    } else if (cls.style === 'glass') {
      const paint = TOWER_PAINTS[(rng() * TOWER_PAINTS.length) | 0];
      buildGlass(A, r, cls.lv, paint, rng);
      const pod = clamp(Math.floor(cls.lv / 8), 1, 3);
      ch = pod * 3.6 + (cls.lv - pod) * GL_F + 1.0;
    } else {
      g = buildByKind(THREE, 'hotel', r, { seed, levels: cls.lv, h: cls.lv * 3.0 });
      ch = cls.lv * 3.0 + 1.2;
    }
    if (g) buckets[bk].push(g);
    if (A.p.length) buckets[bk].push(finish(THREE, A));
    if (colliders && colliders.add) colliders.add([mnx + 0.3, 0, mnz + 0.3], [mxx - 0.3, ch, mxz - 0.3], r);
    n++;
    yield 0; // [F8-slice2] sau moi toa nha: khong con buoc don nao oc nguyen
  }
  bData.buildings = keep;
  if (extra && extra.length) for (const g of extra) buckets.civic.push(g); // HF03: school geos join the civic bucket (+0 draws where a civic mesh exists)
  let added = 0;
  if (!n && !buckets.civic.length) return 0;
  const mat = getMat(THREE);
  for (const k of ['villa', 'civic', 'tower']) {
    yield 0; // [F8-slice2] truoc moi mergeGeometries cua bucket
    const geos = buckets[k];
    if (!geos.length) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    meshes.push(m);
    added++;
  }
  return added;
}