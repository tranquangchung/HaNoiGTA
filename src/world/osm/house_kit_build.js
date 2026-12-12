// house_kit_build.js — I01 (BACKLOG WAVE 2): runtime house builder.
// Places house_kit templates on VACANT street-front lots per tile. Street
// identity comes from profiles.streetNameAt() at the lot anchor -> normName
// -> slug -> assets/osm/houses/<slug>.json weighted template mix. Templates
// build via house_kit/_index.js (module-cached); VARIANTS seeded variants per
// id so one template does not repeat identically down a street. Every lot is
// one InstancedMesh per template part, geometry+material module-cached and
// flagged userData.shared, so unloadTile's traverse-dispose frees the per-tile
// instance buffers while the caches survive. Colliders are added through the
// tile's tileCols wrapper -> removed with the tile. Streets without a mix
// (404) or with no loadable template get nothing; never throws (any failure
// degrades to "no kit houses for this tile").
// Local space contract (house_kit): origin = footprint centre, +Z = street
// front, ground y=0. So the lot centre sits depth/2 INWARD (away from road)
// from the anchor line and ry rotates local +Z to face the road.

import { mulberry32 } from '../../core/00_const.js';
import { buildTemplate, loadTemplate } from './house_kit/_index.js';
import { applyParts as wallFx } from './house_kit/wallfx.js';
import { normName, streetNameAt } from './profiles.js';
import { lotAllowed } from './zones.js'; // ZN00: rule veto for vacant-lot kit anchors
import { mergeTransformed } from './merge_geo.js'; // HF05: per-tile kit merge

const VARIANTS = 2;      // seeded size variants per template id
const STEP = 5.5;        // m between lot anchors along a road
const SETBACK = 2.4;     // m: anchor line beyond carriageway edge (sidewalk zone)
const CLEAR = 0.8;       // m: clearance a house rect must keep from obstacles
const MAX_LOTS = 700;    // per-tile cap (perf guard)
const BCELL = 16;        // m obstacle grid cell
const GAP = 0.3;         // m margin between placed house rects
const DEDUP = 5;         // m centre-cell dedup
const ID_RE = /^[a-z0-9_]{1,64}$/;

// TR03 common check: vehicular classes whose graph.json edges must block kit lots
// (same class set as perf_bench/tr02_audit.cjs); tile JSON roads are already in the
// grid via buildGrid's data.roads loop.
const CARR_CLS = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary',
  'tertiary_link', 'residential', 'service', 'living_street', 'unclassified', 'trunk',
  'trunk_link', 'track', 'pedestrian']);

const mixCache = new Map();   // slug  -> Promise<rawMix|null>
const resCache = new Map();   // slug  -> Promise<Array<[id, weight]>|null>
const varCache = new Map();   // 'id#v' -> Promise<{parts,w,d,h}|null>

// Z06 (facade repetition): kit colours are baked per template, so two adjacent
// lots drawing the same template id read as pixel clones. Reject an id already
// used by a neighbour within 16 m and reroll (existing 3-attempt loop). The
// local `placedIds` check is deterministic; RECENT is a cross-tile spatial hash
// (24 m cells) so a tile seam never clones either. World is static -> no prune.
const RECENT = new Map();     // 'gx:gz' -> [{x, z, id}]
const RCELL = 24;
function recentClash(x, z, id) {
  const gx = Math.floor(x / RCELL), gz = Math.floor(z / RCELL);
  for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) {
    const cell = RECENT.get(ix + ':' + iz);
    if (!cell) continue;
    for (const r of cell)
      if (r.id === id && (r.x - x) * (r.x - x) + (r.z - z) * (r.z - z) < 256) return true;
  }
  return false;
}
function recentAdd(x, z, id, tk) {
  const k = Math.floor(x / RCELL) + ':' + Math.floor(z / RCELL);
  let cell = RECENT.get(k); if (!cell) RECENT.set(k, cell = []);
  cell.push({ x, z, id, tk }); // [PU05] tag the tile key so unload can purge this tile's entries
}
// [PU05-fix2] RECENT accumulates in BUILD order ("World is static -> no prune" above
// was the nondeterminism: cold boot and a teleport round trip build the same tiles
// through different seam histories -> different Z06 reroll/skip outcomes). Purge on
// tile unload + the canonical-order rebuild episode in index.js make the kit history
// a pure function of the resident set, so both paths settle on identical colliders.
export function recentPruneAll() { RECENT.clear(); }
export function recentPruneKey(tk) {
  if (!tk) return;
  for (const [k, cell] of RECENT) {
    const keep = cell.filter((r) => r.tk !== tk);
    if (keep.length === cell.length) continue;
    if (keep.length) RECENT.set(k, keep); else RECENT.delete(k);
  }
}

export const stats = { tiles: 0, lots: 0, meshes: 0, colliders: 0 };
if (typeof window !== 'undefined') window.__houseKitStats = stats;

function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

// every street mix in one file (assets/osm/houses/_all.json, bundled from the
// per-street files): one fetch instead of one per street, and no 404s
let allMix = null;
function loadAllMix() {
  if (!allMix) allMix = fetch('assets/osm/houses/_all.json')
    .then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return allMix;
}
async function mixFor(slug) {
  const m = (await loadAllMix())[slug];
  return m && typeof m === 'object' ? m : null;
}

// mixes + templates loaded in parallel, so a tile build awaits no network
let readyP = null;
export function houseKitReady() {
  if (!readyP) readyP = loadAllMix().then((all) => {
    const ids = new Set();
    for (const s of Object.keys(all)) for (const id of Object.keys(all[s] || {})) if (ID_RE.test(id)) ids.add(id);
    return Promise.all([...ids].map((id) => loadTemplate(id).catch(() => null)));
  }).catch(() => null);
  return readyP;
}

// slug -> validated [[id, weight]] (loadable templates, weight > 0) or null
function mixResolved(slug) {
  let p = resCache.get(slug);
  if (!p) {
    p = (async () => {
      const raw = await mixFor(slug);
      if (!raw) return null;
      const out = [];
      for (const id of Object.keys(raw)) {
        const w = raw[id];
        if (!ID_RE.test(id) || !(w > 0)) continue;
        const m = await loadTemplate(id);
        if (m) out.push([id, w]);
      }
      return out.length ? out : null;
    })();
    resCache.set(slug, p);
  }
  return p;
}

// 'id#v' -> {parts:[{geo,mat,m}], w, d, h} (module-cached, one build each)
function variantFor(THREE, id, v) {
  const k = id + '#' + v;
  let p = varCache.get(k);
  if (!p) {
    p = (async () => {
      try {
        const seed = ((hash01(id) * 1e6) | 0) + v * 7919 + 13;
        const r = await buildTemplate(id, THREE, { seed });
        if (!r || !r.group) return null;
        const parts = [];
        r.group.traverse((o) => {
          if (!o.isMesh || !o.geometry || !o.material || Array.isArray(o.material)) return;
          o.updateMatrix();
          parts.push({ geo: o.geometry, mat: o.material, m: o.matrix.clone() });
        });
        if (!parts.length) return null;
        wallFx(parts, seed, THREE); // B01: side-wall FX before caching — varCache+bakeCache see final geo
        return { parts, w: r.width, d: r.depth, h: r.height };
      } catch (e) { return null; }
    })();
    varCache.set(k, p);
  }
  return p;
}

// ---------- I05 bake: variant parts -> ONE merged geometry ----------
// Bake folds each part's matrix into its vertices and its flat material colour
// into a colour attribute (kit templates already author vertex colours; parts
// without one — e.g. the _index.js synth path — get mat.color filled in), then
// concatenates position/normal/color. Result: one InstancedMesh per
// (id,variant) instead of one per part (~2.7x fewer kit draw calls).
// Module-cached like varCache; manual concat avoids a BufferGeometryUtils
// import so this file keeps working dependency-free under node smoke tests.
const bakeCache = new Map();   // 'id#v' -> Promise<{geo,w,d,h}|null>
let bakeMat = null;

// ---------- E05: night lights on kit-house windows ----------
// bakeMaterial is a module singleton that outlives layer dispose, while the
// osm layer hands out a NEW nightU object per build — so the shader reads the
// CURRENT uniform through a getter (setKitNightU) instead of capturing one.
let kitNightU = null;
export function setKitNightU(u) { kitNightU = u; }

// E05: warm window glow for vertex-coloured kit materials. Gate = glass/sign
// colours only, verified offline over EVERY literal colour of kit.js + all 52
// house_kit templates (gate_check.mjs): blue-dominant (b>=r+0.05, b>=g),
// mid-dark (0.20<=b<0.335 — the 0.335 cap keeps ground-floor glass 0.33 and
// drops md_tube_12 shutters 0.34), and r>=0.11 (drops the solar-panel blue
// 0.10; every real glass colour is >=0.12). GREEN_TRIM/shutters/TON/CONCRETE
// all fail; template sign palettes DO pass on purpose (lit shop signs).
export function applyWinLight(m) {
  if (!m || m.userData.winLight) return m;
  m.userData.winLight = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWinNight = { get value() { return kitNightU ? kitNightU.winNight.value : 0; } };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWinNight;')
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'float kitGlass = step(vColor.r + 0.05, vColor.b)',
        '  * (1.0 - step(0.335, vColor.b)) * step(0.20, vColor.b) * step(vColor.g, vColor.b)',
        '  * step(0.11, vColor.r);',
        'totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * kitGlass * uWinNight;',
      ].join('\n'));
  };
  m.customProgramCacheKey = () => 'osm-kit-winlight';
  return m;
}

// LE33: kit walls bake to vertex-colour-only geometry (the bake pass strips
// uv), so every facade reads as one flat monochrome slab at play distance —
// the scout SAI on ngo 74 pho thanh cong ("vat lieu be mat nha thieu chi
// tiet"). This pass adds ALU-only weathering inside the SAME shader: no
// texture fetches, no new parts/meshes -> draw calls unchanged. Metre-scale
// paint patches, vertical rain streaks per wall face, ground damp-rise and a
// fine grain that fades out past ~40 m so it never moire. World position +
// world normal only -> safe under the loader's ry rotation; no Math.random.
function applyWallDetail(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNor;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        'vWNor = normalize(mat3(modelMatrix) * objectNormal);',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vWPos;',
        'varying vec3 vWNor;',
        'float l33h(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.23); return fract(p.x * p.y); }',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec3 lwn = normalize(vWNor);',
        'float lwall = 1.0 - step(0.7, abs(lwn.y));',
        'vec3 ltan = normalize(cross(vec3(0.0, 1.0, 0.0), lwn) + vec3(0.0, 0.0, 1e-4));',
        'float lhc = dot(vWPos, ltan);',
        'float lpatch = (l33h(floor(vWPos.xz / 2.1) + vec2(floor(vWPos.y / 2.1) * 3.1, 7.7)) - 0.5) * 0.10;',
        'float lstreak = (l33h(vec2(floor(lhc * 1.6), 5.0)) - 0.5) * 0.09',
        '  * (0.35 + 0.65 * l33h(vec2(floor(lhc * 1.6), floor(vWPos.y * 0.35) + 9.0)));',
        'float ldamp = smoothstep(1.6, 0.0, vWPos.y) * 0.13;',
        'float lfade = 1.0 - smoothstep(18.0, 42.0, length(vViewPosition));',
        'float lgrain = (l33h(floor(vWPos.xz * 14.0) + floor(vWPos.y * 14.0)) - 0.5) * 0.05 * lfade;',
        'float lfx = 1.0 + lwall * (lpatch + lstreak + lgrain) - ldamp;',
        'diffuseColor.rgb *= max(lfx, 0.72);',
      ].join('\n'));
  };
  m.customProgramCacheKey = () => 'osm-kit-wallfx';
  return m;
}

function bakeMaterial(THREE) {
  if (!bakeMat) {
    bakeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
    });
    applyWinLight(bakeMat);
    applyWallDetail(bakeMat);
  }
  return bakeMat;
}
function bakeFor(THREE, id, v) {
  const k = id + '#' + v;
  let p = bakeCache.get(k);
  if (!p) {
    p = (async () => {
      try {
        const vr = await variantFor(THREE, id, v);
        if (!vr) return null;
        const geos = [];
        for (const part of vr.parts) {
          let g = part.geo.clone();
          if (g.index) g = g.toNonIndexed();
          g.applyMatrix4(part.m);
          for (const name of Object.keys(g.attributes)) {
            if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
          }
          if (!g.getAttribute('normal')) g.computeVertexNormals();
          if (!g.getAttribute('color')) {
            const c = (part.mat && part.mat.color) || { r: 1, g: 1, b: 1 };
            const n = g.getAttribute('position').count;
            const arr = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
            g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
          }
          geos.push(g);
        }
        let vc = 0;
        for (const g of geos) vc += g.getAttribute('position').count;
        const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3);
        let o = 0;
        for (const g of geos) {
          const pA = g.getAttribute('position'), n = pA.count;
          pos.set(pA.array.subarray(0, n * 3), o * 3);
          nor.set(g.getAttribute('normal').array.subarray(0, n * 3), o * 3);
          col.set(g.getAttribute('color').array.subarray(0, n * 3), o * 3);
          o += n;
        }
        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
        merged.computeBoundingSphere();
        return { geo: merged, w: vr.w, d: vr.d, h: vr.h };
      } catch (e) { return null; }
    })();
    bakeCache.set(k, p);
  }
  return p;
}

// ---------- per-tile obstacle grid (roads + rings), exact point queries ----
function buildGrid(data, lmRings, tileKey, graph) {
  const g = new Map();
  const key = (i, j) => i * 46337 + j;
  const put = (x0, z0, x1, z1, ob) => {
    const i0 = Math.floor(x0 / BCELL), i1 = Math.floor(x1 / BCELL);
    const j0 = Math.floor(z0 / BCELL), j1 = Math.floor(z1 / BCELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = key(i, j);
      let a = g.get(k); if (!a) g.set(k, a = []);
      a.push(ob);
    }
  };
  for (const r of data.roads || []) {
    const hw = (r.width || 5) / 2;
    const pts = r.pts || [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!a || !b) continue;
      const e = hw + CLEAR + 2;
      put(Math.min(a[0], b[0]) - e, Math.min(a[1], b[1]) - e,
          Math.max(a[0], b[0]) + e, Math.max(a[1], b[1]) + e,
          { t: 0, a, b, hw });
    }
  }
  // TR03 common check: graph.json carriageways keep kit houses off roads the tile
  // JSON does not carry (~36% of vehicular edges in the west half are graph-only,
  // mostly service). Only segments near this tile's 500 m box are ingested; the
  // house rect must keep CLEAR from the carriageway edge like any tile road.
  // PU04: bridge-flagged graph edges are ingested too. The Cầu Chương Dương deck
  // is one graph bridge edge ((279.3,-745.8)->(1366.5,-1209.8)) while the tile
  // JSON only carries unflagged service/primary fragments at the landings, so a
  // kit house anchored on tile road t_2_-3#12 landed ON the south approach deck
  // at ~(1336,-1202) and blocked the drivable south verge (test28 STUCK, full
  // throttle 2 s -> 0.17 m/s). The 2D keep-out matches the tile-road behaviour
  // above (buildGrid's data.roads loop already ingests tile bridge roads).
  if (graph) {
    const km = /^(-?\d+),(-?\d+)$/.exec(String(tileKey || ''));
    if (km) {
      const bx0 = +km[1] * 500, bx1 = bx0 + 500, bz0 = +km[2] * 500, bz1 = bz0 + 500;
      const nd = graph.nodes || [];
      for (const ge of graph.edges || []) {
        if (!CARR_CLS.has(ge.cls)) continue;
        const a = nd[ge.a], b = nd[ge.b];
        if (!a || !b) continue;
        const hw = (ge.w || 5) / 2, m = hw + CLEAR + 2;
        if (Math.min(a.x, b.x) - m > bx1 || Math.max(a.x, b.x) + m < bx0 ||
            Math.min(a.z, b.z) - m > bz1 || Math.max(a.z, b.z) + m < bz0) continue;
        put(Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m,
            Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m,
            { t: 0, a: [a.x, a.z], b: [b.x, b.z], hw });
      }
    }
  }
  const addRing = (ring) => {
    if (!ring || ring.length < 3) return;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of ring) {
      if (!p) continue;
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    if (x0 > x1) return;
    put(x0 - CLEAR - 2, z0 - CLEAR - 2, x1 + CLEAR + 2, z1 + CLEAR + 2, { t: 1, ring });
  };
  for (const w of data.water || []) addRing(w.ring);
  for (const gr of data.green || []) addRing(gr.ring);
  for (const lr of lmRings || []) addRing(lr);
  for (const b of data.buildings || []) addRing(b.ring);
  return g;
}

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function dSeg2(px, pz, a, b) {
  const ax = a[0], az = a[1], bx = b[0], bz = b[1];
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const ex = px - (ax + dx * t), ez = pz - (az + dz * t);
  return ex * ex + ez * ez;
}

function blocked(g, x, z) {
  const a = g.get(Math.floor(x / BCELL) * 46337 + Math.floor(z / BCELL));
  if (!a) return false;
  for (const ob of a) {
    if (ob.t === 0) {
      const r = ob.hw + CLEAR;
      if (dSeg2(x, z, ob.a, ob.b) < r * r) return true;
    } else {
      if (pip(x, z, ob.ring)) return true;
      const ring = ob.ring;
      for (let i = 0; i + 1 < ring.length; i++) {
        if (dSeg2(x, z, ring[i], ring[i + 1]) < CLEAR * CLEAR) return true;
      }
    }
  }
  return false;
}

// ---------- lot anchors along roads ----------------------------------------
// anchor = point on anchor line (hw + SETBACK from centreline), front facing
// the road. inward = away from road = the side the house body extends into.
function anchors(data) {
  const out = [];
  for (const r of data.roads || []) {
    if (r.bridge) continue;   // bridges/viaducts are not street frontage
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!a || !b) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 4) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const nx = -uz, nz = ux;
      const off = hw + SETBACK;
      const n = Math.floor(L / STEP);
      for (let s = 0; s <= n; s++) {
        const t = Math.min(s * STEP, L);
        const px = a[0] + ux * t, pz = a[1] + uz * t;
        for (const sg of [1, -1]) {
          const ix = nx * sg, iz = nz * sg;
          out.push({ x: px + ix * off, z: pz + iz * off, ix, iz, ry: Math.atan2(-ix, -iz) });
        }
      }
    }
  }
  return out;
}

// rotated rect helpers: local (lx,lz) -> world, three Y-rotation convention
function rectPts(cx, cz, w, d, ry, cs, sn) {
  const hw = w / 2, hd = d / 2;
  const loc = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
               [0, -hd], [hw, 0], [0, hd], [-hw, 0], [0, 0]];
  const out = [];
  for (const [lx, lz] of loc) out.push([cx + lx * cs + lz * sn, cz - lx * sn + lz * cs]);
  return out;
}

function rectAABB(cx, cz, w, d, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [px, pz] of rectPts(cx, cz, w, d, ry, cs, sn)) {
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
  }
  return [x0, z0, x1, z1];
}

// footprint corners in ring order (matches the rotation.y placement of the kit)
function rectCorners(cx, cz, w, d, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const lx = a * w / 2, lz = b * d / 2;
    return [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
  });
}

function rectFits(grid, placed, cx, cz, w, d, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (const [px, pz] of rectPts(cx, cz, w, d, ry, cs, sn)) {
    if (blocked(grid, px, pz)) return null;
  }
  const b = rectAABB(cx, cz, w, d, ry);
  for (const p of placed) {
    if (!(b[2] + GAP < p[0] || p[2] + GAP < b[0] || b[3] + GAP < p[1] || p[3] + GAP < b[1])) return null;
  }
  return b;
}

// ---------- main entry (called from index.js loadTile, awaited) ------------
export async function buildHouseKit(THREE, mats, data, tileCols, ctx) {
  try {
    if (!THREE || !data || typeof tileCols.add !== 'function') return null;
    ctx = ctx || {};
    const key = String(ctx.key || '');
    const cands = anchors(data).filter((c) => lotAllowed(c.x, c.z)); // ZN00: rule veto for vacant-lot kits
    if (!cands.length) return null;
    const grid = buildGrid(data, ctx.lmRings, key, ctx.graph);
    const placed = [];
    const placedIds = [];   // Z06: template id per placed rect (neighbour clash check)
    const lots = [];
    const seen = new Set();
    let skipped = 0;
    for (let ci = 0; ci < cands.length && lots.length < MAX_LOTS; ci++) {
      const c = cands[ci];
      // two-step: tight search first (exact own street on narrow roads), then a
      // wide one so boulevard anchors (hw+SETBACK can exceed 14 m) still find
      // their own centerline instead of silently getting no street at all
      const nm = streetNameAt(c.x, c.z, 14) || streetNameAt(c.x, c.z, 34);
      if (!nm) { skipped++; continue; }
      const slug = normName(nm).replace(/ +/g, '-');
      if (!slug) { skipped++; continue; }
      const mix = await mixResolved(slug);
      if (!mix) { skipped++; continue; }
      const rng = mulberry32((hash01(key + ':' + ci) * 4294967295) | 0);
      let pick = null;
      for (let att = 0; att < 3 && !pick; att++) {
        let tot = 0;
        for (const m of mix) tot += m[1];
        let roll = rng() * tot, id = mix[0][0];
        for (const m of mix) { roll -= m[1]; if (roll <= 0) { id = m[0]; break; } }
        const v = (rng() * VARIANTS) | 0;
        // Z06: reroll an id a neighbour within 16 m already uses. The two rng
        // draws above stay identical to base, so clash-free picks are unchanged.
        let clash = false;
        for (let pi = 0; pi < placed.length; pi++) {
          const p = placed[pi];
          if (placedIds[pi] === id &&
              !(c.x + 16 < p[0] || p[2] + 16 < c.x || c.z + 16 < p[1] || p[3] + 16 < c.z)) { clash = true; break; }
        }
        if (!clash) clash = recentClash(c.x, c.z, id);
        if (clash) continue;
        const vr = await variantFor(THREE, id, v);
        if (vr) pick = { id, v, vr }; else skipped++;
      }
      if (!pick) continue;
      const { vr } = pick;
      const cx = c.x + c.ix * (vr.d / 2), cz = c.z + c.iz * (vr.d / 2);
      const dk = Math.floor(cx / DEDUP) * 4096 + Math.floor(cz / DEDUP);
      if (seen.has(dk)) continue;
      const bb = rectFits(grid, placed, cx, cz, vr.w, vr.d, c.ry);
      if (!bb) { skipped++; continue; }
      seen.add(dk);
      placed.push(bb);
      placedIds.push(pick.id);          // Z06: neighbour clash check
      recentAdd(cx, cz, pick.id, key);  // Z06: cross-tile seam check ([PU05] tile-tagged)
      lots.push({ x: cx, z: cz, ry: c.ry, h: vr.h, id: pick.id, v: pick.v });
    }
    if (!lots.length) { stats.tiles++; return null; }
    // colliders (0.25 m inset like houses.js)
    const kitCols = []; // [PU05-fix2] report the added items so a rebuild episode can drop them surgically
    for (let i = 0; i < lots.length; i++) {
      const L = lots[i];
      const vr = await varCache.get(L.id + '#' + L.v);
      const b = rectAABB(L.x, L.z, vr.w, vr.d, L.ry);
      const it = tileCols.add([b[0] + 0.25, 0, b[1] + 0.25], [b[2] - 0.25, L.h, b[3] - 0.25],
        rectCorners(L.x, L.z, vr.w, vr.d, L.ry));
      if (it) kitCols.push(it);
      stats.colliders++;
    }
    // group by (id, variant); I05 bake = one InstancedMesh per group
    const byG = new Map();
    for (const L of lots) {
      const k = L.id + '#' + L.v;
      let g = byG.get(k); if (!g) byG.set(k, g = []);
      g.push(L);
    }
    // HF05: per-tile merge — bake every lot's transform into ONE geometry
    // (bakeFor cache stays module-shared) and draw the tile's kit as a single
    // count=1 InstancedMesh: 1 draw call (+1 shadow) instead of one per
    // (id,variant) group (census: 50-83 kit IMs on the densest tiles). The
    // count=1 IM keeps the i01_kit_test census contract (isInstancedMesh &&
    // userData.houseKit, instances > 0) and unloadTile's IM-dispose path.
    // Merged geometry is per-tile => NOT flagged shared: index.js pushes
    // kit.geos into rec.geos so unloadTile disposes it.
    const meshes = [];
    const geos = [];
    const M4 = new THREE.Matrix4();
    const parts = [];
    for (const [k, g] of byG) {
      const cut = k.lastIndexOf('#');
      const baked = await bakeFor(THREE, k.slice(0, cut), +k.slice(cut + 1));
      if (!baked) continue;
      for (const L of g) {
        M4.makeRotationY(L.ry);
        M4.setPosition(L.x, 0, L.z);
        parts.push({ geo: baked.geo, m: M4.clone(), colorHex: null });
      }
    }
    if (parts.length) {
      const merged = mergeTransformed(THREE, parts);
      const im = new THREE.InstancedMesh(merged, bakeMaterial(THREE), 1);
      M4.identity();
      im.setMatrixAt(0, M4);
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      im.userData.houseKit = true;
      if (typeof im.computeBoundingSphere === 'function') im.computeBoundingSphere();
      else im.frustumCulled = false;
      meshes.push(im);
      geos.push(merged);
    }
    stats.tiles++; stats.lots += lots.length; stats.meshes += meshes.length;
    return { meshes, geos, count: lots.length, skipped, lots, cols: kitCols };
  } catch (e) {
    return null;
  }
}