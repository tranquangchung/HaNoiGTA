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
import { streetNames, streetLines, normName, profileAt, hexOf } from './profiles.js';
import { registerGlobe } from './night.js';

const TILE = 500;   // = index.js TILE; tile key "i,j" covers [i*TILE,(i+1)*TILE) x [j*TILE,(j+1)*TILE)
const STEP = 15;    // max chord length (m) — decor_check.cjs resamples identically
const KINDS = ['stool', 'table', 'lantern', 'sign', 'plant', 'scooter', 'crate', 'menu_board', 'busstop'];
const AIR = { lantern: 1, sign: 1 };                 // the only kinds whose y may be > 0
const TINT = { stool: 1, scooter: 1, lantern: 1, sign: 1 }; // kinds item.color tints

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
    // bus stop shelter (R08): length 3.0 m along local z (street-parallel via default yaw),
    // depth 1.2 m along local x, ~2.3 m tall; back panel at -x, bench + route sign at +x.
    busstop: m([t(B(0.08, 2.2, 0.08, -0.5, 1.1, 1.4), 0x3a3d42), t(B(0.08, 2.2, 0.08, -0.5, 1.1, -1.4), 0x3a3d42),
      t(B(1.3, 0.06, 3.0, 0, 2.26), 0x2f6ea5), t(B(1.34, 0.1, 3.04, 0, 2.19), 0xe8e4da),
      t(B(0.04, 1.5, 2.8, -0.6, 1.0), 0xcfd8de),
      t(B(0.42, 0.05, 2.0, 0.28, 0.45), 0x8a6a3c), t(B(0.36, 0.42, 0.06, 0.28, 0.21, 0.8), 0x3a3d42),
      t(B(0.36, 0.42, 0.06, 0.28, 0.21, -0.8), 0x3a3d42),
      t(C(0.02, 0.02, 1.6, 4, 0.5, 0.8, 1.15), 0x3a3d42), t(B(0.3, 0.44, 0.04, 0.5, 1.75, 1.15), 0xf2ede0),
      t(B(0.26, 0.1, 0.05, 0.5, 1.86, 1.15), 0x2f6ea5)]),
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
    const rw = (profileAt(mx, mz) || {}).roadWidth || 7; // merged profile at segment middle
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
export function makeDecorKit(THREE) {
  const kit = {
    cache: new Map(), // "i,j" -> baked cell | null
    inflight: new Map(), // "i,j" -> Promise<cell|null>
    built: new Set(), // keys whose meshes were delivered to a group
    ready: false,
    placed: [], // kept for test/debug compatibility; empty under prebake (bake report lists slugs)
    stats: { streets: 0, items: 0, skipped: 0, http404: 0, badshape: 0, nosegs: 0, tiles: 0, fetched: 0, misses: 0 },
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
        if (d && d.kinds && typeof d.kinds === 'object') { cell = d.kinds; kit.stats.tiles++; }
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
  const buildFor = (three, key) => { // cached cell -> one InstancedMesh per kind
    const out = [];
    const cell = kit.cache.get(key);
    if (!cell) return out;
    const dummy = new three.Object3D();
    const G = geos(three), col = new three.Color();
    for (const kind of KINDS) {
      const arr = cell[kind];
      if (!arr || !arr.length) continue;
      const im = new three.InstancedMesh(G[kind], kind === 'lantern' ? decorLanMat(three) : decorMat(three), arr.length);
      im.name = 'osm-decor-' + kind;
      im.castShadow = false; im.receiveShadow = false;
      im.userData.noCast = true;
      im.userData.shared = true; // module-cached geometry must survive tile unload
      im.userData.decor = true;
      im.userData.detail = true; // street dressing: far tiles hide it like the rest (streamTo near loop)
      for (let i = 0; i < arr.length; i++) {
        const r = arr[i]; // [x, y, z, yaw, scale, color|null] — baked offline, 2 decimals
        dummy.position.set(r[0], r[1], r[2]);
        dummy.rotation.set(0, r[3], 0);
        dummy.scale.setScalar(r[4]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        im.setColorAt(i, col.setHex(r[5] === null || r[5] === undefined ? 0xffffff : r[5]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (im.computeBoundingSphere) im.computeBoundingSphere(); // r170 frustum cull is instance-aware
      out.push(im);
    }
    return out;
  };
  kit.tile = (three, m, data, key) => {
    const out = [];
    try {
      if (key == null) return out;
      if (!kit.cache.has(key)) { kit.ensure(key); return out; } // miss: fetch now, defer() delivers
      kit.built.add(key);
      return buildFor(three, key);
    } catch (e) { /* a broken tile must not break the city */ }
    return out;
  };
  kit.defer = (key, cb) => { // index.js: push meshes into a tile loaded before its data arrived
    if (key == null) return;
    kit.ensure(key).then((cell) => {
      if (!cell || kit.built.has(key)) return;
      kit.built.add(key);
      try { cb(buildFor(THREE, key)); } catch (e) { /* never break the city */ }
    });
  };
  kit.release = (key) => { // tile unload: allow rebuild on reload (cache + geos stay shared)
    if (key != null) kit.built.delete(key);
  };
  return kit;
}