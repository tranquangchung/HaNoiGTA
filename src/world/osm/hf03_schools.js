// hf03_schools.js — HF03 (WAVE 15): 18 real primary schools around Hoan Kiem lake.
// Plots come from assets/osm/hf03_schools.json: real OSM school footprints within
// 1600 m of the lake (c OpenStreetMap contributors, ODbL) + the named
// "Trường Tiểu học Hồng Hà" landmark place. Each plot REPLACES the civic/house
// render on its ring with: yellow 2-3 storey block (kit.js buildByKind('school'),
// merged into the districtCivicPass civic bucket -> +0 draw calls where a civic
// mesh already exists), grass yard pad, gravel court, pale fence with a gate
// gap + pillars, 9 m flagpole with red flag + yellow star, and 2-4 yard trees.
// Place plots (hh) get extras only — places.js already renders block/sign/collider.
// Self-contained: geometry helpers are a local copy of the district_civic.js
// idioms (q/qo/tri/box/cone/acc/finish) so this module stays patch-isolated.
import { buildByKind } from './kit.js';
import { mulberry32 } from '../../core/00_const.js';

// ---------------- data -------------------------------------------------------------------

let SCHOOLS = null;   // [{id,tile,bi,c,ring,lv,place,name?}] or null when no data
let YARDS = [];       // yard rects [x0,z0,x1,z1] for lmRings + plots veto

export function hf03SetSchools(json) {
  SCHOOLS = json && Array.isArray(json.schools) ? json.schools : null;
  YARDS = [];
  if (!SCHOOLS) return;
  for (const s of SCHOOLS) {
    const [a, b, c, d] = ringBBox(s.ring);
    YARDS.push([a - MARGIN, c - MARGIN, b + MARGIN, d + MARGIN]);
  }
}

const MARGIN = 6;     // m — yard extends this far past the building footprint

// Yard rects pushed into index.js lmRings so the kit house grid keeps off grounds.
export function hf03YardRings() {
  return YARDS.map(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
}

// plots.js veto: true when an alley fill would stand inside a school yard.
export function hf03Blocked(x, z) {
  for (const [x0, z0, x1, z1] of YARDS)
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
  return false;
}

// s.c is the OSM ring's BBOX centre (the measure cands.json used) — match on the
// same measure; fixOverlaps shrink-to-centroid moves it <1 m, so 3 m is safe.
function findSchool(ring) {
  if (!SCHOOLS) return null;
  const [a, b, c, d] = ringBBox(ring);
  const cx = (a + b) / 2, cz = (c + d) / 2;
  for (const s of SCHOOLS) {
    if (s.place) continue;                       // place plots have no OSM building
    if (Math.hypot(s.c[0] - cx, s.c[1] - cz) < 3) return s;
  }
  return null;
}

// Pull HF03 school buildings out of bData.buildings (civic + house passes skip
// them); returns [{ring (post-fixOverlaps), s}] for the hf03 render.
export function hf03TakeSchools(bData) {
  const out = [];
  if (!SCHOOLS || !bData || !Array.isArray(bData.buildings)) return out;
  const keep = [];
  for (const b of bData.buildings) {
    const s = b && b.kind === 'school' && b.ring && b.ring.length >= 3 ? findSchool(b.ring) : null;
    if (s) out.push({ ring: b.ring, s }); else keep.push(b);
  }
  bData.buildings = keep;
  return out;
}

// Block colliders (same formula as the civic school path). Place plots: none —
// places.js already adds a collider for the named-place block.
export function hf03Colliders(colliders, plots) {
  if (!colliders || !colliders.add) return;
  for (const p of plots) {
    const [mnx, mxx, mnz, mxz] = ringBBox(p.ring);
    const ch = p.s.lv * 3.2 + 1.6;
    colliders.add([mnx + 0.3, 0, mnz + 0.3], [mxx - 0.3, ch, mxz - 0.3], p.ring);
  }
}

// Geometries for districtCivicPass `extra` (merged into the civic bucket).
// plots = hf03TakeSchools output (this tile); data = tile data (roads for the
// fence-skip test); tileKey = "i,j" (place plots whose centroid falls here).
export function hf03CivicExtra(THREE, plots, data, tileKey) {
  if (!SCHOOLS) return [];
  const geos = [];
  const A = acc();
  let any = false;
  for (const p of plots || []) {
    any = true;
    const seed = seedOf(p.ring);
    const g = buildByKind(THREE, 'school', p.ring, { seed, levels: p.s.lv });
    if (g) geos.push(g);
    buildExtras(A, p.ring, p.s.lv, data, seed, p.s.area || 500);
  }
  for (const s of SCHOOLS) {
    if (!s.place) continue;
    if (Math.floor(s.c[0] / 500) + ',' + Math.floor(s.c[1] / 500) !== tileKey) continue;
    any = true;
    buildExtras(A, s.ring, s.lv, data, seedOf(s.ring), 500);
  }
  if (!any) return [];
  if (A.p.length) geos.push(finish(THREE, A));
  return geos;
}

const seedOf = (ring) => {
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  return ((Math.round((mnx + mxx) / 2) * 73856093) ^ (Math.round((mnz + mxz) / 2) * 19349663)) >>> 0;
};

// ---------------- palette (0..1 floats, kit.js / district_civic.js scale) ------------------

const GRASS = [0.33, 0.5, 0.28], GRAVEL = [0.66, 0.63, 0.56], FENCE = [0.78, 0.77, 0.72];
const POST = [0.62, 0.6, 0.56], TRUNK = [0.36, 0.27, 0.18], LEAF = [0.2, 0.42, 0.3];
const LEAF2 = [0.27, 0.49, 0.32], POLE = [0.55, 0.58, 0.6], FLAGRED = [0.855, 0.145, 0.114];
const STARYEL = [1, 0.871, 0], BASEC = [0.62, 0.6, 0.56];
const PAD_Y = 0.045, COURT_Y = 0.052; // pad below road surface 0.06, above green 0.035

// ---------------- tiny geometry writer (district_civic.js idioms, local copy) --------------

function acc() { return { p: [], n: [], c: [], u: [] }; }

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
  return [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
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

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  return g;
}

// ---------------- footprint helpers ---------------------------------------------------------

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

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function dSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}

// True when (x,z) sits on a tile road (fence segments / trees never do).
function onRoad(x, z, data, extra) {
  for (const r of (data && data.roads) || []) {
    const hw = (r.width || 5) / 2 + (extra || 0);
    const pts = r.pts || [];
    for (let i = 0; i + 1 < pts.length; i++)
      if (dSeg(x, z, pts[i], pts[i + 1]) < hw) return true;
  }
  return false;
}
export { onRoad as hf03OnRoad }; // probe hook (fence/tree road-skip test)

// ---------------- yard extras: pad, court, fence + gate, flagpole, trees ---------------------

// Horizontal oriented rectangle at height y: w along tangent (tx,tz), dp along (nx,nz).
function rectH(A, cx, cz, tx, tz, nx, nz, w, dp, y, c) {
  const hw = w / 2, hd = dp / 2;
  const p = (a, b) => [cx + tx * a + nx * b, y, cz + tz * a + nz * b];
  q(A, p(-hw, -hd), p(hw, -hd), p(hw, hd), p(-hw, hd), 0, 1, 0, c);
}

function tree(A, x, z, s, rng) {
  const leaf = rng() < 0.5 ? LEAF : LEAF2;
  box(A, x, 0, z, 1, 0, 0, 1, 0.26 * s, 1.5 * s, 0.26 * s, TRUNK);
  cone(A, x, 1.1 * s, z, 1.5 * s, 0.55 * s, 2.3 * s, leaf);
  cone(A, x, 2.6 * s, z, 0.95 * s, 0.12 * s, 1.5 * s, leaf);
}

function buildExtras(A, ring, lv, data, seed, area) {
  const rng = mulberry32(seed || 1);
  const [mnx, mxx, mnz, mxz] = ringBBox(ring);
  const x0 = mnx - MARGIN, z0 = mnz - MARGIN, x1 = mxx + MARGIN, z1 = mxz + MARGIN;
  // grass pad
  rectH(A, (x0 + x1) / 2, (z0 + z1) / 2, 1, 0, 0, 1, x1 - x0, z1 - z0, PAD_Y, GRASS);

  // fence rectangle 0.5 m inside the pad edge; 4 sides, outward normals
  const fx0 = x0 + 0.5, fz0 = z0 + 0.5, fx1 = x1 - 0.5, fz1 = z1 - 0.5;
  const sides = [
    { ax: fx0, az: fz0, bx: fx1, bz: fz0, nx: 0, nz: -1 },
    { ax: fx1, az: fz0, bx: fx1, bz: fz1, nx: 1, nz: 0 },
    { ax: fx1, az: fz1, bx: fx0, bz: fz1, nx: 0, nz: 1 },
    { ax: fx0, az: fz1, bx: fx0, bz: fz0, nx: -1, nz: 0 },
  ];
  for (const s of sides) {
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    s.len = Math.hypot(dx, dz); s.ux = dx / s.len; s.uz = dz / s.len;
  }
  // gate: 3.4 m gap on the side facing the building's longest edge
  const le = longestEdge(ring);
  let gate = sides[0], best = -2;
  if (le) for (const s of sides) {
    const d = s.nx * le.nx + s.nz * le.nz;
    if (d > best) { best = d; gate = s; }
  }
  const gcx = (gate.ax + gate.bx) / 2, gcz = (gate.az + gate.bz) / 2;
  const GATE_W = 3.4, STEP = 5.5;

  // gravel court 9 x 7 m just inside the gate
  const fcx = gcx - gate.nx * 3.5, fcz = gcz - gate.nz * 3.5;
  rectH(A, fcx, fcz, gate.ux, gate.uz, gate.nx, gate.nz, 9, 7, COURT_Y, GRAVEL);

  // fence walls + posts; a wall segment whose midpoint sits on a road is skipped
  for (const s of sides) {
    const nSeg = Math.max(1, Math.round(s.len / STEP));
    const step = s.len / nSeg;
    const g0 = s.len / 2 - GATE_W / 2, g1 = s.len / 2 + GATE_W / 2;
    for (let i = 0; i < nSeg; i++) {
      const t0 = i * step, t1 = t0 + step;
      const mx = s.ax + s.ux * (t0 + t1) / 2, mz = s.az + s.uz * (t0 + t1) / 2;
      const inGate = s === gate && t1 > g0 && t0 < g1;
      if (!inGate && !onRoad(mx, mz, data, 1.0))
        box(A, mx, 0.04, mz, s.ux, s.uz, s.nx, s.nz, step - 0.06, 1.1, 0.15, FENCE);
      const px = s.ax + s.ux * t0, pz = s.az + s.uz * t0;
      if (!onRoad(px, pz, data, 1.0))
        box(A, px, 0.04, pz, 1, 0, 0, 1, 0.18, 1.35, 0.18, POST);
    }
  }
  // gate pillars flanking the gap
  for (const sgn of [-1, 1]) {
    const px = gcx + gate.ux * sgn * (GATE_W / 2 + 0.2);
    const pz = gcz + gate.uz * sgn * (GATE_W / 2 + 0.2);
    box(A, px, 0.04, pz, 1, 0, 0, 1, 0.4, 1.9, 0.4, POST);
  }

  // flagpole ~9 m + base at the court centre; red flag + yellow star face the gate side
  cone(A, fcx, PAD_Y, fcz, 0.55, 0.35, 0.5, BASEC);
  box(A, fcx, 0.5, fcz, 1, 0, 0, 1, 0.14, 8.4, 0.14, POLE);
  const fy = 7.7;
  q(A, [fcx, fy + 1, fcz], [fcx + gate.nx * 1.5, fy + 1, fcz + gate.nz * 1.5],
    [fcx + gate.nx * 1.5, fy, fcz + gate.nz * 1.5], [fcx, fy, fcz], gate.nx, 0, gate.nz, FLAGRED);
  const scx = fcx + gate.nx * 0.75 + gate.nx * 0.02; // star lifted 2 cm off the flag face
  const scz = fcz + gate.nz * 0.75 + gate.nz * 0.02;
  const R = (k) => (k % 2 === 0 ? 0.32 : 0.13);
  for (let k = 0; k < 10; k++) {
    const a0 = Math.PI / 2 + (k * Math.PI) / 5, a1 = Math.PI / 2 + ((k + 1) * Math.PI) / 5;
    tri(A, [scx, fy + 0.5, scz],
      [scx + gate.nx * R(k) * Math.cos(a0), fy + 0.5 + R(k) * Math.sin(a0), scz + gate.nz * R(k) * Math.cos(a0)],
      [scx + gate.nx * R(k + 1) * Math.cos(a1), fy + 0.5 + R(k + 1) * Math.sin(a1), scz + gate.nz * R(k + 1) * Math.cos(a1)],
      gate.nx, 0, gate.nz, STARYEL);
  }

  // 2-4 trees: seeded rejection sampling (inside yard, off the building, clear of court)
  const want = 2 + (area >= 700 ? 1 : 0) + Math.floor(rng() * 2);
  const pts = [];
  for (let t = 0; t < 60 && pts.length < want; t++) {
    const x = x0 + 2.5 + rng() * (x1 - x0 - 5);
    const z = z0 + 2.5 + rng() * (z1 - z0 - 5);
    if (pip(x, z, ring)) continue;
    if (onRoad(x, z, data, 0.5)) continue;
    if (Math.hypot(x - fcx, z - fcz) < 6) continue;
    if (pts.some((p) => Math.hypot(x - p[0], z - p[1]) < 5)) continue;
    pts.push([x, z]);
  }
  for (const [x, z] of pts) tree(A, x, z, 0.85 + rng() * 0.5, rng);
}