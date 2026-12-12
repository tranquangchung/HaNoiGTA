// pr06.js — PR06 (WAVE 20): Đền Bạch Mã (Bach Ma temple, 12 Hàng Buồm) front
// gate, red doors, incense smoke particles (cheap), stone steps. BACKLOG.md:442.
// Hero = landmarks_x/bach_ma_temple.js (READ-ONLY). This module adds ONLY what
// the hero and the PC19 forecourt lack (no dup):
//   A. front-gate ensemble on the hero wall gate (hero has red posts + roof,
//      NO leaves): stone piers x2, two red studded leaves swung ~70° inward
//      (passage stays ~1.7 m), gold-framed board over the lintel. PC19's
//      forecourt gate is a different structure ~7 m west — not a dup.
//   B. red doors w/ gold studs over the three halls' near-black dark doors
//      (hero C.dark = [0.10,0.09,0.08]); anchors from PR06.json (temple-LOCAL
//      door planes; the module applies the hero frame transform to all static
//      geometry at the end — one Matrix4, normals included).
//   C. stone steps: main-hall stair (4 x 0.265 m rises to podium 1.17/1.21;
//      swallows the hero's three 0.28 m curbs — fully buried, no coplanar
//      faces) + 4 porch-post bearing blocks (posts at |x|=4.77 stay floating:
//      pre-existing hero quirk, out of scope) + gate apron slab.
//   D. incense: 3 sticks + ember tips in the hero court burner (the hero
//      burner has NO sticks; PC19's already has them) + cheap smoke
//      particles over BOTH burners (hero court + PC19 forecourt) — one
//      InstancedMesh, cross-plane puffs, tick-animated rise/sway/wrap.
// Draws 2 (1 merged static mesh + 1 smoke IM) <= 6 cap. Colliders: 2 AABBs,
// stone piers only (PC19 gate-post precedent WAVE 18; leaves/steps/sticks
// visual-only per the same ruling). Atlas 0 cells (vertexColors baked, PC20
// atlas-free precedent). Nothing on roadway: nearest road edge ~32 m from
// temple centre (graph.json point-segment check 2026-12-12); all geometry
// within local |z| <= 25.6 of the 48.6 m-deep compound.
// Data: assets/osm/pho_co/PR06.json — baked by gen_pr06.mjs (deterministic).
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA = { x: -156.5, z: -785, r: 75 };
const DBG = typeof window !== 'undefined'
  ? (window.__pr06 = { state: 'init', errors: [], colsN: -1, counts: null, maxY: 0, draws: 2 })
  : null;
const ST = { im: null, parts: [], m: null, q: null, e: null, p: null, s: null };
const MAT = { v: null, smoke: null };

// Palette = hero C table RAW FLOATS (bach_ma_temple.js:26-34). Vertex colors
// are unmanaged linear floats exactly like the hero kit — no hex round-trip.
const C = {
  red: [0.60, 0.15, 0.11], redDk: [0.42, 0.10, 0.08],
  stone: [0.62, 0.60, 0.55], stoneDk: [0.48, 0.46, 0.42],
  boardDk: [0.13, 0.11, 0.10], gold: [0.82, 0.63, 0.22],
  stick: [0.416, 0.227, 0.165], ember: [1.0, 0.45, 0.18],
};

function paintC(THREE, g, c) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
function boxAt(p, THREE, w, h, d, x, y, z, col) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
  p.push(paintC(THREE, g, col));
}
function boxR(p, THREE, w, h, d, x, y, z, ry, col) {
  const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z);
  p.push(paintC(THREE, g, col));
}

// A. front-gate ensemble. Wall/gate line local z=24.05 (D/2 - wt/2, hero :104);
// gate gap |x|<=1.3 (gy=2.6); hero red posts x=±1.5 z=23.3; lintel y 2.1..2.6
// z 23.8..24.3; court paving top y=0.12 ends z=23.8 (outside ground y=0).
function gateParts(p, THREE) {
  const GZ = 24.05;
  for (const s of [-1, 1]) { // stone piers flanking the gate (collider-backed)
    boxAt(p, THREE, 0.60, 0.24, 0.60, s * 2.3, 0.12, GZ, C.stoneDk);
    boxAt(p, THREE, 0.44, 1.75, 0.44, s * 2.3, 0.24 + 0.875, GZ, C.stone);
    boxAt(p, THREE, 0.56, 0.16, 0.56, s * 2.3, 1.99 + 0.08, GZ, C.stoneDk);
    boxAt(p, THREE, 0.24, 0.20, 0.24, s * 2.3, 2.15 + 0.10, GZ, C.stone);
  }
  // two red leaves swung ~70° INWARD (hinges at the red posts' inner faces,
  // y0=0.14 = 2 cm above curb tops 0.12 — no coplanar contact anywhere).
  const a = 1.22, L = 1.22, LH = 1.92, Y0 = 0.14, HZ = GZ - 0.05;
  for (const s of [-1, 1]) {
    const dx = -s * Math.cos(a), dz = -Math.sin(a); // inward swing direction
    const phi = s > 0 ? Math.PI - a : a;            // box long-axis rotation
    const cx = s * 1.28 + dx * L / 2, cz = HZ + dz * L / 2;
    boxR(p, THREE, L, LH, 0.07, cx, Y0 + LH / 2, cz, phi, C.red);
    const nx = s > 0 ? dz : -dz, nz = s > 0 ? -dx : dx; // outer-face normal
    for (const u of [0.28, 0.61, 0.94]) { // gold studs 3 cols x 3 rows
      for (const v of [Y0 + 0.45, Y0 + 0.96, Y0 + 1.47]) {
        boxAt(p, THREE, 0.055, 0.055, 0.055,
          s * 1.28 + dx * u + nx * 0.055, v, HZ + dz * u + nz * 0.055, C.gold);
      }
    }
    boxAt(p, THREE, 0.10, 0.10, 0.04, // ring-handle plate near free end
      s * 1.28 + dx * 1.04 + nx * 0.05, Y0 + 1.02, HZ + dz * 1.04 + nz * 0.05, C.gold);
  }
  // gold-framed board over the lintel (y 2.62..3.34, clear of roof band 3.6)
  boxAt(p, THREE, 2.02, 0.72, 0.06, 0, 2.98, GZ + 0.29, C.gold);
  boxAt(p, THREE, 1.80, 0.52, 0.05, 0, 2.98, GZ + 0.34, C.boardDk);
  // gate apron slab on outside ground (z 24.3..25.6; road edge ~32 — clear)
  boxAt(p, THREE, 4.4, 0.09, 1.3, 0, 0.045, GZ + 0.90, C.stone);
}

// B. red double door over one dark door. JSON: {lx, lz, y0, w, h} temple-local.
// Layout: jambs + head strip (redDk) frame the dark door; 2 red leaves sit
// +0.02 in front (back face embeds 1.5 cm into the dark door — hides gaps, no
// coplanar faces); inset panel + 2x3 gold studs + handle on each leaf.
function doorParts(p, THREE, d) {
  const { lx, lz, y0, w, h } = d;
  boxAt(p, THREE, 0.14, h, 0.16, lx - w / 2 - 0.07, y0 + h / 2, lz, C.redDk);
  boxAt(p, THREE, 0.14, h, 0.16, lx + w / 2 + 0.07, y0 + h / 2, lz, C.redDk);
  boxAt(p, THREE, w + 0.28, 0.12, 0.15, lx, y0 + h + 0.06, lz, C.redDk);
  const lw = w / 2 - 0.03, lh = h - 0.10, yc = y0 + 0.05 + lh / 2;
  for (const s of [-1, 1]) {
    const cx = lx + s * (w / 4 + 0.005);
    boxAt(p, THREE, lw, lh, 0.07, cx, yc, lz + 0.02, C.red);
    boxAt(p, THREE, lw - 0.18, lh - 0.22, 0.02, cx, yc, lz + 0.065, C.redDk);
    for (const ux of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        boxAt(p, THREE, 0.05, 0.05, 0.03, cx + ux * (lw / 2 - 0.14),
          y0 + 0.35 + r * ((lh - 0.5) / 2), lz + 0.085, C.gold);
      }
    }
    boxAt(p, THREE, 0.09, 0.09, 0.035, lx + s * 0.09, y0 + lh * 0.52, lz + 0.085, C.gold);
  }
}

// C. main-hall stone stair. Podium slab front face z=2.40 top y=1.17; porch
// posts y0=1.47 at z=2.15 (span 1.90..2.40), x=±0.95,±2.86,±4.77. Innermost
// step top 1.21 intersects the slab corner (2 cm... 4 cm lip, no coplanar);
// hero curbs z 1.925..3.575 |x|<=2.1 top 0.40 are fully buried under the
// steps (z 1.95..3.95, |x|<=3.2). Bearing blocks fill the posts' 30 cm float.
function stairsParts(p, THREE) {
  const Z0 = 0.12; // court paving top
  const steps = [[2.20, 1.21], [2.70, 0.92], [3.20, 0.67], [3.70, 0.42]];
  for (const [zc, top] of steps) {
    boxAt(p, THREE, 6.4, top - Z0, 0.50, 0, (Z0 + top) / 2, zc, C.stoneDk);
    boxAt(p, THREE, 6.4, 0.07, 0.14, 0, top - 0.02, zc + 0.20, C.stone); // worn nosing
  }
  for (const x of [-2.86, -0.95, 0.95, 2.86]) {
    boxAt(p, THREE, 0.56, 0.26, 0.56, x, 1.21 + 0.13, 2.15, C.stone);
  }
}

// D. incense sticks in the hero court burner (local 0, 17.8; water top 1.86 —
// hero :130-132 has base+rim+water but NO sticks). PC19's burner has sticks.
function sticksParts(p, THREE) {
  for (const [dx, dz, hh] of [[0.14, 0.05, 0.88], [-0.12, -0.08, 0.82], [0.02, 0.16, 0.92]]) {
    boxAt(p, THREE, 0.035, hh, 0.035, dx, 1.86 + hh / 2, 17.8 + dz, C.stick);
    boxAt(p, THREE, 0.055, 0.055, 0.055, dx, 1.86 + hh + 0.02, 17.8 + dz, C.ember);
  }
}

function smokeTick(t) {
  const im = ST.im;
  if (!im || !im.parent) return;
  let my = 0;
  for (let k = 0; k < ST.parts.length; k++) {
    const o = ST.parts[k], b = o.b;
    const frac = (t * 0.5 / b.h + o.ph) % 1; // ~0.5 m/s rise, smooth wrap
    const y = b.y + frac * b.h;
    const sw = 0.10 * (0.3 + frac);
    ST.p.set(b.x + o.jx * 0.14 + Math.sin(t * 0.9 + o.i * 2.4) * sw, y,
      b.z + o.jz * 0.14 + Math.cos(t * 0.7 + o.i * 1.7) * sw);
    ST.e.set(0, o.i * 0.7, 0); // per-particle fixed yaw
    ST.q.setFromEuler(ST.e);
    ST.s.setScalar(0.35 + 1.25 * Math.sin(Math.PI * frac)); // small at both ends
    ST.m.compose(ST.p, ST.q, ST.s);
    im.setMatrixAt(k, ST.m);
    if (y > my) my = y;
  }
  im.instanceMatrix.needsUpdate = true;
  if (DBG) DBG.maxY = my;
}

function populate(ctx, h, data) {
  const THREE = ctx.THREE;
  const g = h.group;
  const f = data.frame;
  const cs = Math.cos(f.ry), sn = Math.sin(f.ry);
  const W2 = (x, z) => [f.cx + x * cs + z * sn, f.cz - x * sn + z * cs];
  const parts = [];
  gateParts(parts, THREE);
  for (const d of data.doors) doorParts(parts, THREE, d);
  stairsParts(parts, THREE);
  sticksParts(parts, THREE);
  const merged = mergeGeometries(parts, false);
  parts.length = 0;
  // hero frame transform, identical to the hero group: T(cx,0,cz) * R_y(ry)
  const m4 = new THREE.Matrix4().makeTranslation(f.cx, 0, f.cz)
    .multiply(new THREE.Matrix4().makeRotationY(f.ry));
  merged.applyMatrix4(m4); // rotates normals too
  merged.computeBoundingSphere();
  h.geos.length = 0; h.geos.push(merged);
  if (!MAT.v) MAT.v = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(merged, MAT.v);
  mesh.name = 'pr06-static';
  g.add(mesh);

  // smoke: one InstancedMesh, cross-plane puffs (2 quads = 4 tris each)
  const q1 = new THREE.PlaneGeometry(0.30, 0.30);
  const q2 = new THREE.PlaneGeometry(0.30, 0.30); q2.rotateY(Math.PI / 2);
  const sgeo = mergeGeometries([q1, q2], false);
  h.geos.push(sgeo);
  if (!MAT.smoke) MAT.smoke = new THREE.MeshBasicMaterial({
    color: 0xd8d2c6, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide,
  });
  ST.im = null; ST.parts.length = 0;
  ST.m = new THREE.Matrix4(); ST.q = new THREE.Quaternion();
  ST.e = new THREE.Euler(); ST.p = new THREE.Vector3(); ST.s = new THREE.Vector3();
  for (const b of data.burners) {
    for (let i = 0; i < b.n; i++) {
      ST.parts.push({ b, i, ph: (i + 0.5) / b.n,
        jx: ((i * 0.618034) % 1) - 0.5, jz: ((i * 0.754878) % 1) - 0.5 });
    }
  }
  const im = new THREE.InstancedMesh(sgeo, MAT.smoke, ST.parts.length);
  im.name = 'pr06-smoke';
  im.frustumCulled = false;
  smokeTick(0); // initial fill so the column exists before the first tick
  g.add(im);
  ST.im = im;

  // colliders: stone piers only (PC19 gate-post precedent, WAVE 18 ruling)
  const gy = (typeof ctx.groundY === 'function') ? ctx.groundY(W2(2.3, 24.05)[0], W2(2.3, 24.05)[1]) : 0;
  for (const s of [-1, 1]) {
    const [wx, wz] = W2(s * 2.3, 24.05);
    const hb = 0.30;
    const c = ctx.colliders.add([wx - hb, gy, wz - hb], [wx + hb, gy + 2.3, wz + hb], null);
    if (c) h.cols.push(c);
  }
  if (DBG) {
    DBG.state = 'ready'; DBG.colsN = h.cols.length;
    DBG.counts = [ST.parts.length, merged.attributes.position.count];
  }
}

function build(ctx) {
  const THREE = ctx.THREE;
  const g = new THREE.Group();
  g.name = 'phoco-pr06';
  const h = { group: g, cols: [], draws: 2, geos: [], tick: smokeTick };
  if (DBG) { DBG.state = 'built'; DBG.colsN = 0; }
  ctx.load('pho_co/PR06.json').then((data) => {
    if (!g.parent) return; // streamed out before the load resolved
    try { populate(ctx, h, data); } catch (e) {
      if (DBG) { DBG.state = 'error'; DBG.errors.push(String((e && e.message) || e)); }
    }
  }).catch((e) => { if (DBG) DBG.errors.push('load: ' + String((e && e.message) || e)); });
  return h;
}

const MOD = { id: 'PR06', area: AREA, build };
// A2: TDZ-safe registration (registerPhoCo is declared later in index.js)
queueMicrotask(() => {
  try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg: ' + String((e && e.message) || e)); }
});
