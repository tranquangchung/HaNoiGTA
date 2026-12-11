// house_kit/_index.js — template loader (batch 1 skeleton, written ONCE by hunt-a).
// ROLE_SPLIT.md v2 §A/§B: assets/osm/houses/<street>.json picks a template mix
// {"oq_tube_01": 0.3, ...}; the runtime resolves each id to ./<id>.js by dynamic
// import, so later batches (other workers' <id>.js files) NEVER need to touch this
// file or any other shared file. Node-side true auto-discovery (fs.readdirSync of
// house_kit/*.js) lives in tools/house_check.cjs, the checker gate.
//
// Contract (see oq_tube_11.js header): each template exports
//   META = { id, family, width:[w0,w1], depth:[d0,d1], floors:[f0,f1], height:[h0,h1] }
//   build(THREE, { seed, mats }) -> { group, tris, width, depth, height, floors, slots }
// group origin at footprint centre, +Z = street front, Y up, ground y=0.
// Missing / broken / odd-seed-throwing template -> null here -> the caller keeps the
// CURRENT generator output (never an exception, per §A). Colliders stay with the
// generator (footprint AABB); this kit is looks only.
const mods = new Map(); // id -> Promise<module|null>

const ID_RE = /^[a-z0-9_]{1,64}$/; // template ids are file names; keep imports boring

export function loadTemplate(id) {
  id = String(id == null ? '' : id);
  if (!ID_RE.test(id)) return Promise.resolve(null);
  let p = mods.get(id);
  if (!p) {
    p = import('./' + id + '.js').then((m) => {
      if (!m || typeof m.build !== 'function' || !m.META || m.META.id !== id) {
        throw new Error('bad template module: ' + id);
      }
      return m;
    }).catch(() => null); // missing file / bad module / syntax error -> null
    mods.set(id, p);
  }
  return p;
}

export async function templateMeta(id) {
  const m = await loadTemplate(id);
  return m ? m.META : null;
}

// Slot-key normalization (lead 2026-12-11): canonical ROLE_SPLIT keys
// {facadeSign, balcony, pavementFront, roof, wall}; aliases sign->facadeSign,
// pavement->pavementFront. Values pass through UNCHANGED (null | [] | descriptor
// object | array of descriptors — both {x,y,z,nx,nz,w,h} and {x,y,z,w,h,n}
// shapes). Unknown extra keys are dropped from the normalized view; never throws.
// Missing canonical key (no alias either) -> null. Exported for house_check/§B consumers.
const SLOTS_CANON = ['facadeSign', 'balcony', 'pavementFront', 'roof', 'wall'];
const SLOTS_ALIAS = { sign: 'facadeSign', pavement: 'pavementFront' };
export function normalizeSlots(slots) {
  if (!slots || typeof slots !== 'object') return null;
  const out = {};
  for (const k of SLOTS_CANON) {
    let v;
    if (k in slots) v = slots[k];
    else {
      for (const a in SLOTS_ALIAS)
        if (SLOTS_ALIAS[a] === k && a in slots) { v = slots[a]; break; }
    }
    out[k] = v === undefined ? null : v;
  }
  return out;
}

// Geo-only tolerance (lead ruling 2026-12-11): variant templates (fr_villa_06..08,
// kt_block_*, md_tube_*) may return {geo, w, d, h, floors, tris, slots} with NO group.
// Synthesize a Group+Mesh here (single mesh; material from opts.mats when it holds a
// material, else one shared default) so §B consumers always see the kit contract shape.
// Never throws; bad/missing results still return null = generator fallback.
let DEFAULT_MAT = null;
function defaultMat(THREE) {
  if (!DEFAULT_MAT) {
    const C = THREE.MeshLambertMaterial || THREE.MeshStandardMaterial || THREE.MeshBasicMaterial;
    if (C) DEFAULT_MAT = new C({ color: 0xb9a88a });
  }
  return DEFAULT_MAT;
}
function pickMat(opts, THREE) {
  const m = opts && opts.mats;
  if (m && !Array.isArray(m) && m.isMaterial) return m;
  if (m && !Array.isArray(m)) {
    const one = m.wall || m.house || m.default;
    if (one && one.isMaterial) return one;
  }
  if (Array.isArray(m)) {
    const one = m.find((x) => x && x.isMaterial);
    if (one) return one;
  }
  return defaultMat(THREE);
}

// Build one house. Returns null on ANY failure (missing template, odd seed,
// malformed result) — callers must treat null as "use the current generator".
// Accepted return shapes: {group, width, depth, height, ...} (kit contract) and
// {geo, w, d, h, ...} (variant). Returned object always has group + width/depth/height;
// r.slots is the normalized canonical view (original untouched).
export async function buildTemplate(id, THREE, opts) {
  const m = await loadTemplate(id);
  if (!m) return null;
  try {
    const r = m.build(THREE, opts || {});
    if (!r || !(r.tris >= 0) || !r.slots || !(r.floors >= 1)) return null;
    const W = isFinite(r.width) ? r.width : r.w;
    const D = isFinite(r.depth) ? r.depth : r.d;
    const H = isFinite(r.height) ? r.height : r.h;
    if (!isFinite(W) || !isFinite(D) || !isFinite(H)) return null;
    let group = r.group;
    if (!group) {
      const g = r.geo;
      if (!g || !g.attributes || !g.attributes.position) return null;
      group = new THREE.Group();
      group.add(new THREE.Mesh(g, pickMat(opts, THREE)));
    }
    const ns = normalizeSlots(r.slots);
    return Object.assign({}, r, { group, width: W, depth: D, height: H, slots: ns || r.slots });
  } catch (e) {
    return null;
  }
}