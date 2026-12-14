// pq03.js — PQ03 (WAVE 19): Old Quarter pavement clutter — plastic stool
// stacks, gas bottles, water barrels, flower pots, motorbike covers, shoe
// racks. Data: assets/osm/pho_co/PQ03.json (offline-generated from the game's
// own tile data t_-1_-1/t_0_-1/t_-1_-2/t_0_-2; every item verified >=1 m clear
// of its kerb with >=1 m passage kept on the far side, off buildings, off
// roadways — probe_pq03 PQ03_PROBE_PASS 0 fails / 1697 items).
// Geometry: TWO records total — ONE InstancedMesh of unit boxes (stool stacks,
// covers, shoe racks, plant tops) + ONE of unit cylinders (gas bottles, water
// barrels, flower pots), per-instance color -> draws = 2 (budget 6), no atlas
// cells. Colliders on ground-level solids (all items except plant tops).
// Registration note (TDZ trap, see pc06/pc15): the registry's bottom-marker
// import is hoisted, so this module body can run BEFORE pho_co/index.js has
// initialized its consts -> try/catch + queueMicrotask retry.
import { registerPhoCo } from './index.js';

const C = { built: 0, boxes: 0, cyls: 0, colliders: 0, errs: 0 };
if (typeof window !== 'undefined') window.__phocoPQ03 = C;

const AREA = { x: -160, z: -290, r: 380 }; // matches PQ03.json area (registry streaming)
const DATA = 'pho_co/PQ03.json';
const MAXB = 920; // 853 box instances + headroom
const MAXC = 920; // 844 cylinder instances + headroom
const BOXK = { stool: 1, cover: 1, rack: 1, plant: 1 };

function makeBuild(area, file) {
  return (ctx) => {
    const { THREE } = ctx;
    const group = new THREE.Group();
    group.name = 'phoco-pq03';
    const gbox = new THREE.BoxGeometry(1, 1, 1);
    const gcyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const ib = new THREE.InstancedMesh(gbox, mat, MAXB);
    const ic = new THREE.InstancedMesh(gcyl, mat, MAXC);
    ib.count = 0; ic.count = 0;
    ib.frustumCulled = false; ic.frustumCulled = false;
    group.add(ib); group.add(ic);
    const cols = [];
    ctx.load(file).then((d) => {
      if (!group.parent) return; // unloaded before data arrived
      try {
        fill(ctx, d, ib, ic, cols);
      } catch (e) {
        C.errs++;
        const P = typeof window !== 'undefined' && window.__phoco;
        if (P && P.errors.length < 20) P.errors.push('PQ03:' + String((e && e.message) || e).slice(0, 100));
      }
    }).catch((e) => {
      C.errs++;
      const P = typeof window !== 'undefined' && window.__phoco;
      if (P && P.errors.length < 20) P.errors.push('PQ03-load:' + String((e && e.message) || e).slice(0, 100));
    });
    return { group, cols, draws: 2, geos: [gbox, gcyl] };
  };
}

function fill(ctx, d, ib, ic, cols) {
  const { colliders, THREE } = ctx;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  let nb = 0, nc = 0;
  for (const it of d.items) {
    const isBox = !!BOXK[it.k];
    const im = isBox ? ib : ic;
    const n = isBox ? nb : nc;
    if (n >= (isBox ? MAXB : MAXC)) continue;
    pos.set(it.p[0], it.p[1], it.p[2]);
    q.setFromAxisAngle(up, it.r || 0);
    scl.set(it.s[0], it.s[1], it.s[2]);
    m.compose(pos, q, scl);
    im.setMatrixAt(n, m);
    im.setColorAt(n, col.set(it.c));
    if (isBox) nb++; else nc++;
    if (it.col) {
      // world AABB of the (yaw-rotated) footprint; cylinders use their bbox
      const c = Math.abs(Math.cos(it.r || 0)), s = Math.abs(Math.sin(it.r || 0));
      const ex = (it.s[0] / 2) * c + (it.s[2] / 2) * s;
      const ez = (it.s[0] / 2) * s + (it.s[2] / 2) * c;
      const y0 = it.p[1] - it.s[1] / 2, y1 = it.p[1] + it.s[1] / 2;
      const item = colliders.add([it.p[0] - ex, y0, it.p[2] - ez], [it.p[0] + ex, y1, it.p[2] + ez]);
      if (item) { cols.push(item); C.colliders++; }
    }
  }
  ib.count = nb; ic.count = nc;
  ib.instanceMatrix.needsUpdate = true;
  ic.instanceMatrix.needsUpdate = true;
  if (ib.instanceColor) ib.instanceColor.needsUpdate = true;
  if (ic.instanceColor) ic.instanceColor.needsUpdate = true;
  C.built++; C.boxes += nb; C.cyls += nc;
}

function regAll() {
  registerPhoCo({ id: 'PQ03A', area: AREA, build: makeBuild(AREA, DATA) });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}