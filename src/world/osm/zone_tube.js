// zone_tube.js — WAVE 14 ZN03: styling rule for the "tube" zone (Phố Cổ,
// old_quarter). Consumer of the FROZEN ZN00 API (zones/API.md, published by
// fp4): registers the tube handler via registerHandler('tube', ...) at import
// time. DEPENDENCY: requires src/world/osm/zones.js (ZN00) to be applied
// BEFORE this patch; merge order ZN00 -> ZN03.
//
// Rule text (zones.json rules.tube): "narrow 3-5 m fronts wall to wall,
// 2-4 storeys, tiled roofs, dense signs, no yard, no gap".
//
// How the tube look is produced with EXISTING builders (no new geometry code):
//   house_kit/oq_tube_01..17 — META width [3.4,4.2] m, depth [12,16] m,
//   floors [2,4], tiled roofs, sign band + blade sign slots, shutter shop.
//   These templates ARE the rule; this module decides WHICH template and
//   WHICH storey count each building gets, deterministically (same seed
//   convention as district_civic.js classify(): bbox-centre hash).
//
// Typed/real buildings KEEP their look (style() -> null): OSM-typed civic,
// tower and real-use kinds are real buildings, not untyped "blk" mass.
// Untyped residential (blk/house/yes/detached/terrace/residential) inside
// the zone is restyled to a tube house per the rule above.
//
// Engine integration points (API.md §3): house pass maps style name 'tube'
// to the oq_tube kit family with tubePlan() params (floors/frontage/rowOf);
// vacant-lot kits and alley fills in the zone are ALLOWED (skip -> false,
// alley fills already use oq_tube templates); shop signs DENSE -> allowed.
// drop/lawn are NOT registered: global enforcement (road/lake/park/rail/
// temple yard) owns removal; the tube rule wants wall-to-wall, never lawn.
import { registerHandler } from './zones.js';
import { mulberry32 } from '../../core/00_const.js';

export const TUBE_ZONE_ID = 'old_quarter';
export const TUBE_STYLE_NAME = 'tube'; // style() return value the engine maps to oq_tube kit family

// Frozen spec copy (consumed by engine/house_kit routing + zone_check tooling).
export const TUBE_STYLE = {
  rule: 'tube', zoneId: TUBE_ZONE_ID,
  family: 'oq_tube',
  ids: ['oq_tube_01', 'oq_tube_02', 'oq_tube_03', 'oq_tube_04', 'oq_tube_05',
    'oq_tube_06', 'oq_tube_07', 'oq_tube_08', 'oq_tube_09', 'oq_tube_10',
    'oq_tube_11', 'oq_tube_12', 'oq_tube_13', 'oq_tube_14', 'oq_tube_15',
    'oq_tube_16', 'oq_tube_17'],
  floors: [2, 4],          // storey clamp (rule: 2-4)
  frontage: [3, 5],        // m, narrow street front (rule: 3-5 m)
  frontageUnit: 4.5,       // mean tube front used for wall-to-wall rows
  roof: 'tile',            // kit default
  signs: 'dense',          // kit sign band + blade sign ON (rule: dense signs)
  yard: false,             // no yard fills inside the zone
  gap: false,              // wall to wall: adjacent fronts share party walls
};

// Untyped residential kinds the nhà ống pass treats as houses (district_houses.js
// KB set) minus typed apartment blocks; everything else keeps its look.
const RESTYLE_KINDS = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1 };

// Typed/real buildings: OSM-typed civic + tower + real-use kinds. Kept as-is
// inside the tube zone (same philosophy as the state rule: real typed buildings
// and landmarks are never mass-restyled).
const KEEP_KINDS = {
  government: 1, police: 1, civic: 1, public: 1, school: 1, kindergarten: 1,
  university: 1, college: 1, office: 1, commercial: 1, tower: 1, hotel: 1,
  apartments: 1, temple: 1, pagoda: 1, church: 1, museum: 1, market: 1,
  hospital: 1, retail: 1, garage: 1, yes_real: 1,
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

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Deterministic template pick: same seed convention as district_civic.js
// classify() so picks are stable across runs (no re-shuffle on reload).
export function tubeTemplateFor(cx, cz) {
  const seed = ((Math.round(cx) * 73856093) ^ (Math.round(cz) * 19349663)) >>> 0;
  const rng = mulberry32(seed);
  return TUBE_STYLE.ids[(rng() * TUBE_STYLE.ids.length) | 0];
}

// Full styling plan for one building record b = {kind, levels, h, ring}.
// Returns null when the building keeps its current look.
export function tubePlan(b) {
  if (!b || !b.ring || b.ring.length < 3) return null;
  const kind = b.kind || 'blk';
  if (KEEP_KINDS[kind]) return null;
  if (!RESTYLE_KINDS[kind]) return null; // unknown typed kind: keep (safe default)
  const [mnx, mxx, mnz, mxz] = ringBBox(b.ring);
  const cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2;
  const w = mxx - mnx, d = mxz - mnz;
  // Tube house = narrow front, deep lot: front is the SHORT side of the footprint.
  const frontRaw = Math.min(w, d);
  const depthRaw = Math.max(w, d);
  const lv = b.levels || (b.h > 0 ? Math.round(b.h / 3.2) : 0);
  const plan = {
    zone: TUBE_ZONE_ID, rule: 'tube', action: 'tube-kit',
    template: tubeTemplateFor(cx, cz),
    floors: clamp(lv || 3, TUBE_STYLE.floors[0], TUBE_STYLE.floors[1]),
    frontage: clamp(frontRaw, TUBE_STYLE.frontage[0], TUBE_STYLE.frontage[1]),
    depth: depthRaw,
    rowOf: 1, // wall-to-wall row count when the footprint is wider than one tube
    signs: TUBE_STYLE.signs, yard: TUBE_STYLE.yard, gap: TUBE_STYLE.gap,
    cx, cz,
  };
  if (frontRaw > TUBE_STYLE.frontage[1]) {
    plan.rowOf = clamp(Math.ceil(frontRaw / TUBE_STYLE.frontageUnit), 2, 6);
  }
  if (frontRaw < TUBE_STYLE.frontage[0]) plan.narrow = true; // below kit min: scale, don't split
  return plan;
}

// Handler registered for ruleAt() === 'tube' (API.md §2 registerHandler).
export const TUBE_HANDLER = {
  // style name the engine maps to the oq_tube kit family (see tubePlan for
  // per-building params). null = keep current look for typed/real buildings.
  style(b) {
    const p = tubePlan(b);
    return p ? TUBE_STYLE_NAME : null;
  },
  // Vacant-lot kits + alley fills + signs are ALLOWED inside the tube zone:
  // the old quarter is wall-to-wall houses with dense signs; alley fills
  // already use oq_tube templates. Never skip, never lawn (no gaps allowed).
  skip() { return false; },
};

registerHandler(TUBE_STYLE.rule, TUBE_HANDLER);

// Per-rule violation rows for tools/zone_check.mjs (API.md §4b): a tube-zone
// building with an untyped residential kind that the engine did NOT route
// through the tube styling is a soft warning. b must carry b.rule (set by
// annotateBuildings) and optionally b.zoned === true after engine restyle.
export function tubeViolations(list) {
  const rows = [];
  if (!Array.isArray(list)) return rows;
  for (const b of list) {
    if (!b || b.rule !== 'tube') continue;
    const kind = b.kind || 'blk';
    if (!RESTYLE_KINDS[kind]) continue;
    if (b.zoned || b.kitTemplate || b.styleApplied) continue; // engine restyled it
    rows.push({ kind: 'tube-unstyled', x: b.cx || 0, z: b.cz || 0, what: kind });
  }
  return rows;
}