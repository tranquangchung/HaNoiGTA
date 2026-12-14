// zone_villa.js — ZN02 (WAVE 14): the villa rule for the embassy + french quarter.
// Rule (zones/zones.json, verbatim): "2-3 storey ochre villa, green shutters,
// tiled hip roof, yard, fence, big trees; small shop signs only on commercial
// streets (Trang Tien, Hang Bai, Ba Trieu, Pho Hue, Trang Thi)".
//
// SELF-CONTAINED until ZN00 ships zones/API.md: ZONES below is copied verbatim
// from generations/zones/zones.json (first match wins, array order = priority).
// When the engine lands, drop ZONES/pip/zoneAt/ruleAt and import { zoneAt,
// ruleAt } from './zones.js' — everything else stays.
//
// Runs AFTER districtCivicPass in index.js (that pass owns the D2 boxes and
// consumes first): this pass takes the residential remainder inside villa
// polygons so houses.js stops turning them into nhà ống. Merged into ONE mesh
// per tile (+1 draw call; the consumed tube houses' meshes disappear).
//
// Shop signs: deliberately NOT added here. The 5 commercial streets are
// sign-eligible per the rule, but sign placement is the ZN00 engine's hook
// (BACKLOG WAVE 14: "hooks in ... shop signs") — the engine owns street-name
// data at build time. Until then villa facades stay clean (the default rule).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';
import { applyWinLight } from './house_kit_build.js'; // E05: night glow on GLASS verts

// ---------------- zones (copied from zones.json; first match wins) --------------------
const ZONES = [
  { id: 'ba_dinh', rule: 'state', poly: [[-2440, -1200], [-2080, -1330], [-1696, -1429], [-1293, -1348], [-1417, -460], [-1860, -579], [-2060, -610], [-2160, -640], [-2300, -900]] },
  { id: 'citadel', rule: 'state', poly: [[-1293, -1348], [-677, -1231], [-890, -148], [-1190, -211], [-1417, -460]] },
  { id: 'embassy', rule: 'villa', poly: [[-1417, -460], [-1860, -579], [-1916, -242], [-1136, -2], [-890, -148], [-1190, -211]] },
  { id: 'old_quarter', rule: 'tube', poly: [[-824, -14], [-597, -1216], [-269, -1314], [418, -279], [60, -330], [-350, -278]] },
  { id: 'french', rule: 'villa', poly: [[-920, 68], [-340, 190], [200, 420], [776, 414], [967, 1135], [261, 1154], [-93, 1162], [-1152, 902], [-1146, 510], [-1136, -2]] },
  { id: 'ktt_giang_vo', rule: 'ktt', poly: [[-2613, -85], [-3387, 598], [-3560, 200], [-2900, -250]] },
  { id: 'ktt_thanh_cong', rule: 'ktt', poly: [[-3438, 645], [-3692, 1020], [-4186, 934], [-4100, 560]] },
  { id: 'west_lake', rule: 'lake_villa', poly: [[-3300, -4900], [-2300, -5000], [-2000, -3546], [-2700, -3300]] },
];
// REL11: mixed indexed/non-indexed parts made mergeGeometries() fail (choi_thu JS_ERRORS).
const sameIndex = (gs) => (gs.some((q) => q.index) && gs.some((q) => !q.index) ? gs.map((q) => (q.index ? q.toNonIndexed() : q)) : gs);

function pip(x, z, poly) { // ray cast, even-odd (zones.json header: x east, z south, metres)
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function zoneAt(x, z) {
  for (const zn of ZONES) if (pip(x, z, zn.poly)) return zn;
  return null;
}
export function ruleAt(x, z) {
  const zn = zoneAt(x, z);
  return zn ? zn.rule : 'default';
}

// ---------------- palette (district_civic C + rule colours) ------------------------------
const C = {
  ochre: [0.8, 0.66, 0.3], ochre2: [0.74, 0.6, 0.27], yellow: [0.88, 0.78, 0.35],
  cream: [0.87, 0.82, 0.72], white: [0.92, 0.92, 0.9], stone: [0.8, 0.78, 0.72],
  tileDk: [0.3, 0.2, 0.17], tile: [0.42, 0.26, 0.22], glass: [0.15, 0.21, 0.27],
  shut: [0.16, 0.34, 0.22], // GREEN shutters (rule). b<g so applyWinLight skips them.
  wood: [0.3, 0.2, 0.12], leaf: [0.2, 0.42, 0.3], leaf2: [0.27, 0.49, 0.32],
  trunk: [0.36, 0.27, 0.18], fence: [0.85, 0.84, 0.8],
};
const VILLA_PAINTS = [C.ochre, C.ochre, C.ochre2, C.yellow, C.cream]; // ochre-weighted per rule

// ---------------- geometry writer (district_civic/kit idioms, local copy) --------------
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

// Vertical frustum (tree canopies): r0 at y, r1 at y+h, seg sides + cap.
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

// ---------------- footprint helpers ----------------------------------------------------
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

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  return g;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------------- tiled HIP roof (rule; the kit villa has a gable instead) --------------
// Same longest-wall frame trick as kit.gable: turn the footprint square, build
// the roof on its bounding box, turn the new vertices back.
function hip(A, ring, eave, rise, over, c, cRidge) {
  let th = 0, best = 0;
  for (const e of edgesOf(ring)) if (e.len > best) { best = e.len; th = Math.atan2(e.uz, e.ux); }
  const cs = Math.cos(th), sn = Math.sin(th), n0 = A.p.length;
  hipBox(A, ring.map((p) => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs]), eave, rise, over, c, cRidge);
  for (const arr of [A.p, A.n]) for (let k = n0; k < arr.length; k += 3) {
    const x = arr[k], z = arr[k + 2];
    arr[k] = x * cs - z * sn; arr[k + 2] = x * sn + z * cs;
  }
}

function hipBox(A, ring, eave, rise, over, c, cRidge) {
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  const sl = mxx - mnx, sd = mxz - mnz;
  const cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2;
  const longX = sl >= sd;
  const rl = Math.max((longX ? sl : sd) - (longX ? sd : sl), 0) / 2; // ridge half-length
  const yTop = eave + rise;
  const e0 = (longX ? mnx : mnz) - over, e1 = (longX ? mxx : mxz) + over; // along ridge
  const s0 = (longX ? mnz : mnx) - over, s1 = (longX ? mxz : mxx) + over; // across ridge
  const half = (s1 - s0) / 2;
  // two trapezoid slopes (long sides), eave line -> ridge line
  for (const s of [1, -1]) {
    const ze = cz + s * half;
    const ry = cz - ze, yy = rise, nl = Math.hypot(ry, yy) || 1;
    const ny = Math.abs(ry) / nl, nz = (yy / nl) * s;
    if (longX) qo(A, [e0, eave, ze], [e1, eave, ze], [cx + rl, yTop, cz], [cx - rl, yTop, cz], 0, ny, nz, c);
    else qo(A, [ze, eave, e0], [ze, eave, e1], [cz, yTop, cx + rl], [cz, yTop, cx - rl], nz, ny, 0, c);
  }
  // two end slopes (hip triangles), eave edge -> ridge end point
  for (const s of [1, -1]) {
    const ex = (longX ? cx : cz) + s * ((longX ? (e1 - e0) : (e1 - e0)) / 2);
    const rx = (longX ? cx : cz) + s * rl;
    const dx = rx - ex, nl = Math.hypot(dx, rise) || 1;
    const nx = (rise / nl) * s, ny = Math.abs(dx) / nl; // outward: away from ridge + up
    if (longX) tri(A, [ex, eave, s0], [ex, eave, s1], [rx, yTop, cz], nx, ny, 0, c);
    else tri(A, [s0, eave, ex], [s1, eave, ex], [cz, yTop, rx], 0, ny, nx, c);
  }
  // ridge cap
  const rc = Math.max(rl * 2, 0.4);
  if (longX) box(A, cx, yTop - 0.06, cz, 1, 0, 0, 1, rc, 0.22, 0.22, cRidge);
  else box(A, cx, yTop - 0.06, cz, 0, 1, 1, 0, rc, 0.22, 0.22, cRidge);
}

// ---------------- the villa itself (kit.buildVilla idioms, rule colours) ----------------
function buildVillaZn02(THREE, ring, o) {
  const A = acc();
  const F = 3.1;
  const lv = o.levels || 2;
  const h = F * lv;
  const wall = o.paint || C.ochre;
  walls(A, ring, 0, h, wall);
  for (const e of edgesOf(ring)) {
    box(A, e.mx, 0, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.5, 0.12, C.white);         // plinth
    box(A, e.mx, h - 0.35, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.35, 0.16, C.white); // cornice
    if (lv >= 2) box(A, e.mx, F - 0.1, e.mz, e.ux, e.uz, e.nx, e.nz, e.len, 0.12, 0.1, C.white); // banding
  }
  // windows: glass + GREEN shutters, one row per floor per edge
  for (const e of edgesOf(ring)) {
    const nw = Math.max(1, Math.floor(e.len / 3.6));
    for (let f = 0; f < lv; f++) {
      const wy = F * f + 1.05;
      for (let i = 0; i < nw; i++) {
        const t = ((i + 0.5) / nw - 0.5) * e.len * 0.84;
        const px = e.mx + e.ux * t + e.nx * 0.03;
        const pz = e.mz + e.uz * t + e.nz * 0.03;
        qo(A, [px - e.ux * 0.55, wy, pz - e.uz * 0.55],
          [px + e.ux * 0.55, wy, pz + e.uz * 0.55],
          [px + e.ux * 0.55, wy + 1.5, pz + e.uz * 0.55],
          [px - e.ux * 0.55, wy + 1.5, pz - e.uz * 0.55],
          e.nx, 0, e.nz, C.glass);
        for (const s of [-1, 1]) {
          box(A, px + e.ux * s * 0.8, wy - 0.05, pz + e.uz * s * 0.8,
            e.ux, e.uz, e.nx, e.nz, 0.44, 1.62, 0.08, C.shut);
        }
      }
    }
  }
  // door + porch on the longest edge
  const e = longestEdge(ring);
  if (e) {
    box(A, e.mx + e.nx * 0.05, 0, e.mz + e.nz * 0.05,
      e.ux, e.uz, e.nx, e.nz, 1.3, 2.3, 0.1, C.wood);
    for (const s of [-1, 1]) {
      box(A, e.mx + e.ux * s * 1.7 + e.nx * 1.25, 0,
        e.mz + e.uz * s * 1.7 + e.nz * 1.25,
        e.ux, e.uz, e.nx, e.nz, 0.24, 2.9, 0.24, C.white); // porch columns
    }
    box(A, e.mx + e.nx * 0.7, 2.9, e.mz + e.nz * 0.7,
      e.ux, e.uz, e.nx, e.nz, 4.2, 0.18, 1.5, C.white); // porch slab
  }
  // tiled hip roof (rule)
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  const shortSpan = Math.min(mxx - mnx, mxz - mnz);
  const rise = Math.min(shortSpan * 0.4, 2.8) + 0.4;
  hip(A, ring, h + 0.05, rise, 0.55, C.tileDk, C.tile);
  return { g: finish(THREE, A), ch: h + rise + 0.5 };
}

// ---------------- yard: fence + gate + BIG trees (rule) --------------------------------
function treeBig(A, x, z, s, rng) {
  const leaf = rng() < 0.5 ? C.leaf : C.leaf2;
  box(A, x, 0, z, 1, 0, 0, 1, 0.3 * s, 1.9 * s, 0.3 * s, C.trunk);
  cone(A, x, 1.4 * s, z, 1.9 * s, 0.7 * s, 2.8 * s, leaf);
  cone(A, x, 3.3 * s, z, 1.2 * s, 0.15 * s, 1.9 * s, leaf);
}

function garden(A, r, rng) {
  const [mnx, mxx, mnz, mxz] = ringBBox(r);
  const g = 2.2; // yard depth beyond the walls (rule: yard + fence)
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
    const runs = [];
    if (i === gi) { // gate gap 2.8 m, offset like district_civic's fence
      const gw = 2.8;
      const gc = (rng() - 0.5) * s.len * 0.3;
      runs.push([-s.len / 2, gc - gw / 2], [gc + gw / 2, s.len / 2]);
    } else runs.push([-s.len / 2, s.len / 2]);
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
  }
  // BIG trees in the yard corners (rule says big; district_civic uses ~0.5-0.75)
  treeBig(A, x0 + 1.0, z0 + 1.0, 1.1 + rng() * 0.5, rng);
  treeBig(A, x1 - 1.0, z1 - 1.0, 1.0 + rng() * 0.5, rng);
  if (rng() < 0.7) treeBig(A, x1 - 1.0, z0 + 1.0, 0.9 + rng() * 0.4, rng);
}

// ---------------- classification + pass -------------------------------------------------
// Residential kinds the villa rule covers. 'apartments' joins district_civic's
// set (small apartment houses fit the French-quarter streetscape; clamped to
// 2-3 storey like everything else). Civic/tower kinds are left to
// districtCivicPass (already run) and the ZN00 engine.
const VILLA_KINDS = { house: 1, detached: 1, residential: 1, terrace: 1, blk: 1, apartments: 1 };
const SKIP_KINDS = {
  government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1,
  university: 1, college: 1, office: 1, commercial: 1, tower: 1, hotel: 1,
};

function classifyZn02(kind, levels, h, ring) {
  if (SKIP_KINDS[kind] || !VILLA_KINDS[kind]) return null;
  const [cx, cz] = ringCentroid(ring); // zones.json header: use the footprint centroid
  const zn = zoneAt(cx, cz);
  if (!zn || zn.rule !== 'villa') return null; // first match wins across ALL zones
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  const a = (mxx - mnx) * (mxz - mnz);
  if (a < 25 || a > 2600) return null; // slivers / mega-blocks: ZN00 engine (lawn/drop)
  const hIn = h || 0;
  const lv = clamp(Math.round(hIn / 3.1) || levels || 2, 1, 3); // rule: 2-3 storey
  return { lv, zone: zn.id };
}

let villaMat = null;
function getMat(THREE) {
  if (!villaMat) {
    villaMat = applyWinLight(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
    }));
  }
  return villaMat;
}

// Called from index.js right AFTER districtCivicPass, before houseMeshesGen:
// same contract — matched buildings leave bData.buildings so the nhà ống pass
// skips them; everything (villa + garden) merges into ONE mesh. Returns count.
export function* zoneVillaPass(THREE, group, meshes, bData, colliders) { // [F8-slice2] generator: yield per villa
  const list = bData.buildings;
  if (!list || !list.length) return 0;
  const geos = [];
  const keep = [];
  let n = 0;
  for (const b of list) {
    const r = b.ring;
    if (!r || r.length < 3) { keep.push(b); continue; }
    const cls = classifyZn02(b.kind || 'blk', b.levels || 0, b.h || 0, r);
    if (!cls) { keep.push(b); continue; }
    const [mnx, mxx, mnz, mxz] = ringBBox(r);
    const seed = ((Math.round((mnx + mxx) / 2) * 73856093) ^ (Math.round((mnz + mxz) / 2) * 19349663)) >>> 0;
    const rng = mulberry32(seed);
    const built = buildVillaZn02(THREE, r, { levels: cls.lv, paint: VILLA_PAINTS[(rng() * VILLA_PAINTS.length) | 0] });
    geos.push(built.g);
    const A = acc();
    garden(A, r, rng);
    geos.push(finish(THREE, A));
    if (colliders && colliders.add) colliders.add([mnx + 0.3, 0, mnz + 0.3], [mxx - 0.3, built.ch, mxz - 0.3], r);
    n++;
    yield 0; // [F8-slice2] sau buildVillaZn02 + garden cua moi can ho
  }
  bData.buildings = keep;
  if (!n) return 0;
  const merged = mergeGeometries(sameIndex(geos), false);
  for (const g of geos) g.dispose();
  if (!merged) return 0;
  const m = new THREE.Mesh(merged, getMat(THREE));
  m.name = 'zn02-villa';
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  meshes.push(m);
  return 1;
}