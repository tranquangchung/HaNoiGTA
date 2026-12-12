# play-v6z GATE — ZN zoning integration build

- Built 2026-12-11 ~16:45Z by team-lead. Base = play-v6 (FROZEN, untouched; copy taken without shots/).
- Boss directive: apply ZN00, then ZN01 (pilot), then every delivered ZN02-ZN06; on conflict send back to author and go on without it; NO other patches in this build.
- Tree state: ZN00 + ZN01 + ZN03 + ZN04 + ZN06 applied. ZN02 + ZN05 sent back (conflict, see below).

## 1. Per-patch apply results

| Patch | sha256 (first 16) | apply | result |
|---|---|---|---|
| ZN00 | 83e342bb3baad2d1 | rc=0 | **PASS** — zones.js engine + osm/index.js wiring + house_kit_build.js + plots.js + houses.js + district_civic.js + tools/zone_check.mjs |
| ZN01 | 85a4c9fdecdb2ca0 | rc=0 | **PASS** — zone_state.js (pilot Lang / Ba Dinh) |
| ZN02 | 0e32c55866c76e8e | FAILED | **SENDBACK fp5** — "Hunk #1 FAILED at 62. Hunk #2 FAILED at 204. 2 out of 2 hunks FAILED" on src/world/osm/index.js vs ZN00-applied tree; new file zone_villa.js clean |
| ZN03 | 7d84a83e79f63144 | rc=0 | **PASS** — zone_tube.js |
| ZN04 | 90e6fa3cbdc2354e | rc=0 | **PASS** — zone_ktt.js |
| ZN05 | eaa78d31f22315c3 | FAILED | **SENDBACK fp7** — "Hunk #1 FAILED at 62. 1 out of 1 hunk FAILED" on src/world/osm/index.js (dynamic-import wiring); new file zone_lake_villa.js clean |
| ZN06 | bdab9e707cae9016 | rc=0 | **PASS** — zone_alley_default.js |

Conflict root cause: ZN00 rewrites the wiring/import regions of src/world/osm/index.js that ZN02/ZN05 hunks were authored against. Rejects regenerated against the exact ZN00-applied file (/tmp/wlstack/rb_ZN0{2,5}.txt); sendbacks sent to fp5 + fp7 with rebase instructions and play-v6z as reference tree.
Partial new files from ZN02/ZN05 removed from tree (grep: zero references anywhere in src/); index.js node --check rc=0 after cleanup.
Syntax: all 15 patch-touched files pass `node --check` rc=0.

## 2. zone_check

Command: `node --experimental-loader ./tools/esm_js_loader.mjs ./tools/zone_check.mjs --baseline backlog_claims/ZN00/zn00_baseline.json`
Result: **rc=0 PASS** — "now 1016 violations, was 1016; PASS no new violations vs baseline" (939 tiles scanned; ZN00 engine-drop baseline held with ZN01/03/04/06 in).

## 3. Boot: play-v6z vs play-v6 (same test, same harness)

Test /tmp/wlstack/v6z_test.cjs (baked from fp2 wlgate5 harness; 11 landmark TPs: trangTien, phuChuTich, hoaPhong, bachMa, opera, bthcm, quanSu, vanMieuMon, hoangThanh, gaHaNoi, dongXuan; hard gates: 0 pageerrors, 0 non-house 404s, kitPending=0, loaded>0; per-TP 140m census).
Slots: v6zgate1 = play-v6z, v6zbase1 = play-v6 (both via perf_bench/ptest.sh).

PENDING — filling on completion.

## 4. Roadhit phantom stops (DR17 census recipe)

Test /tmp/fp1/dr17/dr17_census3.cjs (755 pts across Nguyen Huu Huan / Ly Thai To / Le Thanh Tong; metric = offRoad + offRoadTrue = phantom stops/pushes) on play-v6z as v6zcen1.
Historical reference: DR17 on play-v5 = TOTALS offRoad 0, offRoadTrue 0, n 755, ERRS 0.

PENDING — filling on completion.

## 5. Draw calls + build time vs play-v6

PENDING — from v6zgate1/v6zbase1 CALLS + bootMs lines.

## 6. Tree-integrity addendum (found during gate prep, 16:50Z)

ZN02's index.js section has TWO hunks: @62 (import of zoneVillaPass) and @204 (call site). In the sequential build the @204 call-site hunk APPLIED while the @62 import hunk FAILED — leaving an orphan `zoneVillaPass(...)` call at line 210 with no import (guaranteed ReferenceError on every tile build). Found by grep before gate verdicts; the orphan line was deleted. Current tree contains NEITHER ZN02 hunk — play-v6z/src/world/osm/index.js is now a clean ZN00-applied reference (node --check rc=0). fp5's rebase target is this clean state. ZN05 left no residue (its single hunk failed wholly; zone_lake_villa.js partial removed, zero refs).
Consequence: v6zgate1/v6zcen1 (launched against the orphan-call tree) were STOPPED and relaunched as v6zgate2/v6zcen2. v6zcen1 had actually completed with TOTALS n=755 offRoad=0 offRoadTrue=0 ERRS=0, but its rsync raced the 16:50:13Z fix — treated as superseded; v6zcen2 is definitive.

## 7. Handler activation status (honesty note)

Engine ZN00 is ACTIVE in the tree: index.js:65 imports applyTileZoning/setLandmarkRings; :206 runs the ONE zoning pass (global drops + lawns) before civic/houses. Handler modules zone_state.js (ZN01), zone_tube.js (ZN03), zone_ktt.js (ZN04), zone_alley_default.js (ZN06) are applied as delivered — module-only, self-registering on import; NO src file imports them yet (ZN00 ships with no handler registrations by design; ZN06's houses.js consult snippet and ZN01/ZN03/ZN04 wiring asks ride their own follow-ups). So this build proves engine+module integration syntax/cleanliness; per-zone visual behaviour activates when the wiring tickets land. zone_check 1016=1016 (0 new) is consistent with dormant handlers + active engine drops.
