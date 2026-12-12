// pc11.js — WAVE 18 PC11: WEEKEND NIGHT-MARKET stalls for Hang Dao (clothes /
// tailors), Hang Ngang, Hang Duong (sugar & sweets street) and the Dong Xuan
// market front along the Cau Dong / Dong Xuan pedestrian spine.
// Spec: BACKLOG.md WAVE 18 PC11 — "weekend night market stalls (Fri-Sun by
// game clock) down the pedestrian spine, walkable".
//
// CONTENT (per stall): wooden table + tilted tarp canopy (market palette from
// landmarks_x/dong_xuan_market.js) + 2 front posts + 2 goods crates + 1 warm
// bulb. 5 InstancedMeshes per module (budget 6), one shared material set per
// build, instanceColor tints — NO shared-atlas cells burned (ledger: PC02=4,
// PC06=7; PC07=0).
//
// SCHEDULE (game clock, main.js state): dayN counts whole days, dayT in [0,1)
// is the fraction of the day (06:00 + dayT*24 h; night = dayT >= 0.5, i.e.
// 18:00-06:00; TUN.dayLen 2400 s with 2x night speed). Epoch: dayN 0 == Friday
// (game start dayT 0.1 morning), so day-of-week = (dayN + 5) % 7 with
// Fri=5, Sat=6, Sun=0. Stalls are VISIBLE only when weekend && night; the tick
// toggles group.visible AND the colliders (parked at 1e7 while closed —
// SpatialHash has no per-item remove and query() reads live bbox fields, so a
// far-away AABB is functionally off; unload-time removeColliders still works:
// parked boxes collapse to a single non-existent cell).
//
// PLACEMENT (generated offline, gen_pc11.mjs, deterministic seed 0x11C0DE):
// narrow lanes (Hang Dao halfW 3, Hang Ngang/Duong 2.5) -> wall-hugging row
// INSIDE the lane, lat = halfW - 0.85 (PH01 vangma ground-item precedent in
// the same lane type); leaves a >= 2.05 m walkable centre (checked: min
// opposing front-edge gap 3.52 m, pc11_check PASS). Market front -> band
// OUTSIDE the roadway, lat = halfW + 1.05 (>= 0.4 m off the road edge).
// Per-candidate rejects: building-ring overlap (0.15 m pad), Dong Xuan market
// OBB (3 m pad, landmark dong_xuan_market META), any crossing road/footway/
// steps within 0.9/1.0 m of the footprint (alleys & the front footway stay
// clear), min stall spacing 2.3 m. 189 stalls: HD 56, HN 42, HU 48, MKT 43.
// Doorways: tile pois carry no door data; stalls hug the wall line with the
// crossing-segment filter keeping alley mouths open (documented limitation).
//
// Data: assets/osm/pho_co/PC11.json. Registry: PC01 contract; registration
// deferred by ONE microtask — the registry's bottom `import './pc11.js';` is
// hoisted, and since PC01 f990958b (lazy modStore, Addendum A2) a top-level
// registerPhoCo() is safe too; the microtask is kept because it is harmless
// and works on both PC01 revisions. build() is synchronous per contract; the
// JSON fill lands asynchronously into the returned group; the cols array is
// returned BY REFERENCE and filled async (registry keeps the reference, so
// unload disposes every collider); the fill aborts when the module was
// unloaded before the data arrived (PC01 Addendum A1 guard).
import { registerPhoCo } from './index.js';

const AREAS = {
  HD: { id: 'PC11-HD', x: -152.8, z: -487.2, r: 113.9 }, // Hang Dao
  HN: { id: 'PC11-HN', x: -223.2, z: -651.4, r: 86.3 },  // Hang Ngang
  HU: { id: 'PC11-HU', x: -285.8, z: -808.0, r: 100.5 }, // Hang Duong
  MKT: { id: 'PC11-MKT', x: -306.9, z: -975.0, r: 133.2 }, // Dong Xuan front / Cau Dong spine
};
const TARP = [0x8c3b2e, 0x3b5a72, 0x4a6b46, 0x7a5c3e, 0xa8563e, 0x2e6b5e]; // market-front tarp palette (+2)
const WOOD = [0x7a5c3e, 0x8a6a48, 0x6b4a32];
const GOODS = [0xc8352a, 0xe8b23a, 0x3f7d4e, 0xd46a6a, 0xe5c93f]; // chilli / corn / greens / meat / noodle-cake
const PARK = 1e7; // collider "off" position (far outside any query)

function makeMod(key) {
  const A = AREAS[key];
  registerPhoCo({
    id: A.id,
    area: { x: A.x, z: A.z, r: A.r },
    build(ctx) {
      const THREE = ctx.THREE;
      const group = new THREE.Group();
      group.name = A.id;
      group.visible = false; // closed until the first tick proves weekend-night
      const geos = [];
      const cols = []; // returned by reference; filled async (registry dispose-safe)
      const orig = []; // original bbox of each collider, for open/restore
      let open = false;
      const setOpen = (on) => {
        if (on === open) return;
        open = on;
        group.visible = on;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i], o = orig[i];
          if (on) { c.minx = o[0]; c.maxx = o[1]; c.minz = o[2]; c.maxz = o[3]; }
          else { c.minx = c.maxx = c.minz = c.maxz = PARK; }
        }
      };
      const matSolid = new THREE.MeshStandardMaterial({ roughness: 0.9 });
      const matTarp = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
      const matGoods = new THREE.MeshStandardMaterial({ roughness: 0.8 });
      const matLight = new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffc46b, emissiveIntensity: 2.2 });
      const gTable = new THREE.BoxGeometry(1.3, 0.75, 0.85);
      const gCanopy = new THREE.BoxGeometry(1.5, 0.07, 1.25);
      const gPost = new THREE.BoxGeometry(0.06, 2.1, 0.06);
      const gGoods = new THREE.BoxGeometry(0.3, 0.25, 0.3);
      const gLight = new THREE.SphereGeometry(0.055, 6, 5);
      geos.push(gTable, gCanopy, gPost, gGoods, gLight);
      ctx.load('pho_co/PC11.json').then((D) => {
        if (!group.parent) return; // PC01 Addendum A1: unloaded before data landed
        const items = (D.items || []).filter((it) => it.st === key);
        const col = new THREE.Color();
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v = new THREE.Vector3();
        const p = new THREE.Vector3();
        const put = (mesh, i, x, y, z, yaw, tilt, s) => {
          e.set(tilt || 0, yaw || 0, 0, 'YXZ');
          q.setFromEuler(e);
          v.set(s, s, s);
          p.set(x, y, z);
          m4.compose(p, q, v);
          mesh.setMatrixAt(i, m4);
        };
        const n = items.length;
        const mTable = new THREE.InstancedMesh(gTable, matSolid, n);
        const mCanopy = new THREE.InstancedMesh(gCanopy, matTarp, n);
        const mPost = new THREE.InstancedMesh(gPost, matSolid, n * 2);
        const mGoods = new THREE.InstancedMesh(gGoods, matGoods, n * 2);
        const mLight = new THREE.InstancedMesh(gLight, matLight, n);
        const meshes = [mTable, mCanopy, mPost, mGoods, mLight];
        for (const m of meshes) { m.frustumCulled = false; group.add(m); }
        items.forEach((it, i) => {
          const cy = Math.cos(it.yaw), sy = Math.sin(it.yaw);
          const s = it.s || 1;
          // local -> world: (lx, lz) -> (lx*cy + lz*sy, -lx*sy + lz*cy)
          const W = (lx, lz) => [it.x + lx * cy + lz * sy, it.z - lx * sy + lz * cy];
          put(mTable, i, it.x, 0.375 * s, it.z, it.yaw, 0, s);
          mTable.setColorAt(i, col.setHex(WOOD[i % WOOD.length]));
          put(mCanopy, i, it.x, 2.14 * s, it.z, it.yaw, 0.13, s); // front edge dips ~8 cm
          mCanopy.setColorAt(i, col.setHex(TARP[it.cc % TARP.length]));
          for (let k = 0; k < 2; k++) {
            const lx = k === 0 ? -0.62 : 0.62;
            const [px, pz] = W(lx, 0.5);
            put(mPost, i * 2 + k, px, 1.05 * s, pz, it.yaw, 0, s);
            mPost.setColorAt(i * 2 + k, col.setHex(WOOD[(i + 1) % WOOD.length]));
            const gx = k === 0 ? -0.32 : 0.32, gz = k === 0 ? 0.16 : -0.14;
            const [qx, qz] = W(gx, gz);
            put(mGoods, i * 2 + k, qx, 0.875 * s, qz, it.yaw + (k ? 0.4 : -0.3), 0, s);
            mGoods.setColorAt(i * 2 + k, col.setHex(GOODS[(it.gc + k) % GOODS.length]));
          }
          const [lx2, lz2] = W(0, 0.55);
          put(mLight, i, lx2, 1.98 * s, lz2, 0, 0, s);
          // collider: AABB of the rotated 1.5 x 1.25 footprint, h 2.35
          const hx = Math.abs(cy) * 0.75 + Math.abs(sy) * 0.625;
          const hz = Math.abs(sy) * 0.75 + Math.abs(cy) * 0.625;
          const c = ctx.colliders.add([it.x - hx, 0, it.z - hz], [it.x + hx, 2.35, it.z + hz]);
          cols.push(c);
          orig.push([it.x - hx, it.x + hx, it.z - hz, it.z + hz]);
        });
        for (const m of meshes) {
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
        open = true; // the colliders above were added with REAL bboxes
        setOpen(false); // start closed: park every collider, hide the group
        const w = (window.__pc11 = window.__pc11 || { built: 0, mods: {} });
        w.mods[A.id] = { stalls: n, meshes: meshes.length, cols: cols.length };
        w.built++;
      }).catch((err) => {
        const w = (window.__pc11 = window.__pc11 || { built: 0, mods: {} });
        w.error = A.id + ': ' + String((err && err.message) || err);
      });
      return { group, cols, geos, draws: 5, tick: (t, x, z) => {
        const st = window.GH && window.GH.state;
        if (!st) return;
        const night = st.dayT >= 0.5;
        const dow = ((st.dayN || 0) + 5) % 7; // dayN 0 == Friday; Fri=5 Sat=6 Sun=0
        setOpen(night && (dow === 5 || dow === 6 || dow === 0));
      } };
    },
  });
}

queueMicrotask(() => { for (const k of Object.keys(AREAS)) makeMod(k); });