#!/usr/bin/env node
// tools/osm/build.mjs — build the game's OSM tileset from raw Overpass downloads.
// Prereq: tools/osm/fetch.sh populated tools/osm/cache/. Emits assets/osm/*.
// Usage: node tools/osm/build.mjs   (CPU-heavy; run on the build server)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, 'cache');
const OUT = path.resolve(HERE, '..', '..', 'assets', 'osm');

// ---------- projection: equirectangular metres around Hoan Kiem lake ----------
const LAT0 = 21.0288, LON0 = 105.8525;
const MPLON = 111320 * Math.cos(LAT0 * Math.PI / 180); // m per deg lon
const MPLAT = 110574;                                  // m per deg lat
const BBOX = { lat0: 21.010, lat1: 21.075, lon0: 105.805, lon1: 105.870 };
const px = (lon) => (lon - LON0) * MPLON;
const pz = (lat) => -(lat - LAT0) * MPLAT; // z = south+
const WX0 = px(BBOX.lon0), WX1 = px(BBOX.lon1);
const WZ0 = pz(BBOX.lat1), WZ1 = pz(BBOX.lat0);
const TILE = 500;

// ---------- road classes ----------
const DRIVABLE = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link',
  'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary',
  'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian']);
const RENDER_ONLY = new Set(['footway', 'path', 'steps', 'cycleway', 'track', 'bridleway']);
const WIDTHS = {
  motorway: 12, trunk: 11, primary: 9.5, secondary: 8.5, tertiary: 7.5,
  unclassified: 6.5, residential: 5.5, living_street: 4.5, service: 4,
  pedestrian: 7, footway: 1.8, path: 1.5, steps: 1.2, cycleway: 2.4,
  track: 2.6, bridleway: 2.2,
};
// drop order when the tileset blows the 25 MB budget
const DROP_ORDER = ['bridleway', 'steps', 'path', 'track', 'cycleway', 'footway'];

// ---------- small helpers ----------
function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 100000 / 100000;
}
const r1 = (v) => Math.round(v * 10) / 10;
const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };

// Ramer-Douglas-Peucker (iterative), tol in metres
function dp(pts, tol) {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1; keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const ax = pts[a][0], az = pts[a][1];
    const dx = pts[b][0] - ax, dz = pts[b][1] - az;
    const len2 = dx * dx + dz * dz || 1e-12;
    let best = tol * tol, bi = -1;
    for (let i = a + 1; i < b; i++) {
      let t = ((pts[i][0] - ax) * dx + (pts[i][1] - az) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + t * dx - pts[i][0], qz = az + t * dz - pts[i][1];
      const d2 = qx * qx + qz * qz;
      if (d2 > best) { best = d2; bi = i; }
    }
    if (bi >= 0) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function ringArea(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}
function bboxOf(pts) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of pts) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
  }
  return { x0, z0, x1, z1 };
}
function closeRing(ring) {
  if (ring.length && dist2(ring[0][0], ring[0][1], ring[ring.length - 1][0], ring[ring.length - 1][1]) > 0.01)
    ring.push([ring[0][0], ring[0][1]]);
  return ring;
}
function centroid(ring) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const f = p[0] * q[1] - q[0] * p[1];
    a += f; cx += (p[0] + q[0]) * f; cz += (p[1] + q[1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    let sx = 0, sz = 0;
    for (const p of ring) { sx += p[0]; sz += p[1]; }
    return [sx / ring.length, sz / ring.length];
  }
  a *= 0.5;
  return [cx / (6 * a), cz / (6 * a)];
}

// Liang-Barsky: clip one segment to rect -> [t0,t1] or null
function segClip(a, b, R) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const P = [-dx, dx, -dz, dz];
  const Q = [a[0] - R.x0, R.x1 - a[0], a[1] - R.z0, R.z1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (P[i] === 0) { if (Q[i] < 0) return null; continue; }
    const t = Q[i] / P[i];
    if (P[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [t0, t1];
}
// clip a polyline to a rect -> fragments (each >= 2 pts)
function clipPolyline(pts, R) {
  const frags = [];
  let cur = [];
  const near = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  for (let i = 0; i < pts.length - 1; i++) {
    const t = segClip(pts[i], pts[i + 1], R);
    if (!t) { if (cur.length >= 2) frags.push(cur); cur = []; continue; }
    const ex = pts[i + 1][0] - pts[i][0], ez = pts[i + 1][1] - pts[i][1];
    const p0 = [pts[i][0] + ex * t[0], pts[i][1] + ez * t[0]];
    const p1 = [pts[i][0] + ex * t[1], pts[i][1] + ez * t[1]];
    if (cur.length === 0) cur.push(p0);
    else if (!near(cur[cur.length - 1], p0)) { frags.push(cur); cur = [p0]; }
    cur.push(p1);
    if (t[1] >= 1 - 1e-9) { if (cur.length >= 2) frags.push(cur); cur = []; }
  }
  if (cur.length >= 2) frags.push(cur);
  return frags;
}
// Sutherland-Hodgman: clip a polygon (ring) to an axis-aligned rect
function clipRing(ring, R) {
  let out = ring;
  const inside = (p, e) => e === 0 ? p[0] >= R.x0 : e === 1 ? p[0] <= R.x1 : e === 2 ? p[1] >= R.z0 : p[1] <= R.z1;
  const inter = (p, q, e) => {
    if (e === 0) return [R.x0, p[1] + (q[1] - p[1]) * (R.x0 - p[0]) / (q[0] - p[0])];
    if (e === 1) return [R.x1, p[1] + (q[1] - p[1]) * (R.x1 - p[0]) / (q[0] - p[0])];
    if (e === 2) return [p[0] + (q[0] - p[0]) * (R.z0 - p[1]) / (q[1] - p[1]), R.z0];
    return [p[0] + (q[0] - p[0]) * (R.z1 - p[1]) / (q[1] - p[1]), R.z1];
  };
  for (let e = 0; e < 4 && out.length >= 3; e++) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const p = inp[i], q = inp[(i + 1) % inp.length];
      const pi = inside(p, e), qi = inside(q, e);
      if (pi) { out.push(p); if (!qi) out.push(inter(p, q, e)); }
      else if (qi) out.push(inter(p, q, e));
    }
  }
  return out.length >= 3 ? out : null;
}
function pointInRing(x, z, ring) {
  let inn = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inn = !inn;
  }
  return inn;
}

// ---------- cache loading ----------
function loadCache(names) {
  const els = new Map();
  let missing = 0;
  for (const n of names) {
    const f = path.join(CACHE, n + '.json');
    if (!fs.existsSync(f)) { console.warn('WARN missing cache:', n); missing++; continue; }
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const e of j.elements || []) els.set(e.type + '/' + e.id, e);
  }
  if (missing) console.warn(`WARN ${missing} cache file(s) missing — run fetch.sh first`);
  return [...els.values()];
}
const wayPts = (el) => (el.geometry || []).map((g) => [px(g.lon), pz(g.lat)]);
function outerRings(el) {
  if (el.type !== 'relation') return [wayPts(el)];
  const rings = [];
  for (const m of el.members || [])
    if (m.role !== 'inner' && m.geometry && m.geometry.length > 3)
      rings.push(m.geometry.map((g) => [px(g.lon), pz(g.lat)]));
  return rings;
}

// ---------- parse features ----------
const roads = [], buildings = [], waters = [], greens = [], rails = [], pois = [];
const bnames = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) bnames.push(`buildings_b${r}${c}`);
const RAW = loadCache(['roads_q1', 'roads_q2', 'roads_q3', 'roads_q4', ...bnames,
  'water', 'green', 'pois', 'rail']);

for (const el of RAW) {
  const t = el.tags || {};
  if (el.type === 'node') {
    const kind = t.amenity || t.shop || t.historic || t.tourism;
    if (kind && t.name && el.lat != null)
      pois.push({ kind, name: t.name, x: r1(px(el.lon)), z: r1(pz(el.lat)) });
    continue;
  }
  const isBridge = !!(t.bridge && t.bridge !== 'no') || (parseInt(t.layer) || 0) > 0;

  if (t.building && t.building !== 'no') {
    for (const ring0 of outerRings(el)) {
      if (ring0.length < 4) continue;
      closeRing(ring0);
      const ring = dp(ring0, 0.5);
      if (ring.length < 4) continue;
      const bb = bboxOf(ring);
      if ((bb.x1 - bb.x0) * (bb.z1 - bb.z0) < 25) continue; // skip hut-sized
      let levels = parseInt(t['building:levels']) || 0;
      let h = parseFloat(t.height);
      if (!isFinite(h) || h <= 0) {
        if (!levels) levels = 3 + Math.floor(hash01('b' + el.id) * 3); // tube houses 3-5
        h = levels * 3.2;
      }
      h = Math.min(Math.max(h, 3), 150);
      if (!levels) levels = Math.max(1, Math.round(h / 3.2));
      buildings.push({
        ring: ring.map((p) => [r1(p[0]), r1(p[1])]),
        h: r1(h), levels, kind: t.building === 'yes' ? 'blk' : t.building,
      });
    }
    continue;
  }
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.natural === 'glacier') {
    const kind = t.waterway === 'riverbank' ? 'river' : (t.water || (t.natural === 'water' ? 'lake' : 'reservoir'));
    for (const ring0 of outerRings(el)) {
      if (ring0.length < 4) continue;
      closeRing(ring0);
      const ring = dp(ring0, 0.5);
      if (ring.length < 4 || ringArea(ring) < 60) continue;
      waters.push({ kind, ring: ring.map((p) => [r1(p[0]), r1(p[1])]) });
    }
    continue;
  }
  const gk = t.leisure === 'park' ? 'park' : t.leisure === 'garden' ? 'garden'
    : t.landuse === 'grass' ? 'grass' : t.landuse === 'forest' ? 'forest'
      : t.leisure === 'recreation_ground' ? 'park' : null;
  if (gk) {
    for (const ring0 of outerRings(el)) {
      if (ring0.length < 4) continue;
      closeRing(ring0);
      const ring = dp(ring0, 0.5);
      if (ring.length < 4 || ringArea(ring) < 100) continue;
      greens.push({ kind: gk, ring: ring.map((p) => [r1(p[0]), r1(p[1])]) });
    }
    continue;
  }
  if (t.railway === 'rail' && el.type !== 'relation') {
    const pts = dp(wayPts(el), 0.5);
    if (pts.length >= 2) rails.push({ pts: pts.map((p) => [r1(p[0]), r1(p[1])]) });
    continue;
  }
  if (t.highway && (DRIVABLE.has(t.highway) || RENDER_ONLY.has(t.highway))) {
    if (el.type === 'relation') continue; // road relations: skip (junction loops only)
    const pts0 = wayPts(el);
    if (pts0.length < 2) continue;
    const pts = dp(pts0, 0.5);
    if (pts.length < 2) continue;
    const cls = t.highway;
    const lanes = parseInt(t.lanes) || 0;
    const oneway = (t.oneway === '1' || t.oneway === 'yes') ? 1 : (t.oneway === '-1' ? -1 : 0);
    const width = r1(parseFloat(t.width) || (lanes ? Math.max(3, lanes * 3.3) : (WIDTHS[cls] || 5)));
    roads.push({ cls, lanes, oneway, bridge: isBridge, width, pts, name: t.name || '' });
  }
}
// dedupe pois
{
  const seen = new Set();
  const uniq = [];
  for (const p of pois) {
    const k = p.kind + '|' + p.name + '|' + Math.round(p.x) + '|' + Math.round(p.z);
    if (seen.has(k)) continue;
    seen.add(k); uniq.push(p);
  }
  pois.length = 0; pois.push(...uniq);
}
console.log(`parsed: roads=${roads.length} buildings=${buildings.length} water=${waters.length} green=${greens.length} rail=${rails.length} pois=${pois.length}`);

// ---------- nav bridges (rendered + physics globally, not in tiles) ----------
const bridges = [];
for (const r of roads) {
  if (!r.bridge) continue;
  const span = (() => { let L = 0; for (let i = 0; i < r.pts.length - 1; i++) L += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); return L; })();
  const layer = 1; // tag layer>0 assumed (bridge tag alone => at-grade overpass)
  let deckY = DRIVABLE.has(r.cls)
    ? (span > 250 ? 7 : 5.5) // 7 m matches the traffic module's hardcoded Long Bien train height
    : 2.5; // footbridge
  const ramp = Math.min(120, deckY * 15);
  // cumulative lengths
  const cum = [0];
  for (let i = 0; i < r.pts.length - 1; i++)
    cum.push(cum[i] + Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]));
  const L = cum[cum.length - 1];
  const pts = r.pts.map((p, i) => {
    const d = Math.min(cum[i], L - cum[i]);
    const u = Math.min(1, d / ramp);
    const y = deckY * (u * u * (3 - 2 * u));
    return [r1(p[0]), r1(p[1]), r1(y)];
  });
  bridges.push({ cls: r.cls, w: r.width, oneway: r.oneway, drivable: DRIVABLE.has(r.cls) ? 1 : 0, deckY, ramp, span: r1(L), pts });
  r._noTile = true; // bridge ways are drawn from nav.json, not tiles
}
console.log(`bridges: ${bridges.length} (drivable ${bridges.filter((b) => b.drivable).length})`);

// ---------- road graph (drivable ways; T-junctions cut so traffic can turn) ----------
const gRoads = roads.filter((r) => DRIVABLE.has(r.cls));
// segment bucket grid for endpoint-on-segment queries
const SEG_CELL = 20;
const segGrid = new Map();
function segCells(bb) {
  const out = [];
  for (let i = Math.floor(bb.x0 / SEG_CELL); i <= Math.floor(bb.x1 / SEG_CELL); i++)
    for (let j = Math.floor(bb.z0 / SEG_CELL); j <= Math.floor(bb.z1 / SEG_CELL); j++)
      out.push(i + ':' + j);
  return out;
}
const segs = []; // {ri, i, ax,az,bx,bz, cells}
for (let ri = 0; ri < gRoads.length; ri++) {
  const pts = gRoads[ri].pts;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const bb = { x0: Math.min(ax, bx), z0: Math.min(az, bz), x1: Math.max(ax, bx), z1: Math.max(az, bz) };
    const s = { ri, i, ax, az, bx, bz, cells: segCells(bb) };
    segs.push(s);
    for (const c of s.cells) {
      let a = segGrid.get(c);
      if (!a) { a = []; segGrid.set(c, a); }
      a.push(s);
    }
  }
}
// projection of point p onto segment s -> {d (arc dist along road), x, z, dist}
function projOn(p, s, ri) {
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  const len2 = dx * dx + dz * dz || 1e-12;
  let t = ((p[0] - s.ax) * dx + (p[1] - s.az) * dz) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = s.ax + t * dx, z = s.az + t * dz;
  const dist = Math.hypot(p[0] - x, p[1] - z);
  const pts = gRoads[ri].pts;
  let cum = 0;
  for (let k = 0; k < s.i; k++) cum += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
  cum += t * Math.sqrt(len2);
  return { d: cum, x, z, dist };
}
// cut points per road: endpoints + projections of other-road endpoints within 6 m
function roadLen(pts) {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return L;
}
const cuts = gRoads.map((r) => [{ d: 0, x: r.pts[0][0], z: r.pts[0][1] }]);
const lastI = gRoads.map((r) => r.pts.length - 1);
for (let ri = 0; ri < gRoads.length; ri++) {
  const r = gRoads[ri];
  cuts[ri].push({ d: roadLen(r.pts), x: r.pts[lastI[ri]][0], z: r.pts[lastI[ri]][1] });
}
const CUT_R2 = 6 * 6;
for (let ri = 0; ri < gRoads.length; ri++) {
  const r = gRoads[ri];
  for (const end of [0, lastI[ri]]) {
    const p = r.pts[end];
    const bb = { x0: p[0] - 7, z0: p[1] - 7, x1: p[0] + 7, z1: p[1] + 7 };
    const seenS = new Set();
    for (const c of segCells(bb)) {
      const arr = segGrid.get(c);
      if (!arr) continue;
      for (const s of arr) {
        if (s.ri === ri && (s.i === end - 1 || s.i === end)) continue; // own adjacent segments
        const key = s.ri + '/' + s.i;
        if (seenS.has(key)) continue;
        seenS.add(key);
        const pr = projOn(p, s, s.ri);
        if (pr.dist * pr.dist <= CUT_R2 && pr.d > 1 && pr.d < 1e17) cuts[s.ri].push(pr);
      }
    }
  }
}
// nodes: quantize cut points, union-find merge anything closer than 6 m
const nodeKey = new Map(); // quantized key -> node idx (after merge)
const rawNodes = []; // {x,z,sumX,sumZ,n}
function qkey(x, z) { return Math.round(x / 3) + ':' + Math.round(z / 3); }
function addRawNode(x, z) {
  const k = qkey(x, z);
  let n = nodeKey.get(k);
  if (n === undefined) { n = rawNodes.length; rawNodes.push({ x, z, sx: 0, sz: 0, n: 0 }); nodeKey.set(k, n); }
  rawNodes[n].sx += x; rawNodes[n].sz += z; rawNodes[n].n++;
  return n;
}
for (let ri = 0; ri < gRoads.length; ri++) {
  const cs = cuts[ri].filter((c) => isFinite(c.d)).sort((a, b) => a.d - b.d);
  // dedupe cuts closer than 1.5 m along the same road
  const ded = [];
  let lastD = -99;
  for (const c of cs) { if (c.d - lastD > 1.5) { ded.push(c); lastD = c.d; } }
  if (ded.length < 2) { gRoads[ri]._skip = true; continue; }
  gRoads[ri]._cuts = ded.map((c) => addRawNode(c.x, c.z));
}
// union-find over raw nodes within 6 m
const parent = rawNodes.map((_, i) => i);
function find(i) { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
function union(i, j) { i = find(i); j = find(j); if (i !== j) parent[j] = i; }
{
  const CELL = 6;
  const grid = new Map();
  rawNodes.forEach((n, idx) => {
    n.x = n.sx / n.n; n.z = n.sz / n.n;
    const k = Math.floor(n.x / CELL) + ':' + Math.floor(n.z / CELL);
    let a = grid.get(k);
    if (!a) { a = []; grid.set(k, a); }
    a.push(idx);
  });
  for (let idx = 0; idx < rawNodes.length; idx++) {
    const n = rawNodes[idx];
    const cx = Math.floor(n.x / CELL), cz = Math.floor(n.z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const arr = grid.get(i + ':' + j);
      if (!arr) continue;
      for (const m of arr) {
        if (m === idx) continue;
        const o = rawNodes[m];
        if (dist2(n.x, n.z, o.x, o.z) < 36) union(idx, m);
      }
    }
  }
}
// final node list + edges (cluster averages, single pass)
const cluster = new Map();
rawNodes.forEach((n, i) => {
  const f = find(i);
  let c = cluster.get(f);
  if (!c) { c = { sx: 0, sz: 0, cnt: 0 }; cluster.set(f, c); }
  c.sx += n.x; c.sz += n.z; c.cnt++;
});
const finalNodes = [];
const remap = new Map(); // raw idx -> final idx
rawNodes.forEach((n, i) => {
  const f = find(i);
  let e = remap.get(f);
  if (e === undefined) {
    const c = cluster.get(f);
    e = finalNodes.length;
    finalNodes.push({ x: r1(c.sx / c.cnt), z: r1(c.sz / c.cnt), deg: 0 });
    remap.set(f, e);
  }
});
const graphEdges = [];
for (const r of gRoads) {
  if (r._skip || !r._cuts) continue;
  const ids = r._cuts.map((c) => remap.get(find(c)));
  for (let i = 0; i < ids.length - 1; i++) {
    const a = ids[i], b = ids[i + 1];
    if (a === b) continue;
    finalNodes[a].deg++; finalNodes[b].deg++;
    graphEdges.push({ a, b, kind: r.cls, cls: r.cls, w: r.width, oneway: r.oneway, bridge: r.bridge ? 1 : 0 });
  }
}
for (const n of finalNodes) n.t = n.deg >= 3 ? 'j' : 'p';
console.log(`graph: nodes=${finalNodes.length} edges=${graphEdges.length} junctions=${finalNodes.filter((n) => n.t === 'j').length}`);

// ---------- tiling ----------
const tiles = new Map();
function getTile(i, j) {
  const k = i + ',' + j;
  let t = tiles.get(k);
  if (!t) { t = { i, j, roads: [], rail: [], water: [], green: [], buildings: [], pois: [] }; tiles.set(k, t); }
  return t;
}
const rectOf = (t) => ({ x0: t.i * TILE, z0: t.j * TILE, x1: (t.i + 1) * TILE, z1: (t.j + 1) * TILE });
function tilesForBB(bb) {
  const out = [];
  for (let i = Math.floor(bb.x0 / TILE); i <= Math.floor(bb.x1 / TILE); i++)
    for (let j = Math.floor(bb.z0 / TILE); j <= Math.floor(bb.z1 / TILE); j++)
      out.push(getTile(i, j));
  return out;
}
const insideBB = (bb, R) => bb.x0 >= R.x0 && bb.x1 <= R.x1 && bb.z0 >= R.z0 && bb.z1 <= R.z1;

for (const r of roads) {
  if (r._noTile) continue;
  const bb = bboxOf(r.pts);
  for (const t of tilesForBB(bb)) {
    const R = rectOf(t);
    let frags;
    if (insideBB(bb, R)) frags = [r.pts];
    else frags = clipPolyline(r.pts, R);
    for (const f of frags) {
      if (f.length < 2) continue;
      t.roads.push({ cls: r.cls, lanes: r.lanes, oneway: r.oneway, bridge: r.bridge ? 1 : 0, width: r.width, pts: f.map((p) => [r1(p[0]), r1(p[1])]) });
    }
  }
}
for (const rl of rails) {
  const bb = bboxOf(rl.pts);
  for (const t of tilesForBB(bb)) {
    const R = rectOf(t);
    const frags = insideBB(bb, R) ? [rl.pts] : clipPolyline(rl.pts, R);
    for (const f of frags) if (f.length >= 2) t.rail.push({ pts: f.map((p) => [r1(p[0]), r1(p[1])]) });
  }
}
for (const w of waters) {
  const bb = bboxOf(w.ring);
  for (const t of tilesForBB(bb)) {
    const c = clipRing(w.ring, rectOf(t));
    if (c && ringArea(c) > 25) t.water.push({ kind: w.kind, ring: c.map((p) => [r1(p[0]), r1(p[1])]) });
  }
}
for (const g of greens) {
  const bb = bboxOf(g.ring);
  for (const t of tilesForBB(bb)) {
    const c = clipRing(g.ring, rectOf(t));
    if (c && ringArea(c) > 25) t.green.push({ kind: g.kind, ring: c.map((p) => [r1(p[0]), r1(p[1])]) });
  }
}
for (const b of buildings) {
  const [cx, cz] = centroid(b.ring);
  const t = getTile(Math.floor(cx / TILE), Math.floor(cz / TILE));
  t.buildings.push(b);
}
for (const p of pois) {
  const t = getTile(Math.floor(p.x / TILE), Math.floor(p.z / TILE));
  t.pois.push(p);
}
console.log(`tiles: ${tiles.size}`);

// ---------- derived nav (spawn, tay lake, OQ centre, Long Bien, spots) ----------
function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
// Hoàn Kiếm lake = biggest water ring whose centroid is near the origin
let lake = null, lakeA = 0, lakeC = [0, 0];
for (const w of waters) {
  const [cx, cz] = centroid(w.ring);
  const a = ringArea(w.ring);
  if (a > lakeA && dist2(cx, cz, 0, 0) < 900 * 900) { lake = w; lakeA = a; lakeC = [cx, cz]; }
}
let spawn = null;
if (lake) {
  // anchor: lake-shore point furthest east; spawn = nearest graph node to it
  let anchor = null, ax = -Infinity;
  for (const p of lake.ring) if (p[0] > ax) { ax = p[0]; anchor = p; }
  let best = null, bestD = 150 * 150;
  for (const n of finalNodes) {
    const d = dist2(n.x, n.z, anchor[0], anchor[1]);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (best) {
    spawn = { x: best.x, z: best.z };
    if (pointInRing(spawn.x, spawn.z, lake.ring)) spawn = null; // node inside the lake? fall through
  }
  if (!spawn) {
    // push the anchor 25 m away from the lake centre
    const dx = anchor[0] - lakeC[0], dz = anchor[1] - lakeC[1];
    const L = Math.hypot(dx, dz) || 1;
    spawn = { x: r1(anchor[0] + dx / L * 25), z: r1(anchor[1] + dz / L * 25) };
  }
  spawn.heading = r1(Math.atan2(lakeC[0] - spawn.x, lakeC[1] - spawn.z) * 100) / 100;
}
// West Lake = biggest water ring well west of the origin. Overpass returns the
// FULL geometry of border-crossing ways/relations, so rings must be constrained
// to the world bounds or an out-of-map riverbank relation wins the area contest.
let tayLake = null, tayA = 0;
{
  const TOL = 150;
  for (const w of waters) {
    const [cx] = centroid(w.ring);
    if (cx >= -1500) continue;
    const bb = bboxOf(w.ring);
    if (bb.x0 < WX0 - TOL || bb.x1 > WX1 + TOL || bb.z0 < WZ0 - TOL || bb.z1 > WZ1 + TOL) continue;
    if (bb.x1 - bb.x0 > 4500 || bb.z1 - bb.z0 > 4500) continue; // no lake this big in the bbox
    const a = ringArea(w.ring);
    if (a > tayA) { tayA = a; tayLake = { x: r1((bb.x0 + bb.x1) / 2), z: r1((bb.z0 + bb.z1) / 2), rx: r1((bb.x1 - bb.x0) / 2), rz: r1((bb.z1 - bb.z0) / 2) }; }
  }
}
// Old Quarter centre = densest cluster of 3-6 storey buildings north of the lake
let oqCenter = { x: 0, z: -500 };
{
  const CELL = 100;
  const cells = new Map();
  for (const b of buildings) {
    if (b.levels < 3 || b.levels > 6) continue;
    const [cx, cz] = centroid(b.ring);
    if (cz > -100 || Math.abs(cx) > 1500) continue;
    const k = Math.floor(cx / CELL) + ':' + Math.floor(cz / CELL);
    cells.set(k, (cells.get(k) || 0) + 1);
  }
  let bk = null, bn = 0;
  for (const [k, n] of cells) if (n > bn) { bn = n; bk = k; }
  if (bk) {
    const [bi, bj] = bk.split(':').map(Number);
    let sx = 0, sz = 0, cnt = 0;
    for (const b of buildings) {
      const [cx, cz] = centroid(b.ring);
      if (cz > -100 || Math.abs(cx) > 1500) continue;
      if (Math.abs(cx - (bi + 0.5) * CELL) < 250 && Math.abs(cz - (bj + 0.5) * CELL) < 250) { sx += cx; sz += cz; cnt++; }
    }
    if (cnt) oqCenter = { x: r1(sx / cnt), z: r1(sz / cnt) };
  }
}
// Long Biên = longest drivable bridge in the box
let longBien = null, lbSpan = 0;
for (const br of bridges) {
  if (!br.drivable) continue;
  if (br.span > lbSpan) {
    lbSpan = br.span;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of br.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    longBien = { x0: r1(x0), x1: r1(x1), z: r1((z0 + z1) / 2) };
  }
}
// Ba Đình = biggest green ring in the Ba Đình quadrant
let baDinh = null, bdA = 0;
for (const g of greens) {
  const [cx, cz] = centroid(g.ring);
  if (cx < -1200 && cz < -300 && cz > -2000) {
    const a = ringArea(g.ring);
    if (a > bdA) { bdA = a; baDinh = { x: r1(cx), z: r1(cz) }; }
  }
}
const findPoi = (re) => { const p = pois.find((q) => re.test(norm(q.name))); return p ? { x: p.x, z: p.z } : null; };
const turtle = findPoi(/thap rua|turtle tower/i);
const ngocSon = findPoi(/ngoc son/i);
const huc = findPoi(/the huc|huc/i);
// market + café spots (capped, closest to the OQ centre / lake)
const near = (a, b) => dist2(a.x, a.z, b.x, b.z);
const marketSpots = pois.filter((p) => p.kind === 'marketplace' || p.kind === 'market')
  .sort((p, q) => near(p, oqCenter) - near(q, oqCenter)).slice(0, 40).map((p) => ({ x: p.x, z: p.z }));
const stoolSpots = pois.filter((p) => p.kind === 'cafe')
  .sort((p, q) => Math.min(near(p, oqCenter), near(p, { x: 0, z: 0 })) - Math.min(near(q, oqCenter), near(q, { x: 0, z: 0 })))
  .slice(0, 40).map((p) => ({ x: p.x, z: p.z }));

// ---- pois/L mapping so missions/addons work unchanged under ?map=osm ----
// Hoàn Kiếm lake ellipse {x,z,rx,rz}: missions' taxi pickup + HUD minimap
const lakeBox = lake ? bboxOf(lake.ring) : null;
const hkLake = lakeBox ? {
  x: r1((lakeBox.x0 + lakeBox.x1) / 2), z: r1((lakeBox.z0 + lakeBox.z1) / 2),
  rx: r1((lakeBox.x1 - lakeBox.x0) / 2), rz: r1((lakeBox.z1 - lakeBox.z0) / 2),
} : null;

// Train street: the rail segment by the old city-centre station (the strip the
// lead's addendum calls the Phùng Hưng train street). Convention matches
// LAYOUT.trainSt: z0 = south end (> z1), z1 = north end. x comes from the
// parallel street so the mission strip (|px-x|<10) is walkable/drivable.
let trainSt = null;
{
  const ax = px(105.8500), az = pz(21.0245); // Ga Hà Nội anchor
  let best = null, bestD = Infinity;
  for (const rl of rails) for (const p of rl.pts) {
    const d = dist2(p[0], p[1], ax, az);
    if (d < bestD) { bestD = d; best = { rl, p }; }
  }
  if (best && bestD < 1100 * 1100) { // nearest rail to the anchor defines the strip (877 m in real data)
    const pts = best.rl.pts;
    const vi = pts.indexOf(best.p);
    const SEG = 170; // metres each way along the rail
    const seg = [best.p];
    for (const dir of [-1, 1]) {
      let acc = 0, i = vi;
      while (dir < 0 ? i > 0 : i < pts.length - 1) {
        const j = i + dir;
        acc += Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
        seg.push(pts[j]); i = j;
        if (acc > SEG) break;
      }
    }
    const bb = bboxOf(seg);
    let sx = 0, sc = 0;
    for (const r of gRoads) for (const p of r.pts) {
      if (p[0] > bb.x0 - 90 && p[0] < bb.x1 + 90 && p[1] > bb.z0 - 60 && p[1] < bb.z1 + 60) { sx += p[0]; sc++; }
    }
    const x = sc >= 3 ? sx / sc : (bb.x0 + bb.x1) / 2;
    trainSt = { x: r1(x), z0: r1(Math.max(bb.z0, bb.z1)), z1: r1(Math.min(bb.z0, bb.z1)) };
  }
}
// cafés along the train-street strip (crowd/ambience seating)
const trainCafes = trainSt
  ? pois.filter((p) => p.kind === 'cafe' && Math.abs(p.x - trainSt.x) < 160 &&
      p.z < trainSt.z0 + 40 && p.z > trainSt.z1 - 40)
    .slice(0, 12).map((p) => ({ x: p.x, z: p.z }))
  : [];
// 18 lantern spots on real road-graph points: Old Quarter first, then the rest
// of the centre (lantern missions need >=10, the wide scatter >=15)
const lanterns = [];
{
  const cand = finalNodes.filter((n) => {
    const d0 = dist2(n.x, n.z, 0, 0);
    return d0 > 120 * 120 && d0 < 2500 * 2500;
  }).sort((a, b) => dist2(a.x, a.z, oqCenter.x, oqCenter.z) - dist2(b.x, b.z, oqCenter.x, oqCenter.z));
  const stride = Math.max(1, Math.floor(cand.length / 18));
  for (let i = 0; i < cand.length && lanterns.length < 18; i += stride)
    lanterns.push({ x: r1(cand[i].x), z: r1(cand[i].z) });
}
// West Lake ring road: densest node-radius band around the lake centre becomes
// the race ring (missions read city.roads.rings; {x,z,r} circle)
const rings = [];
if (tayLake) {
  const R = (tayLake.rx + tayLake.rz) / 2;
  const band = [];
  for (const n of finalNodes) {
    const dd = Math.hypot(n.x - tayLake.x, n.z - tayLake.z);
    if (dd > R * 0.75 && dd < R + 380) band.push(dd);
  }
  band.sort((a, b) => a - b);
  let b0 = 0, bestN = 0, be = 0;
  for (let i = 0; i < band.length; i++) {
    let j = i; while (j < band.length && band[j] - band[i] < 130) j++;
    if (j - i > bestN) { bestN = j - i; b0 = band[i]; be = band[j - 1]; }
  }
  if (bestN >= 8) rings.push({ x: tayLake.x, z: tayLake.z, r: r1((b0 + be) / 2) });
}

const nav = {
  bounds: { x0: r1(WX0), z0: r1(WZ0), x1: r1(WX1), z1: r1(WZ1) },
  water: waters,
  bridges,
  spawn,
  pois,
  derived: {
    tayLake, oqCenter, longBien, baDinh, turtle, ngocSon, huc,
    marketSpots, stoolSpots, trainCafes, lanterns, trainSt,
    lake: hkLake, rings,
  },
  counts: {
    roads: roads.length, buildings: buildings.length, water: waters.length,
    green: greens.length, rail: rails.length, pois: pois.length, bridges: bridges.length,
    tiles: tiles.size, nodes: finalNodes.length, edges: graphEdges.length,
  },
};

// ---------- emit ----------
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.json')) fs.unlinkSync(path.join(OUT, f));

function emitTiles(drop) {
  for (const f of fs.readdirSync(OUT)) if (/^t_-?\d+_-?\d+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const dropSet = new Set(drop);
  let total = 0;
  const list = [];
  for (const t of tiles.values()) {
    const rw = dropSet.size ? t.roads.filter((r) => !dropSet.has(r.cls)) : t.roads;
    if (!rw.length && !t.rail.length && !t.water.length && !t.green.length && !t.buildings.length && !t.pois.length) continue;
    const s = JSON.stringify({ roads: rw, rail: t.rail, water: t.water, green: t.green, buildings: t.buildings, pois: t.pois });
    total += s.length;
    const id = `t_${t.i}_${t.j}`;
    list.push({ id, i: t.i, j: t.j, x0: t.i * TILE, z0: t.j * TILE, file: id + '.json' });
    fs.writeFileSync(path.join(OUT, id + '.json'), s);
  }
  return { total, list };
}
const BUDGET = 24.5e6;
let dropped = [];
let emitted = emitTiles(dropped);
while (emitted.total > BUDGET && dropped.length < DROP_ORDER.length) {
  dropped.push(DROP_ORDER[dropped.length]);
  emitted = emitTiles(dropped);
  console.log(`size budget: dropped [${dropped.join(',')}] -> tiles ${(emitted.total / 1e6).toFixed(1)} MB`);
}

const index = {
  origin: { lat: LAT0, lon: LON0 },
  tileSize: TILE,
  bbox: BBOX,
  world: { x0: r1(WX0), z0: r1(WZ0), x1: r1(WX1), z1: r1(WZ1) },
  attribution: '© OpenStreetMap contributors',
  nav: 'nav.json',
  graph: 'graph.json',
  tiles: emitted.list.sort((a, b) => (a.i - b.i) || (a.j - b.j)),
};
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
fs.writeFileSync(path.join(OUT, 'graph.json'), JSON.stringify({
  nodes: finalNodes.map((n) => ({ x: n.x, z: n.z, t: n.t })),
  edges: graphEdges,
}));
fs.writeFileSync(path.join(OUT, 'nav.json'), JSON.stringify(nav));

// ---------- report ----------
let bytes = 0;
for (const f of fs.readdirSync(OUT)) bytes += fs.statSync(path.join(OUT, f)).size;
console.log('--- build report ---');
console.log(`tiles=${emitted.list.length} dropped=${dropped.length ? dropped.join(',') : 'none'}`);
console.log(`graph nodes=${finalNodes.length} edges=${graphEdges.length}`);
console.log(`spawn=${spawn ? spawn.x + ',' + spawn.z + ' hdg ' + spawn.heading : 'NONE'}`);
console.log(`oqCenter=${oqCenter.x},${oqCenter.z} tayLake=${tayLake ? tayLake.x + ',' + tayLake.z : 'none'} longBien=${longBien ? longBien.x0 + '..' + longBien.x1 + ' z' + longBien.z : 'none'} baDinh=${baDinh ? baDinh.x + ',' + baDinh.z : 'none'}`);
console.log(`pois kept=${pois.length} marketSpots=${marketSpots.length} stoolSpots=${stoolSpots.length} turtle=${!!turtle} ngocSon=${!!ngocSon} huc=${!!huc}`);
console.log(`trainSt=${trainSt ? trainSt.x + ',' + trainSt.z0 + '..' + trainSt.z1 : 'none'} trainCafes=${trainCafes.length} lanterns=${lanterns.length} rings=${rings.length ? rings[0].r : 'none'} hkLake=${hkLake ? hkLake.rx + 'x' + hkLake.rz : 'none'}`);
console.log(`assets/osm total = ${(bytes / 1e6).toFixed(2)} MB (budget 25)`);
if (bytes > 25e6) { console.error('OVER BUDGET'); process.exitCode = 1; }