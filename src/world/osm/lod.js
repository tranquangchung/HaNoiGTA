// osm/lod.js — spatial chunking + distance LOD for the real-Hanoi map (?map=osm).
//
// Why: tiles (500 m) and the global landmark/place passes are merged into a few
// big meshes. A mesh whose bounds span 500-3000 m is never frustum-culled and
// is drawn in full in every shadow pass, so the GPU pays for the whole tile even
// when the camera sees one street. chunkMesh() splits such a mesh into CELL-sized
// pieces by triangle centroid (same material, same look, more draw calls but far
// fewer vertices per frame); OsmLod then hides street-level dressing beyond a
// distance and keeps only nearby chunks in the shadow pass.
//
// Visual contract: nothing changes inside DETAIL_R of the camera.

// quality -> distances (m). detail = signs/shop fronts/props/flags (userData.detail);
// shadow = chunks that cast into the sun shadow map (shadow box is ~±60 m);
// far = whole chunks (bodies/roofs/roads) beyond this are hidden (fog is ~93 % at 1250 m).
export const LOD_LEVELS = {
  low:  { detail: 140, shadow: 70,  far: 900 },
  med:  { detail: 220, shadow: 110, far: 1150 },
  high: { detail: 320, shadow: 150, far: 1400 },
};

// Split one mesh into chunks of `cell` metres (x/z). Returns an array of new
// meshes, or null when the mesh is small / unsuitable (then keep the original).
// The caller owns disposal of the original geometry.
export function chunkMesh(THREE, mesh, cell) {
  if (!mesh || !mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return null;
  const g = mesh.geometry;
  if (!g || !g.attributes.position || g.groups.length || Object.keys(g.morphAttributes).length) return null;
  if (Array.isArray(mesh.material)) return null;
  mesh.updateMatrix();
  if (!isIdentity(mesh.matrix)) return null;
  const pos = g.attributes.position;
  if (pos.isInterleavedBufferAttribute) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox;
  if (Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) < cell * 1.25) return null;
  const idx = g.index ? g.index.array : null;
  const triN = (idx ? idx.length : pos.count) / 3 | 0;
  if (triN < 64) return null;
  const P = pos.array;
  const vi = idx ? (k) => idx[k] : (k) => k;

  // bucket triangles by centroid cell
  const keyOf = new Int32Array(triN);
  const keys = new Map(); // "i,j" -> bucket id
  const counts = [];
  for (let t = 0; t < triN; t++) {
    const a = vi(3 * t), b = vi(3 * t + 1), c = vi(3 * t + 2);
    const x = (P[3 * a] + P[3 * b] + P[3 * c]) / 3, z = (P[3 * a + 2] + P[3 * b + 2] + P[3 * c + 2]) / 3;
    const k = Math.floor(x / cell) + ',' + Math.floor(z / cell);
    let id = keys.get(k);
    if (id === undefined) { id = counts.length; keys.set(k, id); counts.push(0); }
    counts[id]++;
    keyOf[t] = id;
  }
  if (counts.length < 2) return null;
  // triangle lists per bucket
  const start = new Int32Array(counts.length + 1);
  for (let i = 0; i < counts.length; i++) start[i + 1] = start[i] + counts[i];
  const fill = start.slice(0, counts.length);
  const order = new Int32Array(triN);
  for (let t = 0; t < triN; t++) order[fill[keyOf[t]]++] = t;

  const names = Object.keys(g.attributes);
  const remap = new Int32Array(pos.count).fill(-1);
  const out = [];
  for (let b = 0; b < counts.length; b++) {
    const used = [];
    const nIdx = counts[b] * 3;
    const newIdx = new Uint32Array(nIdx);
    let w = 0;
    for (let s = start[b]; s < start[b + 1]; s++) {
      const t = order[s];
      for (let k = 0; k < 3; k++) {
        const v = vi(3 * t + k);
        let r = remap[v];
        if (r < 0) { r = remap[v] = used.length; used.push(v); }
        newIdx[w++] = r;
      }
    }
    for (const v of used) remap[v] = -1;
    const ng = new THREE.BufferGeometry();
    for (const n of names) {
      const at = g.attributes[n];
      const sz = at.itemSize, src = at.array;
      const dst = new src.constructor(used.length * sz);
      for (let i = 0; i < used.length; i++) {
        const o = used[i] * sz, d = i * sz;
        for (let c = 0; c < sz; c++) dst[d + c] = src[o + c];
      }
      ng.setAttribute(n, new THREE.BufferAttribute(dst, sz, at.normalized));
    }
    ng.setIndex(new THREE.BufferAttribute(used.length < 65536 ? new Uint16Array(newIdx) : newIdx, 1));
    ng.computeBoundingSphere();
    const m = new THREE.Mesh(ng, mesh.material);
    m.name = mesh.name;
    m.userData = { ...mesh.userData, chunk: true };
    m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow;
    m.renderOrder = mesh.renderOrder; m.frustumCulled = mesh.frustumCulled;
    m.visible = mesh.visible;
    out.push(m);
  }
  return out;
}

function isIdentity(m) {
  const e = m.elements;
  for (let i = 0; i < 16; i++) if (Math.abs(e[i] - (i % 5 === 0 ? 1 : 0)) > 1e-9) return false;
  return true;
}

// Replace every big mesh under `root` by its chunks (in place, same parent).
// Meshes whose geometry has dispose listeners (they free a per-tile texture with
// it) or that are module-shared (userData.shared) are left alone. Returns
// { added, removed } geometries so the tile's dispose list can be fixed up.
export function chunkGroup(THREE, root, cell, skip) {
  const added = [], removed = [];
  const list = [];
  root.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m !== root) list.push(m); });
  for (const m of list) {
    if (m.userData.shared || !m.parent) continue;
    if (skip && skip(m)) continue; // e.g. PU05 kit meshes: the rebuild episode removes them by identity
    const L = m.geometry && m.geometry._listeners;
    if (L && L.dispose && L.dispose.length) continue;
    const parts = chunkMesh(THREE, m, cell);
    if (!parts) continue;
    const par = m.parent;
    par.remove(m);
    for (const p of parts) { par.add(p); added.push(p.geometry); }
    removed.push(m.geometry);
  }
  return { added, removed };
}

// Distance LOD over registered groups. update(camPos) is cheap (one distance per
// mesh) and runs from the city's stream tick (~3 Hz).
export function createLod(THREE, level) {
  let L = LOD_LEVELS[level] || LOD_LEVELS.med;
  const groups = new Map(); // key -> Object3D
  const tmp = new THREE.Vector3();
  function apply(o, cx, cz) {
    let s;
    if (o.isInstancedMesh) { // instance bounds (local = world for tile dressing)
      if (!o.boundingSphere && o.computeBoundingSphere) o.computeBoundingSphere();
      s = o.boundingSphere;
    } else if (o.geometry) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      s = o.geometry.boundingSphere;
    }
    if (!s) return;
    tmp.copy(s.center).applyMatrix4(o.matrixWorld);
    const d = Math.max(0, Math.hypot(tmp.x - cx, tmp.z - cz) - s.radius);
    const ud = o.userData;
    if (ud.vis0 === undefined) { ud.vis0 = o.visible; ud.cast0 = o.castShadow; }
    let vis = ud.vis0 && (ud.noFar || d < L.far);
    if (ud.detail) vis = vis && d < L.detail;
    o.visible = vis;
    o.castShadow = ud.cast0 && vis && d < L.shadow;
  }
  return {
    get level() { return L; },
    setLevel(q) { L = LOD_LEVELS[q] || L; },
    add(key, obj) { groups.set(key, obj); },
    remove(key) { groups.delete(key); },
    update(cx, cz) {
      for (const g of groups.values())
        g.traverse((o) => { if (o.isMesh && o.userData.lod) apply(o, cx, cz); });
    },
    // mark meshes under obj as LOD-managed (call after chunking)
    mark(obj, opts) {
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.userData.lod = true;
        if (opts && opts.detail) o.userData.detail = true;
        if (opts && opts.noFar) o.userData.noFar = true;
      });
    },
  };
}
