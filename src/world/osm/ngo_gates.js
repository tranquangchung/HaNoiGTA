// ngo_gates.js — PY09 (WAVE 29, BACKLOG.md:620): Hanoi old quarter round 7 —
// alley (ngo, ngach) mouths and gates matched to OSM footways.
//
// Detection (data-driven, mirrors the ngo.js alleyCorners convention but is
// independent — ngo.js is FROZEN): a road is an ALLEY when its class is a
// narrow drivable one (residential/service/living_street/pedestrian, width
// < 6.5) or a footway-only class (footway/path/steps, width <= 2.6). An ALLEY
// MOUTH is an alley endpoint that meets another, WIDER-class road within 11 m
// (the same bd2 < 121 search ngo.js uses). Sidewalk-vs-sidewalk crossings are
// rejected (a footway alley meeting a footway/steps crossing, or a < 4 m alley
// meeting a < 4 m footway crossing — that is just a pavement joint, not a
// hẻm door). Scope = the old quarter bbox (same box as ngo.js districtAt 'oq':
// x(-560,230) z(-1130,-240)), midpoint not in water, length 6..420 m.
//
// What gets built at each mouth (hash-picked per mouth, all merged into the
// tile's detA accumulator => ZERO extra draw calls, same contract as ngo.js):
//   ~40% iron gate — concrete posts + caps, two iron leaves folded OPEN at the
//         jambs (passable by design: detA has no colliders, a closed leaf the
//         player walked through would read as a missing-collider bug);
//   ~18% brick arch — brick posts + lintel, tiled hood (dark-green tile like
//         the ngo.js shrine roofs), blank cream number plate on the post
//         (blank on purpose: tile roads carry no names, inventing "Ngõ 12"
//         text would violate the chairman's real-names rule), open iron leaf;
//   ~14% wood gate — set-in posts, one plank leaf shut, one folded open;
//   ~12% boom barrier — steel post + counterweight, boom RAISED (again:
//         passable), rust-red bar;
//   ~16% bollards + worn threshold — many hẻm doors are just two bollards.
// Every mouth also gets a worn threshold slab (darker paving, the swept-clean
// strip real alley doors have).
//
// Budget: <= 16 mouths/tile, <= 2600 det tris/tile, priority tier 0 = drivable
// alleys narrowest-first, tier 1 = footway alleys (stable within tier, like
// ngo.js's tier-0-keeps-data-order rule). Deterministic: every random choice
// comes from hash01 of rounded endpoint coords + tile key.
//
// Wiring: ONE import + ONE call in street.js decorateTile, right after the
// decorateNgo(THREE, data, key, detA) line (F2 section).

// ---- palette (sRGB hex; mirrors ngo.js P where the look must match) --------
const P = {
  conc: 0x9a968c, conc2: 0x8b877d, stain: 0x6e6a5f, moss: 0x59634d,
  iron: 0x3a3f46, ironRust: 0x6a4a38, brick: 0x8a5a44, brick2: 0x7a4c3a,
  hood: 0x46554a, plate: 0xd9d6cc, wood: 0x4a3a2c, wood2: 0x5c4834,
  boom: 0xb5453c, boomTip: 0xd9d6cc, steel: 0x8d9196,
  thr: 0x34373c, thr2: 0x404348, boko: 0x56534b,
};

// ---- helpers (module-local mirrors, same as ngo.js) ------------------------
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
// axis-aligned box (w,h,d) centred at cx,cy,cz, yawed by ry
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
// square-section bar p0->p1, thickness t (used for iron leaves, booms, ridge)
function pushBar(A, p0, p1, t, col) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const L = Math.hypot(dx, dy, dz) || 1;
  let ax = dx / L, ay = dy / L, az = dz / L;              // along
  let rx = ay * 0 - az * 1, ry2 = az * 0 - ax * 0, rz = ax * 1 - ay * 0; // cross(a, worldX or up)
  // reference: world up (0,1,0); if degenerate use world X
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(ay) > 0.9) { ux = 1; uy = 0; uz = 0; }
  rx = uy * az - uz * ay; ry2 = uz * ax - ux * az; rz = ux * ay - uy * ax;
  const rl = Math.hypot(rx, ry2, rz) || 1; rx /= rl; ry2 /= rl; rz /= rl;
  const vx2 = ay * rz - az * ry2, vy2 = az * rx - ax * rz, vz2 = ax * ry2 - ay * rx;
  const h = t / 2;
  const c00 = [p0[0] + rx * h - vx2 * h, p0[1] + ry2 * h - vy2 * h, p0[2] + rz * h - vz2 * h];
  const c10 = [p0[0] - rx * h - vx2 * h, p0[1] - ry2 * h - vy2 * h, p0[2] - rz * h - vz2 * h];
  const c11 = [p0[0] - rx * h + vx2 * h, p0[1] - ry2 * h + vy2 * h, p0[2] - rz * h + vz2 * h];
  const c01 = [p0[0] + rx * h + vx2 * h, p0[1] + ry2 * h + vy2 * h, p0[2] + rz * h + vz2 * h];
  const e00 = [c00[0] + dx, c00[1] + dy, c00[2] + dz];
  const e10 = [c10[0] + dx, c10[1] + dy, c10[2] + dz];
  const e11 = [c11[0] + dx, c11[1] + dy, c11[2] + dz];
  const e01 = [c01[0] + dx, c01[1] + dy, c01[2] + dz];
  pushQuadV(A, c00, c10, e10, e00, col);
  pushQuadV(A, c11, c01, e01, e11, col);
  pushQuadV(A, c10, c11, e11, e10, col);
  pushQuadV(A, c01, c00, e00, e01, col);
  pushQuadV(A, c00, c01, c11, c10, col);
  pushQuadV(A, e10, e11, e01, e00, col);
}
function mergeDet(src, dst) {
  const base = dst.pos.length / 3;
  for (const a of src.pos) dst.pos.push(a);
  for (const a of src.nrm) dst.nrm.push(a);
  for (const a of src.uv) dst.uv.push(a);
  for (const a of src.col) dst.col.push(a);
  for (const a of src.idx) dst.idx.push(a + base);
}
const newTmp = () => ({ pos: [], nrm: [], uv: [], col: [], idx: [] });

// ---- classes / scope (kept in sync with street.js + ngo.js) ----------------
const ALLEY_CLS = new Set(['residential', 'service', 'living_street', 'pedestrian']);
const FOOT_CLS = new Set(['footway', 'path', 'steps']);
const CROSS_CLS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'service',
  'living_street', 'unclassified', 'pedestrian']);
const ROAD_Y = {
  motorway: 0.10, trunk: 0.095, primary: 0.09, secondary: 0.085, tertiary: 0.08,
  unclassified: 0.075, residential: 0.07, living_street: 0.065, service: 0.06,
  pedestrian: 0.055, cycleway: 0.048, track: 0.048, bridleway: 0.048,
  footway: 0.045, path: 0.042, steps: 0.042,
};
const OQ = [-560, 230, -1130, -240]; // ngo.js districtAt('oq') box: x0,x1,z0,z1
const GATE_PER_TILE = 16, GATE_TRIS_CAP = 2600;
// PY09 draw budget (WAVE 29 header: "+6 draw calls"): each gated tile gets one
// detMesh draw from section H (detA was always empty on the live tileGen path —
// see the MP13 arg-shift note in street.js — so this is a scoped, budgeted
// revival, not the pending full revival). Only dense-mouth tiles are gated:
// offline sim on the 9 OQ tiles gives mouths 106/67/53/50/29/13 then 6/6/0, so
// MIN_TILE_MOUTHS=10 selects exactly 6 tiles (a 2x3 block) -> at most 6 new
// draws, all inside the +6 budget, even when all 6 tiles stream at once.
const MIN_TILE_MOUTHS = 10;

// mouth candidates: {x, z, ix, iz, w, tier, len}
function collectMouths(data) {
  const roads = (data.roads || []).filter((r) => r.pts && r.pts.length > 1);
  if (!roads.length) return [];
  const rings = data.water || [];
  const out = [];
  for (const r of roads) {
    const cls = r.cls, w = r.width || 5, pts = r.pts;
    let tier;
    if (ALLEY_CLS.has(cls)) { if (w >= 6.5) continue; tier = 0; }
    else if (FOOT_CLS.has(cls)) { if (w > 2.6) continue; tier = 1; }
    else continue;
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++)
      len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (len < 6 || len > 420) continue;
    const mid = pts[Math.floor(pts.length / 2)];
    if (mid[0] < OQ[0] || mid[0] > OQ[1] || mid[1] < OQ[2] || mid[1] > OQ[3]) continue;
    if (inWater(mid[0], mid[1], rings)) continue;
    for (const [ep, ip] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
      let bq = null, bd = 121, bw = 0, bc = '';
      for (const o of roads) {
        if (o === r || !CROSS_CLS.has(o.cls)) continue;
        const op = o.pts;
        for (let i = 0; i < op.length - 1; i++) {
          const ax = op[i][0], az = op[i][1], dx = op[i + 1][0] - ax, dz = op[i + 1][1] - az;
          const L2 = dx * dx + dz * dz || 1;
          let t = ((ep[0] - ax) * dx + (ep[1] - az) * dz) / L2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = ax + dx * t, qz = az + dz * t;
          const d2 = (qx - ep[0]) * (qx - ep[0]) + (qz - ep[1]) * (qz - ep[1]);
          if (d2 < bd) { bd = d2; bq = [qx, qz]; bw = o.width || 5; bc = o.cls; }
        }
      }
      if (!bq) continue;
      // pavement joints are not hẻm doors:
      if (tier === 1 && FOOT_CLS.has(bc)) continue;
      if (w < 4 && FOOT_CLS.has(bc) && bw < 4) continue;
      let ix = ip[0] - ep[0], iz = ip[1] - ep[1];
      const L = Math.hypot(ix, iz) || 1; ix /= L; iz /= L;
      out.push({ x: ep[0], z: ep[1], ix, iz, w, tier, len, y0: ROAD_Y[cls] !== undefined ? ROAD_Y[cls] : 0.06 });
    }
  }
  // dedupe: one gate per 4.5 m cluster (two alley ends at one crossing share a door)
  const kept = [];
  for (const m of out) {
    let dup = false;
    for (const k of kept) if (Math.abs(k.x - m.x) < 4.5 && Math.abs(k.z - m.z) < 4.5) { dup = true; break; }
    if (!dup) kept.push(m);
  }
  // priority: drivable alleys first, narrowest first, longest first; stable within tier
  kept.sort((a, b) => a.tier - b.tier || a.w - b.w || b.len - a.len);
  return kept;
}

// mouth-local frame: place(u=lateral, v=inward, y=above y0) -> world triple
function frameOf(m) {
  const gx = m.x + m.ix * 0.7, gz = m.z + m.iz * 0.7;
  const lx = m.iz, lz = -m.ix;
  return {
    ry: Math.atan2(m.ix, m.iz),
    p: (u, v, y) => [gx + lx * u + m.ix * v, m.y0 + y, gz + lz * u + m.iz * v],
  };
}

// ---- variant builders (all push into A = tmp det array) --------------------
function threshold(F, gw, A, col) {
  const e = gw / 2 + 0.45;
  pushQuadV(A, F.p(-e, -0.55, 0.012), F.p(e, -0.55, 0.012), F.p(e, 1.15, 0.012), F.p(-e, 1.15, 0.012), col, [0, 1, 0]);
}
// two iron leaves folded open against the jambs (passable: detA has no colliders)
function ironLeaves(F, gw, A, col, pl0) {
  const pl = Math.max(0.6, gw / 2 - 0.18) * (pl0 || 1);
  for (const s of [-1, 1]) {
    const uh = s * (gw / 2 + 0.02);           // hinge lateral offset
    const dv = 0.94 * pl, du = s * 0.30 * pl; // folded: mostly inward, leaning to the side wall
    const top0 = F.p(uh, 0.06, 1.28), top1 = F.p(uh + du, dv, 1.20);
    const bot0 = F.p(uh, 0.06, 0.16), bot1 = F.p(uh + du, dv, 0.13);
    pushBar(A, top0, top1, 0.055, col);
    pushBar(A, bot0, bot1, 0.055, col);
    for (const f of [0.34, 0.67]) {           // balusters between the rails
      const t0 = [top0[0] + (top1[0] - top0[0]) * f, top0[1] + (top1[1] - top0[1]) * f, top0[2] + (top1[2] - top0[2]) * f];
      const b0 = [bot0[0] + (bot1[0] - bot0[0]) * f, bot0[1] + (bot1[1] - bot0[1]) * f, bot0[2] + (bot1[2] - bot0[2]) * f];
      pushBar(A, b0, t0, 0.04, col);
    }
  }
}
function gateIron(F, gw, A, k) {
  for (const s of [-1, 1]) {
    pushBox(A, ...F.p(s * (gw / 2 + 0.15), 0, 0.85), 0.28, 1.7, 0.28, rgb(P.conc), F.ry);
    pushBox(A, ...F.p(s * (gw / 2 + 0.15), 0, 1.74), 0.37, 0.08, 0.37, rgb(P.conc2), F.ry);
    pushBox(A, ...F.p(s * (gw / 2 + 0.15), 0, 1.84), 0.1, 0.12, 0.1, rgb(P.stain), F.ry);
    if (hash01(k + ':m' + s) < 0.3) // damp moss streak at the base
      pushBox(A, ...F.p(s * (gw / 2 + 0.15) + 0.15 * s, -0.13, 0.3), 0.03, 0.5, 0.2, rgb(P.moss, 0.9), F.ry);
  }
  ironLeaves(F, gw, A, rgb(hash01(k + ':i') < 0.25 ? P.ironRust : P.iron));
  threshold(F, gw, A, rgb(P.thr));
}
function gateArch(F, gw, A, k) {
  for (const s of [-1, 1]) {
    pushBox(A, ...F.p(s * (gw / 2 + 0.24), 0, 1.1), 0.44, 2.2, 0.44, rgb(s < 0 ? P.brick : P.brick2), F.ry);
    pushBox(A, ...F.p(s * (gw / 2 + 0.24), 0, 0.09), 0.54, 0.18, 0.54, rgb(P.brick2), F.ry);
  }
  pushBox(A, ...F.p(0, 0, 2.32), gw + 0.92, 0.2, 0.46, rgb(P.brick2), F.ry);
  // tiled hood: two slopes eave->ridge, dark-green tile like the ngo shrine roofs
  const eu = gw / 2 + 0.72;
  const c = rgb(P.hood);
  pushQuadV(A, F.p(-eu, -0.56, 2.5), F.p(eu, -0.56, 2.5), F.p(eu, 0, 2.84), F.p(-eu, 0, 2.84), c);
  pushQuadV(A, F.p(eu, 0.56, 2.5), F.p(-eu, 0.56, 2.5), F.p(-eu, 0, 2.84), F.p(eu, 0, 2.84), c);
  pushBar(A, F.p(-eu - 0.06, 0, 2.87), F.p(eu + 0.06, 0, 2.87), 0.1, rgb(P.hood, 0.72));
  // blank cream number plate on the left post face (no name data -> no invented text)
  const pu = -(gw / 2 + 0.24);
  pushQuadV(A, F.p(pu - 0.14, -0.235, 1.28), F.p(pu + 0.14, -0.235, 1.28),
    F.p(pu + 0.14, -0.235, 1.5), F.p(pu - 0.14, -0.235, 1.5), rgb(P.plate), [0, 0, 0]);
  ironLeaves(F, gw - 0.1, A, rgb(P.iron), 0.92);
  threshold(F, gw, A, rgb(P.thr2));
  void k;
}
function gateWood(F, gw, A, k) {
  for (const s of [-1, 1])
    pushBox(A, ...F.p(s * (gw / 2 + 0.07), 0, 0.75), 0.14, 1.5, 0.14, rgb(P.wood), F.ry);
  // shut leaf (3 warped planks) on the left, folded-open leaf on the right
  for (let i = 0; i < 3; i++) {
    const y = 0.42 + i * 0.36;
    pushBox(A, ...F.p(-gw / 4 - 0.02, 0.03 + (hash01(k + ':w' + i) - 0.5) * 0.06, y),
      gw / 2 - 0.14, 0.27, 0.045, rgb(i % 2 ? P.wood2 : P.wood), F.ry + (hash01(k + ':q' + i) - 0.5) * 0.07);
  }
  const pl = Math.max(0.6, gw / 2 - 0.18);
  for (const [y0, y1] of [[1.28, 1.02], [0.52, 0.42]]) {
    const a = F.p(gw / 2 + 0.05, 0.06, y0), b = F.p(gw / 2 + 0.05 + pl * 0.3, pl * 0.94, y1);
    pushBar(A, a, b, 0.06, rgb(P.wood2));
  }
  const st = F.p(0, 0.35, 0.045);
  pushBox(A, st[0], st[1], st[2], gw + 0.7, 0.09, 0.9, rgb(P.conc2), F.ry); // stone threshold slab
  threshold(F, gw, A, rgb(P.thr));
}
function gateBoom(F, gw, A) {
  const pu = gw / 2 + 0.18;
  pushBox(A, ...F.p(pu, 0, 0.035), 0.44, 0.07, 0.44, rgb(P.boko), F.ry);
  pushBox(A, ...F.p(pu, 0, 0.58), 0.3, 1.1, 0.3, rgb(P.steel), F.ry);
  pushBox(A, ...F.p(pu, 0.34, 0.92), 0.26, 0.26, 0.46, rgb(P.boko), F.ry); // counterweight
  // raised boom, red/white/red segments at ~55 deg
  const L = Math.min(gw + 0.3, 3.4), ang = 0.96; // rad ~55deg
  const u0 = pu - 0.12, y0 = 1.06;
  const tip = [u0 - Math.cos(ang) * L, y0 + Math.sin(ang) * L];
  const segs = [[0, 0.36, P.boom], [0.36, 0.7, P.boomTip], [0.7, 1, P.boom]];
  for (const [f0, f1, col] of segs) {
    const a = F.p(u0 - (u0 - tip[0]) * f0, 0.1, y0 + (tip[1] - y0) * f0);
    const b = F.p(u0 - (u0 - tip[0]) * f1, 0.14, y0 + (tip[1] - y0) * f1);
    pushBar(A, a, b, 0.085, rgb(col));
  }
  threshold(F, gw, A, rgb(P.thr));
}
function gateBollards(F, gw, A, k) {
  for (const s of [-1, 1]) {
    pushBox(A, ...F.p(s * (gw / 2 - 0.3), 0.12, 0.36), 0.17, 0.72, 0.17, rgb(P.iron), F.ry);
    pushBox(A, ...F.p(s * (gw / 2 - 0.3), 0.12, 0.75), 0.22, 0.07, 0.22, rgb(P.steel), F.ry);
    if (hash01(k + ':b') < 0.4) // sticker paper leftovers
      pushBox(A, ...F.p(s * (gw / 2 - 0.3) + 0.09 * s, 0.12, 0.42), 0.012, 0.16, 0.12, rgb(P.plate, 0.8), F.ry);
  }
  threshold(F, gw, A, rgb(P.thr));
}

// ---- entry point (wired from street.js decorateTile, next to decorateNgo) ---
export function decorateNgoGates(data, key, detA) {
  const mouths = collectMouths(data);
  if (mouths.length < MIN_TILE_MOUTHS) return 0; // draw budget: <=6 gated tiles
  let budget = GATE_PER_TILE, tris = 0, placed = 0;
  for (const m of mouths) {
    if (budget <= 0) break;
    const k = key + ':gt' + m.x.toFixed(1) + m.z.toFixed(1);
    const gw = Math.min(5.5, Math.max(2.4, m.w + 1.0));
    const F = frameOf(m);
    const A = newTmp();
    const h = hash01(k + ':v');
    if (h < 0.40) gateIron(F, gw, A, k);
    else if (h < 0.58) gateArch(F, gw, A, k);
    else if (h < 0.72) gateWood(F, gw, A, k);
    else if (h < 0.84) gateBoom(F, gw, A);
    else gateBollards(F, gw, A, k);
    const n = A.idx.length / 3;
    if (n <= 0 || tris + n > GATE_TRIS_CAP) continue;
    mergeDet(A, detA);
    tris += n; budget--; placed++;
  }
  return placed;
}