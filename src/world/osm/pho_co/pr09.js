// pr09.js — PR09 (WAVE 20): street vendors, runtime-only, old quarter.
// 6 real OQ street-trade types walking slow back-and-forth loops on the
// sidewalk band (never the carriageway):
//   0 quang      gánh/quăng shoulder pole, two baskets (xôi, bánh, produce)
//   1 xeboahoa   bicycle flower seller (flowers for tế/Tết, walks the bike)
//   2 banhmi     xe bánh mì — cart with glass case + loaf tray
//   3 mia        xe ép mía — hand-cranked sugarcane press cart
//   4 hoaqua     fruit cart (xe đẩy hoa quả, seasonal fruit mound)
//   5 xoi        gánh xôi — sticky-rice basket hung from the shoulder pole
// Placement mirrors hf04_life.js chord/band math (same lateral offsets, same
// rejections: water (ctx.isWater), crossing-street junctions, Lăng fence band). Loops
// run along the OFFSET street polyline at sidewalk-band distance, sampled
// every STEP m; a loop is rejected if any sample touches water, another
// street's carriageway (+CJ), or sits <8 m from an accepted vendor.
// Rendering: ONE InstancedMesh per type (figure + prop merged, vertex
// colours) = 6 draw calls total, exactly the WAVE 18 budget; instances are
// scale-0 culled beyond CULL m (rule: active only within 400 m). Walk
// animation = position bob + yaw flip at loop ends (traffic-ped precedent,
// no mixer). Deterministic: all randomness seeded on street name (mulberry32
// from core/00_const.js, strSeed copied from hf04_life.js).
// Wiring (WAVE 18/20 contract, fixed play-v9): self-registers with the PC01
// registry — ONE line `import './pr09.js';` appended at the bottom of
// pho_co/index.js (registry EOF there = pc22 line + trailing NL → plain
// append). The registry streams this module: build() on entry (<400 m of
// area), unload() on exit (>550 m), tick(t,x,z) while loaded. No colliders
// (moving vendors — traffic-ped precedent), so cols=[].
// Data of record: assets/osm/pho_co/PR09.json (type table + facts + sources);
// TYPES below mirrors it. No THREE import at module top (offline-censusable,
// hf04 convention) — THREE arrives via the build(ctx) argument.
import { mulberry32, clamp } from '../../../core/00_const.js';
import { streetNames, streetLines, districtAt, profileAt, roadWidthAt } from '../profiles.js';
import { registerPhoCo } from './index.js';

const R = 0.55;      // vendor footprint radius (figure + prop envelope)
const CJ = 0.4;      // extra gap to a crossing street's carriageway (hf04)
const LANG = { x: -1850.5, z: -880.5, RF: 245 }; // Lăng life-free band (hf04)
const CULL = 400;    // WAVE 18 rule: render only within 400 m of the player
const GAP = 8;       // min distance between two accepted vendor loops (m)
const SPEED = [0.45, 0.75]; // slow walk m/s (spec: "walking slow loops")

function strSeed(s) { // copied from hf04_life.js (FNV-1a)
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// identical math to decor.js/hf04 chordsOf (STEP=15, narrow = roadWidth < 6.6)
function chordsOf(w, roadWidthAt) {
  const cum = [0];
  let L = 0;
  for (let i = 1; i < w.length; i++) { L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); cum.push(L); }
  if (L < 2) return [];
  const at = (s) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = w[i - 1], b = w[i], l = cum[i] - cum[i - 1] || 1, u = (s - cum[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const n = Math.max(1, Math.ceil(L / 15));
  const out = [];
  for (let k = 0; k < n; k++) {
    const A = at((k * L) / n), B = at(((k + 1) * L) / n), len = L / n;
    const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    const rw = roadWidthAt(mx, mz) || 7;
    out.push({ a: A, b: B, dx: (B[0] - A[0]) / len, dz: (B[1] - A[1]) / len, len, halfW: rw / 2, narrow: rw < 6.6, mx, mz });
  }
  return out;
}
// point + tangent at arc-length s along polyline w (cum = prefix lengths)
function atS(w, cum, s) {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = w[i - 1], b = w[i], l = cum[i] - cum[i - 1] || 1, u = clamp((s - cum[i - 1]) / l, 0, 1);
  const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx, dz };
}

// Type table — mirror of assets/osm/pho_co/PR09.json (data of record).
// r = lateral footprint radius used by the placement checks (pole/cart width).
export const TYPES = [
  { id: 'quang', vi: 'Gánh/quăng', en: 'shoulder-pole vendor', shirt: 0x4a6ea5, r: 0.9 },
  { id: 'xeboahoa', vi: 'Xe đạp bán hoa', en: 'bicycle flower seller', shirt: 0xa5544a, r: 0.75 },
  { id: 'banhmi', vi: 'Xe bánh mì', en: 'banh mi cart', shirt: 0x4aa56e, r: 0.6 },
  { id: 'mia', vi: 'Xe ép mía', en: 'sugarcane press cart', shirt: 0xa58a4a, r: 0.6 },
  { id: 'hoaqua', vi: 'Xe hoa quả', en: 'fruit cart', shirt: 0x6e4aa5, r: 0.65 },
  { id: 'xoi', vi: 'Gánh xôi', en: 'sticky-rice basket', shirt: 0x3c8a8a, r: 0.9 },
];
const SKIN = 0xd9a066, PANTS = 0x2a2e36, NON = 0xd9c08a, BAMBOO = 0x8a6b3f,
  WEAVE = 0xc9a05a, DARK = 0x3a3e46, WOOD = 0x7a5b3a, GLASS = 0xcfe4ea, WHITE = 0xf2ede0;

function paint(THREE, g, hex) { // non-indexed + per-vertex colour attribute
  const o = g.index ? g.toNonIndexed() : g;
  const n = o.attributes.position.count, c = new THREE.Color(hex),
    arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return o;
}
function mergeGeo(THREE, list) { // traffic mergeGeos + colour channel
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3),
    uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
// human figure, local frame +z forward / y up / origin on ground (traffic peds
// proportions: torso capsule y0.95, head r0.115 y1.42; nón lá on top)
function figure(THREE, shirt, hat, fx) {
  const B = (w, h, d, x, y, z, c) => paint(THREE, new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const parts = [
    B(0.11, 0.78, 0.13, -0.09, 0.39, 0, PANTS), B(0.11, 0.78, 0.13, 0.09, 0.39, 0, PANTS),
    paint(THREE, new THREE.CapsuleGeometry(0.15, 0.4, 3, 8).translate(0, 0.95, 0), shirt),
    paint(THREE, new THREE.SphereGeometry(0.115, 8, 6).translate(0, 1.42, 0), SKIN),
  ];
  if (hat) parts.push(paint(THREE, new THREE.ConeGeometry(0.21, 0.13, 10).translate(0, 1.53, 0), NON));
  if (fx) for (const p of parts) p.translate(fx, 0, 0);
  return parts;
}
const cyl = (THREE, rt, rb, h, seg, x, y, z, c, rotZ) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rotZ) g.rotateZ(Math.PI / 2);
  return paint(THREE, g.translate(x, y, z), c);
};
const sph = (THREE, r, x, y, z, c) => paint(THREE, new THREE.SphereGeometry(r, 7, 5).translate(x, y, z), c);
const box = (THREE, w, h, d, x, y, z, c) => paint(THREE, new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

// One merged geometry per vendor type (figure + prop). 6 IMs = 6 draws total.
export function buildTypeGeos(THREE) {
  const out = [];
  // 0 quang — shoulder pole across the shoulders, two hanging baskets + goods
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[0].shirt, true, 0),
    cyl(THREE, 0.025, 0.025, 1.7, 6, 0, 1.5, 0, BAMBOO, true),
    cyl(THREE, 0.008, 0.008, 0.42, 4, -0.78, 1.28, 0, DARK),
    cyl(THREE, 0.008, 0.008, 0.42, 4, 0.78, 1.28, 0, DARK),
    cyl(THREE, 0.17, 0.13, 0.2, 8, -0.78, 0.97, 0, WEAVE),
    cyl(THREE, 0.17, 0.13, 0.2, 8, 0.78, 0.97, 0, WEAVE),
    sph(THREE, 0.06, -0.82, 1.09, 0.03, 0x4a7c3f), sph(THREE, 0.055, -0.72, 1.09, -0.04, 0x6a9b3c),
    sph(THREE, 0.06, 0.8, 1.09, 0, 0xc43c3c),
  ]));
  // 1 xe đạp bán hoa — figure walks the bike; rear rack basket full of flowers
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[1].shirt, true, -0.38),
    cyl(THREE, 0.33, 0.33, 0.05, 12, 0.3, 0.33, 0.5, DARK, true),
    cyl(THREE, 0.33, 0.33, 0.05, 12, 0.3, 0.33, -0.5, DARK, true),
    box(THREE, 0.045, 0.045, 0.9, 0.3, 0.72, 0, DARK),
    box(THREE, 0.045, 0.5, 0.045, 0.3, 0.5, 0.32, DARK),
    cyl(THREE, 0.018, 0.018, 0.42, 5, 0.3, 0.95, 0.5, DARK, true),
    box(THREE, 0.12, 0.05, 0.24, 0.3, 0.88, -0.22, DARK),
    box(THREE, 0.3, 0.16, 0.3, 0.3, 0.78, -0.52, WEAVE),
    sph(THREE, 0.055, 0.24, 0.92, -0.58, 0xd23c3c), sph(THREE, 0.055, 0.36, 0.92, -0.47, 0xe8a0c0),
    sph(THREE, 0.05, 0.25, 0.9, -0.45, 0xe0a52c), sph(THREE, 0.05, 0.37, 0.9, -0.58, 0xe87ca0),
    sph(THREE, 0.05, 0.3, 0.95, -0.52, 0xd23c3c),
  ]));
  // 2 xe bánh mì — cart ahead: wood body, glass case, canopy, two wheels
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[2].shirt, true, 0),
    box(THREE, 0.6, 0.45, 0.85, 0, 0.55, 0.78, WOOD),
    box(THREE, 0.54, 0.26, 0.78, 0, 0.9, 0.78, GLASS),
    box(THREE, 0.5, 0.05, 0.3, 0, 1.06, 0.78, WHITE),
    cyl(THREE, 0.015, 0.015, 0.8, 5, -0.28, 1.4, 0.42, DARK),
    cyl(THREE, 0.015, 0.015, 0.8, 5, 0.28, 1.4, 0.42, DARK),
    cyl(THREE, 0.015, 0.015, 0.8, 5, -0.28, 1.4, 1.14, DARK),
    cyl(THREE, 0.015, 0.015, 0.8, 5, 0.28, 1.4, 1.14, DARK),
    box(THREE, 0.72, 0.03, 1.0, 0, 1.8, 0.78, 0xc4574a),
    cyl(THREE, 0.22, 0.22, 0.06, 10, -0.33, 0.22, 0.78, DARK, true),
    cyl(THREE, 0.22, 0.22, 0.06, 10, 0.33, 0.22, 0.78, DARK, true),
    cyl(THREE, 0.02, 0.02, 0.5, 5, 0, 0.92, 0.3, BAMBOO, true),
  ]));
  // 3 xe ép mía — press cart: uprights + crank + jar, leaning cane stalks
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[3].shirt, true, 0),
    box(THREE, 0.5, 0.4, 0.75, 0, 0.52, 0.72, WOOD),
    cyl(THREE, 0.035, 0.035, 0.55, 6, -0.12, 0.98, 0.95, DARK),
    cyl(THREE, 0.035, 0.035, 0.55, 6, 0.12, 0.98, 0.95, DARK),
    cyl(THREE, 0.028, 0.028, 0.22, 6, 0, 1.3, 0.95, DARK),
    cyl(THREE, 0.014, 0.014, 0.22, 5, 0.11, 1.4, 0.95, BAMBOO, true),
    box(THREE, 0.1, 0.06, 0.08, 0, 0.75, 1.06, DARK),
    cyl(THREE, 0.022, 0.022, 1.2, 5, -0.3, 0.75, 0.55, 0x8aa05a).rotateX(0.22),
    cyl(THREE, 0.022, 0.022, 1.2, 5, -0.34, 0.75, 0.62, 0x9a7a8a).rotateX(0.18),
    cyl(THREE, 0.022, 0.022, 1.15, 5, 0.3, 0.72, 0.5, 0x8aa05a).rotateX(-0.2),
    cyl(THREE, 0.07, 0.07, 0.16, 8, 0.14, 0.8, 0.45, GLASS),
    cyl(THREE, 0.24, 0.24, 0.06, 10, -0.28, 0.24, 0.72, DARK, true),
    cyl(THREE, 0.24, 0.24, 0.06, 10, 0.28, 0.24, 0.72, DARK, true),
  ]));
  // 4 xe hoa quả — flat tray cart, fruit mound, paper parasol
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[4].shirt, true, 0),
    box(THREE, 0.84, 0.3, 0.5, 0, 0.5, 0.68, WOOD),
    box(THREE, 0.9, 0.06, 0.56, 0, 0.72, 0.68, BAMBOO),
    sph(THREE, 0.075, -0.28, 0.82, 0.62, 0xe8862c), sph(THREE, 0.075, -0.12, 0.82, 0.74, 0xe8862c),
    sph(THREE, 0.07, 0.04, 0.82, 0.6, 0x6a9b3c), sph(THREE, 0.07, 0.2, 0.82, 0.74, 0x6a9b3c),
    sph(THREE, 0.07, 0.32, 0.82, 0.6, 0xc43c3c), sph(THREE, 0.065, -0.02, 0.9, 0.66, 0xe0c52c),
    sph(THREE, 0.065, 0.14, 0.9, 0.64, 0xc43c3c),
    cyl(THREE, 0.015, 0.015, 1.15, 5, 0.42, 1.25, 0.9, BAMBOO),
    paint(THREE, new THREE.ConeGeometry(0.46, 0.16, 8).translate(0.42, 1.88, 0.9), 0xd9c08a),
    cyl(THREE, 0.26, 0.26, 0.06, 10, -0.48, 0.26, 0.68, DARK, true),
    cyl(THREE, 0.26, 0.26, 0.06, 10, 0.48, 0.26, 0.68, DARK, true),
  ]));
  // 5 gánh xôi — pole with boom hook, big woven xôi basket + lid + rice disc
  out.push(mergeGeo(THREE, [
    ...figure(THREE, TYPES[5].shirt, true, 0),
    cyl(THREE, 0.025, 0.025, 1.7, 6, 0, 1.5, 0, BAMBOO, true),
    cyl(THREE, 0.018, 0.018, 0.42, 5, 0, 1.5, 0.2, BAMBOO).rotateX(Math.PI / 2),
    cyl(THREE, 0.008, 0.008, 0.34, 4, 0, 1.32, 0.4, DARK),
    cyl(THREE, 0.2, 0.16, 0.3, 10, 0, 1.0, 0.4, WEAVE),
    paint(THREE, new THREE.ConeGeometry(0.21, 0.09, 10).translate(0, 1.19, 0.4), WEAVE),
    cyl(THREE, 0.14, 0.14, 0.02, 8, 0, 1.13, 0.4, WHITE),
    cyl(THREE, 0.05, 0.05, 0.17, 8, 0.14, 1.06, 0.12, DARK),
  ]));
  return out;
}

// ---------------------------------------------------------------- placement
function cumOf(w) {
  const cum = [0];
  for (let i = 1; i < w.length; i++) cum.push(cum[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
  return cum;
}
function segDist(px, pz, c) { // point-to-chord-segment distance
  const ax = c.a[0], az = c.a[1], dx = c.b[0] - ax, dz = c.b[1] - az, l2 = dx * dx + dz * dz || 1;
  let u = ((px - ax) * dx + (pz - az) * dz) / l2;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return Math.hypot(px - (ax + dx * u), pz - (az + dz * u));
}

// --- PR09 corridor bake (generated offline, extract_corridor.mjs 2026-12-12) ---
// onRoad() authority = graph.json edges: dist < e.w/2 + 0.5. streetLines chords
// diverge from the graph at ramps/connectors (gate r2: a vendor stood 0.11 m from
// a bridge primary_link axis), so every graph edge within 18 m of any OQ band
// sample is baked here and samples/walk-midpoints within e.w/2 + 0.6 are rejected.
// Delta-encoded decimetres per edge: ax, az, bx, bz, w. 389 edges, 8598 chars.
const CORR_ENC = '983,-6702,954,-5551,55,12682,-5396,1839,-1907,-22,-16269,4800,-5736,-840,33,4997,-143,4475,-340,0,0,0,399,1388,0,-308,527,1010,1627,0,-837,-1591,-1010,-1627,0,834,5577,-441,4343,0,-3910,-6242,-3380,-6849,-11,1418,-245,1931,893,0,-4917,3254,-5238,1968,11,130,-734,84,-487,0,-381,-4034,-487,-2258,0,-22,1289,-21,1062,0,273,3479,990,2499,-11,1275,3529,165,2464,11,5542,-275,5879,-134,0,436,-3793,543,-2371,0,-5091,-2239,-5440,-3557,0,-482,867,258,2476,0,-1113,-1867,-1368,-2470,0,590,1170,-275,990,0,2440,436,1899,305,-11,-2901,2254,-1543,1635,0,118,-662,99,-554,0,-600,-641,0,0,0,4099,-3935,2399,-3312,11,-4275,9366,-3675,7810,0,1202,-1900,1927,-469,0,324,585,197,346,0,-703,-349,-1557,-509,-26,-657,186,-771,273,0,14108,7237,14486,8126,15,-393,1162,-2,75,0,-5944,-12262,-5828,-11824,-22,114,513,142,286,0,142,286,270,603,0,270,603,180,368,0,180,368,76,183,0,76,183,125,303,0,125,303,68,194,0,68,194,319,674,0,319,674,125,279,0,125,279,191,461,0,191,461,267,530,0,-6811,-7779,-5928,-8915,33,2250,1773,1787,2190,0,928,2742,100,2345,-11,-3790,-2247,-3104,-1755,11,545,-94,792,-137,0,792,-137,1418,-245,0,2768,382,1076,694,-11,-274,67,-558,37,0,0,0,357,680,-15,2420,-810,968,-925,15,-2337,-1809,124,-2837,0,1157,32,627,823,0,278,365,902,1412,0,-1435,-397,-3254,-1278,20,1607,5782,2373,4122,-9,668,-386,317,-531,0,-847,-1277,-263,156,0,-162,-523,-692,-1398,0,778,286,1545,969,-33,-2203,-2223,-4460,-4763,33,-4074,4,-1553,2324,-33,583,-253,302,-131,0,302,-131,625,-269,0,7124,7163,7530,6956,42,-4484,-5965,-4793,-5601,-20,2721,2084,2569,1958,-15,-1844,-648,-1558,-565,26,-877,-1436,-2662,-983,-11,-451,-552,-44,-1373,-15,-522,-523,-958,182,0,1975,1283,3664,2174,-7,883,1955,431,895,22,329,-613,-28,-534,11,-78,92,-251,521,0,10110,-11259,-3358,-6081,-33,-8130,13216,4987,7745,7,-3517,-4604,-2633,-5040,15,282,-208,63,-47,0,63,-47,450,-332,0,-6879,6967,-7408,6933,11,4025,-727,4291,249,0,3350,1714,2918,1160,-33,6535,6806,7311,7379,0,377,211,-794,-1128,0,-13590,-11743,-12266,-10879,22,1735,-7803,2164,-8887,0,6255,7240,15925,3615,11,-3807,-3859,-14414,905,66,176,209,123,141,0,123,141,1099,1344,0,-1885,-3531,-3302,-4612,-77,-1047,6426,-1357,6107,0,-628,-56,-1355,-156,0,0,0,1460,-485,0,3788,2561,3627,3570,-22,-56,368,-81,439,0,0,0,1163,69,7,2983,-4662,1418,-5828,15,-483,-658,-981,-1368,0,-7070,3137,-5845,3206,0,244,-1299,166,-885,0,166,-885,109,-105,0,-897,-74,-378,83,-15,628,52,269,22,0,1209,6322,1792,5346,0,2037,-9489,1437,-8644,-7,252,-109,13896,-5782,0,-2392,-3064,-16688,3049,22,-101,712,388,307,0,89,-74,1024,-881,0,1349,12579,969,14586,11,6620,-289,6299,-1262,-33,323,153,-1,564,0,-8000,-11767,-8351,-12116,33,2778,2628,3610,2355,-26,-102,-135,-130,-361,0,2794,2271,1558,3089,-7,-3633,-3520,-2323,-4550,7,-183,-168,-28,-361,0,4794,2986,3135,4377,15,1514,6194,2058,5682,-15,2920,6981,3931,6471,0,-7653,-9161,-8274,-8555,-7,8565,10612,8613,10176,7,-371,-596,-197,-539,15,753,1567,989,2854,20,-3090,-5478,-3393,-6693,0,111,-21,161,-13,0,161,-13,274,-120,0,-272,34,-1632,-2260,-9,-1086,-2414,-1289,-2854,0,-4110,-5175,-2660,-2303,-11,161,18,453,577,0,-1721,1345,-1275,889,11,-379,3519,-1189,3658,0,4302,-4280,3939,-4561,0,-582,506,129,223,0,-154,-336,-437,304,33,-3006,905,-2486,662,-59,7834,8119,8047,7377,0,1355,-488,-760,826,0,-11394,-16499,-10543,-16835,15,129,663,825,81,0,5057,3242,4523,3650,0,582,2477,1249,2227,0,-1388,-485,-1962,-296,11,335,-1139,1206,-1721,-11,-6407,867,-7155,1261,-15,4669,154,4561,267,15,-629,-504,-656,-724,-15,-1969,8,-1554,1106,0,-779,-1496,-917,-1691,0,322,614,38,-1150,0,-538,389,1088,836,0,-637,8207,-2451,8204,0,-329,-618,-59,-269,0,-59,-269,-202,-326,0,3195,-9652,2755,-10055,92,252,-109,2177,39,-92,-3536,-3656,-4782,-3012,26,37,63,309,375,0,309,375,194,237,0,194,237,204,248,0,204,248,299,381,0,299,381,94,121,0,94,121,216,211,0,216,211,195,186,0,195,186,230,221,0,230,221,314,242,0,864,993,-584,-302,33,1054,848,2351,2107,-33,163,206,241,309,0,241,309,102,135,0,102,135,640,1177,0,640,1177,808,941,0,2656,1978,1119,1357,-26,-2104,-792,-1158,-820,92,420,201,-11,-350,-66,763,962,715,828,0,3933,8027,4198,9007,-33,-403,-279,-3,-587,0,2833,4340,2604,3971,22,-731,-1169,-670,-1210,-15,-1588,-2913,-675,-554,35,1148,2228,127,177,0,127,177,313,508,0,313,508,97,164,0,97,164,541,855,0,-2571,-6245,-3579,-6906,-35,-210,-447,-191,-461,0,3322,7547,3863,7517,35,93,150,278,446,0,278,446,384,896,0,384,896,-2,75,0,-45,296,0,0,-20,-6025,-12484,-5923,-12465,11,145,-202,126,-38,66,-6540,-7675,-6530,-7739,-92,722,545,505,720,15,-1712,-1995,-1331,-1681,0,300,387,685,868,0,6768,9471,6343,8919,-15,-1759,3521,-3007,3058,26,-6715,-4364,-4571,-4069,-11,1803,3915,532,3479,11,-499,2312,-643,2073,0,5948,-5399,6864,-4871,0,657,1,286,1,0,1534,811,1768,509,-26,256,551,291,637,0,402,-545,-631,32,0,-2389,4147,-1873,3353,26,-3125,-1536,-4010,-542,0,1325,-3265,2014,-4414,-21,-3229,-8076,-4508,-9183,54,4891,5761,6001,7086,-33,-327,-369,-174,-200,0,7415,14070,4696,8989,0,-11403,-15831,-8858,-10379,0,-348,171,-179,88,0,-179,88,-465,243,0,1522,117,1591,-557,-11,-396,-431,-142,-169,0,11978,19382,11100,16473,11,-7610,-18863,-6448,-15894,-11,-399,230,-797,533,0,-573,166,-211,123,0,-63,47,-429,-460,0,-53,-591,1465,-1098,0,-2183,-1969,-1893,-1794,-40,-1696,1653,-2833,3263,25,8782,10516,8981,10340,0,-2815,-5454,-3903,-7151,26,-1924,-2885,-1333,-1796,0,-4535,-5731,-4732,-5946,33,6627,8836,6543,8693,-33,0,0,67,-23,0,1804,3145,2249,4106,-26,-2525,-4242,-2332,-3785,26,-872,-1840,-1636,-3230,0,-386,-30,-57,348,0,-5560,1373,-5523,377,-11,4630,671,4425,1108,-15,8376,11594,9123,12035,0,-7952,-14838,-8173,-14331,-7,-2144,-2063,-2503,-2497,99,101,118,389,496,0,2118,8038,1681,8056,-57,5359,3948,5439,3495,-35,32,61,80,149,0,80,149,79,147,0,79,147,269,48,0,-79,-147,-152,-299,0,-80,-149,-161,-104,0,159,296,167,290,0,-7416,-12960,-6805,-13339,15,1455,4408,525,4190,0,614,595,875,1982,0,-293,735,0,0,11,-4611,-2111,-4630,-1370,0,-94,6349,-886,5856,0,-453,238,-627,351,0,5679,-6452,7132,-5744,0,826,1059,205,388,0,287,547,227,423,0,-769,4155,-1528,4023,0,-3717,-10739,-2350,-10089,0,4001,6064,3400,6164,0,-1666,-1102,-1885,-2163,-11,493,-647,992,57,11,-3571,955,-4680,734,-11,-21,-63,513,-779,11,-493,-1238,-762,-1572,0,-412,-746,-106,-58,0,-973,1742,-1619,1903,0,7124,1368,7636,834,0,71,135,240,431,0,153,306,71,135,0,-720,-1639,234,-335,-33,801,998,107,93,0,107,93,-19,128,0,-7261,-2251,-6634,-1511,33,-1095,3457,-1341,2642,0,238,750,0,0,0,5094,-1074,5543,-463,0,573,-86,409,-68,0,-617,372,-1098,1024,-33,-2517,-7983,-1754,-7978,33,1444,1371,795,865,0,42,83,118,145,0,3897,6410,4036,6777,-26,-1750,2596,-1404,2106,26,-262,-14,-603,-22,0,296,-7551,720,-6680,0,686,885,123,166,0,215,291,326,439,0,234,314,604,1019,0,604,1019,83,150,0,72,1318,458,983,-33,-920,812,-1376,1586,7,1008,-591,1459,-1379,0,1877,4394,1803,5483,-7,390,890,696,1554,0,-501,-839,-1086,-2444,42,-217,-1854,-902,-1944,-35,4393,9746,4906,9987,15,-6385,-11732,-6270,-12207,0,54,-375,67,-116,0,-1658,-2269,-1563,-1797,0,162,356,177,187,0,177,187,103,133,0,-1555,5416,-2124,5316,44,2096,1203,2571,432,-33,-2023,-1144,-2105,-465,0,1418,538,1276,249,33,4466,569,4254,1115,-59,-4921,-1067,-5446,-1394,-7,-2789,-10211,-1696,-10244,0,225,-243,295,108,7,211,189,183,168,0,-31,3283,189,3018,0,-2899,7421,-3616,7442,0,-1032,-322,-786,50,26,5056,-7952,4849,-7677,-26,-17,229,398,-430,0,-4066,7776,-4461,8057,0,5502,-8471,5925,-8430,26,2856,4843,2155,4847,-11,-2004,-2198,-1145,-2018,-22,-333,-387,-326,-418,0,-6880,6331,-7327,5773,33,-182,125,114,171,0,3925,-10967,3637,-10742,-26,-106,100,-84,81,0,10672,18872,10678,18645,26,-7086,-6882,-7215,-7112,33,-914,-1468,-815,-1160,-66,-1060,-197,-1036,-99,0,1192,279,1144,167,66,-3604,-5175,-3499,-5171,-33,-27,-78,-21,-63,0,-2190,6511,-2233,6609,0,-64,35,-154,89,0,1234,-652,1326,-891,0,-591,-1421,-566,-1373,0,-643,2073,-671,2054,0,-466,-967,-491,-1034,0,6357,-464,6441,-138,9,-138,56,-215,-43,-9,-2211,-68,-2081,26,0,-292,-7057,-380,-7467,-11,84,574,52,352,0,-73,-499,-11,-75,0,10510,15521,10503,15475,11,-96,-267,-136,-297,0,-9883,-17780,-10647,-17277,-33,-5288,-5778,-4787,-5746,22,2250,2714,3661,1447,0,-4927,-4673,-4772,-4810,0,884,902,-123,1687,0,2105,1734,2441,1777,-15,-3327,-3025,-3563,-2444,26,338,389,884,902,0,884,902,1940,1617,0,1940,1617,165,117,0,1078,828,1251,419,-11,241,572,-1884,-712,44,-1787,-1576,-845,-659,0,-845,-659,-1102,-1076,0,2863,2526,3734,3311,33,-3965,-3602,-5613,-5436,-33,3978,3390,5960,5435,-44,103,-80,275,-219,0,-1666,-1399,-1466,-1715,-15,1188,1505,844,1935,35,-1023,-1388,-241,-572,-9,913,711,485,651,0,-3662,-2532,-3978,-3390,0,1271,869,1094,1505,-16,2913,2377,3031,1860,5,110,-88,288,-222,0,0,0,-332,167,0,594,129,344,442,-15,-294,258,-101,76,15';
const CORR = (() => {
  const v = CORR_ENC.split(',').map(Number), out = [];
  let a = 0, b = 0, c = 0, d = 0, w = 0;
  for (let i = 0; i < v.length; i += 5) {
    a += v[i]; b += v[i + 1]; c += v[i + 2]; d += v[i + 3]; w += v[i + 4];
    out.push({ a: [a / 10, b / 10], b: [c / 10, d / 10], hw: w / 20 });
  }
  return out;
})();
const CGRID = (() => { // 40 m grid; max hw 13.2 + 0.6 << 40 so 3x3 is exhaustive
  const m = new Map();
  CORR.forEach((c, i) => {
    const pad = c.hw + 2;
    for (let gx = Math.floor((Math.min(c.a[0], c.b[0]) - pad) / 40); gx <= Math.floor((Math.max(c.a[0], c.b[0]) + pad) / 40); gx++)
      for (let gz = Math.floor((Math.min(c.a[1], c.b[1]) - pad) / 40); gz <= Math.floor((Math.max(c.a[1], c.b[1]) + pad) / 40); gz++) {
        const k = gx + ',' + gz;
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(i);
      }
  });
  return m;
})();
function inCorridor(x, z) {
  const ci = Math.floor(x / 40), cj = Math.floor(z / 40);
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    const arr = CGRID.get((ci + di) + ',' + (cj + dj));
    if (!arr) continue;
    for (const i of arr) if (segDist(x, z, CORR[i]) < CORR[i].hw + 0.6) return true;
  }
  return false;
}

const MAX_V = 26; // vendor cap (one slow loop per old-quarter street side)
function placeVendors(isWater) {
  const names = streetNames();
  const chords = []; // {sid, a, b, halfW} across ALL streets (junction rejections)
  for (let si = 0; si < names.length; si++)
    for (const w of streetLines(si))
      for (const c of chordsOf(w, roadWidthAt)) chords.push({ sid: si, a: c.a, b: c.b, halfW: c.halfW });
  const accepted = []; // every point of an accepted loop (cross-loop GAP)
  const out = [];
  const rej = { short: 0, water: 0, junction: 0, lang: 0, gap: 0, runShort: 0, own: 0, graph: 0, alley: 0 };
  const order = [];
  for (let si = 0; si < names.length; si++) if (names[si]) order.push(si);
  order.sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  for (const si of order) {
    if (out.length >= MAX_V) break;
    const nm = names[si];
    if (/^Ng[õá]|^Hướng/.test(nm)) { rej.alley++; continue; } // tube alleys + ramp connectors host no vendors
    for (const w of streetLines(si)) {
      if (out.length >= MAX_V) break;
      const cum = cumOf(w), L = cum[cum.length - 1];
      if (L < 60) { rej.short++; continue; }
      const mid = atS(w, cum, L / 2);
      if (districtAt(mid.x, mid.z) !== 'oq') continue;
      const prof = profileAt(mid.x, mid.z);
      const sw = prof && prof.sidewalk ? prof.sidewalk : 0;
      if (!(sw >= 1.2)) continue;
      for (const side of [1, -1]) {
        if (out.length >= MAX_V) break;
        const pts = [], ok = [];
        const t0 = 0.12 * L, t1 = 0.88 * L;
        let prev = null, prevT = 0;
        for (let t = t0; t <= t1 + 0.01; t += 6) {
          const tC = Math.min(t, L);
          const p = atS(w, cum, tC);
          const rw = roadWidthAt(p.x, p.z) || 7, halfW = rw / 2;
          // Band: 0.75 m outside the carriageway half-width — onRoad() buffers graph
          // edges by +0.5 m, so 0.45 m read as on-road. Where the sidewalk is wide
          // the vendor moves out to leave >= 1 m of clear pavement (WAVE 18 rule).
          const off = Math.max(0.75, Math.min(sw - 1.55, 1.2));
          const nx = -p.dz * side, nz = p.dx * side;
          const x = p.x + nx * (halfW + off), z = p.z + nz * (halfW + off);
          let good = true;
          if (Math.hypot(x - LANG.x, z - LANG.z) < LANG.RF) { good = false; rej.lang++; }
          if (good) { // water: host isWater point query + 4 offsets ~1.3 m (footprint margin)
            if (isWater(x, z) || isWater(x + 1.3, z) || isWater(x - 1.3, z) || isWater(x, z + 1.3) || isWater(x, z - 1.3)) { good = false; rej.water++; }
          }
          if (good && prev) { // chord midpoint must not cut a corner back over the carriageway
            const mx = (prev[0] + x) / 2, mz = (prev[1] + z) / 2;
            const pc = atS(w, cum, (prevT + tC) / 2);
            const rwM = roadWidthAt(pc.x, pc.z) || 7;
            if (Math.hypot(mx - pc.x, mz - pc.z) < rwM / 2 + 0.6) { good = false; rej.own++; }
          }
          if (good && inCorridor(x, z)) { good = false; rej.graph++; } // baked graph carriageway (onRoad authority)
          if (good && prev) { // and the walked chord midpoint (shuttle never wraps last->first)
            const gmx = (prev[0] + x) / 2, gmz = (prev[1] + z) / 2;
            if (inCorridor(gmx, gmz)) { good = false; rej.graph++; }
          }
          if (good) for (const c of chords) { // crossing carriageway (own street exempt)
            if (c.sid === si) continue;
            const reach = c.halfW + R + CJ + 10;
            if (Math.abs((c.a[0] + c.b[0]) / 2 - x) > reach || Math.abs((c.a[1] + c.b[1]) / 2 - z) > reach) continue;
            if (segDist(x, z, c) < c.halfW + R + CJ) { good = false; rej.junction++; break; }
          }
          if (good) for (const a of accepted) {
            if (Math.hypot(a.x - x, a.z - z) < GAP) { good = false; rej.gap++; break; }
          }
          pts.push([x, z]); ok.push(good);
          prev = [x, z]; prevT = tC;
        }
        // longest run of consecutive good samples = the walkable loop
        let bi = 0, bl = 0, cl = 0;
        for (let i = 0; i < ok.length; i++) {
          if (ok[i]) { cl++; if (cl > bl) { bl = cl; bi = i - cl + 1; } } else cl = 0;
        }
        if (bl < 4) { rej.runShort++; continue; } // < ~24 m loop: not worth a vendor
        const loop = pts.slice(bi, bi + bl);
        const rng = mulberry32((strSeed(nm) ^ Math.imul(side + 2, 2654435761) ^ Math.imul(out.length + 1, 40503)) >>> 0);
        out.push({
          loop, cum: cumOf(loop), len: 0,
          speed: SPEED[0] + rng() * (SPEED[1] - SPEED[0]),
          phase: rng() * 6.283, waitT: rng() * 2.5, dir: rng() < 0.5 ? 1 : -1, s: 0,
        });
        const v = out[out.length - 1];
        v.len = v.cum[v.cum.length - 1];
        v.s = (v.phase / 6.283) * v.len; // scatter start points along the loop
        for (const p of loop) accepted.push({ x: p[0], z: p[1] });
        break; // one loop per street side wins; density stays street-like
      }
    }
  }
  return { vendors: out, rej };
}

// --------------------------------------------------- PC01 registry module
// Area = Old Quarter district (PQ15 walk box x -600..200, z -1000..200).
// Registry distTo = max(0, |player - area| - r): build within LOAD_R(400) of
// the district edge, unload past UNLOAD_R(550). The per-instance 400 m cull
// in tick keeps this module's draws at 0 while no vendor is near the player.
const AREA = { x: -250, z: -450, r: 350 };
let MAT = null; // shared across builds (registry disposes geos/IMs, not materials)

function build(ctx) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'pr09-vendors';
  const plan = placeVendors(ctx.isWater);
  const vendors = plan.vendors;
  if (!vendors.length) return { group, cols: [], draws: 0, geos: [], tick: null };
  const geos = buildTypeGeos(THREE);
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, emissive: 0x141414 });
  const byType = TYPES.map(() => 0);
  vendors.forEach((v, i) => { v.ti = i % TYPES.length; v.slot = byType[v.ti]++; });
  const ims = [];
  for (let ti = 0; ti < TYPES.length; ti++) {
    if (!byType[ti]) { ims.push(null); continue; }
    const im = new THREE.InstancedMesh(geos[ti], MAT, byType[ti]);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.name = 'pr09_' + TYPES[ti].id;
    group.add(im);
    ims.push(im);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  function writeMat(v, scale, x, y, z, yaw) {
    const im = ims[v.ti];
    if (!im) return;
    E.set(0, yaw, 0); Q.setFromEuler(E);
    P3.set(x, y, z); S3.set(scale, scale, scale);
    M.compose(P3, Q, S3);
    im.setMatrixAt(v.slot, M);
  }
  function pose(v) { // current arc-length position + facing
    const p = atS(v.loop, v.cum, clamp(v.s, 0, v.len));
    return { x: p.x, z: p.z, yaw: Math.atan2(p.dx * v.dir, p.dz * v.dir) };
  }
  const state = { active: 0 };
  let lastT = null;
  for (const v of vendors) { const p = pose(v); writeMat(v, 1, p.x, 0, p.z, p.yaw); v.x = p.x; v.z = p.z; }
  for (const im of ims) if (im) im.instanceMatrix.needsUpdate = true;

  function tick(t, x, z) { // registry contract: tick(t, x, z); h derived from t
    if (typeof t !== 'number' || typeof x !== 'number' || typeof z !== 'number') return;
    const h = lastT === null ? 0 : clamp(t - lastT, 0, 0.5);
    lastT = t;
    let active = 0;
    const perType = TYPES.map(() => 0);
    for (const v of vendors) {
      if (v.waitT > 0) v.waitT -= h;
      else {
        v.s += v.speed * v.dir * h;
        if (v.s >= v.len) { v.s = v.len; v.dir = -1; v.waitT = 1.2 + (v.phase % 1.6); }
        else if (v.s <= 0) { v.s = 0; v.dir = 1; v.waitT = 1.2 + (v.phase % 1.6); }
      }
      const p = pose(v);
      v.x = p.x; v.z = p.z;
      if (Math.hypot(p.x - x, p.z - z) > CULL) { writeMat(v, 0, p.x, 0, p.z, p.yaw); continue; }
      active++; perType[v.ti]++;
      const bob = v.waitT <= 0 ? Math.abs(Math.sin(t * 6.5 + v.phase)) * 0.045 : 0;
      writeMat(v, 1, p.x, bob, p.z, p.yaw);
    }
    for (let ti = 0; ti < ims.length; ti++) if (ims[ti]) {
      ims[ti].visible = perType[ti] > 0; // 400 m rule: no draws when none in range
      ims[ti].instanceMatrix.needsUpdate = true;
    }
    state.active = active;
  }
  if (typeof window !== 'undefined') {
    window.__pr09 = {
      n: vendors.length,
      byType: TYPES.map((tp, i) => ({ id: tp.id, vi: tp.vi, en: tp.en, n: byType[i] })),
      rej: plan.rej, cull: CULL,
      activeCount: () => state.active,
      dump: () => vendors.map((v) => ({ t: TYPES[v.ti].id, x: +v.x.toFixed(2), z: +v.z.toFixed(2), s: +v.s.toFixed(1), len: +v.len.toFixed(1), dir: v.dir, wait: +v.waitT.toFixed(2) })),
    };
  }
  return { group, cols: [], draws: ims.filter(Boolean).length, geos, tick };
}

registerPhoCo({ id: 'PR09', area: AREA, build });