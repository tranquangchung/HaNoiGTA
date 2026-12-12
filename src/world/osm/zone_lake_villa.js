// zone_lake_villa.js — WAVE 14 ZN05: styling rule for the "lake_villa" zone
// (west_lake). Consumer of the FROZEN ZN00 API (zones/API.md + the shipped
// zones.js): registers the lake_villa handler via registerHandler('lake_villa',
// ...) at import time. DEPENDENCY: requires src/world/osm/zones.js (ZN00)
// applied BEFORE this patch; merge order ZN00 -> ZN05.
//
// Rule text (zones.json rules.lake_villa): "2-4 storey villas and small
// apartment houses with gardens, few signs".
// Task scope (BACKLOG ZN05): "lake_villa + shores and parks: no house on
// water, parks, temple yards (whole map)". The whole-map removal half is
// OWNED BY ZN00's global pass (applyTileZoning drops globalViolation houses —
// road/water/park/rail/yard — with their colliders, before any handler runs),
// so this module registers NO drop/lawn (same ruling as ZN04) and contributes:
//   1. the lake_villa look: untyped residential -> existing 'villa' style
//      (district_civic BUCKET key; merged geometry, +0 draw calls);
//   2. a frozen spec copy for engine routing + zone_check tooling;
//   3. lakeVillaViolations() soft-warning rows for tools/zone_check.mjs.
//
// ZN05 census (play-v6 tiles, bbox-centroid test): west_lake zone holds 286
// buildings over 7 tiles (blk 255, apartments 23, school 3, construction 3,
// hotel 1, commercial 1). Whole-map: on water 267 (lake 234/river 20/pond 12/
// moat 1, 25 tiles), on parks >=200 m2 189 (39 tiles), inside temple/church/
// historic/museum yard rings 67 (19 tiles) — all in the ZN00 global-pass net.
//
// Typed/real buildings KEEP their look (style() -> null): the zone's real
// hotels/schools/construction sites are not untyped "blk" mass. "Few signs":
// no skipSeg is registered here (ZN01-04-06 precedent — sign gating is an
// engine-wide ask); LAKE_VILLA_STYLE.signs='few' records the intent.
import { registerHandler } from './zones.js';

export const RULE = 'lake_villa';
export const LAKE_VILLA_ZONE_IDS = ['west_lake'];

// Frozen spec copy (consumed by engine/house routing + zone_check tooling).
export const LAKE_VILLA_STYLE = {
  rule: RULE,
  zoneIds: LAKE_VILLA_ZONE_IDS,
  family: 'villa',          // district_civic BUCKET key (buildByKind 'villa')
  floors: [2, 4],           // rule: 2-4 storey villas / small apartment houses
  garden: true,             // rule: with gardens -> vacant lots keep kit houses
  signs: 'few',             // rule: few signs (engine-wide wiring ask)
};

// Frozen inline copy of zones/zones.json west_lake border (API.md §1); used by
// offline tools only — the engine reads borders via zoneAt()/ruleAt().
export const WEST_LAKE_POLY = [
  [-3300, -4900], [-2300, -5000], [-2000, -3546], [-2700, -3300],
];

// Untyped residential kinds the nhà ống pass treats as houses (same set as
// ZN03/ZN04/ZN06); everything else keeps its look.
const RESTYLE_KINDS = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1 };

// Handler registered for ruleAt() === 'lake_villa' (API.md §2 registerHandler).
export const LAKE_VILLA_HANDLER = {
  // style name the engine maps to the villa family (district_civic BUCKET);
  // null = keep current look for typed/real/unknown kinds.
  style(b) {
    if (!b || !b.ring || b.ring.length < 3) return null;
    const kind = b.kind || 'blk';
    return RESTYLE_KINDS[kind] ? LAKE_VILLA_STYLE.family : null;
  },
  // Vacant-lot kits + alley fills are ALLOWED inside the zone (villa rule
  // wants small houses with gardens on the shores). Global enforcement owns
  // removals, so never drop, never lawn here.
  skip() { return false; },
};

registerHandler(RULE, LAKE_VILLA_HANDLER);

// Per-rule violation rows for tools/zone_check.mjs (API.md §4b): a lake_villa-
// zone building with an untyped residential kind that the engine did NOT route
// through villa styling is a soft warning. b must carry b.rule (set by the
// annotate pass) and optionally b.forceStyle/b.zoned after engine restyle.
export function lakeVillaViolations(list) {
  const rows = [];
  if (!Array.isArray(list)) return rows;
  for (const b of list) {
    if (!b || b.rule !== RULE) continue;
    const kind = b.kind || 'blk';
    if (!RESTYLE_KINDS[kind]) continue;
    if (b.forceStyle || b.zoned || b.kitTemplate || b.styleApplied) continue; // restyled
    rows.push({ kind: 'lake-villa-unstyled', x: b.cx || 0, z: b.cz || 0, what: kind });
  }
  return rows;
}