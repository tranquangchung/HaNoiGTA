// pq09.js — PQ09 (WAVE 19 OLD QUARTER ROUND 2): dawn wet market on Hàng Be
// (narrow 4.5 m market lane: fish tubs, veg crates, woven baskets) and the
// breakfast food alley on Cầu Gỗ (kerb-band trays + crates). Facts: Hàng Be is
// the Old Quarter's wet-market street (sạp chợ dawn trade, baskets/fish tubs/
// vegetable crates per the task spec); Cầu Gỗ is the breakfast-alley lane. All goods
// are generic produce — no real people, no brands.
// Data: assets/osm/pho_co/PQ09.json (all placements precomputed offline by
// gen/pq09_gen.mjs from a runtime census of the engine's own facade-line
// anchors + replayed sidewalk-life props; 0 clearance violations).
// Draws: 5 (4 goods InstancedMeshes + 1 canopy-stall InstancedMesh) — budget 6.
// Stalls reuse PH19's stallGeo (decor_props_ph19.js, sạp chợ, visual only).
// NO colliders: goods are low (<=0.35 m) and stalls follow the PH19
// collider-free precedent — nothing may block the 4.5 m Hàng Be lane
// (stalls sit 0.95 m off the facade, >=2.75 m of lane stays passable).
// Contract: PC01/CONTRACT.md — one registerPhoCo call, one import line.
import { registerPhoCo } from './index.js';
import { stallGeo } from '../decor_props_ph19.js';

// ---- tiny geometry helpers (same family as pc04.js, but merge CORRECTLY:
// three's primitives are INDEXED, so a raw attribute concatenation would draw
// a soup of wrong triangles — every part is expanded via toNonIndexed() first,
// exactly like PH19's stallGeo does before mergeGeometries) ----
// wrap a UV component into [0,1): three's PolyhedronGeometry seam faces emit
// uv values outside [0,1] (icosahedron uv.x reaches ~1.088), which would bleed
// into neighbouring atlas cells
function wrap1(v) { v -= Math.floor(v); return v; }
function remapUV(g, cell) { // geometry UVs -> atlas cell rect
  const uv = g.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, cell.u0 + wrap1(uv.getX(i)) * (cell.u1 - cell.u0),
      cell.v0 + wrap1(uv.getY(i)) * (cell.v1 - cell.v0));
  }
  uv.needsUpdate = true;
}
// merge parts [{g, x, y, z, c}] into ONE non-indexed geometry: translate,
// bake flat vertex colour c, remap UVs into the atlas cell
function mergeColored(THREE, parts, cell) {
  const src = parts.map((p) => (p.g.index ? p.g.toNonIndexed() : p.g));
  let n = 0;
  for (const g of src) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  src.forEach((g, pi) => {
    const p = parts[pi], gp = g.attributes.position;
    const gn = g.attributes.normal, gu = g.attributes.uv;
    const c = new THREE.Color(p.c);
    const dx = p.x || 0, dy = p.y || 0, dz = p.z || 0; // parts may pre-translate
    for (let i = 0; i < gp.count; i++) {
      const k = o + i;
      pos[k * 3] = gp.getX(i) + dx; pos[k * 3 + 1] = gp.getY(i) + dy; pos[k * 3 + 2] = gp.getZ(i) + dz;
      nor[k * 3] = gn.getX(i); nor[k * 3 + 1] = gn.getY(i); nor[k * 3 + 2] = gn.getZ(i);
      if (gu) {
        uvs[k * 2] = cell.u0 + wrap1(gu.getX(i)) * (cell.u1 - cell.u0);
        uvs[k * 2 + 1] = cell.v0 + wrap1(gu.getY(i)) * (cell.v1 - cell.v0);
      }
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    o += gp.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// HOISTED-IMPORT TDZ (pc04.js:107): defer registration one microtask so the
// registry body has evaluated before registerPhoCo() fires.
queueMicrotask(() => registerPhoCo({
  id: 'PQ09',
  // must match D.area in PQ09.json (generator: min circle over all items + 3 m)
  area: { x: 9.9, z: -459.4, r: 156 },
  build(ctx) {
    const THREE = ctx.THREE;
    const group = new THREE.Group();
    group.name = 'PQ09';
    const h = { group, cols: [], geos: [], draws: 5 };
    // populate is async (fetch); guard against post-unload races in populate()
    ctx.load('pho_co/PQ09.json').then((D) => populate(ctx, D, h))
      .catch((e) => {
        console.error('PQ09: data load failed', e);
        const P = (typeof window !== 'undefined') && window.__phoco;
        if (P && P.errors.length < 20) P.errors.push('PQ09: ' + String((e && e.message) || e).slice(0, 100));
      });
    return h;
  },
}));

// ---- populate: 5 draws from the precomputed JSON ----
function populate(ctx, D, h) {
  const { THREE, atlas } = ctx;
  if (!h.group.parent) return; // unloaded before the fetch resolved: drop it
  // near-white mottled cell so the baked vertex colours stay vivid (the atlas
  // map multiplies; PC04's mid-grey cell darkened its palette)
  const cell = atlas.alloc((g, c) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, c, c);
    let s = 987654321;
    for (let i = 0; i < 500; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const v = 222 + (s % 26);
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      g.fillRect((s >>> 8) % c, (s >>> 16) % c, 2 + (s % 3), 2 + (s % 3));
    }
  });
  if (!cell) { console.error('PQ09: atlas full'); return; }
  const mat = atlas.material();
  const group = h.group;
  const R9 = Math.PI / 2;

  // t0 woven basket: tapered body + dark inner disc (produce shadow)
  const bg = mergeColored(THREE, [
    { g: new THREE.CylinderGeometry(0.26, 0.20, 0.22, 9).translate(0, 0.11, 0), c: 0xc9a86b },
    { g: new THREE.CircleGeometry(0.235, 9).rotateX(-R9).translate(0, 0.222, 0), c: 0x8a6f42 },
  ], cell);
  // t1 fish tub: grey-blue basin + water surface just below the rim
  const tg = mergeColored(THREE, [
    { g: new THREE.CylinderGeometry(0.34, 0.30, 0.26, 10).translate(0, 0.13, 0), c: 0x5f7d8c },
    { g: new THREE.CircleGeometry(0.31, 10).rotateX(-R9).translate(0, 0.245, 0), c: 0x39586b },
  ], cell);
  // t2 veg crate: open box + three produce heaps (green / tomato / pumpkin)
  const cg = mergeColored(THREE, [
    { g: new THREE.BoxGeometry(0.52, 0.30, 0.36).translate(0, 0.15, 0), c: 0x9a7b4f },
    { g: new THREE.IcosahedronGeometry(0.09, 0).translate(-0.14, 0.33, -0.05), c: 0x6f9e4a },
    { g: new THREE.IcosahedronGeometry(0.09, 0).translate(0.03, 0.33, 0.07), c: 0xc25b3a },
    { g: new THREE.IcosahedronGeometry(0.09, 0).translate(0.16, 0.32, -0.03), c: 0xd9a441 },
  ], cell);
  // t3 breakfast tray: round lacquer tray + five small produce/fish mounds
  const vg = mergeColored(THREE, [
    { g: new THREE.CylinderGeometry(0.30, 0.30, 0.035, 10).translate(0, 0.018, 0), c: 0xd2b078 },
    { g: new THREE.IcosahedronGeometry(0.055, 0).translate(0, 0.07, 0), c: 0xe07b00 },
    { g: new THREE.IcosahedronGeometry(0.055, 0).translate(0.13, 0.065, 0.05), c: 0x9fb4c0 },
    { g: new THREE.IcosahedronGeometry(0.055, 0).translate(-0.12, 0.065, 0.08), c: 0x6f9e4a },
    { g: new THREE.IcosahedronGeometry(0.055, 0).translate(-0.06, 0.065, -0.13), c: 0xc0392b },
    { g: new THREE.IcosahedronGeometry(0.055, 0).translate(0.10, 0.065, -0.10), c: 0xd9c36a },
  ], cell);
  // t4 canopy stall: PH19 sạp chợ — colours already baked, UVs -> our cell
  const sg = stallGeo(THREE);
  remapUV(sg, cell);

  const lists = [[], [], [], [], []];
  for (const [t, x, z, yaw, y, s] of D.items) lists[t].push([x, y, z, yaw, s]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const inst = (name, geo, list) => { // list entries [x,y,z,yaw,s]
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = name;
    list.forEach((e, i) => {
      q.setFromAxisAngle(up, e[3]);
      pv.set(e[0], e[1], e[2]);
      sv.set(e[4], e[4], e[4]);
      m4.compose(pv, q, sv);
      im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    im.userData.noCast = true;
    group.add(im); h.geos.push(geo);
  };
  inst('PQ09-baskets', bg, lists[0]);
  inst('PQ09-tubs', tg, lists[1]);
  inst('PQ09-crates', cg, lists[2]);
  inst('PQ09-trays', vg, lists[3]);
  inst('PQ09-stalls', sg, lists[4]);
  // colliders: NONE (h.cols stays []) — see header: lane must stay passable.
}