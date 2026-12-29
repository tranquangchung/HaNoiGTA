// 39_trim.js — render-cost trimming that does not change what the player sees.
//  - decimate()/decimateSkinned(): low-polygon copies for distant objects
//    (vertex clustering: every vertex in one grid cell becomes one vertex);
//  - createTrim(ctx).frame(): hides things that are only a pixel or two on
//    screen, thins the big static instance batches by distance, uses lighter
//    rigs for distant people and stops one material being shared by draw kinds
//    that need different shader programs (three.js re-derives the program key
//    on every such switch);
//  - matrix updates skip hidden sub-trees (see patch below).
import * as THREE from 'three';

// ---- hidden sub-trees need no world matrices -------------------------------
// three.js walks the whole scene every frame, hidden rigs (60 bones each)
// included. The skipped node keeps matrixWorldNeedsUpdate, so the first frame
// it is visible again forces the update through all of its children.
// getWorldPosition()/localToWorld() refresh their own ancestors and still work.
const baseUMW = THREE.Object3D.prototype.updateMatrixWorld;
if (!baseUMW.__trim) {
  const umw = function (force) {
    if (this.parent !== null && (this.visible === false || this.trimHold === true)) {
      if (this.matrixAutoUpdate) this.updateMatrix();
      this.matrixWorldNeedsUpdate = true;
      return;
    }
    baseUMW.call(this, force);
  };
  umw.__trim = true;
  THREE.Object3D.prototype.updateMatrixWorld = umw;
}

// ---- geometry decimation ---------------------------------------------------
// tri(i) -> source vertex of corner i. Returns [corner list, cluster of vertex].
function cluster(geo, cell) {
  const P = geo.attributes.position, I = geo.index;
  const n = P.count, nc = I ? I.count : n;
  const ids = new Map(), cl = new Int32Array(n);
  const sum = [];
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const k = (Math.round(x / cell) + 4096) * 67108864 + (Math.round(y / cell) + 4096) * 8192 + Math.round(z / cell) + 4096;
    let c = ids.get(k);
    if (c === undefined) { c = sum.length / 4; ids.set(k, c); sum.push(0, 0, 0, 0); }
    cl[i] = c;
    sum[c * 4] += x; sum[c * 4 + 1] += y; sum[c * 4 + 2] += z; sum[c * 4 + 3]++;
  }
  const seen = new Set(), keep = [], C = sum.length / 4;
  for (let i = 0; i + 2 < nc; i += 3) {
    const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
    let p = cl[a], q = cl[b], r = cl[c];
    if (p === q || q === r || p === r) continue;
    while (p > q || p > r) { const t = p; p = q; q = r; r = t; }   // rotate, winding kept
    const k = (p * C + q) * C + r;
    if (seen.has(k)) continue;
    seen.add(k); keep.push(a, b, c);
  }
  return { keep, cl, sum };
}
// Static geometry -> non-indexed low copy with flat normals.
export function decimate(geo, cell) {
  const { keep, cl, sum } = cluster(geo, cell);
  const n = keep.length, pos = new Float32Array(n * 3), src = geo.attributes.color;
  const col = src ? new Float32Array(n * 3) : null;
  for (let i = 0; i < n; i++) {
    const c = cl[keep[i]] * 4, w = sum[c + 3];
    pos[i * 3] = sum[c] / w; pos[i * 3 + 1] = sum[c + 1] / w; pos[i * 3 + 2] = sum[c + 2] / w;
    if (col) { col[i * 3] = src.getX(keep[i]); col[i * 3 + 1] = src.getY(keep[i]); col[i * 3 + 2] = src.getZ(keep[i]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Skinned geometry with clothing ranges [{role,start,count}] -> low copy + its
// ranges. Each cluster takes position and bone weights of the member nearest
// to the cluster mean, so skinning stays consistent across the seam.
export function decimateSkinned(geo, parts, cell) {
  const { keep, cl, sum } = cluster(geo, cell);
  const A = geo.attributes, P = A.position, C = sum.length / 4;
  const rep = new Int32Array(C).fill(-1), best = new Float32Array(C).fill(Infinity);
  for (let i = 0; i < P.count; i++) {
    const c = cl[i], w = sum[c * 4 + 3];
    const d = (P.getX(i) - sum[c * 4] / w) ** 2 + (P.getY(i) - sum[c * 4 + 1] / w) ** 2 + (P.getZ(i) - sum[c * 4 + 2] / w) ** 2;
    if (d < best[c]) { best[c] = d; rep[c] = i; }
  }
  const partOf = (v) => { for (let k = 0; k < parts.length; k++) if (v >= parts[k].start && v < parts[k].start + parts[k].count) return k; return 0; };
  const by = parts.map(() => []);
  for (let i = 0; i < keep.length; i += 3) by[partOf(keep[i])].push(keep[i], keep[i + 1], keep[i + 2]);
  const order = [], ranges = [];
  by.forEach((l, k) => { ranges.push({ role: parts[k].role, start: order.length, count: l.length }); for (const v of l) order.push(v); });
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(A)) {
    const s = A[name], at = new THREE.BufferAttribute(new s.array.constructor(order.length * s.itemSize), s.itemSize, s.normalized);
    const shared = name === 'position' || name === 'skinIndex' || name === 'skinWeight';
    for (let i = 0; i < order.length; i++) {
      const v = shared ? rep[cl[order[i]]] : order[i];
      for (let c = 0; c < s.itemSize; c++) at.setComponent(i, c, s.getComponent(v, c));
    }
    g.setAttribute(name, at);
  }
  return { geo: g, parts: ranges };
}

// ---- shared shadow materials, one per draw kind ------------------------------
let depthMats = null;
function depthFor(o) {
  if (!depthMats) {
    const mk = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthMats = { i: mk(), s: mk(), b: mk() };
  }
  return o.isInstancedMesh ? depthMats.i : o.isSkinnedMesh ? depthMats.s : o.isBatchedMesh ? depthMats.b : null;
}
const drawKind = (o) => (o.isBatchedMesh ? 'b' : o.isSkinnedMesh ? 's' : o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : 'm');

// ---- static instance batches: one draw per kind, only what is worth drawing ----
// The city builder splits every kind (walls, awnings, crates, trees...) into
// 512 m cells, one draw each. Batch gathers all cells of a kind back into ONE
// instanced mesh and keeps in it only the 48 m tiles that can be seen: ahead of
// the camera or close enough to throw a shadow into view, and near enough that
// the item is more than a pixel or two (k * sqrt(silhouette area), k = 450 is
// about 2 px² at 790 px height). Past lodR the item uses a simpler shape.
// The source meshes stay in the scene, hidden, as the untouched full record
// (30_player.js indexes them for the camera boom).
const CELL = 48, FULL = 1e9, NEAR = 130;
const _sz = new THREE.Vector3();
function lowOf(g, spec) {
  if (spec.low === 'cyl') {
    const c = new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1, !spec.cap).translate(0, 0.5, 0).toNonIndexed();
    c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 3).fill(1), 3));
    return c;
  }
  return decimate(g, spec.low);
}
const byQ = (a, b) => (a.q || 0) - (b.q || 0);
class Batch {
  constructor(list, spec, kind, lowOn) {
    const src0 = list[0], g = src0.geometry;
    this.kind = kind;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingSphere) g.computeBoundingSphere();
    const sz = g.boundingBox.getSize(_sz), gr = g.boundingSphere.radius + g.boundingSphere.center.length();
    const n = list.reduce((s, m) => s + m.instanceMatrix.count, 0);
    this.src = list; this.n = n; this.spec = spec; this.k = spec.k;
    const M = this.M = new Float32Array(n * 16);
    const C = this.C = src0.instanceColor ? new Float32Array(n * 3) : null;
    const extra = Object.keys(g.attributes).filter((a) => g.attributes[a].isInstancedBufferAttribute);
    this.X = extra.map((a) => ({ a, size: g.attributes[a].itemSize, data: new Float32Array(n * g.attributes[a].itemSize) }));
    this.rank = new Float32Array(n);                 // roofs.js: quality tier = rank prefix of each source
    const cells = new Map();
    let i = 0;
    for (const m of list) {
      const cnt = m.instanceMatrix.count;
      M.set(m.instanceMatrix.array, i * 16);
      if (C) C.set(m.instanceColor.array.subarray(0, cnt * 3), i * 3);
      for (const x of this.X) x.data.set(m.geometry.attributes[x.a].array.subarray(0, cnt * x.size), i * x.size);
      for (let q = 0; q < cnt; q++, i++) {
        this.rank[i] = q / cnt;
        const o = i * 16, x = M[o + 12], y = M[o + 13], z = M[o + 14];
        const a = Math.hypot(M[o], M[o + 1], M[o + 2]), b = Math.hypot(M[o + 4], M[o + 5], M[o + 6]), c = Math.hypot(M[o + 8], M[o + 9], M[o + 10]);
        const d = [sz.x * a, sz.y * b, sz.z * c].sort((p, r) => r - p);
        const key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
        let e = cells.get(key);
        if (!e) cells.set(key, e = { ids: [], x0: x, x1: x, y0: y, y1: y, z0: z, z1: z, r: 0, d: 0, on: 0 });
        e.ids.push(i);
        e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y);
        e.z0 = Math.min(e.z0, z); e.z1 = Math.max(e.z1, z);
        e.r = Math.max(e.r, gr * Math.max(a, b, c)); e.d = Math.max(e.d, spec.k ? spec.k * Math.sqrt(d[0] * d[1]) : FULL);
      }
    }
    this.cells = [...cells.values()];
    this.near = this.make(g, n);
    // Low: tree batches without a texture also get a decimated far copy
    const sm = src0.material;
    this.far = spec.low ? this.make(lowOf(g, spec), n)
      : (lowOn && LOWDEC[kind] && !(sm && (sm.map || sm.emissiveMap || sm.alphaMap))) ? this.make(lowOf(g, { low: LOWDEC[kind] }), n) : null;
    for (const m of list) m.visible = false;
  }
  make(geo, n) {
    const s = this.src[0];
    if (this.X.length) {
      const g = new THREE.BufferGeometry();
      for (const a of Object.keys(geo.attributes)) g.setAttribute(a, geo.attributes[a]);
      if (geo.index) g.setIndex(geo.index);
      for (const x of this.X) g.setAttribute(x.a, new THREE.InstancedBufferAttribute(new Float32Array(n * x.size), x.size).setUsage(THREE.DynamicDrawUsage));
      geo = g;
    }
    const m = new THREE.InstancedMesh(geo, s.material, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.C) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    m.name = 'trim.' + s.name.replace(/#.*/, '');
    m.castShadow = s.castShadow; m.receiveShadow = s.receiveShadow;
    m.customDepthMaterial = s.customDepthMaterial;
    m.layers.mask = s.layers.mask; m.renderOrder = s.renderOrder;
    m.userData.noCast = !s.castShadow; m.userData.trimmed = true;
    m.boundingSphere = new THREE.Sphere();
    m.visible = false;
    s.parent.add(m);
    return m;
  }
  // v: camera position, horizontal forward (fx, fz) and tangent of the half
  // angle to keep, or wide = everything around the camera
  update(v, force) {
    let dirty = force;
    this.vx = v.x; this.vz = v.z;
    let L2 = this.spec.lodR || 0;
    // Low: the decimated far copy (if any) kicks in sooner
    if (lowOn && this.far) L2 = L2 ? Math.min(L2, LOWLOD) : LOWLOD;
    const cap = lowOn ? LOWD[this.kind] : 0;
    for (const e of this.cells) {
      const dx = Math.max(e.x0 - v.x, 0, v.x - e.x1), dz = Math.max(e.z0 - v.z, 0, v.z - e.z1);
      const d = Math.sqrt(dx * dx + dz * dz);
      let on = d < (e.on ? e.d * 1.05 + 4 : e.d);
      if (on && cap && d > cap) on = false;   // VIEC code152: small stuff far away goes on Low
      if (on && d > NEAR && !v.wide) {
        const cx = (e.x0 + e.x1) / 2 - v.x, cz = (e.z0 + e.z1) / 2 - v.z, r = Math.hypot(e.x1 - e.x0, e.z1 - e.z0) / 2 + e.r;
        const f = cx * v.fx + cz * v.fz, s = Math.abs(cx * v.fz - cz * v.fx);
        // distance outside the two side planes of the (widened) view wedge
        on = s * v.cos - f * v.sin < r;
      }
      const st = !on ? 0 : L2 && d > (e.on === 2 ? L2 * 0.9 : L2) ? 2 : 1;
      if (st !== e.on) { e.on = st; dirty = true; }
    }
    if (!dirty) return;
    const keep = this.src[0].userData.keep;
    this.fill(this.near, 1, keep === undefined ? 2 : keep);
    if (this.far) this.fill(this.far, 2, keep === undefined ? 2 : keep);
  }
  fill(m, st, keep) {
    // nearest cells first: what they hide is then rejected before it is shaded
    const vx = this.vx, vz = this.vz;
    for (const e of this.cells) if (e.on === st) e.q = ((e.x0 + e.x1) / 2 - vx) ** 2 + ((e.z0 + e.z1) / 2 - vz) ** 2;
    this.cells.sort(byQ);
    const M = this.M, C = this.C, D = m.instanceMatrix.array, DC = C ? m.instanceColor.array : null;
    let n = 0, x0 = FULL, x1 = -FULL, y0 = FULL, y1 = -FULL, z0 = FULL, z1 = -FULL, r = 0;
    for (const e of this.cells) {
      if (e.on !== st) continue;
      for (const i of e.ids) {
        if (this.rank[i] >= keep) continue;
        for (let q = 0, s = i * 16, d = n * 16; q < 16; q++) D[d + q] = M[s + q];
        if (DC) { DC[n * 3] = C[i * 3]; DC[n * 3 + 1] = C[i * 3 + 1]; DC[n * 3 + 2] = C[i * 3 + 2]; }
        for (const x of this.X) for (let q = 0, a = m.geometry.attributes[x.a].array; q < x.size; q++) a[n * x.size + q] = x.data[i * x.size + q];
        n++;
      }
      x0 = Math.min(x0, e.x0); x1 = Math.max(x1, e.x1); y0 = Math.min(y0, e.y0); y1 = Math.max(y1, e.y1);
      z0 = Math.min(z0, e.z0); z1 = Math.max(z1, e.z1); r = Math.max(r, e.r);
    }
    m.count = n; m.visible = n > 0;
    if (!n) return;
    m.boundingSphere.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.boundingSphere.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + r;
    const up = (a, c) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * c); a.needsUpdate = true; };
    up(m.instanceMatrix, 16);
    if (DC) up(m.instanceColor, 3);
    for (const x of this.X) up(m.geometry.attributes[x.a], x.size);
  }
}
// k: see Batch (none = always drawn, these make the skyline); low/lodR: simpler
// shape past that distance (metres of clustering grid, or a 4-sided cylinder)
const LI = {
  facade: {}, shop: {}, roofC: {}, roofT: {}, treeT: {}, treeC: {}, willT: {}, willC: {}, kapokT: {}, kapokF: {},
  band: { k: 450 }, capSlp: { k: 450 }, plant: { k: 420 }, stool: { k: 420 }, goods: { k: 420 }, paraBal: { k: 520 },
  awPost: { k: 420, low: 'cyl', lodR: 40 }, rpost: { k: 420, low: 'cyl', lodR: 60 }, tank: { k: 500, low: 'cyl', cap: 1, lodR: 90 },
  crop: { k: 420, low: 0.35, lodR: 70 }, cartBody: { k: 500 }, cartCan: { k: 500 }, wpole: { k: 520 },
};

// VIEC code152 — Low preset only: small clutter stops being drawn past these
// ranges (metres from the camera to the nearest cell edge). Houses, shops,
// roofs, trees and ground are NOT in this list: the streets must not go bare.
const LOWD = { paraBal: 35, band: 45, capSlp: 35, plant: 35, stool: 35, goods: 35, awPost: 35,
  cartBody: 45, cartCan: 45, rpost: 40, tank: 90, crop: 35, wpole: 45,
  'g:crowd': 35, 'g:props': 40 };   // unnamed thin batches keyed by group (kerb pots, shop props)
// tree kinds get a decimated far copy on Low, past LOWLOD metres (silhouette kept)
const LOWDEC = { treeT: 0.5, treeC: 0.5, willT: 0.5, willC: 0.5, kapokT: 0.5, kapokF: 0.5 };
const LOWLOD = 50;
let lowOn = false;   // set by createTrim.frame() from the perf addon's quality

const RIG_FAR = 240, RIG_LOW = 14, RIG_CAST = 55;
// Draw order. three.js sorts solid things by material id, so the ground was
// shaded first and then painted over by every house. Houses go first, the wide
// ground sheets last and in their old order (some are coplanar and rely on it).
// Same picture, fewer pixels shaded twice.
const FIRST = /^(trim\.)?LI\.(facade|shop|roofC)/;
function drawRank(o) {
  const u = o.userData;
  if (u.drawRank !== undefined) return u.drawRank;
  let r = 1;
  const g = o.geometry;
  if (FIRST.test(o.name)) r = 0;
  else if (g && g.attributes.position && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh) {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox;
    if (b.max.x - b.min.x > 300 && b.max.z - b.min.z > 300 && b.max.y - b.min.y < 12) r = 2;
  }
  return (u.drawRank = r);
}
export function opaqueOrder(a, b) {
  return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || drawRank(a.object) - drawRank(b.object) ||
    a.material.id - b.material.id || a.z - b.z || a.id - b.id;
}

export function createTrim(ctx) {
  const { scene, camera } = ctx;
  if (ctx.renderer && ctx.renderer.setOpaqueSort) ctx.renderer.setOpaqueSort(opaqueOrder);
  const batches = [], view = { x: FULL, z: FULL, fx: 0, fz: 1, cos: 0, sin: 1, wide: true, wide0: null };
  let small = [], rigs = [], dyn = [], found = null, scanT = 0, tickT = 0, ready = false, tx = FULL, tz = FULL;
  const kinds = new WeakMap(), onView = [];

  // A mesh gets its own view of a shared material when another draw kind uses
  // that material too. The view inherits every property live (Object.create),
  // so later edits of the original (night glow, wetness, late maps) still apply.
  function splitMaterial(o) {
    const m = o.material;
    if (!m || Array.isArray(m) || m.isShaderMaterial) return;
    const base = m.trimBase || m, k = drawKind(o);
    let e = kinds.get(base);
    if (!e) kinds.set(base, e = { first: k });
    if (e.first === k) { if (m !== base) o.material = base; return; }
    if (!e[k]) {
      const v = Object.create(base);
      // ids order the opaque draws, and coplanar ground plates rely on that order:
      // stay right next to the original
      Object.defineProperty(v, 'id', { value: base.id + 0.1 * Object.keys(e).length });
      v.trimBase = base; v._listeners = undefined;
      e[k] = v;
    }
    if (o.material !== e[k]) o.material = e[k];
  }
  function smallOk(o) {
    const m = o.material;
    if (!m || Array.isArray(m) || m.isShaderMaterial || m.isMeshBasicMaterial || m.transparent || m.depthTest === false) return false;
    if (o.renderOrder !== 0 || (m.emissive && m.emissiveIntensity > 1 && m.emissive.getHex())) return false;
    if (!o.geometry || !o.geometry.attributes.position) return false;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    return o.geometry.boundingSphere.radius < 12;
  }
  function visit(o) {
    if (o.userData.char) { rigs.push(o.userData.char); return; }
    if (o.isMesh) {
      splitMaterial(o);
      const m = o.material;
      if (o.castShadow && m && !m.alphaMap && !(m.alphaTest > 0) && !m.displacementMap && o.customDepthMaterial === undefined) {
        const d = depthFor(o); if (d) o.customDepthMaterial = d;
      }
      if (o.isInstancedMesh) {
        const nm = /^LI\.(\w+)/.exec(o.name), spec = o.userData.thin || (nm && LI[nm[1]]);
        if (spec && o.visible && !o.userData.taken) {
          // a batch draws with ONE material: meshes that differ in it (the 8 shop
          // sign pictures) must not share a batch, or every sign shows the first one
          let kind = nm ? nm[1] : o.name.replace(/#.*/, '');
          // VIEC code152: unnamed thin meshes (kerb clutter, shop props) get a
          // group-based kind so Low can cull them by distance like the named ones
          if (!kind) kind = 'g:' + ((o.parent && o.parent.name) || '?');
          const key = [kind, o.geometry.uuid, o.castShadow, o.receiveShadow, !!o.instanceColor, o.parent.uuid, o.material.uuid].join();
          let f = found.get(key);
          if (!f) found.set(key, f = { spec, kind, list: [] });
          f.list.push(o);
        } else if (o.instanceMatrix.usage === THREE.DynamicDrawUsage && !o.userData.trimmed && !o.name.startsWith('dressing_')) dyn.push(o);
      } else if (!o.isSkinnedMesh && !o.isBatchedMesh && smallOk(o)) small.push(o);
    }
    const c = o.children;
    for (let i = 0; i < c.length; i++) visit(c[i]);
  }
  function rescan() {
    small = []; rigs = []; dyn = []; found = new Map();
    visit(scene);
    for (const f of found.values()) {
      if (f.list.reduce((s, m) => s + m.instanceMatrix.count, 0) < 24) continue;
      for (const m of f.list) m.userData.taken = true;
      const b = new Batch(f.list, f.spec, f.kind, lowOn);
      batches.push(b);
      splitMaterial(b.near); if (b.far) splitMaterial(b.far);
      b.update(view, true);
    }
  }
  // The view wedge is refreshed when the camera moved 6 m or turned 10 degrees;
  // it is 22 degrees wider than the picture on each side, so nothing pops in.
  const _f = new THREE.Vector3();
  function look(cam) {
    cam.getWorldDirection(_f);
    const e = cam.matrixWorld.elements, x = e[12], z = e[14], h = Math.hypot(_f.x, _f.z);
    const wide = h < 0.6 || !cam.isPerspectiveCamera;       // looking steeply up or down
    const fx = wide ? 0 : _f.x / h, fz = wide ? 1 : _f.z / h;
    if ((x - view.x) ** 2 + (z - view.z) ** 2 < 36 && wide === view.wide0 && fx * view.fx + fz * view.fz > 0.985) return;
    // a pitched camera sees a wider strip of ground: widen with the tilt
    const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect / Math.max(0.6, h)) + 0.38;
    Object.assign(view, { x, z, fx, fz, wide: wide || half > 1.45, cos: Math.cos(half), sin: Math.sin(half) });
    view.wide0 = wide;
    for (const b of batches) b.update(view, false);
    for (const f of onView) f(view);
  }
  // is a circle on the ground inside the (widened) view wedge?
  function sees(x, z, r) {
    if (view.wide) return true;
    const cx = x - view.x, cz = z - view.z;
    return Math.abs(cx * view.fz - cz * view.fx) * view.cos - (cx * view.fx + cz * view.fz) * view.sin < r;
  }
  // Dynamic batches upload only their live prefix, and an empty one is skipped.
  function prefix(o) {
    if (o.count === 0 ? o.trimEmpty === undefined : o.trimEmpty !== undefined) {
      if (o.count === 0) { o.trimEmpty = o.layers.mask; o.layers.mask = 0; } else { o.layers.mask = o.trimEmpty; o.trimEmpty = undefined; }
    }
    for (let k = 0; k < 2; k++) {
      const a = k ? o.instanceColor : o.instanceMatrix;
      if (!a || a.version === a.trimV) continue;
      const first = a.trimV === undefined;
      a.trimV = a.version;
      if (!first && a.updateRanges.length === 0 && o.count < o.instanceMatrix.count) a.addUpdateRange(0, o.count * a.itemSize);
    }
  }
  // runs inside renderer.render(), when the camera is final for this frame
  const prevHook = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, cam, rt) {
    prevHook.call(this, r, s, cam, rt);
    if (!ready || cam !== camera) return;
    look(cam);
    for (let i = 0; i < dyn.length; i++) prefix(dyn[i]);
  };

  function rigTick(c, px, py, pz, self) {
    const e = c.group.matrixWorld.elements;
    if (e[12] === 0 && e[14] === 0) return;                 // just made, not placed yet: not "far away"
    const d2 = (e[12] - px) ** 2 + (e[13] - py) ** 2 + (e[14] - pz) ** 2;
    if (c.managed || c === self) return;                    // crowd rigs: CharRenderer does this itself
    const far = d2 > RIG_FAR * RIG_FAR;
    if (far !== !!c.trimFar) { c.trimFar = far; for (const k of c.group.children) k.visible = !far; }
    if (far) return;
    c.setLod(d2 > RIG_LOW * RIG_LOW * (c.lod ? 1 : 1.3) ? 1 : 0);
    c.setCast(d2 < RIG_CAST * RIG_CAST * (c.cast === false ? 1 : 1.3));
  }
  function tick() {
    const p = camera.position, px = p.x, py = p.y, pz = p.z;
    tx = px; tz = pz;
    for (let i = 0; i < small.length; i++) {
      const o = small[i], e = o.matrixWorld.elements;
      const s2 = Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
      const lim = 480 * o.geometry.boundingSphere.radius * Math.sqrt(s2) + 12;
      const d2 = (e[12] - px) ** 2 + (e[13] - py) ** 2 + (e[14] - pz) ** 2;
      const off = o.trimMask !== undefined;
      if (!off && d2 > lim * lim * 1.1) { o.trimMask = o.layers.mask; o.layers.mask = 0; }
      else if (off && d2 < lim * lim) { o.layers.mask = o.trimMask; o.trimMask = undefined; }
    }
    const self = ctx.player && ctx.player.pchar;
    for (let i = 0; i < rigs.length; i++) rigTick(rigs[i], px, py, pz, self);
  }
  return {
    view, sees,
    onView(f) { onView.push(f); },       // called while rendering, when the wedge moved
    frame(dt) {
      if (!ctx.state.started) return;
      const pa = ctx.addons && ctx.addons.find((a) => a && a.id === 'perf');
      lowOn = !!pa && pa.quality === 'low';
      scanT -= dt; tickT -= dt;
      const p = camera.position;
      const jump = (p.x - tx) ** 2 + (p.z - tz) ** 2 > 400;
      if (!ready || scanT <= 0) { ready = true; scanT = 4; rescan(); }
      if (jump || tickT <= 0) { tickT = 0.2; tick(); }
    },
    // the owner changed userData.keep of a source mesh (roofs.js quality tier)
    refresh(mesh) { for (const b of batches) if (b.src.includes(mesh)) { if (mesh === b.src[0]) b.update(view, true); return true; } return false; },
    stats() {
      return { batches: batches.length, drawn: batches.reduce((a, b) => a + b.near.count + (b.far ? b.far.count : 0), 0), total: batches.reduce((a, b) => a + b.n, 0),
        small: small.length, hidden: small.filter((o) => o.trimMask !== undefined).length, rigs: rigs.length, dyn: dyn.length };
    },
  };
}
