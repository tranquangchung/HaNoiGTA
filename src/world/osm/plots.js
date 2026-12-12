// plots.js — B02 runtime plot-fill builder (BACKLOG WAVE 4 / B02, loader owned by
// landmarks30c): JSON-placed yard / tree / alley_house fills for every plot in
// assets/osm/plots/b02_fills.json, instanced PER TILE inside the W-tile lifecycle
// (load AND dispose). Mirrors decor.js (I02): additive street-lot dressing, VISUAL
// ONLY (no colliders v1, no physics/mission/save/NPC), kit-template instancing.
// Schema: backlog_claims/B02/schema.md (FROZEN v1 — the loader must not drift).
//
// File shape (b02_fills.json):
//   { version, cap, generator,
//     plots: { P01: { cx, cz, area, w, h, street, band, ... } },   // metadata only
//     items: [ { id, plotId, kind, x, z, ...kind fields } ] }
// kinds (v1 frozen set) — x, z = world metres, IDENTICAL frame to assets/osm tile
// data; item origin = footprint centre; yaw rad [0,2pi), facing/normal = (sin yaw,
// cos yaw); there is NO per-item y (everything sits on the ground) and NO scale /
// color field (size + tint are kind-specific, below):
//   yard        { w, d, variant }            variant 0 screed / 1 tile / 2 gravel
//   tree        { r, h, variant }            variant species 0..3; NO yaw (radial)
//   alley_house { template, w, d, levels, yaw }  template in a house_kit family;
//                                             yaw REQUIRED (orients the facade)
// NOTE: the task shorthand "(x,y,z,yaw,scale,color)" is loose — the frozen schema
// carries kind-specific size fields (w/d, r/h, template/levels), not scale/color,
// and no y. This loader follows the frozen schema + the real merged data (probe-
// verified 2026-12-11: yard 2158 / tree 4113 / alley_house 1284 = 7555 items).
//
// Rendering: yard + tree are local low-poly primitives (module-cached, baked vertex
// colours, like decor geos) instanced with a per-item matrix — yard scales a unit
// pad to (w, ~0.1 m, d) and tints by variant via instanceColor; tree scales a unit
// trunk+canopy to (r, h, r) with the species colour baked per variant. alley_house
// resolves its geometry via house_kit/_index.js buildTemplate at NATURAL template
// size (house_kit_build.js convention — b02_check.cjs validated footprint, setback
// and clearance at generation time, so w/d/levels are generator metadata the loader
// does NOT rescale by; only template + yaw + x/z drive placement). Each distinct
// template is pre-resolved in preload() so tile() stays synchronous.
//
// Lifecycle: buildOsmCity does NOT await kit.preload(); when it completes, index.js
// adds meshes in place to already-loaded tiles (props-only pop-in, no teardown).
// Tiles built after ready read plots synchronously via the buildTileMeshes hook.
// buildTileMeshes adds one InstancedMesh per group per tile via mats.__plots.tile(...);
// unloadTile's InstancedMesh pass frees the per-tile instanceMatrix/instanceColor
// buffers. Geometries + material + resolved template parts are module-cached and
// flagged userData.shared so tile unload never disposes them. Missing / broken JSON
// or a bad item shape => skipped (never an exception, same rule as decor.js /
// house_kit_build.js). Map data (c) OpenStreetMap contributors, ODbL.

import { buildTemplate } from './house_kit/_index.js';
import { lotAllowed } from './zones.js'; // ZN00: rule veto for alley_house fills
import { hf03Blocked } from './hf03_schools.js'; // HF03: alley fills never stand in a school yard
import { mergeTransformed } from './merge_geo.js'; // HF05: per-tile plots merge
import { makeIdx, addTileRoads, ringOnRoad, rectPoly } from './road_clear_fix.js'; // TR02: alley-house road check (shared metric)

const TILE = 500;            // = index.js TILE; tile key "i,j" covers [i*TILE,(i+1)*TILE) x [j*TILE,(j+1)*TILE)
const ALLEY_RE = /^(oq_tube|fr_villa|kt_block|md_tube)_\d{2}$/; // house_kit families named in schema v1
const YARD_THICK = 0.1;      // m — yard pad top (sits just above road y=0.06, no z-fight)
const TREE_TOP = 2.3;        // unit trunk+canopy height; per-instance scaleY = h / TREE_TOP
const YARD_COL = [0xb9b2a2, 0xa8613a, 0x9a968a];              // variant 0 screed / 1 tile / 2 gravel
const TREE_COL = [0x4c8a3f, 0x3f7a35, 0x5a9447, 0x356b2e];    // species 0..3 canopy tints

// --- tiny geometry merge (no addon import; bakes a flat vertex colour per part) --
// decor.js pulls mergeGeometries from three/addons; plots.js keeps to a single
// relative import (house_kit/_index.js) so it stays loadable in the offline node
// harness. Parts are concatenated into ONE non-indexed, vertex-coloured geometry.
function mergeColored(THREE, parts) {
  let total = 0;
  const prep = parts.map((p) => {
    const g = p.geo && p.geo.index && p.geo.toNonIndexed ? p.geo.toNonIndexed() : p.geo;
    if (g && g.attributes && g.attributes.position) total += g.attributes.position.count;
    return { g, hex: p.hex };
  });
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const c = new THREE.Color();
  let o = 0;
  for (const { g, hex } of prep) {
    if (!g || !g.attributes || !g.attributes.position) continue;
    const at = g.attributes.position, an = g.attributes.normal, n = at.count;
    c.setHex(hex);
    for (let i = 0; i < n; i++) {
      const k = (o + i) * 3;
      pos[k] = at.getX(i); pos[k + 1] = at.getY(i); pos[k + 2] = at.getZ(i);
      if (an) { nrm[k] = an.getX(i); nrm[k + 1] = an.getY(i); nrm[k + 2] = an.getZ(i); }
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    o += n;
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (G.computeBoundingSphere) G.computeBoundingSphere();
  return G;
}

// --- yard / tree primitive geometry (low-poly, baked vertex colours; cached) -----
let GEO = null;
function geos(THREE) {
  if (GEO) return GEO;
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const I = (r, x = 0, y = 0, z = 0) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
  // Flat keys tree0..tree3 (== the placeItems bin group names 'tree'+variant) so tile()
  // resolves G[g] directly. yard: unit 1x1x1 box base at y=0, scaled per instance to
  // (w, YARD_THICK, d); white base vertex colour so the per-item instanceColor tint shows
  // pure. tree: thin trunk (y 0..1) + canopy icosahedron (r=1, centre y=1.3, spans 0.3..2.3);
  // per-instance scale (r, h/TREE_TOP, r) => canopy radius r, total height h, trunk visible
  // below the canopy; species colour baked per variant (no instanceColor).
  GEO = { yard: mergeColored(THREE, [{ geo: B(1, 1, 1, 0, 0.5, 0), hex: 0xffffff }]) };
  TREE_COL.forEach((canopy, i) => {
    GEO['tree' + i] = mergeColored(THREE, [
      { geo: C(0.04, 0.06, 1, 6, 0, 0.5, 0), hex: 0x6b4a2a },
      { geo: I(1, 0, 1.3, 0), hex: canopy },
    ]);
  });
  return GEO;
}

let MAT = null;
function plotMat(THREE) {
  return MAT || (MAT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness:0.02, side: THREE.DoubleSide,
  }));
}

// --- alley template resolution (async, cached; mirrors house_kit_build variantFor) --
// 'alley:<tpl>' -> [{ geo, mat, m }] | null. Module-cached so tile() stays sync and
// the resolved parts (geometry + material) survive tile unload like GEO/MAT do.
const alleyCache = new Map();
async function alleyParts(THREE, id) {
  const key = 'alley:' + id;
  if (alleyCache.has(key)) return alleyCache.get(key);
  let parts = null;
  try {
    const r = await buildTemplate(id, THREE, {});
    if (r && r.group && typeof r.group.traverse === 'function') {
      const list = [];
      r.group.traverse((o) => {
        if (o && o.isMesh && o.geometry && o.material && !Array.isArray(o.material))
          list.push({ geo: o.geometry, mat: o.material, m: o.matrix ? o.matrix.clone() : new THREE.Matrix4() });
      });
      if (list.length) parts = list;
    }
  } catch (e) { parts = null; }   // bad / missing template => that group renders nothing
  alleyCache.set(key, parts);
  return parts;
}

// --- resolve every item to a world matrix and bin it into its 500 m tile ----------
function varIdx(v, n) { const i = Math.abs(Math.trunc(+v)) % n; return Number.isFinite(i) ? i : 0; }
function placeItems(THREE, items, byTile, stats) {
  const dummy = new THREE.Object3D();
  for (const it of items) {
    if (!it || typeof it !== 'object') { stats.badshape++; continue; }
    const x = +it.x, z = +it.z;
    if (!(Number.isFinite(x) && Number.isFinite(z))) { stats.badshape++; continue; }
    if (hf03Blocked(x, z)) { stats.hf03++; continue; } // HF03: school-yard veto (yards come from hf03_schools.json)
    const kind = it.kind;
    let group, entry;
    if (kind === 'yard') {
      const w = +it.w, d = +it.d;
      if (!(w > 0 && d > 0)) { stats.badshape++; continue; }
      const yaw = Number.isFinite(+it.yaw) ? +it.yaw : 0;   // yaw optional for yard
      dummy.position.set(x, 0, z); dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(w, YARD_THICK, d); dummy.updateMatrix();
      group = 'yard';
      entry = { m: dummy.matrix.clone(), c: YARD_COL[varIdx(it.variant, YARD_COL.length)] };
    } else if (kind === 'tree') {
      const r = +it.r, h = +it.h;
      if (!(r > 0 && h > 0)) { stats.badshape++; continue; }
      dummy.position.set(x, 0, z); dummy.rotation.set(0, 0, 0);   // tree: NO yaw (radial, schema)
      dummy.scale.set(r, h / TREE_TOP, r); dummy.updateMatrix();
      group = 'tree' + varIdx(it.variant, TREE_COL.length);
      entry = { m: dummy.matrix.clone(), c: null };               // species colour baked in geometry
    } else if (kind === 'alley_house') {
      const tpl = it.template;
      if (typeof tpl !== 'string' || !ALLEY_RE.test(tpl)) { stats.badshape++; continue; }
      const yaw = +it.yaw;
      if (!Number.isFinite(yaw)) { stats.badshape++; continue; }  // yaw REQUIRED for alley_house
      if (!lotAllowed(x, z)) { stats.vetoed = (stats.vetoed || 0) + 1; continue; } // ZN00: rule veto for alley_house fills
      dummy.position.set(x, 0, z); dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix();             // natural template size (see header)
      group = 'alley:' + tpl;
      entry = { m: dummy.matrix.clone(), c: null, r: [x, z, yaw, +it.w, +it.d] }; // TR02: footprint rect for the road check (w/d NaN => check skipped)
    } else { stats.badshape++; continue; }                        // unknown kind
    const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    let cell = byTile.get(key);
    if (!cell) { cell = {}; byTile.set(key, cell); }
    const arr = cell[group] || (cell[group] = []);
    arr.push(entry);
    stats.items++;
  }
}

// --- kit: preload (async, once) + tile (sync, per 500 m tile) + release -----------
export function makePlotsKit(THREE) {
  const kit = {
    byTile: new Map(),  // "i,j" -> { group -> [{m, c}] }  group: 'yard' | 'tree0..3' | 'alley:<tpl>'
    ready: false,
    plotMeta: null,     // plot_list.json .plots (street/band metadata); optional, never blocks placement
    stats: { items: 0, plots: 0, badshape: 0, http404: 0, alley: 0, alleySkipped: 0, hf03: 0 },
    lastErr: null,      // first skip reason detail (test/debug aid)
  };
  kit.preload = async () => {
    try {
      const res = await fetch('assets/osm/plots/b02_fills.json');
      if (!res.ok) { kit.stats.http404++; if (!kit.lastErr) kit.lastErr = 'fills:HTTP' + res.status; return; }
      const data = await res.json();
      const items = data && Array.isArray(data.items) ? data.items : null;
      if (!items) { kit.stats.badshape++; if (!kit.lastErr) kit.lastErr = 'fills:badshape'; return; }
      kit.stats.plots = data.plots && typeof data.plots === 'object' ? Object.keys(data.plots).length : 0;
      placeItems(THREE, items, kit.byTile, kit.stats);
      // optional plot metadata (street / band) — guarded; placement never depends on it
      try {
        const pr = await fetch('assets/osm/plots/plot_list.json');
        if (pr.ok) { const pd = await pr.json(); if (pd && pd.plots) kit.plotMeta = pd.plots; }
      } catch (e) { /* metadata is optional */ }
      // pre-resolve every distinct alley template so tile() stays synchronous (decor
      // pre-caches geos in geos(); house_kit_build resolves templates ahead of build).
      const tpls = [];
      for (const cell of kit.byTile.values())
        for (const g of Object.keys(cell))
          if (g.slice(0, 6) === 'alley:') { const t = g.slice(6); if (tpls.indexOf(t) < 0) tpls.push(t); }
      await Promise.all(tpls.map(async (t) => {
        const parts = await alleyParts(THREE, t);
        if (parts) kit.stats.alley++; else kit.stats.alleySkipped++;
      }));
    } catch (e) { if (!kit.lastErr) kit.lastErr = String((e && e.message) || e); /* broken JSON => no plots, never throws */ }
    kit.ready = true;
  };
  kit.tile = (three, m, data, key, ctx) => {   // TR02: ctx carries roadSegs (graph index) + inLm for the alley-house road check
    const out = [];
    try {
      const cell = kit.byTile.get(key);
      if (!cell) return out;
      const G = geos(three), tmp = new three.Matrix4(), mp = [];
      // TR02: this tile's road index once (tile roads + global graph segs) for the alley-house check
      let roadIdxs = null;
      if (data && data.roads) {
        roadIdxs = [addTileRoads(makeIdx(), data.roads)];
        if (ctx && ctx.roadSegs) roadIdxs.push(ctx.roadSegs);
      } else if (ctx && ctx.roadSegs) roadIdxs = [ctx.roadSegs];
      for (const g of Object.keys(cell)) {
        const arr = cell[g];
        if (!arr || !arr.length) continue;
        if (g.slice(0, 6) === 'alley:') {
          const parts = alleyCache.get(g);
          if (!parts) continue;                       // template unresolved => skip this group
          if (roadIdxs) {                             // TR02: alley houses standing on a carriageway are skipped at the source
            const keep = arr.filter((e) => !e.r || !ringOnRoad(roadIdxs, rectPoly(e.r[0], e.r[1], e.r[3], e.r[4], e.r[2]), ctx && ctx.inLm).hit);
            if (keep.length !== arr.length) {
              kit.stats.alleyRoadSkip = (kit.stats.alleyRoadSkip || 0) + (arr.length - keep.length);
              arr.length = 0; for (const e of keep) arr.push(e);
              if (!arr.length) continue;
            }
          }
          for (const p of parts) {
            const im = new three.InstancedMesh(p.geo, p.mat, arr.length);
            im.name = 'osm-plots-alley';
            im.castShadow = false; im.receiveShadow = false;
            im.userData.noCast = true;
            im.userData.shared = true;                // module-cached template geo/mat survive tile unload
            im.userData.plots = true;
            im.userData.detail = true;                // street dressing: far tiles hide it like the rest
            for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, tmp.copy(arr[i].m).multiply(p.m));
            im.instanceMatrix.needsUpdate = true;
            if (im.computeBoundingSphere) im.computeBoundingSphere();
            out.push(im);
          }
        } else {
          // HF05: yard/tree groups bake into ONE per-tile merged mesh (was one
          // IM per group). All groups share plotMat and are all-c-set or
          // all-c-null, so mergeTransformed's color product matches the old
          // instanceColor rendering exactly. Merged geo is per-tile => NOT
          // shared: index.js's geos filter (built.geos) disposes it on unload.
          const geo = G[g];
          if (!geo) continue;
          for (let i = 0; i < arr.length; i++) {
            const c = arr[i].c;
            mp.push({ geo, m: arr[i].m, colorHex: (c === null || c === undefined) ? null : c });
          }
        }
      }
      if (mp.length) {
        const merged = mergeTransformed(three, mp);
        const im = new three.InstancedMesh(merged, plotMat(three), 1);
        im.name = 'osm-plots';
        im.castShadow = false; im.receiveShadow = false;
        im.userData.noCast = true;
        im.userData.plots = true;
        im.userData.detail = true;                    // far tiles hide it like before
        tmp.identity();
        im.setMatrixAt(0, tmp);
        im.instanceMatrix.needsUpdate = true;
        if (im.computeBoundingSphere) im.computeBoundingSphere();
        out.push(im);
      }
    } catch (e) { /* a broken tile must not break the city */ }
    return out;
  };
  kit.release = () => { /* per-tile instance buffers are disposed by unloadTile's
    InstancedMesh pass; geometries, material and resolved template parts are
    module-cached and shared */ };
  return kit;
}