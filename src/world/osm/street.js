// street.js — Part C (BRIEF_OSM_LOOK.md): make ?map=osm read as real Hanoi.
//
// Per-tile STATIC decor merged into at most three extra meshes per tile:
//   * walk tops — raised sidewalks on wide roads (reuses mats.pave brick tex)
//   * detail    — kerbs, worn roadside strips, building aprons, asphalt
//                 patches, lane markings + zebra crossings, concrete utility
//                 poles (one vertex-coloured mesh, no texture)
//   * wires     — catenary power-line bundles between poles (LineSegments)
// Plus DYNAMIC sidewalk life instanced within ~150 m of the player: parked
// xe máy rows, ghế nhựa + bàn trà đá clusters, gánh hàng rong, food carts,
// standing shop signs and potted plants. Road data © OpenStreetMap
// contributors (ODbL), same assets/osm tiles osm/index.js streams.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { profileAt } from './profiles.js';
import { parkedScooter } from './parked.js';
import { decorateNgo } from './ngo.js';
import { decorateNgoGates } from './ngo_gates.js'; // PY09: alley-mouth gates (merged into detA, +0 draws)
import { inStatePoly } from './statezone.js'; // HF08: state-zone mask

const TILE = 500;
const W_WALK = 8.0;         // road width (m) that earns raised sidewalks
const W_KERB = 6.6;         // ... that earns a low kerb strip
const OQ_R = 380;           // Old Quarter radius around oqCenter (m)
const POLE_OQ = 24;         // pole spacing (m) along Old Quarter streets
const POLE_MAIN = 40;       // pole spacing (m) on wide arterials
const POLE_ALLEY = 21;      // HF08: pole spacing (m) along narrow alleys (ngõ)
const LIFE_R = 150;         // dynamic dressing radius (m)
const LIFE_CELL = 25;       // anchor hash cell (m)

// raw sRGB 0..1 triples — same convention as osm/index.js tintCol
function rgb(hex, v = 1) {
  const l = (x) => Math.pow((x & 255) / 255, 2.2) * v; // sRGB hex -> linear vertex colour
  const r = l(hex >> 16), g = l(hex >> 8), b = l(hex);
  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}
const P = {
  kerbFace: 0x8b877b, kerbTop: 0xaaa597,
  patch: 0x5c5f63, patch2: 0x6a6d70, crack: 0x45484c, manhole: 0x4b4e53, // Z07: wear toned toward asphalt, was near-black (read as holes)
  lineW: 0xd3d4c9, lineY: 0xccb85f, zebra: 0xd9dad0,
  pole: 0x6f6b62, poleDark: 0x56534b, arm: 0x5e5b53, insul: 0x7a8a80,
  wire: 0x23262b,
  // N12: MV cabinet (tủ điện) + facade junction box (reglet đấu dây)
  cab: 0x8d9296, jbox: 0x35383d,
};

// MP01: the 40 biggest junctions map-wide. Census 2026-12-11 over all 939
// tiles: cluster drive-road endpoints (8 m), keep true crossings (angle
// gate), score = sum of leg width x class weight (trunk 3 / primary 2.5 /
// secondary 2 / tertiary 1.4 / rest 0.5-1), dedupe 30 m, take top 40.
// Real Hanoi arterials: Vo Chi Cong, Lac Long Quan, Nguyen Chi Thanh, Xa
// Dan, Tran Phu, Ba Trieu, Le Duan, Kim Ma, Dinh Tien Hoang, Ba Dinh sq.
// A junction within 15 m of one of these points gets the full treatment:
// stop bars on every zebra leg + zebra gate lowered to w >= 6.
const TOP_JUNCTIONS = [
  [-4588.2, 996.1],
  [-4253.9, -4498.1],
  [-4850.6, -4000.2],
  [494.7, 491.6],
  [-4504.5, -4599.7],
  [-1713.9, -179.0],
  [-1131.9, -0.3],
  [-1692.6, -1425.3],
  [-4817.5, -4001.4],
  [-4304.2, 1998.5],
  [-5083.9, 801.0],
  [-2369.4, 1145.1],
  [-1993.0, -374.2],
  [-3687.1, -1611.7],
  [136.0, 0.5],
  [-2426.6, -3997.0],
  [1444.7, -3000.6],
  [-120.9, 449.0],
  [-1601.2, 1942.8],
  [-1427.8, -259.7],
  [-2758.0, 849.0],
  [-2112.0, 592.9],
  [-2233.7, 874.6],
  [-3795.7, -206.1],
  [-2367.6, 1188.0],
  [-4873.8, -1904.7],
  [-4570.9, 953.5],
  [-230.7, 800.4],
  [-157.9, -1205.1],
  [-1900.6, -355.0],
  [-4218.0, 231.2],
  [-4904.4, 85.4],
  [361.9, 141.5],
  [0.0, 730.0],
  [-1199.5, -215.7],
  [-1290.7, -2408.9],
  [-1158.9, 1997.8],
  [-1154.3, 1100.8],
  [-1999.6, 1525.0],
  [-1656.7, 2012.7],
];

function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function ptInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const inWater = (x, z, rings) => {
  for (const w of rings || []) if (w.ring && w.ring.length > 2 && ptInRing(x, z, w.ring)) return true;
  return false;
};

// ---- accumulator geometry helpers (A = {pos,nrm,uv,col,idx}, see osm/index.js) ----
const arr = () => ({ pos: [], nrm: [], uv: [], col: [], idx: [] });
const SHIRTS = [0xe8e4da, 0xb9443a, 0x3d5f8f, 0x4f7a4a, 0xd9a13a, 0x2e2e33, 0xc98aa0, 0x7d8f9c];

// one quad from 4 corner triples; n = outward normal [x,y,z] (default: winding cross)
function pushQuadV(A, a, b, c, d, col, n) {
  const base = A.pos.length / 3;
  let nx, ny, nz;
  if (n) { nx = n[0]; ny = n[1]; nz = n[2]; }
  else {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
  }
  A.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  for (let k = 0; k < 4; k++) A.nrm.push(nx, ny, nz);
  A.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  for (let k = 0; k < 4; k++) A.col.push(col[0], col[1], col[2]);
  A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// axis-aligned box (w,h,d) centred at cx,cy,cz, optionally yawed by ry
function pushBox(A, cx, cy, cz, w, h, d, col, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hh = h / 2, hd = d / 2;
  const px = (lx, lz) => cx + lx * c + lz * s, pz = (lx, lz) => cz - lx * s + lz * c;
  const v = (lx, ly, lz) => [px(lx, lz), cy + ly, pz(lx, lz)];
  const ax = [c, 0, -s], az = [s, 0, c]; // rotated local X / Z axes
  const f = (l0, l1, l2, l3, n) => pushQuadV(A, v(...l0), v(...l1), v(...l2), v(...l3), col, n);
  f([-hw, hh, -hd], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [0, 1, 0]);           // top
  f([-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd], [0, -1, 0]);       // bottom
  f([-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], az);                   // +Z
  f([hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [-az[0], 0, -az[2]]); // -Z
  f([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], ax);                   // +X
  f([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-ax[0], 0, -ax[2]]); // -X
}

// Y-axis tapered cylinder (r0 bottom → r1 top), height h, `seg` sides, + top cap
function pushCyl(A, cx, cy, cz, r0, r1, h, seg, col, ry = 0) {
  const base = A.pos.length / 3, y0 = cy - h / 2, y1 = cy + h / 2;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const lx0 = ca * r0, lz0 = sa * r0, lx1 = ca * r1, lz1 = sa * r1;
    A.pos.push(cx + lx0 * c + lz0 * s, y0, cz - lx0 * s + lz0 * c,
      cx + lx1 * c + lz1 * s, y1, cz - lx1 * s + lz1 * c);
    const nx = ca, nz = sa; // side normal (radial, yaw ignored — shading only)
    A.nrm.push(nx, 0.25, nz, nx, 0.25, nz);
    A.uv.push(i / seg, 0, i / seg, 1);
    A.col.push(col[0], col[1], col[2], col[0], col[1], col[2]);
  }
  for (let i = 0; i < seg; i++) {
    const a = base + i * 2;
    A.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  // top cap fan
  const cBase = A.pos.length / 3;
  A.pos.push(cx, y1, cz); A.nrm.push(0, 1, 0); A.uv.push(0.5, 0.5);
  A.col.push(col[0], col[1], col[2]);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    A.pos.push(cx + ca * r1 * c - sa * r1 * s, y1, cz - ca * r1 * s - sa * r1 * c);
    A.nrm.push(0, 1, 0); A.uv.push(0.5 + ca * 0.5, 0.5 + sa * 0.5);
    A.col.push(col[0], col[1], col[2]);
  }
  for (let i = 0; i < seg; i++) A.idx.push(cBase, cBase + 1 + i, cBase + 2 + i);
}

// horizontal disc fan (asphalt patches, manholes) at height y
function pushDisc(A, cx, y, cz, r, seg, col, ry = 0) {
  const c0 = A.pos.length / 3;
  A.pos.push(cx, y, cz); A.nrm.push(0, 1, 0); A.uv.push(0.5, 0.5);
  A.col.push(col[0], col[1], col[2]);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, lx = Math.cos(a) * r, lz = Math.sin(a) * r;
    A.pos.push(cx + lx * c + lz * s, y, cz - lx * s + lz * c);
    A.nrm.push(0, 1, 0); A.uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
    A.col.push(col[0], col[1], col[2]);
  }
  for (let i = 0; i < seg; i++) A.idx.push(c0, c0 + 1 + i, c0 + 2 + i);
}

// junction-mouth trim: ribbon/kerb quads whose midpoint falls inside ANOTHER
// road's drivable corridor are skipped, so kerbs and sidewalks stop at the
// junction mouth instead of banding straight across the crossing road.
// COR = Map<cellKey, seg[]> rebuilt per tile by decorateTile; COR_SELF = road index.
let COR = null;
let COR_SELF = -1;
const COR_CELL = 25;
function inCorridor(x, z, ux, uz) {
  if (!COR) return false;
  const segs = COR.get(Math.floor(x / COR_CELL) + ',' + Math.floor(z / COR_CELL));
  if (!segs) return false;
  for (const s of segs) {
    if (s.i === COR_SELF) continue;
    // parallel exemption (R03): a corridor running ALONGSIDE this road —
    // duplicated polylines, split carriageways, parallel frontage streets —
    // must not erase the kerb/sidewalk band along its whole length; only
    // crossing mouths (roughly perpendicular) do that.
    if (Math.abs(s.ux * ux + s.uz * uz) > 0.9) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const L2 = dx * dx + dz * dz || 1;
    let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + dx * t - x, pz = s.az + dz * t - z;
    if (px * px + pz * pz < s.hw * s.hw) return true;
  }
  return false;
}

// MP02 (WAVE 17) dropped kerbs: GAP = corridor grid of NON-drive roads
// (alleys/ngõ w<4, footway/path/steps/cycleway, service driveways). Where a
// mouth road crosses a kerbed band, kerbFace/pushOffRibbon cut their quads
// here and kerbFace replaces the cut run with a ramp quad (xi-lan ga-ra), so
// a motorbike or car can cross the kerb line at every alley mouth. Same
// perpendicular-only rule as inCorridor (|dot|>0.9 running-alongside exempt);
// GAP_SELF excludes the road whose kerbs are being built.
let GAP = null;
let GAP_SELF = -1;
function gapHit(x, z, ux, uz) {
  if (!GAP) return null;
  const segs = GAP.get(Math.floor(x / COR_CELL) + ',' + Math.floor(z / COR_CELL));
  if (!segs) return null;
  for (const s of segs) {
    if (s.i === GAP_SELF) continue;
    if (Math.abs(s.ux * ux + s.uz * uz) > 0.9) continue; // parallel: alongside, not a mouth
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const L2 = dx * dx + dz * dz || 1;
    let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + dx * t - x, pz = s.az + dz * t - z;
    if (px * px + pz * pz < s.hw * s.hw) return s;
  }
  return null;
}
const inGap = (x, z, ux, uz) => gapHit(x, z, ux, uz) !== null;

// MP02: ONE ramp quad replacing a gap-cut kerb run — dropped kerb sloping from
// road level y0 up to the walk top y1 across `d` metres, spanning the cut run
// extended by the widest mouth half-width + 0.3 m. n = face normal = low side.
function pushRampRun(A, pts, i0, i1, off, y0, y1, faceSgn, ramp, hwR) {
  const dirAt = (i) => {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const L = Math.hypot(dx, dz) || 1;
    return [dx / L, dz / L];
  };
  const kAt = (i) => {
    const [ux, uz] = dirAt(i);
    return [pts[i][0] - uz * off, pts[i][1] + ux * off];
  };
  const [ux0, uz0] = dirAt(i0);
  const nx = -uz0 * faceSgn, nz = ux0 * faceSgn;
  const s0 = kAt(i0), s1 = kAt(i1);
  const hl = [s0[0] - ux0 * hwR, s0[1] - uz0 * hwR];
  const hr = [s1[0] + ux0 * hwR, s1[1] + uz0 * hwR];
  pushQuadV(A,
    [hl[0] + nx * ramp.d, y0, hl[1] + nz * ramp.d],
    [hr[0] + nx * ramp.d, y0, hr[1] + nz * ramp.d],
    [hr[0], y1, hr[1]], [hl[0], y1, hl[1]],
    ramp.col, null);
}

// ribbon along polyline `pts` offset laterally by `off`, width w at height y.
// Segments whose midpoint falls in a water ring are skipped (lakefront roads).
// col: [r,g,b] | null (null → white). uvScale: metres per texture tile.
// resample a polyline at ~step m: junction trimming below is per-quad, and a
// quad spanning a whole 80 m block never lands inside a crossing mouth
function resamplePts(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.01) continue;
    let t = 0;
    while (carry + (1 - t) * L >= step) {
      const nt = t + (step - carry) / L;
      out.push([ax + (bx - ax) * nt, az + (bz - az) * nt]);
      t = nt; carry = 0;
    }
    carry += (1 - t) * L;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function nearCaps(caps, x, z) {
  for (let i = 0; i < caps.length; i++) {
    const dx = x - caps[i][0], dz = z - caps[i][1];
    if (dx * dx + dz * dz < 49) return true;
  }
  return false;
}
function pushOffRibbon(A, pts, off, w, y, col, uvScale, rings, caps) {
  if (pts.length < 2 || !(w > 0)) return;
  pts = resamplePts(pts, 7);
  // MP02: alley mouths are narrower than a 7 m quad — refine segments whose
  // span clips a GAP corridor into ~0.9 m pieces so the mouth opening in the
  // walk top matches the kerb cut. Inserted points are collinear: edges and
  // UVs of untouched geometry stay identical.
  if (GAP) {
    const fine = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const L = Math.hypot(dx, dz);
      if (L < 0.01) { fine.push(q); continue; }
      let clip = false;
      for (let k = 1; k <= 5 && !clip; k++) {
        const t = k / 6;
        if (inGap(p[0] + dx * t, p[1] + dz * t, dx / L, dz / L)) { clip = true; break; }
      }
      if (clip) {
        const ns = Math.max(2, Math.round(L / 0.9));
        for (let k = 1; k < ns; k++) {
          const t = k / ns;
          fine.push([p[0] + dx * t, p[1] + dz * t]);
        }
      }
      fine.push(q);
    }
    pts = fine;
  }
  const n = pts.length;
  const hw = w / 2, cc = col || [1, 1, 1];
  let u = 0;
  const edge = (i, sgn) => {
    const p = pts[i];
    const q = pts[i > 0 ? i - 1 : 0], r = pts[i < n - 1 ? i + 1 : n - 1];
    let dx = r[0] - q[0], dz = r[1] - q[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const o = off + sgn * hw;
    return [p[0] - dz * o, y, p[1] + dx * o, Math.atan2(dz, dx)];
  };
  for (let i = 0; i < n; i++) {
    if (i > 0) u += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / (uvScale || 4);
    const e0 = edge(i, -1), e1 = edge(i, 1);
    A.pos.push(e0[0], e0[1], e0[2], e1[0], e1[1], e1[2]);
    A.nrm.push(0, 1, 0, 0, 1, 0);
    A.uv.push(u, 0, u, w / (uvScale || 4));
    A.col.push(cc[0], cc[1], cc[2], cc[0], cc[1], cc[2]);
    if (i < n - 1) {
      const f0 = edge(i + 1, -1), f1 = edge(i + 1, 1);
      const mx = (e0[0] + f0[0]) / 2, mz = (e0[2] + f0[2]) / 2;
      if (rings && inWater(mx, mz, rings)) continue; // gap over water
      const qx = (e0[0] + e1[0] + f0[0] + f1[0]) / 4, qz = (e0[2] + e1[2] + f0[2] + f1[2]) / 4;
      const cdx = pts[i + 1][0] - pts[i][0], cdz = pts[i + 1][1] - pts[i][1];
      const cl = Math.hypot(cdx, cdz) || 1;
      if (inCorridor(qx, qz, cdx / cl, cdz / cl)) continue; // junction mouth: no band across crossing road
      if (inGap(qx, qz, cdx / cl, cdz / cl)) continue; // MP02: alley/driveway mouth — walk top opens
      if (caps && nearCaps(caps, qx, qz)) continue; // end cap at a junction: no band over the mouth
      const b = A.pos.length / 3 - 2;
      A.idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
  }
}

// BufferGeometry mesh from an accumulator; null when empty. No shadow casting
// (poles/wires/furniture stay out of the shadow map — perf budget).
function meshFromArr(THREE, A, mat) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  if (A.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  // no shadow cast OR receive: osm_city's own surfaces never receive, and
  // receiving on these flat kerb/walk tops self-shadows (dark acne bands)
  m.castShadow = false; m.receiveShadow = false; m.userData.noCast = true;
  return m;
}

// ---------- static per-tile decoration ----------
// keep in sync with osm/index.js (not exported from there)
const RENDER_ONLY = new Set(['footway', 'path', 'steps', 'cycleway', 'track', 'bridleway']);
const ROAD_Y = {
  motorway: 0.10, trunk: 0.095, primary: 0.09, secondary: 0.085, tertiary: 0.08,
  unclassified: 0.075, residential: 0.07, living_street: 0.065, service: 0.06,
  pedestrian: 0.055, cycleway: 0.048, track: 0.048, bridleway: 0.048,
  footway: 0.045, path: 0.042, steps: 0.042,
};
const roadYOf = (r) => (ROAD_Y[r.cls] !== undefined ? ROAD_Y[r.cls] : 0.06);

// vertical kerb face strip along a polyline at lateral offset `off`, y0→y1,
// facing `faceSgn` (+1 = along the offset direction, -1 = back toward road).
// MP02: optional `ramp` = {d, col} — where the strip is cut by a GAP mouth
// (non-drive road crossing), the cut run is replaced by ONE dropped-kerb ramp
// quad sloping y0→y1 across d metres toward the face normal (low side).
function kerbFace(A, pts, off, y0, y1, faceSgn, col, rings, caps, ramp) {
  pts = resamplePts(pts, 7);
  // MP02: same adaptive refinement as pushOffRibbon — a GAP corridor is only
  // ~1-1.5 m wide, so test 5 interior points per 7 m segment and split
  // clipping segments into ~0.9 m pieces; the cut then matches the mouth
  // width instead of deleting a whole 7 m quad (or missing it entirely).
  if (GAP) {
    const fine = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const L = Math.hypot(dx, dz);
      if (L < 0.01) { fine.push(q); continue; }
      let clip = false;
      for (let k = 1; k <= 5 && !clip; k++) {
        const t = k / 6;
        if (gapHit(p[0] + dx * t, p[1] + dz * t, dx / L, dz / L)) { clip = true; break; }
      }
      if (clip) {
        const ns = Math.max(2, Math.round(L / 0.9));
        for (let k = 1; k < ns; k++) {
          const t = k / ns;
          fine.push([p[0] + dx * t, p[1] + dz * t]);
        }
      }
      fine.push(q);
    }
    pts = fine;
  }
  const n = pts.length;
  const cuts = []; // per segment: gap-hit segment object, or 0 (kept / skipped)
  for (let i = 0; i < n - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.6) { cuts.push(0); continue; }
    const ux = dx / L, uz = dz / L;
    const mx = p[0] + dx / 2 - uz * off, mz = p[1] + dz / 2 + ux * off;
    if (rings && inWater(mx, mz, rings)) { cuts.push(0); continue; }
    if (inCorridor(mx, mz, ux, uz)) { cuts.push(0); continue; } // junction mouth: kerb stops at crossing road
    if (caps && nearCaps(caps, mx, mz)) { cuts.push(0); continue; }
    const g = gapHit(mx, mz, ux, uz);
    if (g) { cuts.push(g); continue; } // MP02 mouth: kerb dropped below (ramp pass)
    cuts.push(0);
    const nx = -uz * faceSgn, nz = ux * faceSgn;
    pushQuadV(A,
      [p[0] - uz * off, y0, p[1] + ux * off], [q[0] - uz * off, y0, q[1] + ux * off],
      [q[0] - uz * off, y1, q[1] + ux * off], [p[0] - uz * off, y1, p[1] + ux * off],
      col, [nx, 0, nz]);
  }
  // merge contiguous cut runs into ONE ramp per mouth — several 7 m quads can
  // fall inside one wide mouth; overlapping coplanar ramps would z-fight
  if (ramp) {
    let i = 0;
    while (i < cuts.length) {
      if (cuts[i]) {
        let j = i;
        while (j + 1 < cuts.length && cuts[j + 1]) j++;
        let hwR = 0;
        for (let k = i; k <= j; k++) hwR = Math.max(hwR, cuts[k].hw);
        pushRampRun(A, pts, i, j + 1, off, y0, y1, faceSgn, ramp, hwR + 0.3);
        i = j + 1;
      } else i++;
    }
  }
}

// thin painted line along a polyline: solid (dashLen<=0) or dashed, offset `off`,
// width `wid`, trimmed `trim` m at each end (junctions), water chunks skipped
function paintLine(A, pts, off, wid, y, col, rings, dashLen, gapLen, trim) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.01) continue;
    segs.push({ px: p[0], pz: p[1], dx: q[0] - p[0], dz: q[1] - p[1], L, s0: total });
    total += L;
  }
  if (total < trim * 2 + 3) return;
  const a0 = trim, a1 = total - trim;
  const at = (ss) => {
    for (const g of segs) if (ss <= g.s0 + g.L) {
      const t = (ss - g.s0) / g.L;
      return [g.px + g.dx * t, g.pz + g.dz * t];
    }
    const g = segs[segs.length - 1];
    return [g.px + g.dx, g.pz + g.dz];
  };
  const hw = wid / 2;
  let s = a0;
  while (s < a1 - 0.2) {
    const e = dashLen > 0 ? Math.min(s + dashLen, a1) : Math.min(s + 6, a1);
    if (e - s > 0.25) {
      const p0 = at(s), p1 = at(e);
      const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
      if (!(rings && inWater(mx, mz, rings))) {
        let dx = p1[0] - p0[0], dz = p1[1] - p0[1];
        const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const nx = -dz * hw - 0, nz = dx * hw;
        const ox = -dz * off, oz = dx * off;
        pushQuadV(A,
          [p0[0] + ox - nx, y, p0[1] + oz - nz], [p1[0] + ox - nx, y, p1[1] + oz - nz],
          [p1[0] + ox + nx, y, p1[1] + oz + nz], [p0[0] + ox + nx, y, p0[1] + oz + nz],
          col, [0, 1, 0]);
      }
    }
    s = e + (dashLen > 0 ? gapLen : 0);
  }
}

// Build every static decor mesh for one tile; returns [mesh, ...] (≤3) and
// pushes furniture anchors onto kit.anchors. `key` = "i,j" tile id.
function* decorateTileGen(THREE, mats, kit, data, key, liveKit, liveData) { // N05fix2: per-section yields -> sliceTags stA..stH
  const topA = arr();     // raised sidewalk tops → mats.pave (brick PBR, 0 new calls when pave already drawn)
  const detA = arr();     // kerbs, aprons, strips, patches, markings, poles
  const wire = [];        // LineSegments position triples
  const rings = (data.water || []).concat(kit.lmRings || []); // B1: + landmark footprints
  const oq = kit.pois.oqCenter || { x: 0, z: -420 };
  const roads = (data.roads || []).filter((r) => r.pts && r.pts.length > 1);
  const drive = roads.filter((r) => !RENDER_ONLY.has(r.cls) && (r.width || 5) >= 4);

  // corridor grid for junction-mouth trim (see inCorridor)
  COR = new Map();
  drive.forEach((r, ri) => {
    const hw = (r.width || 5) / 2 + 0.7;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const ax = r.pts[i][0], az = r.pts[i][1], bx = r.pts[i + 1][0], bz = r.pts[i + 1][1];
      const sl = Math.hypot(bx - ax, bz - az) || 1;
      const cx0 = Math.floor((Math.min(ax, bx) - hw) / COR_CELL), cx1 = Math.floor((Math.max(ax, bx) + hw) / COR_CELL);
      const cz0 = Math.floor((Math.min(az, bz) - hw) / COR_CELL), cz1 = Math.floor((Math.max(az, bz) + hw) / COR_CELL);
      for (let cx = cx0; cx <= cx1; cx++)
        for (let cz = cz0; cz <= cz1; cz++) {
          const k = cx + ',' + cz;
          let a = COR.get(k);
          if (!a) { a = []; COR.set(k, a); }
          a.push({ ax, az, bx, bz, hw, ux: (bx - ax) / sl, uz: (bz - az) / sl, i: ri });
        }
    }
  });

  // MP02: GAP grid over the NON-drive roads (see gapHit). hw = half-width of
  // the mouth road + 0.5 m so the cut always spans the full carriageway.
  GAP = new Map();
  {
    const driveSet = new Set(drive);
    roads.forEach((r, mi) => {
      if (driveSet.has(r)) return;
      const hw = (r.width || 5) / 2 + 0.5;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const ax = r.pts[i][0], az = r.pts[i][1], bx = r.pts[i + 1][0], bz = r.pts[i + 1][1];
        const sl = Math.hypot(bx - ax, bz - az) || 1;
        const cx0 = Math.floor((Math.min(ax, bx) - hw) / COR_CELL), cx1 = Math.floor((Math.max(ax, bx) + hw) / COR_CELL);
        const cz0 = Math.floor((Math.min(az, bz) - hw) / COR_CELL), cz1 = Math.floor((Math.max(az, bz) + hw) / COR_CELL);
        for (let cx = cx0; cx <= cx1; cx++)
          for (let cz = cz0; cz <= cz1; cz++) {
            const k = cx + ',' + cz;
            let a = GAP.get(k);
            if (!a) { a = []; GAP.set(k, a); }
            a.push({ ax, az, bx, bz, hw, ux: (bx - ax) / sl, uz: (bz - az) / sl, i: mi });
          }
      }
    });
  }

  yield 'stA'; // N05fix2
  // --- A. sidewalks / kerbs / worn roadside strips ---
  // end caps: a ribbon end sitting at a junction or at a tile-boundary road
  // end would cap straight across the crossing road's mouth (the corridor grid
  // skips our own road's segments), so trim those quads too
  const capsByRi = drive.map((r, ri) => {
    const out = [];
    for (const ep of [r.pts[0], r.pts[r.pts.length - 1]]) {
      const bx = Math.round(ep[0] / TILE) * TILE, bz = Math.round(ep[1] / TILE) * TILE;
      let hot = Math.abs(ep[0] - bx) < 20 || Math.abs(ep[1] - bz) < 20;
      for (let j = 0; j < drive.length && !hot; j++) if (j !== ri) {
        const e0 = drive[j].pts[0], e1 = drive[j].pts[drive[j].pts.length - 1];
        hot = Math.hypot(e0[0] - ep[0], e0[1] - ep[1]) < 8 || Math.hypot(e1[0] - ep[0], e1[1] - ep[1]) < 8;
      }
      if (hot) out.push(ep);
    }
    return out.length ? out : null;
  });
  const roadIx = new Map();
  roads.forEach((r, i) => roadIx.set(r, i));
  for (let ri = 0; ri < drive.length; ri++) {
    const r = drive[ri];
    COR_SELF = ri;
    GAP_SELF = -1; // drive roads are not in GAP; mouths cut them from outside
    const w = r.width || 5, y = roadYOf(r);
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    if (inWater(mid[0], mid[1], rings)) continue;
    if (w >= W_WALK) {
      const walkW = Math.min(3.2, Math.max(1.9, w * 0.22));
      for (const sgn of [1, -1]) {
        const off = sgn * (w / 2 + 0.35 + walkW / 2);
        pushOffRibbon(topA, r.pts, off, walkW, 0.15, null, 3.2, rings, capsByRi[ri]);
        kerbFace(detA, r.pts, off + (sgn * walkW) / 2, 0.02, 0.15, sgn, rgb(P.kerbFace), rings, capsByRi[ri],
          { d: 1.1, col: rgb(P.kerbTop, 0.82) }); // MP02 dropped kerb (outer, far side)
        kerbFace(detA, r.pts, off - (sgn * walkW) / 2, y, 0.15, -sgn, rgb(P.kerbFace, 0.92), rings, capsByRi[ri],
          { d: 1.3, col: rgb(P.kerbTop, 0.9) }); // MP02 dropped kerb (road side)
      }
    } else if (w >= W_KERB) {
      for (const sgn of [1, -1]) {
        const off = sgn * (w / 2 + 0.55);
        pushOffRibbon(topA, r.pts, off, 1.1, 0.10, null, 3.2, rings, capsByRi[ri]);
        kerbFace(detA, r.pts, off + sgn * 0.55, 0.02, 0.10, sgn, rgb(P.kerbFace), rings, capsByRi[ri],
          { d: 1.0, col: rgb(P.kerbTop, 0.82) }); // MP02 dropped kerb (outer)
        kerbFace(detA, r.pts, off - sgn * 0.55, y, 0.10, -sgn, rgb(P.kerbFace, 0.92), rings, capsByRi[ri],
          { d: 1.2, col: rgb(P.kerbTop, 0.9) }); // MP02 dropped kerb (road side)
      }
    } else {
      // Old Quarter alley (5–7 m): no kerb — flat worn paving strips instead
      for (const sgn of [1, -1])
        pushOffRibbon(topA, r.pts, sgn * (w / 2 + 0.9), 1.7, 0.030, null, 3.2, rings, capsByRi[ri]);
    }
  }

  // --- A2. narrow streets (3-4 m): low kerb strips (Z01) ---
  // The `drive` filter (w >= 4) left these with NO pavement or kerb at all,
  // although index.js draws them as asphalt ribbons: census 2026-12-11 =
  // 431 entries / ~17.5 km across all classes (residential, links, tertiary,
  // secondary, living_street, service). Same kerb-strip pattern as the
  // 6.6-8 m band, narrowed to 1.0 m. They are NOT added to `drive` (junction
  // / zebra / stop-bar semantics unchanged); COR_SELF=-1 → every drive
  // corridor trims their quads, so kerbs stop at crossing mouths exactly like
  // the bands above; end caps by the same rule (another road's endpoint <8 m
  // or a tile border <20 m). Widths <3 m (33 entries, footway-scale) stay
  // untouched, and the deliberate flat worn strips of the 4-6.6 m band
  // (Old Quarter alleys) are unchanged.
  for (const r of roads) {
    const w = r.width || 5;
    if (RENDER_ONLY.has(r.cls) || w < 3 || w >= 4) continue;
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    if (inWater(mid[0], mid[1], rings)) continue;
    const y = roadYOf(r);
    const caps = [];
    for (const ep of [r.pts[0], r.pts[r.pts.length - 1]]) {
      const bx = Math.round(ep[0] / TILE) * TILE, bz = Math.round(ep[1] / TILE) * TILE;
      let hot = Math.abs(ep[0] - bx) < 20 || Math.abs(ep[1] - bz) < 20;
      for (let j = 0; j < drive.length && !hot; j++) {
        const e0 = drive[j].pts[0], e1 = drive[j].pts[drive[j].pts.length - 1];
        hot = Math.hypot(e0[0] - ep[0], e0[1] - ep[1]) < 8 || Math.hypot(e1[0] - ep[0], e1[1] - ep[1]) < 8;
      }
      if (hot) caps.push(ep);
    }
    const cc = caps.length ? caps : null;
    COR_SELF = -1;
    GAP_SELF = roadIx.get(r); // A2 roads ARE in GAP: never cut own kerbs
    for (const sgn of [1, -1]) {
      const off = sgn * (w / 2 + 0.5);
      pushOffRibbon(topA, r.pts, off, 1.0, 0.10, null, 3.2, rings, cc);
      kerbFace(detA, r.pts, off + sgn * 0.5, 0.02, 0.10, sgn, rgb(P.kerbFace), rings, cc,
        { d: 1.0, col: rgb(P.kerbTop, 0.82) }); // MP02 dropped kerb (outer)
      kerbFace(detA, r.pts, off - sgn * 0.5, y, 0.10, -sgn, rgb(P.kerbFace, 0.92), rings, cc,
        { d: 1.2, col: rgb(P.kerbTop, 0.9) }); // MP02 dropped kerb (road side)
    }
  }

  yield 'stC'; // N05fix2
  // --- C. junctions: cluster road endpoints, zebra crossings on wide legs ---
  const juncs = [];
  for (const r of drive) {
    for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) {
      let j = null;
      for (const cand of juncs)
        if (Math.hypot(cand.x - p[0], cand.z - p[1]) < 8) { j = cand; break; }
      if (!j) { j = { x: p[0], z: p[1], legs: [] }; juncs.push(j); }
      if (!j.legs.some((l) => l.r === r)) j.legs.push({ r, p });
    }
  }
  // Z19: ring roads (roundabouts). A leg that belongs to a closed loop of
  // same cls|width roads is circulating carriageway — no zebra/stop-bar
  // across it (the Bưởi ring had bands painted over the circulating way at
  // 7 junctions). Detection: group drive roads by cls|width, join at shared
  // endpoint clusters, Tarjan bridge finding, non-bridge connected component
  // with >=4 edges and <=320 m perimeter is a ring. Census 2026-12-11: 37
  // rings map-wide; painted legs change at 15 junctions only, all true
  // roundabouts (Bưởi trunk ring 273 m + two primary mini-rings); the rest
  // are service/residential loops (w < 7, never painted anyway). Verified
  // 2026-12-11: 939-tile offline sweep — det geometry changes at exactly
  // these 3 tiles (t_-10_-4 -328 v, t_2_-7 -192 v, t_3_-5 -192 v); pave
  // geometry untouched everywhere.
  const ringLegs = new Set();
  {
    const nodeOf = (p) => {
      for (let i = 0; i < juncs.length; i++)
        if (Math.hypot(juncs[i].x - p[0], juncs[i].z - p[1]) < 8) return i;
      return -1;
    };
    const groups = new Map();
    for (const r of drive) {
      const a = nodeOf(r.pts[0]), b = nodeOf(r.pts[r.pts.length - 1]);
      if (a < 0 || b < 0 || a === b) continue;
      const k = r.cls + '|' + (r.width || 5);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ r, a, b });
    }
    for (const g of groups.values()) {
      const adj = new Map(); // node -> [{to, e}]
      for (const ge of g) {
        if (!adj.has(ge.a)) adj.set(ge.a, []);
        if (!adj.has(ge.b)) adj.set(ge.b, []);
        adj.get(ge.a).push({ to: ge.b, e: ge });
        adj.get(ge.b).push({ to: ge.a, e: ge });
      }
      const nodes = [...adj.keys()];
      const nid = new Map(nodes.map((v, ix) => [v, ix]));
      const iadj = nodes.map(() => []);
      for (const [v, es] of adj) for (const e of es) iadj[nid.get(v)].push({ to: nid.get(e.to), e: e.e });
      const n = nodes.length;
      const disc = new Array(n).fill(-1), low = new Array(n).fill(0);
      const isBridge = new Set();
      let timer = 0;
      for (let s = 0; s < n; s++) {
        if (disc[s] >= 0) continue;
        const st = [[s, null, 0]];
        disc[s] = low[s] = timer++;
        while (st.length) {
          const top = st[st.length - 1], v = top[0];
          if (top[2] < iadj[v].length) {
            const { to, e } = iadj[v][top[2]++];
            if (e === top[1]) continue;
            if (disc[to] < 0) { disc[to] = low[to] = timer++; st.push([to, e, 0]); }
            else low[v] = Math.min(low[v], disc[to]);
          } else {
            st.pop();
            if (st.length) {
              const par = st[st.length - 1][0];
              low[par] = Math.min(low[par], low[v]);
              if (low[v] > disc[par]) isBridge.add(top[1]);
            }
          }
        }
      }
      const nonBr = g.filter((ge) => !isBridge.has(ge));
      const nodeEdges = new Map();
      for (const ge of nonBr)
        for (const nd of [ge.a, ge.b]) {
          if (!nodeEdges.has(nd)) nodeEdges.set(nd, []);
          nodeEdges.get(nd).push(ge);
        }
      const seen = new Set();
      for (const start of nonBr) {
        if (seen.has(start)) continue;
        const comp = []; const st = [start]; seen.add(start);
        while (st.length) {
          const ge = st.pop(); comp.push(ge);
          for (const nd of [ge.a, ge.b])
            for (const o of nodeEdges.get(nd) || []) {
              if (seen.has(o)) continue;
              seen.add(o); st.push(o);
            }
        }
        if (comp.length < 4) continue;
        let len = 0;
        for (const ge of comp) {
          const p = ge.r.pts;
          for (let q = 0; q + 1 < p.length; q++)
            len += Math.hypot(p[q + 1][0] - p[q][0], p[q + 1][1] - p[q][1]);
        }
        if (len > 320) continue;
        for (const ge of comp) ringLegs.add(ge.r);
      }
    }
  }
  for (const j of juncs) {
    if (j.legs.length < 2) continue;
    // MP01: one of the 40 biggest junctions map-wide -> full treatment
    const top40 = TOP_JUNCTIONS.some((t) => Math.hypot(t[0] - j.x, t[1] - j.z) < 15);
    if (!top40 && !j.legs.some((l) => (l.r.width || 5) >= W_WALK)) continue; // OQ alleys: no zebras
    // real crossings only: two legs meeting at a clear angle (not collinear
    // split-segment nodes, which would put zebras every ~10 m)
    const dirs = j.legs.map((l) => {
      const nn = l.r.pts.length;
      const p0 = l.r.pts[0], p1 = l.r.pts[nn - 1];
      const far = Math.hypot(p0[0] - j.x, p0[1] - j.z) > Math.hypot(p1[0] - j.x, p1[1] - j.z) ? p0 : p1;
      const LL = Math.hypot(far[0] - j.x, far[1] - j.z) || 1;
      return [(j.x - far[0]) / LL, (j.z - far[1]) / LL];
    });
    let crossing = false;
    for (let i = 0; i < dirs.length && !crossing; i++)
      for (let k = i + 1; k < dirs.length && !crossing; k++)
        if (Math.abs(dirs[i][0] * dirs[k][1] - dirs[i][1] * dirs[k][0]) > 0.42) crossing = true;
    if (!crossing) continue;
    // R01: "big" junction = an arterial leg (w >= 9, the edge-line class)
    // MP01: top-40 junctions count as major (stop bar on every zebra leg)
    const major = top40 || j.legs.some((l) => (l.r.width || 5) >= 9);
    for (const leg of j.legs) {
      const r = leg.r, w = r.width || 5;
      if (w < (top40 ? 6 : 7) || r.pts.length < 2) continue; // MP01: top40 zebras reach w>=6 legs
      if (ringLegs.has(r)) continue; // Z19: circulating ring leg — no bands
      const n = r.pts.length;
      const dA = Math.hypot(r.pts[0][0] - j.x, r.pts[0][1] - j.z);
      const dB = Math.hypot(r.pts[n - 1][0] - j.x, r.pts[n - 1][1] - j.z);
      const touch = dA <= dB ? 0 : n - 1;
      const nxt = r.pts[touch === 0 ? 1 : n - 2];
      let dx = nxt[0] - r.pts[touch][0], dz = nxt[1] - r.pts[touch][1];
      const L = Math.hypot(dx, dz);
      if (L < 1) continue;
      dx /= L; dz /= L;
      const nx = -dz, nz = dx, hs = w / 2 - 0.5;
      const y = roadYOf(r) + 0.008;
      const col = rgb(P.zebra, 0.88 + 0.24 * hash01(key + ':z' + j.x.toFixed(0) + j.z.toFixed(0)));
      for (let k = 0; k < 5; k++) {
        const t = 4.6 + k * 0.95;
        const cx = j.x + dx * t, cz = j.z + dz * t;
        pushQuadV(detA,
          [cx - dx * 0.23 - nx * hs, y, cz - dz * 0.23 - nz * hs],
          [cx + dx * 0.23 - nx * hs, y, cz + dz * 0.23 - nz * hs],
          [cx + dx * 0.23 + nx * hs, y, cz + dz * 0.23 + nz * hs],
          [cx - dx * 0.23 + nx * hs, y, cz - dz * 0.23 + nz * hs], col, [0, 1, 0]);
      }
      // R01: solid stop bar just BEFORE the zebra for the approaching vehicle
      // (right-hand traffic): approach runs -d, so the bar sits at larger t
      // than the crossing and spans centre line -> right kerb of that lane.
      if (major) {
        const fe = touch === 0 ? r.pts[n - 1] : r.pts[0];
        const legLen = Math.hypot(fe[0] - j.x, fe[1] - j.z);
        if (legLen >= 10.5) {
          const tSl = 9.35, ax = 0.225;
          const rx = dz, rz = -dx; // right of travel (-d)
          const cx0 = j.x + dx * tSl, cz0 = j.z + dz * tSl;
          pushQuadV(detA,
            [cx0 - dx * ax, y, cz0 - dz * ax],
            [cx0 + dx * ax, y, cz0 + dz * ax],
            [cx0 + dx * ax + rx * hs, y, cz0 + dz * ax + rz * hs],
            [cx0 - dx * ax + rx * hs, y, cz0 - dz * ax + rz * hs],
            rgb(P.lineW), [0, 1, 0]);
        }
      }
    }
  }

  yield 'stD'; // N05fix2
  // --- D. lane markings: solid yellow / white dashes + edge lines on wide roads ---
  for (const r of drive) {
    const w = r.width || 5;
    if (w < 5.5) continue; // Z07: was 7 — 65% of major-class roads (w 5.5-7) had no markings at all
    const y = roadYOf(r) + 0.008;
    const big = w >= 8;
    if (big) paintLine(detA, r.pts, 0, 0.15, y, rgb(P.lineY), rings, 0, 0, 6);
    else paintLine(detA, r.pts, 0, 0.13, y, rgb(P.lineW), rings, 2.2, 3.6, 6);
    if (w >= 9)
      for (const sgn of [1, -1])
        paintLine(detA, r.pts, sgn * (w / 2 - 0.6), 0.12, y, rgb(P.lineW, 0.85), rings, 0, 0, 6);
    // MP01: lane-count dividers from the OSM lanes tag (fallback w/3.5):
    // white dashes on interior lane boundaries of 4+ lane carriageways
    if (w >= 9) {
      const lanes = r.lanes >= 2 ? r.lanes : Math.round(w / 3.5);
      if (lanes >= 4)
        for (let k = 1; k < lanes; k++) {
          const off = (k * w) / lanes - w / 2;
          if (Math.abs(off) < 0.8 || Math.abs(off) > w / 2 - 1.2) continue;
          paintLine(detA, r.pts, off, 0.12, y, rgb(P.lineW, 0.85), rings, 2.2, 3.6, 6);
        }
    }
  }

  yield 'stE'; // N05fix2
  // --- E. asphalt wear: cold patches, cracks, manholes ---
  for (const r of drive) {
    const w = r.width || 5, y = roadYOf(r) + 0.005;
    const p0 = r.pts[0], p1 = r.pts[r.pts.length - 1];
    if (inWater((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, rings)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const acc = hash01(key + ':ep' + i + ':' + (r.cls || '') + ':' + (r.width || 5));
      if (acc > 0.10) continue; // Z07: was 0.34 — ~8.9k near-black discs map-wide read as holes/broken patches
      const a = r.pts[i], b = r.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 8) continue;
      const t = 0.2 + 0.6 * hash01(key + ':et' + i);
      let dx = b[0] - a[0], dz = b[1] - a[1];
      dx /= L; dz /= L;
      const lat = (hash01(key + ':el' + i) - 0.5) * (w - 2);
      const x = a[0] + dx * L * t - dz * lat, z = a[1] + dz * L * t + dx * lat;
      if (inWater(x, z, rings)) continue;
      // keep the wear disc on the carriageway: lateral offset + radius could
      // otherwise spill the patch onto the sidewalk on narrow streets
      const rr = Math.min(0.5 + hash01(key + ':er' + i) * 0.6, w / 2 - Math.abs(lat) - 0.25); // Z07: was 0.8+1.4 (≤2.2 m)
      if (rr < 0.3) continue;
      pushDisc(detA, x, y, z, rr, 9,
        rgb(hash01(key + ':ec' + i) < 0.5 ? P.patch : P.patch2, 0.9 + 0.2 * acc),
        hash01(key + ':ey' + i) * 3);
      if (acc < 0.025) pushDisc(detA, x + rr * 0.4, y + 0.002, z, 0.34, 8, rgb(P.manhole), 0); // Z07: band rebalanced to acc<=0.10
      if (acc > 0.07) { // thin crack strokes (Z07: was >0.22, shorter)
        const cl = 0.7 + hash01(key + ':ck' + i) * 0.9, ca = hash01(key + ':ca' + i) * Math.PI;
        const kx = Math.cos(ca) * cl / 2, kz = Math.sin(ca) * cl / 2;
        pushQuadV(detA, [x - kx - kz, y + 0.001, z - kz + kx], [x + kx - kz, y + 0.001, z + kz + kx],
          [x + kx + kz, y + 0.001, z + kz - kx], [x - kx + kz, y + 0.001, z - kz - kx],
          rgb(P.crack), [0, 1, 0]);
      }
    }
  }

  // --- E2. MP02 broken-tile patches (lát gạch vỡ) on kerbed walk tops ---
  // Deterministic hash clusters of 2-4 small quads 2 mm above the walk top in
  // worn tints (Z07 palette): displaced/cracked paving tiles like the old
  // Hanoi sidewalks. detA (vertex-coloured) → zero new draw calls. Skipped
  // inside water, drive corridors and GAP mouths so patches never land on a
  // dropped kerb or across a junction.
  for (let ri = 0; ri < drive.length; ri++) {
    const r = drive[ri];
    const w = r.width || 5;
    if (w < W_KERB) continue; // kerbed bands only — OQ flat strips read worn already
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    if (inWater(mid[0], mid[1], rings)) continue;
    const wide = w >= W_WALK;
    const walkW = wide ? Math.min(3.2, Math.max(1.9, w * 0.22)) : 1.1;
    const topY = (wide ? 0.15 : 0.10) + 0.002;
    const stripC = wide ? w / 2 + 0.35 + walkW / 2 : w / 2 + 0.55; // |lateral| strip centre
    COR_SELF = ri; // own corridor must not veto own pavement patches
    GAP_SELF = -1; // every non-drive mouth corridor suppresses patches here
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const h = hash01(key + ':bt' + ri + ':' + i);
      if (h > 0.34) continue;
      const a = r.pts[i], b = r.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 6) continue;
      const t = 0.2 + 0.6 * hash01(key + ':bt2' + ri + ':' + i);
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      const sgn = hash01(key + ':bt3' + ri + ':' + i) < 0.5 ? 1 : -1;
      const nT = 2 + Math.floor(hash01(key + ':bt4' + ri + ':' + i) * 3);
      for (let k = 0; k < nT; k++) {
        const hk = hash01(key + ':btk' + ri + ':' + i + ':' + k);
        const along = (hash01(key + ':bta' + ri + ':' + i + ':' + k) - 0.5) * 1.6;
        const lat = stripC + (hk - 0.5) * (walkW - 0.7);
        const x = a[0] + dx * (L * t + along) - dz * sgn * lat;
        const z = a[1] + dz * (L * t + along) + dx * sgn * lat;
        if (inWater(x, z, rings)) continue;
        if (inCorridor(x, z, dx, dz)) continue;
        if (inGap(x, z, dx, dz)) continue;
        const sz = 0.3 + 0.55 * hash01(key + ':bts' + ri + ':' + i + ':' + k);
        const ry = hk * Math.PI;
        const cs = Math.cos(ry), sn = Math.sin(ry);
        const col = rgb(k % 3 === 0 ? P.crack : k % 3 === 1 ? P.patch2 : P.kerbFace, 0.5 + 0.3 * hk);
        const h2 = sz / 2;
        const q = (lx, lz) => [x + lx * cs + lz * sn, topY, z - lx * sn + lz * cs];
        pushQuadV(detA, q(-h2, -h2), q(h2, -h2), q(h2, h2), q(-h2, h2), col, [0, 1, 0]);
      }
    }
  }
  COR_SELF = -1;

  yield 'stF'; // N05fix2
  // --- F. utility poles + catenary wire bundles (cột điện, dây chằng chịt) ---
  const along = (pts, s) => {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + L >= s) {
        const t = (s - acc) / (L || 1);
        return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
          dx: (b[0] - a[0]) / (L || 1), dz: (b[1] - a[1]) / (L || 1) };
      }
      acc += L;
    }
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: b[0], z: b[1], dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
  };
  const wireSeg = (ax, ay, az, bx, by, bz, sag, n = 5) => {
    let px = ax, py = ay, pz = az;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
      wire.push(px, py, pz, x, y, z);
      px = x; py = y; pz = z;
    }
  };
  // N12: building-vertex grid (20 m cells) for service drops (dây vào nhà) —
  // pole -> nearest facade anchor. Visual only; merges into detA + wire.
  const bGrid = new Map();
  const BCELL = 20;
  for (const b of data.buildings || []) {
    const r = b.ring || [];
    for (let k = 0; k < r.length - 1; k++) {
      const ck = Math.floor(r[k][0] / BCELL) + ',' + Math.floor(r[k][1] / BCELL);
      let a = bGrid.get(ck);
      if (!a) { a = []; bGrid.set(ck, a); }
      a.push({ x: r[k][0], z: r[k][1], h: b.h || 8 });
    }
  }
  const nearFacade = (x, z, rad) => {
    const ci = Math.floor(x / BCELL), cj = Math.floor(z / BCELL);
    const out = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = bGrid.get((ci + di) + ',' + (cj + dj));
      if (!a) continue;
      for (const p of a) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d >= 1.5 && d <= rad) out.push({ x: p.x, z: p.z, h: p.h, d });
      }
    }
    out.sort((u, v) => u.d - v.d);
    return out;
  };
  const alleyC = []; // HF08: narrow-alley pole candidates (built only if tile has wires)
  for (const r of drive) {
    const w = r.width || 5;
    const inOq = Math.hypot(r.pts[0][0] - oq.x, r.pts[0][1] - oq.z) < OQ_R ||
      Math.hypot(r.pts[Math.floor(r.pts.length / 2)][0] - oq.x,
        r.pts[Math.floor(r.pts.length / 2)][1] - oq.z) < OQ_R;
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    const RP = profileAt(mid[0], mid[1]);
    // street profile: power-line density decides whether this road gets poles
    // R04: named OQ-core streets keep poles even when the wires hash skips them
    const oqCore = inOq && Math.hypot(mid[0] - oq.x, mid[1] - oq.z) < OQ_R * 0.65;
    const skip = RP.real
      ? !(hash01(key + ':wp' + mid[0].toFixed(0)) <= RP.street.wires || oqCore)
      : (w < 5 || (!inOq && w < 9));
    if (skip) {
      if (!RP.real && w < W_KERB) alleyC.push({ r, w, inOq }); // HF08 alley candidates
      continue;
    }
    let len = 0;
    for (let i = 0; i < r.pts.length - 1; i++) len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
    const sp = inOq ? POLE_OQ : POLE_MAIN;
    const side = hash01(key + ':ps' + (r.cls || '') + (r.pts[0][0].toFixed(0))) < 0.7 ? 1 : -1;
    const off = side * (w / 2 + 0.7);
    const list = [];
    for (let s = sp * 0.5; s < len; s += sp) {
      const q = along(r.pts, s);
      const px = q.x - q.dz * off, pz = q.z + q.dx * off;
      if (inWater(px, pz, rings)) continue;
      if (inStatePoly(px, pz)) continue; // HF08: no poles inside the state zone
      const ang = Math.atan2(q.dz, q.dx);
      const col = rgb(P.pole), colD = rgb(P.poleDark);
      pushCyl(detA, px, 3.85, pz, 0.15, 0.105, 7.5, 6, col, ang);
      pushBox(detA, px, 6.5, pz, 0.10, 0.10, 1.7, colD, ang);
      for (const lo of [-0.62, 0, 0.62])
        pushCyl(detA, px - q.dz * lo, 6.62, pz + q.dx * lo, 0.05, 0.04, 0.16, 5, rgb(P.insul), 0);
      if (inOq) {
        // R04: lower comm crossarm + insulators for the drooping pair at y 5.55
        pushBox(detA, px, 5.55, pz, 0.08, 0.08, 1.5, rgb(P.arm), ang);
        for (const lo of [-0.35, 0.35])
          pushCyl(detA, px - q.dz * lo, 5.63, pz + q.dx * lo, 0.04, 0.032, 0.13, 5, rgb(P.insul), 0);
        if (hash01(key + ':tx' + s.toFixed(0)) < 0.3) { // transformer can on the kerb side
          const tx = px - q.dz * 0.55, tz = pz + q.dx * 0.55;
          pushCyl(detA, tx, 4.35, tz, 0.2, 0.2, 0.5, 8, rgb(P.poleDark), 0);
          pushBox(detA, (px + tx) / 2, 4.35, (pz + tz) / 2, 0.55, 0.06, 0.06, rgb(P.arm), ang);
        }
        // N12: MV cabinet (tủ điện) at the pole base, kerb side, grey steel
        if (hash01(key + ':cab' + s.toFixed(0)) < 0.18) {
          const kx = px - q.dz * 0.52, kz = pz + q.dx * 0.52;
          pushBox(detA, kx, 0.52, kz, 0.55, 0.95, 0.34, rgb(P.cab), ang);
          pushBox(detA, kx, 1.02, kz, 0.6, 0.05, 0.38, rgb(P.poleDark), ang); // rain lid
        }
      }
      // N12: service drop bundle (dây điện vào nhà) — 1-3 sagging strands from
      // the crossarm tip to the nearest facade + a junction box on the wall
      if (inOq && hash01(key + ':sd' + s.toFixed(1)) < 0.6) {
        const cand = nearFacade(px, pz, 10);
        if (cand.length) {
          const f = cand[hash01(key + ':sf' + s.toFixed(1)) < 0.72 ? 0 : Math.min(2, cand.length - 1)];
          const fy = Math.min(5.6, Math.max(3.0, f.h * 0.5));
          const strands = 1 + (hash01(key + ':sn' + s.toFixed(1)) < 0.55 ? 1 : 0) +
            (hash01(key + ':sn2' + s.toFixed(1)) < 0.25 ? 1 : 0);
          const lo = hash01(key + ':sg' + s.toFixed(1)) < 0.5 ? -0.62 : 0.62;
          for (let k = 0; k < strands; k++) {
            const jit = (k - (strands - 1) / 2) * 0.14;
            const dx2 = f.x + jit * (f.z - pz) / (f.d || 1), dz2 = f.z - jit * (f.x - px) / (f.d || 1);
            wireSeg(px + (-q.dz) * (lo + jit * 0.4), 6.3, pz + q.dx * (lo + jit * 0.4),
              dx2, fy, dz2, 0.1 + 0.22 * hash01(key + ':sdg' + s.toFixed(1) + k), 4);
          }
          pushBox(detA, f.x, fy, f.z, 0.2, 0.26, 0.12, rgb(P.jbox),
            Math.atan2(f.z - pz, f.x - px));
        }
      }
      list.push({ x: px, z: pz, ang, nx: -q.dz, nz: q.dx });
    }
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (const j of [i + 1]) {
        const b = list[j];
        if (!b) continue;
        const gap = Math.hypot(b.x - a.x, b.z - a.z);
        if (gap > 55) continue;
        const sag = gap * (inOq ? 0.035 : 0.025);
        if (inOq) {
          // R04: 5-strand phase bundle, per-strand sag jitter + slack comms strand
          for (const lo of [-0.95, -0.48, 0, 0.48, 0.95]) {
            const sj = 0.85 + 0.4 * hash01(key + ':bs' + lo + i);
            wireSeg(a.x + a.nx * lo, 6.42, a.z + a.nz * lo, b.x + b.nx * lo, 6.42, b.z + b.nz * lo, sag * sj);
          }
          if (hash01(key + ':sl' + i) < 0.4) { // slack comms strand, heavy sag
            const lo = hash01(key + ':sc' + i) < 0.5 ? -1.25 : 1.25;
            wireSeg(a.x + a.nx * lo, 6.1, a.z + a.nz * lo, b.x + b.nx * lo, 6.1, b.z + b.nz * lo, sag * 1.6);
          }
          // R04: lower comm pair (y 5.55) strung on the new crossarm
          for (const lo of [-0.35, 0.35])
            wireSeg(a.x + a.nx * lo, 5.55, a.z + a.nz * lo, b.x + b.nx * lo, 5.55, b.z + b.nz * lo, gap * 0.075);
        } else {
          for (const lo of [-0.62, 0, 0.62]) {
            wireSeg(a.x + a.nx * lo, 6.42, a.z + a.nz * lo, b.x + b.nx * lo, 6.42, b.z + b.nz * lo, sag);
          }
        }
        if (inOq && hash01(key + ':tw' + i + (r.cls || '')) < 0.55) { // the tangle
          for (let k = 0; k < 2; k++) {
            const h1 = hash01(key + ':t1' + i + k), h2 = hash01(key + ':t2' + i + k);
            const lo = -0.9 + h1 * 1.8, drop = 0.2 + h2 * 1.0;
            wireSeg(a.x + a.nx * lo, 6.42 - drop, a.z + a.nz * lo,
              b.x + b.nx * lo, 6.42 - drop, b.z + b.nz * lo, gap * (0.03 + 0.03 * h2));
          }
        }
        if (inOq && i + 2 < list.length && hash01(key + ':dg' + i) < 0.25) { // diagonal drop
          const b = list[i + 2];
          if (Math.hypot(b.x - a.x, b.z - a.z) < 60)
            wireSeg(a.x - a.nx * 0.62, 6.30, a.z - a.nz * 0.62, b.x + b.nx * 0.62, 6.42, b.z + b.nz * 0.62, gap * 0.05);
        }
        if (inOq && i + 2 < list.length && hash01(key + ':wb' + i) < 0.35) { // R04 crossing web span
          const b2 = list[i + 2];
          const g2 = Math.hypot(b2.x - a.x, b2.z - a.z);
          if (g2 < 60)
            wireSeg(a.x + a.nx * 0.2, 6.0, a.z + a.nz * 0.2, b2.x - b2.nx * 0.2, 6.0, b2.z - b2.nz * 0.2, g2 * 0.05);
        }
      }
    }
  }

  // --- HF08: tangled poles + drooping wires along narrow alleys (ngõ) ---
  // Poles merge into the tile's existing detA, wires into the tile's existing
  // wire[] bundle; the whole pass is gated on wire.length > 0 so an alley-only
  // tile never gains its first LineSegments mesh (+0 draw calls, same precedent
  // as the F3 kerb pass). Per pole: nothing in the state zone, nothing in water.
  const hf08Alley = ({ r, w, inOq }) => {
    if (hash01(key + ':ah' + r.pts[0][0].toFixed(0)) > 0.8) return; // ~80% of alleys
    const side = hash01(key + ':as' + r.pts[0][1].toFixed(0)) < 0.5 ? 1 : -1;
    const off = side * (w / 2 + 0.45);
    let len = 0;
    for (let i = 0; i < r.pts.length - 1; i++) len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
    const list = [];
    for (let s = POLE_ALLEY * 0.5; s < len; s += POLE_ALLEY) {
      const q = along(r.pts, s);
      const px = q.x - q.dz * off, pz = q.z + q.dx * off;
      if (inWater(px, pz, rings)) continue;
      if (inStatePoly(px, pz)) continue; // HF08: the state zone stays clean
      const ang = Math.atan2(q.dz, q.dx);
      pushCyl(detA, px, 3.2, pz, 0.12, 0.1, 6.4, 6, rgb(P.pole), ang);
      pushBox(detA, px, 5.85, pz, 0.07, 0.07, 1.2, rgb(P.poleDark), ang); // crossarm
      for (const lo of [-0.42, 0.42])
        pushCyl(detA, px - q.dz * lo, 5.96, pz + q.dx * lo, 0.04, 0.03, 0.12, 5, rgb(P.insul), 0);
      if (hash01(key + ':ac' + s.toFixed(0)) < 0.22) { // MV cabinet (tủ điện) at the foot
        const kx = px - q.dz * 0.5, kz = pz + q.dx * 0.5;
        pushBox(detA, kx, 0.55, kz, 0.46, 0.85, 0.3, rgb(P.cab), ang);
        pushBox(detA, kx, 1.02, kz, 0.52, 0.05, 0.34, rgb(P.poleDark), ang);
      }
      if (hash01(key + ':asd' + s.toFixed(0)) < 0.6) { // service drops — the alley web
        const cand = nearFacade(px, pz, 8);
        if (cand.length) {
          const f = cand[hash01(key + ':asf' + s.toFixed(0)) < 0.75 ? 0 : Math.min(1, cand.length - 1)];
          const fy = Math.min(5.2, Math.max(2.6, f.h * 0.5));
          const n = 1 + (hash01(key + ':asn' + s.toFixed(0)) < 0.5 ? 1 : 0);
          for (let k = 0; k < n; k++) { // tips across both crossarm ends -> wires cross the alley
            const tip = n === 1 ? (hash01(key + ':asq' + s.toFixed(0)) < 0.5 ? -0.42 : 0.42)
              : -0.42 + (0.84 * k) / (n - 1);
            wireSeg(px - q.dz * tip, 5.8, pz + q.dx * tip, f.x, fy, f.z,
              0.15 + 0.3 * hash01(key + ':asg' + s.toFixed(0) + k), 4);
          }
          pushBox(detA, f.x, fy, f.z, 0.2, 0.26, 0.12, rgb(P.jbox), Math.atan2(f.z - pz, f.x - px));
        }
      }
      list.push({ x: px, z: pz, nx: -q.dz, nz: q.dx });
    }
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = list[i + 1];
      if (!b) continue;
      const gap = Math.hypot(b.x - a.x, b.z - a.z);
      if (gap > 45) continue;
      const sag = gap * (inOq ? 0.055 : 0.04);
      for (const lo of [-0.42, 0, 0.42]) // 3-strand phase bundle, deep sag
        wireSeg(a.x + a.nx * lo, 5.9, a.z + a.nz * lo, b.x + b.nx * lo, 5.9, b.z + b.nz * lo, sag);
      if (hash01(key + ':at' + i) < 0.6) // the tangle: drooping slack strands off-axis
        for (let k = 0; k < 2; k++) {
          const h1 = hash01(key + ':a1' + i + k), h2 = hash01(key + ':a2' + i + k);
          const lo = -0.7 + h1 * 1.4, drop = 0.3 + h2 * 1.1;
          wireSeg(a.x + a.nx * lo, 5.9 - drop, a.z + a.nz * lo, b.x + b.nx * lo, 5.9 - drop, b.z + b.nz * lo,
            gap * (0.06 + 0.05 * h2));
        }
      if (hash01(key + ':acm' + i) < 0.35) // slack comm pair crossing under the phases
        wireSeg(a.x - a.nx * 0.55, 5.35, a.z - a.nz * 0.55, b.x - b.nx * 0.55, 5.35, b.z - b.nz * 0.55,
          gap * 0.09);
    }
  };
  if (wire.length) for (const c of alleyC) hf08Alley(c); // +0 draw calls gate

  yield 'stF2'; // N05fix2
  // --- F2. alley/ngõ samples (ngo.js; merges into detA — zero extra draw calls) ---
  decorateNgo(THREE, data, key, detA);
  // PY09: ngo/ngach mouth gates matched to OSM footways. MP13 arg-shift: the
  // `data` param here is the KEY STRING on the live tileGen path, so gates read
  // the real tile JSON from liveData (same pattern as section G below). Merges
  // into detA; only dense-mouth tiles place gates -> <=6 detMesh draws (WAVE 29
  // +6 budget), see MIN_TILE_MOUTHS in ngo_gates.js.
  decorateNgoGates(liveData || data, key, detA);

  // --- F3. N11 alley kerbs: low grey-stone edge on both sides of every narrow
  // lane (w < W_KERB). Pushed HERE — after wear/marks/poles/ngo have filled detA
  // — and GATED on detA already having content, so kerbs only ever merge into a
  // detMesh the tile would draw anyway: ZERO new draw calls (WAVE 10). A tile
  // with no detail at all (rare) stays kerb-less rather than gain a mesh. The
  // road-side face bridges the carriageway→strip step (rises 2.2 cm above y);
  // the facade-side face is a ~3 cm edge step. Strip height stays 0.030 (decor
  // narrow-y coupling). Mirrors the W_KERB kerbFace pair above, same COR_SELF/rings.
  if (detA.idx.length) {
    for (let ri = 0; ri < drive.length; ri++) {
      const r = drive[ri];
      const w = r.width || 5;
      if (w >= W_KERB) continue; // alleys only
      const mid = r.pts[Math.floor(r.pts.length / 2)];
      if (inWater(mid[0], mid[1], rings)) continue;
      const y = roadYOf(r);
      COR_SELF = ri;
      GAP_SELF = -1; // tiny 2-5 cm N11 steps: mouth cuts only, no ramp quads
      for (const sgn of [1, -1]) {
        kerbFace(detA, r.pts, sgn * (w / 2 + 1.75), 0.015, 0.062, sgn, rgb(P.kerbFace, 0.92), rings, capsByRi[ri]);
        kerbFace(detA, r.pts, sgn * (w / 2 + 0.05), 0.012, y + 0.022, -sgn, rgb(P.kerbFace), rings, capsByRi[ri]);
      }
    }
    COR_SELF = -1;
  }

  yield 'stG'; // N05fix2
  // --- G. furniture anchors (sampled along kerbs; rebuilt near player) ---
  const newAnchors = [];
  // MP13: section G runs on the liveKit/liveData extras (see kit.tileGen above)
  // so anchor sampling works despite the base arg-shift; every other section
  // keeps the dead shifted args untouched.
  const gKit = liveKit || kit;
  const gData = liveData || {};
  const gRoads = gData.roads || [];
  const gRings = (gData.water || []).concat(gKit.lmRings || []);
  const gPois = gKit.pois || {};
  const gOq = gPois.oqCenter || oq;
  // OQ lanes mapped 3.3 m wide (north Tạ Hiện, Hàng Giầy) are full of stools too.
  // N11: service alleys >= 4 m join as well — they carry motorbike rows only (svc).
  for (const r of gRoads.filter((q) => !RENDER_ONLY.has(q.cls) && (q.cls !== 'service' || (q.width || 5) >= 4) && (q.width || 5) >= 3)) {
    const w = r.width || 5;
    if (w < 3) continue; // Tạ Hiện / Hàng Giầy are 4-4.5 m and the busiest pavements
    const svc = r.cls === 'service';
    const inOq = Math.hypot(r.pts[0][0] - gOq.x, r.pts[0][1] - gOq.z) < OQ_R ||
      Math.hypot(r.pts[Math.floor(r.pts.length / 2)][0] - gOq.x,
        r.pts[Math.floor(r.pts.length / 2)][1] - gOq.z) < OQ_R;
    let len = 0;
    for (let i = 0; i < r.pts.length - 1; i++) len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
    for (let s = 4; s < len; s += svc ? 10 : (inOq ? 6 : 10)) {
      const q = along(r.pts, s);
      const h = hash01(key + ':a' + s.toFixed(0) + (r.cls || '') + (r.pts[0][0].toFixed(0)));
      if (h > (svc ? 0.5 : (inOq ? 0.9 : w >= W_WALK ? 0.78 : 0.66))) continue; // Z09 denser on arterials; N11 svc sparser
      const side = h < (inOq ? 0.45 : 0.33) ? 1 : -1;
      // Z09: keep sidewalk life out of the water — drop anchors whose kerb-edge
      // point, or the outer 2.7 m of the pavement band, falls in a lake/river
      // ring (walk ribbons already skip water; the anchors did not)
      const ex = q.x - q.dz * side * (w / 2), ez = q.z + q.dx * side * (w / 2);
      if (inWater(ex, ez, gRings) ||
        inWater(ex - q.dz * side * 2.7, ez + q.dx * side * 2.7, gRings)) continue;
      newAnchors.push({
        x: ex, z: ez,
        ang: Math.atan2(q.dz, q.dx), w, side, oq: inOq, svc, spot: null,
        mo: gKit.nearMouth(ex, ez), // MP13: alley-mouth anchors carry no bike rows
        id: key + ':' + s.toFixed(0) + ':' + side, tk: key,
      });
    }
  }
  const spots = [];
  for (const sp of gPois.stoolSpots || []) spots.push({ x: sp.x, z: sp.z, spot: 'stool' });
  for (const sp of gPois.marketSpots || []) spots.push({ x: sp.x, z: sp.z, spot: 'market' });
  for (const sp of spots)
    newAnchors.push({ x: sp.x, z: sp.z, ang: hash01('s' + sp.x + sp.z) * 6.28, w: 0, side: 0, oq: false,
      spot: sp.spot, mo: false, id: 'sp:' + sp.x.toFixed(0) + sp.z.toFixed(0), tk: key });

  // register anchors in kit (grid for spatial queries + per-tile list for release)
  if (newAnchors.length && gKit.addAnchor) {
    if (gKit.byTile) gKit.byTile.set(key, newAnchors);
    for (const a of newAnchors) gKit.addAnchor(a);
  }

  yield 'stH'; // N05fix2
  // --- H. assembly: ≤3 new meshes per tile ---
  COR = null; COR_SELF = -1; GAP = null; GAP_SELF = -1;
  const out = [];
  const walkMesh = meshFromArr(THREE, topA, mats.pave);
  if (walkMesh) { walkMesh.renderOrder = 1; out.push(walkMesh); }
  // PY09: detMat must come from the REAL kit — on the shifted tileGen path the
  // `kit` param holds tile data (no detMat -> undefined -> white default material,
  // vertexColors ignored). gKit = liveKit || kit, so the sync decorateTile path
  // (5-arg call, real kit in `kit`) is unchanged. No-op for tiles without detA
  // content: meshFromArr returns null before touching the material.
  const detMesh = meshFromArr(THREE, detA, gKit.detMat);
  if (detMesh) out.push(detMesh);
  if (wire.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    g.computeBoundingSphere();
    const ls = new THREE.LineSegments(g, kit.wireMat);
    ls.userData.noCast = true;
    out.push(ls);
  }
  return out;
}

// N05fix2: sync drain wrapper — identical output, kit.tile API unchanged.
function decorateTile(THREE, mats, kit, data, key) {
  const it = decorateTileGen(THREE, mats, kit, data, key);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// ---------- furniture geometry (merged; ground at y=0, faces +X) ----------
function furnitureGeos(THREE) {
  const nonIdx = (g) => (g.index ? g.toNonIndexed() : g);
  const tint = (g, hex, v = 1) => {
    const c = rgb(hex, v), n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[3 * i] = c[0]; col[3 * i + 1] = c[1]; col[3 * i + 2] = c[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry);
    if (x || y || z) g.translate(x, y, z);
    return g;
  };
  const B = (w, h, d) => nonIdx(new THREE.BoxGeometry(w, h, d));
  const C = (rt, rb, h, s = 8) => nonIdx(new THREE.CylinderGeometry(rt, rb, h, s));
  const K = (r, s = 10) => nonIdx(new THREE.ConeGeometry(r, 0.1, s));
  const I = (r) => nonIdx(new THREE.IcosahedronGeometry(r, 0));
  const MX = Math.PI / 2;

  const scooter = parkedScooter(THREE);

  // ghế nhựa — all light so instanceColor (đỏ/xanh/vàng) tints it
  const stool = mergeGeometries([
    tint(put(C(0.185, 0.17, 0.045, 10), 0, 0.44), 0xe8e4da),
    tint(put(C(0.15, 0.175, 0.07, 10), 0, 0.385), 0xdcd8ce),
    tint(put(B(0.03, 0.4, 0.03), 0.12, 0.2, 0.12, 0.12, 0, -0.14), 0xe8e4da),
    tint(put(B(0.03, 0.4, 0.03), -0.12, 0.2, 0.12, 0.12, 0, 0.14), 0xe8e4da),
    tint(put(B(0.03, 0.4, 0.03), 0.12, 0.2, -0.12, -0.12, 0, -0.14), 0xe8e4da),
    tint(put(B(0.03, 0.4, 0.03), -0.12, 0.2, -0.12, -0.12, 0, 0.14), 0xe8e4da),
  ], false);

  // bàn trà đá — low table with teapot + 2 glasses
  const table = mergeGeometries([
    tint(put(C(0.42, 0.42, 0.04, 12), 0, 0.45), 0xdad6c8),
    tint(put(B(0.04, 0.43, 0.04), 0.26, 0.215, 0.26), 0x9a968a),
    tint(put(B(0.04, 0.43, 0.04), -0.26, 0.215, 0.26), 0x9a968a),
    tint(put(B(0.04, 0.43, 0.04), 0.26, 0.215, -0.26), 0x9a968a),
    tint(put(B(0.04, 0.43, 0.04), -0.26, 0.215, -0.26), 0x9a968a),
    tint(put(C(0.055, 0.07, 0.09, 8), 0.08, 0.52, 0.04), 0x7a5c3e),   // teapot
    tint(put(C(0.012, 0.012, 0.08, 5), 0.15, 0.54, 0.04, 0, 0, 1.1), 0x7a5c3e),
    tint(put(C(0.028, 0.022, 0.07, 6), -0.14, 0.51, 0.1), 0xbfd8c8),  // glass
    tint(put(C(0.028, 0.022, 0.07, 6), 0.1, 0.51, -0.14), 0xbfd8c8),
  ], false);

  // cây xanh trong chậu
  const plant = mergeGeometries([
    tint(put(C(0.16, 0.21, 0.26, 9), 0, 0.13), 0xa85f38),
    tint(put(C(0.235, 0.235, 0.05, 9), 0, 0.285), 0x9a5530),
    tint(put(C(0.185, 0.185, 0.02, 9), 0, 0.3), 0x4a3a28),
    tint(put(C(0.03, 0.04, 0.22, 5), 0, 0.4), 0x6b4f32),
    tint(put(I(0.2), 0, 0.62), 0x4c8a3f),
    tint(put(I(0.16), 0.14, 0.5, 0.09), 0x3f7a35),
    tint(put(I(0.15), -0.12, 0.53, -0.1), 0x57964a),
  ], false);

  // gánh hàng rong — shoulder pole, 2 wicker baskets, nón lá
  const gan = mergeGeometries([
    tint(put(C(0.026, 0.022, 2.3, 6), 0, 1.42, 0, 0, 0, MX), 0xb89a5a),
    tint(put(C(0.012, 0.012, 0.3, 4), 0.78, 1.27), 0x8a6f42),
    tint(put(C(0.012, 0.012, 0.3, 4), -0.78, 1.27), 0x8a6f42),
    tint(put(C(0.3, 0.23, 0.26, 10), 0.78, 0.99), 0x9a7a48),
    tint(put(C(0.315, 0.315, 0.03, 10), 0.78, 1.12), 0x8a6a3c),
    tint(put(C(0.3, 0.23, 0.26, 10), -0.78, 0.99), 0x9a7a48),
    tint(put(C(0.315, 0.315, 0.03, 10), -0.78, 1.12), 0x8a6a3c),
    tint(put(I(0.06), 0.72, 1.15, 0.07), 0xd97b2f),
    tint(put(I(0.055), 0.85, 1.14, -0.05), 0x6f9a3c),
    tint(put(I(0.05), -0.74, 1.15, -0.08), 0xc8453a),
    tint(put(I(0.055), -0.85, 1.14, 0.06), 0xe0c04a),
    tint(put(K(0.22), 0.3, 1.3, 0.1, MX, 0, 0.2), 0xd8c078),          // nón lá
  ], false);

  // xe hàng (ô đỏ) — street food cart
  const cart = mergeGeometries([
    tint(put(B(1.1, 0.5, 0.6), 0, 0.78), 0xc8ccd0),
    tint(put(B(1.16, 0.1, 0.66), 0, 0.48), 0x8a8d92),
    tint(put(B(0.08, 0.42, 0.08), -0.35, 0.24), 0x5a5e66),
    tint(put(C(0.33, 0.33, 0.06, 10), -0.15, 0.33, 0.34, MX), 0x2a2d31),
    tint(put(C(0.33, 0.33, 0.06, 10), -0.15, 0.33, -0.34, MX), 0x2a2d31),
    tint(put(C(0.025, 0.025, 0.75, 6), 0.72, 0.82, 0, 0, 0, 1.15), 0x5a5e66),
    tint(put(C(0.02, 0.02, 1.5, 6), -0.15, 1.75), 0x8a8d92),
    tint(put(nonIdx(new THREE.ConeGeometry(0.85, 0.3, 8)), -0.15, 2.42), 0xc8453a),
  ], false);

  // giá dựng biển — A-frame sign stand
  const stand = mergeGeometries([
    tint(put(B(0.035, 0.9, 0.035), 0.34, 0.43, 0.14, 0.3, 0, 0), 0x3a3d42),
    tint(put(B(0.035, 0.9, 0.035), -0.34, 0.43, 0.14, 0.3, 0, 0), 0x3a3d42),
    tint(put(B(0.035, 0.9, 0.035), 0.34, 0.43, -0.14, -0.3, 0, 0), 0x3a3d42),
    tint(put(B(0.035, 0.9, 0.035), -0.34, 0.43, -0.14, -0.3, 0, 0), 0x3a3d42),
    tint(put(B(0.75, 0.05, 0.05), 0, 0.86), 0x3a3d42),
    tint(put(B(0.7, 0.04, 0.04), 0, 0.3), 0x3a3d42),
  ], false);

  // người: standing / sitting figures, shirt takes the instance colour; `hat` = nón lá
  const person = (sit, hat) => {
    const skin = 0xc08a66, hair = 0x17120f, pants = 0x2c3038, d = sit ? -0.4 : 0;
    const p = [
      tint(put(C(0.17, 0.13, 0.5, 7), 0, 1.16 + d), 0xffffff),                     // shirt
      tint(put(C(0.045, 0.04, 0.5, 5), 0.02, 1.14 + d, 0.22, 0.2), 0xffffff),      // sleeves
      tint(put(C(0.045, 0.04, 0.5, 5), 0.02, 1.14 + d, -0.22, -0.2), 0xffffff),
      tint(put(new THREE.IcosahedronGeometry(0.115, 1), 0.01, 1.57 + d), skin),
      tint(put(nonIdx(new THREE.SphereGeometry(0.125, 7, 4, 0, 6.283, 0, 1.7)), -0.02, 1.59 + d), hair),
    ];
    for (const z of [0.085, -0.085]) {
      if (sit) p.push(tint(put(C(0.07, 0.07, 0.42, 5), 0.2, 0.5, z, 0, 0, MX), pants), tint(put(C(0.06, 0.05, 0.48, 5), 0.4, 0.25, z), pants));
      else p.push(tint(put(C(0.08, 0.06, 0.92, 5), z > 0 ? 0.05 : -0.05, 0.46, z), pants));
    }
    if (hat) p.push(tint(put(nonIdx(new THREE.ConeGeometry(0.27, 0.2, 10, 1, true)), 0, 1.72 + d), 0xd9c48f));
    return mergeGeometries(p.map(nonIdx), false);
  };
  return { stander: person(false, false), sitter: person(true, false), vendor: person(false, true),
    scooter, stool, table, plant, gan, cart, stand,
    signBoard: new THREE.PlaneGeometry(0.96, 0.3) };
}

// ---------- kit: static per-tile decor + dynamic sidewalk life ----------
// LF16: bỏ 0x6d5590 (tím) — hàng xe máy dựng ven đường không có xe tím;
// cụm tím ở góc trái ảnh scout là hàng mp13-scooter trúng bucket tím này.
const SCOOT_COLORS = [0xb5453c, 0x3d6a96, 0x4a8a58, 0xc99a3e, 0x5a6068, 0xd8d4ca, 0x9aa0a6];
const STOOL_COLORS = [0xc8453a, 0x2f6ea5, 0xd9b23e];
const SIGN_TYPES = [0, 1, 2, 5]; // Phở Bò / Bún Chả / Cà Phê / Trà Đá

export function makeStreetKit(THREE, mats, TX, opts = {}) {
  const lowfx = !!opts.lowfx;
  const lifeR = lowfx ? 110 : LIFE_R;
  const cap = (n) => Math.max(1, Math.round(n * (lowfx ? 0.55 : 1)));
  const life = new THREE.Group();
  life.name = 'street-life';

  const kit = {
    pois: opts.pois || {},
    byTile: new Map(),   // tile key -> anchor[]
    grid: new Map(),     // "cx,cz" (LIFE_CELL metres) -> anchor[]
    lastCX: 1e9, lastCZ: 1e9, lastT: -99,
  };
  // B1: landmark footprint rings from index.js (lmAllRings) — decorateTile
  // concats them onto the water rings so kerbs/sidewalks/markings gap the
  // same way under landmarks (inWater membership tests; visual only)
  kit.lmRings = (opts.lmRings || []).map((ring) => ({ ring }));
  // MP13 — alley-mouth mask: index.js hands over the road-graph junction nodes
  // where a narrow alley (w < 6.6 m) meets another road. 8 m grid, 4 m query
  // radius; parked-motorbike rows keep clear of them (spec: "none in front of
  // alley mouths"). Visual-only mask, no collider/hash changes.
  const mouthGrid = new Map();
  for (const m of opts.mouths || []) {
    const k = Math.floor(m[0] / 8) + ',' + Math.floor(m[1] / 8);
    let a = mouthGrid.get(k);
    if (!a) mouthGrid.set(k, (a = []));
    a.push(m[0], m[1]);
  }
  kit.nearMouth = (x, z) => {
    const cx = Math.floor(x / 8), cz = Math.floor(z / 8);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const a = mouthGrid.get(i + ',' + j);
      if (!a) continue;
      for (let t = 0; t < a.length; t += 2) {
        const dx = a[t] - x, dz = a[t + 1] - z;
        if (dx * dx + dz * dz < 16) return true;
      }
    }
    return false;
  };
  const cellOf = (x, z) => Math.floor(x / LIFE_CELL) + ',' + Math.floor(z / LIFE_CELL);
  kit.addAnchor = (a) => {
    const k = cellOf(a.x, a.z);
    let cell = kit.grid.get(k);
    if (!cell) { cell = []; kit.grid.set(k, cell); }
    cell.push(a);
  };
  kit.release = (key) => {
    const list = kit.byTile.get(key);
    if (!list) return;
    for (const a of list) {
      const k = cellOf(a.x, a.z);
      const cell = kit.grid.get(k);
      if (cell) {
        const i = cell.indexOf(a);
        if (i >= 0) cell.splice(i, 1);
        if (!cell.length) kit.grid.delete(k);
      }
    }
    kit.byTile.delete(key);
  };
  kit.tile = (three, m, data, key) => decorateTile(three, m, kit, data, key);
  // MP13 — scoped fix for BASE-BUG-N05FIX2-TILEGEN (MP01 finding, play-v7
  // pristine :1106): the 4-arg call shifts decorateTileGen(THREE, mats, kit,
  // data, key) so kit<-tileData, data<-key string, key<-undefined; section G
  // then sees roads=[] => zero anchors => zero street life (stools, signs,
  // scooters — everything dynamic). The extra liveKit/liveData args restore
  // section G ONLY (anchor sampling + registration); the rest of the generator
  // stays on its dead shifted args, so NO static tile geometry is revived —
  // full revival (+5-9k detTris/tile, +1 detMat draw/tile) is its own task
  // pending the lead ruling and would blow the WAVE 17 +5-draw budget.
  kit.tileGen = (three, m, data, key) => decorateTileGen(three, m, data, key, key, kit, data);

  kit.detMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide,
  });
  kit.wireMat = new THREE.LineBasicMaterial({ color: P.wire });

  const G = furnitureGeos(THREE);
  const lifeMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide,
  });
  const mkInst = (geo, mat, n, tinted) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.count = 0; im.visible = false; im.frustumCulled = false;
    im.castShadow = false; im.receiveShadow = false;
    im.userData.noCast = true;
    if (tinted) im.setColorAt(0, new THREE.Color(1, 1, 1)); // force instanceColor buffer
    life.add(im);
    return im;
  };
  const inst = {
    scooter: mkInst(G.scooter, lifeMat, cap(130), true),
    stool: mkInst(G.stool, lifeMat, cap(170), true),
    stander: mkInst(G.stander, lifeMat, cap(110), true),
    sitter: mkInst(G.sitter, lifeMat, cap(90), true),
    vendor: mkInst(G.vendor, lifeMat, cap(30), true),
    table: mkInst(G.table, lifeMat, cap(46), false),
    plant: mkInst(G.plant, lifeMat, cap(70), false),
    gan: mkInst(G.gan, lifeMat, cap(14), false),
    cart: mkInst(G.cart, lifeMat, cap(12), false),
    stand: mkInst(G.stand, lifeMat, cap(26), false),
  };
  inst.sign = SIGN_TYPES.map((i) => mkInst(G.signBoard,
    new THREE.MeshStandardMaterial({ map: TX.sign(i), side: THREE.DoubleSide, roughness: 0.7, metalness: 0 }),
    cap(9), false));
  inst.scooter.name = 'mp13-scooter'; // MP13 gate finds the row IM by name
  kit.life = life;

  // --- dynamic life: instanced dressing rebuilt around the player ---
  const dummy = new THREE.Object3D();
  const flush = (im, items) => {
    im.count = Math.min(items.length, im.instanceMatrix.count);
    im.visible = im.count > 0;
    for (let i = 0; i < im.count; i++) {
      im.setMatrixAt(i, items[i].m);
      if (im.instanceColor) im.setColorAt(i, new THREE.Color(items[i].c === null ? 0xffffff : items[i].c));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  const put = (arr, x, y, z, ry, cHex, rx = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    arr.push({ m: dummy.matrix.clone(), c: cHex === undefined ? null : cHex });
  };
  const pick = (list, h) => list[Math.floor(h * list.length) % list.length];

  function rebuild(cx, cz, t) {
    kit.lastCX = cx; kit.lastCZ = cz; kit.lastT = t;
    const mp13 = { rows: 0, bikes: 0, mouth: 0, band: 0 }; // MP13 gate stats
    const R2 = lifeR * lifeR;
    const cand = [];
    const cr = Math.ceil(lifeR / LIFE_CELL);
    const gx = Math.floor(cx / LIFE_CELL), gz = Math.floor(cz / LIFE_CELL);
    for (let ix = gx - cr; ix <= gx + cr; ix++)
      for (let iz = gz - cr; iz <= gz + cr; iz++) {
        const cell = kit.grid.get(ix + ',' + iz);
        if (!cell) continue;
        for (const an of cell) {
          const dx = an.x - cx, dz = an.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 <= R2) cand.push({ an, d2 });
        }
      }
    cand.sort((u, v) => u.d2 - v.d2);

    const lists = { stander: [], sitter: [], vendor: [], scooter: [], stool: [], table: [], plant: [], gan: [], cart: [], stand: [], sign: [[], [], [], []] };
    const occ = [];
    const free = (x, z, r) => {
      for (const o of occ) { const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz < r * r) return false; }
      return true;
    };
    const take = (x, z, r) => { if (!free(x, z, r)) return false; occ.push({ x, z }); return true; };

    mp13.cand = cand.length; mp13.grid = kit.grid.size; // MP13 diag
    for (const { an } of cand) {
      if (occ.length > 520) break;
      const h = hash01(an.id);
      const a = an.ang, fx = Math.cos(a), fz = Math.sin(a);
      const sgn = an.side || (h < 0.5 ? 1 : -1);
      const nx = -fz * sgn, nz = fx * sgn; // outward lateral
      const y = an.w >= W_WALK ? 0.15 : (an.w >= W_KERB ? 0.10 : 0.03);
      // Narrow OQ lane (no mapped sidewalk): the anchor sits ON the facade line,
      // so the original outward offsets (0.85-2.4 m) buried every prop inside
      // the house. Clamp props to the lane corridor instead: from 0.15 m off
      // this wall to 0.5 m off the opposite facade. Wide streets keep 2.6 m.
      const narrow = an.w > 0 && an.w < W_KERB;
      // Z14: props placed beyond the raised sidewalk/kerb strip stand over bare
      // ground (groundY = 0) — drop them to the ground instead of floating at
      // strip height. `outer` = strip outer edge, from the same ribbon math as
      // the sidewalk build above (wide: 0.35 + walkW; kerb band: 1.1).
      const outer = an.w >= W_WALK ? 0.35 + Math.min(3.2, Math.max(1.9, an.w * 0.22)) : (an.w >= W_KERB ? 1.1 : 1e9);
      const latOf = (x, z) => (x - an.x) * nx + (z - an.z) * nz;
      const yAt = (x, z) => (narrow || latOf(x, z) <= outer ? y : 0.01);
      // Z09: clamp the outward band to the real pavement — kerb strips on 6.6-8 m
      // roads are only 1.1 m wide and mapped walks run 0.35..0.35+walkW off the
      // kerb; the old fixed 2.6 m left people/carts floating off the strip,
      // inside the building setback
      const walkW = Math.min(3.2, Math.max(1.9, an.w * 0.22));
      const outRoom = narrow ? -0.15
        : an.w >= W_WALK ? Math.min(2.6, 0.15 + walkW)
        : an.w >= W_KERB ? 0.95 : 2.6;
      const inRoom = narrow ? an.w - 0.5 : 2.6;
      const clampLat = (l) => Math.max(-inRoom, Math.min(outRoom, l));
      const at = (along, lat) => {
        const l = clampLat(lat);
        return [an.x + fx * along + nx * l, an.z + fz * along + nz * l];
      };
      // same clamp for an absolute world point (ring stools, scatter, vendor)
      const corr = (x, z) => {
        const dx = x - an.x, dz = z - an.z;
        const al = dx * fx + dz * fz, la = dx * nx + dz * nz;
        const l = clampLat(la);
        return l === la ? [x, z] : [an.x + fx * al + nx * l, an.z + fz * al + nz * l];
      };
      let plan;
      const AP = profileAt(an.x, an.z);
      // MP13: shop street = profile carrying shops content, or Old Quarter.
      // Feeds both the a1 slice boost below and the longer rows in 'scoot'.
      const shopSt = an.oq || !!(AP.shops && ((AP.shops.kinds || []).length || (AP.shops.names || []).length));
      if (an.spot === 'stool') plan = h < 0.75 ? ['tea'] : ['gan'];
      else if (an.svc) plan = h < 0.6 ? ['scoot'] : []; // N11: service-alley motorbike rows only
      else if (AP.real) { // per-street sidewalk life (street profile .street, profiles.js)
        const st = AP.street;
        // MP13: shop streets get the denser bike-row slice — a1 floored at 0.5.
        // Slice WIDTHS of tea/gan/cart (a2-a1, a3-a2) are unchanged, so only
        // the scoot:tea boundary moves.
        const a1 = shopSt ? Math.max(st.parkedScooters * 0.6, 0.5) : st.parkedScooters * 0.6,
          a2 = a1 + st.stools * 0.35, a3 = a2 + st.vendors * 0.2;
        plan = h < a1 ? ['scoot'] : h < a2 ? ['tea'] : h < a3 ? (h * 7 % 1 < 0.6 ? ['gan'] : ['cart'])
          : h < a3 + (AP.house.plants || 0) * 0.1 ? ['plant'] : h < a3 + 0.1 ? ['sign'] : [];
      }
      else if (an.spot === 'market') plan = h < 0.4 ? ['cart'] : h < 0.7 ? ['gan'] : ['stools'];
      else if (an.oq) {
        plan = h < 0.40 ? ['scoot'] : h < 0.58 ? ['tea'] : h < 0.68 ? ['sign']
          : h < 0.78 ? ['plant'] : h < 0.85 ? ['gan'] : h < 0.89 ? ['cart'] : [];
      } else if (an.w >= 8) {
        plan = h < 0.28 ? ['scoot'] : h < 0.36 ? ['plant'] : h < 0.42 ? ['sign'] : [];
      } else {
        plan = h < 0.16 ? ['scoot'] : h < 0.22 ? ['plant'] : [];
      }
      // passers-by and shopkeepers on the pavement, busiest in the Old Quarter
      const folk = an.oq || AP.district === 'oq' ? 0.6
        : an.w >= W_WALK ? 0.42 // Z09: wide arterials are the busy streets — they were near-empty (0.12)
        : AP.district === 'french' ? 0.3 : 0.12;
      for (let k = 0; k < 2; k++) {
        if (hash01(an.id + 'f' + k) > folk * (k ? 0.5 : 1)) continue;
        const hl = hash01(an.id + 'fl' + k);
        const [x, z] = at((hash01(an.id + 'fa' + k) - 0.5) * 8,
          narrow ? -(0.4 + hl * 1.6) // spread across the lane when narrow
            : an.w >= W_KERB && an.w < W_WALK ? 0.3 + hl * 0.55 // Z09: kerb strip is 1.1 m only
            : 1.3 + hl * 1.1);
        if (!take(x, z, 0.7)) continue;
        put(lists.stander, x, yAt(x, z), z, hash01(an.id + 'fr' + k) < 0.7 ? -a + (k ? Math.PI : 0) : hash01(an.id + 'fy' + k) * 6.28,
          pick(SHIRTS, hash01(an.id + 'fs' + k)));
      }
      for (const p of plan) {
        if (p === 'scoot') {
          mp13.scootPlans = (mp13.scootPlans || 0) + 1; // MP13 diag
          // MP13 — real parked ROWS, not singles. Base placed 2-4 bikes 0.85 m
          // apart but take(r=2.4) rejected every bike after the first, so each
          // anchor rendered ONE scooter and no row existed anywhere. Rows now
          // park nose-to-tail PARALLEL to the kerb/wall (the Hanoi boulevard
          // and OQ-lane way; geometry length runs along +x, ry=-a points the
          // front wheel down the road). KW26: row pitch 1.95 m >= scooter
          // geometry length 1.81 m (parked.js x -0.93..+0.88) — the old 0.85 m
          // pitch interpenetrated every row map-wide; per-bike take/nearMouth
          // guards still apply. Only where the pavement still leaves >= 1 m
          // to walk (spec). Alley mouths stay clear: anchor-level an.mo plus
          // a per-bike 4 m nearMouth check.
          if (an.mo) { mp13.mouth++; continue; }
          const shopRow = an.oq || an.svc || shopSt;
          const n = shopRow ? 3 + (Math.floor(h * 977) % 4) : 2 + (Math.floor(h * 977) % 3);
          const rowLat = narrow ? -0.55 : 0.6; // hug the wall (lane) / kerb
          // free band left to walk beside the row: narrow lane = corridor
          // (w - 0.65) minus row extent; wide = pavement room minus row extent
          const freeBand = narrow ? an.w - 1.6 : outRoom - 1.0;
          if (freeBand < 1.0) { mp13.band++; continue; }
          let placed = 0;
          for (let k = 0; k < n; k++) {
            const [x, z] = at((k - (n - 1) / 2) * 1.95, rowLat);
            if (kit.nearMouth(x, z)) continue; // per-bike alley-mouth guard
            if (!take(x, z, 0.8)) continue;    // row pitch 1.95 > 0.8: rows survive
            // LF16: salt đặt k ĐẦU chuỗi — hash01 (FNV-1a) khuếch tán kém nếu
            // ký tự đổi nằm sát cuối (lệch bucket ~1/255 nên cả hàng cùng màu);
            // k ở đầu + id phía sau cho mỗi xe trong hàng mix màu như thật.
            put(lists.scooter, x, yAt(x, z), z, -a + (hash01(an.id + 's' + k) - 0.5) * 0.22,
              pick(SCOOT_COLORS, hash01('c' + k + an.id)));
            placed++;
          }
          if (placed) { mp13.rows++; mp13.bikes += placed; }
        } else if (p === 'tea') {
          const [tx, tz] = at(h < 0.5 ? 0.6 : -0.6, narrow ? -1.05 : 1.7); // table + stool ring fit the corridor
          if (!take(tx, tz, 2.0)) continue;
          put(lists.table, tx, yAt(tx, tz), tz, h * 6.28, null);
          const ns = 4 + (Math.floor(h * 131) % 3);
          for (let k = 0; k < ns; k++) {
            const sa = (k / ns) * 6.28 + hash01(an.id + 'r' + k) * 0.8;
            const [sx, sz] = corr(tx + Math.cos(sa) * 0.78, tz + Math.sin(sa) * 0.78);
            if (!take(sx, sz, 0.5)) continue;
            put(lists.stool, sx, yAt(sx, sz), sz, hash01(an.id + 't' + k) * 6.28,
              pick(STOOL_COLORS, hash01(an.id + 'u' + k)));
            if (hash01(an.id + 'q' + k) < 0.65) // facing the tea table
              put(lists.sitter, sx, yAt(sx, sz), sz, Math.atan2(sz - tz, tx - sx), pick(SHIRTS, hash01(an.id + 'sh' + k)));
          }
        } else if (p === 'stools') {
          for (let k = 0; k < 5; k++) {
            const sa = hash01(an.id + 'm' + k) * 6.28, rr = 0.5 + hash01(an.id + 'n' + k) * 1.1;
            const [sx, sz] = corr(an.x + Math.cos(sa) * rr, an.z + Math.sin(sa) * rr);
            if (!take(sx, sz, 0.5)) continue;
            put(lists.stool, sx, yAt(sx, sz), sz, sa, pick(STOOL_COLORS, hash01(an.id + 'v' + k)));
          }
        } else if (p === 'sign') {
          const [bx, bz] = at(0, 0.95);
          if (!take(bx, bz, 1.4)) continue;
          const jit = (hash01(an.id + 'w') - 0.5) * 0.3;
          put(lists.stand, bx, yAt(bx, bz), bz, a + jit, null);
          const facing = sgn > 0 ? Math.PI - a : -a; // board normal → road
          const ti = Math.floor(hash01(an.id + 'i') * SIGN_TYPES.length) % SIGN_TYPES.length;
          put(lists.sign[ti], bx, yAt(bx, bz) + 0.62, bz, facing + jit, null, -0.22);
        } else if (p === 'plant') {
          const [px2, pz2] = at((hash01(an.id + 'p') - 0.5) * 2.5, 0.85);
          if (!take(px2, pz2, 0.8)) continue;
          put(lists.plant, px2, yAt(px2, pz2), pz2, hash01(an.id + 'pl') * 6.28, null);
        } else if (p === 'gan') {
          const [gx2, gz2] = at((hash01(an.id + 'g') - 0.5) * 3, 1.35);
          if (!take(gx2, gz2, 1.6)) continue;
          put(lists.vendor, gx2, yAt(gx2, gz2), gz2, -a, pick(SHIRTS, h)); // carrying the pole
          put(lists.gan, gx2, yAt(gx2, gz2), gz2, -a + (hash01(an.id + 'gg') - 0.5) * 0.6, null);
        } else if (p === 'cart') {
          const [cx2, cz2] = at((hash01(an.id + 'k') - 0.5) * 3, 1.6);
          if (!take(cx2, cz2, 2.0)) continue;
          const vo = narrow ? -0.7 : 0.8; // pusher stands road-side of the cart on narrow lanes
          const [vx, vz] = corr(cx2 + nx * vo, cz2 + nz * vo);
          put(lists.vendor, vx, yAt(vx, vz), vz, h * 6.28, pick(SHIRTS, h));
          put(lists.cart, cx2, yAt(cx2, cz2), cz2, -a + (hash01(an.id + 'kk') - 0.5) * 0.4, null);
        }
      }
    }
    flush(inst.scooter, lists.scooter);
    flush(inst.stool, lists.stool);
    for (const k of ['stander', 'sitter', 'vendor']) flush(inst[k], lists[k]);
    flush(inst.table, lists.table);
    flush(inst.plant, lists.plant);
    flush(inst.gan, lists.gan);
    flush(inst.cart, lists.cart);
    flush(inst.stand, lists.stand);
    for (let i = 0; i < inst.sign.length; i++) flush(inst.sign[i], lists.sign[i]);
    if (typeof window !== 'undefined')
      window.__mp13 = Object.assign({ scooters: inst.scooter.count }, mp13);
  }

  kit.tick = (cx, cz, t) => {
    if (t - kit.lastT < 0.7) return;
    const dx = cx - kit.lastCX, dz = cz - kit.lastCZ;
    if (dx * dx + dz * dz < 64 && t - kit.lastT < 2.5) return;
    rebuild(cx, cz, t);
  };
  kit.dispose = () => { kit.grid.clear(); kit.byTile.clear(); };
  mats.__street = kit; // buildTileMeshes picks the kit up from the shared mats
  return kit;
}