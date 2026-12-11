// osm/lookup.js — where is it? Lookup API of the real-Hanoi map (GH.osm / city.osm),
// so stories and missions name places and streets instead of hard-coding coordinates.
//   place('nha_tho_lon') -> { id, name, en, kind, x, z, y, r, gate: { x, z } } | null
//   street('Hàng Bồ')    -> { name, lines, length, start, mid, end, at(t) } | null
//   places(kind?)        -> every place, optionally of one kind
//   streetAt(x, z, maxD) -> street name or null        streets() -> all names
// x east, z south (metres); gate = nearest road point (spawn / marker spot).
// This module knows nothing about stories or missions: keep it that way.
import { normName, streetLines, streetNames, streetNameAt } from './profiles.js';

// short, stable ids (landmarks.json key -> id). Adding is fine; never rename one:
// story data refers to them.
export const PLACE_IDS = {
  thapRua: 'thap_rua', ngocSon: 'den_ngoc_son', tranBa: 'dinh_tran_ba', thapBut: 'thap_but', church: 'nha_tho_lon',
  opera: 'nha_hat_lon', dongXuan: 'cho_dong_xuan', cotCo: 'cot_co', oqc: 'o_quan_chuong', lang: 'lang_bac',
  tranQuoc: 'chua_tran_quoc', postOffice: 'buu_dien', hoaPhong: 'thap_hoa_phong', thuyTa: 'thuy_ta',
  muaRoi: 'mua_roi', dongHo: 'dong_ho_hoa', motCot: 'chua_mot_cot', khueVanCac: 'khue_van_cac',
  vanMieuMon: 'van_mieu', doanMon: 'doan_mon', gaHaNoi: 'ga_ha_noi', phuChuTich: 'phu_chu_tich',
  quanThanh: 'den_quan_thanh', hoaLo: 'hoa_lo', bthcm: 'bao_tang_ho_chi_minh', nhaSan: 'nha_san_bac_ho',
  quocHoi: 'nha_quoc_hoi', cuaBac: 'cua_bac', nhaThoCuaBac: 'nha_tho_cua_bac', thapNuoc: 'thap_nuoc_hang_dau',
  hauLau: 'hau_lau', trangTienPlaza: 'trang_tien_plaza', kinhThien: 'dien_kinh_thien',
  metropole: 'metropole', baoTangLS: 'bao_tang_lich_su',
};
const NICE = { metropole: 'Khách sạn Metropole', baoTangLS: 'Bảo tàng Lịch sử Quốc gia' };
const idOf = (s) => normName(s).replace(/ /g, '_');

function fromRing(ring) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 };
}
const mid = (pts) => pts[pts.length >> 1];

// lm: landmarks.json, st: streets.json, nearest(x,z) -> road point, groundY(x,z) -> m
export function createLookup({ lm, st, nearest, groundY }) {
  const byId = new Map(), byName = new Map(), all = [];
  const add = (id, name, kind, g, en) => {
    if (!id || byId.has(id)) return;
    const nk = normName(name);
    const p = {
      id, name, en: en || name, kind, x: g.x, z: g.z, r: g.r || 10,
      get y() { return groundY ? groundY(g.x, g.z) : 0; },
      get gate() { const n = nearest && nearest(g.x, g.z); return n ? { x: n.x, z: n.z } : { x: g.x, z: g.z }; },
    };
    byId.set(id, p); all.push(p);
    if (!byName.has(nk)) byName.set(nk, p);
  };
  for (const [k, it] of Object.entries((lm && lm.items) || {}))
    if (it.ring && it.ring.length > 2) add(PLACE_IDS[k] || idOf(k), NICE[k] || it.name, 'landmark', fromRing(it.ring));
  if (lm && lm.theHuc && lm.theHuc.length) add('cau_the_huc', 'Cầu Thê Húc', 'bridge', fromRing(lm.theHuc));
  if (lm && lm.longBien && lm.longBien.length) {
    const m = mid(lm.longBien), b = fromRing(lm.longBien);
    add('cau_long_bien', 'Cầu Long Biên', 'bridge', { x: m[0], z: m[1], r: b.r });
  }
  for (const [vi, en, icon, x, z] of (st && st.marks) || []) // lakes, squares, pagodas...
    if (!byName.has(normName(vi))) add(idOf(vi), vi, icon, { x, z, r: 30 }, en);
  for (const it of (lm && lm.places) || [])
    if (!byName.has(normName(it.name))) add(idOf(it.name), it.name, it.kind, fromRing(it.ring));

  // ---- streets: exact spelling first, then accent-insensitive ----
  const exact = new Map(), loose = new Map(), cache = new Map();
  streetNames().forEach((n, i) => {
    const bare = n.toLocaleLowerCase('vi').replace(/^(phố|đường)\s+/, '');
    if (!exact.has(bare)) exact.set(bare, i);
    const k = normName(n), old = loose.get(k);
    // "Phố X" / "Đường X" win over "Ngõ X"
    if (old === undefined || (/^(Ngõ|Ngách|Hẻm)\s/.test(streetNames()[old]) && !/^(Ngõ|Ngách|Hẻm)\s/.test(n))) loose.set(k, i);
  });
  function street(name) {
    const bare = String(name || '').toLocaleLowerCase('vi').trim().replace(/^(phố|đường)\s+/, '');
    const i = exact.has(bare) ? exact.get(bare) : loose.get(normName(name));
    if (i === undefined) return null;
    if (cache.has(i)) return cache.get(i);
    const lines = streetLines(i);
    if (!lines.length) return null;
    const main = chain(lines);
    const cum = [0];
    for (let k = 1; k < main.length; k++) cum.push(cum[k - 1] + Math.hypot(main[k][0] - main[k - 1][0], main[k][1] - main[k - 1][1]));
    const L = cum[cum.length - 1];
    const at = (t) => { // t 0..1 along the street -> { x, z, dx, dz }
      const s = Math.max(0, Math.min(1, t)) * L;
      let k = 1;
      while (k < main.length - 1 && cum[k] < s) k++;
      const a = main[k - 1], b = main[k], l = cum[k] - cum[k - 1] || 1, u = (s - cum[k - 1]) / l;
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
    };
    const out = { name: streetNames()[i], lines, length: L, start: at(0), mid: at(0.5), end: at(1), at };
    cache.set(i, out);
    return out;
  }
  return {
    place: (q) => byId.get(q) || byName.get(normName(q)) || null,
    places: (kind) => (kind ? all.filter((p) => p.kind === kind) : all.slice()),
    street,
    streets: () => streetNames().slice(),
    streetAt: (x, z, maxD) => streetNameAt(x, z, maxD),
  };
}

// longest end-to-end run of the OSM ways that share one street name
function chain(lines) {
  const left = lines.map((l) => l.slice()).sort((a, b) => b.length - a.length);
  const len = (l) => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
  const near = (p, q) => Math.abs(p[0] - q[0]) < 1.5 && Math.abs(p[1] - q[1]) < 1.5;
  let best = null, bestL = -1;
  while (left.length) {
    let c = left.shift();
    for (let hit = true; hit;) {
      hit = false;
      for (let i = 0; i < left.length; i++) {
        const l = left[i], s = c[0], e = c[c.length - 1], a = l[0], z = l[l.length - 1];
        if (near(e, a)) c = c.concat(l.slice(1));
        else if (near(e, z)) c = c.concat(l.slice(0, -1).reverse());
        else if (near(s, z)) c = l.slice(0, -1).concat(c);
        else if (near(s, a)) c = l.slice(1).reverse().concat(c);
        else continue;
        left.splice(i, 1); hit = true; break;
      }
    }
    const L = len(c);
    if (L > bestL) { bestL = L; best = c; }
  }
  return best;
}
