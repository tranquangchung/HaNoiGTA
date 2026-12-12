// zone_alley_default.js — WAVE 14 ZN06: styling rule for ruleAt() === 'default'
// (the whole map OUTSIDE the 8 zones of zones.json). Consumer of the FROZEN
// ZN00 API (zones/API.md, published by fp4): registers the default handler via
// registerHandler('default', ...) at import time. DEPENDENCY: requires
// src/world/osm/zones.js (ZN00) to be applied BEFORE this patch; merge order
// ZN00 -> ZN06. Until ZN00 lands, nothing imports this module: zero behaviour
// change, zero build cost.
//
// Rule text (zones.json rules.alley_default): "outside all zones: houses
// reached only by ngo/ngach are 2-4 storeys, small or no signs; main streets
// 4-6 storeys with signs; towers only at existing tower boxes".
//
// This rule does NOT swap builders: the existing nhà ống pass (houses.js) IS
// the look. The module decides, per building, from OSM data + the tile's road
// classes only (same outward-normal +2.5 m wall probe as houses.js buildOne):
//   access 'main'  = some wall faces a main-street segment (motorway..tertiary
//                    +links/unclassified, OR any class >= 6.5 m wide — a wide
//                    residential lane is a street front, not an ngo).
//   access 'alley' = faces only narrow lanes: ngo.js ALLEY_CLS
//                    (residential/service/living_street/pedestrian) under
//                    6.5 m, plus the render-only paving classes (footway/
//                    path/steps/cycleway/track/bridleway).
//   access 'none'  = no wall faces any road (block-interior house, reached
//                    through an ngo) — treated as alley/quiet.
//   plan:   alley -> storeys remapped to 2-4, sign/shop-open thresholds
//                   scaled 0.2 (small or no signs).
//           main  -> storeys capped at 6 (never RAISE: a taller house than
//                   OSM drew would poke through its collider), signs normal.
//   towers: buildings the house pass already treats as blocks/tower boxes
//           (footprint > 600 m² or OSM levels > 7 — houses.js BLOCK_AREA /
//           pickFloors) keep their look: "towers only at existing tower
//           boxes" = never invent height.
//   typed/sacred/shed/civic kinds keep their look (same philosophy as ZN03:
//   real buildings are never mass-restyled).
//
// Engine integration (API.md §2/§3). NOTE: API.md's hook-site list has no
// houses.js site, so the storey/sign effect needs ONE consult inside the
// house pass; the ready-to-paste snippet lives in
// backlog_claims/ZN06/done.txt. Shape:
//   const acc = createAccessIndex(data.roads || []);   // once per tile
//   const plan = alleyPlan(b, acc);                    // per building (b.rule
//                                                      // === 'default' only)
//   // plan.mode 'remap': floors = plan.floors[0] + ((ur() * span) | 0)
//   //        'cap':      floors = Math.min(floors, plan.floors[1])
//   // plan.signScale multiplies groundDecor's board/vert/open thresholds
//   // (thresholds only — identical rng draw order, deterministic).
// Handler: style() returns ALLEY_STYLE_NAME (marker for the engine; the
// look itself is the existing nhà ống pass); skip() = false — vacant-lot kits
// and alley fills ARE the alley look; drop/lawn NOT registered (global
// enforcement owns removal; this rule wants quiet houses, not gaps).
import { registerHandler } from './zones.js';

export const RULE_NAME = 'default';            // ruleAt() outside every zone
export const ZONE_RULE_JSON = 'alley_default'; // zones.json rules key
export const ALLEY_STYLE_NAME = 'alley-default';

export const ALLEY_STYLE = {
  rule: RULE_NAME,
  zoneId: null,               // whole map outside the 8 zones
  family: null,               // no builder swap: houses.js nhà ống pass
  floorsAlley: [2, 4],        // rule: ngo/ngach houses 2-4 storeys
  floorsMain: [4, 6],         // rule: main streets 4-6 (cap only, never raise)
  signScaleAlley: 0.2,        // small or no signs
  signScaleMain: 1.0,
  mainMinWidth: 6.5,          // m; >= this any class counts as a main street
  blockArea: 600,             // m² — houses.js BLOCK_AREA (tower box)
  blockLevels: 7,             // levels > 7 — houses.js tower box
};

// Road classes. MAIN = motorised street classes; everything else is alley /
// paving (same sets as ngo.js ALLEY_CLS + index.js RENDER_ONLY).
const MAIN_CLS = new Set(['motorway', 'trunk', 'primary', 'secondary',
  'tertiary', 'tertiary_link', 'secondary_link', 'primary_link', 'unclassified']);

// Untyped residential kinds the nhà ống pass treats as houses (district_houses
// KB set minus typed apartments); every other kind keeps its look.
const RESTYLE_KINDS = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1 };
// Typed/real buildings, never mass-restyled by a zoning rule (ZN03 parity).
const KEEP_KINDS = {
  government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1,
  university: 1, college: 1, office: 1, commercial: 1, tower: 1, hotel: 1,
  apartments: 1, temple: 1, pagoda: 1, church: 1, cathedral: 1, shrine: 1,
  museum: 1, market: 1, hospital: 1, retail: 1, garage: 1, shed: 1, roof: 1,
  hut: 1, train_station: 1, church_yard: 1,
};

function ringBBox(r) {
  let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (const p of r) {
    if (p[0] < mnx) mnx = p[0];
    if (p[0] > mxx) mxx = p[0];
    if (p[1] < mnz) mnz = p[1];
    if (p[1] > mxz) mxz = p[1];
  }
  return [mnx, mxx, mnz, mxz];
}

function ringArea(r) {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

// ---------------------------------------------------------------------------
// Access index: same segment grid + reach (half width + 2.5 m) as the
// houses.js roadIndex, but each segment carries its main/alley class.
// clsAt(x, z) -> 'main' | 'alley' | null; when several roads reach the point
// the widest class wins (a house facing both a lane and the avenue behind it
// is a main-street house).
// ---------------------------------------------------------------------------
export function createAccessIndex(roads) {
  const CELL = 24;
  const grid = new Map();
  const segs = [];
  for (const r of roads || []) {
    const pts = r.pts || [];
    const w = r.width || 5;
    const main = MAIN_CLS.has(r.cls) || w >= ALLEY_STYLE.mainMinWidth ? 1 : 0;
    const hw = w / 2 + 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const k = segs.length;
      segs.push([a[0], a[1], b[0], b[1], hw, main]);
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
  return {
    clsAt(x, z) {
      const c = grid.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL));
      if (!c) return null;
      let hit = null;
      for (const k of c) {
        const s = segs[k], dx = s[2] - s[0], dz = s[3] - s[1];
        const L2 = dx * dx + dz * dz;
        let t = L2 > 0 ? ((x - s[0]) * dx + (z - s[1]) * dz) / L2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = s[0] + dx * t - x, qz = s[1] + dz * t - z;
        if (qx * qx + qz * qz < s[4] * s[4]) {
          if (s[5]) return 'main';           // main wins outright
          hit = 'alley';
        }
      }
      return hit;
    },
  };
}

// Access of one building: walk its ring walls exactly like houses.js buildOne
// (segments > 2.2 m, outward normal, probe 2.5 m out) and ask the index.
// Returns 'main' | 'alley' | 'none' | null (no index / degenerate ring).
export function accessOfRing(ring, acc) {
  if (!acc || !ring || ring.length < 4) return null;
  let anyAlley = false;
  const bb = ringBBox(ring);
  const cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2;
  const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0],
    ring[0][1] - ring[ring.length - 1][1]) < 0.05;
  const segs = closed ? ring.length - 1 : ring.length;
  for (let e = 0; e < segs; e++) {
    const p0 = ring[e], p1 = ring[(e + 1) % ring.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 2.2) continue;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;                        // outward normal
    const mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    const cls = acc.clsAt((p0[0] + p1[0]) / 2 + nx * 2.5, (p0[1] + p1[1]) / 2 + nz * 2.5);
    if (cls === 'main') return 'main';
    if (cls === 'alley') anyAlley = true;
  }
  return anyAlley ? 'alley' : 'none';
}

// ---------------------------------------------------------------------------
// Styling plan for one building record b = {kind, levels, h, ring} (+ b.rule
// === 'default' set by annotateBuildings — the caller decides WHEN to ask).
// Returns null when the building keeps its current look.
// ---------------------------------------------------------------------------
export function alleyPlan(b, acc) {
  if (!b || !b.ring || b.ring.length < 4) return null;
  const kind = b.kind || 'blk';
  if (KEEP_KINDS[kind]) return null;
  if (!RESTYLE_KINDS[kind]) return null; // unknown typed kind: keep (safe)
  const ring = b.ring;
  const area = ringArea(ring);
  const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
  // existing tower boxes keep their height (rule: towers only at tower boxes)
  if (area > ALLEY_STYLE.blockArea || lv > ALLEY_STYLE.blockLevels) return null;
  const access = accessOfRing(ring, acc);
  if (!access) return null;                     // no index: no opinion
  const quiet = access !== 'main';
  const bb = ringBBox(ring);
  const plan = {
    rule: RULE_NAME, action: 'restyle', access,
    quiet,
    // quiet: 'remap' -> floors = 2 + ((ur() * 3) | 0)  (uniform 2..4, same
    //        single rng draw as pickFloors, deterministic per unit)
    // main:  'cap'   -> floors = Math.min(floors, 6)   (never raise)
    mode: quiet ? 'remap' : 'cap',
    floors: quiet ? ALLEY_STYLE.floorsAlley.slice() : ALLEY_STYLE.floorsMain.slice(),
    signScale: quiet ? ALLEY_STYLE.signScaleAlley : ALLEY_STYLE.signScaleMain,
    cx: (bb[0] + bb[1]) / 2, cz: (bb[2] + bb[3]) / 2,
  };
  return plan;
}

// Handler registered for ruleAt() === 'default' (API.md §2). style() is a
// marker for the engine (the look IS the existing nhà ống pass); the real
// per-building effect is alleyPlan() consulted by the house pass (done.txt).
export const ALLEY_HANDLER = {
  style(b) {
    const p = alleyPlan(b, b && b.__znAccess ? b.__znAccess : null);
    return p ? ALLEY_STYLE_NAME : null;
  },
  // Vacant-lot kits + alley fills + signs are ALLOWED outside the zones:
  // ngó/ngach dressing IS the alley look; the quiet effect comes from the
  // storey/sign plan above. Never skip, never lawn (no gaps wanted).
  skip() { return false; },
};

registerHandler(RULE_NAME, ALLEY_HANDLER);

// Per-rule violation rows for tools/zone_check.mjs (API.md §4b): a default-rule
// untyped-residential building the engine did NOT route through alleyPlan is a
// soft warning. b must carry b.rule (annotateBuildings) and optionally
// b.zoned === true after the engine applied a plan.
export function alleyViolations(list) {
  const rows = [];
  if (!Array.isArray(list)) return rows;
  for (const b of list) {
    if (!b || b.rule !== RULE_NAME) continue;
    const kind = b.kind || 'blk';
    if (!RESTYLE_KINDS[kind] || KEEP_KINDS[kind]) continue;
    if (b.zoned || b.styleApplied) continue; // engine restyled it
    rows.push({ kind: 'alley-unstyled', x: b.cx || 0, z: b.cz || 0, what: kind });
  }
  return rows;
}
