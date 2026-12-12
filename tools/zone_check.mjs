// zone_check.mjs — ZN00 merge gate (WAVE 14, BACKLOG.md:345-354).
// Scans the shipped tile assets (assets/osm/t_*.json, world coords) with the
// EXACT engine math from src/world/osm/zones.js (no THREE needed) and lists:
//   (a) GLOBAL hard violations — house centroid on a road / lake / river bank /
//       park / railway / inside a landmark yard;
//   (b) zone + rule each house falls in (census; per-rule style checks stay
//       soft WARNINGs until the owning ZN task registers a handler).
// The runtime engine DROPS every (a) violator before colliders are created, so
// this tool is the pre-enforcement census + the regression gate:
//   node tools/zone_check.mjs                      -> list + counts, exit 0
//   node tools/zone_check.mjs --json               -> machine-readable, exit 0
//   node tools/zone_check.mjs --write-baseline F   -> freeze current census
//   node tools/zone_check.mjs --baseline F         -> exit 1 on ANY new
//                                    violation key vs baseline (merge gate)
// Exit codes: 0 clean, 1 new violations vs baseline, 2 tool error.
// RUN (node treats src .js as CJS — use the I06 ESM loader hook, same as
// bake_decor_tiles.mjs):
//   node --experimental-loader ./tools/esm_js_loader.mjs ./tools/zone_check.mjs [flags]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zoneAt, centroidOfRing, makeTileIndex, globalViolation } from '../src/world/osm/zones.js';

const args = process.argv.slice(2);
const root = dirname(dirname(fileURLToPath(import.meta.url))); // tree root (tools/..)
const osmDir = join(root, 'assets', 'osm');
const wantJson = args.includes('--json');
const iBase = args.indexOf('--baseline');
const iWrite = args.indexOf('--write-baseline');
const LIST_CAP = 60; // printed violation lines (full set in --json / baseline)

function scan() {
  const files = readdirSync(osmDir).filter((f) => /^t_.*\.json$/.test(f)).sort();
  const byWhy = { road: 0, water: 0, park: 0, rail: 0, yard: 0 };
  const byRule = {};
  const viol = [];   // {tile, x, z, why, zone, rule, kind}
  let houses = 0, typed = 0;
  for (const f of files) {
    let t;
    try { t = JSON.parse(readFileSync(join(osmDir, f), 'utf8')); }
    catch (e) { throw new Error(`bad tile ${f}: ${e.message}`); }
    const idx = makeTileIndex(t);
    for (const b of t.buildings || []) {
      const r = b && b.ring;
      if (!r || r.length < 3) continue;
      houses++;
      if ((b.kind || 'blk') !== 'blk') typed++;
      const c = centroidOfRing(r);
      const zn = zoneAt(c[0], c[1]);
      const rule = zn ? zn.rule : 'default';
      byRule[rule] = (byRule[rule] || 0) + 1;
      const why = globalViolation(idx, c[0], c[1]);
      if (why) {
        byWhy[why]++;
        viol.push({ tile: f, x: Math.round(c[0]), z: Math.round(c[1]), why, zone: zn ? zn.id : null, rule, kind: b.kind || 'blk' });
      }
    }
  }
  return { tiles: files.length, houses, typed, byWhy, byRule, viol };
}

function baselineObj(s) {
  return { generated: new Date().toISOString(), tool: 'zone_check.mjs (ZN00)', tiles: s.tiles,
    houses: s.houses, typed: s.typed, byWhy: s.byWhy, byRule: s.byRule,
    keys: s.viol.map((v) => `${v.tile}:${v.x},${v.z}:${v.why}`).sort() };
}

try {
  const s = scan();
  if (iWrite >= 0) {
    const f = args[iWrite + 1];
    if (!f) throw new Error('--write-baseline needs a file path');
    writeFileSync(f, JSON.stringify(baselineObj(s), null, 1) + '\n');
    console.log(`BASELINE WRITTEN ${f}: ${s.viol.length} violations frozen across ${s.tiles} tiles`);
    process.exit(0);
  }
  if (iBase >= 0) {
    const f = args[iBase + 1];
    if (!f) throw new Error('--baseline needs a file path');
    const base = JSON.parse(readFileSync(f, 'utf8'));
    const now = new Set(baselineObj(s).keys);
    const old = new Set(base.keys || []);
    const added = [...now].filter((k) => !old.has(k));
    const gone = [...old].filter((k) => !now.has(k));
    console.log(`baseline ${f}: now ${now.size} violations, was ${old.size}`);
    if (gone.length) console.log(`INFO  ${gone.length} baseline violations no longer present (engine/handlers fixed them)`);
    for (const k of added.slice(0, LIST_CAP)) console.log(`NEW   ${k}`);
    if (added.length) { console.log(`FAIL  ${added.length} NEW global-rule violations vs baseline — do not merge`); process.exit(1); }
    console.log('PASS  no new violations vs baseline');
    process.exit(0);
  }
  const out = { tiles: s.tiles, houses: s.houses, untypedBlk: s.houses - s.typed,
    violations: s.viol.length, byWhy: s.byWhy, byRule: s.byRule, list: s.viol.slice(0, 500) };
  if (wantJson) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
  console.log(`zone_check: ${s.tiles} tiles, ${s.houses} houses with footprints (${s.houses - s.typed} kind=blk)`);
  console.log(`zone census (by rule): ` + Object.entries(s.byRule).map(([k, v]) => `${k}=${v}`).join(' '));
  console.log(`GLOBAL violations the engine drops: ${s.viol.length}  ` + Object.entries(s.byWhy).map(([k, v]) => `${k}=${v}`).join(' '));
  for (const v of s.viol.slice(0, LIST_CAP)) console.log(`  ${v.why.padEnd(5)} ${v.tile} (${v.x},${v.z}) kind=${v.kind} zone=${v.zone || '-'} rule=${v.rule}`);
  if (s.viol.length > LIST_CAP) console.log(`  ... ${s.viol.length - LIST_CAP} more (use --json for the full list)`);
  process.exit(0);
} catch (e) {
  console.error(`zone_check ERROR: ${e.message}`);
  process.exit(2);
}
