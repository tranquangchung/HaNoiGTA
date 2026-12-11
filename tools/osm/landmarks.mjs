#!/usr/bin/env node
// tools/osm/landmarks.mjs — extract real footprints of Hanoi landmarks from the
// Overpass cache (tools/osm/cache, see fetch.sh) into assets/osm/landmarks.json.
// src/world/osm/landmarks.js places its hand-modelled landmarks on these footprints
// (position + orientation + size) and hides the plain OSM box underneath.
// Also emits Hồ Gươm islands (inner rings of the lake), the Long Biên rail
// bridge polyline, the Thê Húc footbridge and named Old Quarter streets.
// Usage: node tools/osm/landmarks.mjs   Data (c) OpenStreetMap contributors, ODbL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, 'cache');
const OUT = path.resolve(HERE, '..', '..', 'assets', 'osm', 'landmarks.json');

// same projection as build.mjs
const LAT0 = 21.0288, LON0 = 105.8525;
const MPLON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const MPLAT = 110574;
const px = (lon) => (lon - LON0) * MPLON;
const pz = (lat) => -(lat - LAT0) * MPLAT;
const r1 = (v) => Math.round(v * 10) / 10;
const pt = (g) => [r1(px(g.lon)), r1(pz(g.lat))];

// key -> exact OSM name (first match wins; buildings only unless noted)
const WANT = {
  thapRua: 'Tháp Rùa', ngocSon: 'Đền Ngọc Sơn', tranBa: 'Đình Trấn Ba', thapBut: 'Tháp Bút',
  church: 'Nhà thờ Lớn', opera: 'Nhà hát Lớn', dongXuan: 'Chợ Đồng Xuân',
  cotCo: 'Cột cờ Hà Nội', oqc: 'Ô Quan Chưởng', lang: 'Lăng Chủ tịch Hồ Chí Minh',
  tranQuoc: 'Chùa Trấn Quốc', postOffice: 'Tòa nhà trung tâm Bưu điện Hà Nội',
  hoaPhong: 'Tháp Hòa Phong', thuyTa: 'Nhà hàng Thủy Tạ', muaRoi: 'Nhà hát Múa rối nước Thăng Long',
  dongHo: 'Đồng hồ hữu nghị Thụy Sĩ (Đồng hồ hoa)',
  motCot: 'Chùa Một Cột', khueVanCac: 'Khuê Văn Các', vanMieuMon: 'Văn Miếu Môn', doanMon: 'Đoan Môn',
  gaHaNoi: 'Ga Hà Nội', phuChuTich: 'Phủ Chủ Tịch', quanThanh: 'Đền Quán Thánh', hoaLo: 'Nhà tù Hỏa Lò',
  bthcm: 'Bảo tàng Hồ Chí Minh', nhaSan: 'Nhà sàn Bác Hồ', quocHoi: 'Nhà Quốc hội', cuaBac: 'Cửa Bắc',
  nhaThoCuaBac: 'Nhà thờ Cửa Bắc', thapNuoc: 'Tháp nước Hàng Đậu', hauLau: 'Hậu Lâu',
  trangTienPlaza: 'Tràng Tiền Plaza', kinhThien: 'Điện Kính Thiên',
};
// landmarks OSM leaves unnamed: claim the building under a known point
const AT = { metropole: [371, 364], baoTangLS: [748, 453] };
// Old Quarter box for street name plates
const OQ = { x0: -560, x1: 260, z0: -1100, z1: -230 };

const files = fs.readdirSync(CACHE).filter((f) => f.endsWith('.json'));
const els = new Map();
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8'));
  for (const e of j.elements || []) els.set(e.type + '/' + e.id, e);
}

const out = { items: {}, islands: [], theHuc: null, longBien: [], streets: [], places: [] };
const PLACE_KIND = (t) => {
  const b = t.building || '', a = t.amenity || '', tr = t.tourism || '', h = t.historic || '';
  if (a === 'place_of_worship') return t.religion === 'christian' || b === 'church' || b === 'cathedral' ? 'church' : 'temple';
  if (['temple', 'shrine', 'pagoda', 'religious'].includes(b)) return 'temple';
  if (b === 'church' || b === 'cathedral' || b === 'chapel') return 'church';
  if (['school', 'kindergarten', 'university', 'college'].includes(a) || ['school', 'kindergarten', 'university', 'college'].includes(b)) return 'school';
  if (a === 'hospital' || a === 'clinic' || b === 'hospital') return 'hospital';
  if (tr === 'museum' || b === 'museum' || tr === 'gallery') return 'museum';
  if (tr === 'hotel' || b === 'hotel' || tr === 'guest_house' || tr === 'hostel') return 'hotel';
  if (a === 'embassy' || t.office === 'diplomatic' || t.diplomatic) return 'embassy';
  if (a === 'marketplace' || b === 'retail' || b === 'commercial' || t.shop === 'mall' || t.shop === 'department_store') return 'market';
  if (a === 'theatre' || a === 'cinema' || a === 'arts_centre') return 'theatre';
  if (b === 'government' || a === 'townhall' || a === 'police' || a === 'courthouse' || t.office === 'government') return 'gov';
  if (a === 'bank') return 'bank';
  if (h || tr === 'attraction') return 'historic';
  if (b === 'office' || t.office) return 'office';
  return null;
};
const byName = new Map(Object.entries(WANT).map(([k, n]) => [n, k]));
for (const e of els.values()) {
  const t = e.tags || {};
  const name = t.name || '';
  if (e.type === 'way' && t.building && byName.has(name) && e.geometry) {
    const key = byName.get(name);
    if (out.items[key]) continue;
    const ring = e.geometry.map(pt);
    const lv = parseInt(t['building:levels']) || 0;
    out.items[key] = { name, kind: t.building, ring, h: parseFloat(t.height) || (lv ? lv * 3.5 : 0) };
  }
  if (e.type === 'way' && t.building && name && e.geometry && !byName.has(name)) {
    const kind = PLACE_KIND(t);
    if (kind) {
      const ring = e.geometry.map(pt);
      let a = 0;
      for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      a = Math.abs(a) / 2;
      const lv = parseInt(t['building:levels']) || 0;
      const weak = name.length < 4 || /^(Nhà|Tòa nhà|Toà nhà|Khu|Tòa|Toà|Khối) [A-Z0-9]{1,3}\d?$/.test(name);
      if (a > 60 && !weak) out.places.push({ name, kind, ring, a: Math.round(a), lv, h: parseFloat(t.height) || 0 });
    }
  }
  if (e.type === 'relation' && name === 'Hồ Hoàn Kiếm') {
    for (const m of e.members || [])
      if (m.role === 'inner' && m.geometry) out.islands.push(m.geometry.map(pt));
  }
  if (e.type === 'way' && name === 'Cầu Thê Húc' && e.geometry) out.theHuc = e.geometry.map(pt);
  if (e.type === 'way' && t.railway === 'rail' && name === 'Cầu Long Biên' && e.geometry)
    out.longBien.push(e.geometry.map(pt));
}
// unnamed landmarks: the building whose footprint contains the known point
function pipR(x, z, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], zi = r[i][1], xj = r[j][0], zj = r[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
for (const [key, [x, z]] of Object.entries(AT)) {
  // look in the built tiles (they also hold multipolygon buildings)
  const tf = path.resolve(HERE, '..', '..', 'assets', 'osm', `t_${Math.floor(x / 500)}_${Math.floor(z / 500)}.json`);
  if (!fs.existsSync(tf)) continue;
  let best = null, ba = 1e12;
  for (const b of JSON.parse(fs.readFileSync(tf, 'utf8')).buildings || []) {
    const ring = b.ring;
    let cx = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    const d = pipR(x, z, ring) ? 0 : Math.hypot(cx - x, cz - z);
    if (d < 30 && d < ba) { ba = d; best = ring; }
  }
  if (best) out.items[key] = { name: key, kind: 'yes', ring: best, h: 0 };
}
// places: biggest / most central first, capped
out.places.sort((p, q) => (Math.hypot(p.ring[0][0], p.ring[0][1]) / Math.sqrt(p.a)) - (Math.hypot(q.ring[0][0], q.ring[0][1]) / Math.sqrt(q.a)));
out.places = out.places.slice(0, 260);
// join the Long Biên rail pieces into one polyline ordered west -> east
{
  const segs = out.longBien;
  const all = [];
  for (const s of segs) for (const p of s) all.push(p);
  all.sort((a, b) => a[0] - b[0]);
  const ded = [];
  for (const p of all) if (!ded.length || Math.hypot(p[0] - ded[ded.length - 1][0], p[1] - ded[ded.length - 1][1]) > 1) ded.push(p);
  out.longBien = ded;
}
const missing = [...Object.keys(WANT), ...Object.keys(AT)].filter((k) => !out.items[k]);
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`landmarks: ${Object.keys(out.items).length}/${Object.keys(WANT).length} items` +
  (missing.length ? ' missing ' + missing.join(',') : '') +
  `, places ${out.places.length}, islands ${out.islands.length}, theHuc ${out.theHuc ? out.theHuc.length : 0} pts, longBien ${out.longBien.length} pts, ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
