// pq06.js — PQ06 (WAVE 19): Hoan Kiem north edge — Dinh Tien Hoang / Hang Khay /
// Trang Tien corner junction buildings, Bo Ho (lake-ring) bus stop, kiosks and
// the ice-cream cart queue on the east promenade. Data: assets/osm/pho_co/
// PQ06.json (generated offline by a deterministic generator script; placement rules:
// >= 1 m off the carriageway, inside the shore..road-edge promenade band,
// clear of PC22 barrier rows/buskers, no real people/brands — invented names).
// Geometry: THREE InstancedMeshes of ONE unit BoxGeometry (per-instance
// color/scale/yaw) -> buildings / furniture / people, draws = 3 (budget <= 6).
// Colliders on ground-level solids (buildings, shelter posts+roof span, kiosks,
// cart); queue figures are knee-high and get NO colliders (walk-through crowd,
// same exemption style as PC22 busker kits). y = ctx.groundY at build time.
// TDZ-safe registration exactly as pc12.js (hoisted bottom import in the
// registry runs this body before index.js consts exist).
import { registerPhoCo } from './index.js';

const C = {
  built: 0, instances: 0, colliders: 0, errs: 0, onRoad: 0, dbg: null,
};
if (typeof window !== 'undefined') window.__phocoPQ06 = C;

const AREA = { x: 90, z: 280, r: 220 };
const DATA = 'pho_co/PQ06.json';
const MAXI = { buildings: 96, furniture: 160, people: 48 };

function makeBuild(tag) {
  return (ctx) => {
    const { THREE } = ctx;
    const group = new THREE.Group();
    group.name = 'phoco-pq06';
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const ims = {};
    for (const t of ['buildings', 'furniture', 'people']) {
      const im = new THREE.InstancedMesh(geo, mat, MAXI[t]);
      im.count = 0;
      im.frustumCulled = false;
      im.name = 'pq06-' + t;
      ims[t] = im;
      group.add(im);
    }
    if (!C.dbg) C.dbg = {};
    C.dbg[tag] = { mat, ims };
    const cols = [];
    ctx.load(DATA).then((d) => {
      if (!group.parent) return; // unloaded before data arrived
      try { fill(ctx, d, ims, cols); } catch (e) { err(e, 'PQ06'); }
    }).catch((e) => err(e, 'PQ06-load'));
    return { group, cols, draws: 3, geos: [geo] };
  };
}

function err(e, tag) {
  C.errs++;
  const P = typeof window !== 'undefined' && window.__phoco;
  if (P && P.errors.length < 20) P.errors.push(tag + ':' + String((e && e.message) || e).slice(0, 100));
}

function fill(ctx, d, ims, cols) {
  const { THREE, colliders } = ctx;
  const gY = (x, z) => (typeof ctx.groundY === 'function' ? ctx.groundY(x, z) : 0);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  const n = { buildings: 0, furniture: 0, people: 0 };

  const put = (tag, x, yBase, z, sx, sy, sz, yaw, c, solid) => {
    if (n[tag] >= MAXI[tag]) return;
    const im = ims[tag];
    pos.set(x, yBase + sy / 2, z);
    q.setFromAxisAngle(up, yaw || 0);
    scl.set(sx, sy, sz);
    m.compose(pos, q, scl);
    im.setMatrixAt(n[tag], m);
    im.setColorAt(n[tag], col.set(c));
    n[tag]++;
    if (solid) {
      const cs = Math.abs(Math.cos(yaw || 0)), sn = Math.abs(Math.sin(yaw || 0));
      const ex = (sx / 2) * cs + (sz / 2) * sn;
      const ez = (sx / 2) * sn + (sz / 2) * cs;
      const lo = [x - ex, yBase, z - ez], hi = [x + ex, yBase + sy, z + ez];
      const item = colliders.add(lo, hi);
      if (item) { cols.push(item); C.colliders++; }
    }
  };

  // junction + promenade buildings: body box + darker roof slab + parapet lip
  for (const b of d.buildings || []) {
    const y0 = gY(b.p[0], b.p[1]);
    put('buildings', b.p[0], y0, b.p[1], b.w, b.h, b.d, b.yaw || 0, b.c, true);
    put('buildings', b.p[0], y0 + b.h, b.p[1], b.w + 0.3, 0.25, b.d + 0.3, b.yaw || 0, b.roofC || '#6d6a63', false);
    if (b.parapet) put('buildings', b.p[0], y0 + b.h + 0.25, b.p[1], b.w + 0.3, 0.5, 0.25, b.yaw || 0, b.parapet, false);
  }
  // furniture: every piece is a list of boxes in LOCAL frame (x lateral, z along
  // facade), yaw-rotated around the item origin on the ground.
  for (const f of d.furniture || []) {
    const y0 = gY(f.p[0], f.p[1]);
    const cy = Math.cos(f.yaw || 0), sy = Math.sin(f.yaw || 0);
    for (const bx of f.boxes) {
      // local (ox, oz) -> world: rotate by yaw around Y (three.js convention)
      const wx = f.p[0] + bx.ox * cy + bx.oz * sy;
      const wz = f.p[1] - bx.ox * sy + bx.oz * cy;
      put('furniture', wx, y0 + (bx.oy || 0), wz, bx.s[0], bx.s[1], bx.s[2], f.yaw || 0, bx.c, !!bx.col);
    }
  }
  // people: torso + head boxes, no colliders
  for (const p of d.people || []) {
    const y0 = gY(p.p[0], p.p[1]);
    const h = p.h || 1.62;
    put('people', p.p[0], y0, p.p[1], 0.42, h * 0.62, 0.26, p.yaw || 0, p.c || '#5a6b7c', false);
    put('people', p.p[0], y0 + h * 0.62, p.p[1], 0.22, 0.22, 0.22, p.yaw || 0, p.skin || '#d9b08c', false);
  }

  for (const t of ['buildings', 'furniture', 'people']) {
    const im = ims[t];
    im.count = n[t];
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    C.instances += n[t];
  }
  C.built++;
}

try {
  registerPhoCo({ id: 'PQ06', area: AREA, build: makeBuild('pq06') });
} catch (e) {
  queueMicrotask(() => { try { registerPhoCo({ id: 'PQ06', area: AREA, build: makeBuild('pq06') }); } catch (e2) { setTimeout(() => registerPhoCo({ id: 'PQ06', area: AREA, build: makeBuild('pq06') }), 0); } });
}