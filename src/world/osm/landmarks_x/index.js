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
  'bach_khoa_gate', 'gantry_buoi_ring', 'gantry_dtd1_east', 'gantry_dtd1_west', 'gantry_dtd2_mid', 'gantry_dtd2_north', 'gantry_dtd2_south', 'mua_roi', 'o_quan_chuong', 'post_office_front', 'thong_nhat_gate_dao', 'thong_nhat_gate_quan_gio',
  // v5: K-lane + DONGXUAN/VANMIEU landmark files (2026-12-11, registered exactly once)
  'central_circus', 'dong_da_mound', 'dong_xuan_market', 'hai_ba_trung_temple', 'hang_day_stadium',
  'kim_lien_pagoda', 'kim_ma_theatre', 'lieu_giai_29', 'long_bien_market', 'long_bien_station',
  'ly_thuong_kiet_48', 'ma_may_87', 'mosaic_road', 'ngo_quyen_12', 'state_bank',
  'thuy_khue_10', 'ton_that_dam', 'train_street', 'trang_thi_31', 'trang_thi_40',
  'tuong_lenin', 'van_mieu',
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
  const tris = Number.isFinite(r.tris) ? r.tris : countTris(r.group);
  return { group: r.group, tris, meta: m.META };
}

// Build + place EVERY registered entry into one parent group.
// -> { group, placed, skipped, tris }; placed[i].collider is a world-AABB
// [[minX,0,minZ],[maxX,colH,maxZ]] over the rotated footprint, ready for
// landmarks.js addCol()-style collider lists.
export async function buildAllLandmarkX(THREE, o) {
  const out = { group: null, placed: [], skipped: [], tris: 0 };
  if (!THREE || !THREE.Group) return out;
  const G = new THREE.Group();
  G.name = 'landmarks_x';
  out.group = G;
  for (const id of ENTRIES.slice()) {
    const r = await buildLandmarkX(id, THREE, o);
    if (!r) { out.skipped.push(String(id)); continue; }
    const M = r.meta;
    const ry = Number.isFinite(M.ry) ? M.ry : 0;
    r.group.name = 'lmx_' + M.id;
    r.group.position.set(M.x, 0, M.z);
    r.group.rotation.y = ry;
    G.add(r.group);
    out.tris += r.tris;
    const ch = Number.isFinite(M.colH) ? M.colH : M.height;
    const cos = Math.abs(Math.cos(ry)), sin = Math.abs(Math.sin(ry));
    const ex = M.width / 2 * cos + M.depth / 2 * sin;
    const ez = M.width / 2 * sin + M.depth / 2 * cos;
    out.placed.push({
      id: M.id, name: M.name, x: M.x, z: M.z, ry,
      width: M.width, depth: M.depth, height: M.height, tris: r.tris,
      collider: [[M.x - ex, 0, M.z - ez], [M.x + ex, ch, M.z + ez],
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const lx = a * M.width / 2, lz = b * M.depth / 2;
          return [M.x + lx * Math.cos(ry) + lz * Math.sin(ry), M.z - lx * Math.sin(ry) + lz * Math.cos(ry)];
        })],
    });
  }
  return out;
}