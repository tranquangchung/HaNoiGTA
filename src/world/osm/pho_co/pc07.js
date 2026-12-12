// pc07.js — WAVE 18 PC07: festive hangings over the pavement / wall band of
// Hang Ma (gold-paper & offerings street), Luong Van Can (lakefront street)
// and Cha Ca (fish hot-pot restaurant street). Spec: BACKLOG.md WAVE 18 PC07
// "lanterns, paper offerings, toys, festive colours hanging over the pavement".
//
// ALL content is AIRBORNE (y >= 2.7 m above ground): lanterns, gold-paper
// offering sheets, paper toys, vertical banners and bunting flag strings.
// Nothing touches the ground => NO colliders needed, the full pavement width
// stays clear (1 m rule satisfied by design), doorways/alleys (< 2.2 m) are
// never blocked. Narrow-lane eave-band placement follows the PH01 precedent
// (assets/osm/decor/hang-ma.json, 239 ground items in the same lanes, gate
// ph01boot1 PASS); PC07 adds ZERO ground items in those lanes.
//
// Data: assets/osm/pho_co/PC07.json — resolved world coords (2 decimals)
// generated offline with decor.js chordsOf math + carriageway filter
// (wide streets: 0 items on any carriageway, min clearance +0.22 m; narrow
// lanes: eave band only, deepest intrusion -1.09 m over own 6 m lane; all
// y >= 2.7). Offline gate: pc07_check PASS 263 items, 0 on-road, 0 low, 0 dupes.
//
// Registry: PC01 contract (backlog_claims/PC01/CONTRACT.md, frozen). THREE
// street modules (one registerPhoCo call each — contract allows multiple per
// file) so each streams on its own 400 m gate circle. Each module builds
// <= 5 InstancedMeshes (budget 6), one shared material per build, plain
// vertex-colour-free instanceColor tints — NO shared-atlas cells burned
// (16-cell pool kept free for text-bearing modules; coordinate if needed).
// build() is synchronous per contract; the JSON fill lands asynchronously
// into the returned group (registry traverse at build time may see 0 meshes).
import { registerPhoCo } from './index.js';

const KINDS = ['lantern', 'paper', 'toy', 'banner', 'flag'];
const AREA = {
  'Hang Ma': { id: 'PC07-HM', x: -488.0, z: -875.9, r: 184 },
  'Luong Van Can': { id: 'PC07-LVC', x: -209.6, z: -429.4, r: 167.3 },
  'Cha Ca': { id: 'PC07-CC', x: -361.2, z: -802.0, r: 100.3 },
};

function geoFor(kind, THREE) {
  let g;
  switch (kind) {
    case 'lantern': g = new THREE.SphereGeometry(0.17, 8, 6); g.scale(1, 1.25, 1); break; // paper lantern
    case 'paper': g = new THREE.BoxGeometry(0.15, 0.22, 0.012); break; // gold-paper offering sheet (vàng mã)
    case 'toy': g = new THREE.ConeGeometry(0.1, 0.18, 5); break; // paper toy / pinwheel
    case 'banner': g = new THREE.PlaneGeometry(0.32, 1.15); break; // vertical cloth banner (folk)
    case 'flag': g = new THREE.PlaneGeometry(0.14, 0.14); g.rotateZ(Math.PI / 4); break; // bunting pennant
    default: throw new Error('pc07 unknown kind ' + kind);
  }
  return g;
}

function makeMod(street) {
  const A = AREA[street];
  registerPhoCo({
    id: A.id,
    area: { x: A.x, z: A.z, r: A.r },
    build(ctx) {
      const THREE = ctx.THREE;
      const group = new THREE.Group();
      group.name = A.id;
      const geos = [];
      // one shared material per build (banners/flags are planes -> DoubleSide);
      // NOT passed as geos (registry disposes geos, not materials); geometries
      // ARE per-build so registry dispose-on-unload can never hit a sibling
      // street module that shares nothing with this one.
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
      ctx.load('pho_co/PC07.json').then((D) => {
        const items = (D.items || []).filter((it) => it.st === street);
        const col = new THREE.Color();
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v = new THREE.Vector3();
        const byKind = {};
        for (const k of KINDS) {
          const list = items.filter((it) => it.k === k);
          if (!list.length) continue;
          const geo = geoFor(k, THREE);
          geos.push(geo);
          const mesh = new THREE.InstancedMesh(geo, mat, list.length);
          mesh.frustumCulled = false; // instances spread along the street; geo sphere is tiny
          list.forEach((it, i) => {
            e.set(0, it.yaw || 0, 0);
            q.setFromEuler(e);
            v.set(it.s || 1, it.s || 1, it.s || 1);
            m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, v);
            mesh.setMatrixAt(i, m4);
            mesh.setColorAt(i, col.set(it.c || '#c8352a'));
          });
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          group.add(mesh);
          byKind[k] = list.length;
        }
        const w = (window.__pc07 = window.__pc07 || { built: 0, mods: {} });
        w.mods[A.id] = { items: items.length, byKind, meshes: group.children.length };
        w.built++;
      }).catch((err) => {
        const w = (window.__pc07 = window.__pc07 || { built: 0, mods: {} });
        w.error = A.id + ': ' + String((err && err.message) || err);
      });
      return { group, geos };
    },
  });
}

// Registration is deferred by ONE microtask: the registry's bottom
// `import './pc07.js';` is hoisted, so this module's body evaluates BEFORE
// pho_co/index.js's own body runs — a synchronous registerPhoCo() here would
// hit the registry's `const MODS` TDZ ("Cannot access 'MODS' before
// initialization"). Microtasks flush after the whole module graph evaluates
// and before main.js's `await import` continuation calls buildOsmCity ->
// initPhoCo, so all three mods are registered in time. (TDZ landmine is
// registry-side and affects any PC02+ module; reported to fp3/lead —
// a TDZ-safe registry makes this deferral harmless.)
queueMicrotask(() => { for (const st of Object.keys(AREA)) makeMod(st); });