// road_clear_fix.js — TR02: the common "no building on a road" check + fix.
// Spec: BACKLOG.md TR02 (houses standing in the middle of roads). Pure JS
// (no THREE, no imports) so it can be exercised offline. The SAME metric is
// replicated in perf_bench/tr02_audit.cjs (--fix) — keep both in sync.
//
// Metric (identical to the audit): carriageway = segment {ax,az,bx,bz,hw};
// building footprint = ring polygon; sample the perimeter every STEP = 0.5 m
// plus the ring vertices and the centroid; depth = hw - distToSegment; a
// building hits a road when its worst-sample depth > D0 = 0.5 m.
// Fix order per building: shrink toward its centre (geometric, floor 0.5) ->
// shift straight away from the worst segment (0.5 m steps, max 12 m) -> drop.
// Roads whose segment midpoint lies inside a landmark ring are suppressed by
// B1 (ctx.inLm) and never rendered, so they never trigger a fix.
'use strict';

export const CARR = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary',
  'tertiary_link', 'residential', 'service', 'living_street', 'unclassified', 'trunk',
  'trunk_link', 'track', 'pedestrian']);
export const D0 = 0.5;    // hit threshold (m)
export const STEP = 0.5;  // perimeter sample step (m)
const CELL = 32;          // segment grid cell (m)

export function makeIdx() { return { segs: [], grid: new Map() }; }

export function addSeg(idx, ax, az, bx, bz, hw, cls) {
  const k = idx.segs.length;
  idx.segs.push({ ax, az, bx, bz, hw, cls, w: hw * 2 });
  const m = hw + D0 + 6;
  const i0 = Math.floor((Math.min(ax, bx) - m) / CELL), i1 = Math.floor((Math.max(ax, bx) + m) / CELL);
  const j0 = Math.floor((Math.min(az, bz) - m) / CELL), j1 = Math.floor((Math.max(az, bz) + m) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const key = i * 92821 + j;
    let c = idx.grid.get(key); if (!c) idx.grid.set(key, c = []);
    c.push(k);
  }
  return idx;
}

// graph.json {nodes:[{x,z}], edges:[{a,b,cls,w,bridge}]} -> idx. Carriageway
// classes only; bridge edges dropped (decks are an exclusion, spec TR02).
export function buildRoadSegs(graph) {
  const idx = makeIdx();
  if (!graph) return idx;
  const nd = graph.nodes || [];
  for (const e of graph.edges || []) {
    if (!CARR.has(e.cls) || e.bridge) continue;
    const a = nd[e.a], b = nd[e.b];
    if (!a || !b) continue;
    addSeg(idx, a.x, a.z, b.x, b.z, (e.w || 5) / 2, e.cls);
  }
  return idx;
}

// per-tile data.roads [{cls, width, bridge, pts:[[x,z],...]}] -> idx (adds in place)
export function addTileRoads(idx, roads) {
  for (const r of roads || []) {
    if (!CARR.has(r.cls) || r.bridge) continue;
    const pts = r.pts || []; const hw = (r.width || 5) / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      addSeg(idx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw, r.cls);
    }
  }
  return idx;
}

// road_tile_segs.json {cls:[names], segs:[[ax,az,bx,bz,hw,clsIdx],...]} -> idx (adds
// in place). Global tile-road asset (perf_bench/tr02_gen_road_segs.cjs): a boundary
// road is recorded in only ONE tile's JSON, so own-tile + graph views miss it; the
// asset merges the full network into the startup roadSegs deterministically.
export function addAssetRoads(idx, asset) {
  const cls = (asset && asset.cls) || null;
  for (const s of (asset && asset.segs) || []) {
    if (!s || s.length < 6) continue;
    const c = cls ? cls[s[5]] : null;
    if (c == null || !CARR.has(c)) continue;
    addSeg(idx, +s[0], +s[1], +s[2], +s[3], +s[4], c);
  }
  return idx;
}

function segDepth(s, x, z) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((x - s.ax) * dx + (z - s.az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = s.ax + dx * t - x, ez = s.az + dz * t - z;
  return s.hw - Math.hypot(ex, ez);
}

// worst segment depth at one point, across one index
export function depthIn(idx, x, z) {
  if (!idx) return { d: -1e9, s: null };
  const c = idx.grid.get(Math.floor(x / CELL) * 92821 + Math.floor(z / CELL));
  let best = -1e9, bs = null;
  if (c) for (const k of c) {
    const d = segDepth(idx.segs[k], x, z);
    if (d > best) { best = d; bs = idx.segs[k]; }
  }
  return { d: best, s: bs };
}

// worst sample over the whole ring (vertices + perimeter/STEP + centroid),
// across an array of indices. Sampling is IDENTICAL to tr02_audit.cjs audit().
export function ringDepth(idxs, ring) {
  const pts = ring.slice();
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  pts.push([cx / ring.length, cz / ring.length]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.floor(L / STEP);
    for (let k = 0; k < n; k++) pts.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
  }
  let maxD = -1e9, best = null;
  for (const [x, z] of pts) for (const idx of idxs) {
    const r = depthIn(idx, x, z);
    if (r.d > maxD) { maxD = r.d; best = r.s; }
  }
  return { d: maxD, s: best };
}

// house_kit rectCorners convention: world = [cx + lx*cs + lz*sn, cz - lx*sn + lz*cs]
export function rectPoly(cx, cz, w, d, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry), hw = w / 2, hd = d / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const lx = a * hw, lz = b * hd;
    return [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
  });
}

function finiteRing(ring) {
  if (!ring || ring.length < 4) return false;
  for (const p of ring) if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;
  return true;
}

// True when the ring really sits on a visible carriageway (> D0 m, and the
// worst segment is not suppressed under a landmark ring by B1).
export function ringOnRoad(idxs, ring, inLm) {
  if (!finiteRing(ring)) return { hit: false, d: -1e9, s: null };
  const w = ringDepth(idxs, ring);
  if (w.d <= D0) return { hit: false, d: w.d, s: w.s };
  if (w.s && inLm && inLm((w.s.ax + w.s.bx) / 2, (w.s.az + w.s.bz) / 2))
    return { hit: false, d: w.d, s: w.s, supp: true };
  return { hit: true, d: w.d, s: w.s };
}

function ringBB(ring) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const p of ring) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
  }
  return [x0, z0, x1, z1];
}

// shrink -> shift -> drop; `centre` = [cx, cz]; returns a new ring or null.
function clearRing(ring, idxs, inLm, centre, stats) {
  const bb = ringBB(ring), cx = centre ? centre[0] : (bb[0] + bb[2]) / 2, cz = centre ? centre[1] : (bb[1] + bb[3]) / 2;
  for (let s = 0.85; s >= 0.5; s *= 0.85) {
    const r2 = ring.map((p) => [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]);
    if (!ringOnRoad(idxs, r2, inLm).hit) { stats.shrunk++; return r2; }
  }
  const w = ringDepth(idxs, ring);
  if (w.s) {
    const s = w.s;
    const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz;
    let t = L2 > 0 ? ((cx - s.ax) * dx + (cz - s.az) * dz) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    let ux = cx - (s.ax + dx * t), uz = cz - (s.az + dz * t);
    const ul = Math.hypot(ux, uz);
    if (ul <= 1e-6 && L2 > 0) { ux = -dz / Math.sqrt(L2); uz = dx / Math.sqrt(L2); } // centroid on the segment: slide along the normal
    else if (ul > 1e-6) { ux /= ul; uz /= ul; }
    if (ul > 1e-6 || L2 > 0) {
      for (let k = 1; k <= 24; k++) {
        const r2 = ring.map((p) => [p[0] + ux * k * 0.5, p[1] + uz * k * 0.5]);
        if (!ringOnRoad(idxs, r2, inLm).hit) { stats.shifted++; return r2; }
      }
    }
  }
  stats.dropped++;
  return null;
}

// TR02 common check for tile buildings (index.js bData): every building whose
// real footprint overlaps a visible carriageway by > D0 is shrunk, shifted or
// dropped. `roads` = per-tile data.roads; `ctx.roadSegs` = global graph index
// (buildRoadSegs); `ctx.inLm` = B1 landmark-road suppression predicate.
// Returns { buildings, stats }.
export function clearRoads(buildings, roads, ctx) {
  const gidx = (ctx && ctx.roadSegs) || null;
  const inLm = (ctx && ctx.inLm) || null;
  const tidx = addTileRoads(makeIdx(), roads);
  const idxs = gidx ? [tidx, gidx] : [tidx];
  const stats = { checked: 0, shrunk: 0, shifted: 0, dropped: 0 };
  const out = [];
  for (const b of buildings || []) {
    if (!b) continue;
    if (!b.ring || !finiteRing(b.ring)) { out.push(b); continue; }
    stats.checked++;
    if (!ringOnRoad(idxs, b.ring, inLm).hit) { out.push(b); continue; }
    const fixed = clearRing(b.ring, idxs, inLm, null, stats);
    out.push(fixed ? Object.assign({}, b, { ring: fixed }) : null);
  }
  // drop() removed nulls
  const kept = [];
  for (const b of out) if (b !== null) kept.push(b);
  kept.lastStats = stats;
  return { buildings: kept, stats };
}

// TR02 source fix for named places (landmarks.json `places` -> places.js):
// shrink toward the ring centroid, else shift, else drop (place not built).
// Takes the ORIGINAL places array and never mutates it; returns { places, stats }.
export function fixPlacesRings(places, idx) {
  const idxs = idx ? [idx] : [];
  const stats = { checked: 0, shrunk: 0, shifted: 0, dropped: 0 };
  const out = [];
  for (const p of places || []) {
    if (!p || !p.ring || !finiteRing(p.ring)) { out.push(p); continue; }
    stats.checked++;
    if (!ringOnRoad(idxs, p.ring).hit) { out.push(p); continue; }
    let cx = 0, cz = 0;
    for (const q of p.ring) { cx += q[0]; cz += q[1]; }
    const fixed = clearRing(p.ring, idxs, null, [cx / p.ring.length, cz / p.ring.length], stats);
    if (fixed) out.push(Object.assign({}, p, { ring: fixed }));
  }
  return { places: out, stats };
}