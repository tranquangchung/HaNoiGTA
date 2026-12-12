// pc22.js — PC22 (WAVE 18): Hoan Kiem weekend walking street.
// Barrier blocks across the ENTERING (non-shore) roads at the 20 real graph
// junctions around Hoan Kiem lake (2.2 m pedestrian gap in every row, arterials
// w>18 m left open), kids' toy cars + busker kits on the lake promenade.
// Open only on weekend evenings by game clock (PC11 convention): dayN 0 ==
// Friday, dow = (dayN+5)%7 in {5,6,0} (Fri/Sat/Sun) && dayT >= 0.45 (~16:48+).
// Closed => group hidden + colliders parked at 1e7 (registry has no per-item
// remove; query() reads live minx/maxx/minz/maxz fields — PC11 pattern).
// 3 InstancedMeshes (budget <= 6): barrier / toy car / busker kit. Each IM is
// ONE merged geometry (parts baked with vertex colors; instanceColor tints the
// toy cars), plain MeshStandardMaterial({vertexColors:true}) — NO shared-atlas
// cells burned (PC11 precedent, atlas ledger stays PC02=4 + PC06=7).
// Data: assets/osm/pho_co/PC22.json (offline gen_pc22.py, FAILS 0).
import { registerPhoCo } from './index.js';

const PARK = 1e7; // collider "off" position (far outside any query)
const AREA = { x: 0, z: 5, r: 370 }; // lake zone; content max dist 359 m

// merged-geometry helpers (no BufferGeometryUtils dependency)
function partGeo(THREE, geo, color, mtx) {
  const gg = geo.index ? geo.toNonIndexed() : geo;
  if (gg !== geo) geo.dispose();
  if (mtx) gg.applyMatrix4(mtx);
  const n = gg.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = color[0]; col[i * 3 + 1] = color[1]; col[i * 3 + 2] = color[2]; }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return gg;
}
function mergeGeos(THREE, list) {
  let total = 0;
  for (const gg of list) total += gg.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2), col = new Float32Array(total * 3);
  let o = 0;
  for (const gg of list) {
    const n = gg.attributes.position.count;
    pos.set(gg.attributes.position.array, o * 3);
    nor.set(gg.attributes.normal.array, o * 3);
    if (gg.attributes.uv) uv.set(gg.attributes.uv.array, o * 2);
    col.set(gg.attributes.color.array, o * 3);
    o += n;
    gg.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

registerPhoCo({
  id: 'PC22',
  area: AREA,
  build(ctx) {
    const THREE = ctx.THREE;
    const g = new THREE.Group(); g.name = 'phoco-PC22';
    const cols = [];      // by reference: late pushes still unload cleanly (A1)
    const geos = [];
    const colOrig = [];   // [minx,maxx,minz,maxz] per collider, for open/restore
    const ims = [];
    let sched = { weekendDow: [5, 6, 0], openFrom: 0.45 };
    let lastOpen = null;

    const setOpen = (on) => {
      g.visible = on;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i], o = colOrig[i];
        if (on) { c.minx = o[0]; c.maxx = o[1]; c.minz = o[2]; c.maxz = o[3]; }
        else { c.minx = c.maxx = c.minz = c.maxz = PARK; }
      }
    };
    const isOpen = () => {
      const st = window.GH && window.GH.state;
      if (!st) return false;
      const dow = ((st.dayN || 0) + 5) % 7; // dayN 0 == Friday; Fri=5 Sat=6 Sun=0
      return sched.weekendDow.indexOf(dow) >= 0 && st.dayT >= sched.openFrom;
    };
    const tick = () => {
      const o = isOpen();
      if (o !== lastOpen) { lastOpen = o; setOpen(o); }
    };

    ctx.load('pho_co/PC22.json').then((D) => {
      if (!g.parent) return; // unloaded before the data landed (A1 guard)
      if (D.schedule) sched = D.schedule;
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const eul = new THREE.Euler();
      const v3 = new THREE.Vector3();
      const s3 = new THREE.Vector3(1, 1, 1);
      const col = new THREE.Color();
      const y0 = (x, z) => (typeof ctx.groundY === 'function' ? ctx.groundY(x, z) : 0);

      const addCol = (x, z, hx, hz, h) => {
        const c = ctx.colliders.add([x - hx, 0, z - hz], [x + hx, h, z + hz]);
        cols.push(c);
        colOrig.push([x - hx, x + hx, z - hz, z + hz]);
      };

      // ---- barrier blocks: concrete box + red top strip, long axis along row
      const bl = D.blocks || [];
      if (bl.length) {
        const bg = mergeGeos(THREE, [
          partGeo(THREE, new THREE.BoxGeometry(1.9, 0.95, 0.5), [0.82, 0.80, 0.74],
            new THREE.Matrix4().makeTranslation(0, 0.475, 0)),
          partGeo(THREE, new THREE.BoxGeometry(1.9, 0.14, 0.56), [0.72, 0.10, 0.08],
            new THREE.Matrix4().makeTranslation(0, 1.0, 0)),
        ]);
        geos.push(bg);
        const im = new THREE.InstancedMesh(bg, mat, bl.length);
        im.name = 'pc22-barriers'; im.frustumCulled = false;
        for (let i = 0; i < bl.length; i++) {
          const it = bl[i];
          const th = it.yaw - Math.PI / 2; // local X (long) aligned with row dir
          eul.set(0, th, 0); q.setFromEuler(eul);
          m4.compose(v3.set(it.x, y0(it.x, it.z), it.z), q, s3);
          im.setMatrixAt(i, m4);
          const cs = Math.abs(Math.cos(th)), sn = Math.abs(Math.sin(th));
          addCol(it.x, it.z, cs * 0.95 + sn * 0.28, sn * 0.95 + cs * 0.28, 1.07);
        }
        im.instanceMatrix.needsUpdate = true;
        g.add(im); ims.push(im);
      }

      // ---- kids' toy cars: body (vertex-white, instanceColor tint) + dark cabin
      const TC = [[0.85, 0.22, 0.15], [0.16, 0.36, 0.78], [0.9, 0.72, 0.12], [0.2, 0.58, 0.26]];
      const tc = D.toycars || [];
      if (tc.length) {
        const tg = mergeGeos(THREE, [
          partGeo(THREE, new THREE.BoxGeometry(0.92, 0.26, 0.5), [1, 1, 1],
            new THREE.Matrix4().makeTranslation(0, 0.26, 0)),
          partGeo(THREE, new THREE.BoxGeometry(0.42, 0.2, 0.44), [0.24, 0.26, 0.3],
            new THREE.Matrix4().makeTranslation(-0.06, 0.49, 0)),
          partGeo(THREE, new THREE.BoxGeometry(0.14, 0.14, 0.52), [0.12, 0.12, 0.12],
            new THREE.Matrix4().makeTranslation(0.3, 0.1, 0)),
          partGeo(THREE, new THREE.BoxGeometry(0.14, 0.14, 0.52), [0.12, 0.12, 0.12],
            new THREE.Matrix4().makeTranslation(-0.3, 0.1, 0)),
        ]);
        geos.push(tg);
        const im = new THREE.InstancedMesh(tg, mat, tc.length);
        im.name = 'pc22-toycars'; im.frustumCulled = false;
        for (let i = 0; i < tc.length; i++) {
          const it = tc[i];
          eul.set(0, it.yaw, 0); q.setFromEuler(eul);
          m4.compose(v3.set(it.x, y0(it.x, it.z), it.z), q, s3);
          im.setMatrixAt(i, m4);
          im.setColorAt(i, col.setRGB(TC[i % TC.length][0], TC[i % TC.length][1], TC[i % TC.length][2]));
          const cs = Math.abs(Math.cos(it.yaw)), sn = Math.abs(Math.sin(it.yaw));
          addCol(it.x, it.z, cs * 0.46 + sn * 0.26, sn * 0.46 + cs * 0.26, 0.6);
        }
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        g.add(im); ims.push(im);
      }

      // ---- busker kits: mat + open case + guitar leaning on it
      const bs = D.buskers || [];
      if (bs.length) {
        const gm = new THREE.Matrix4();
        const kit = mergeGeos(THREE, [
          partGeo(THREE, new THREE.CylinderGeometry(0.85, 0.85, 0.05, 12), [0.55, 0.46, 0.33],
            new THREE.Matrix4().makeTranslation(0, 0.025, 0)),
          partGeo(THREE, new THREE.BoxGeometry(0.62, 0.16, 0.4), [0.3, 0.18, 0.1],
            new THREE.Matrix4().makeTranslation(0.18, 0.13, 0.1)),
          partGeo(THREE, new THREE.BoxGeometry(0.16, 0.85, 0.07), [0.66, 0.45, 0.2],
            gm.makeRotationZ(0.32).setPosition(-0.3, 0.45, -0.1)),
        ]);
        geos.push(kit);
        const im = new THREE.InstancedMesh(kit, mat, bs.length);
        im.name = 'pc22-buskers'; im.frustumCulled = false;
        for (let i = 0; i < bs.length; i++) {
          const it = bs[i];
          eul.set(0, it.yaw, 0); q.setFromEuler(eul);
          m4.compose(v3.set(it.x, y0(it.x, it.z), it.z), q, s3);
          im.setMatrixAt(i, m4);
          addCol(it.x, it.z, 0.5, 0.42, 0.95); // case + guitar footprint
        }
        im.instanceMatrix.needsUpdate = true;
        g.add(im); ims.push(im);
      }

      // start in the schedule state (colliders above were added with REAL bboxes).
      // lastOpen reset: the registry may have ticked us (cols still empty) before
      // the data landed, which would otherwise skip this first setOpen.
      lastOpen = null;
      tick();
    }).catch(() => { /* data missing: group stays empty + hidden */ });

    g.visible = false; // closed until the clock says otherwise
    return { group: g, cols, draws: 3, geos, tick };
  },
});