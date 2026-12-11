// ngo.js — alley / ngõ sample modules for ?map=osm ("hẻm nhỏ").
//
// Alleys (residential/service/living_street/pedestrian segments narrower than
// 4 m) are excluded from street.js's `drive` filter, so today they render as
// bare asphalt ribbons with zero dressing. This module adds five reusable
// sample variants of the Hanoi alley look and applies them per alley segment
// through ONE wiring line in street.js decorateTile:
//
//   decorateNgo(THREE, data, key, detA);
//
// Everything merges into the tile's existing detA accumulator (kit.detMat:
// vertexColors + DoubleSide), so alley decor adds ZERO draw calls — alley
// cables are thin quad ribbons, not LineSegments, and no new mesh is created.
// Geometry helpers below mirror the module-local ones in street.js (they are
// not exported there; street.js itself stays untouched apart from the wiring).
//
// Sample registry (SAMPLES, picked per alley by district + hash, scaled by the
// street profile's street.wires / street.parkedScooters via profiles.js):
//   tich-dien  Old Quarter   — dense poles, 3-phase bundles + messy drops,
//                              mossy worn paving, drain channel, corner shrine,
//                              packed scooter rows
//   lang-xom   urban village — building-to-building cable strings (no poles),
//                              frequent laundry lines, big shrine, messy
//                              parked scooters, patchy concrete
//   nha-ong    tube-house    — rolled iron grilles, iron doors, stacked AC
//                              units, tidy aligned scooter rows, sparse wires
//   co-phap    French quarter— worn stone patches, wooden shutters, few
//                              wires, edge-parked scooters, house-number plates
//   cap-dien   tạm điện      — spider-web cable crossings, wall junction
//                              boxes, drooping loops, repair-patched ground
import { parkedScooter } from './parked.js';
import { profileAt } from './profiles.js';

// ---- palette (hex; rgb() converts sRGB -> linear like street.js) -----------
const P = {
  wire: 0x23262b, wire2: 0x33363c, pole: 0x6f6b62, poleDark: 0x56534b,
  insul: 0x7a8a80, conc: 0x9a968c, conc2: 0x8b877d, moss: 0x59634d,
  moss2: 0x47513e, stain: 0x6e6a5f, drain: 0x31343a, grate: 0x4a4d52,
  puddle: 0x2c3037, patch: 0x34373c, patch2: 0x404348, crack: 0x2c2f33,
  doorIron: 0x4a4438, doorBlue: 0x3d5a78, doorGreen: 0x46604e, doorRust: 0x7a4a33,
  grille: 0x8d9196, grilleRust: 0x8a6a4a, shutter: 0x7a6a52, shutterFade: 0x9a8d76,
  ac: 0xc9c6bc, acDark: 0x8d9196, plate: 0xd9d6cc, jbox: 0x77797a,
  shrineBody: 0x8a3324, shrineRoof: 0x3d4a42, shrineGold: 0xc9a23e,
  incense: 0x8a4a2a, ember: 0xd97a3a, offering: 0xc9b280,
};
const SCOOTS = [0xb5453c, 0x3d6a96, 0x4a8a58, 0xc99a3e, 0x6d5590, 0x5a6068, 0xd8d4ca];
const CLOTH = [0xcfd6da, 0xd9c9a8, 0xa8b9cf, 0xcf8aa0, 0x9ab98a, 0xd9d4c8, 0x8fa3b5];
const DOORS = [P.doorIron, P.doorBlue, P.doorGreen, P.doorRust, 0x5a5348];

// ---- helpers (mirrors of street.js module-local ones) ----------------------
function rgb(hex, v = 1) {
  const l = (x) => Math.pow((x & 255) / 255, 2.2) * v; // sRGB hex -> linear vertex colour
  const r = l(hex >> 16), g = l(hex >> 8), b = l(hex);
  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}
function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function ptInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < j; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const inWater = (x, z, rings) => {
  for (const w of rings || []) if (w.ring && w.ring.length > 2 && ptInRing(x, z, w.ring)) return true;
  return false;
};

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
// (local X -> (cos ry, -sin ry), local Z -> (sin ry, cos ry) in (x,z))
function pushBox(A, cx, cy, cz, w, h, d, col, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hh = h / 2, hd = d / 2;
  const px = (lx, lz) => cx + lx * c + lz * s, pz = (lx, lz) => cz - lx * s + lz * c;
  const v = (lx, ly, lz) => [px(lx, lz), cy + ly, pz(lx, lz)];
  const ax = [c, 0, -s], az = [s, 0, c];
  const f = (l0, l1, l2, l3, n) => pushQuadV(A, v(...l0), v(...l1), v(...l2), v(...l3), col, n);
  f([-hw, hh, -hd], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [0, 1, 0]);
  f([-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd], [0, -1, 0]);
  f([-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], az);
  f([hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [-az[0], 0, -az[2]]);
  f([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], ax);
  f([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-ax[0], 0, -ax[2]]);
}
// Y-axis tapered cylinder (r0 bottom -> r1 top), height h, `seg` sides, + top cap
function pushCyl(A, cx, cy, cz, r0, r1, h, seg, col, ry = 0) {
  const base = A.pos.length / 3, y0 = cy - h / 2, y1 = cy + h / 2;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    A.pos.push(cx + ca * r0 * c + sa * r0 * s, y0, cz - ca * r0 * s + sa * r0 * c,
      cx + ca * r1 * c + sa * r1 * s, y1, cz - ca * r1 * s + sa * r1 * c);
    A.nrm.push(ca, 0.25, sa, ca, 0.25, sa);
    A.uv.push(i / seg, 0, i / seg, 1);
    A.col.push(col[0], col[1], col[2], col[0], col[1], col[2]);
  }
  for (let i = 0; i < seg; i++) {
    const a = base + i * 2;
    A.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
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
// horizontal disc fan (patches, manholes, offerings) at height y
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
// resample a polyline at ~step m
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
// point at arc-length s along pts + unit direction there
function alongPts(pts, s) {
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
}
// append a non-indexed BufferGeometry (parkedScooter) into A with yaw + tint.
// BODY vertices are baked 0xffffff and take the tint; tyres/seat/metal stay.
function appendGeo(A, geo, x, y, z, ry, tint) {
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
  const uv = geo.attributes.uv ? geo.attributes.uv.array : null;
  const col = geo.attributes.color ? geo.attributes.color.array : null;
  const n = geo.attributes.position.count, base = A.pos.length / 3;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < n; i++) {
    const lx = pos[3 * i], ly = pos[3 * i + 1], lz = pos[3 * i + 2];
    A.pos.push(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
    const nx = nor[3 * i], ny = nor[3 * i + 1], nz = nor[3 * i + 2];
    A.nrm.push(nx * c + nz * s, ny, -nx * s + nz * c);
    if (uv) A.uv.push(uv[2 * i], uv[2 * i + 1]); else A.uv.push(0, 0);
    if (col) {
      const r = col[3 * i], g = col[3 * i + 1], b = col[3 * i + 2];
      if (r > 0.985 && g > 0.985 && b > 0.985) A.col.push(tint[0], tint[1], tint[2]);
      else A.col.push(r, g, b);
    } else A.col.push(1, 1, 1);
  }
  for (let i = 0; i + 2 < n; i += 3) A.idx.push(base + i, base + i + 1, base + i + 2);
}

// ---- alley gate + district (same boxes as profiles.js / houses.js) ---------
const RENDER_ONLY = new Set(['footway', 'path', 'steps', 'cycleway', 'track', 'bridleway']);
const ALLEY_CLS = new Set(['residential', 'service', 'living_street', 'pedestrian']);
const ROAD_Y = {
  residential: 0.07, living_street: 0.065, service: 0.06, pedestrian: 0.055,
};
const roadYOf = (r) => (ROAD_Y[r.cls] !== undefined ? ROAD_Y[r.cls] : 0.06);
// spread tiers (2026-12-11): tier 0 = original narrow-alleys gate (w<4, every
// district); tier 1 = Old Quarter branches (w<6.5 residential/living_street/
// pedestrian inside the OQ box); tier 2 = residential lanes of the outer
// districts (Ba Dinh / Dong Da village streets: w<6.5 residential, >=15 m,
// with at least two building centroids within 70 m of the middle).
const OQ_BRANCH_CLS = new Set(['residential', 'living_street', 'pedestrian']);
const TRIS_CAP = 32421; // pre-spread whole-map per-tile max (t_-5_2) — the budget
function nearHouses(cents, x, z, rad, need) {
  const r2 = rad * rad;
  let n = 0;
  for (const c of cents) {
    const dx = c[0] - x, dz = c[1] - z;
    if (dx * dx + dz * dz < r2 && ++n >= need) return true;
  }
  return false;
}
// merge a throwaway detA (built by decorateAlley for tris accounting) into the
// real one with vertex-offset indices — keeps the single detMat mesh
function mergeDet(src, dst) {
  const base = dst.pos.length / 3;
  for (const a of src.pos) dst.pos.push(a);
  for (const a of src.nrm) dst.nrm.push(a);
  for (const a of src.uv) dst.uv.push(a);
  for (const a of src.col) dst.col.push(a);
  for (const a of src.idx) dst.idx.push(a + base);
}
function districtAt(x, z) {
  if (x > -560 && x < 230 && z > -1130 && z < -240) return 'oq';
  if (x > -700 && x < 1000 && z > -240 && z < 900) return 'french';
  return 'outer';
}
// sagging cable run as a thin quad ribbon (detA is DoubleSide; no LineSegments,
// so alleys add no draw call even on tiles that had no wire mesh)
function cableRun(A, ax, ay, az, bx, by, bz, sag, wdt, col, n = 3) {
  const dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1;
  const nx = -dz / L, nz = dx / L, hw = wdt / 2;
  for (let k = 1; k <= n; k++) {
    const t = k / n, t0 = (k - 1) / n;
    const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
    const y0 = ay + (by - ay) * t0 - sag * 4 * t0 * (1 - t0);
    const x = ax + dx * t, z = az + dz * t;
    const x0 = ax + dx * t0, z0 = az + dz * t0;
    pushQuadV(A, [x0 + nx * hw, y0, z0 + nz * hw], [x0 - nx * hw, y0, z0 - nz * hw],
      [x - nx * hw, y, z - nz * hw], [x + nx * hw, y, z + nz * hw], col, [0, 1, 0]);
  }
}

// ---- shared alley elements --------------------------------------------------
// patchy ground: concrete repairs, moss, stains, puddles, cracks + drain channel
function groundWear(S, key, r, detA, rings) {
  const w = r.width || 3, y = roadYOf(r) + 0.004;
  const pts = resamplePts(r.pts, 5);
  const G = S.ground;
  for (let i = 0; i < pts.length - 1; i++) {
    const h = hash01(key + ':g' + i);
    const a = pts[i], b = pts[i + 1];
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (inWater(mx, mz, rings)) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const lat = (hash01(key + ':gl' + i) - 0.5) * (w - 1.2);
    const x = mx - dz * lat, z = mz + dx * lat;
    if (h < G.patch) { // concrete repair / cold patch, sometimes a fresh disc
      const rr = 0.5 + hash01(key + ':gr' + i) * 1.1;
      const col = rgb(hash01(key + ':gc' + i) < 0.35 ? P.conc2
        : (hash01(key + ':gc' + i) < 0.68 ? P.patch : P.patch2), 0.9 + 0.25 * h);
      pushDisc(detA, x, y, z, rr, 8, col, 0);
      if (hash01(key + ':gm' + i) < 0.14) pushDisc(detA, x + rr * 0.3, y + 0.002, z, 0.22, 7, rgb(P.grate), 0);
    } else if (h < G.patch + G.moss) { // damp mossy corner (rêu mòn)
      for (let k = 0; k < 3; k++) {
        const hk = hash01(key + ':mo' + i + k), rr = 0.28 + hk * 0.5;
        pushDisc(detA, x + (hk - 0.5) * 1.4, y + 0.001 * k, z + (hash01(key + ':mz' + i + k) - 0.5) * 1.4,
          rr, 7, rgb(k % 2 ? P.moss : P.moss2, 0.8 + 0.3 * hk), hk * 3);
      }
    } else if (h < G.patch + G.moss + G.puddle) { // rain puddle
      pushDisc(detA, x, y + 0.001, z, 0.3 + hash01(key + ':pd' + i) * 0.55, 8, rgb(P.puddle, 0.9), 0);
    }
    if (hash01(key + ':gk' + i) < G.crack) { // thin crack stroke
      const cl = 0.8 + hash01(key + ':ck' + i) * 2.0, ca = hash01(key + ':ca' + i) * Math.PI;
      const kx = Math.cos(ca) * cl / 2, kz = Math.sin(ca) * cl / 2;
      pushQuadV(detA, [x - kx - kz, y + 0.001, z - kz + kx], [x + kx - kz, y + 0.001, z + kz + kx],
        [x + kx + kz, y + 0.001, z + kz - kx], [x - kx + kz, y + 0.001, z - kz - kx],
        rgb(P.crack), [0, 1, 0]);
    }
  }
  // open drain channel (rãnh thoát nước) along one side + grate bars
  if (G.drain > 0 && hash01(key + ':dr') < G.drain) {
    const sgn = hash01(key + ':ds') < 0.5 ? 1 : -1;
    const off = sgn * (w / 2 - 0.24), dy = roadYOf(r) + 0.005, hw = 0.13;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      const nx = -dz, nz = dx;
      if (inWater(a[0] + nx * off, a[1] + nz * off, rings)) continue;
      pushQuadV(detA,
        [a[0] + nx * (off - hw), dy, a[1] + nz * (off - hw)], [a[0] + nx * (off + hw), dy, a[1] + nz * (off + hw)],
        [b[0] + nx * (off + hw), dy, b[1] + nz * (off + hw)], [b[0] + nx * (off - hw), dy, b[1] + nz * (off - hw)],
        rgb(P.drain), [0, 1, 0]);
      if (hash01(key + ':dg' + i) < 0.22) // grate bar across the channel
        pushBox(detA, (a[0] + b[0]) / 2 + nx * off, dy + 0.012, (a[1] + b[1]) / 2 + nz * off,
          0.05, 0.025, hw * 2.2, rgb(P.grate), Math.atan2(-dz, dx));
    }
  }
}

// rows of parked motorbikes (parked.js geometry, merged into detA)
function scooterRow(THREE, S, key, r, detA, rings) {
  const SC = S.scooters;
  if (!SC || !SC.dens) return;
  const geo = parkedScooter(THREE);
  const w = r.width || 3, y = roadYOf(r) + 0.004;
  let len = 0;
  for (let i = 0; i < r.pts.length - 1; i++) len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
  const step = SC.step || 1.6;
  let n = 0;
  for (let s = 2.2; s < len - 1.6 && n < 9; s += step) {
    const h = hash01(key + ':sc' + s.toFixed(0));
    if (h > SC.dens) continue;
    const q = alongPts(r.pts, s + (hash01(key + ':sj' + s.toFixed(0)) - 0.5) * step * 0.6);
    const side = SC.both && hash01(key + ':ss' + s.toFixed(0)) < 0.45 ? -1 : 1;
    const off = side * Math.max(0.3, w / 2 - 0.45);
    const x = q.x - q.dz * off, z = q.z + q.dx * off;
    if (inWater(x, z, rings)) continue;
    const flip = hash01(key + ':sf' + s.toFixed(0)) < 0.5 ? Math.PI : 0;
    const ang = Math.atan2(-q.dz, q.dx) + flip + (hash01(key + ':sa' + s.toFixed(0)) - 0.5) * SC.jitter;
    const tint = rgb(SCOOTS[Math.floor(hash01(key + ':st' + s.toFixed(0)) * SCOOTS.length) % SCOOTS.length],
      0.88 + 0.24 * hash01(key + ':sv' + s.toFixed(0)));
    appendGeo(detA, geo, x, y, z, ang, tint);
    n++;
  }
}

// wall faces of buildings lining the alley (dress anchors: doors, grilles, AC…)
const SACRED = new Set(['temple', 'church', 'cathedral', 'shrine']);
function wallFaces(data, r) {
  const w = r.width || 3, out = [];
  const pts = r.pts, thresh = w / 2 + 2.8;
  for (const b of data.buildings || []) {
    if (!b.ring || b.ring.length < 3 || SACRED.has(b.kind)) continue;
    const ring = b.ring;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const ex = c[0] - a[0], ez = c[1] - a[1];
      const L = Math.hypot(ex, ez);
      if (L < 2.4 || L > 44) continue;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      let d2 = 1e9, tx = mx, tz = mz;
      for (let k = 0; k < pts.length - 1; k++) {
        const ax = pts[k][0], az = pts[k][1], bxx = pts[k + 1][0], bzz = pts[k + 1][1];
        const ddx = bxx - ax, ddz = bzz - az, L2 = ddx * ddx + ddz * ddz || 1;
        let t = ((mx - ax) * ddx + (mz - az) * ddz) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = ax + ddx * t - mx, pz = az + ddz * t - mz;
        const dd = px * px + pz * pz;
        if (dd < d2) { d2 = dd; tx = ax + ddx * t; tz = az + ddz * t; }
      }
      if (d2 > thresh * thresh) continue;
      let nx = ez / L, nz = -ex / L; // edge right-normal
      if ((tx - mx) * nx + (tz - mz) * nz < 0) { nx = -nx; nz = -nz; } // face the alley
      const dl = Math.sqrt(d2);
      const ry = Math.atan2(-ez / L, ex / L); // local X along the wall
      out.push({ x: mx, z: mz, nx, nz, ry: (nx * -ez / L + nz * ex / L > 0) ? ry : ry + Math.PI,
        d: dl, h: b.h || 6, levels: b.levels || 2 });
    }
  }
  out.sort((p, q) => p.d - q.d);
  return out.slice(0, 44);
}

// doors / rolled grilles / shutters / AC units / plates / damp stains on walls
function wallDress(S, key, faces, detA, y0) {
  const D = S.dress;
  let doors = 0;
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    const h = hash01(key + ':w' + i + f.x.toFixed(1));
    const hx = f.x + f.nx * 0.06, hz = f.z + f.nz * 0.06; // just off the wall
    const tx = Math.cos(f.ry), tz = -Math.sin(f.ry);       // wall tangent
    if (h < D.door && doors < 8) { // iron / wooden door + frame + threshold
      doors++;
      const dw = 0.85 + hash01(key + ':dw' + i) * 0.35, dh = 1.9 + hash01(key + ':dh' + i) * 0.35;
      const col = rgb(DOORS[Math.floor(hash01(key + ':dc' + i) * DOORS.length) % DOORS.length],
        0.82 + 0.32 * hash01(key + ':dv' + i));
      pushBox(detA, hx, y0 + dh / 2, hz, dw, dh, 0.09, col, f.ry);
      pushBox(detA, f.x + f.nx * 0.03, y0 + dh / 2 + 0.06, f.z + f.nz * 0.03,
        dw + 0.16, dh + 0.12, 0.05, rgb(P.conc2, 0.9), f.ry);
      pushBox(detA, f.x + f.nx * 0.3, y0 + 0.05, f.z + f.nz * 0.3, dw + 0.3, 0.1, 0.5, rgb(P.conc), f.ry);
      if (hash01(key + ':dp' + i) < D.plate) // house-number plate
        pushBox(detA, f.x + f.nx * 0.08 + tx * (dw / 2 + 0.22), y0 + dh + 0.22,
          f.z + f.nz * 0.08 + tz * (dw / 2 + 0.22), 0.2, 0.14, 0.03, rgb(P.plate), f.ry);
    }
    if (hash01(key + ':rg' + i) < D.grille) { //rolled iron grille (cửa cuốn)
      const gw = 1.7 + hash01(key + ':gw' + i) * 0.7, gh = 2.1 + hash01(key + ':gh' + i) * 0.5;
      const rusty = hash01(key + ':gu' + i) < 0.3;
      const gcol = rgb(rusty ? P.grilleRust : P.grille, 0.78 + 0.3 * hash01(key + ':gv' + i));
      pushBox(detA, hx, y0 + gh / 2, hz, gw, gh, 0.06, gcol, f.ry);
      for (let k = 1; k < 5; k++) // horizontal ribs
        pushBox(detA, hx + f.nx * 0.045, y0 + gh * k / 5, hz + f.nz * 0.045,
          gw, 0.035, 0.02, rgb(P.wire2, 1.5), f.ry);
      pushBox(detA, f.x + f.nx * 0.16, y0 + gh + 0.16, f.z + f.nz * 0.16,
        gw + 0.14, 0.3, 0.34, rgb(rusty ? P.doorRust : P.acDark, 0.9), f.ry); // roll housing
    }
    if (hash01(key + ':sh' + i) < D.shutter) { // peeling wooden shutters, one ajar
      const wy = y0 + 1.25, ww = 0.95, wh = 1.05;
      pushBox(detA, f.x + f.nx * 0.03, wy + wh / 2, f.z + f.nz * 0.03, ww + 0.12, wh + 0.12, 0.05,
        rgb(P.doorIron, 0.85), f.ry); // dark opening
      for (const sgn of [-1, 1]) {
        const ajar = sgn < 0 ? 0.12 + hash01(key + ':sj' + i) * 0.5 : 0.03;
        const px = f.x + f.nx * (0.07 + ajar) + tx * sgn * ww * 0.26;
        const pz = f.z + f.nz * (0.07 + ajar) + tz * sgn * ww * 0.26;
        pushBox(detA, px, wy + wh / 2, pz, ww / 2, wh, 0.04,
          rgb(hash01(key + ':sc' + i + sgn) < 0.5 ? P.shutter : P.shutterFade,
            0.75 + 0.35 * hash01(key + ':sv' + i + sgn)), f.ry + sgn * ajar);
      }
    }
    if (hash01(key + ':ac' + i) < D.ac) { // wall AC unit on a bracket
      const span = Math.max(0.8, Math.min(f.h - 3.4, 4.0));
      const ay = y0 + 2.5 + hash01(key + ':ah' + i) * span;
      const ax = f.x + f.nx * 0.2, az = f.z + f.nz * 0.2;
      pushBox(detA, ax, ay, az, 0.66, 0.44, 0.26, rgb(P.ac, 0.9), f.ry);
      pushBox(detA, ax + f.nx * 0.14, ay, az + f.nz * 0.14, 0.5, 0.3, 0.02, rgb(P.acDark), f.ry);
      pushBox(detA, ax, ay - 0.27, az, 0.5, 0.05, 0.06, rgb(P.poleDark), f.ry);
    }
    if (hash01(key + ':st' + i) < D.stain) { // damp stain patch low on the wall
      const sw = 0.8 + hash01(key + ':sw' + i) * 1.7, sh = 0.5 + hash01(key + ':s2' + i) * 1.2;
      const sx = f.x + f.nx * 0.035, sz = f.z + f.nz * 0.035;
      pushQuadV(detA,
        [sx - tx * sw / 2, y0 + 0.02, sz - tz * sw / 2], [sx + tx * sw / 2, y0 + 0.02, sz + tz * sw / 2],
        [sx + tx * sw / 2.6, y0 + sh, sz + tz * sw / 2.6], [sx - tx * sw / 2.6, y0 + sh, sz - tz * sw / 2.6],
        rgb(P.stain, 0.55 + 0.3 * hash01(key + ':s3' + i)), [f.nx, 0, f.nz]);
    }
  }
}

// laundry lines strung between opposite walls (áo phơi ngang hẻm)
function laundry(S, key, faces, detA) {
  const D = S.dress;
  if (!D.laundry) return;
  let hung = 0;
  for (let i = 0; i < faces.length - 1 && hung < 5; i++) {
    for (let j = i + 1; j < faces.length && hung < 5; j++) {
      const a = faces[i], b = faces[j];
      if (a.nx * b.nx + a.nz * b.nz > -0.5) continue; // walls must face each other
      const dx = b.x - a.x, dz = b.z - a.z;
      const L = Math.hypot(dx, dz);
      if (L < 2.6 || L > 13) continue;
      if (hash01(key + ':ln' + i + '_' + j) > D.laundry) continue;
      hung++;
      const hh = 3.0 + hash01(key + ':lh' + i + j) * 2.6;
      const ax = a.x + a.nx * 0.12, az = a.z + a.nz * 0.12;
      const bx = b.x + b.nx * 0.12, bz = b.z + b.nz * 0.12;
      const sag = 0.22 + hash01(key + ':ls' + i + j) * 0.3;
      const ex = dx / L, ez = dz / L;
      const lines = hash01(key + ':ll' + i + j) < 0.35 ? 2 : 1;
      for (let k = 0; k < lines; k++) {
        const yo = k * 0.3;
        cableRun(detA, ax, hh + yo, az, bx, hh + yo - sag * 0.2, bz, sag, 0.022, rgb(P.wire), 4);
        const nCl = 2 + Math.floor(hash01(key + ':lc' + i + j + k) * 4);
        for (let m = 0; m < nCl; m++) {
          const t = 0.12 + 0.76 * hash01(key + ':lt' + i + j + k + m);
          const lx = ax + (bx - ax) * t, lz = az + (bz - az) * t;
          const ly = hh + yo - sag * 4 * t * (1 - t);
          const cw = 0.3 + hash01(key + ':lw' + i + j + k + m) * 0.25;
          const ch = 0.4 + hash01(key + ':lq' + i + j + k + m) * 0.42;
          const col = rgb(CLOTH[Math.floor(hash01(key + ':lk' + i + j + k + m) * CLOTH.length) % CLOTH.length],
            0.66 + 0.36 * hash01(key + ':lv' + i + j + k + m));
          pushQuadV(detA,
            [lx - ex * cw / 2, ly, lz - ez * cw / 2], [lx + ex * cw / 2, ly, lz + ez * cw / 2],
            [lx + ex * cw / 2, ly - ch, lz + ez * cw / 2], [lx - ex * cw / 2, ly - ch, lz - ez * cw / 2],
            col, [-ez, 0, ex]);
        }
      }
    }
  }
}

// small roadside shrine (miếu thần / bát hương) at an alley corner
function shrine(key, x, z, ry, detA, big) {
  const fx = Math.sin(ry), fz = Math.cos(ry); // facing (local +Z)
  const bw = big ? 0.5 : 0.4, bd = big ? 0.36 : 0.28;
  pushBox(detA, x, 0.1, z, bw + 0.24, 0.2, bd + 0.18, rgb(P.conc2), ry); // pedestal
  pushBox(detA, x, 0.5, z, bw, 0.6, bd, rgb(P.shrineBody, 0.95), ry);    // body
  pushBox(detA, x, 0.835, z, bw + 0.16, 0.07, bd + 0.14, rgb(P.shrineRoof), ry);
  pushBox(detA, x, 0.92, z, bw * 0.62, 0.1, bd * 0.62, rgb(P.shrineRoof, 0.9), ry);
  pushBox(detA, x, 0.89, z, bw + 0.02, 0.035, bd + 0.02, rgb(P.shrineGold), ry);
  for (let k = -1; k <= 1; k++) { // incense sticks + embers
    const ix = x + Math.cos(ry) * k * 0.09 + fx * bd * 0.2;
    const iz = z - Math.sin(ry) * k * 0.09 + fz * bd * 0.2;
    pushCyl(detA, ix, 0.95, iz, 0.008, 0.006, 0.3, 4, rgb(P.incense), 0);
    pushBox(detA, ix, 1.11, iz, 0.018, 0.022, 0.018, rgb(P.ember), 0);
  }
  pushBox(detA, x + fx * (bd / 2 + 0.3), 0.06, z + fz * (bd / 2 + 0.3), 0.3, 0.12, 0.24, rgb(P.conc), ry);
  pushDisc(detA, x + fx * (bd / 2 + 0.3), 0.125, z + fz * (bd / 2 + 0.3), 0.1, 7,
    rgb(P.offering, 0.85 + 0.3 * hash01(key)), 0);
}

// temporary-power junction box on a wall with conduit runs (cap-dien)
function junctionBox(key, f, detA) {
  const y = 2.0 + hash01(key + ':jb') * 1.6;
  const bx = f.x + f.nx * 0.14, bz = f.z + f.nz * 0.14;
  pushBox(detA, bx, y, bz, 0.36, 0.46, 0.16, rgb(P.jbox, 0.9), f.ry);
  pushBox(detA, bx + f.nx * 0.09, y, bz + f.nz * 0.09, 0.26, 0.34, 0.02, rgb(P.wire2, 1.3), f.ry);
  cableRun(detA, bx, y - 0.23, bz, bx - f.nx * 0.06, 0.35, bz - f.nz * 0.06, 0.05, 0.035, rgb(P.wire), 2);
  cableRun(detA, bx, y + 0.23, bz,
    bx + Math.cos(f.ry) * 1.1, y + 0.6, bz - Math.sin(f.ry) * 1.1, 0.2, 0.035, rgb(P.wire2), 3);
}

// utility poles + multi-phase cable bundles along the alley (cột điện, dây diện)
function polesCables(S, key, r, detA, rings) {
  const PL = S.poles, CB = S.cables;
  if (!PL || !PL.sp) return;
  const w = r.width || 3, y0 = roadYOf(r);
  let len = 0;
  for (let i = 0; i < r.pts.length - 1; i++)
    len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
  const side = hash01(key + ':ps') < 0.5 ? 1 : -1;
  const off = side * (w / 2 + 0.4);
  const list = [];
  for (let s = PL.sp * 0.5; s < len - 1; s += PL.sp) {
    const q = alongPts(r.pts, s);
    const px = q.x - q.dz * off, pz = q.z + q.dx * off;
    if (inWater(px, pz, rings)) continue;
    if (hash01(key + ':pp' + s.toFixed(0)) > PL.prob) continue; // pole missing/replaced
    const h = (PL.h || 6.2) * (0.92 + 0.16 * hash01(key + ':ph' + s.toFixed(0)));
    pushCyl(detA, px, y0 + h / 2, pz, PL.r0 || 0.11, PL.r1 || 0.08, h, 6,
      rgb(P.pole, 0.9 + 0.2 * hash01(key + ':pv' + s.toFixed(0))), 0);
    pushBox(detA, px, y0 + h - 0.85, pz, 0.09, 0.09, 1.15, rgb(P.poleDark), Math.atan2(q.dz, q.dx));
    for (const lo of [-0.42, 0.42])
      pushCyl(detA, px - q.dz * lo, y0 + h - 0.72, pz + q.dx * lo, 0.045, 0.035, 0.15, 5, rgb(P.insul), 0);
    list.push({ x: px, z: pz, nx: -q.dz, nz: q.dx, h: y0 + h - 0.75 });
  }
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    const gap = Math.hypot(b.x - a.x, b.z - a.z);
    if (gap > 34) continue;
    const sag = gap * 0.055;
    for (let k = 0; k < CB.strands; k++) { // phase bundle
      const lo = (k - (CB.strands - 1) / 2) * 0.34;
      cableRun(detA, a.x + a.nx * lo, a.h, a.z + a.nz * lo,
        b.x + b.nx * lo, b.h, b.z + b.nz * lo,
        sag * (0.8 + 0.5 * hash01(key + ':cs' + i + k)), 0.035,
        rgb(k === 0 ? P.wire : P.wire2), 3);
    }
    if (hash01(key + ':cd' + i) < CB.drops) { // loose drop towards the wall side
      const lo = (hash01(key + ':dl' + i) - 0.5) * 1.5;
      const hy = 2.6 + hash01(key + ':dh' + i) * 2.4;
      cableRun(detA, a.x + a.nx * lo, a.h - 0.15, a.z + a.nz * lo,
        a.x + a.nx * (lo + side * 1.5), hy, a.z + a.nz * (lo + side * 1.5), 0.35, 0.03, rgb(P.wire), 3);
    }
    if (CB.tangle > 0 && hash01(key + ':ct' + i) < CB.tangle && i + 2 < list.length) {
      const b2 = list[i + 2]; // extra sagging span overhead (the OQ tangle)
      cableRun(detA, a.x - a.nx * 0.55, a.h - 0.4, a.z - a.nz * 0.55,
        b2.x + b2.nx * 0.55, b2.h - 0.25, b2.z + b2.nz * 0.55, gap * 0.1, 0.03, rgb(P.wire), 4);
    }
  }
}

// cables strung wall-to-wall with no formal poles (urban village / lang-xom)
function buildingWires(key, faces, detA, y0) {
  let n = 0;
  for (let i = 0; i < faces.length - 1 && n < 7; i++) {
    for (let j = i + 1; j < faces.length && n < 7; j++) {
      const a = faces[i], b = faces[j];
      if (a.nx * b.nx + a.nz * b.nz > -0.4) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 3.5 || L > 16) continue;
      if (hash01(key + ':bw' + i + '_' + j) > 0.5) continue;
      n++;
      const strands = 1 + Math.floor(hash01(key + ':bs' + i + j) * 3);
      for (let k = 0; k < strands; k++) {
        const ha = y0 + 4.0 + hash01(key + ':bh' + i + j + k) * 2.4;
        const hb = y0 + 4.0 + hash01(key + ':bH' + i + j + k) * 2.4;
        const off = (k - (strands - 1) / 2) * 0.3;
        const ax = a.x + a.nx * 0.1 + Math.cos(a.ry) * off, az = a.z + a.nz * 0.1 - Math.sin(a.ry) * off;
        const bx = b.x + b.nx * 0.1 + Math.cos(b.ry) * off, bz = b.z + b.nz * 0.1 - Math.sin(b.ry) * off;
        const col = rgb(k % 2 ? P.wire : P.wire2);
        if (hash01(key + ':bl' + i + j + k) < 0.4) { // drooping loop in the span
          const t = 0.4 + 0.2 * hash01(key + ':bt' + i + j + k);
          const lx = ax + (bx - ax) * t, lz = az + (bz - az) * t;
          const ly = Math.min(ha, hb) - 1.0 - hash01(key + ':bd' + i + j + k) * 1.3;
          cableRun(detA, ax, ha, az, lx, ly, lz, 0.12, 0.03, col, 2);
          cableRun(detA, lx, ly, lz, bx, hb, bz, 0.12, 0.03, col, 2);
        } else {
          cableRun(detA, ax, ha, az, bx, hb, bz, 0.45 + hash01(key + ':bg' + i + j + k) * 0.55, 0.032, col, 4);
        }
      }
    }
  }
}

// temporary-power spider web: crossings at random heights + hanging loops
function webCrossings(key, faces, detA, y0) {
  let n = 0;
  for (let i = 0; i < faces.length - 1 && n < 6; i++) {
    for (let j = i + 1; j < faces.length && n < 6; j++) {
      const a = faces[i], b = faces[j];
      if (a.nx * b.nx + a.nz * b.nz > -0.3) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 2.5 || L > 14) continue;
      if (hash01(key + ':wb' + i + '_' + j) > 0.4) continue;
      n++;
      const ha = y0 + 3.4 + hash01(key + ':wh' + i + j) * 3.6;
      const hb = y0 + 3.4 + hash01(key + ':wH' + i + j) * 3.6;
      const sag = 0.35 + hash01(key + ':ws' + i + j) * 0.75;
      const ax = a.x + a.nx * 0.1, az = a.z + a.nz * 0.1;
      const bx = b.x + b.nx * 0.1, bz = b.z + b.nz * 0.1;
      cableRun(detA, ax, ha, az, bx, hb, bz, sag, 0.03, rgb(P.wire), 4);
      if (hash01(key + ':wl' + i + j) < 0.45) { // drooping loop
        const t = 0.35 + 0.3 * hash01(key + ':wt' + i + j);
        const lx = ax + (bx - ax) * t, lz = az + (bz - az) * t;
        const ly = ha + (hb - ha) * t - sag * 4 * t * (1 - t) - 0.8 - hash01(key + ':wd' + i + j) * 1.4;
        cableRun(detA, ax, ha, az, lx, ly, lz, 0.1, 0.028, rgb(P.wire2), 2);
        cableRun(detA, lx, ly, lz, bx, hb, bz, 0.1, 0.028, rgb(P.wire2), 2);
      }
    }
  }
}

// ---- per-alley application ---------------------------------------------------
// Alley mouths that meet another road within 11 m get a corner slot (shrine).
function alleyCorners(r, roads) {
  const out = [];
  const ends = [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]];
  for (const [ep, inward] of ends) {
    let bq = null, bd = 121;
    for (const o of roads) {
      if (o === r) continue;
      for (let i = 0; i < o.pts.length - 1; i++) {
        const ax = o.pts[i][0], az = o.pts[i][1], bx = o.pts[i + 1][0], bz = o.pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        let t = ((ep[0] - ax) * dx + (ep[1] - az) * dz) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + dx * t, qz = az + dz * t;
        const d2 = (qx - ep[0]) * (qx - ep[0]) + (qz - ep[1]) * (qz - ep[1]);
        if (d2 < bd) { bd = d2; bq = [qx, qz]; }
      }
    }
    if (!bq) continue;
    let ix = inward[0] - ep[0], iz = inward[1] - ep[1];
    const L = Math.hypot(ix, iz) || 1; ix /= L; iz /= L;
    let fx = ep[0] - bq[0], fz = ep[1] - bq[1]; // face away from the crossing road
    const FL = Math.hypot(fx, fz) || 1; fx /= FL; fz /= FL;
    out.push({ x: ep[0] + ix * 2.0, z: ep[1] + iz * 2.0, ry: Math.atan2(fx, fz) });
  }
  return out;
}

// Apply one sample to one alley segment. Densities scale with the street
// profile at the alley midpoint (profiles.js street.wires / parkedScooters),
// so profiled streets keep their own character inside the sample look.
function decorateAlley(THREE, S, key, r, ctx) {
  const { data, detA, rings } = ctx;
  const mid = r.pts[Math.floor(r.pts.length / 2)];
  let len = 0;
  for (let i = 0; i < r.pts.length - 1; i++)
    len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
  if (len < 6 || len > 420) return;
  const y0 = roadYOf(r);
  const RP = profileAt(mid[0], mid[1]);
  const ws = 0.45 + (RP.street.wires || 0.8) * 0.7;     // wire density scale
  const scs = 0.5 + (RP.street.parkedScooters || 0.3);  // scooter density scale
  const S2 = {
    ...S,
    cables: { ...S.cables,
      drops: Math.min(0.85, S.cables.drops * ws), tangle: Math.min(0.85, S.cables.tangle * ws) },
    poles: S.poles ? { ...S.poles, prob: Math.min(0.97, S.poles.prob * ws) } : null,
    scooters: { ...S.scooters, dens: Math.min(0.9, S.scooters.dens * scs) },
  };
  groundWear(S2, key, r, detA, rings);
  scooterRow(THREE, S2, key, r, detA, rings);
  const faces = wallFaces(data, r);
  wallDress(S2, key, faces, detA, y0);
  laundry(S2, key, faces, detA);
  polesCables(S2, key, r, detA, rings);
  if (S.wallWire) buildingWires(key, faces, detA, y0);
  if (S.web) webCrossings(key, faces, detA, y0);
  if (S.jbox > 0 && faces.length && hash01(key + ':jbx') < S.jbox) {
    const f = faces[Math.floor(hash01(key + ':jb2') * faces.length) % faces.length];
    junctionBox(key + ':j', f, detA);
  }
  if (S.shrine > 0 && ctx.corners.length && hash01(key + ':shk') < S.shrine * ws) {
    const c = ctx.corners[hash01(key + ':shc') < 0.5 || ctx.corners.length < 2 ? 0 : 1];
    shrine(key + ':s', c.x, c.z, c.ry, detA, S.shrine > 0.5);
  }
}

// ---- sample registry ---------------------------------------------------------
// Five reusable alley looks; densities are probabilities/densities (0..1) and
// metres. decorateNgo picks one per alley by district + hash:
//   oq -> tich-dien, french -> co-phap, outer -> lang-xom/nha-ong/cap-dien mix.
const SAMPLES = {
  // Old Quarter: dense poles, 3-phase bundles, messy drops, moss + drains,
  // packed scooter rows, corner shrines, laundry between shop houses
  'tich-dien': {
    poles: { sp: 15, prob: 0.9, h: 6.4, r0: 0.12, r1: 0.085 },
    cables: { strands: 3, drops: 0.5, tangle: 0.55 },
    scooters: { dens: 0.6, step: 1.3, jitter: 0.5, both: true },
    dress: { door: 0.5, grille: 0.2, shutter: 0.12, ac: 0.24, stain: 0.5, plate: 0.3, laundry: 0.3 },
    ground: { patch: 0.3, moss: 0.24, puddle: 0.1, crack: 0.3, drain: 0.75 },
    shrine: 0.4, jbox: 0.3, wallWire: 0, web: 0,
  },
  // Rural-village lanes (lang-xom): no street poles — wires run wall-to-wall
  // between houses, heavy laundry, mossy worn concrete, most corner shrines
  'lang-xom': {
    poles: null,
    cables: { strands: 0, drops: 0, tangle: 0 },
    scooters: { dens: 0.35, step: 1.8, jitter: 1.1, both: true },
    dress: { door: 0.45, grille: 0.25, shutter: 0.08, ac: 0.3, stain: 0.55, plate: 0.15, laundry: 0.75 },
    ground: { patch: 0.34, moss: 0.3, puddle: 0.14, crack: 0.34, drain: 0.6 },
    shrine: 0.55, jbox: 0.25, wallWire: 1, web: 0,
  },
  // Modern tube-house lanes (nha-ong): tidy scooter rows, rolled iron grilles
  // on most doors, AC units, clean drain channels, sparse sagging wires
  'nha-ong': {
    poles: { sp: 26, prob: 0.8, h: 6.8, r0: 0.11, r1: 0.08 },
    cables: { strands: 2, drops: 0.2, tangle: 0.06 },
    scooters: { dens: 0.55, step: 1.25, jitter: 0.12, both: false },
    dress: { door: 0.4, grille: 0.75, shutter: 0.05, ac: 0.55, stain: 0.3, plate: 0.35, laundry: 0.18 },
    ground: { patch: 0.26, moss: 0.08, puddle: 0.06, crack: 0.22, drain: 0.85 },
    shrine: 0.15, jbox: 0.5, wallWire: 0, web: 0,
  },
  // French-quarter lanes (co-phap): tall sparse poles, tidy 2-phase wires,
  // peeling wooden shutters + house-number plates, moss-free, few scooters
  'co-phap': {
    poles: { sp: 34, prob: 0.55, h: 7.0, r0: 0.12, r1: 0.09 },
    cables: { strands: 2, drops: 0.12, tangle: 0.04 },
    scooters: { dens: 0.3, step: 2.2, jitter: 0.3, both: false },
    dress: { door: 0.42, grille: 0.12, shutter: 0.6, ac: 0.2, stain: 0.35, plate: 0.6, laundry: 0.12 },
    ground: { patch: 0.22, moss: 0.1, puddle: 0.08, crack: 0.26, drain: 0.5 },
    shrine: 0.08, jbox: 0.1, wallWire: 0, web: 0,
  },
  // Cap-dien ("electric meter cap") lanes: the spaghetti end — junction boxes
  // on nearly every face, spider-web crossings with hanging loops, loose drops
  'cap-dien': {
    poles: { sp: 19, prob: 0.75, h: 6.0, r0: 0.11, r1: 0.08 },
    cables: { strands: 2, drops: 0.6, tangle: 0.3 },
    scooters: { dens: 0.45, step: 1.5, jitter: 0.7, both: true },
    dress: { door: 0.45, grille: 0.35, shutter: 0.1, ac: 0.35, stain: 0.5, plate: 0.2, laundry: 0.35 },
    ground: { patch: 0.4, moss: 0.14, puddle: 0.1, crack: 0.4, drain: 0.7 },
    shrine: 0.2, jbox: 0.95, wallWire: 0, web: 1,
  },
};

// ---- entry (ONE wiring line in street.js decorateTile calls this) -----------
export function decorateNgo(THREE, data, key, detA) {
  const roads = (data.roads || []).filter((r) => r.pts && r.pts.length > 1);
  const rings = data.water || [];
  const cents = [];
  for (const b of data.buildings || []) {
    const rg = b.ring;
    if (rg && rg.length) {
      let cx = 0, cz = 0;
      for (const p of rg) { cx += p[0]; cz += p[1]; }
      cents.push([cx / rg.length, cz / rg.length]);
    }
  }
  const base = [], spread = [];
  for (const r of roads) {
    if (!ALLEY_CLS.has(r.cls)) continue;
    const w = r.width || 5;
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    if (inWater(mid[0], mid[1], rings)) continue;
    let len = 0;
    for (let i = 0; i < r.pts.length - 1; i++)
      len += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
    if (len < 6 || len > 420) continue;
    const d = districtAt(mid[0], mid[1]);
    if (w < 4) base.push({ r, w, len, d });
    else if (d === 'oq' && w < 6.5 && OQ_BRANCH_CLS.has(r.cls)) spread.push({ r, w, len, d });
    else if (d === 'outer' && w < 6.5 && r.cls === 'residential' && len >= 15
      && nearHouses(cents, mid[0], mid[1], 70, 2)) spread.push({ r, w, len, d });
  }
  if (!base.length && !spread.length) return;
  // tier 0 keeps data order (existing decor stays byte-identical); spread
  // candidates go narrowest-first, longest-first, so when the tris ceiling
  // bites the dropped alleys are the lowest-value (widest / shortest) ones
  spread.sort((a, b) => a.w - b.w || b.len - a.len);
  let budget = 26; // cap decor per tile
  let tris = 0;
  for (const c of base.concat(spread)) {
    if (budget <= 0) break;
    const r = c.r;
    const h = hash01(key + ':ng' + r.pts[0][0].toFixed(1) + r.pts[0][1].toFixed(1));
    const want = c.d === 'oq' ? 'tich-dien' : c.d === 'french' ? 'co-phap'
      : (h < 0.42 ? 'lang-xom' : (h < 0.75 ? 'nha-ong' : 'cap-dien'));
    const S = SAMPLES[want] || null;
    if (!S) continue;
    const tmp = { pos: [], nrm: [], uv: [], col: [], idx: [] };
    decorateAlley(THREE, S, key + ':a' + r.pts[0][0].toFixed(1) + r.pts[0][1].toFixed(1),
      r, { data, detA: tmp, rings, corners: alleyCorners(r, roads) });
    const n = tmp.idx.length / 3;
    if (n > 0 && tris + n > TRIS_CAP) continue; // ceiling: drop, keep scanning
    budget--;
    if (n > 0) { mergeDet(tmp, detA); tris += n; }
  }
}