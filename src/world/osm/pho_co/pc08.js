// pc08.js — PC08 (WAVE 18 OLD QUARTER): trade props for three OQ streets.
//   Phố Hàng Bạc  silver shops      -> silver_cabinet (tall glass display case)
//   Phố Hàng Bồ   sewing trims      -> spool_rack (thread-spool rack) + sewing_table
//   Phố Hàng Gai  silk + tailors    -> mannequin (dress form) + sewing_table
// Sewing tables serve BOTH Hàng Bồ (trim shops) and Hàng Gai (tailors).
// Registry contract: backlog_claims/PC01/CONTRACT.md. One registerPhoCo call per
// street group (3 modules), registry owns streaming (400/550 m hysteresis),
// colliders removal and disposal. Anchors baked offline into PC08.json (recipe in
// claim dir); this module only instances. Per-module draw budget: bac 1, bo 2,
// gai 2 (<= 6). Vertex-colour baking + ONE shared MeshStandardMaterial, same
// recipe as hf02_trade_props.js (HF02 accepted) — no atlas cells burned; the
// shared material IS the shared-atlas equivalent (per-instance tint would wash
// the metals/threads). All shop names invented; no real people/brands.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerPhoCo } from './index.js';

// woods
const WOOD = 0x8a6a3c, WOOD2 = 0x6b4a2f, WOOD3 = 0xa58252;
// silvers (Hàng Bạc)
const SILVER = 0xd9dee3, SILVER2 = 0xb9c0c8, GOLD = 0xd9a520, GLASS = 0xa8bcc4;
// sewing trims (Hàng Bồ) — thread palette
const RED = 0xc0392b, YEL = 0xf0b429, GRN = 0x27ae60, BLU = 0x2f6ea5, PINK = 0xd98aa8, TEAL = 0x2a8f8a, WHT = 0xe8e2d2;
// tailors (Hàng Gai)
const BLACK = 0x23262a, STEEL = 0xc0c4c8, MUSLIN = 0xd8cbb2, DRAPE = 0x8e2f2a, CLOTH = 0x2a6f77;

// collider AABB half-extents [x, z] + height per kind (all four kinds are solids)
const SOLID = { silver_cabinet: [0.50, 0.26], spool_rack: [0.46, 0.22], sewing_table: [0.56, 0.34], mannequin: [0.20, 0.20] };
const SOLID_H = { silver_cabinet: 1.85, spool_rack: 1.50, sewing_table: 1.10, mannequin: 1.66 };

// one street group per module: area circle covers ALL that street's items + 25 m margin;
// draws = expected InstancedMesh count (kinds present on that street)
const GROUPS = [
  { id: 'PC08-BAC', slug: 'hang-bac', area: { x: -21.8, z: -570.5, r: 176 }, draws: 1 },
  { id: 'PC08-BO', slug: 'hang-bo', area: { x: -328.0, z: -568.4, r: 160 }, draws: 2 },
  { id: 'PC08-GAI', slug: 'hang-gai', area: { x: -234.6, z: -336.3, r: 148 }, draws: 2 },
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
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const THREADS = [RED, YEL, GRN, BLU, PINK, TEAL, WHT];

  const silver_cabinet = () => m([ // tall silver display case, front faces +z
    t(B(0.05, 1.85, 0.42, -0.435, 0.925, 0), WOOD2),           // sides
    t(B(0.05, 1.85, 0.42, 0.435, 0.925, 0), WOOD2),
    t(B(0.92, 0.06, 0.44, 0, 1.82, 0), WOOD),                  // crown
    t(B(0.92, 0.05, 0.42, 0, 0.10, 0), WOOD),                  // plinth
    t(B(0.82, 1.62, 0.03, 0, 0.96, -0.19), WOOD3),             // back
    t(B(0.80, 0.26, 0.36, 0, 0.28, 0.02), WOOD3),              // drawer box
    t(B(0.10, 0.03, 0.03, 0, 0.28, 0.21), GOLD),               // drawer pull
    t(B(0.82, 0.03, 0.36, 0, 0.76, 0.02), WOOD),               // shelves
    t(B(0.82, 0.03, 0.36, 0, 1.30, 0.02), WOOD),
    t(B(0.80, 1.42, 0.015, 0, 1.02, 0.205), GLASS),            // glass front
    t(C(0.10, 0.09, 0.03, 12, -0.22, 0.79, 0.03), SILVER),     // trays + ingots + bracelets
    t(C(0.08, 0.07, 0.03, 12, 0.05, 0.79, -0.05), SILVER2),
    t(B(0.10, 0.035, 0.05, 0.26, 0.79, 0.05), SILVER2),
    t(B(0.08, 0.03, 0.045, 0.26, 0.82, 0.05), SILVER),
    t(C(0.05, 0.05, 0.014, 10, -0.05, 0.785, 0.12), SILVER),
    t(C(0.05, 0.05, 0.014, 10, -0.05, 0.80, 0.12), SILVER2),
    t(C(0.09, 0.08, 0.03, 12, 0.18, 1.33, 0.0), SILVER),
    t(B(0.09, 0.03, 0.05, -0.18, 1.33, 0.04), GOLD),
    t(C(0.045, 0.045, 0.012, 10, -0.02, 1.325, 0.12), SILVER2),
    t(C(0.045, 0.045, 0.012, 10, -0.02, 1.34, 0.12), SILVER),
  ]);

  const spool_rack = () => { // thread-spool rack, front faces +z
    const p = [
      t(B(0.05, 1.50, 0.35, -0.40, 0.75, 0), WOOD2),           // posts
      t(B(0.05, 1.50, 0.35, 0.40, 0.75, 0), WOOD2),
      t(B(0.78, 1.28, 0.03, 0, 0.82, -0.16), WOOD3),           // back
      t(B(0.72, 0.22, 0.30, 0, 0.16, 0.02), WOOD),             // bottom drawer
      t(B(0.10, 0.03, 0.03, 0, 0.16, 0.18), GOLD),
    ];
    const rows = [0.48, 0.86, 1.24];
    for (let r = 0; r < rows.length; r++) {
      p.push(t(B(0.76, 0.03, 0.30, 0, rows[r], 0.02), WOOD));  // shelf
      for (let i = 0; i < 6; i++) {                            // spools
        const x = -0.30 + i * 0.12;
        p.push(t(C(0.032, 0.032, 0.075, 8, x, rows[r] + 0.055, 0.06), THREADS[(r * 6 + i) % THREADS.length]));
        if ((i + r) % 2 === 0) p.push(t(C(0.026, 0.026, 0.06, 8, x, rows[r] + 0.05, -0.07), THREADS[(r * 6 + i + 3) % THREADS.length]));
      }
    }
    return m(p);
  };

  const sewing_table = () => m([ // treadle sewing machine, front faces +z
    t(B(1.05, 0.05, 0.60, 0, 0.755, 0), WOOD3),                // top
    t(B(0.06, 0.73, 0.06, -0.46, 0.365, -0.24), WOOD2),        // legs
    t(B(0.06, 0.73, 0.06, 0.46, 0.365, -0.24), WOOD2),
    t(B(0.06, 0.73, 0.06, -0.46, 0.365, 0.24), WOOD2),
    t(B(0.06, 0.73, 0.06, 0.46, 0.365, 0.24), WOOD2),
    t(B(0.90, 0.03, 0.44, 0, 0.16, 0), WOOD),                  // lower shelf
    t(B(0.42, 0.07, 0.18, -0.08, 0.815, 0), BLACK),            // machine bed
    t(B(0.08, 0.26, 0.12, -0.26, 0.96, 0), BLACK),             // pillar
    t(B(0.34, 0.07, 0.10, -0.10, 1.09, 0), BLACK),             // arm
    t(B(0.06, 0.10, 0.08, 0.04, 1.03, 0), STEEL),              // needle head
    t(B(0.30, 0.015, 0.02, -0.10, 1.135, 0.045), GOLD),        // gold pinstripe
    t(B(0.46, 0.03, 0.13, -0.08, 0.11, 0.10), WOOD2),          // treadle
    t(B(0.16, 0.02, 0.30, 0.34, 0.79, 0.04), CLOTH),           // fabric on top
    t(B(0.16, 0.26, 0.02, 0.34, 0.66, 0.29), CLOTH),           // draped over edge
  ]);

  const mannequin = () => m([ // tailor's dress form, front faces +z
    t(C(0.15, 0.17, 0.03, 12, 0, 0.015, 0), WOOD2),            // base disc
    t(C(0.018, 0.018, 0.78, 8, 0, 0.42, 0), STEEL),            // pole
    t(C(0.125, 0.175, 0.34, 12, 0, 0.98, 0), DRAPE),           // hip drape
    t(C(0.145, 0.115, 0.42, 12, 0, 1.36, 0), MUSLIN),          // torso
    t(S(0.125, 10, 0, 1.56, 0), MUSLIN),                       // shoulder cap
    t(C(0.038, 0.045, 0.09, 8, 0, 1.63, 0), WOOD3),            // neck
    t(C(0.145, 0.145, 0.015, 12, 0, 1.16, 0), GOLD),           // tape measure line
  ]);

  return { silver_cabinet, spool_rack, sewing_table, mannequin };
}

function makeMod(g) {
  return {
    id: g.id,
    area: g.area,
    build(ctx) { // SYNCHRONOUS handle (registry PC01 calls build() sync and reads h.group
      const THREE = ctx.THREE; // immediately). Data is async, so DEFERRED FILL: return an
      const builders = makeBuilders(THREE), mat = phoCoMat(THREE); // empty group now, push
      const group = new THREE.Group(); // meshes/cols/geos when PC08.json arrives. The
      group.name = 'phoco_' + g.id; // registry keeps cols/geos by reference, so late pushes
      const cols = [], geos = []; // are picked up. Unload race guard: if the registry removed
      Promise.resolve(ctx.load('pho_co/PC08.json')).then((data) => { // us before data landed,
        if (!group.parent) return; // group.parent === null -> fill nothing, no stale refs.
        const items = (data.items || []).filter((i) => i.street === g.slug);
        const kinds = [];
        for (const it of items) if (kinds.indexOf(it.kind) < 0) kinds.push(it.kind);
        const dummy = new THREE.Object3D();
        for (const k of kinds) {
          const list = items.filter((i) => i.kind === k);
          const geo = builders[k]();
          geos.push(geo);
          const im = new THREE.InstancedMesh(geo, mat, list.length);
          im.name = 'phoco_' + g.id + '_' + k;
          im.frustumCulled = false; // short street, cheap; per-item culling is overkill
          list.forEach((it, i) => {
            dummy.position.set(it.x, 0.02, it.z);
            dummy.rotation.set(0, it.yaw, 0);
            dummy.scale.setScalar(Math.min(1.15, Math.max(0.9, it.scale || 1)));
            dummy.updateMatrix();
            im.setMatrixAt(i, dummy.matrix);
          });
          im.instanceMatrix.needsUpdate = true;
          group.add(im);
          const s = SOLID[k]; // yaw ignored: footprint ~square
          for (const it of list) {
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

// CIRCULAR-IMPORT GUARD (PC01 CONTRACT Addendum A2): the registry's bottom
// `import './pcNN.js'` lines are HOISTED, so this body evaluates BEFORE the
// registry's. PC01 pre-f990958b kept `const MODS` — a sync top-level
// registerPhoCo() then throws "Cannot access 'MODS' before initialization"
// and main.js:241 swallows it into a silent fallback city (my gate g5 /
// fp4-pc08g5 reproduced this independently of fp1/PC07). The re-cut PC01
// (f990958b, lazy modStore) is TDZ-safe and A2 calls deferrals "harmless but
// no longer needed" — kept anyway so PC08 also works on trees still pinned to
// the superseded d2b43bfc registry. Sync first; on TDZ defer ONE microtask,
// which still drains before the host's `await import('.../osm/index.js')`
// continuation reaches initPhoCo's modStore() snapshot.
try { registerAll(); } catch (e) { queueMicrotask(registerAll); }
