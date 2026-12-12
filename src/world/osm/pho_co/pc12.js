// pc12.js — PC12 (WAVE 18): O Quan Chuong gate (brick, 3 doors, watch floor)
// + Hang Chieu flanking wall + Hang Dau water tower. Exact places from tile
// probes (2026-12-11): gate WEST of the primary T-junction at (29.3,-956.9)
// on the w=6.6 residential street (best side clearance 8.0 m); wall runs north
// side toward the Hang Chieu junction (south side walled-in by an existing
// block); tower at the open spot (-378.6,-1294.5) on Pho Hang Dau (24 m
// building clearance, 11.3 m off the street edge).
// Geometry: ONE InstancedMesh per record (unit BoxGeometry, per-instance
// color) -> draws=1/record, no atlas cells. Colliders on ground-level solids
// only (piers, wall, plinth+shaft); the central arch corridor is kept CLEAR
// (walkable arch, opening 7.0 w x 4.6 h over the 6.6 m roadway).
// Registration note (TDZ trap, see pc06.js): the registry's bottom-marker
// import is hoisted, so this module body can run BEFORE pho_co/index.js has
// initialized `const MODS` -> registerPhoCo would throw ReferenceError (TDZ).
// Same consumer-side workaround as PC06: try/catch + queueMicrotask retry.
import { registerPhoCo } from './index.js';

const C = {
  built: 0, instances: 0, colliders: 0, onRoadPlaced: 0, onRoadSkipped: 0,
  errs: 0, colBoxes: [], boxes: [], dbg: null,
};
if (typeof window !== 'undefined') window.__phocoPC12 = C;

const GATE = { x: 29.3, z: -956.9, r: 60 };
const TOWER = { x: -378.6, z: -1294.5, r: 40 };
const DATA = 'pho_co/PC12.json';
const MAXI = 64; // instances per record (gate 12 + tower 5 + headroom)

function makeBuild(area, file, tag) {
  return (ctx) => {
    const { THREE, colliders } = ctx;
    const group = new THREE.Group();
    group.name = 'phoco-pc12-' + tag;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const im = new THREE.InstancedMesh(geo, mat, MAXI);
    im.count = 0;
    im.frustumCulled = false;
    group.add(im);
    const cols = [];
    if (!C.dbg) C.dbg = {};
    C.dbg[tag] = { mat, im };
    ctx.load(file).then((d) => {
      if (!group.parent) return; // unloaded before data arrived
      try {
        fill(ctx, d, tag, im, cols);
      } catch (e) {
        C.errs++;
        const P = typeof window !== 'undefined' && window.__phoco;
        if (P && P.errors.length < 20) P.errors.push('PC12:' + String((e && e.message) || e).slice(0, 100));
      }
    }).catch((e) => {
      C.errs++;
      const P = typeof window !== 'undefined' && window.__phoco;
      if (P && P.errors.length < 20) P.errors.push('PC12-load:' + String((e && e.message) || e).slice(0, 100));
    });
    return { group, cols, draws: 1, geos: [geo] };
  };
}

function fill(ctx, d, tag, im, cols) {
  const { THREE, colliders } = ctx;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0;
  for (const b of d.boxes) {
    if (b.o !== tag || n >= MAXI) continue;
    C.boxes.push({ p: b.p, s: b.s, r: b.r || 0, col: !!b.col, tag });
    pos.set(b.p[0], b.p[1], b.p[2]);
    q.setFromAxisAngle(up, b.r || 0);
    scl.set(b.s[0], b.s[1], b.s[2]);
    m.compose(pos, q, scl);
    im.setMatrixAt(n, m);
    im.setColorAt(n, col.set(b.c));
    n++;
    if (b.col) {
      // world AABB of the (yaw-rotated) box
      const c = Math.abs(Math.cos(b.r || 0)), s = Math.abs(Math.sin(b.r || 0));
      const ex = (b.s[0] / 2) * c + (b.s[2] / 2) * s;
      const ez = (b.s[0] / 2) * s + (b.s[2] / 2) * c;
      const y0 = b.p[1] - b.s[1] / 2, y1 = b.p[1] + b.s[1] / 2;
      const lo = [b.p[0] - ex, y0, b.p[2] - ez];
      const hi = [b.p[0] + ex, y1, b.p[2] + ez];
      const item = colliders.add(lo, hi);
      if (item) { cols.push(item); C.colBoxes.push({ lo, hi, tag }); C.colliders++; }
    }
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  C.built++;
  C.instances += n;
}

function regAll() {
  registerPhoCo({ id: 'PC12A', area: GATE, build: makeBuild(GATE, DATA, 'gate') });
  registerPhoCo({ id: 'PC12B', area: TOWER, build: makeBuild(TOWER, DATA, 'tower') });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}