// pc03.js — PC03 (WAVE 18 OLD QUARTER): Old Quarter rooftops.
// Spec: "roofs: yin-yang tiles, party walls stepping up, tin add-ons, water
// tanks (steel cylinders), solar heaters, rooftop gardens, antenna poles.
// Seen from Long Bien bridge and Hang Dau tower."
//
// Content model: the engine's houses.js pass builds the OQ tube-house walls +
// gable roofs for exactly the buildings that survive the tile pipeline. PC03
// decorates THE SAME gable units the engine builds, by REPLICATING its rng
// consumption order (bPaint 1 draw, per-edge tp/facing draws, per-unit
// floors/fr/tp draws) so nu/floors/H match, then placing per-unit rooftop
// items from an INDEPENDENT stream seed+':pc03:'+edge+':'+unit:
//   - ridge cap (yin-yang tile roll along the whole ridge; on every gable unit)
//   - party wall (ma dau) at the unit's t=0 end, stepping 0.30 above the ridge
//   - solar heater (street slope), water tank (ridge t=0.28/0.72 — the engine's
//     own tank sits at the ridge midpoint t=0.5, so no overlap), antenna pole,
//     rooftop garden (back slope), tin sheet (back slope eave)
// Items are boxes/cylinders/dishes on 3 InstancedMeshes sharing ctx.atlas.material()
// with ONE white atlas cell (PC03 = cell #3 in the wave ledger; tints come from
// instanceColor). Geometry is UV-rewritten to the white cell centre + a white
// vertex-color attribute (material has vertexColors:true; three multiplies
// vertexColor * instanceColor).
//
// Parity requirements (all ports are VERBATIM from the tree, see comments):
//   - osm/index.js loadTile road-width mutation (roadWidthAt) BEFORE roadIndex
//   - engine tile filter predicate chain (houseboat + 14 hide predicates)
//   - fixOverlaps + applyTileZoning REAL imports (pure w.r.t. our copies)
//   - state / districtCivic / zoneVilla keep-drops replicated via REAL
//     stateDecision + ported classify/classifyZn02 decisions (the *Pass
//     functions build meshes and are NOT called — no duplicate geometry)
//   - buildOne decomposition: seed string, rng draw order, facing test
//     (roadIndex margin 2.5), profileAt, pickFloors, unitDepth
//   - roofUnit surface lines: street slope (d=-0.5 -> H-0.15 .. ridge ry) and
//     back slope (ridge .. d=D -> H-0.02); engine jy jitter (0..0.06) is NOT
//     replicated (fragile ur-order parity); every item instead SINKS below the
//     un-jittered surface and rises above surface+0.06 (jy max).
// No colliders: all content sits at y >= 3.2 m (rooftops; engine building
// colliders already cover the solids; eave/awning overhang precedent PC02).
// Draws: 3 (box/cyl/dish InstancedMeshes; RJ09). Area: circle covering the 9 OQ tiles.
// Web sources for the spec features were attempted and BLOCKED (see done.txt
// attempt log); facts are grounded in the engine OQ canon (zones.js ZN00 tube
// description, ZONES old_quarter poly, houses.js OQ roof geometry).

import { registerPhoCo } from './index.js';
import { mulberry32 } from '../../../core/00_const.js';
import { profileAt, roadWidthAt } from '../profiles.js';
import { applyTileZoning } from '../zones.js';
import { fixOverlaps } from '../house_overlap_fix.js';
import { zoneAt as zoneAtVilla } from '../zone_villa.js';
import { stateDecision } from '../zone_state.js';
import { tubePlan } from '../zone_tube.js';
import { hideSceneryBuilding } from '../scenery.js';
import { iconHide } from '../landmarks.js';
import { placeHide } from '../places.js';
import { parkHide1 } from '../parks/cv01.js';
import { parkHide } from '../parks/cv02.js';
import { parkHide5 } from '../parks/cv05.js';
import { parkHide as parkHide6 } from '../parks/cv06.js';
import { parkHide as cv07ParkHide } from '../parks/cv07.js';
import { parkHide as cv09ParkHide } from '../parks/cv09.js';
import { parkHide as parkHide10 } from '../parks/cv10.js';
import { parkHide as parkHide11 } from '../parks/cv11.js';
import { parkHide as cv12ParkHide } from '../parks/cv12.js';
import { parkHide as parkHide13 } from '../parks/cv13.js';
import { parkHide as parkHide14 } from '../parks/cv14.js';

// The 9 OQ tiles (TILE=500): i in [-2,0], j in [-3,-1] => world x[-1000,500],
// z[-1500,0]. The zones.js old_quarter tube poly (x[-824,418] z[-1314,-14])
// lies fully inside => no tp building is missed.
const TILES = [[-2, -3], [-2, -2], [-2, -1], [-1, -3], [-1, -2], [-1, -1], [0, -3], [0, -2], [0, -1]];

// ---- ports (verbatim from the tree; only what PC03 needs) ----
// houses.js constants
const FLOOR = 3.3;
const SHOP_H = 3.2;
const BLOCK_AREA = 600;
const OQ_BOX = { x0: -560, x1: 230, z0: -1130, z1: -240 };
const inOQ = (x, z) => x > OQ_BOX.x0 && x < OQ_BOX.x1 && z > OQ_BOX.z0 && z < OQ_BOX.z1;
// osm/index.js loadTile road-width skip list
const RENDER_ONLY = new Set(['footway', 'path', 'steps', 'cycleway', 'track', 'bridleway']);
const SACRED_KINDS = { temple: 1, church: 1, cathedral: 1, shrine: 1 };
const SHED_KINDS = { shed: 1, garage: 1, roof: 1, hut: 1 };

// houses.js hash01 (:57)
function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function ringArea(r) {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}
function ringBBox(r) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const p of r) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
  return [a, c, b, d];
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const inBox = (x, z, b) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3];

// district_civic.js constants + classify decision (:357-394, :415-431). Only
// the non-null/non-null DROP decision matters (never the style values).
const BOX_VILLA_A = [-2500, -550, -1650, -950];
const BOX_VILLA_B = [-1750, -1050, -900, -150];
const BOX_FRENCH = [-1000, 500, -1600, 400];
const BOX_TOWER_KM = [-4936, -3100, -450, 150];
const BOX_TOWER_LG = [-4200, -3830, -980, -100];
const BOX_TOWER_GV = [-3450, -2560, -120, 680];
const CIVIC_KINDS = { government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1, university: 1, college: 1 };
const TOWER_KINDS = { office: 1, commercial: 1, tower: 1, hotel: 1, apartments: 1, residential: 1 };
const VILLA_KINDS_DC = { house: 1, detached: 1, residential: 1, terrace: 1, blk: 1 };
const FORCE_STYLES = { villa: 1, school: 1, frenchCivic: 1, soviet: 1, glass: 1, newap: 1 };
function classify(kind, lvIn, hIn, r) {
  const bb = ringBBox(r);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  const villaZone = inBox(cx, cz, BOX_VILLA_A) || inBox(cx, cz, BOX_VILLA_B);
  const towerZone = inBox(cx, cz, BOX_TOWER_KM) || inBox(cx, cz, BOX_TOWER_LG) || inBox(cx, cz, BOX_TOWER_GV);
  const french = villaZone || inBox(cx, cz, BOX_FRENCH);
  const lv = lvIn || (hIn > 0 ? Math.round(hIn / 3.2) : 0);
  if (CIVIC_KINDS[kind]) {
    if (kind === 'university' || kind === 'college') return { style: 'soviet' };
    if (french) {
      if (kind === 'school' || kind === 'kindergarten') return { style: 'school' };
      return { style: 'frenchCivic' };
    }
    return { style: 'soviet' };
  }
  if (towerZone && (TOWER_KINDS[kind] || kind === 'blk')) {
    if (lv >= 9 || (lv === 0 && hIn >= 30)) return { style: 'glass' };
    if (TOWER_KINDS[kind] && (lv >= 4 || hIn >= 13)) return { style: 'newap' };
  }
  if (villaZone && VILLA_KINDS_DC[kind]) {
    const a = (bb[1] - bb[0]) * (bb[3] - bb[2]);
    const h = Math.abs(Math.round(cx) * 73 + Math.round(cz) * 37) % 100;
    const lvv = lv > 3 && h < 66 ? 2 + (h & 1) : lv || 2;
    if (a >= 60 && a <= 1100 && lvv <= 3 && (lvIn > 0 || hIn <= 10.5)) return { style: 'villa' };
  }
  return null;
}

// zone_villa.js classifyZn02 decision (:355-413). SKIP/VILLA sets, vertex-
// average centroid, zoneAt real import, bbox-area gate 25..2600.
const VILLA_KINDS_ZV = { house: 1, detached: 1, residential: 1, terrace: 1, blk: 1, apartments: 1 };
const SKIP_KINDS_ZV = { government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1, university: 1, college: 1, office: 1, commercial: 1, tower: 1, hotel: 1 };
function classifyZn02(kind, levels, h, ring) {
  if (SKIP_KINDS_ZV[kind] || !VILLA_KINDS_ZV[kind]) return null;
  let sx = 0, sz = 0;
  for (const p of ring) { sx += p[0]; sz += p[1]; }
  const cx = sx / ring.length, cz = sz / ring.length;
  const zn = zoneAtVilla(cx, cz);
  if (!zn || zn.rule !== 'villa') return null;
  const bb = ringBBox(ring);
  const a = (bb[1] - bb[0]) * (bb[3] - bb[2]);
  if (a < 25 || a > 2600) return null;
  return { lv: 2, zone: zn };
}

// houses.js roadIndex (:335-367) — parameterized margin (engine facing test
// uses hw = width/2 + 2.5; PC03 tight carriageway guard uses + roadMargin).
function makeRoadIndex(roads, margin) {
  const CELL = 24, grid = new Map(), segs = [];
  for (const r of roads || []) {
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2 + margin;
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

// houses.js pickFloors (:570)
function pickFloors(b, r, isOQ, isBlock, shed, sacred) {
  const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
  if (shed) return 1;
  if (isBlock) return Math.max(2, Math.min(9, lv));
  if (sacred) return Math.max(2, Math.min(6, lv));
  if (lv <= 2) return Math.max(1, Math.min(3, lv + (r < 0.25 ? 1 : 0)));
  if (isOQ) return 2 + ((r * 4) | 0);
  return 4 + ((r * 4) | 0);
}

// houses.js unitDepth (:886-903) — ray (−nx,−nz) inward, nearest ring edge.
function unitDepth(u, ring) {
  let best = 14;
  for (const f of [0.15, 0.5, 0.85]) {
    const ox = u.ax + (u.bx - u.ax) * f, oz = u.az + (u.bz - u.az) * f;
    for (let i = 0; i < ring.length; i++) {
      const j = (i - 1 + ring.length) % ring.length;
      const ex = ring[i][0] - ring[j][0], ez = ring[i][1] - ring[j][1];
      const wx = ring[j][0] - ox, wz = ring[j][1] - oz;
      const den = -u.nx * ez + u.nz * ex;
      if (Math.abs(den) < 1e-6) continue;
      const t = (wx * ez - wz * ex) / den, s = (wz * u.nx - wx * u.nz) / den;
      if (t > 0.3 && s >= 0 && s <= 1 && t < best) best = t;
    }
  }
  return Math.max(1.2, best * 0.97);
}

// Per-build stats (window.__phoco_pc03). Reset per build generation; errors
// accumulate (tagged with gen, capped 20).
function stats() {
  if (typeof window === 'undefined') return { errors: [] };
  if (!window.__phoco_pc03) {
    window.__phoco_pc03 = {
      gen: 0, done: false, phase: 'idle', tiles: 0, blds: 0, surv: 0,
      gableB: 0, gableUnits: 0, capOnly: 0, box: 0, cyl: 0, dish: 0, minY: 0,
      roadSkipped: 0, atlasCell: -1, errors: [], sample: [],
    };
  }
  return window.__phoco_pc03;
}

// ---- tile pipeline (osm/index.js loadTile/buildTileMeshes parity) ----
function processTile(data, key, out) {
  const K = out.K;
  // (1) road-width mutation — VERBATIM from osm/index.js; must run BEFORE the
  // roadIndex builds (the engine mutates data.roads in place, then indexes).
  for (const r of data.roads || []) {
    if (RENDER_ONLY.has(r.cls) || r.cls === 'service' || r.cls === 'pedestrian' || r.pts.length < 2) continue;
    const m = r.pts.length >> 1, a = r.pts[m - 1], b = r.pts[m];
    const w = roadWidthAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (w) r.width = w;
  }
  const roadHit = makeRoadIndex(data.roads, 2.5);       // engine facing test
  out.guard = makeRoadIndex(data.roads, K.roadMargin);  // tight carriageway guard

  // (2) engine tile filter — predicate chain verbatim from osm/index.js
  // (houseboat + scenery/icon/place/park hides; no ring check here: engine
  // parity — ring<4 buildings simply produce nothing in buildOne).
  let list = (data.buildings || []).filter((b) => b.kind !== 'houseboat' &&
    !hideSceneryBuilding(b) && !iconHide(b) && !placeHide(b) &&
    !parkHide1(b) && !parkHide(b) && !parkHide5(b) && !parkHide6(b) &&
    !cv07ParkHide(b) && !cv09ParkHide(b) && !parkHide10(b) && !parkHide11(b) &&
    !cv12ParkHide(b) && !parkHide13(b) && !parkHide14(b));

  // (3) overlap fix + zoning — REAL imports. fixOverlaps is pure w.r.t. its
  // input list (no clone needed; engine passes the same array shape);
  // applyTileZoning(bData, data) mutates bData.buildings (keep) and sets
  // b.forceStyle — matching the engine's own mutation order.
  list = fixOverlaps(list, key);
  const bData = { ...data, buildings: list };
  applyTileZoning(bData, data);

  // (4) state / civic / villa keep-drops. The real *Pass functions BUILD MESHES
  // and are never called (no duplicate geometry); their DECISIONS are:
  //   zoneStatePass  -> keep = !d || d.action==='keep'  (real stateDecision)
  //   districtCivic  -> drop if FORCE_STYLES[b.forceStyle] || classify(...)
  //   zoneVillaPass  -> drop if classifyZn02(...)
  // All three are independent per-building predicates on the same kept list, so
  // evaluation order does not matter (commutative drops).
  const kept = [];
  for (const b of bData.buildings) {
    const r = b.ring;
    if (r && r.length >= 3) {
      const d = stateDecision(b);
      if (d && d.action !== 'keep') continue;
      if (FORCE_STYLES[b.forceStyle] || classify(b.kind || 'blk', b.levels || 0, b.h || 0, r)) continue;
      if (classifyZn02(b.kind, b.levels || 0, b.h || 0, r)) continue;
    }
    kept.push(b);
  }
  out.surv += kept.length;

  // (5) decompose kept buildings; emit rooftop items for OQ gable units.
  for (const b of kept) decompose(b, roadHit, out);
}

// ---- buildOne decomposition (houses.js :472-560 EXACT rng consumption) ----
// Replicates the engine's per-building seed, per-edge facing test and per-unit
// floors/H so PC03's units land on the engine's roof geometry. Early returns
// mirror the engine: ring<4 => nothing; PC03 additionally only cares about
// isOQ && !isBlock buildings (gable units). sacred/shed units still get their
// cap-only treatment when facing (spec: tanks/caps on temple roofs too).
function decompose(b, roadHit, out) {
  const K = out.K;
  const ring = b.ring;
  if (!ring || ring.length < 4) return;
  const h = Math.max(2.2, b.h || 10);
  const kind = b.kind || 'yes';               // engine literal (houses.js :474)
  const area = ringArea(ring);
  const bb = ringBBox(ring);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  const tp = b.forceStyle === 'tube' ? tubePlan(b) : null;
  const isOQ = inOQ(cx, cz) || !!tp;
  const sacred = !!SACRED_KINDS[kind];
  const shed = !!SHED_KINDS[kind];
  const isBlock = !sacred && !shed && !tp && (area > BLOCK_AREA || (b.levels || 3) > 7);
  out.blds++;
  if (!isOQ || isBlock) return;
  out.gableB++;

  // engine seed string (houses.js :483): ring[0], h, kind, area
  const seed = hash01(ring[0][0].toFixed(1) + ',' + ring[0][1].toFixed(1) + ':' + h.toFixed(1) + ':' + kind + ':' + area.toFixed(0));
  const rng = mulberry32((seed * 2147483647) | 0);
  rng(); // bPaint draw — consumed, discarded (engine parity)
  const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.05;
  const n = ring.length;
  const segs = closed ? n - 1 : n;

  // facing pass first; two passes keep rng order identical (units never
  // advance the main rng — per-unit streams are hash-derived).
  const units = [];
  for (let e = 0; e < segs; e++) {
    const p0 = ring[e], p1 = ring[(e + 1) % n];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.9) continue;
    const ux = dx / len, uz = dz / len;
    const nx = uz, nz = -ux;
    const midX = (p0[0] + p1[0]) / 2, midZ = (p0[1] + p1[1]) / 2;
    let nx2 = nx, nz2 = nz;
    if (nx2 * (midX - cx) + nz2 * (midZ - cz) < 0) { nx2 = -nx2; nz2 = -nz2; }
    const facing = len > 2.2 && roadHit(midX + nx2 * 2.5, midZ + nz2 * 2.5);
    const P = facing ? profileAt(midX + nx2 * 4, midZ + nz2 * 4) : null;
    const house = !isBlock && !sacred && !shed;
    const wr = P && P.house.width;
    // engine rng draws per edge (houses.js buildOne): tp -> uwE = 3+rng()*2
    // (1 draw); !facing -> 0; isBlock -> 0; else -> 1 (wr ? wr[0]+rng()*(wr[1]
    // -wr[0]) : 3.6+rng()*1.3). uwE feeds nu = max(1,round(len/uwE)) — the
    // VALUE matters, not just the count (unit-split parity).
    let uwE = 3.6;
    if (tp) uwE = 3 + rng() * 2;
    else if (facing) {
      if (wr) uwE = wr[0] + rng() * (wr[1] - wr[0]);
      else uwE = 3.6 + rng() * 1.3;
    }
    if (facing) {
      const nu = Math.max(1, Math.round(len / uwE));
      units.push({ e, p0, ux, uz, nx: nx2, nz: nz2, len, nu, facing: true, P });
    }
  }
  // engine: !facing edges become walls-only (no roof) — skipped for PC03.
  // facing edges: per-unit floors/H (rng order: floors draw, fr draw if
  // profile floors && house && !b.levels, tp draw if tp).
  for (const un of units) {
    const { e, p0, ux, uz, nx, nz, len, nu, P } = un;
    const house = !isBlock && !sacred && !shed;
    for (let u = 0; u < nu; u++) {
      const ur = mulberry32((hash01(seed + ':' + e + ':' + u) * 2147483647) | 0);
      let floors = pickFloors(b, ur(), isOQ, isBlock, shed, sacred);
      const fr = P && P.house.floors;
      if (fr && house && !b.levels) floors = fr[0] + Math.floor(ur() * (fr[1] - fr[0] + 0.999));
      if (tp) floors = Math.max(2, Math.min(4, tp.floors + ((ur() * 3) | 0) - 1));
      const H = SHOP_H + (floors - 1) * FLOOR;
      const t0 = u / nu, t1 = (u + 1) / nu;
      const uu = {
        ax: p0[0] + (un.ux * len) * t0, az: p0[1] + (un.uz * len) * t0,
        bx: p0[0] + (un.ux * len) * t1, bz: p0[1] + (un.uz * len) * t1,
        w: len / nu, ux, uz, nx, nz, H, floors, facing: true, ur, D: 0,
        e, u,
      };
      uu.D = unitDepth(uu, ring);
      out.gableUnits++;
      emitFeatures(seed, uu, sacred || shed, K, out);
    }
  }
  // (engine's fMin walls-only fallback lowers !facing-edge walls — no roof,
  // nothing for PC03 to decorate; facing units keep their own H.)
}

// ---- rooftop features per gable unit ----
// Independent rng stream (seed+':pc03:'+edge+':'+unit), FIXED consumption
// order rP,rT,rS,rA,rG,rN,rTT,rC,rD so stats stay stable across rebuilds
// (rD = RJ09 satellite-dish roll, appended LAST -> existing draws untouched).
// Surface model (matches houses.js roofUnit geometry, WITHOUT its jy jitter):
//   surfS(d) = street slope, d in [-0.5, half]:  H-0.15 .. ry
//   surfB(d) = back slope,  d in [half, D]:      ry .. H-0.02
//   at(x,z,d,y) = point d metres INWARD (−n) from the edge line, so "d" here is
//   the same coordinate the engine uses. Every item sinks below surf and rises
//   above surf+0.06 (jy max) — robust to the un-replicated jitter.
function emitFeatures(seed, un, capOnly, K, out) {
  const fr0 = mulberry32((hash01(seed + ':pc03:' + un.e + ':' + un.u) * 2147483647) | 0);
  const rP = fr0(), rT = fr0(), rS = fr0(), rA = fr0(), rG = fr0(), rN = fr0(), rTT = fr0(), rC = fr0();
  const rD = fr0(); // RJ09: drawn last, only the dish block consumes it
  const ax = un.ax, az = un.az, bx = un.bx, bz = un.bz;
  const nx = un.nx, nz = un.nz, H = un.H, D = un.D, w = un.w;
  const half = D / 2;
  const rise = Math.min(2.1, 0.5 + D * 0.14);   // roofUnit
  const ry = H + rise;
  const wx = (ax + bx) / 2, wz = (az + bz) / 2;
  const yaw = Math.atan2(-nx, -nz);              // local +Z -> inward (−n), +X -> along edge
  const surfS = (d) => (H - 0.15) + (d + 0.5) * (ry - (H - 0.15)) / (half + 0.5);
  const surfB = (d) => ry + (d - half) * (H - 0.02 - ry) / (D - half);
  const put = (x, y, z, sx2, sy2, sz2, hex) => {
    if (out.guard && out.guard(x, z)) { out.roadSkipped++; return; }
    out.boxes.push(x, y, z, yaw, sx2, sy2, sz2, hex);
    const bot = y - sy2 / 2;
    if (bot < out.minY) out.minY = bot;
  };
  const pick = (pal, k) => pal[((rC * k) | 0) % pal.length];

  // 1) ridge cap — yin-yang tile roll along the whole ridge (ALL gable units;
  //    bottom ry-0.05 embedded, top ry+0.11 clear of jy max 0.06).
  {
    const c = K.cap;
    put(wx - nx * half, ry + c.lift, wz - nz * half, w + c.over, c.h, c.w, pick(K.colors.cap, 3));
  }
  if (capOnly) { out.capOnly++; return; }   // sacred/shed: cap only

  // 2) party wall (mã đầu) at the unit's t=0 end: slab stepping 0.30 above the
  //    ridge, 0.30 below the eave; thickness 0.18 straddles the gable plane
  //    (engine gable-end quads are zero-thickness -> no z-fight).
  if (rP < K.probs.party) {
    const p = K.party;
    const top = ry + p.rise, bot = H - p.below;
    put(ax - nx * half, (top + bot) / 2, az - nz * half, p.t, top - bot, D, pick(K.colors.party, 7));
  }
  // 3) solar heater — flat panel on the street slope, d = half*at.
  if (rS < K.probs.solar && w >= K.minW.solar) {
    const s = K.solar;
    const d = half * s.at;
    put(wx - nx * d, surfS(d) + s.lift, wz - nz * d, s.w, s.h, s.d, pick(K.colors.solar, 5));
  }
  // 4) water tank — steel cylinder on the ridge at t=0.28/0.72 (engine's own
  //    tank sits at the ridge midpoint t=0.5; min separation 0.22*w >= 0.8 m).
  // REL11: no tank on low ridges (< 6 m): a chase/foot camera beside a 1-storey
  //   house sat inside the tank (choi_thu pz11 CLIP_IN_MESH pc03-cyl d=0.21).
  // CLAUDE 23:52Z method B (F7): pz11 CLIP recurred (fin2_pz11, 4x up-ray
  //   d=010 pc03-cyl) -> raise the gate: drop the tank when ridge height minus
  //   ground eye height < 7 m (eye ~1.6 m => require ry >= 8.6) so the camera
  //   can never reach the tank volume. REL11's 6 m floor left 2-storey cases.
  if (rT < K.probs.tank && ry >= 8.6) {
    const tk = K.tank;
    const t = rTT < 0.5 ? tk.ts[0] : tk.ts[1];
    const x = ax + (bx - ax) * t - nx * half, z = az + (bz - az) * t - nz * half;
    if (out.guard && out.guard(x, z)) out.roadSkipped++;
    else {
      // GX78 (BUG9301/BUG9311): stride-8 record as fillInstances() expects
      // (x,y,z,yaw,sx,sy,sz,color). The old stride-4 push (x,y,z,color) made
      // every tank read the NEXT entry's position as its scale -> 50-600 m
      // degenerate slabs hovering over the OQ window (flat brown/black bands).
      out.cyls.push(x, ry + tk.h / 2 - tk.sink, z, 0, 1, 1, 1, pick(K.colors.tank, 11));
      if (ry - tk.sink < out.minY) out.minY = ry - tk.sink;
    }
  }
  // 5) antenna pole — thin mast rising from the street slope below the ridge.
  if (rA < K.probs.antenna) {
    const a = K.antenna;
    const d = half * a.at;
    put(wx - nx * d, surfS(d) - a.sink + a.h / 2, wz - nz * d, a.w, a.h, a.w, pick(K.colors.antenna, 13));
  }
  // 6) rooftop garden — planter box on the back slope, d = half+(D-half)*slope.
  if (rG < K.probs.garden && w >= K.minW.garden) {
    const gd = K.garden;
    const d = half + (D - half) * gd.slope;
    put(wx - nx * d, surfB(d) - gd.sink + gd.h / 2, wz - nz * d, gd.w, gd.h, gd.d, pick(K.colors.garden, 17));
  }
  // 7) tin add-on — flat sheet near the back eave (raised h so jy can't bury it).
  if (rN < K.probs.tin) {
    const tn = K.tin;
    const d = D - tn.eave;
    put(wx - nx * d, surfB(d) - tn.sink + tn.h / 2, wz - nz * d, tn.w, tn.h, tn.d, pick(K.colors.tin, 19));
  }
  // 8) RJ09: satellite dish (batang) — short mast near the street eave
  //    (at=0.6, between the solar band 0.35 and the antenna band 0.8), dish
  //    disc tilted tiltMin..tiltMax above horizontal facing the street.
  //    Tilt comes from rC (no extra draw); guard checked once for mast+dish.
  if (rD < K.probs.dish && w >= K.minW.dish) {
    const ds = K.dish;
    const d = half * ds.at;
    const x = wx - nx * d, z = wz - nz * d;
    if (out.guard && out.guard(x, z)) out.roadSkipped++;
    else {
      const sy = surfS(d);
      put(x, sy + ds.mastH / 2 - 0.06, z, 0.06, ds.mastH, 0.06, pick(K.colors.antenna, 3));
      const tilt = ds.tiltMin + ((rC * 7.31) % 1) * (ds.tiltMax - ds.tiltMin);
      out.dishes.push(x, sy + ds.mastH, z, yaw, tilt, ds.r / 0.5, pick(K.colors.dish, 5));
    }
  }
}

// ---- instanced fill ----
function fillInstances(im, arr, stride, THREE, sx, sy, sz) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const vP = new THREE.Vector3(), vS = new THREE.Vector3(), c = new THREE.Color();
  const AY = new THREE.Vector3(0, 1, 0);
  const n = arr.length / stride;
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    q.setFromAxisAngle(AY, arr[o + 3]);
    vP.set(arr[o], arr[o + 1], arr[o + 2]);
    vS.set(arr[o + 4] * (sx || 1), arr[o + 5] * (sy || 1), arr[o + 6] * (sz || 1));
    m4.compose(vP, q, vS);
    im.setMatrixAt(i, m4);
    c.setHex(arr[o + 7]);
    im.setColorAt(i, c);
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
}

// ---- build(): sync handle (Addendum A1) + async populate ----
function build(ctx) {
  const THREE = ctx.THREE;
  const g = new THREE.Group();
  g.name = 'pc03-group';
  const S = stats();
  S.gen++; S.done = false; S.phase = 'loading';
  S.tiles = 0; S.blds = 0; S.surv = 0; S.gableB = 0; S.gableUnits = 0;
  S.capOnly = 0; S.box = 0; S.cyl = 0; S.dish = 0; S.minY = 1e9; S.roadSkipped = 0;
  S.sample = [];
  // SYNCHRONOUS: one WHITE atlas cell + base geos (registry captures `geos` by
  // reference at build time; late pushes would be missed — so allocate now).
  // Tints come from instanceColor; UVs are rewritten to the cell centre and a
  // white vertex-color attribute is added (material has vertexColors:true).
  const cell = ctx.atlas.alloc((gg, c) => { gg.fillStyle = '#ffffff'; gg.fillRect(0, 0, c, c); });
  S.atlasCell = cell ? cell.i : -1;
  const geos = [];
  let boxGeo = null, cylGeo = null, dishGeo = null;
  if (cell) {
    boxGeo = new THREE.BoxGeometry(1, 1, 1);
    cylGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.85, 8); // tank base; per-instance scale -> tank.r/h
    // RJ09: satellite-dish base — disc r=0.5 h=0.055, axis rotated to -Z
    // (local +Z = inward per put() yaw convention, so the disc faces the
    // street); per-instance scale -> dish.r/0.5, Euler YXZ(pitch=tilt, yaw).
    dishGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.055, 14);
    dishGeo.rotateX(-Math.PI / 2);
    geos.push(boxGeo, cylGeo, dishGeo);
    for (const geo of geos) {
      const uv = geo.attributes.uv;
      const uc = (cell.u0 + cell.u1) / 2, vc = (cell.v0 + cell.v1) / 2;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uc, vc);
      uv.needsUpdate = true;
      const n = geo.attributes.position.count;
      const cols = new Float32Array(n * 3); cols.fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
  }
  const out = {
    K: null, guard: null, boxes: [], cyls: [], dishes: [], // dishes: x,y,z,yaw,tilt,scale,hex (stride 7)
    blds: 0, surv: 0, gableB: 0, gableUnits: 0, capOnly: 0, roadSkipped: 0, minY: 1e9,
  };
  (async () => {
    try {
      const K = await ctx.load('pho_co/PC03.json');
      out.K = K;
      const datas = await Promise.all(TILES.map(([i, j]) => ctx.load('t_' + i + '_' + j + '.json')));
      if (!g.parent) return; // unloaded before data arrived => abort, no leak
      for (let ti = 0; ti < datas.length; ti++) {
        processTile(datas[ti], TILES[ti][0] + ',' + TILES[ti][1], out);
        S.tiles = ti + 1;
      }
      if (!g.parent) return;
      if (!cell) throw new Error('atlas full (alloc returned null)');
      const mat = ctx.atlas.material(); // shared — do NOT dispose
      const nBox = out.boxes.length >> 3, nCyl = out.cyls.length >> 3;
      if (nBox > 0) {
        const im = new THREE.InstancedMesh(boxGeo, mat, nBox);
        im.name = 'pc03-box';
        fillInstances(im, out.boxes, 8, THREE);
        g.add(im);
      }
      if (nCyl > 0) {
        const im2 = new THREE.InstancedMesh(cylGeo, mat, nCyl);
        im2.name = 'pc03-cyl';
        fillInstances(im2, out.cyls, 8, THREE, K.tank.r / 0.42, K.tank.h / 0.85, K.tank.r / 0.42);
        g.add(im2);
      }
      // RJ09: dish IM — custom fill (pitch+yaw rotation, fillInstances is
      // Y-axis-only): R = Ry(yaw)·Rx(tilt) maps the -Z disc normal to
      // outward-street + tilt above horizontal (derivation in dishGeo comment).
      const nDish = (out.dishes.length / 7) | 0;
      if (nDish > 0 && dishGeo) {
        const im3 = new THREE.InstancedMesh(dishGeo, mat, nDish);
        im3.name = 'pc03-dish';
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
        const e3 = new THREE.Euler(0, 0, 0, 'YXZ');
        const vP = new THREE.Vector3(), vS = new THREE.Vector3(), c3 = new THREE.Color();
        for (let i = 0; i < nDish; i++) {
          const o = i * 7;
          vP.set(out.dishes[o], out.dishes[o + 1], out.dishes[o + 2]);
          e3.set(out.dishes[o + 4], out.dishes[o + 3], 0);
          q.setFromEuler(e3);
          vS.setScalar(out.dishes[o + 5]);
          m4.compose(vP, q, vS);
          im3.setMatrixAt(i, m4);
          c3.setHex(out.dishes[o + 6]);
          im3.setColorAt(i, c3);
        }
        im3.instanceMatrix.needsUpdate = true;
        if (im3.instanceColor) im3.instanceColor.needsUpdate = true;
        im3.computeBoundingSphere();
        g.add(im3);
      }
      S.blds = out.blds; S.surv = out.surv; S.gableB = out.gableB;
      S.gableUnits = out.gableUnits; S.capOnly = out.capOnly;
      S.roadSkipped = out.roadSkipped; S.minY = out.minY;
      S.box = nBox; S.cyl = nCyl; S.dish = nDish;
      // ~200 sample centres for the gate test's INDEPENDENT onRoad check.
      if (nBox > 0) {
        const step = Math.max(1, Math.floor(nBox / 200));
        for (let i = 0; i < nBox; i += step) {
          const o = i * 8;
          S.sample.push([out.boxes[o], out.boxes[o + 2]]);
        }
      }
      S.phase = 'done'; S.done = true;
    } catch (e) {
      const msg = 'PC03 g' + S.gen + ': ' + String((e && e.message) || e).slice(0, 150);
      if (S.errors.length < 20) S.errors.push(msg);
      const P = (typeof window !== 'undefined') && window.__phoco;
      if (P && P.errors.length < 20) P.errors.push(msg);
      S.phase = 'error';
    }
  })();
  return { group: g, cols: [], draws: 3, geos }; // RJ09: box + cyl + dish (dish prob 0.3 -> present; conservative if 0)
}

// Area: circle around the 9 OQ tiles (x[-1000,500] z[-1500,0]); r=910 keeps
// every tile corner within the registry's 400 m build gate (max corner dist
// 1154 - 910 = 244 < 400) and unloads only when far away (>550 m).
registerPhoCo({
  id: 'PC03',
  area: { x: -200, z: -670, r: 910 },
  build,
});

// Offline probe hook (node, no THREE needed — processTile/decompose/emit are
// pure JS): parity census before the browser gate. NOT used by the game.
export const __pc03Probe = {
  processTile, decompose, emitFeatures, makeRoadIndex, classify, classifyZn02,
  hash01, pickFloors, unitDepth, TILES, stats,
};