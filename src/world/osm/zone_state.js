// zone_state.js — ZN01 (WAVE 14): "state" rule styling hook (Ba Đình + Hoàng Thành).
// Pilot of the zone engine; the boss looks at this rule first.
//
// Rule (generations/zones/zones.json rules.state): no tube house, no shop sign,
// no street-front kit house. Untyped houses become 1-3 storey yellow office/
// villa in a walled garden, or lawn and trees. Keep only real typed buildings
// and landmarks. Nothing new inside 200 m of lang (-1850,-883): open square,
// grass, trees, fence.
//
// Integration contract (ZN00 engine src/world/osm/zones.js; adapt when
// zones/API.md publishes — see done.txt):
//   * Engine runs ONE pass over tile buildings AFTER districtCivicPass (civic-
//     style buildings are already removed from bData.buildings by then).
//   * Per building b ({ring:[[x,z]..], h, kind, levels} — houses.js schema):
//       const d = stateDecision(b);       // null => outside zone: default rule
//       'keep' -> leave original untouched.
//       'drop' -> remove building + its collider (shed/garage/roof/construction).
//       'restyle' | 'lawn' -> g = buildStateGeometry(THREE, b, d); push g into
//         the tile batch, mergeGeometries(geos, false), draw with the shared
//         vertexColors DoubleSide material (places.js:121 pattern)
//         => +1 draw call per tile.
//   * Shop signs: skip placement where !stateSignOK(x, z).
//   * house_kit_build.js vacant-lot kits + plots.js alley fills: engine gates
//     them with zoneStateAt(centroid) != null (nothing new inside the zone).
// Geometry format == kit.js finish(): ONE merged, non-indexed BufferGeometry
// with vertex colours (position/normal/color/uv), mergeable with kit/landmark
// geometry. Deterministic: per-building rng seeded from the ring.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildByKind } from './kit.js';
import { mulberry32 } from '../../core/00_const.js';

// ---- zone data — copied from generations/zones/zones.json (engine zones.js is
// ---- canonical; keep in sync). first match wins; assign by footprint centroid
// ---- (zones.json note: do not cut a house in two).
export const STATE_ZONES = [
  { id: 'ba_dinh', poly: [[-2440,-1200],[-2080,-1330],[-1696,-1429],[-1293,-1348],[-1417,-460],[-1860,-579],[-2060,-610],[-2160,-640],[-2300,-900]] },
  { id: 'citadel', poly: [[-1293,-1348],[-677,-1231],[-890,-148],[-1190,-211],[-1417,-460]] },
];
export const LANG = { x: -1850, z: -883, r: 200 };   // lang 200 m: nothing new

const C = {
  yellow: [0.88, 0.78, 0.35],   // == kit.js YELLOW
  white: [0.92, 0.91, 0.86],
  win: [0.16, 0.21, 0.25],
  door: [0.30, 0.22, 0.15],
  roof: [0.34, 0.35, 0.37],
  fence: [0.85, 0.84, 0.80],    // == district_civic.js C.fence
  grass: [0.36, 0.52, 0.32],
  leaf: [0.24, 0.45, 0.29],
  leaf2: [0.27, 0.49, 0.32],    // == district_civic.js C.leaf2
  trunk: [0.35, 0.26, 0.18],
};

// ---- geometry primitives (kit finish format: flat arrays, each quad = 2 tris)
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, n, c) {
  const ax = p1[0]-p0[0], ay = p1[1]-p0[1], az = p1[2]-p0[2];
  const bx = p2[0]-p0[0], by = p2[1]-p0[1], bz = p2[2]-p0[2];
  if ((ay*bz-az*by)*n[0] + (az*bx-ax*bz)*n[1] + (ax*by-ay*bx)*n[2] < 0) { const t = p1; p1 = p3; p3 = t; }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
  for (let i = 0; i < 6; i++) {
    A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(n[0], n[1], n[2]);
    A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]);
  }
}
function box(A, x, z, y0, w, h, dp, c) {   // axis-aligned box centred (x,z), base y0, no bottom
  const x0 = x-w/2, x1 = x+w/2, z0 = z-dp/2, z1 = z+dp/2, y1 = y0+h;
  q(A, [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], [0,0,1], c);
  q(A, [x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], [0,0,-1], c);
  q(A, [x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], [-1,0,0], c);
  q(A, [x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], [1,0,0], c);
  q(A, [x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0], [0,1,0], c);
}
function walls(A, ring, y0, y1, col) {     // vertical wall band following the ring
  const c = centroid(ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1)%ring.length];
    q(A, [a[0],y0,a[1]], [b[0],y0,b[1]], [b[0],y1,b[1]], [a[0],y1,a[1]], edgeNormal(a, b, c.x, c.z), col);
  }
}
function capFan(A, ring, y, col) {         // flat roof fan to centroid
  const c = centroid(ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1)%ring.length];
    q(A, [a[0],y,a[1]], [b[0],y,b[1]], [c.x,y,c.z], [c.x,y,c.z], [0,1,0], col);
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

// ---- footprint math
function centroid(ring) { let x = 0, z = 0; for (const p of ring) { x += p[0]; z += p[1]; } return { x: x/ring.length, z: z/ring.length }; }
function ringArea(ring) { let s = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i+1)%ring.length]; s += a[0]*b[1] - b[0]*a[1]; } return Math.abs(s)/2; }
function ringBBox(ring) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of ring) { x0 = Math.min(x0,p[0]); x1 = Math.max(x1,p[0]); z0 = Math.min(z0,p[1]); z1 = Math.max(z1,p[1]); } return [x0, z0, x1, z1]; }
function pip(x, z, poly) { let ins = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1]; if ((zi > z) !== (zj > z) && x < (xj-xi)*(z-zi)/(zj-zi)+xi) ins = !ins; } return ins; }
function edgeNormal(a, b, cx, cz) { let nx = b[1]-a[1], nz = -(b[0]-a[0]); const L = Math.hypot(nx,nz)||1; nx/=L; nz/=L; if (nx*((a[0]+b[0])/2-cx) + nz*((a[1]+b[1])/2-cz) < 0) { nx = -nx; nz = -nz; } return [nx, 0, nz]; }

// ---- zone queries
export function zoneStateAt(x, z) { for (const zn of STATE_ZONES) if (pip(x, z, zn.poly)) return zn.id; return null; }
export function inLang(x, z) { const dx = x-LANG.x, dz = z-LANG.z; return dx*dx + dz*dz <= LANG.r*LANG.r; }
export function stateSignOK(x, z) { return zoneStateAt(x, z) == null; }   // no shop signs inside state zones

// ---- decision: what happens to each building whose centroid is in a zone
const KEEP = new Set(['temple','church','cathedral','shrine','mosque','monument','museum','government','office','school','kindergarten','hospital','university','stadium','guardhouse','police','hotel','market','station','train_station','city_hall']);
const DROP = new Set(['shed','garage','roof','hut','construction','ruin','tent','greenhouse','toilet']);
export function stateDecision(b) {
  const ring = b && b.ring;
  if (!ring || ring.length < 3) return null;
  const c = centroid(ring);
  const zone = zoneStateAt(c.x, c.z);
  if (!zone) return null;                                          // outside zone: default rule
  const kind = String(b.kind || 'blk').toLowerCase();              // 'blk' = untyped generic (district_civic.js:423)
  if (KEEP.has(kind)) return { action: 'keep', zone, kind };       // real typed building / landmark
  if (inLang(c.x, c.z)) return { action: 'lawn', zone, kind, lang: true };  // lang 200 m: nothing new
  if (DROP.has(kind)) return { action: 'drop', zone, kind };
  const area = ringArea(ring);
  if (area <= 600) return { action: 'restyle', zone, kind, villa: true, levels: Math.min(3, Math.max(1, Math.round(b.levels || 2))) };
  return { action: 'restyle', zone, kind, villa: false, levels: Math.min(3, 1 + Math.floor(area / 450)) };
}

// ---- garden + building pieces (all local; kit.js exports only buildByKind)
function blob(A, x, y, z, r, c) {   // low-poly round crown
  const P = (i, j) => { const t = Math.PI*i/4, f = Math.PI*2*j/7; return [Math.sin(t)*Math.cos(f), Math.cos(t), Math.sin(t)*Math.sin(f)]; };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
    const v = [P(i, j), P(i, j+1), P(i+1, j+1), P(i+1, j)], n = P(i+0.5, j+0.5), k = 0.85+0.2*n[1];
    const w = v.map((p) => [x+p[0]*r, y+p[1]*r*0.85, z+p[2]*r]);
    q(A, w[0], w[1], w[2], w[3], n, [c[0]*k, c[1]*k, c[2]*k]);
  }
}
function tree(A, x, z, s, rng) {
  const leaf = rng() < 0.5 ? C.leaf : C.leaf2;
  box(A, x, z, 0, 0.26*s, 1.5*s, 0.26*s, C.trunk);
  blob(A, x, 2.5*s, z, 1.5*s, leaf); blob(A, x+0.7*s, 3.2*s, z+0.4*s, 1.0*s, leaf);
}
function wallSeg(A, a, b, H, T, c) {   // thin straight wall segment (axis-aligned sides only)
  const mx = (a[0]+b[0])/2, mz = (a[1]+b[1])/2;
  if (Math.abs(b[0]-a[0]) >= Math.abs(b[1]-a[1])) box(A, mx, mz, 0, Math.abs(b[0]-a[0])||T, H, T, c);
  else box(A, mx, mz, 0, T, H, Math.abs(b[1]-a[1])||T, c);
}
// Low pale wall + corner posts around the plot (bbox + 1.6 m); gate gap on the longest side.
function fence(A, ring) {
  const [bx0, bz0, bx1, bz1] = ringBBox(ring), g = 1.6, H = 0.9, T = 0.15;
  const x0 = bx0-g, x1 = bx1+g, z0 = bz0-g, z1 = bz1+g;
  const sides = [[[x0,z0],[x1,z0]], [[x1,z0],[x1,z1]], [[x1,z1],[x0,z1]], [[x0,z1],[x0,z0]]];
  const lens = sides.map((s) => Math.hypot(s[1][0]-s[0][0], s[1][1]-s[0][1]));
  let gi = 0; for (let i = 1; i < 4; i++) if (lens[i] > lens[gi]) gi = i;
  for (let i = 0; i < 4; i++) {
    const [a, b] = sides[i];
    if (i !== gi) { wallSeg(A, a, b, H, T, C.fence); continue; }
    const L = lens[i], gap = 2.4, u = [(b[0]-a[0])/L, (b[1]-a[1])/L];
    wallSeg(A, a, [a[0]+u[0]*(L-gap)/2, a[1]+u[1]*(L-gap)/2], H, T, C.fence);
    wallSeg(A, [a[0]+u[0]*(L+gap)/2, a[1]+u[1]*(L+gap)/2], b, H, T, C.fence);
  }
  for (const [px, pz] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]) box(A, px, pz, 0, 0.3, 1.15, 0.3, C.fence);
}
function windowBand(A, a, b, n, y, h, c) {   // dark glazing band parallel to wall edge a->b
  const dx = (b[0]-a[0])*0.28, dz = (b[1]-a[1])*0.28;
  const mx = (a[0]+b[0])/2 + n[0]*0.07, mz = (a[1]+b[1])/2 + n[2]*0.07;
  q(A, [mx-dx,y,mz-dz],[mx+dx,y,mz+dz],[mx+dx,y+h,mz+dz],[mx-dx,y+h,mz-dz], n, c);
}
// 1-3 storey yellow office: ring walls, white plinth + cornice, flat roof, window bands, door.
function officeBlock(A, b, d) {
  const ring = b.ring, c = centroid(ring), H = d.levels * 3.2;
  walls(A, ring, 0, 0.45, C.white);          // plinth
  walls(A, ring, 0.45, H-0.5, C.yellow);     // body
  walls(A, ring, H-0.5, H, C.white);         // cornice band
  capFan(A, ring, H, C.roof);                // flat roof
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], bb = ring[(i+1)%ring.length], n = edgeNormal(a, bb, c.x, c.z);
    for (let f = 0; f < d.levels; f++) windowBand(A, a, bb, n, 1.0 + f*3.2, 1.3, C.win);
  }
  let li = 0, ll = -1;                       // door on the longest ground-floor edge
  for (let i = 0; i < ring.length; i++) { const a = ring[i], bb = ring[(i+1)%ring.length]; const L = Math.hypot(bb[0]-a[0], bb[1]-a[1]); if (L > ll) { ll = L; li = i; } }
  const a = ring[li], bb = ring[(li+1)%ring.length], n = edgeNormal(a, bb, c.x, c.z);
  const dx = (bb[0]-a[0])*0.14, dz = (bb[1]-a[1])*0.14;
  const mx = (a[0]+bb[0])/2 + n[0]*0.09, mz = (a[1]+bb[1])/2 + n[2]*0.09;
  q(A, [mx-dx,0,mz-dz],[mx+dx,0,mz+dz],[mx+dx,2.6,mz+dz],[mx-dx,2.6,mz-dz], n, C.door);
}
function ringSeed(ring) { let h = 2166136261; for (const p of ring) { h = Math.imul(h ^ Math.round(p[0]*7), 16777619); h = Math.imul(h ^ Math.round(p[1]*13), 16777619); } return h >>> 0; }

// ---- builder: ONE merged geometry per building (keep/drop -> null; engine acts)
export function buildStateGeometry(THREE, b, d) {
  if (!d || d.action === 'keep' || d.action === 'drop') return null;
  const ring = b.ring, seed = ringSeed(ring), rng = mulberry32(seed);
  const [x0, z0, x1, z1] = ringBBox(ring);
  if (d.action === 'lawn') {                    // lang 200 m / open square: grass + trees, nothing built
    const A = acc(), g = d.bare ? 0 : 1.5, n = d.lang && !d.bare ? 3 : 1;
    q(A, [x0-g,0.03,z0-g],[x1+g,0.03,z0-g],[x1+g,0.03,z1+g],[x0-g,0.03,z1+g], [0,1,0], C.grass);
    for (let i = 0; i < n; i++) tree(A, x0-g+1+rng()*(x1-x0+2*g-2), z0-g+1+rng()*(z1-z0+2*g-2), 1.7+rng()*1.5, rng);
    return finish(THREE, A);
  }
  // restyle: walled garden (fence + corner trees) + kit villa or local office slab
  const A = acc();
  if (!d.bare) {
    fence(A, ring);
    tree(A, x0-0.7, z0-0.7, 1.5+rng()*0.8, rng);
    tree(A, x1+0.7, z1+0.7, 1.4+rng()*0.9, rng);
  }
  if (!d.bare && ((x1-x0) > 13 || (z1-z0) > 13)) tree(A, x0-0.7, z1+0.7, 1.5+rng()*0.7, rng);
  if (d.villa) {
    const v = buildByKind(THREE, 'villa', ring, { levels: d.levels, seed });
    if (v) return d.bare ? v : mergeGeometries([v, finish(THREE, A)], false);
    // kit returned null (degenerate ring) -> fall through to office slab
  }
  officeBlock(A, b, d);
  return finish(THREE, A);
}