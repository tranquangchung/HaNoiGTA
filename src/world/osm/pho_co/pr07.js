// pr07.js — WAVE 20 PR07 (BACKLOG.md:443): Hang Ma lantern street.
// "rows of hanging lanterns and paper goods, red/gold colours, festival
// variant toggled by date (Mid-Autumn)".
//
// Content: street-crossing catenary ROWS of red/gold silk lanterns over the
// narrow Hang Ma lanes (every ~14 m), gold-paper (vàng mã) garlands every
// 3rd row, and a festival star lantern (đèn ông sao) at every 2nd row centre.
// DIFFERENTIATION vs existing content on this street:
//   - PH01 (decor.js vangma + assets/osm/decor/hang-ma.json): GROUND gold-paper
//     stacks in the shopfront band. PR07 adds ZERO ground items (cols empty).
//   - PC07-HM (pc07.js): scattered AIRBORNE hangings over the pavement band.
//     PR07 adds the street-scale crossing ROWS PC07 does not have.
// ALL items airborne y >= 3.2 m (PC07 narrow-lane eave-band precedent; rows
// cross their OWN 6 m lane at y 4.0-4.6, clear of any vehicle) => no colliders.
//
// Festival variant: star lanterns + gold palette are visible only in the
// Mid-Autumn window (15th day of the 8th lunar month, ±4 days; Gregorian table
// 2024-2030 below). Date is read at build time; window.__pr07.setFestival(on)
// force-toggles the star mesh for QA/gates without a rebuild.
//
// Data: assets/osm/pho_co/PR07.json — 324 items generated offline by
// gen_pr07.mjs from RAW tile roads (t_-2_-2, t_-1_-2), narrow lanes
// width <= 7 m inside the PC07-HM band; footway/pedestrian/steps excluded.
//
// Registry: PC01 contract (backlog_claims/PC01/CONTRACT.md). registerPhoCo is
// deferred ONE microtask (hoisted-import TDZ, pc07.js precedent). build() is
// synchronous; the JSON fill lands asynchronously into the returned group.
import { registerPhoCo } from './index.js';

const A = { id: 'PR07-HM', x: -488.0, z: -875.9, r: 184 }; // = PC07-HM circle

// Mid-Autumn festival (15th day, 8th lunar month) Gregorian dates 2024-2030.
const MID_AUTUMN = [
  '2024-09-17', '2025-10-06', '2026-09-25', '2027-09-15',
  '2028-10-03', '2029-09-22', '2030-09-12',
];
const DAY = 86400000;
function isFestival(ms) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  if (y < 2024 || y > 2030) return false;
  for (const s of MID_AUTUMN) {
    const c = Date.parse(s + 'T00:00:00Z');
    if (Math.abs(ms - c) <= 4 * DAY) return true;
  }
  return false;
}

function geoFor(kind, THREE) {
  let g;
  switch (kind) {
    case 'lantern': g = new THREE.SphereGeometry(0.17, 8, 6); g.scale(1, 1.25, 1); break; // silk lantern
    case 'paper': g = new THREE.BoxGeometry(0.16, 0.24, 0.012); break; // vàng mã sheet
    case 'star': g = new THREE.OctahedronGeometry(0.2, 0); g.scale(1, 0.75, 1); break; // đèn ông sao
    default: throw new Error('pr07 unknown kind ' + kind);
  }
  return g;
}

queueMicrotask(() => {
  registerPhoCo({
    id: A.id,
    area: { x: A.x, z: A.z, r: A.r },
    build(ctx) {
      const THREE = ctx.THREE;
      const group = new THREE.Group();
      group.name = A.id;
      const geos = [];
      // one shared material for lantern+paper (opaque, DoubleSide like pc07);
      // star gets its own warm-emissive material (festival glow, no night.js).
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
      const starMat = new THREE.MeshStandardMaterial({
        roughness: 0.6, emissive: new THREE.Color(0xffb545), emissiveIntensity: 0.55,
      });
      const festival = isFestival(Date.now());
      const dbg = (window.__pr07 = window.__pr07 || { v: 1, errors: [] });
      dbg.festival = festival;
      dbg.isFestival = isFestival;
      dbg.setFestival = (on) => {
        dbg.festival = !!on;
        for (const m of group.children) if (m.name === 'pr07-star') m.visible = !!on;
        return dbg.festival;
      };
      ctx.load('pho_co/PR07.json').then((D) => {
        const items = D.items || [];
        const col = new THREE.Color();
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v = new THREE.Vector3();
        const pos = new THREE.Vector3();
        const byKind = {};
        for (const k of ['lantern', 'paper', 'star']) {
          const list = items.filter((it) => it.k === k);
          if (!list.length) continue;
          const geo = geoFor(k, THREE);
          geos.push(geo);
          const mesh = new THREE.InstancedMesh(geo, k === 'star' ? starMat : mat, list.length);
          mesh.name = 'pr07-' + k;
          mesh.frustumCulled = false; // instances spread along the street
          list.forEach((it, i) => {
            e.set(0, it.yaw || 0, 0);
            q.setFromEuler(e);
            pos.set(it.x, it.y, it.z);
            const s = it.s || 1;
            v.set(s, s, s);
            m4.compose(pos, q, v);
            mesh.setMatrixAt(i, m4);
            mesh.setColorAt(i, col.set(it.c || (k === 'paper' ? '#d8a53a' : '#c8352a')));
          });
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          if (k === 'star') mesh.visible = festival; // hidden outside Mid-Autumn window
          group.add(mesh);
          byKind[k] = list.length;
        }
        dbg.built = true;
        dbg.byKind = byKind;
        dbg.counts = { items: items.length, meshes: group.children.length };
      }).catch((err) => {
        dbg.errors.push(A.id + ': ' + String((err && err.message) || err));
        dbg.built = 'error';
      });
      // explicit draws (PR08 precedent): the registry counts meshes at load
      // time, BEFORE the async JSON fill lands — countMeshes would see 0.
      return { group, geos, draws: 3 };
    },
  });
});