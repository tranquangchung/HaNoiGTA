// pho_co/index.js — PC01 (WAVE 18): Old Quarter (Phố Cổ) registry + streaming.
// Every PC street-content module lives in pho_co/<id>.js with its data in
// assets/osm/pho_co/<ID>.json; each module self-registers via registerPhoCo().
// THIS registry is the ONE file the main index.js imports; later PC tasks add
// only their own `import './pcNN.js';` line at the bottom so patches never
// collide (BACKLOG WAVE 18 rule).
// Contract: content is built only while the player is within LOAD_R (400 m) of
// the module area and torn down on exit past UNLOAD_R (hysteresis); ONE shared
// texture atlas for all modules; instanced meshes; <= 6 draw calls per module;
// solid things get colliders — the module returns the collider items it added
// (colliders.add returns them) and the registry removes them on unload via the
// host's removeColliders (passed in ctx; no circular import).
// window.__phoco = live counters + test API (selfTest) for the fast no-draw test.

const LOAD_R = 400;   // m: build threshold (spec: "only while within 400 m")
const UNLOAD_R = 550; // m: tear-down threshold (150 m hysteresis, no edge flicker)
const BUDGET = 6;     // max draw calls per module (spec)

// TDZ-safe module store (2026-12-11, fp1/PC07 integration finding): the bottom
// `import './pcNN.js'` lines are HOISTED, so a PC module's body evaluates
// BEFORE this file's own const initializers. A module-scope `const MODS = []`
// would throw "Cannot access 'MODS' before initialization" for contract-style
// top-level registerPhoCo() — and main.js:241 swallows the failed osm import
// into a SILENT fallback city (console.warn only). A lazy globalThis store
// sidesteps the TDZ entirely; identity is stable for the page realm.
function modStore() {
  if (!globalThis.__phocoMods) globalThis.__phocoMods = [];
  return globalThis.__phocoMods;
}

/** Register a PC content module. mod = { id, area:{x,z,r}, build(ctx)->handle,
 *  handle = { group, cols:[colliderItems], draws?, geos?, tick?(t,x,z) } }.
 *  Safe to call from a PC module's top level (hoisted-import TDZ, see above). */
export function registerPhoCo(mod) {
  if (!mod || !mod.id || !mod.area || typeof mod.build !== 'function') {
    throw new Error('pho_co: bad module (need id, area, build)');
  }
  modStore().push(mod);
  const P = counters();
  if (P) P.mods = modStore().length;
}

function counters() {
  if (typeof window === 'undefined') return null;
  if (!window.__phoco) {
    window.__phoco = {
      mods: modStore().length, loaded: 0, unloaded: 0, builds: 0, draws: 0,
      maxDraws: 0, overBudget: [], errors: [], api: null,
    };
  }
  return window.__phoco;
}

/** Fetch+cache a pho_co data file (relative to assets/osm/, e.g. 'pho_co/PC02.json'). */
const DATA_CACHE = new Map();
export function loadPhoCoData(file) {
  if (!DATA_CACHE.has(file)) {
    DATA_CACHE.set(file, fetch('assets/osm/' + file).then((r) => r.json()));
  }
  return DATA_CACHE.get(file);
}

// ---- shared atlas: ONE 2048px canvas texture (8x8 cells of 256px = 64 cells)
// for all PCs. Bumped from 4x4/16 on 2026-12-11 (atlas coordination: PC02 wants
// 4 cells, PC06 wants 7, PC16/PC19 will want more text cells — 16 starved the
// wave). Same single texture + single shared material: cell count does NOT
// change draw calls. alloc() returning null remains the only per-module guard.
function makeAtlas(THREE, cell = 256, grid = 4) {
  const size = cell * grid;
  const cv = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  if (cv) { cv.width = size; cv.height = size; }
  const tex = cv ? new THREE.CanvasTexture(cv) : null;
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
  let used = 0;
  const api = {
    texture: tex,
    get used() { return used; },
    cells: grid * grid,
    /** alloc(drawFn) -> {u0,v0,u1,v1,i} cell rect for UV-mapping; null if full. */
    alloc(drawFn) {
      if (!cv || used >= grid * grid) return null;
      const i = used++;
      const cx = (i % grid) * cell, cy = Math.floor(i / grid) * cell;
      const g = cv.getContext('2d');
      g.save(); g.beginPath(); g.rect(cx, cy, cell, cell); g.clip();
      drawFn(g, cell, cx, cy);
      g.restore();
      tex.needsUpdate = true;
      const u0 = cx / size, v0 = 1 - (cy + cell) / size, u1 = (cx + cell) / size, v1 = 1 - cy / size;
      return { u0, v0, u1, v1, i };
    },
    /** shared material for atlas-UV'd geometry (vertexColors allowed). */
    material() {
      return new THREE.MeshStandardMaterial({
        map: tex, vertexColors: true, roughness: 0.9, metalness: 0,
      });
    },
  };
  return api;
}

function countMeshes(g) {
  let n = 0;
  g.traverse((o) => { if (o.isMesh || o.isInstancedMesh) n++; });
  return n;
}

/** init once from the host (src/world/osm/index.js): ctx = { THREE, colliders,
 *  isWater, groundY, removeColliders }. Returns { root, update, atlas, selfTest }. */
export function initPhoCo(ctx) {
  const { THREE, colliders, isWater, groundY, removeColliders } = ctx;
  const P = counters();
  const root = new THREE.Group();
  root.name = 'osm-pho-co';
  const atlas = makeAtlas(THREE, 256, 8); // 8x8 = 64 cells (2026-12-11 bump)
  const recs = modStore().map((m) => ({ mod: m, loaded: false, group: null, cols: [], geos: [], draws: 0, tick: null }));
  if (P) { P.mods = recs.length; P.api = null; }

  const distTo = (m, x, z) => Math.max(0, Math.hypot(x - m.area.x, z - m.area.z) - (m.area.r || 0));

  function build(r) {
    const c2 = {
      THREE, colliders, isWater, groundY, atlas,
      load: (f) => loadPhoCoData(f),
      id: r.mod.id,
    };
    const h = r.mod.build(c2) || {};
    if (!h.group) throw new Error('pho_co ' + r.mod.id + ': build() returned no group');
    root.add(h.group);
    r.loaded = true;
    r.group = h.group;
    r.cols = h.cols || [];
    r.geos = h.geos || [];
    r.tick = typeof h.tick === 'function' ? h.tick : null;
    r.draws = typeof h.draws === 'number' ? h.draws : countMeshes(h.group);
    if (P) {
      P.loaded++; P.builds++; P.draws += r.draws;
      if (r.draws > P.maxDraws) P.maxDraws = r.draws;
      if (r.draws > BUDGET) P.overBudget.push(r.mod.id + ':' + r.draws);
    }
  }

  function unload(r) {
    if (r.group) {
      root.remove(r.group);
      r.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    }
    for (const g of r.geos) { try { g.dispose(); } catch (e) { /* shared geo */ } }
    if (removeColliders && r.cols.length) removeColliders(colliders, r.cols);
    if (P) { P.loaded--; P.unloaded++; P.draws -= r.draws; }
    r.loaded = false;
    r.group = null; r.cols = []; r.geos = []; r.tick = null; r.draws = 0;
  }

  function update(x, z, t) {
    if (!P || typeof x !== 'number') return;
    try {
      for (const r of recs) {
        const d = distTo(r.mod, x, z);
        if (!r.loaded && d < LOAD_R) build(r);
        else if (r.loaded && d > UNLOAD_R) unload(r);
        else if (r.loaded && r.tick) r.tick(t, x, z);
      }
    } catch (e) {
      if (P.errors.length < 20) P.errors.push(String((e && e.message) || e).slice(0, 120));
    }
  }

  // test-only: stream a 1-box dummy in/out at (x,z) to prove the machinery
  function selfTest(x, z) {
    const dummy = {
      id: '__selftest', area: { x, z, r: 0 },
      build: (c) => {
        const g = new c.THREE.Group(); g.name = 'phoco-selftest';
        const im = new c.THREE.InstancedMesh(
          new c.THREE.BoxGeometry(1, 1, 1),
          new c.THREE.MeshStandardMaterial({ color: 0x886644 }), 1);
        im.setMatrixAt(0, new c.THREE.Matrix4().setPosition(x, 0.5, z));
        im.instanceMatrix.needsUpdate = true;
        g.add(im);
        const col = c.colliders.add([x - 0.5, 0, z - 0.5], [x + 0.5, 1, z + 0.5]);
        return { group: g, cols: [col], draws: 1, geos: [] };
      },
    };
    const r = { mod: dummy, loaded: false, group: null, cols: [], geos: [], draws: 0, tick: null };
    recs.push(r);
    if (P) P.mods = recs.length;
    update(x, z, 0);
    return { colId: r.cols[0] ? r.cols[0].id : -1, loaded: P ? P.loaded : -1, draws: r.draws };
  }

  const api = { root, update, atlas, selfTest, recs };
  if (P) P.api = api;
  return api;
}

// ---- PC task import lines (each task adds ONLY its own line here) ----
// These imports are HOISTED: your module body runs BEFORE this file's body.
// That is safe since 2026-12-11 (lazy modStore) — call registerPhoCo() at your
// top level; build() still only runs on stream entry (>=400 m away).
import './pc02.js'; // PC02 tube house facadesimport './pc02.js';
import './pc03.js';
import './pc04.js';
import './pc05.js';
import './pc06.js';
import './pc07.js';
import './pc08.js';
import './pc10.js';
import './pc11.js';
import './pc12.js';
import './pc13.js';
import './pc14.js';
import './pc15.js';
import './pc16.js';
import './pc17.js';
import './pc18.js';
import './pc19.js';
import './pc20.js';
import './pc21.js';
import './pc22.js';
import './pv07.js'; // PV07 WAVE 24 OQ-round-7: LED sign flicker + canvas awnings + fabric canopies
import './pq05.js'; // PQ05 (WAVE 19): night mode - lamp pools, Hang Ma lanterns, Ta Hien bulbs, neon flicker, shutters
import './gy21.js'; // GY21 (WAVE 73): Ta Hien night round 2 - crowd, moulded chairs, litter, neon glow panels (fp7)
import './pq06.js'; // PQ06 (WAVE 19): Hoan Kiem north edge — junction buildings, Bo Ho bus stop, kiosks, ice-cream queue
import './pq08.js'; // PQ08 WAVE 19 OQ-round-2: St Joseph cathedral forecourt — lemon tea + wayfinding plate
import './pq09.js'; // PQ09 dawn wet market + food alley (WAVE 19)
import './pr06.js'; // PR06 WAVE 20 Bach Ma front gate/red doors/incense smoke/steps (ported to int/v10)
import './pr07.js'; // PR07: Hang Ma lantern street (WAVE 20)
import '../px01_signs.js'; // PX01 WAVE27 real shop signboards: Hang Gai / Hang Bong / Hang Trong
import './at11.js'; // AT11 (WAVE 25): night food street Tống Duy Tân + Cấm Chỉ (tho21)
import './pq03.js'; // PQ03 (WAVE 19): pavement clutter (stools, gas, barrels, pots, covers, racks)
import './pr09.js';
import './pq13.js'; // PQ13 weather look: wet decals + puddles + rider raincoats + ped/vendor umbrellas
import './pq14.js'; // RL06 (WAVE 56): OQ street-servicing kit (bins, bags, collection corners, sweeper carts)
import './pl05.js';
import './rk02.js'; // RK02 (WAVE 57): Chua Mot Cot precinct tree grove — 50 OSM natural=tree nodes, 1 merged draw
import '../pl10_tourist_signs.js'; // PL10 WAVE32 landmark tourist signs x15 (brown, VN+EN)
import './rg07.js'; // RG07 (WAVE 54): Phố Huế bus-stop corridor — 5 real OSM stops, pole + route board, 2 draws/record
import './re04.js'; // RE04 WAVE52 Nguyen Van To - Hang Cot - Chan Cam: 2 kit temples (Phap Bao Tang real ring + Phu Ung authored ring) + 11 OSM trees + 2 signs = 3 draws
import './rm05.js'; // RM05 WAVE59 Hang Ma - Hang Thung: 3 kit temples at exact OSM rings missing from places (Hang Tre, Tho Nam, Vinh Tu) + 3 signs = 2 draws
import './qs01_corners.js'; // QS01 (WAVE 46) OQ-round-18: Hang Phen/Vai/Dieu corner shop signs + awnings (2 draws)
import './gk02.js'; // GK02 WAVE50 Hang Trong: 137 shop-front props (tranh + old books) + wood boards + 13 crossing 3-strand wire spans = 2 draws
import './gp04.js'; // GP04 (WAVE 65) Hang Quat: 59 OSM tube houses (floors from photos, 0/398 OSM levels) + 18 OSM shop signs + flags + wires = 4 draws
import './gp05_hang_bac.js'; // GP05 (WAVE 65) Hang Bac east corner: 21 real-name OSM shop signs + street-name board (2 draws)
import './gd04.js'; // GD04 (WAVE 66) Ta Hien beer street photo layer: stools/tables/figures/signs (6 draws)
import './rl07_critters.js'; // RL07 WAVE58 old-quarter birdcages on stands + pigeon flocks at the kerb
import './gx08.js'; // GX08 (WAVE 73) Luong Ngoc Quyen beer-street night: stool/table clusters + bulb strings + lanterns + invented-name signs + awnings = 3 draws
