// pc15.js — PC15 (WAVE 18): Dinh Liet + Gia Ngu + Cau Go — wet-market stalls
// at dawn, fountain square, shark-jaw building shape. Exact places from tile
// probes (2026-12-11): the square sits in the largest open pocket of the task
// street cluster — SW corner of the Dinh Liet x Cau Go T-junction at
// (-76,-374) (point-sampled >=3 m from buildings, >=1 m off every road edge);
// stall rows along the square's north edge (Cau Go side), the Dinh Liet west
// pavement (x=-66.4, z[-435,-397.5]) and the Gia Ngu pocket south of the
// street; the shark-jaw wedge mounts on the corner building facade x=-64.6
// facing the square (overhead y 3.0..5.4, ground clear). Web verification was
// blocked in the sandbox — placement facts come from the game's own tile data
// (documented in done.txt). Geometry: ONE record, ONE InstancedMesh (unit box,
// per-instance color) -> draws=1, no atlas cells. Stalls reuse the PH19 Phố
// Huế stallGeo pattern (1.3x2.1 m counter, striped red/cream canopy) as
// instanced boxes. Colliders on ground-level solids only (fountain
// plinth+bowl, benches, stall counters); canopy panels (bottom 2.18 m), the
// jaw wedge and teeth (bottom 3.0 m) are overhead -> no colliders
// (PC06 precedent), they never block a doorway or the 1 m pavement.
// Registration note (TDZ trap, see pc06.js): the registry's bottom-marker
// import is hoisted, so this module body can run BEFORE pho_co/index.js has
// initialized `const MODS` -> registerPhoCo would throw ReferenceError (TDZ).
// Same consumer-side workaround as PC06/PC12: try/catch + queueMicrotask retry.
import { registerPhoCo } from './index.js';

const C = {
  built: 0, instances: 0, colliders: 0, onRoadPlaced: 0, onRoadSkipped: 0,
  errs: 0, colBoxes: [], boxes: [],
};
if (typeof window !== 'undefined') window.__phocoPC15 = C;

const SQ = { x: -73, z: -422, r: 75 }; // covers square (-76,-374), Dinh Liet row, Gia Ngu pocket
const DATA = 'pho_co/PC15.json';
const MAXI = 240; // 231 boxes generated + headroom

function makeBuild(area, file) {
  return (ctx) => {
    const { THREE } = ctx;
    const group = new THREE.Group();
    group.name = 'phoco-pc15';
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const im = new THREE.InstancedMesh(geo, mat, MAXI);
    im.count = 0;
    im.frustumCulled = false;
    group.add(im);
    const cols = [];
    ctx.load(file).then((d) => {
      if (!group.parent) return; // unloaded before data arrived
      try {
        fill(ctx, d, im, cols);
      } catch (e) {
        C.errs++;
        const P = typeof window !== 'undefined' && window.__phoco;
        if (P && P.errors.length < 20) P.errors.push('PC15:' + String((e && e.message) || e).slice(0, 100));
      }
    }).catch((e) => {
      C.errs++;
      const P = typeof window !== 'undefined' && window.__phoco;
      if (P && P.errors.length < 20) P.errors.push('PC15-load:' + String((e && e.message) || e).slice(0, 100));
    });
    return { group, cols, draws: 1, geos: [geo] };
  };
}

function fill(ctx, d, im, cols) {
  const { colliders, THREE } = ctx;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0;
  for (const b of d.boxes) {
    if (n >= MAXI) break;
    C.boxes.push({ p: b.p, s: b.s, r: b.r || 0, col: !!b.col, k: b.k });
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
      if (item) { cols.push(item); C.colBoxes.push({ lo, hi, k: b.k }); C.colliders++; }
    }
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  C.built++;
  C.instances += n;
}

function regAll() {
  registerPhoCo({ id: 'PC15A', area: SQ, build: makeBuild(SQ, DATA) });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}