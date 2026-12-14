// decor.js — I02 runtime decor builder (BACKLOG WAVE 2): JSON-placed street
// props for every street listed in assets/osm/decor/index.json, instanced
// PER TILE inside the W-tile lifecycle (load AND dispose).
//
// Coordinate format (shared with I01 / DECOR_TRIAL / decor_check.cjs):
// each item is {kind, seg, t, side, off, y?, yaw?, scale?, color?}; seg indexes
// the street's polylines resampled into <= STEP m chords (streets.json ways via
// profiles.js streetNames/streetLines), t runs 0..1 along the chord, side ±1
// picks the wall, off = metres from the wall line (INWARD on narrow lanes,
// roadWidth < 6.6). Schema + rules: assets/osm/decor/README.md. Placement rules
// match I01: props stay on the street furniture band — no roads/lakes/landmarks
// (the JSONs were generated + decor_check-gated for exactly that); the runtime
// skips bad items (unknown kind, t/side/off out of range, bad hang height) and
// never throws. VISUAL ONLY: no colliders, no physics, no mission/save/NPC.
//
// Lifecycle (I06 prebake): tools/bake_decor_tiles.mjs runs the SAME segWays/
// chordsOf/placeItems math offline and writes assets/osm/decor_tiles/<i>_<j>.json
// (final x,y,z,yaw,scale,color per kind, 2 decimals) — preload() is now free and
// decor.js fetches ONE tile file per 500 m tile as the tile streams in. A tile
// without a file has no decor (404 is normal, cached as null). index.js defer()s
// tiles that were already loaded when their data arrives (props-only pop-in,
// no teardown); tiles built after the fetch read decor synchronously.
// buildTileMeshes adds one InstancedMesh per kind per tile
// via mats.__decor.tile(...); unloadTile's InstancedMesh pass frees the
// per-tile instanceMatrix/instanceColor buffers. Prop geometries + material are
// module-cached (meshes carry userData.shared so tile unload never disposes
// them). Frustum culling is instance-aware in three r170 (computeBoundingSphere).
// Missing manifest / JSON / bad shape => no decor for that street, never an
// exception. Map data (c) OpenStreetMap contributors, ODbL.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parkedScooter } from './parked.js';
import { stallGeo } from './decor_props_ph19.js';
import { vangmaGeo } from './decor_props.js'; // PH01: Hang Ma gold-paper stack
import { buildHangquatProps } from './hangquat_props.js'; // PH05 Hàng Quạt props
import { omaiStall } from './decor_stall.js'; // PH06 Hàng Buồm unique prop (ô mai jar stall)
import { banyanGeo } from './decor_props_ph10.js';
import { buildPh12Props } from './ph12_props.js'; // PH12 Hàng Cân / Thuốc Bắc / Hàng Vải props
import { hoaBucket } from './decor_hoa.js'; // PH13 Hàng Lược unique prop (Tết flower bucket)
import { stoneBench } from './decor_bench.js'; // PH20 Phan Đình Phùng unique prop (ghế đá)
import { buildPh22Props } from './ph22_props.js';
import { gomStack } from './decor_gom.js'; // PH26 Nghi Tàm unique prop (gốm stack)
import { mosaicPanel } from './decor_mosaic.js'; // PH37 unique prop (ceramic mosaic panel)
import { streetNames, streetLines, normName, profileAt, roadWidthAt, hexOf } from './profiles.js';
import { buildPh16Props } from './ph16_props.js'; // PH16: book_stall + book_pile (Đinh Lễ bookshops)
import { buildHf02Props } from './hf02_trade_props.js'; // HF02: old-quarter trade goods (5 street kinds)
import { buildHf04Props } from './hf04_props.js'; // HF04: tea_stall/bike_row/pho_cart/lang_fence/guard_post
import { buildPc09Props } from './pc09.js'; // PC09 WAVE 18: old-quarter craft props (4 street kinds) — FLAT path per lead ruling (pho_co/ is PC01's, not in pristine play-v7)
import { buildAt12 } from './at12_breakfast.js'; // AT12 WAVE 25: Hang Ga / Hang Bong morning breakfast (gan_vendor/banh_cuon_stall/xoi_cart)
import { registerGlobe } from './night.js';
import { makeIdx, addSeg, depthIn } from './road_clear_fix.js'; // AU11: shared road grid for the ground-decor clear rule

const TILE = 500;   // = index.js TILE; tile key "i,j" covers [i*TILE,(i+1)*TILE) x [j*TILE,(j+1)*TILE)
const STEP = 15;    // max chord length (m) — decor_check.cjs resamples identically
const KINDS = ['stool', 'table', 'lantern', 'sign', 'plant', 'scooter', 'crate', 'menu_board', 'busstop', 'vangma', 'flag_bundle', 'altar_stack', 'omai_stall', 'banyan', 'ladder', 'herb_cabinet', 'fabric_bolts', 'hoa_bucket', 'ghe_da', 'rail_xbar', 'rail_xsign', 'gom_stack', 'mosaic', 'book_stall', 'book_pile', 'stall', 'silver_display', 'tin_wares', 'wood_planks', 'toy_stand', 'fan_rack', 'tea_stall', 'bike_row', 'pho_cart', 'lang_fence', 'guard_post', 'tin_sheets', 'altar_censer', 'wood_lathe', 'herb_counter', 'gan_vendor', 'banh_cuon_stall', 'xoi_cart']; // book_stall/book_pile: PH16 Đinh Lễ; HF02 old-quarter trade goods; last 5: HF04 pavement life; last 3: AT12 breakfast
const AIR = { lantern: 1, sign: 1 };                 // the only kinds whose y may be > 0
const TINT = { stool: 1, scooter: 1, lantern: 1, sign: 1 }; // kinds item.color tints

// --- AU11: ground decor standing on a wide (vehicle) carriageway ----------------
// Root cause (trace-proven, BACKLOG AU11 cell 11): the bake places items on their
// own street's profile chord (chordsOf: halfW = profile roadWidth/2), but the
// RENDERED tile road at that spot can be much wider (index.js loadTile rewrites
// width = roadWidthAt), so a "shoulder" position lands ON the carriageway — up to
// the centreline. Code rule (no data list; self-heals committed AND future bakes):
// when a road index is supplied, drop baked rows with y < 1.5 whose centre lies
// > 0.3 m inside a carriageway of hw >= 3.3. Kept by design: narrow-alley
// furniture (hw < 3.3 — placeItems puts it inside the lane on purpose),
// pedestrian-street stalls (authentic street life), hanging rows (y >= 1.5:
// lantern/sign strings over the road) and rail crossing furniture (sits on the
// rail/road line by design). Same grid conventions as TR02 (road_clear_fix.js).
export const AU11_HW_MIN = 3.3;    // = chordsOf narrow boundary (roadWidth 6.6)
export const AU11_DEPTH_MIN = 0.3; // metres inside the carriageway edge
export const AU11_GROUND_Y = 1.5;  // below = ground row, above = hanging/elevated
const AU11_KEEP_KIND = { rail_xbar: 1, rail_xsign: 1 };

// Wide non-pedestrian carriageway index built from the tile-road asset
// (road_tile_segs.json: {cls:[names], segs:[[ax,az,bx,bz,hw,clsIdx]]}).
// Asset-only on purpose: sim A/B (cell 11) showed graph segs include edges the
// tile generator never renders — 120/928 drops were collateral (22 sidewalk
// furniture on footways, 98 on unrendered ways), while the asset is derived
// from the tile JSONs = render truth, 801/801 drops correct, 0 collateral.
// Pure JS — offline-testable.
export function decorRoadIdx(roadAsset) {
  const idx = makeIdx();
  const segs = (roadAsset && roadAsset.segs) || [];
  const cls = (roadAsset && roadAsset.cls) || null;
  for (const s of segs) {
    if (!cls || s[4] < AU11_HW_MIN || cls[s[5]] === 'pedestrian') continue;
    addSeg(idx, s[0], s[1], s[2], s[3], s[4], cls[s[5]]);
  }
  return idx;
}

// Drop ground rows on the wide carriageway from one baked cell (mutates cell).
// Returns how many rows were dropped (kit.stats.roadDrop).
export function clearGroundOnRoad(cell, idx) {
  if (!cell || !idx || !idx.segs || !idx.segs.length) return 0;
  let n = 0;
  for (const kind of Object.keys(cell)) {
    if (AU11_KEEP_KIND[kind]) continue;
    const arr = cell[kind];
    if (!Array.isArray(arr) || !arr.length) continue;
    const keep = [];
    for (const r of arr) {
      if (r && r[1] < AU11_GROUND_Y && depthIn(idx, r[0], r[2]).d > AU11_DEPTH_MIN) { n++; continue; }
      keep.push(r);
    }
    if (keep.length !== arr.length) cell[kind] = keep;
  }
  return n;
}

// --- prop geometry (low-poly, baked vertex colours; module-cached) ------------
let GEO = null;
function geos(THREE) {
  if (GEO) return GEO;
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const I = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  GEO = {
    stool: m([t(C(0.185, 0.17, 0.05, 10, 0, 0.44), 0xe8e4da), t(C(0.05, 0.15, 0.42, 7, 0, 0.21), 0xdcd8ce)]),
    table: m([t(C(0.42, 0.42, 0.04, 12, 0, 0.45), 0xdad6c8), t(C(0.05, 0.09, 0.43, 8, 0, 0.215), 0x9a968a),
      t(C(0.2, 0.22, 0.03, 10, 0, 0.02), 0x8a8678)]),
    lantern: m([t(C(0.14, 0.14, 0.24, 8), 0xf5edd8), t(C(0.08, 0.08, 0.04, 8, 0, 0.14), 0x7a2a1e),
      t(C(0.08, 0.08, 0.04, 8, 0, -0.14), 0x7a2a1e), t(C(0.008, 0.008, 0.34, 4, 0, 0.33), 0x3a2a1a)]),
    sign: m([t(B(0.34, 0.8, 0.05), 0xf2ede0), t(B(0.05, 0.05, 0.4, 0, 0.55, 0.16), 0x3a3d42),
      t(C(0.012, 0.012, 0.16, 4, 0, 0.47), 0x3a3d42)]),
    plant: m([t(C(0.16, 0.21, 0.26, 9, 0, 0.13), 0xa85f38), t(C(0.235, 0.235, 0.05, 9, 0, 0.285), 0x9a5530),
      t(I(0.2, 0, 0.62, 0), 0x4c8a3f), t(I(0.15, 0.13, 0.5, 0.08), 0x3f7a35)]),
    scooter: parkedScooter(THREE),
    crate: m([t(B(0.44, 0.32, 0.34, 0, 0.16), 0x9a7a48), t(B(0.47, 0.05, 0.37, 0, 0.33), 0x8a6a3c)]),
    menu_board: m([t(B(0.42, 0.72, 0.03).rotateX(-0.2).translate(0, 0.36, 0.1), 0xe8e4da),
      t(B(0.42, 0.72, 0.03).rotateX(0.2).translate(0, 0.36, -0.1), 0xd8d4c8),
      t(B(0.46, 0.04, 0.05, 0, 0.72), 0x3a3d42)]),
    // vangma stack (PH01 Hang Ma): gold-paper votive bundles + red bands, h ~0.42 m.
    vangma: vangmaGeo(THREE),
    // bus stop shelter (R08): length 3.0 m along local z (street-parallel via default yaw),
    // depth 1.2 m along local x, ~2.3 m tall; back panel at -x, bench + route sign at +x.
    busstop: m([t(B(0.08, 2.2, 0.08, -0.5, 1.1, 1.4), 0x3a3d42), t(B(0.08, 2.2, 0.08, -0.5, 1.1, -1.4), 0x3a3d42),
      t(B(1.3, 0.06, 3.0, 0, 2.26), 0x2f6ea5), t(B(1.34, 0.1, 3.04, 0, 2.19), 0xe8e4da),
      t(B(0.04, 1.5, 2.8, -0.6, 1.0), 0xcfd8de),
      t(B(0.42, 0.05, 2.0, 0.28, 0.45), 0x8a6a3c), t(B(0.36, 0.42, 0.06, 0.28, 0.21, 0.8), 0x3a3d42),
      t(B(0.36, 0.42, 0.06, 0.28, 0.21, -0.8), 0x3a3d42),
      t(C(0.02, 0.02, 1.6, 4, 0.5, 0.8, 1.15), 0x3a3d42), t(B(0.3, 0.44, 0.04, 0.5, 1.75, 1.15), 0xf2ede0),
      t(B(0.26, 0.1, 0.05, 0.5, 1.86, 1.15), 0x2f6ea5)]),
    ...buildPh16Props(THREE), // PH16: book_stall + book_pile (ground, fixed palette)
    // market stall (sạp chợ) — PH19 Phố Huế market stretch; see decor_props_ph19.js
    stall: stallGeo(THREE),
    // ô mai glass-jar display stall (PH06 Hàng Buồm): 1.0 m along local z
    // (street-parallel via default yaw), 0.56 m deep along local x, ~1.5 m tall.
    omai_stall: omaiStall(THREE),
    // banyan tree (cây đa) — PH10 WAVE 9, Hang Bông / Hàng Gai junction; see decor_props_ph10.js
    banyan: banyanGeo(THREE),
    ...buildPh12Props(THREE), // PH12: ladder + herb_cabinet + fabric_bolts (ground, fixed palette)
    // Tết flower bucket (PH13 Hàng Lược): zinc bucket + chrysanthemum/apricot/
    // kumquat, ~0.34 m wide, ~0.62 m tall, ground kind (no tint).
    hoa_bucket: hoaBucket(THREE),
    // stone bench (PH20 Phan Đình Phùng): 1.9 m along local z, seat faces +x
    // (generator sets yaw per side so the seat faces the road), ground kind.
    ghe_da: stoneBench(THREE),
    // PH22 rail-crossing furniture (raised barrier + crossbuck sign)
    ...buildPh22Props(THREE),
    // ceramic pots (PH26 Nghi Tàm): terracotta stack + glazed jar, ~0.55 m
    // footprint, ground kind (no tint).
    gom_stack: gomStack(THREE),
    // ceramic mosaic panel (PH37 TQK/TND): pale slab + glazed tile grid,
    // ~0.60 x 0.90 m flat paving inlay, ground kind (no tint).
    mosaic: mosaicPanel(THREE),
    ...buildHangquatProps(THREE), // PH05: flag_bundle + altar_stack (ground, fixed palette)
    ...buildHf02Props(THREE), // HF02: silver_display/tin_wares/wood_planks/toy_stand/fan_rack (ground, fixed palette)
    ...buildHf04Props(THREE), // HF04: tea_stall/bike_row/pho_cart/lang_fence/guard_post (ground, fixed palette)
    ...buildPc09Props(THREE), // PC09: tin_sheets/altar_censer/wood_lathe/herb_counter (ground, fixed palette)
    ...buildAt12(THREE), // AT12: gan_vendor/banh_cuon_stall/xoi_cart (ground, fixed palette, hf04 conventions)
  };
  return GEO;
}

let MAT = null;
function decorMat(THREE) {
  return MAT || (MAT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
  }));
}

// E05: street lanterns get their OWN material — decor instances are tinted via
// setColorAt, so the glow must ride uniform emissive (warm amber), not vColor.
// driveNight() (night.js) pushes emissiveIntensity 0.04 day -> 1.69 night.
let LANT = null;
function decorLanMat(THREE) {
  return LANT || (LANT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide,
    emissive: 0xffc46b, emissiveIntensity: 0.04, name: 'osm-decor-lantern-glow',
  }));
}

// --- polyline segments: resample each named way into <=STEP m chords -----------
// (decor_check.cjs re-derives the same table from assets/osm/streets.json: the
// chord sequence MUST keep the same order and count or the JSON seg indices
// shift and every prop lands on the wrong chord)
export function segWays(want) { // ways of the street named 'want' (normName form), in streetLines order (I06: exported for the bake tool)
  const nis = [];
  streetNames().forEach((n, i) => { if (normName(n) === want) nis.push(i); });
  const out = [];
  for (const ni of nis) for (const w of streetLines(ni)) if (w && w.length >= 2) out.push(w);
  return out;
}
export function chordsOf(w) { // one way -> its chords (arclength resample; profileAt half-width per chord) (I06: exported for the bake tool)
  const cum = [0];
  let L = 0;
  for (let i = 1; i < w.length; i++) { L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); cum.push(L); }
  if (L < 2) return [];
  const at = (s) => { // point at arclength s along the way
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = w[i - 1], b = w[i], l = cum[i] - cum[i - 1] || 1, u = (s - cum[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const n = Math.max(1, Math.ceil(L / STEP));
  const out = [];
  for (let k = 0; k < n; k++) {
    const A = at((k * L) / n), Bp = at(((k + 1) * L) / n), len = L / n;
    const mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2;
    // KL14 (12/12): street.js draws each road with w = r.width || 5, and
    // index.js sets r.width = roadWidthAt(mid) only when truthy (roadWidthAt
    // returns 0 when no road matches). chordsOf used profileAt(...).roadWidth
    // || 7 instead: at the Ngõ 45A Phố Võng Thị scooters profileAt gives
    // roadWidth 7 while roadWidthAt gives 0, so street.js drew the alley at
    // w=5 (flat 0.03 paving) but decor baked ground items at y=0.15 outside
    // halfW 3.5 -> the scooters floated over the paving. Mirror street.js
    // exactly: same width source, same 5 m fallback.
    const rw = roadWidthAt(mx, mz) || 5; // street.js: r.width || 5
    out.push({ a: A, b: Bp, dx: (Bp[0] - A[0]) / len, dz: (Bp[1] - A[1]) / len, len, halfW: rw / 2, narrow: rw < 6.6 });
  }
  return out;
}

// Resolve every item to a world matrix and bin it into its 500 m tile.
export function placeItems(THREE, segs, items, byTile) { // I06: exported for the bake tool (same math => same look)
  const dummy = new THREE.Object3D();
  for (const it of items) {
    if (!it || KINDS.indexOf(it.kind) < 0) continue;
    const sg = segs[it.seg];
    if (!sg || !(it.t >= 0 && it.t <= 1) || (it.side !== 1 && it.side !== -1)) continue;
    const off = +it.off;
    if (!(off >= 0)) continue;
    const air = !!AIR[it.kind];
    const y = air ? +it.y : (sg.narrow ? 0.03 : 0.15); // narrow lane ground = street.js
    if (air && !(y > 0.3 && y <= 6.4)) continue;       // bad hang height: skip item
    const px = sg.a[0] + sg.dx * it.t * sg.len, pz = sg.a[1] + sg.dz * it.t * sg.len;
    const nx = -sg.dz * it.side, nz = sg.dx * it.side;         // outward normal, this side
    const lat = sg.narrow ? sg.halfW - off : sg.halfW + off;   // narrow lane: off is inward
    let yaw = +it.yaw;
    if (!Number.isFinite(yaw)) yaw = it.kind === 'scooter' ? Math.atan2(-sg.dz, sg.dx) : Math.atan2(sg.dx, sg.dz);
    dummy.position.set(px + nx * lat, y, pz + nz * lat);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(Math.min(2.5, Math.max(0.4, +it.scale || 1)));
    dummy.updateMatrix();
    const key = Math.floor(dummy.position.x / TILE) + ',' + Math.floor(dummy.position.z / TILE);
    let cell = byTile.get(key);
    if (!cell) { cell = {}; byTile.set(key, cell); }
    const arr = cell[it.kind] || (cell[it.kind] = []);
    arr.push({ m: dummy.matrix.clone(), c: TINT[it.kind] ? hexOf(it.color === undefined ? 0xffffff : it.color) : null });
  }
}

// --- kit: I06 prebake — free preload, one fetch per 500 m tile -----------------
// cache: "i,j" -> { kind -> [[x,y,z,yaw,scale,color|null],...] } | null (null =
// fetched, no file => no decor there). `built` tracks keys whose meshes were
// delivered so tile() (sync, at build time) and defer() (async pop-in for a tile
// that was already loaded) never double-add; release(key) clears the flag on
// unload so a reload rebuilds (from cache — the fetch happens only once).
export function makeDecorKit(THREE, opts) {
  const roadIdx = decorRoadIdx(opts && opts.roadAsset); // AU11: no asset => filter no-op
  const kit = {
    cache: new Map(), // "i,j" -> baked cell | null
    inflight: new Map(), // "i,j" -> Promise<cell|null>
    built: new Set(), // keys whose meshes were delivered to a group
    ready: false,
    placed: [], // kept for test/debug compatibility; empty under prebake (bake report lists slugs)
    stats: { streets: 0, items: 0, skipped: 0, http404: 0, badshape: 0, nosegs: 0, tiles: 0, fetched: 0, misses: 0, roadDrop: 0 },
    lastErr: null, // first skip reason detail (test/debug aid)
  };
  registerGlobe(decorLanMat(THREE)); // E05: build-time registration — dispose() empties nightGlobes, LANT survives
  kit.preload = async () => { kit.ready = true; }; // I06: nothing to fetch up front
  kit.ensure = (key) => {
    if (kit.cache.has(key)) return Promise.resolve(kit.cache.get(key));
    let p = kit.inflight.get(key);
    if (p) return p;
    const parts = String(key).split(',');
    // _index.json lists the tiles that have decor, so empty tiles are never requested
    if (!kit.tileIndex) kit.tileIndex = fetch('assets/osm/decor_tiles/_index.json')
      .then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set());
    p = kit.tileIndex.then((have) => (have.has(parts[0] + ',' + parts[1])
      ? fetch('assets/osm/decor_tiles/' + parts[0] + '_' + parts[1] + '.json').then((r) => (r.ok ? r.json() : null))
      : null))
      .then((d) => {
        let cell = null;
        if (d && d.kinds && typeof d.kinds === 'object') { cell = d.kinds; kit.stats.tiles++; kit.stats.roadDrop += clearGroundOnRoad(cell, roadIdx); } // AU11
        else if (d !== null && d !== undefined) { kit.stats.badshape++; if (!kit.lastErr) kit.lastErr = key + ':badshape'; }
        else kit.stats.misses++;
        kit.stats.fetched++;
        kit.cache.set(key, cell);
        kit.inflight.delete(key);
        return cell;
      })
      .catch((e) => {
        kit.cache.set(key, null); kit.inflight.delete(key);
        if (!kit.lastErr) kit.lastErr = String((e && e.message) || e);
        return null;
      });
    kit.inflight.set(key, p);
    return p;
  };
  // --- N04: cross-tile decor pool ---------------------------------------------
  // Was: one InstancedMesh per (tile, kind) = one draw call per pair; the near
  // window could spend dozens of decor draw calls. Pool: ONE InstancedMesh per
  // kind covering every loaded cell whose kind-sphere intersects the DETAIL_R
  // circle around the camera — the same 200 m distance cull cullDetail (index.js)
  // applied per tile mesh. Draw calls now = kinds present (<= KINDS.length);
  // the drawn instance set is unchanged (same geos, mats, matrices, colors; the
  // pool group is identity so baked world coords stay world coords).
  const DETAIL_R = 200; // = index.js DETAIL_R (cullDetail radius)
  const pool = { group: new THREE.Group(), byKind: new Map(), sph: new Map(), sig: null };
  pool.group.name = 'osm-decor-pool';
  const G = geos(THREE);
  for (const k of KINDS) if (G[k] && !G[k].boundingSphere) G[k].computeBoundingSphere();
  function kindSphere(cell, kind) { // instance AABB + scaled geo radius; xz center, 3D radius
    const arr = cell[kind];
    const gr = (G[kind] && G[kind].boundingSphere ? G[kind].boundingSphere.radius : 0.5);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const r of arr) {
      const e = gr * (r[4] || 1);
      if (r[0] - e < x0) x0 = r[0] - e;
      if (r[0] + e > x1) x1 = r[0] + e;
      if (r[1] - e < y0) y0 = r[1] - e;
      if (r[1] + e > y1) y1 = r[1] + e;
      if (r[2] - e < z0) z0 = r[2] - e;
      if (r[2] + e > z1) z1 = r[2] + e;
    }
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0) };
  }
  kit.poolSync = (cx, cz) => { // index.js stream tick (0.35 s); no-op when membership unchanged
    const members = new Map(); // kind -> [cellKey,...]
    for (const key of kit.built) {
      const cell = kit.cache.get(key);
      if (!cell) continue;
      let sm = pool.sph.get(key);
      if (!sm) { sm = new Map(); pool.sph.set(key, sm); }
      for (const kind of KINDS) {
        const arr = cell[kind];
        if (!arr || !arr.length) continue;
        let s = sm.get(kind);
        if (!s) { s = kindSphere(cell, kind); sm.set(kind, s); }
        if (Math.max(0, Math.hypot(s.x - cx, s.z - cz) - s.r) < DETAIL_R) {
          let l = members.get(kind);
          if (!l) members.set(kind, l = []);
          l.push(key);
        }
      }
    }
    let sig = '';
    for (const kind of KINDS) {
      const l = members.get(kind);
      if (l) { l.sort(); sig += kind + ':' + l.join(' ') + '|'; }
    }
    if (sig === pool.sig) return; // membership unchanged: zero work this tick
    pool.sig = sig;
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    for (const kind of KINDS) {
      const keys = members.get(kind) || [];
      let total = 0;
      for (const k of keys) total += (kit.cache.get(k)[kind] || []).length;
      let rec = pool.byKind.get(kind);
      if (!rec || rec.cap < total) { // grow: replace buffers (shared geos/mats survive)
        if (rec) { pool.group.remove(rec.mesh); rec.mesh.dispose(); }
        const cap = Math.max(total, 1);
        const mesh = new THREE.InstancedMesh(G[kind], kind === 'lantern' ? decorLanMat(THREE) : decorMat(THREE), cap);
        mesh.name = 'osm-decor-' + kind;
        mesh.castShadow = false; mesh.receiveShadow = false;
        mesh.userData.noCast = true;
        mesh.userData.shared = true; // module-cached geometry must survive tile unload
        mesh.userData.decor = true;
        mesh.userData.detail = true; // street dressing (N06/tooling parity)
        pool.byKind.set(kind, rec = { mesh, cap });
        pool.group.add(mesh);
      }
      let i = 0;
      for (const k of keys) {
        const arr = kit.cache.get(k)[kind];
        for (const r of arr) { // [x, y, z, yaw, scale, color|null] — baked offline, 2 decimals
          dummy.position.set(r[0], r[1], r[2]);
          dummy.rotation.set(0, r[3], 0);
          dummy.scale.setScalar(r[4]);
          dummy.updateMatrix();
          rec.mesh.setMatrixAt(i, dummy.matrix);
          rec.mesh.setColorAt(i, col.setHex(r[5] === null || r[5] === undefined ? 0xffffff : r[5]));
          i++;
        }
      }
      rec.mesh.count = total;
      rec.mesh.visible = total > 0;
      rec.mesh.instanceMatrix.needsUpdate = true;
      if (rec.mesh.instanceColor) rec.mesh.instanceColor.needsUpdate = true;
      if (rec.mesh.computeBoundingSphere) rec.mesh.computeBoundingSphere(); // r170 frustum cull is instance-aware
    }
  };
  kit.poolGroup = pool.group;
  kit.tile = (three, m, data, key) => { // N04: pool delivers meshes; tile group gets none
    try {
      if (key == null) return [];
      if (!kit.cache.has(key)) kit.ensure(key); // miss: fetch now, defer() marks built
      else kit.built.add(key);
    } catch (e) { /* a broken tile must not break the city */ }
    return [];
  };
  kit.defer = (key, cb) => { // index.js: mark built when a tile's data arrives late
    if (key == null) return;
    kit.ensure(key).then((cell) => {
      if (!cell || kit.built.has(key)) return;
      kit.built.add(key);
      try { if (cb) cb([]); } catch (e) { /* never break the city */ }
    });
  };
  kit.release = (key) => { // tile unload: allow rebuild on reload (cache + geos stay shared)
    if (key != null) kit.built.delete(key);
  };
  return kit;
}