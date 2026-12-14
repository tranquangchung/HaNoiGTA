// landmarks_x/index.js — registry loader for hand-built famous Hanoi landmarks.
// BACKLOG.md STRONG S00, owned by landmarks30c. One file per landmark:
//   src/world/osm/landmarks_x/<id>.js  exporting
//     META = { id, name, x, z, ry?, width, depth, height, colH? }
//       id   = file-name slug, MUST equal META.id (else the file is skipped)
//       x,z  = world position of the footprint CENTRE, metres, same frame as
//              assets/osm/landmarks.json items; ry = yaw rad (0 = front faces +Z)
//       width/depth/height = REAL size in metres (X / Z / Y)
//       colH = optional collider-height override (defaults to height)
//     build(THREE, o) -> { group, tris } | null
//       group: origin at footprint centre, +Z = front, Y up, ground y=0,
//       vertex-coloured BufferGeometry (same class as the landmarks2.js models);
//       tris: triangle count (recomputed from the group when absent).
// Missing / broken / bad-META / throwing file -> skipped (null), NEVER an
// exception (same rule as house_kit/_index.js). The world builder calls
// buildAllLandmarkX(THREE, opts) once, then adds out.group and the colliders
// in out.placed[i].collider. landmarks30c adds each landed id to ENTRIES.

const ID_RE = /^[a-z0-9_]{1,64}$/; // ids are file names; keep imports boring
const mods = new Map();            // id -> Promise<module|null>

// Registered landmark ids — landmarks30c appends as S-task files land (I03).
// KNOWN-OBB (real coords west of the ground/plane edge x0=-4936; load inert /
// float over the void — relocate is a user level-design call, lead round-3/8):
//   keangnam_landmark_72, national_convention_centre, hanoi_museum,
//   my_dinh_stadium, military_museum.
// I03 sync deviations (META bumped to measured geometry; author + reason in
// done.txt): bach_ma_temple (sl1, depth), lotte_center (perf-osm3, depth),
// military_museum (sl2, w+d), national_history_museum (hunt-a, w+d),
// vincom_ba_trieu (sl2, w+d+h), womens_museum (hunt-a, w+d). university_of_
// pharmacy (S21) recentered onto the big OSM ring c(641.8,847.0) per sl1.
// keangnam_landmark_72 + national_convention_centre keep their authored body
// META: drawTower/drawNcc size geometry FROM META, and a fixed entrance
// canopy/steps + cap lip protrude beyond the podium/slab (keangnam ~+3 m +Z,
// ncc ~+10 m +Z) — structural overhang, not a sizing defect; collider covers
// the body. S19 book_street_19_12 carries its Nguyen Huu Han caveat in-header.
// S17 tay_ho_pagoda header corrected: Trấn Quốc is on West Lake (Hồ Tây), not
// Trúc Bạch. S06 chuong_duong_bridge EXCLUDED (z-fights the graph-drawn bridge).
export const ENTRIES = [
  'bach_ma_temple', 'book_street_19_12', 'dong_ho', 'fine_arts_museum', 'ham_long_church',
  'hanoi_museum', 'hoang_thang', 'keangnam_landmark_72', 'lotte_center', 'ly_thai_to_garden',
  'military_museum', 'my_dinh_stadium', 'national_convention_centre',
  'national_history_museum', 'quan_su_pagoda', 'tay_ho_pagoda',
  'thu_le_zoo_gate', 'university_of_pharmacy', 'vincom_ba_trieu', 'womens_museum',
  'bach_khoa_gate', 'gantry_buoi_ring', 'gantry_dtd1_east', 'gantry_dtd1_west', 'gantry_dtd2_mid', 'gantry_dtd2_north', 'gantry_dtd2_south', 'mua_roi', 'o_quan_chuong', 'post_office_front', 'thong_nhat_gate_dao', 'thong_nhat_gate_quan_gio', 'phung_hung_murals',
  // GX11 (fp2, WAVE 75, 2026-12-12): corner street-furniture vignette at the
  // Hàng Buồm star junction (streets.json road 8214 west end, OSM-anchored) —
  // market stalls, vendor bicycle cart, drying rack, BTCT pole + wires.
  'hang_buom_corner',
  // v5: K-lane + DONGXUAN/VANMIEU landmark files (2026-12-11, registered exactly once)
  'central_circus', 'dong_da_mound', 'dong_xuan_market', 'hai_ba_trung_temple', 'hang_day_stadium',
  'kim_lien_pagoda', 'kim_ma_theatre', 'kim_ngan_dinh', 'lieu_giai_29', 'long_bien_market', 'long_bien_station',
  'ly_thuong_kiet_48', 'ma_may_87', 'mosaic_road', 'ngo_quyen_12', 'state_bank',
  'thuy_khue_10', 'ton_that_dam', 'train_street', 'trang_thi_31', 'trang_thi_40',
  'tuong_lenin', 'van_mieu', 'van_mieu_mon',
  // PY05 (sl2, WAVE 28, 2026-12-12): Bến xe Kim Mã — anchored on the OSM
  // `transportation` building footprint at Kim Mã (see module header + done.txt)
  'kim_ma_bus_station',
  // Y08 (fp3, 2026-12-11): knowledge-based build, est. coords — see file header
  'voi_phuc_temple',
  // Y16 (fp3, 2026-12-11): Ga Hà Nội new build, landmarks.json ring anchor
  'ga_hanoi_station',
  'lan_ong_tu_thuoc',
  // PV09 (tho32, 2026-12-12): real OSM market outlines — Hàng Da, Cửa Nam +
  // the 19-12 book-market cafe node (node/2290037023); see file headers
  'hang_da_market', 'cua_nam_market', 'book_market_19_12',
  // PV13 (tho37, 2026-12-12): Hội quán Phúc Kiến, Lãn Ông — hide ring authored in landmarks.js (Y11 precedent)
  'phuc_kien_hall',
  // PU08 (fp2, 2026-12-12): Chùa Một Cột rebuild — WAVE 23 consultation, replaces legacy motCot
  'chua_mot_cot',
  // GH20 (tho33, WAVE GH, 2026-12-12): Đền Quán Thánh 2/3 — Hồ Tây inlet
  // wrapping the temple NW corner (OSM shore-anchored; see module header)
  'den_quan_thanh_ho',
];

function validMeta(M, id) {
  if (!M || typeof M !== 'object' || M.id !== id) return false;
  for (const k of ['x', 'z', 'width', 'depth', 'height'])
    if (!Number.isFinite(M[k])) return false;
  return M.width > 0 && M.depth > 0 && M.height > 0;
}

// id -> Promise<module|null>. Missing file / bad module / bad META -> null.
export function loadLandmark(id) {
  id = String(id == null ? '' : id);
  if (!ID_RE.test(id)) return Promise.resolve(null);
  let p = mods.get(id);
  if (!p) {
    p = import('./' + id + '.js').then((m) => {
      if (!m || typeof m.build !== 'function' || !validMeta(m.META, id))
        throw new Error('bad landmark module: ' + id);
      return m;
    }).catch(() => null); // never throws, whatever the file does at import time
    mods.set(id, p);
  }
  return p;
}

export async function landmarkMeta(id) {
  const m = await loadLandmark(id);
  return m ? m.META : null;
}

// [n03] PERF: merge static geometry by material inside ONE landmark.
// Multi-mesh builders (lotte_center: 74 meshes on 1 material) collapse to one
// Mesh per material -> one draw call each. Buckets need >=2 parts and an
// identical attribute-name/itemSize signature; anything else is left as-is.
// Never throws: on any problem the original group is kept untouched.
function mergeByMaterial(group, THREE) {
  try {
    if (!group || !THREE || !THREE.Matrix4) return;
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const sig = (g) => Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize).join(',');
    const buckets = new Map();
    group.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
      if (!o.material || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      const key = o.material.uuid;
      let b = buckets.get(key);
      if (!b) { b = { mat: o.material, sig: sig(o.geometry), parts: [], cast: false, recv: false, bad: false }; buckets.set(key, b); }
      if (b.sig !== sig(o.geometry)) { b.bad = true; return; }
      b.parts.push(o);
      if (o.castShadow) b.cast = true;
      if (o.receiveShadow) b.recv = true;
    });
    for (const b of buckets.values()) {
      if (b.bad || b.parts.length < 2) continue;
      const geos = [];
      let ok = true;
      for (const m of b.parts) {
        try {
          let g = m.geometry;
          if (g.index) g = g.toNonIndexed();
          for (const k of Object.keys(g.attributes)) {
            if (!(g.attributes[k].array instanceof Float32Array)) throw new Error('non-f32 ' + k);
          }
          g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
          geos.push(g);
        } catch (e) { ok = false; break; }
      }
      if (!ok) continue;
      try {
        const out = new THREE.BufferGeometry();
        for (const nm of Object.keys(geos[0].attributes)) {
          let total = 0;
          for (const g of geos) total += g.attributes[nm].count;
          const size = geos[0].attributes[nm].itemSize;
          const arr = new Float32Array(total * size);
          let off = 0;
          for (const g of geos) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; }
          out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
        }
        out.computeBoundingSphere();
        const mesh = new THREE.Mesh(out, b.mat);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = b.recv;
        for (const m of b.parts) if (m.parent) m.parent.remove(m);
        group.add(mesh);
      } catch (e) { /* keep originals */ }
    }
  } catch (e) { /* keep group as-is */ }
}

function countTris(group) {
  let t = 0;
  if (group && typeof group.traverse === 'function')
    group.traverse((n) => {
      const g = n && n.geometry;
      if (g && g.attributes && g.attributes.position)
        t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
  return t;
}

// Build ONE landmark -> { group, tris, meta } | null. Never throws.
export async function buildLandmarkX(id, THREE, o) {
  const m = await loadLandmark(id);
  if (!m || !THREE || !THREE.Group) return null;
  let r;
  try { r = m.build(THREE, o || {}); } catch (e) { return null; }
  if (!r || !r.group || typeof r.group.traverse !== 'function') return null;
  mergeByMaterial(r.group, THREE); // [n03] one draw call per material
  const tris = Number.isFinite(r.tris) ? r.tris : countTris(r.group);
  return { group: r.group, tris, meta: m.META };
}

// Build + place EVERY registered entry into one parent group.
// -> { group, placed, skipped, tris, deferred }; placed[i].collider is a world-AABB
// [[minX,0,minZ],[maxX,colH,maxZ]] over the rotated footprint, ready for
// landmarks.js addCol()-style collider lists.
// F7 (boot perf): META is cheap and EVERY consumer of placed[] (colliders,
// lmxHit, setPlaces) only needs it — geometry is the expensive part (build +
// mergeByMaterial over thousands of small parts). Landmarks farther than
// o.buildR (default 650 m) from the spawn point are placed immediately from
// META, but their geometry is deferred: out.deferred(cx, cz, budgetMs) builds
// one pending landmark per call, nearest-first, once per frame budget. They
// are beyond the 300 m hard-cull anyway, so nothing visible changes at boot;
// drain happens from osm update(). placed[i].group is null until built.
export async function buildAllLandmarkX(THREE, o) {
  const out = { group: null, placed: [], skipped: [], tris: 0, deferred: null };
  if (!THREE || !THREE.Group) return out;
  const G = new THREE.Group();
  G.name = 'landmarks_x';
  out.group = G;
  const sx = Number.isFinite(o && o.spawnX) ? o.spawnX : 0;
  const sz = Number.isFinite(o && o.spawnZ) ? o.spawnZ : -260;
  const BR = (Number.isFinite(o && o.buildR) ? o.buildR : 650);
  // F7: warm every landmark module import concurrently — the sequential
  // import->build chain paid a fetch round-trip between builds.
  await Promise.all(ENTRIES.map((id) => loadLandmark(id)));
  const pending = []; // far entries: { p, id, d2 }
  for (const id of ENTRIES.slice()) {
    const m = await loadLandmark(id);
    if (!m || !THREE || !THREE.Group) { out.skipped.push(String(id)); continue; }
    const M = m.META;
    const ry = Number.isFinite(M.ry) ? M.ry : 0;
    const ch = Number.isFinite(M.colH) ? M.colH : M.height;
    const cos = Math.abs(Math.cos(ry)), sin = Math.abs(Math.sin(ry));
    const ex = M.width / 2 * cos + M.depth / 2 * sin;
    const ez = M.width / 2 * sin + M.depth / 2 * cos;
    const dx = M.x - sx, dz = M.z - sz;
    const p = {
      id: M.id, name: M.name, x: M.x, z: M.z, ry,
      width: M.width, depth: M.depth, height: M.height, tris: 0,
      collider: [[M.x - ex, 0, M.z - ez], [M.x + ex, ch, M.z + ez],
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const lx = a * M.width / 2, lz = b * M.depth / 2;
          return [M.x + lx * Math.cos(ry) + lz * Math.sin(ry), M.z - lx * Math.sin(ry) + lz * Math.cos(ry)];
        })],
    };
    if (dx * dx + dz * dz > BR * BR) { pending.push({ p, id, d2: dx * dx + dz * dz }); out.placed.push(p); continue; }
    const r = await buildLandmarkX(id, THREE, o);
    if (!r) { out.skipped.push(String(id)); continue; }
    r.group.name = 'lmx_' + M.id;
    r.group.position.set(M.x, 0, M.z);
    r.group.rotation.y = ry;
    G.add(r.group);
    out.tris += r.tris;
    p.tris = r.tris;
    p.group = r.group;
    out.placed.push(p);
  }
  if (pending.length) {
    pending.sort((a, b) => a.d2 - b.d2); // nearest-to-spawn first
    let last = -1e9;
    // Build at most one pending landmark per call, and only one the player can
    // actually see yet (<=400 m; the runtime cull hides >300 m anyway). Called
    // fire-and-forget from osm update(); the 30 ms gap keeps it off the frame.
    out.deferred = async (cx, cz, budgetMs) => {
      const now = performance.now();
      if (now - last < (Number.isFinite(budgetMs) ? budgetMs : 30)) return;
      for (const it of pending) {
        if (it.done) continue;
        const ddx = it.p.x - cx, ddz = it.p.z - cz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 > 400 * 400) continue;
        last = now;
        it.done = true;
        const r = await buildLandmarkX(it.id, THREE, o);
        if (!r) { out.skipped.push(String(it.id)); continue; }
        r.group.name = 'lmx_' + it.p.id;
        r.group.position.set(it.p.x, 0, it.p.z);
        r.group.rotation.y = it.p.ry;
        r.group.visible = d2 < 300 * 300;
        // main.js shadowize() already ran at boot — apply its flags here so
        // deferred geometry shades exactly like the rest of the city.
        r.group.traverse((n) => {
          if (n.isMesh || n.isPoints || n.isInstancedMesh) {
            n.castShadow = !(n.userData && n.userData.noCast);
            n.receiveShadow = true;
          }
        });
        G.add(r.group);
        out.tris += r.tris;
        it.p.tris = r.tris;
        it.p.group = r.group;
        return;
      }
    };
  }
  return out;
}