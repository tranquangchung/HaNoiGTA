// zones.js — ZN00 zoning engine (WAVE 14, BACKLOG.md:345-354).
// Pure math + data: NO three.js import, so tools/zone_check.mjs can reuse the
// exact same detection offline. Canonical borders/rules: zones/zones.json —
// the copy below is FROZEN INLINE (game tree must stay self-contained); if
// zones.json changes, re-sync this block in the same patch.
//
// Contract (zones/API.md): zoneAt / ruleAt / centroidOfRing / annotate +
// applyTileZoning (ONE pass over every tile's buildings before
// districtCivicPass/houses), registerHandler per-rule hooks for ZN01..ZN06,
// global hard enforcement (no house on road/lake/bank/park/rail/landmark yard,
// dropped WITH colliders — a dropped building never reaches the passes that
// create colliders, so removal is automatic and symmetric).
// rule 'default' (outside every zone) = CURRENT LOOK, zero behaviour change.

const ZONES = [
  { id: 'ba_dinh', name: 'Lang Bac - Phu Chu tich - Quoc hoi', rule: 'state', poly: [[-2440, -1200], [-2080, -1330], [-1696, -1429], [-1293, -1348], [-1417, -460], [-1860, -579], [-2060, -610], [-2160, -640], [-2300, -900]] },
  { id: 'citadel', name: 'Hoang thanh - khu quan su Ly Nam De', rule: 'state', poly: [[-1293, -1348], [-677, -1231], [-890, -148], [-1190, -211], [-1417, -460]] },
  { id: 'embassy', name: 'Dien Bien Phu - Tran Phu - Nguyen Thai Hoc', rule: 'villa', poly: [[-1417, -460], [-1860, -579], [-1916, -242], [-1136, -2], [-890, -148], [-1190, -211]] },
  { id: 'old_quarter', name: 'Pho co', rule: 'tube', poly: [[-824, -14], [-597, -1216], [-269, -1314], [418, -279], [60, -330], [-350, -278]] },
  { id: 'french', name: 'Pho Phap', rule: 'villa', poly: [[-920, 68], [-340, 190], [200, 420], [776, 414], [967, 1135], [261, 1154], [-1152, 902], [-1146, 510], [-1136, -2]] },
  { id: 'ktt_giang_vo', name: 'Khu tap the Giang Vo', rule: 'ktt', poly: [[-2613, -85], [-3387, 598], [-3560, 200], [-2900, -250]] },
  { id: 'ktt_thanh_cong', name: 'Khu tap the Thanh Cong', rule: 'ktt', poly: [[-3438, 645], [-3692, 1020], [-4186, 934], [-4100, 560]] },
  { id: 'west_lake', name: 'Quang An - Tay Ho', rule: 'lake_villa', poly: [[-3300, -4900], [-2300, -5000], [-2000, -3546], [-2700, -3300]] },
];

export const RULES = {
  state: 'no tube house, no shop sign, no street-front kit house. Untyped houses become 1-3 storey yellow office/villa in a walled garden, or lawn and trees. Keep only real typed buildings and landmarks. Nothing new inside 200 m of lang (-1850,-883): open square, grass, trees, fence.',
  villa: '2-3 storey ochre villa, green shutters, tiled hip roof, yard, fence, big trees; small shop signs only on commercial streets (Trang Tien, Hang Bai, Ba Trieu, Pho Hue, Trang Thi)',
  tube: 'narrow 3-5 m fronts wall to wall, 2-4 storeys, tiled roofs, dense signs, no yard, no gap',
  ktt: 'long 4-5 storey slab blocks in parallel rows, cage balconies, ground-floor shops, courtyards with trees',
  lake_villa: '2-4 storey villas and small apartment houses with gardens, few signs',
  alley_default: 'outside all zones: houses reached only by ngo/ngach are 2-4 storeys, small or no signs; main streets 4-6 storeys with signs; towers only at existing tower boxes',
  global: 'no house on a road, lake, river bank, park, railway, or inside a temple/landmark yard',
};

export { ZONES };

// ray-cast point-in-polygon (matches the pip() convention in house_kit_build.js)
function pip(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function dSeg2(px, pz, a, b) {
  const ax = a[0], az = a[1], bx = b[0], bz = b[1];
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const ex = px - (ax + dx * t), ez = pz - (az + dz * t);
  return ex * ex + ez * ez;
}

function dRing2(px, pz, ring) {
  let best = Infinity;
  for (let i = 0; i + 1 < ring.length; i++) {
    const d = dSeg2(px, pz, ring[i], ring[i + 1]);
    if (d < best) best = d;
  }
  if (ring.length > 2) {
    const d = dSeg2(px, pz, ring[ring.length - 1], ring[0]);
    if (d < best) best = d;
  }
  return best;
}

/** zone object (first match in file order) or null — x east, z south, metres. */
export function zoneAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const zn of ZONES) if (pip(x, z, zn.poly)) return zn;
  return null;
}

/** rule string for a point; 'default' outside every zone = current look. */
export function ruleAt(x, z) {
  const zn = zoneAt(x, z);
  return zn ? zn.rule : 'default';
}

/** footprint centroid = bbox centre of the OSM ring (same convention as
 *  district_civic.js classify); zones.json: never cut a house in two. */
export function centroidOfRing(ring) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring || []) {
    if (!p) continue;
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
  }
  if (x0 > x1) return [0, 0];
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

// ---------- landmark yard rings (set once by buildOsmCity) -------------------
let LM_RINGS = [];
export function setLandmarkRings(list) { LM_RINGS = Array.isArray(list) ? list : []; }

// ---------- per-tile detection index (tile data: roads/water/green/rail) -----
// Margins are deliberate and conservative: a violation means the CENTROID is
// on the feature or inside its bank strip, never merely near it. Tune here.
export const MARGINS = { road: 1.0, water: 2.0, park: 1.0, rail: 1.5, yard: 2.0 };

export function makeTileIndex(data) {
  const roads = (data && data.roads) || [];
  const water = (data && data.water) || [];
  const green = (data && data.green) || [];
  const rail = (data && data.rail) || [];
  return {
    onRoad(x, z) {
      for (const r of roads) {
        const pts = r && r.pts; if (!pts || pts.length < 2) continue;
        const hw = (r.width || 5) / 2 + MARGINS.road;
        for (let i = 0; i + 1 < pts.length; i++)
          if (dSeg2(x, z, pts[i], pts[i + 1]) < hw * hw) return true;
      }
      return false;
    },
    onWater(x, z) { // lake/river body + bank strip
      for (const w of water) {
        const ring = w && w.ring; if (!ring || ring.length < 3) continue;
        if (pip(x, z, ring)) return true;
        const m = MARGINS.water;
        if (dRing2(x, z, ring) < m * m) return true;
      }
      return false;
    },
    onPark(x, z) {
      for (const g of green) {
        const ring = g && g.ring; if (!ring || ring.length < 3) continue;
        if (pip(x, z, ring)) return true;
        const m = MARGINS.park;
        if (dRing2(x, z, ring) < m * m) return true;
      }
      return false;
    },
    onRail(x, z) {
      for (const rd of rail) {
        const pts = rd && rd.pts; if (!pts || pts.length < 2) continue;
        const hw = (rd.width || 3) / 2 + MARGINS.rail;
        for (let i = 0; i + 1 < pts.length; i++)
          if (dSeg2(x, z, pts[i], pts[i + 1]) < hw * hw) return true;
      }
      return false;
    },
    inLandmarkYard(x, z) {
      for (const ring of LM_RINGS) {
        if (!ring || ring.length < 3) continue;
        if (pip(x, z, ring)) return true;
        const m = MARGINS.yard;
        if (dRing2(x, z, ring) < m * m) return true;
      }
      return false;
    },
  };
}

/** hard global-rule violation for a centroid, or null (zones.json "global"). */
export function globalViolation(idx, x, z) {
  if (idx.onRoad(x, z)) return 'road';
  if (idx.onWater(x, z)) return 'water';
  if (idx.onPark(x, z)) return 'park';
  if (idx.onRail(x, z)) return 'rail';
  if (idx.inLandmarkYard(x, z)) return 'yard';
  return null;
}

// ---------- per-rule handler registry (ZN01..ZN06 plug-in point) -------------
// handler = { style?(b)->styleName|null, drop?(b)->bool, lawn?(b)->bool,
//             skipLot?(b)->bool, skipSeg?(x,z)->bool }
// Allowed style names = district_civic.js BUCKET keys: villa, school,
// frenchCivic, soviet, glass, newap. Unregistered rule => no-op (current look).
const HANDLERS = {};
const GENERIC_KIND = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1, retail: 1, garage: 1, shed: 1 };
export function registerHandler(rule, h) { HANDLERS[rule] = h || null; }
export function handlerAt(x, z) { return HANDLERS[ruleAt(x, z)] || null; }
/** vacant-lot kit / alley-fill placement allowed? */
export function lotAllowed(x, z) {
  const h = handlerAt(x, z);
  return !(h && h.skipLot && h.skipLot({ x, z }));
}
/** shopfront/street-facing seg allowed? (shop-sign gating) */
export function segAllowed(x, z) {
  const h = handlerAt(x, z);
  return !(h && h.skipSeg && h.skipSeg(x, z));
}

// ---------- audit trail (zone_check runtime mode; capped, dev-visible) ------
const AUDIT = [];
export function getAudit() { return AUDIT; }
export function resetAudit() { AUDIT.length = 0; }

// ---------- the ONE engine pass (index.js tile flow, before civic/houses) ---
/** Annotates every building with b.zone/b.rule, then applies actions:
 *  global violation => drop (no collider is ever created for it);
 *  handler.drop => drop; handler.lawn => drop + lawnSpots entry (index.js
 *  paints a green quad with the existing greenA/mats.green accumulator);
 *  handler.style => b.forceStyle (district_civic restyles via BUCKET);
 *  duplicate ring in the same tile => drop (AU10 dedupe, keeps first copy).
 *  Mutates bData.buildings in place; returns stats. */
export function applyTileZoning(bData, data) {
  const list = (bData && bData.buildings) || [];
  const idx = makeTileIndex(data || {});
  const keep = [];
  const lawnSpots = [];
  let dropped = 0, lawns = 0, styled = 0, dupes = 0;
  const seenRings = new Set(); // AU10: exact-duplicate ring dedupe (extraction double-appends)
  for (const b of list) {
    const r = b && b.ring;
    if (!r || r.length < 3) { keep.push(b); continue; } // no footprint: untouched
    // AU10 (WAVE 16): a building whose ring is byte-identical (0.1 m grid) to an
    // earlier one in the SAME tile is an extraction double-append: it renders a
    // second copy on top + a duplicate collider that stops cars. Keep the FIRST
    // copy (it carries the richer kind), drop later ones. Verified safe: global
    // scan 2026-12-11 finds exactly 6 such buildings in 939 tiles (4 tiles),
    // zero cross-tile duplicates, zero false positives (terraces share walls,
    // not rings).
    const fp = r.map((p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10)).join(';');
    if (seenRings.has(fp)) {
      dupes++;
      const dc = centroidOfRing(r);
      if (AUDIT.length < 5000) AUDIT.push({ x: Math.round(dc[0]), z: Math.round(dc[1]), kind: b.kind || 'blk', rule: 'dedup', why: 'dup' });
      continue;
    }
    seenRings.add(fp);
    const c = centroidOfRing(r);
    const cx = c[0], cz = c[1];
    b.zone = zoneAt(cx, cz);
    b.rule = b.zone ? b.zone.rule : 'default';
    const h = HANDLERS[b.rule];
    let act = 'keep';
    const gv = globalViolation(idx, cx, cz);
    if (gv && GENERIC_KIND[b.kind || 'blk']) act = 'drop'; // a typed building (temple, school, station) is real: keep it
    else if (h) {
      if (h.drop && h.drop(b)) act = 'drop';
      else if (h.lawn && h.lawn(b)) act = 'lawn';
      else if (h.style) { const s = h.style(b); if (s) { b.forceStyle = s; styled++; } }
    }
    if (act === 'drop') {
      dropped++;
      if (AUDIT.length < 5000) AUDIT.push({ x: Math.round(cx), z: Math.round(cz), kind: b.kind || 'blk', rule: b.rule, why: gv || 'handler' });
      continue;
    }
    if (act === 'lawn') {
      lawns++;
      let ext = 0;
      for (const p of r) ext = Math.max(ext, Math.hypot(p[0] - cx, p[1] - cz));
      lawnSpots.push({ x: cx, z: cz, r: Math.max(4, Math.min(10, ext * 0.6)) });
      continue;
    }
    keep.push(b);
  }
  bData.buildings = keep;
  return { dropped, lawns, styled, dup: dupes, lawnSpots };
}

// ---------- AU07: footprint-level road clearance (WAVE 16 district audit) ----
// applyTileZoning only tests the CENTROID, so a house whose footprint still
// covers part of a carriageway survives and its wall+collider blocks the road
// (AU07 cell census: 1256 survivors, worst in service alleys). Code rule, no
// data list: shrink the ring toward its centroid until every footprint sample
// (vertex + edge midpoint) clears the carriageway edge by FP_CLEAR; if that
// needs s < FP_S_MIN the house sits too deep in the road to save -> drop
// (dropped WITH colliders, same symmetry as the centroid rule). Typed
// buildings stay exempt exactly like the centroid rule. Runs AFTER
// applyTileZoning on the keep list; mutates b.ring in place (mesh + collider
// passes downstream read the shrunk ring). Same road set as onRoad (no
// bridge filter): a centroid that survived is >= hw+1.0 from every centreline,
// so s=0 is always clear and the binary search is monotone.
export const FP_CLEAR = 0.15; // metres a footprint sample must stay off the carriageway edge
export const FP_S_MIN = 0.55; // shrink below this = too destructive, drop instead
export function applyFootprintClearance(bData, data) {
  const list = (bData && bData.buildings) || [];
  const segs = [];
  for (const r of (data && data.roads) || []) {
    const pts = r && r.pts; if (!pts || pts.length < 2) continue;
    const hw = (r.width || 5) / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      segs.push({ a, b, hw, t: hw + FP_CLEAR,
        x0: Math.min(a[0], b[0]) - hw - FP_CLEAR, x1: Math.max(a[0], b[0]) + hw + FP_CLEAR,
        z0: Math.min(a[1], b[1]) - hw - FP_CLEAR, z1: Math.max(a[1], b[1]) + hw + FP_CLEAR });
    }
  }
  if (!segs.length) return { shrunk: 0, dropped: 0 };
  let shrunk = 0, dropped = 0;
  const keep = [];
  for (const b of list) {
    const r = b && b.ring; if (!r || r.length < 3) { keep.push(b); continue; }
    if (!GENERIC_KIND[b.kind || 'blk']) { keep.push(b); continue; } // typed building: exempt (centroid-rule parity)
    const c = centroidOfRing(r), cx = c[0], cz = c[1];
    // samples: vertices + edge midpoints (a road crossing the ring middle hits an edge)
    const S = [];
    for (let k = 0; k < r.length; k++) {
      const p = r[k], q = r[(k + 1) % r.length];
      S.push(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    // bbox reject: only segs whose expanded box can contain a sample
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (let k = 0; k < S.length; k += 2) {
      if (S[k] < bx0) bx0 = S[k]; if (S[k] > bx1) bx1 = S[k];
      if (S[k + 1] < bz0) bz0 = S[k + 1]; if (S[k + 1] > bz1) bz1 = S[k + 1];
    }
    const near = [];
    for (const s of segs) if (s.x0 <= bx1 && s.x1 >= bx0 && s.z0 <= bz1 && s.z1 >= bz0) near.push(s);
    if (!near.length) { keep.push(b); continue; }
    // violation? any sample inside hw+FP_CLEAR of a centreline
    let viol = false;
    for (const s of near) {
      const t2 = s.t * s.t;
      for (let k = 0; k < S.length; k += 2) if (dSeg2(S[k], S[k + 1], s.a, s.b) < t2) { viol = true; break; }
      if (viol) break;
    }
    if (!viol) { keep.push(b); continue; }
    // largest scale s in [0,1] with every sample clear (monotone: s=0 = centroid, clear)
    const clear = (sc) => {
      for (const s of near) {
        const t2 = s.t * s.t;
        for (let k = 0; k < S.length; k += 2) {
          const px = cx + (S[k] - cx) * sc, pz = cz + (S[k + 1] - cz) * sc;
          if (dSeg2(px, pz, s.a, s.b) < t2) return false;
        }
      }
      return true;
    };
    let lo = 0, hi = 1;
    for (let it = 0; it < 14; it++) { const m = (lo + hi) / 2; if (clear(m)) lo = m; else hi = m; }
    let s = lo;
    if (!clear(s)) { s *= 0.85; if (!clear(s)) { s *= 0.85; if (!clear(s)) s = -1; } }
    if (s < FP_S_MIN) {
      dropped++; // deep in the carriageway: drop (never reaches the collider passes)
      if (AUDIT.length < 5000) AUDIT.push({ x: Math.round(cx), z: Math.round(cz), kind: b.kind || 'blk', rule: b.rule, why: 'road-fp' });
      continue;
    }
    shrunk++;
    const nr = new Array(r.length);
    for (let k = 0; k < r.length; k++) nr[k] = [cx + (r[k][0] - cx) * s, cz + (r[k][1] - cz) * s];
    b.ring = nr;
    keep.push(b);
  }
  bData.buildings = keep;
  return { shrunk, dropped };
}
