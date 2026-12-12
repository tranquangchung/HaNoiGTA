// pc18.js — PC18 (WAVE 18 OLD QUARTER): deep-alley yard decor.
//   Narrow alleys between tube houses get a small yard / mouth dressed with
//   AIRBORNE laundry lines strung overhead (walkable under — no collider) plus
//   GROUND props parked OFF the walkable corridor: motorbike, water tank, altar,
//   planter. Anchors baked offline (gen_pc18.mjs, recipe in claim dir) from the
//   t_*.json tile roads: every ground prop sits only where roadClear >= its
//   footprint + margin and out of every building, so the alley passage stays clear
//   BY CONSTRUCTION (the offline walk test re-verifies passability). Eight alley
//   clusters -> eight registerPhoCo modules; registry owns streaming (400/550 m
//   hysteresis), collider removal and disposal. Per-module draw budget: 5
//   (laundry + 4 ground kinds, <= 6). Vertex-colour baking + ONE shared
//   MeshStandardMaterial, same recipe as hf02_trade_props.js / pc08.js (accepted)
//   — no atlas cells burned. Altars are abstract objects (incense + offerings),
//   NO deity figure / real people; alleys are invented geometry off real tile roads.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerPhoCo } from './index.js';

// woods + neutrals
const WOOD2 = 0x6b4a2f, WOOD3 = 0xa58252, ROPE = 0x6b5a3c;
const BLACK = 0x23262a, TIRE = 0x1a1a1a, STEEL = 0xc0c4c8, SCOOT = 0x2f3338;
// water tank (blue plastic)
const TANK = 0x2e6da4, TANK2 = 0x1f4e79;
// altar (red cloth, gold burner, offerings)
const RED = 0xc0392b, GOLD = 0xd9a520, WHT = 0xe8e2d2, YEL = 0xf0b429;
// laundry cloths + planter foliage
const PINK = 0xd98aa8, TEAL = 0x2a8f8a, BLU = 0x2f6ea5, CLOTH = 0x2a6f77;
const GRN = 0x27ae60, GRN2 = 0x2ecc71, GRN3 = 0x1e8449, TERRA = 0xb5623a, TERRA2 = 0xa5522f, SOIL = 0x3a2a1a;

// collider AABB half-extents [x, z] + height per GROUND kind. laundry is AIRBORNE
// (rope strung overhead, walkable under) and deliberately absent from SOLID -> it
// gets NO collider (the build() loop guards on SOLID[kind]).
const SOLID = { motorbike: [0.60, 0.60], watertank: [0.45, 0.45], altar: [0.42, 0.34], planter: [0.34, 0.34] };
const SOLID_H = { motorbike: 1.00, watertank: 1.25, altar: 1.10, planter: 0.80 };

// one alley cluster per module: area circle covers ALL that cluster's items + 25 m;
// draws = distinct kinds present (5: laundry + motorbike + planter + watertank + altar)
const GROUPS = [
  { id: 'PC18-C0', slug: 'alley-0', area: { x: -525.6, z: -312.3, r: 219 }, draws: 5 },
  { id: 'PC18-C1', slug: 'alley-1', area: { x: -72.4, z: -603.5, r: 240.7 }, draws: 5 },
  { id: 'PC18-C2', slug: 'alley-2', area: { x: -341.9, z: -1142.4, r: 270.3 }, draws: 5 },
  { id: 'PC18-C3', slug: 'alley-3', area: { x: -486.6, z: -1026.3, r: 150.9 }, draws: 5 },
  { id: 'PC18-C4', slug: 'alley-4', area: { x: -644.1, z: -768.2, r: 117.2 }, draws: 5 },
  { id: 'PC18-C5', slug: 'alley-5', area: { x: -761.1, z: -226.6, r: 158.9 }, draws: 5 },
  { id: 'PC18-C6', slug: 'alley-6', area: { x: -121.2, z: -979.7, r: 147.7 }, draws: 5 },
  { id: 'PC18-C7', slug: 'alley-7', area: { x: 162.4, z: -596.6, r: 71.3 }, draws: 5 },
];

let MAT = null;
function phoCoMat(THREE) { // shared vertex-colour material (the "one atlas")
  return MAT || (MAT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
  }));
}

// geometry builders — one fn per kind, built per module (registry disposes handle.geos)
function makeBuilders(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const S = (r, seg, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).translate(x, y, z);
  const WHL = (r, w, x, y, z) => new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, y, z); // wheel: axle along Z, rolls along X
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const CLOTH_COLS = [PINK, CLOTH, RED, WHT, BLU, TEAL];

  const laundry = () => { // rope strung ALONG local X (yaw maps it across the alley);
    const p = [];        // cloths hang -Y so the bottom clears head height (walkable under).
    p.push(t(B(2.2, 0.035, 0.035, 0, 0, 0), ROPE));          // rope line (stretched by instance sx)
    const CW = [0.34, 0.42, 0.30, 0.46, 0.36];               // cloth widths
    const CH = [0.42, 0.36, 0.46, 0.38, 0.44];               // hang <=0.46 -> cloth bottom >= -0.50
    const xs = [-0.82, -0.44, -0.02, 0.40, 0.80];            // hang points along the rope
    for (let i = 0; i < xs.length; i++) {
      const w = CW[i % CW.length], h = CH[i % CH.length], c = CLOTH_COLS[(i * 2 + 1) % CLOTH_COLS.length];
      p.push(t(B(w, h, 0.02, xs[i], -0.04 - h / 2, 0), c));   // cloth hangs from the rope
      p.push(t(B(0.028, 0.05, 0.028, xs[i] - w / 2 + 0.03, -0.02, 0.015), WOOD2)); // pegs
      p.push(t(B(0.028, 0.05, 0.028, xs[i] + w / 2 - 0.03, -0.02, 0.015), WOOD2));
    }
    return m(p);
  };

  const motorbike = () => { // parked scooter, runs along local X (front +X)
    const p = [];
    p.push(t(WHL(0.17, 0.07, -0.40, 0.17, 0), TIRE));        // rear wheel + hub
    p.push(t(WHL(0.055, 0.075, -0.40, 0.17, 0), STEEL));
    p.push(t(WHL(0.17, 0.07, 0.42, 0.17, 0), TIRE));         // front wheel + hub
    p.push(t(WHL(0.055, 0.075, 0.42, 0.17, 0), STEEL));
    p.push(t(B(0.80, 0.09, 0.13, 0.01, 0.40, 0), STEEL));    // frame rail
    p.push(t(B(0.44, 0.26, 0.30, 0.04, 0.52, 0), SCOOT));    // body panel
    p.push(t(B(0.22, 0.18, 0.26, -0.22, 0.56, 0), SCOOT));   // rear cowl
    p.push(t(B(0.36, 0.07, 0.26, -0.10, 0.64, 0), BLACK));   // seat
    p.push(t(B(0.05, 0.44, 0.05, 0.44, 0.42, 0), STEEL));    // front fork
    p.push(t(B(0.05, 0.05, 0.54, 0.44, 0.66, 0), STEEL));    // handlebar (across Z)
    p.push(t(B(0.07, 0.11, 0.07, 0.46, 0.73, 0), BLACK));    // headlamp
    p.push(t(B(0.40, 0.055, 0.055, -0.22, 0.24, 0.11), STEEL)); // exhaust
    return m(p);
  };

  const watertank = () => m([ // blue plastic tank on a stand (yard / wall-side)
    t(C(0.035, 0.035, 0.50, 6, -0.28, 0.25, -0.28), STEEL),  // stand legs
    t(C(0.035, 0.035, 0.50, 6, 0.28, 0.25, -0.28), STEEL),
    t(C(0.035, 0.035, 0.50, 6, -0.28, 0.25, 0.28), STEEL),
    t(C(0.035, 0.035, 0.50, 6, 0.28, 0.25, 0.28), STEEL),
    t(B(0.66, 0.05, 0.66, 0, 0.52, 0), WOOD2),               // platform
    t(C(0.40, 0.40, 0.60, 16, 0, 0.85, 0), TANK),            // tank body
    t(C(0.41, 0.41, 0.025, 16, 0, 0.70, 0), TANK2),          // rib band low
    t(C(0.41, 0.41, 0.025, 16, 0, 1.00, 0), TANK2),          // rib band high
    t(C(0.42, 0.42, 0.05, 16, 0, 1.17, 0), TANK2),           // lid rim
    t(C(0.09, 0.09, 0.06, 10, 0, 1.21, 0), BLACK),           // filler cap
  ]);

  const altar = () => m([ // small home altar — abstract (incense + offerings), NO figure
    t(B(0.72, 0.05, 0.46, 0, 0.78, 0), WOOD2),               // table top
    t(B(0.06, 0.78, 0.06, -0.30, 0.39, -0.18), WOOD3),       // legs
    t(B(0.06, 0.78, 0.06, 0.30, 0.39, -0.18), WOOD3),
    t(B(0.06, 0.78, 0.06, -0.30, 0.39, 0.18), WOOD3),
    t(B(0.06, 0.78, 0.06, 0.30, 0.39, 0.18), WOOD3),
    t(B(0.68, 0.02, 0.42, 0, 0.81, 0), RED),                 // red cloth runner
    t(B(0.68, 0.20, 0.02, 0, 0.71, 0.22), RED),              // cloth drape front
    t(B(0.68, 0.20, 0.02, 0, 0.71, -0.22), RED),             // cloth drape back
    t(C(0.075, 0.06, 0.09, 12, -0.18, 0.87, 0), GOLD),       // incense burner
    t(C(0.011, 0.011, 0.18, 5, -0.20, 1.00, 0.01), WOOD3),   // incense sticks
    t(C(0.011, 0.011, 0.18, 5, -0.16, 1.00, -0.01), WOOD3),
    t(C(0.095, 0.095, 0.02, 14, 0.16, 0.83, 0.02), WHT),     // offering plate
    t(S(0.045, 8, 0.14, 0.87, 0.0), YEL),                    // fruit offerings
    t(S(0.04, 8, 0.19, 0.86, 0.03), GRN),
    t(B(0.12, 0.16, 0.015, 0.0, 0.90, -0.17), GOLD),         // upright plaque (abstract)
    t(B(0.10, 0.02, 0.016, 0.0, 0.97, -0.17), RED),          // plaque trim
  ]);

  const planter = () => m([ // terracotta pot + green bush
    t(C(0.20, 0.15, 0.34, 14, 0, 0.17, 0), TERRA),           // pot (tapered)
    t(C(0.225, 0.215, 0.05, 14, 0, 0.34, 0), TERRA2),        // rim
    t(C(0.185, 0.185, 0.02, 14, 0, 0.355, 0), SOIL),         // soil
    t(S(0.23, 12, 0, 0.52, 0), GRN),                         // bush main
    t(S(0.16, 9, 0.13, 0.62, 0.05), GRN2),                   // bush highlight
    t(S(0.15, 9, -0.11, 0.60, -0.06), GRN3),                 // bush shadow
    t(S(0.12, 8, 0.02, 0.68, -0.10), GRN2),                  // top tuft
  ]);

  return { laundry, motorbike, watertank, altar, planter };
}

// makeMod — deferred-fill module factory. ONE InstancedMesh per kind, ONE shared
// material, draws hardcoded (the registry counts at build() time BEFORE the async
// fill). Same machinery as pc08.js (accepted): group.parent guard, frustumCulled=false,
// geos/cols handed to the registry for disposal + collider removal. PC18 differs from
// PC08 in exactly 3 ways: (1) items carry it.y (laundry AIRBORNE at 2.7-3.0 m, ground at
// 0.02); (2) laundry uses non-uniform sx so the rope spans the alley width (ground sy/sz
// stay uniform); (3) the collider loop guards on SOLID[kind] so laundry (absent from SOLID)
// gets NO collider -> the passage under it stays walkable.
function makeMod(g) {
  return {
    id: g.id, area: g.area,
    build(ctx) {
      const THREE = ctx.THREE;
      const builders = makeBuilders(THREE), mat = phoCoMat(THREE);
      const group = new THREE.Group(); group.name = 'phoco_' + g.id;
      const cols = [], geos = [];
      Promise.resolve(ctx.load('pho_co/PC18.json')).then((data) => {
        if (!group.parent) return; // unloaded before the fill resolved
        const items = (data.items || []).filter((i) => i.street === g.slug);
        const kinds = [];
        for (const it of items) if (kinds.indexOf(it.kind) < 0) kinds.push(it.kind);
        const dummy = new THREE.Object3D();
        for (const k of kinds) {
          const list = items.filter((i) => i.kind === k);
          const geo = builders[k](); geos.push(geo);
          const im = new THREE.InstancedMesh(geo, mat, list.length);
          im.name = 'phoco_' + g.id + '_' + k; im.frustumCulled = false;
          list.forEach((it, i) => {
            dummy.position.set(it.x, it.y != null ? it.y : 0.02, it.z); // (1) airborne laundry
            dummy.rotation.set(0, it.yaw, 0);
            const sc = Math.min(1.15, Math.max(0.9, it.scale || 1));   // (2) non-uniform sx
            dummy.scale.set(it.sx != null ? it.sx : sc, it.sy != null ? it.sy : sc, it.sz != null ? it.sz : sc);
            dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
          });
          im.instanceMatrix.needsUpdate = true; group.add(im);
          const s = SOLID[k];                                          // (3) laundry -> no collider
          if (s) for (const it of list) {
            const col = ctx.colliders.add([it.x - s[0], 0, it.z - s[1]], [it.x + s[0], SOLID_H[k], it.z + s[1]], null);
            if (col) cols.push(col);
          }
        }
      }).catch((e) => {
        const P = typeof window !== 'undefined' && window.__phoco;
        if (P && P.errors) P.errors.push(g.id + ': ' + String((e && e.message) || e).slice(0, 120));
      });
      return { group, cols, draws: g.draws, geos };
    },
  };
}

function registerAll() { for (const g of GROUPS) registerPhoCo(makeMod(g)); }

// CIRCULAR-IMPORT GUARD (PC01 CONTRACT Addendum A2). pc18.js does `import { registerPhoCo }
// from './index.js'`, and index.js imports pc18.js at the bottom marker block — a cycle.
// Since f990958b PC01's registry store is lazy (modStore()), top-level registerPhoCo() is
// TDZ-safe and the deferrals below are harmless but no longer needed; kept so this module
// still registers cleanly on trees pinned to the superseded d2b43bfc registry (eager MODS
// const -> TDZ at import -> main.js:241 silent fallback city).
try { registerAll(); } catch (e) { queueMicrotask(registerAll); }