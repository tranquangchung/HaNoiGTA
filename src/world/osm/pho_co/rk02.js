// rk02.js — RK02 (WAVE 57): Chua Mot Cot precinct tree grove, matched to OSM.
// Data: assets/osm/pho_co/RK02.json — 50 natural=tree nodes from the live OSM
// bbox 21.0338,105.8300,21.0378,105.8360 (maps.mail.ru interpreter, 2026-12-12):
//   49 inside the temple precinct (the OSM "Diện tích Chùa Một Cột" park that
//   PU08's 12 authored ring trees do NOT cover) + 1 street tree west of the
//   Ho Chi Minh Museum. Trees <4.0 m from a PU08 ring tree are dropped at gen
//   time (the named "Cây bồ đề" at local (8.4,-18.7) is one of them — 2.1 m
//   from PU08's (8,-16.6); reported in done.txt, not double-trunked).
// The named "Cây bồ đề" (Ficus religiosa) kept here gets a wide flat crown.
// Runtime filter: onCarriageway() skips any trunk on a carriageway (TR01 rule,
// live-grid hw is stricter than offline decode -> placed count may be < 50).
// Scope notes (OSM-checked, see done.txt): the HCM bronze statue OSM node is
// INSIDE the sealed PT02 shell footprint (interior = RO, QK03) — not built;
// no OSM gate exists within ~110 m of either site; the OSM pond (22x22.5 m)
// already matches PU08's 24x24 m lotus pond.
// Draws: 1 (all trunks + crowns merged, vertex-coloured). No colliders (grove
// must stay walkable). Schema: trees: [x, z, named, trunkH, crownR, greenIdx].
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { onCarriageway } from '../trunk_guard.js';

const AREA = { x: -2013.6, z: -767.1, r: 105 }; // midpoint temple<->museum
const TRUNK_COLS = [[0.353, 0.275, 0.196], [0.290, 0.227, 0.157]];
const LEAF_COLS = [
  [0.184, 0.365, 0.165], // 0 deep green
  [0.247, 0.478, 0.200], // 1 mid green
  [0.333, 0.573, 0.235], // 2 light green
  [0.290, 0.522, 0.220], // 3 bo-de (yellower, wide crown)
];
const DBG = (typeof window !== 'undefined')
  ? (window.__rk02 = { state: 'init', errors: [], counts: null, draws: 1 })
  : null;

function paint(g, THREE, col) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { arr[v * 3] = col[0]; arr[v * 3 + 1] = col[1]; arr[v * 3 + 2] = col[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function build(ctx) {
  const { THREE } = ctx;
  const group = new THREE.Group();
  group.name = 'rk02-grove';
  const cols = []; // no colliders: a grove must not block the precinct
  const geos = [];
  const gy = (x, z) => (typeof ctx.groundY === 'function') ? ctx.groundY(x, z) : 0;

  ctx.load('pho_co/RK02.json').then((D) => {
    if (!group.parent) return; // unloaded before data landed — drop everything
    try {
      const parts = [];
      let placed = 0, skipped = 0;
      for (const t of (D.trees || [])) {
        const [x, z, named, th, cr, gi] = t;
        if (onCarriageway(x, z)) { skipped++; continue; } // TR01 rule
        const y0 = gy(x, z);
        // trunk: tapered 5-sided cylinder
        const tg = new THREE.CylinderGeometry(cr * 0.07 + 0.07, cr * 0.11 + 0.10, th, 5, 1);
        tg.translate(x, y0 + th / 2, z);
        parts.push(paint(tg, THREE, TRUNK_COLS[placed % TRUNK_COLS.length]));
        // crown: generic = round-ish sphere; bo-de = wide flat spread
        const cg = new THREE.SphereGeometry(cr, named ? 7 : 6, 4);
        cg.scale(named ? 1.18 : 1.0, named ? 0.62 : 0.88, named ? 1.18 : 1.0);
        cg.translate(x, y0 + th + cr * (named ? 0.42 : 0.62), z);
        parts.push(paint(cg, THREE, LEAF_COLS[gi % LEAF_COLS.length]));
        placed++;
      }
      if (parts.length) {
        const mg = mergeGeometries(parts);
        parts.forEach((g) => g.dispose());
        geos.push(mg);
        const mesh = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.95, metalness: 0,
        }));
        mesh.name = 'rk02-trees';
        group.add(mesh);
      }
      if (DBG) DBG.counts = { trees: placed, skipped };
      if (DBG) DBG.state = 'built';
    } catch (e) {
      if (DBG) { DBG.errors.push(String((e && e.message) || e)); DBG.state = 'error'; }
    }
  }).catch((e) => {
    if (DBG) { DBG.errors.push('load:' + String((e && e.message) || e)); DBG.state = 'error'; }
  });

  return { group, cols, draws: 1, geos, tick: null };
}

// Deferred registration (TDZ trap, see pc06/pc15/pc05 headers).
const MOD = { id: 'RK02', area: AREA, build };
if (typeof queueMicrotask === 'function') queueMicrotask(() => { try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg:' + e.message); } });
else if (typeof setTimeout === 'function') setTimeout(() => { try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg:' + e.message); } }, 0);