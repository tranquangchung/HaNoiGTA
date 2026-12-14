// profiles.js — per-street look profiles for ?map=osm ("từng con phố").
//
// Profiles live in src/world/street_profiles/<slug>.js (slug = name without
// "Phố/Đường", no diacritics, dashes) and are registered in _a.js / _b.js / _c.js.
// Format (every field optional except name; 0..1 = probability / density):
//   export default {
//     name: 'Phố Hàng Bạc', aliases: [], district: 'oq' | 'french' | 'outer',
//     refs: ['https://commons.wikimedia.org/...'],   // reference photos looked at
//     roadWidth: 6, sidewalk: 1.5, oneway: true,     // metres
//     house: { width: [3.2, 4.5], floors: [2, 4], palette: ['#e8c76a'],
//              balcony, shutters, ac, plants },
//     shops: { kinds: [], names: ['Vàng bạc Kim Thành'],
//              signStyle: 'board-over-door' | 'hanging-vertical' | 'both',
//              awning, lanterns, open },
//     street: { wires, parkedScooters, stools, trees, vendors, lanternsAcross },
//     landmarks: [], notes: '' };
// Read by houses.js (house.*, shops.*), shopfront.js (shops.*, house.ac/plants),
// street.js (street.*) and scenery.js (street.trees -> tree rows). A profile is
// matched to the map by its OSM street name (diacritics, case and the
// "Phố / Đường / Ngõ" prefix are ignored). Streets without a profile use the
// district default (Old Quarter / French quarter / elsewhere).
//
// Geometry: named road polylines from assets/osm/streets.json
// (tools/osm/names.mjs: [cls, nameIdx, [x0*2, z0*2, dx1, dz1, ...]] half-metres).
import groupA from './street_profiles/_a.js';
import groupB from './street_profiles/_b.js';
import groupC from './street_profiles/_c.js';
import groupD from './street_profiles/_d.js';

export function normName(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/^(pho|duong|ngo|ngach|hem)\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

// District defaults: values reproduce the look before profiles existed.
const BASE = {
  roadWidth: 7, sidewalk: 2,
  house: { width: [3.6, 4.9], floors: null, palette: null, weathering: 0.5,
    balcony: 0.3, shutters: 0.5, ac: 0.33, plants: 0.15 },
  shops: { kinds: [], signStyle: 'both', names: [], awning: 0.7, lanterns: 0.4, open: 0.55 },
  street: { wires: 0.8, parkedScooters: 0.3, stools: 0.15, trees: 0.2, vendors: 0.1, lanternsAcross: false },
};
const DISTRICT = {
  oq: { house: { width: [3.2, 4.4], floors: [2, 4], balcony: 0.16, ac: 0.16, plants: 0.2 },
    shops: { awning: 0.7, lanterns: 0.45, open: 0.6, signStyle: 'both' },
    street: { wires: 0.95, parkedScooters: 0.4, stools: 0.25, vendors: 0.15 } },
  french: { house: { width: [4, 7], floors: [2, 5], balcony: 0.4, shutters: 0.9, ac: 0.2, plants: 0.1,
    palette: ['#e8c76a', '#efd9a0', '#f2e8d0', '#dcc89a'] },
    shops: { awning: 0.35, lanterns: 0.05, open: 0.4, signStyle: 'board-over-door' },
    street: { wires: 0.3, parkedScooters: 0.25, stools: 0.08, trees: 0.8, vendors: 0.05 } },
  outer: {},
};
const merge = (a, b) => {
  const o = { ...a };
  for (const k in b || {}) {
    const v = b[k];
    o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v;
  }
  return o;
};
const DEF = {};
for (const k in DISTRICT) DEF[k] = Object.freeze({ ...merge(BASE, DISTRICT[k]), district: k, real: false });

// Old Quarter box (same as houses.js) and the French quarter south/east of Hồ Gươm
export function districtAt(x, z) {
  if (x > -560 && x < 230 && z > -1130 && z < -240) return 'oq';
  if (x > -700 && x < 1000 && z > -240 && z < 900) return 'french';
  return 'outer';
}

const BY_NAME = new Map();
for (const p of [...groupA, ...groupB, ...groupC, ...groupD]) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}
// profile merged over the district default of where it is used (or its own `district`)
const FULL = new Map();
function full(p, d) {
  const dd = DEF[p.district] ? p.district : d, k = p.name + '|' + dd;
  let f = FULL.get(k);
  if (!f) FULL.set(k, (f = Object.freeze({ ...merge(DEF[dd], p), district: dd, real: true })));
  return f;
}

// ---- street geometry index ----------------------------------------------------
const CELL = 32;
let names = [], grid = null;
const lines = []; // [nameIdx, pts] of every named road polyline
const DUAL = new Set(); // nameIdxs genuinely mapped as two parallel carriageways (Z08: per-street, censused once in setStreetIndex)

export function setStreetIndex(json) {
  grid = new Map(); lines.length = 0;
  if (!json || !json.roads) return;
  names = json.names || [];
  for (const r of json.roads) {
    const ni = r[1], e = r[2];
    if (ni < 0 || !e || e.length < 4) continue;
    let x = e[0] / 2, z = e[1] / 2;
    const pts = [[x, z]];
    lines.push([ni, pts]);
    for (let i = 2; i + 1 < e.length; i += 2) {
      const nx = x + e[i] / 2, nz = z + e[i + 1] / 2;
      const s = [x, z, nx, nz, ni];
      // only the cells the segment crosses (lookups also search the 8 neighbours):
      // a kilometre-long straight boulevard must not be dropped
      let last = null;
      const n = Math.ceil(Math.hypot(nx - x, nz - z) / (CELL / 4)) || 1;
      for (let t = 0; t <= n; t++) {
        const k = Math.floor((x + (nx - x) * t / n) / CELL) * 92821 + Math.floor((z + (nz - z) * t / n) / CELL);
        if (k === last) continue;
        last = k;
        let c = grid.get(k);
        if (!c) grid.set(k, (c = []));
        c.push(s);
      }
      x = nx; z = nz;
      pts.push([x, z]);
    }
  }
  // Z08: per-name dual-carriageway census. A street renders half-width only
  // when the MAJORITY of samples along its own polylines actually find a
  // parallel same-name partner 5-25 m away; the old per-point test flipped
  // width at junctions/divergences, so one street showed two widths at once.
  DUAL.clear();
  const cen = new Map(); // ni -> [samples, fired], aggregated over ALL lines of the name
  for (const [ni, pts] of lines) {
    const p = BY_NAME.get(normName(names[ni] || ''));
    if (!p || !p.roadWidth || p.roadWidth < 9) continue;
    let acc = cen.get(ni);
    if (!acc) cen.set(ni, (acc = [0, 0]));
    for (let i = 0; i + 1 < pts.length; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const k = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 10));
      for (let t = 0; t < k; t++) {
        const x = ax + ((bx - ax) * (t + 0.5)) / k, z = az + ((bz - az) * (t + 0.5)) / k;
        const best = bestSegAt(x, z);
        acc[0]++;
        if (best && best[4] === ni && dualFireAt(x, z, best)) acc[1]++;
      }
    }
  }
  for (const [ni, [n, fired]] of cen) if (n && fired >= n / 2) DUAL.add(ni);
}

function segD2(s, x, z) {
  const dx = s[2] - s[0], dz = s[3] - s[1];
  const L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / L2));
  const px = s[0] + dx * t - x, pz = s[1] + dz * t - z;
  return px * px + pz * pz;
}

// nearest named-road segment within 3 m of (x,z), or null (same scan roadWidthAt uses)
function bestSegAt(x, z) {
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  let best = null, bd = 9;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
    for (const s of grid.get(i * 92821 + j) || []) {
      const d = segD2(s, x, z);
      if (d < bd) { bd = d; best = s; }
    }
  return best;
}

// is there a parallel same-name partner segment 5-25 m beside (x,z)?
// exact copy of the old per-point dual-carriageway test; the setStreetIndex
// census runs it once per street instead of per query point (Z08)
function dualFireAt(x, z, best) {
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  const ux = best[2] - best[0], uz = best[3] - best[1], L = Math.hypot(ux, uz) || 1;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
    for (const s of grid.get(i * 92821 + j) || []) {
      const d = segD2(s, x, z);
      if (s[4] !== best[4] || d < 25 || d >= 625) continue;
      const vx = s[2] - s[0], vz = s[3] - s[1], l = Math.hypot(vx, vz) || 1;
      const lat = Math.abs((s[0] - x) * uz - (s[1] - z) * ux) / L; // sideways distance
      if (Math.abs(ux * vx + uz * vz) / (L * l) > 0.94 && lat > 5) return true;
    }
  return false;
}

// nearest named street within maxD metres -> its name (or null)
export function streetNameAt(x, z, maxD = 18) {
  if (!grid) return null;
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  let best = null, bd = maxD * maxD;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const c = grid.get(i * 92821 + j);
    if (c) for (const s of c) { const d = segD2(s, x, z); if (d < bd) { bd = d; best = s; } }
  }
  return best ? names[best[4]] : null;
}

// Profile for a point (a house front or a road anchor): the named street's
// profile if one exists, else the district default.
export function profileAt(x, z) {
  const d = districtAt(x, z);
  const nm = streetNameAt(x, z);
  if (nm && BY_NAME.size) {
    const p = BY_NAME.get(normName(nm));
    if (p) return full(p, d);
  }
  return DEF[d];
}

// Carriageway width (m) the street's profile gives the road through (x,z), or 0.
// OSM ways carry a flat default; a street mapped as two one-way carriageways gets
// half the width on each. The dual verdict is per STREET (DUAL, censused once in
// setStreetIndex by majority along the street's own polylines) so a street
// renders one width along its whole length instead of flipping at junctions.
export function roadWidthAt(x, z) {
  if (!grid) return 0;
  const best = bestSegAt(x, z);
  const p = best && BY_NAME.get(normName(names[best[4]]));
  if (!p || !p.roadWidth) return 0;
  return Math.max(3, Math.min(14, DUAL.has(best[4]) && p.roadWidth >= 9 ? p.roadWidth / 2 : p.roadWidth));
}

// Nearest road at (x,z): [distance m, drawn width m]. Width follows index.js:
// profiled streets get roadWidthAt (dual carriageways halved, clamped [3,14]),
// everything else keeps the OSM default 5 the renderer draws. Used by the tree
// planter to keep trunks off carriageways at junctions (Z05).
export function roadAt(x, z) {
  if (!grid) return [Infinity, 0];
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  let best = null, bd = Infinity;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
    for (const s of grid.get(i * 92821 + j) || []) {
      const d = segD2(s, x, z);
      if (d < bd) { bd = d; best = s; }
    }
  if (!best) return [Infinity, 0];
  const w = roadWidthAt((best[0] + best[2]) / 2, (best[1] + best[3]) / 2);
  return [Math.sqrt(bd), w || 5];
}

// all street names / every road polyline of one name index (osm/lookup.js)
export const streetNames = () => names;
export const streetLines = (ni) => lines.filter((l) => l[0] === ni).map((l) => l[1]);

// polylines of profiled streets whose street.trees >= min (tree-lined boulevards)
export function treeLines(min = 0.5) {
  const out = [];
  for (const [ni, pts] of lines) {
    const p = BY_NAME.get(normName(names[ni]));
    if (!p || !p.street || p.street.trees < min) continue;
    // width the renderer actually draws for this street: roadWidthAt halves a
    // dual-carriageway profile and clamps to [3,14]; when the profile sets no
    // roadWidth the road keeps its OSM default width, so fall back to that
    const mid = pts[pts.length >> 1];
    const width = roadWidthAt(mid[0], mid[1]) || p.roadWidth || 10;
    out.push({ pts, width, trees: p.street.trees, name: names[ni] });
  }
  return out;
}

// polylines of the profiled streets of one district (street-lamp rows etc.).
// Width follows the treeLines rule: what the renderer draws, then the profile,
// then the district default. Only profiles that state `district` explicitly are
// matched (positional districtAt() defaults stay with the houses).
export function districtLines(district) {
  const out = [];
  for (const [ni, pts] of lines) {
    const p = BY_NAME.get(normName(names[ni]));
    if (!p || p.district !== district) continue;
    const mid = pts[pts.length >> 1];
    out.push({ pts, width: roadWidthAt(mid[0], mid[1]) || p.roadWidth || 7 });
  }
  return out;
}

// '#rrggbb' | number -> number
export function hexOf(c) {
  return typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16) || 0xc9b280;
}

// ---- wave E: single-file builder, append-only registration -------------------
// Wave E profiles live in ONE file (streets_e_wave.js) by team file-assignment
// rule; this block only registers them. Appending AFTER groups A-D means a
// wave-E name silently wins on collision, so the offline collision check
// (normName keys over A-E) must stay clean — it did at commit time.
import groupE from './streets_e_wave.js';
for (const p of groupE) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}

// ---- WAVE 6 / Q02 (sl2): single-file builder, append-only registration -------
// Q02 quality-pass profiles for the Hang Dao - Hang Ngang - Dong Xuan area live
// in ONE file (streets_q02_wave.js); this block only registers them. Appending
// AFTER wave E keeps the same silent-win-on-collision semantics; the offline
// collision check (normName keys over A-E + Q02) must stay clean. Known and
// accepted: 'Phố Đồng Xuân' and 'Ngõ Đồng Xuân' normalize to the same key
// 'dong xuan' — the alley has no profile of its own, so this row serves both
// and carries roadWidth: 0 to keep OSM tile widths on both.
import groupQ02 from './streets_q02_wave.js';
for (const p of groupQ02) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}

// ---- wave 6 Q06: Ba Dinh core profiles, append-only registration --------------
// Same pattern as wave E: profiles live in ONE file (street_profiles/q06_ba_dinh.js),
// registered here so the Q06 patch never touches group files A-D or streets_e_wave.js.
// Collision check (normName keys over A-E + Q06) must stay clean: Q06 deliberately
// does NOT re-register Phố Lê Hồng Phong (wave E owns that key).
import groupQ06 from './street_profiles/q06_ba_dinh.js';
for (const p of groupQ06) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}

// ---- Q20: Kham Thien-Van Mieu quality pass, append-only registration -------------
// leaktests, 2026-12-11. ONE file for the Q20 corridor (Van Mieu temple district +
// Kham Thien axis continuations); Phố Khâm Thiên itself was fixed in place in the
// wave-E row, not duplicated here. Registered after wave E, so a Q20 name would win
// on collision — the offline normName collision check over A-E + q20 stayed clean.
import groupQ20 from './street_profiles/q20_kham_thien_van_mieu.js';
for (const p of groupQ20) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}

// ---- LF29: Ngach 12/2 Pho Dang Thai Mai alley quality pass, append-only ---
// pane:9.2, 2026-12-12. ONE file registering the alley (streets.json names[2306],
// roads[7496]+[8521], ~205 m, tile t_-6_-8). dang-thai-mai.js (via _d.js)
// registered only the main Pho, so the alley fell to DEF.outer (real:false):
// street.js:1647 sidewalk-life plan fell to the generic w<8 branch (no
// sign/plant/gan/cart), MP13 shopSt false (no lanterns/awning/sign boards),
// wires skipped (street.js:1018-1022), treeLines(0.35) skipped (BASE trees 0.2)
// -> the scout errors "thieu cac chi tiet nho nhu bien so nha, den". Registered
// after Q20 (Q20/LC02/LE55 pattern); normName key "ngach 12 2 pho dang thai mai"
// unique (fold-search verified). Road widths stay baked (roadWidth 0).
import groupLF29 from './street_profiles/lf29_ngach_12_2.js';
for (const p of [groupLF29]) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}

// LG32 (12/12): dang ky 'Ngach 275 Ngo Van Chuong' — additive, khong sua block cu.
import groupLG32 from './street_profiles/lg32_ngach_275.js';
for (const p of [groupLG32]) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}
// ---- LI22: Ngõ 12 ngách 37 Đào Tấn alley profile, append-only registration ------
// leaktests, 2026-12-12. ONE file for this alley (street_profiles/
// li22_dao_tan_alley.js); appended last so the alley key can never
// displace a parent-street key; offline normName collision check over
// groups A-E + wave files + this block stayed clean ('12 ngach 37
// dao tan' and '37 pho dao tan' are unique keys).
import groupLI22 from './street_profiles/li22_dao_tan_alley.js';
for (const p of [groupLI22]) {
  if (!p || !p.name) continue;
  for (const n of [p.name, ...(p.aliases || [])]) BY_NAME.set(normName(n), p);
}
