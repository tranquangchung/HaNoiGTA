// pl05.js — PL05 (WAVE 32): train-street character on the Phố Phùng Hưng rail corridor.
// R1 PLACEMENT-ONLY per lead ruling R97: reference = stock photo "duong-tau 2.jpg"
// (rail running beside a narrow street). Every element class already exists in
// delivered lanes — bia-hoi red tables + stools (AT03), national flag with flat
// yellow star (flags.js), terracotta planters with foliage — so no new geometry
// language is invented here. MATERIAL GAP (disclosed, NOT guessed): the photo's
// wall murals and gateway arches have no offline reference geometry; per R97 they
// are left to the chairman queue instead of fabricated.
// Data: assets/osm/pho_co/PL05.json (gen_pl05.py v4, deterministic) — 9 items in
// two clusters at the wide ends of the corridor: north z -956..-964 (cafe,
// planter, flag, planter), south z -1025..-1045 (flag, planter, planter, cafe,
// planter). The middle ~50 m (z -979..-1028) is physically empty: street half-
// width 3.3 + ballast half-width 2.8 = 6.1 m of the 6.3 m road width, i.e. zero
// clearance between kerb and track. Positions/yaws are data-derived (street +
// footway from streets.json deltas, rail from corridor tiles t_-1..-2 x -2..-3);
// cafe/planter yaws face the rail, flag yaw = street tangent so the 1.2 m cloth
// runs ALONG the street and never overhangs the track.
// ONE merged vertex-colour mesh for all solids -> draws: 1 (registry BUDGET = 6).
// Registry contract: build(ctx) sync -> {group, cols, draws, geos}; deferred
// fill via ctx.load with group.parent unload-race guard (pc08 pattern).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerPhoCo } from './index.js';

const DBG = (typeof window !== 'undefined')
  ? (window.__pl05 = { state: 'init', errors: [], builds: 0 }) : null;

// stream area carried by the module (PL05.json recs hold items only — pc08 pattern)
const AREA = { x: -641.6, z: -1002.2, r: 90 };

let MAT = null; // page-cached material (registry disposes geos only, never materials)

// collider footprints [halfW, halfD, height]; flags get NONE (thin pole, low risk)
const SOLID = {
  cafe: [1.06, 1.06, 0.80], planter: [0.36, 0.36, 0.95],
};

// palette from delivered lanes: biahoi reds/wood (AT03), flags.js national flag
// (flagRed 0xda251d + starYel 0xffde00 + pole 0x5a5f66), terracotta planters
const COL = {
  RED: 0xc0392b, STOOL: 0xd84343, WOOD: 0x8a5a2b, STEEL: 0x5a5f66,
  BLK: 0x22262a, TERRA: 0xb5651d, SOIL: 0x4a3423,
  FOL1: 0x2e7d32, FOL2: 0x3f9142, FOL3: 0x276b2b,
  FLAGRED: 0xda251d, STARYEL: 0xffde00,
};

function makeFns(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (r, h, seg, x = 0, y = 0, z = 0) =>
    new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z);
  const rz = (g) => g.rotateZ(Math.PI / 2);           // cylinder -> along x
  const tint = (g, hex) => {
    const c = new THREE.Color(hex), k = g.attributes.position.count;
    const col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const mat = () => MAT || (MAT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
  }));
  return { B, C, rz, tint, m, mat };
}

// ---- item builders: real-world shapes, front faces +z, origin at ground -----
// stool layouts per variant v (it.v from the generator): [count, startAngle]
const STOOLS = [[3, 0.3], [4, 0.0], [2, 0.9], [3, 1.7]];

function ball(THREE, r, x, y, z, sy) {
  const g = new THREE.SphereGeometry(r, 9, 7);
  if (sy !== 1) g.scale(1, sy, 1);
  return g.translate(x, y, z);
}
// foliage variants per planter v: cluster / tall shrub / wide bush / single
function foliage(F, THREE, v) {
  const b = (r, x, y, z, sy, c) => F.tint(ball(THREE, r, x, y, z, sy), c);
  if (v === 1) return [b(0.20, 0, 0.54, 0, 1, COL.FOL2), b(0.15, 0.13, 0.66, 0.05, 1, COL.FOL1),
    b(0.13, -0.11, 0.62, -0.07, 1, COL.FOL3)];
  if (v === 2) return [b(0.24, 0, 0.56, 0, 1.15, COL.FOL3), b(0.15, 0.05, 0.82, 0.04, 1, COL.FOL2)];
  if (v === 3) return [b(0.32, 0, 0.58, 0, 0.8, COL.FOL1)];
  return [b(0.27, 0, 0.60, 0, 1, COL.FOL1)];
}

const BUILDERS = {
  // bia-hoi cafe set: dark base + steel leg + red round top, stools on r0.9 ring
  cafe: (F, THREE, it) => {
    const p = [];
    p.push(F.tint(F.C(0.26, 0.04, 10, 0, 0.02, 0), COL.BLK));
    p.push(F.tint(F.C(0.05, 0.68, 8, 0, 0.38, 0), COL.STEEL));
    p.push(F.tint(F.C(0.45, 0.05, 14, 0, 0.745, 0), COL.RED));
    const st = STOOLS[(it.v | 0) % 4];
    for (let i = 0; i < st[0]; i++) {
      const a = st[1] + (i * 2 * Math.PI) / st[0];
      const sx = Math.cos(a) * 0.9, sz = Math.sin(a) * 0.9;
      p.push(F.tint(F.C(0.16, 0.05, 8, sx, 0.375, sz), COL.STOOL));
      p.push(F.tint(F.C(0.035, 0.35, 6, sx, 0.175, sz), COL.WOOD));
    }
    return p;
  },
  // terracotta pot + rim + soil disc + foliage (variant by v)
  planter: (F, THREE, it) => {
    const p = [
      F.tint(F.C(0.26, 0.34, 10, 0, 0.17, 0), COL.TERRA),
      F.tint(F.C(0.31, 0.07, 10, 0, 0.365, 0), COL.TERRA),
      F.tint(F.C(0.24, 0.03, 10, 0, 0.385, 0), COL.SOIL),
    ];
    for (const g of foliage(F, THREE, (it.v | 0) % 4)) p.push(g);
    return p;
  },
  // national flag: base + 3.2 m pole + 1.2x0.8 red cloth + flat yellow star.
  // yaw = street tangent (generator): cloth runs ALONG the street, no track overhang
  flag: (F, THREE, it) => {
    const p = [
      F.tint(F.C(0.13, 0.05, 10, 0, 0.025, 0), COL.BLK),
      F.tint(F.C(0.03, 3.2, 8, 0, 1.6, 0), COL.STEEL),
      F.tint(F.B(1.2, 0.8, 0.02, 0.63, 2.62, 0), COL.FLAGRED),
    ];
    const shp = new THREE.Shape();               // 5-point star, flags.js recipe
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? 0.24 : 0.095;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) shp.moveTo(x, y); else shp.lineTo(x, y);
    }
    shp.closePath();
    p.push(F.tint(new THREE.ShapeGeometry(shp), COL.STARYEL).translate(0.63, 2.62, 0.021));
    return p;
  },
};

function build(ctx) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'phoco_pl05';
  const cols = [], geos = [], solids = [];
  Promise.resolve(ctx.load('pho_co/PL05.json')).then((data) => {
    if (!group.parent) return;                   // unload race guard (pc08)
    const rec = (data.recs || []).find((r) => r.id === 'PL05-C1');
    if (!rec) return;
    const F = makeFns(THREE);
    for (const it of rec.items || []) {
      const parts = BUILDERS[it.k] && BUILDERS[it.k](F, THREE, it);
      if (!parts) continue;
      for (const q of parts) { q.rotateY(it.yaw); q.translate(it.x, 0.02, it.z); solids.push(q); }
      const s = SOLID[it.k];
      if (s) {
        const col = ctx.colliders.add(
          [it.x - s[0], 0, it.z - s[1]], [it.x + s[0], s[2], it.z + s[1]], null);
        if (col) cols.push(col);
      }
    }
    if (solids.length) {
      const geo = F.m(solids);
      geos.push(geo);
      const mesh = new THREE.Mesh(geo, F.mat());
      mesh.name = 'phoco_pl05_solids';
      group.add(mesh);
    }
    if (DBG) { DBG.builds++; DBG.last = { solids: solids.length, cols: cols.length }; }
  }).catch((e) => {
    const msg = 'PL05-C1: ' + String((e && e.message) || e).slice(0, 140);
    if (DBG) DBG.errors.push(msg);
    const P = (typeof window !== 'undefined') && window.__phoco;
    if (P && P.errors) P.errors.push(msg);
  });
  return { group, cols, draws: 1, geos };
}

// Deferred registration (hoisted-import TDZ guard, pc05/pc08 pattern).
function registerAll() {
  try {
    registerPhoCo({ id: 'PL05-C1', area: AREA, build: build });
  } catch (e) {
    if (DBG) DBG.errors.push('reg:' + String((e && e.message) || e).slice(0, 120));
  }
  if (DBG) DBG.state = 'ready';
}
if (typeof queueMicrotask === 'function') queueMicrotask(registerAll);
else if (typeof setTimeout === 'function') setTimeout(registerAll, 0);