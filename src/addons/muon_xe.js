// muon_xe.js — lazy loader for the borrowed Sketchfab models in assets/muon/.
//   muon.arm(ctx)          called once by an addon create(); unlocks fetching
//                          only after state.started (never slows boot)
//   muon.get(name, cb)     cb(root|null) — one Object3D clone, or null on
//                          failure (callers keep their procedural model)
//   muon.inst(name, count) cb({group, set(i, matrix4)}|null) — one
//                          InstancedMesh per material node, for traffic
// Fetches are queued and retried (2 attempts, 30 s timeout each, like
// 35_chars.js); a failed name stays failed so we never hammer the network.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skelClone } from 'three/addons/utils/SkeletonUtils.js';

let THREE = null, loader = null, ctxRef = null, pumping = false;

// ---- shared bake atlas --------------------------------------------------
// Every baked set collapses to ONE mesh + ONE material (vertex colours carry
// the per-part tints), so an instanced set costs a single draw call instead
// of one per source material (khach alone has 21). 2048px canvas, 256px
// tiles => 64 tiles, ~16 MB VRAM; tiles are deduped by source image uuid.
const TILE = 256, ATLAS_PX = 2048, PER_ROW = ATLAS_PX / TILE;
const UV_S = TILE / ATLAS_PX, UV_PAD = 1.5 / ATLAS_PX;   // half-texel-ish inset: mip bleed guard
let atlasCv = null, atlasTex = null, atlasMat = null, tiles = 0;
const tileOf = new Map();

function atlasReady() {
  if (atlasTex) return true;
  atlasCv = document.createElement('canvas');
  atlasCv.width = atlasCv.height = ATLAS_PX;
  const c2 = atlasCv.getContext('2d');
  c2.fillStyle = '#ffffff';
  c2.fillRect(0, 0, ATLAS_PX, ATLAS_PX);            // unassigned tiles stay white
  atlasTex = new THREE.CanvasTexture(atlasCv);
  atlasTex.flipY = false;                            // glTF convention: v = 0 at top
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  // DoubleSide: several source GLB parts carry inverted winding (they shipped
  // DoubleSide); under FrontSide the merge would cull whole body panels away.
  atlasMat = new THREE.MeshStandardMaterial({ map: atlasTex, vertexColors: true, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide });
  return true;
}
function imgKey(img) {
  if (img.uuid) return img.uuid;
  // ImageBitmap carries no uuid: fingerprint an 8x8 downsample so one texture
  // shared by several GLBs still dedupes to a single atlas tile
  const oc = imgKey.cv || (imgKey.cv = document.createElement('canvas'));
  oc.width = oc.height = 8;
  const c = oc.getContext('2d');
  c.clearRect(0, 0, 8, 8);
  c.drawImage(img, 0, 0, 8, 8);
  const d = c.getImageData(0, 0, 8, 8).data;
  let s = '';
  for (let i = 0; i < 64; i++) s += (d[i * 4] >> 4) + ',' + (d[i * 4 + 1] >> 4) + ',' + (d[i * 4 + 2] >> 4) + ';';
  return 'fp:' + s;
}
function tileFor(key, img) {
  const hit = tileOf.get(key);
  if (hit !== undefined) return hit;
  if (tiles >= PER_ROW * PER_ROW) return -1;         // atlas full: caller falls back
  const t = tiles++;
  tileOf.set(key, t);
  if (img) {
    const tx = (t % PER_ROW) * TILE, ty = Math.floor(t / PER_ROW) * TILE;
    atlasCv.getContext('2d').drawImage(img, tx, ty, TILE, TILE);
  }
  return t;
}

// bake(root, rotY) -> one THREE.Mesh (single draw call) or null when the
// atlas is full / something is not ready; the caller then keeps the old path.
function bake(root, rotY, only) {
  if (rotY) root.rotation.y = rotY;
  root.updateMatrixWorld(true);
  atlasReady();
  const parts = [];
  let ok = true;
  root.traverse((o) => {
    if (!o.isMesh || !ok) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (only && !only(m.name)) return;
    if (!m || m.opacity < 0.05) return;   // alpha-0 parts are invisible in the source too
    const gf = o.geometry.clone();         // light copies store short integers: back to floats before moving/merging
    for (const k of Object.keys(gf.attributes)) {
      const q = gf.attributes[k]; if (q.array instanceof Float32Array && !q.isInterleavedBufferAttribute) continue;
      const f = new Float32Array(q.count * q.itemSize);
      for (let i = 0; i < q.count; i++) for (let c = 0; c < q.itemSize; c++) f[i * q.itemSize + c] = q.getComponent(i, c);
      gf.setAttribute(k, new THREE.BufferAttribute(f, q.itemSize));
    }
    const g0 = gf.applyMatrix4(o.matrixWorld);
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (!g.attributes.normal) g.computeVertexNormals();
    const tex = m.map || null;
    let t;
    if (tex && tex.image) t = tileFor(imgKey(tex.image), tex.image);
    else if (!tex) t = tileFor('muon:white', null);           // white tile, uv pinned below
    else { ok = false; return; }                               // texture not decoded: bail out
    if (t < 0) { ok = false; return; }
    const tx = (t % PER_ROW) * UV_S + UV_PAD, ty = Math.floor(t / PER_ROW) * UV_S + UV_PAD;
    const n = g.attributes.position.count;
    let uv = g.attributes.uv;
    if (tex) {
      if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('uv', uv); }
      for (let i = 0; i < n; i++)
        uv.setXY(i, tx + uv.getX(i) * (UV_S - 2 * UV_PAD), ty + uv.getY(i) * (UV_S - 2 * UV_PAD));
    } else {
      uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
      for (let i = 0; i < n; i++) uv.setXY(i, tx, ty);        // whole part samples the white tile
      g.setAttribute('uv', uv);
    }
    const col = new Float32Array(n * 3);
    const c = m.color || { r: 1, g: 1, b: 1 };
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const nm of Object.keys(g.attributes))
      if (nm !== 'position' && nm !== 'normal' && nm !== 'uv' && nm !== 'color') g.deleteAttribute(nm);
    parts.push(g);
  });
  if (!ok || !parts.length) return null;
  const merged = mergeGeometries(parts, false);
  if (!merged) return null;
  atlasTex.needsUpdate = true;
  const mesh = new THREE.Mesh(merged, atlasMat);
  mesh.userData.noCast = true;
  mesh.frustumCulled = false;
  return mesh;
}
const cache = {};          // name -> { status: queue|load|ok|fail, root, cbs }
const queue = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// a rigged model needs its own skeleton per copy: a plain clone keeps following the
// bones of the hidden original and is drawn at the map origin instead of where it stands
function copyOf(root) {
  let skin = false;
  root.traverse((o) => { if (o.isSkinnedMesh) skin = true; });
  return skin ? skelClone(root) : root.clone(true);
}
function clips(name) { const e = cache[name]; return (e && e.clips) || []; }

function arm(ctx) { ctxRef = ctx; }

function get(name, cb) {
  if (!THREE) return cb(null);
  let e = cache[name];
  if (!e) {
    e = cache[name] = { status: 'queue', root: null, cbs: [] };
    queue.push(name);
    pump();
  }
  if (e.status === 'ok') cb(copyOf(e.root));
  else if (e.status === 'fail') cb(null);
  else e.cbs.push(cb);
}

function inst(name, count, opts = {}) {
  // resolved once; every caller gets its own InstancedMesh set from the same
  // cached geometry/materials. opts.rotY bakes a Y rotation into each cloned
  // geometry (khach/ambulance GLBs run along X; traffic forward is +Z).
  // opts.bake (default on) merges everything into ONE instanced mesh via the
  // shared atlas -> a single draw call per set instead of one per material.
  return new Promise((res) => {
    get(name, (root) => {
      if (!root) return res(null);
      if (opts.bake !== false) {
        const baked = bake(root, opts.rotY || 0, opts.tint ? (n) => n !== opts.tint : null);
        if (baked) {
          const im = new THREE.InstancedMesh(baked.geometry, baked.material, count);
          im.frustumCulled = false;
          im.userData.noCast = true;
          const group = new THREE.Group();
          group.add(im);
          // painted body on its own mesh so each car can have its colour
          const pb = opts.tint ? bake(root, 0, (n) => n === opts.tint) : null;
          const pm = pb ? new THREE.InstancedMesh(pb.geometry, pb.material, count) : null;
          if (pm) { pm.frustumCulled = false; pm.userData.noCast = true; pm.instanceMatrix = im.instanceMatrix; group.add(pm); }
          const h = new THREE.Matrix4().makeScale(0, 0, 0);
          for (let i = 0; i < count; i++) im.setMatrixAt(i, h);
          return res({
            group,
            set(i, mat) { im.setMatrixAt(i, mat); },
            hide(i) { im.setMatrixAt(i, h); },
            tint: pm ? (i, c) => pm.setColorAt(i, c) : null,
            flush() { im.instanceMatrix.needsUpdate = true; if (pm && pm.instanceColor) pm.instanceColor.needsUpdate = true; },
            count(n) { im.count = n; if (pm) pm.count = n; },
          });
        }
        // bake failed (atlas full / texture not ready): fall through to the
        // per-material path below, which still works.
      }
      const group = new THREE.Group();
      const ims = [];
      root.traverse((o) => {
        if (!o.isMesh) return;
        let geo = o.geometry;
        if (opts.rotY) { geo = geo.clone(); geo.rotateY(opts.rotY); }
        const im = new THREE.InstancedMesh(geo, o.material, count);
        im.frustumCulled = false;
        im.userData.noCast = true;
        ims.push(im);
        group.add(im);
      });
      const m = new THREE.Matrix4().makeScale(0, 0, 0);   // hidden slot
      for (const im of ims) for (let i = 0; i < count; i++) im.setMatrixAt(i, m);
      res({
        group,
        set(i, mat) { for (const im of ims) im.setMatrixAt(i, mat); },
        hide(i) { for (const im of ims) im.setMatrixAt(i, m); },
        flush() { for (const im of ims) im.instanceMatrix.needsUpdate = true; },
        count(n) { for (const im of ims) im.count = n; },   // prefix draw like traffic's compacted slots
      });
    });
  });
}

function pump() {
  if (pumping) return;
  pumping = true;
  (async () => {
    // fetch only after the player is in the game (state.started); poll on
    for (let i = 0; !(ctxRef && ctxRef.state && ctxRef.state.started); i++) await sleep(500);
    while (queue.length) {
      const name = queue.shift();
      const e = cache[name];
      e.status = 'load';
      let root = null;
      for (let a = 0; a < 2 && !root; a++) {
        try {
          const gltf = await Promise.race([
            loader.loadAsync('assets/muon/' + name + '.glb'),
            sleep(30000).then(() => { throw new Error('timeout ' + name); }),
          ]);
          root = gltf.scene; e.clips = gltf.animations || [];
        } catch (err) {
          console.warn('[muon] load fail', name, '-', err && err.message);
          if (a === 0) await sleep(1500);
        }
      }
      if (root) { e.root = root; e.status = 'ok'; }
      else e.status = 'fail';
      for (const cb of e.cbs) { try { cb(e.status === 'ok' ? copyOf(root) : null); } catch (_) {} }
      e.cbs = [];
    }
    pumping = false;
  })();
}

export function createMuon(ctx) {
  THREE = ctx.THREE;
  loader = new GLTFLoader();
  arm(ctx);
  return { arm, get, clips, inst, bake };
}