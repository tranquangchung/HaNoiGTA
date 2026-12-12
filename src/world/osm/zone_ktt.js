// zone_ktt.js — WAVE 14 ZN04: styling rule for the "ktt" zones (khu tập thể
// slab blocks: ktt_giang_vo + ktt_thanh_cong). Consumer of the FROZEN ZN00
// API (zones/API.md, published by fp4): registers the ktt handler via
// registerHandler('ktt', ...) at import time. DEPENDENCY: requires
// src/world/osm/zones.js (ZN00) applied BEFORE this patch; merge order
// ZN00 -> ZN04.
//
// Rule text (zones.json rules.ktt): "long 4-5 storey slab blocks in parallel
// rows, cage balconies, ground-floor shops, courtyards with trees".
//
// How the ktt look is produced with EXISTING builders (no new geometry code):
//   house_kit/kt_block_01..07 — old collective blocks (khu tập thể): open-
//   gallery slabs, twin-core slabs, retail podiums; vertex colours; balcony[]
//   + facadeSign[] slots. Field-verified look: street_profiles/giang-vo.js
//   ("dãy slab 4-5 tầng pastel", "mix nhà kt_block 0.56 + md_tube 0.36 đúng
//   hint khu tập thể"). These templates ARE the rule; this module decides
//   WHICH template and WHICH storey count each building gets, deterministically
//   (same seed convention as district_civic.js classify(): bbox-centre hash).
//
// Long footprints: ZN04 census (play-v6 tiles inside both polys) finds slab
// rows 52-145 m long x 10-36 m deep, p50 levels 4. Templates clamp w to
// [10,15], so one unit cannot span a slab: the plan builds a ROW of units
// joined end-to-end along the long axis (rowOf = round(L/12)), which reads as
// one long slab with stair-core/gallery accents per unit — the parallel-rows
// look of a real khu tập thể.
//
// Typed/real buildings KEEP their look (style() -> null): the ktt zones hold
// real towers (census: up to 27 storeys / 86 m), schools, government, hotels,
// construction sites — real buildings, not untyped "blk" mass (the WAVE 14
// root-cause kind). Untyped residential (blk/house/yes/detached/terrace/
// residential) inside the zone is restyled to a slab row per the rule.
//
// Engine integration points (API.md §3): house pass maps style name 'ktt' to
// the kt_block kit family with kttPlan(b) params (template/floors/rowOf);
// vacant-lot kits and alley fills in the zone are ALLOWED (skip -> false;
// plots.js ALLEY_RE already routes kt_block fills); shop signs ALLOWED
// (ground-floor shops = rule). drop/lawn are NOT registered: global
// enforcement (road/lake/park/rail/temple yard) owns removal; the ktt rule
// wants slab rows + courtyard gaps, never blanket lawn.
import { registerHandler } from './zones.js';
import { mulberry32 } from '../../core/00_const.js';

export const KTT_ZONE_IDS = ['ktt_giang_vo', 'ktt_thanh_cong'];
export const KTT_STYLE_NAME = 'ktt'; // style() return value the engine maps to kt_block family

// Frozen spec copy (consumed by engine/house_kit routing + zone_check tooling).
export const KTT_STYLE = {
  rule: 'ktt', zoneIds: KTT_ZONE_IDS,
  family: 'kt_block',
  // 03 (3-storey gable wing) + 07 (3-4 stepped) excluded: rule floor is 4-5.
  // 01 open gallery / 02 twin-core balconies / 04 tall central-core /
  // 05 L-shaped / 06 retail-podium shopfront arcade (ground-floor shops).
  ids: ['kt_block_01', 'kt_block_02', 'kt_block_04', 'kt_block_05', 'kt_block_06'],
  floors: [4, 5],          // storey clamp (rule: 4-5)
  unitWidth: 12,           // m, mean kt_block front (META width 10..15) = row pitch
  rowGap: 0,               // units join end-to-end: the row reads as ONE long slab
  depthClamp: [9, 12],     // template META depth range; deeper slabs keep depth (engine clamps)
  balconyCage: true,       // rule: cage balconies -> decor lane hangs steel cages on balcony[] slots (WIRING ASK 3)
  shops: 'ground',         // rule: ground-floor shops -> kt_block_06 arcade + facadeSign[] slots
  courtTrees: true,        // rule: courtyards with trees -> decor ask between rows (WIRING ASK 4)
};

// Untyped residential kinds the nhà ống pass treats as houses (district_houses.js
// KB set) minus typed apartment blocks; everything else keeps its look.
const RESTYLE_KINDS = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1 };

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
export function kttTemplateFor(cx, cz) {
  const seed = ((Math.round(cx) * 73856093) ^ (Math.round(cz) * 19349663)) >>> 0;
  const rng = mulberry32(seed);
  return KTT_STYLE.ids[(rng() * KTT_STYLE.ids.length) | 0];
}

// Full styling plan for one building record b = {kind, levels, h, ring}.
// Returns null when the building keeps its current look.
export function kttPlan(b) {
  if (!b || !b.ring || b.ring.length < 3) return null;
  const kind = b.kind || 'blk';
  if (!RESTYLE_KINDS[kind]) return null; // typed/real/unknown kind: keep (safe default)
  const [mnx, mxx, mnz, mxz] = ringBBox(b.ring);
  const cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2;
  const w = mxx - mnx, d = mxz - mnz;
  // bbox long/short side: census slabs here are near-axis-aligned; the engine
  // re-fits the row to the ring (rotated calipers is census-only tooling).
  const L = Math.max(w, d), Sd = Math.min(w, d);
  const lv = b.levels || (b.h > 0 ? Math.round(b.h / 3.2) : 0);
  const plan = {
    zone: (b.zone && b.zone.id) || 'ktt', rule: 'ktt', action: 'ktt-kit',
    template: kttTemplateFor(cx, cz),
    floors: clamp(lv || 4, KTT_STYLE.floors[0], KTT_STYLE.floors[1]),
    length: +L.toFixed(1), depth: +Sd.toFixed(1),
    axis: w >= d ? 'x' : 'z',          // bbox major axis: row runs along it
    rowOf: Math.max(1, Math.round(L / KTT_STYLE.unitWidth)),
    unit: KTT_STYLE.unitWidth, rowGap: KTT_STYLE.rowGap,
    balconyCage: KTT_STYLE.balconyCage, shops: KTT_STYLE.shops, courtTrees: KTT_STYLE.courtTrees,
    cx, cz,
  };
  if (Sd < KTT_STYLE.depthClamp[0]) plan.narrow = true; // below kit min depth: scale, don't split
  return plan;
}

// Handler registered for ruleAt() === 'ktt' (API.md §2 registerHandler).
export const KTT_HANDLER = {
  // style name the engine maps to the kt_block kit family (see kttPlan for
  // per-building params). null = keep current look for typed/real buildings.
  style(b) {
    const p = kttPlan(b);
    return p ? KTT_STYLE_NAME : null;
  },
  // Vacant-lot kits + alley fills + signs are ALLOWED inside the ktt zone:
  // plots.js ALLEY_RE already routes kt_block fills, and ground-floor shops
  // need their signs. Never skip, never lawn (global enforcement owns drops).
  skip() { return false; },
};

registerHandler(KTT_STYLE.rule, KTT_HANDLER);

// Per-rule violation rows for tools/zone_check.mjs (API.md §4b): a ktt-zone
// building with an untyped residential kind that the engine did NOT route
// through the ktt styling is a soft warning. b must carry b.rule (set by
// annotateBuildings) and optionally b.zoned === true after engine restyle.
export function kttViolations(list) {
  const rows = [];
  if (!Array.isArray(list)) return rows;
  for (const b of list) {
    if (!b || b.rule !== 'ktt') continue;
    const kind = b.kind || 'blk';
    if (!RESTYLE_KINDS[kind]) continue;
    if (b.zoned || b.kitTemplate || b.styleApplied) continue; // engine restyled it
    rows.push({ kind: 'ktt-unstyled', x: b.cx || 0, z: b.cz || 0, what: kind });
  }
  return rows;
}