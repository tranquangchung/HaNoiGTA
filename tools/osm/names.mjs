#!/usr/bin/env node
// tools/osm/names.mjs — "where am I in Hanoi" data for ?map=osm.
// Reads the raw Overpass cache that build.mjs uses (tools/osm/cache/) and emits
// assets/osm/streets.json:
//   names     street / place name table
//   roads     every road polyline, class + name index (minimap / big map / HUD)
//   water     lake + river polygons (Hồ Gươm, Hồ Tây, Trúc Bạch, sông Hồng …)
//   green     parks and gardens
//   rail      railway lines (incl. Long Biên bridge)
//   marks     named landmarks (real OSM feature centroids)
//   areas     named districts for "entering area" toasts
//   junc      junctions of two differently named streets (street-name plates)
// Coordinates: same projection as build.mjs (origin lat 21.0288 lon 105.8525,
// metres, x east, z south). Polylines are stored as integer half-metres,
// delta-encoded: [x0*2, z0*2, dx1, dz1, dx2, dz2, …].
// If cache/landmarks2.json is missing it is fetched once from Overpass.
// Usage: node tools/osm/names.mjs      Data: (c) OpenStreetMap contributors, ODbL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, 'cache');
const OUT = path.resolve(HERE, '..', '..', 'assets', 'osm', 'streets.json');

// ---------- projection (must match build.mjs) ----------
const LAT0 = 21.0288, LON0 = 105.8525;
const MPLON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const MPLAT = 110574;
const BBOX = { lat0: 21.010, lat1: 21.075, lon0: 105.805, lon1: 105.870 };
const px = (lon) => (lon - LON0) * MPLON;
const pz = (lat) => -(lat - LAT0) * MPLAT;
const WX0 = px(BBOX.lon0), WX1 = px(BBOX.lon1);
const WZ0 = pz(BBOX.lat1), WZ1 = pz(BBOX.lat0);
const MARGIN = 400; // keep geometry a little past the playable box (map edge looks continuous)

// ---------- road classes (minimap style buckets) ----------
// 0 trunk/motorway, 1 primary, 2 secondary, 3 tertiary, 4 residential/unclassified,
// 5 service/living, 6 pedestrian/footway (named only), 7 alley (ngõ/ngách: unnamed small)
const CLS = {
  motorway: 0, motorway_link: 0, trunk: 0, trunk_link: 0,
  primary: 1, primary_link: 1, secondary: 2, secondary_link: 2,
  tertiary: 3, tertiary_link: 3, unclassified: 4, residential: 4,
  living_street: 5, service: 5, pedestrian: 6, footway: 6, path: 6, steps: 6, cycleway: 6, track: 6,
};

// ---------- cache ----------
const B = `${BBOX.lat0},${BBOX.lon0},${BBOX.lat1},${BBOX.lon1}`;
const LANDMARK_Q = `[out:json][timeout:120];(` +
  `nwr["tourism"]["name"](${B});nwr["historic"]["name"](${B});` +
  `nwr["leisure"~"park|garden|square"]["name"](${B});nwr["natural"="water"]["name"](${B});` +
  `nwr["amenity"~"place_of_worship|theatre|marketplace"]["name"](${B});` +
  `nwr["railway"="station"]["name"](${B});way["bridge"]["name"](${B});` +
  `nwr["amenity"~"university|college|hospital|library"]["name"](${B});` +
  `node["place"~"suburb|quarter|neighbourhood"](${B});nwr["place"="square"](${B});` +
  `);out center tags;`;

async function ensureLandmarks() {
  const f = path.join(CACHE, 'landmarks2.json');
  if (fs.existsSync(f)) return;
  console.log('fetching landmarks from Overpass (one small query)…');
  for (const url of ['https://lz4.overpass-api.de/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
    try {
      const r = await fetch(url, {
        method: 'POST', headers: { 'User-Agent': 'hanoigta-osm-import', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(LANDMARK_Q),
      });
      const t = await r.text();
      if (r.ok && t.startsWith('{') && t.includes('"elements"')) { fs.writeFileSync(f, t); return; }
    } catch (e) { console.warn('overpass:', e.message); }
    await new Promise((res) => setTimeout(res, 15000));
  }
  console.warn('WARN landmarks fetch failed — landmarks limited to building/poi cache');
}

function load(name) {
  const f = path.join(CACHE, name + '.json');
  if (!fs.existsSync(f)) { console.warn('WARN missing cache:', name); return []; }
  return JSON.parse(fs.readFileSync(f, 'utf8')).elements || [];
}

// ---------- geometry helpers ----------
const inBox = (x, z, m) => x > WX0 - m && x < WX1 + m && z > WZ0 - m && z < WZ1 + m;
function dp(pts, tol) { // Douglas–Peucker
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, z] = pts[i];
      let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function enc(pts) { // integer half-metres, delta encoded
  const out = [];
  let lx = 0, lz = 0;
  pts.forEach((p, i) => {
    const x = Math.round(p[0] * 2), z = Math.round(p[1] * 2);
    if (i === 0) out.push(x, z); else out.push(x - lx, z - lz);
    lx = x; lz = z;
  });
  return out;
}
const ringArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); };
const centroid = (r) => { let sx = 0, sz = 0; for (const p of r) { sx += p[0]; sz += p[1]; } return [sx / r.length, sz / r.length]; };
const geomPts = (g) => (g || []).map((q) => [px(q.lon), pz(q.lat)]);
// join open member ways of a multipolygon into closed rings (endpoint matching)
function joinRings(ways) {
  const key = (p) => Math.round(p[0] * 10) + ':' + Math.round(p[1] * 10);
  const rest = ways.filter((w) => w.length > 1).map((w) => w.slice());
  const rings = [];
  while (rest.length) {
    let cur = rest.pop();
    let grew = true;
    while (key(cur[0]) !== key(cur[cur.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < rest.length; i++) {
        const w = rest[i], e = key(cur[cur.length - 1]);
        if (key(w[0]) === e) { cur = cur.concat(w.slice(1)); }
        else if (key(w[w.length - 1]) === e) { cur = cur.concat(w.slice(0, -1).reverse()); }
        else continue;
        rest.splice(i, 1); grew = true; break;
      }
    }
    if (cur.length > 3) rings.push(cur);
  }
  return rings;
}
function polys(el) { // -> {outer:[ring], inner:[ring]}
  if (el.type === 'way') return { outer: [geomPts(el.geometry)], inner: [] };
  const o = [], n = [];
  for (const m of el.members || []) {
    if (m.type !== 'way' || !m.geometry) continue;
    (m.role === 'inner' ? n : o).push(geomPts(m.geometry));
  }
  return { outer: joinRings(o), inner: joinRings(n) };
}

// ---------- main ----------
await ensureLandmarks();
const names = [], nameIdx = new Map();
const nid = (n) => { if (!nameIdx.has(n)) { nameIdx.set(n, names.length); names.push(n); } return nameIdx.get(n); };

// roads ---------------------------------------------------------------
const roadEls = new Map();
for (const q of ['roads_q1', 'roads_q2', 'roads_q3', 'roads_q4'])
  for (const e of load(q)) if (e.type === 'way') roadEls.set(e.id, e);
const roads = [];
const pieces = []; // named ways, chained end-to-end per name below (longer label runs)
function emit(c, name, pts) {
  const s = dp(pts, c <= 3 ? 1.2 : 1.6);
  nPts += s.length;
  roads.push([c, name ? nid(name) : -1, enc(s)]);
}
const nodeStreets = new Map(); // osm node id -> [{name, dir:[dx,dz], cls}]
let nPts = 0;
for (const e of roadEls.values()) {
  const t = e.tags || {};
  let c = CLS[t.highway];
  if (c === undefined || !e.geometry || e.geometry.length < 2) continue;
  if (t.area === 'yes') continue;
  const name = t.name || null;
  if (c === 6 && !name && t.highway !== 'pedestrian') continue; // unnamed footpaths: noise on a city map
  if (c === 5 && !name && t.highway === 'service' && t.service && t.service !== 'alley') continue; // parking aisles, driveways
  if (c === 5 && !name && t.highway === 'service' && !t.service) c = 7;
  if (c === 4 && !name) c = 7; // unnamed residential = ngõ
  const pts = geomPts(e.geometry);
  if (!pts.some((p) => inBox(p[0], p[1], MARGIN))) continue;
  if (name && e.nodes && e.nodes.length === pts.length) pieces.push({ c, name, pts, a: e.nodes[0], b: e.nodes[e.nodes.length - 1] });
  else emit(c, name, pts);
  // junction bookkeeping (named drivable streets only)
  if (name && c <= 5 && e.nodes) {
    e.nodes.forEach((id, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      let arr = nodeStreets.get(id);
      if (!arr) nodeStreets.set(id, arr = []);
      arr.push({ name, dir: [dx / L, dz / L], cls: c, p: pts[i] });
    });
  }
}
// chain same-name ways that share an end node (same class keeps styling exact)
{
  const ends = new Map(); // name|node -> [piece]
  const ek = (p, id) => p.name + '|' + id;
  for (const p of pieces) for (const id of [p.a, p.b]) {
    const k = ek(p, id);
    if (!ends.has(k)) ends.set(k, []);
    ends.get(k).push(p);
  }
  const takeNext = (p, id) => {
    const L = ends.get(ek(p, id));
    if (!L || L.length !== 2) return null; // stop at forks
    const q = L[0] === p ? L[1] : L[0];
    return q.used || q.c !== p.c ? null : q;
  };
  for (const p of pieces) {
    if (p.used) continue;
    p.used = true;
    let pts = p.pts.slice(), head = p.a, tail = p.b, q;
    let cur = p;
    while ((q = takeNext(cur, tail))) {
      q.used = true;
      if (q.a === tail) { pts = pts.concat(q.pts.slice(1)); tail = q.b; } else { pts = pts.concat(q.pts.slice(0, -1).reverse()); tail = q.a; }
      cur = q;
      if (tail === head) break; // ring
    }
    cur = p;
    while (tail !== head && (q = takeNext(cur, head))) {
      q.used = true;
      if (q.b === head) { pts = q.pts.slice(0, -1).concat(pts); head = q.a; } else { pts = q.pts.slice(1).reverse().concat(pts); head = q.b; }
      cur = q;
    }
    emit(p.c, p.name, pts);
  }
}
// draw order: small first so arterials sit on top
roads.sort((a, b) => b[0] - a[0]);

// junctions of two differently named streets -------------------------
const junc = [];
const seenPair = new Map(); // "a|b" -> [[x,z]]
for (const arr of nodeStreets.values()) {
  if (arr.length < 2) continue;
  for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
    const A = arr[i], Bq = arr[j];
    if (A.name === Bq.name) continue;
    const [x, z] = A.p;
    if (!inBox(x, z, 0)) continue;
    const k = A.name < Bq.name ? A.name + '|' + Bq.name : Bq.name + '|' + A.name;
    const prev = seenPair.get(k) || [];
    if (prev.some((q) => Math.hypot(q[0] - x, q[1] - z) < 60)) continue;
    prev.push([x, z]); seenPair.set(k, prev);
    // [x2, z2, nameA, angA(deg), clsA, nameB, angB, clsB]
    junc.push([Math.round(x * 2), Math.round(z * 2),
      nid(A.name), Math.round(Math.atan2(A.dir[1], A.dir[0]) * 180 / Math.PI), A.cls,
      nid(Bq.name), Math.round(Math.atan2(Bq.dir[1], Bq.dir[0]) * 180 / Math.PI), Bq.cls]);
  }
}

// water / green / rail -------------------------------------------------
const water = [], green = [];
const waterNamed = [];
for (const e of load('water')) {
  const t = e.tags || {};
  const { outer, inner } = polys(e);
  for (const r of outer) {
    if (r.length < 4 || !r.some((p) => inBox(p[0], p[1], MARGIN * 3))) continue;
    const a = ringArea(r);
    if (a < 150) continue;
    const s = dp(r, a > 200000 ? 3 : 1.2);
    water.push([0, enc(s)]);
    if (t.name && a > 5000) waterNamed.push({ name: t.name, c: centroid(r), a });
  }
  for (const r of inner) {
    if (r.length < 4 || ringArea(r) < 150 || !r.some((p) => inBox(p[0], p[1], MARGIN))) continue;
    water.push([1, enc(dp(r, 1.2))]); // hole (islands: Ngọc Sơn, Tháp Rùa)
  }
}
for (const e of load('green')) {
  const t = e.tags || {};
  const k = t.leisure === 'park' || t.leisure === 'garden' ? 0 : 1;
  for (const r of polys(e).outer) {
    if (r.length < 4 || !r.some((p) => inBox(p[0], p[1], MARGIN))) continue;
    if (ringArea(r) < 300) continue;
    green.push([k, enc(dp(r, 1.5))]);
  }
}
const rail = [];
for (const e of load('rail')) {
  if (e.type !== 'way' || !e.geometry) continue;
  const pts = geomPts(e.geometry);
  if (!pts.some((p) => inBox(p[0], p[1], MARGIN))) continue;
  rail.push(enc(dp(pts, 2)));
}

// landmarks ------------------------------------------------------------
// Each entry: display name, English, icon kind, match rules (first hit wins).
// Positions come from the matching OSM feature (way/relation centre, node).
const LM_ELS = [];
for (const e of load('landmarks2')) LM_ELS.push(e);
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
  for (const e of load(`buildings_b${r}${c}`)) if (e.tags && e.tags.name) LM_ELS.push(e);
const posOf = (e) => {
  if (e.center) return [px(e.center.lon), pz(e.center.lat)];
  if (e.lat != null) return [px(e.lon), pz(e.lat)];
  if (e.geometry) return centroid(geomPts(e.geometry));
  if (e.bounds) return [px((e.bounds.minlon + e.bounds.maxlon) / 2), pz((e.bounds.minlat + e.bounds.maxlat) / 2)];
  return null;
};
const LANDMARKS = [
  // [display, english, icon, exact OSM name(s), pri]   pri 0 = always shown, 1 = zoomed in
  ['Hồ Hoàn Kiếm', 'Hoan Kiem Lake', 'lake', ['Hồ Hoàn Kiếm'], 0],
  ['Tháp Rùa', 'Turtle Tower', 'monument', ['Tháp Rùa'], 1],
  ['Đền Ngọc Sơn', 'Ngoc Son Temple', 'temple', ['Đền Ngọc Sơn'], 1],
  ['Cầu Thê Húc', 'The Huc Bridge', 'bridge', ['Cầu Thê Húc'], 1],
  ['Tượng đài Lý Thái Tổ', 'Ly Thai To Statue', 'monument', ['Tượng đài Lý Thái Tổ'], 1],
  ['Nhà thờ Lớn', "St Joseph's Cathedral", 'church', ['Nhà thờ Lớn'], 0],
  ['Nhà hát Lớn', 'Hanoi Opera House', 'theatre', ['Nhà hát Lớn'], 0],
  ['Chợ Đồng Xuân', 'Dong Xuan Market', 'market', ['Chợ Đồng Xuân'], 0],
  ['Ô Quan Chưởng', 'O Quan Chuong Gate', 'gate', ['Ô Quan Chưởng'], 1],
  ['Cầu Long Biên', 'Long Bien Bridge', 'bridge', ['Cầu Long Biên'], 0],
  ['Ga Long Biên', 'Long Bien Station', 'train', ['Ga Long Biên', 'Long Biên'], 1],
  ['Chợ Long Biên', 'Long Bien Market', 'market', ['Chợ Long Biên'], 1],
  ['Ga Hà Nội', 'Hanoi Railway Station', 'train', ['Ga Hà Nội'], 0],
  ['Cột cờ Hà Nội', 'Hanoi Flag Tower', 'monument', ['Cột cờ Hà Nội'], 0],
  ['Lăng Chủ tịch Hồ Chí Minh', 'Ho Chi Minh Mausoleum', 'monument', ['Lăng Chủ tịch Hồ Chí Minh'], 0],
  ['Quảng trường Ba Đình', 'Ba Dinh Square', 'square', ['Quảng trường Ba Đình'], 0],
  ['Chùa Một Cột', 'One Pillar Pagoda', 'temple', ['Chùa Một Cột'], 1],
  ['Hoàng thành Thăng Long', 'Imperial Citadel', 'castle', ['Hoàng thành Thăng Long'], 0],
  ['Văn Miếu – Quốc Tử Giám', 'Temple of Literature', 'temple', ['Văn Miếu Môn', 'Văn Miếu - Quốc Tử Giám'], 0],
  ['Hồ Tây', 'West Lake', 'lake', ['Hồ Tây'], 0],
  ['Chùa Trấn Quốc', 'Tran Quoc Pagoda', 'temple', ['Chùa Trấn Quốc'], 0],
  ['Đền Quán Thánh', 'Quan Thanh Temple', 'temple', ['Đền Quán Thánh'], 1],
  ['Hồ Trúc Bạch', 'Truc Bach Lake', 'lake', ['Hồ Trúc Bạch'], 0],
  ['Hồ Thiền Quang', 'Thien Quang Lake', 'lake', ['Hồ Thiền Quang'], 1],
  ['Công viên Thống Nhất', 'Thong Nhat Park', 'park', ['Công viên Thống Nhất'], 0],
  ['Hồ Giảng Võ', 'Giang Vo Lake', 'lake', ['Hồ Giảng Võ'], 1],
  ['Công viên Thủ Lệ', 'Thu Le Zoo', 'park', ['Công viên Thủ Lệ'], 1],
  ['Nhà hát Múa rối Thăng Long', 'Water Puppet Theatre', 'theatre', ['Nhà hát Múa rối nước Thăng Long'], 1],
  ['Chợ đêm Hàng Đào', 'Old Quarter Night Market', 'market', ['Chợ Đêm Hàng Đào – Đồng Xuân'], 1],
];
const marks = [];
const byName = new Map();
for (const e of LM_ELS) {
  const n = e.tags && e.tags.name;
  if (!n) continue;
  if (!byName.has(n)) byName.set(n, []);
  byName.get(n).push(e);
}
for (const [disp, en, icon, keys, pri] of LANDMARKS) {
  let pos = null;
  for (const k of keys) {
    const els = byName.get(k);
    if (!els) continue;
    // prefer area features (way/relation) over nodes; for bridges, the longest
    let best = null, bs = -1;
    for (const e of els) {
      const p = posOf(e);
      if (!p || !inBox(p[0], p[1], 200)) continue;
      const s = e.type === 'relation' ? 3 : e.type === 'way' ? 2 : 1;
      if (s > bs) { bs = s; best = p; }
    }
    if (best) { pos = best; break; }
  }
  if (!pos) { console.warn('WARN landmark not found:', disp); continue; }
  // Văn Miếu: the gate sits on the south wall; the complex centre is ~170 m north
  if (keys[0] === 'Văn Miếu Môn' && byName.has('Văn Miếu Môn')) pos = [pos[0], pos[1] - 170];
  marks.push([disp, en, icon, Math.round(pos[0] * 2) / 2, Math.round(pos[1] * 2) / 2, pri]);
}
// auto-fill: more real named places (museums, pagodas, temples, markets,
// hospitals, universities, stations, bridges, parks …) ranked by notability
{
  const TARGET = 104;
  const BAD = /Công an|Uỷ ban|Ủy ban|UBND|Trạm|Khách sạn|Hotel|Hostel|Đường sắt|Xí nghiệp|Kho bạc|Ban quản lý|Đội |Phòng khám|Trung tâm Y tế/i;
  const kindOf = (t, n) => {
    if (t.railway === 'station') return 'train';
    if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
    if (t.amenity === 'place_of_worship') return /^Nhà thờ|Thánh đường/.test(n) ? 'church' : 'temple';
    if (t.amenity === 'marketplace') return 'market';
    if (t.amenity === 'theatre') return 'theatre';
    if (t.amenity === 'university' || t.amenity === 'college') return 'school';
    if (t.amenity === 'hospital') return 'hospital';
    if (t.amenity === 'library') return 'library';
    if (t.leisure === 'park' || t.leisure === 'garden' || t.tourism === 'zoo') return 'park';
    if (t.bridge && t.bridge !== 'no' && /^Cầu /.test(n)) return 'bridge';
    if (t.historic === 'city_gate') return 'gate';
    if (t.historic === 'castle') return 'castle';
    if (t.historic || t.tourism === 'attraction') return 'monument';
    return null;
  };
  const cands = [];
  for (const e of LM_ELS) {
    const t = e.tags || {}, n = t.name;
    if (!n || n.length < 4 || BAD.test(n) || /^[A-Za-z0-9 .'-]+$/.test(n)) continue; // skip English-only duplicates
    const k = kindOf(t, n);
    if (!k) continue;
    const p = posOf(e);
    if (!p || !inBox(p[0], p[1], -60)) continue;
    let sc = (t.wikidata || t.wikipedia ? 3 : 0) + (t.heritage ? 2 : 0) + (e.type !== 'node' ? 1 : 0) +
      (t.tourism === 'attraction' || t.tourism === 'museum' ? 2 : 0) + (k === 'temple' && /^(Chùa|Đền)/.test(n) ? 1 : 0) +
      (k === 'hospital' || k === 'school' ? -0.5 : 0) + (Math.hypot(p[0], p[1]) < 2500 ? 1 : 0);
    cands.push({ n, en: t['name:en'] || '', k, p, sc });
  }
  cands.sort((a, b) => b.sc - a.sc);
  for (const c of cands) {
    if (marks.length >= TARGET) break;
    if (marks.some((m) => m[0] === c.n || Math.hypot(m[3] - c.p[0], m[4] - c.p[1]) < 70)) continue;
    marks.push([c.n, c.en, c.k, Math.round(c.p[0] * 2) / 2, Math.round(c.p[1] * 2) / 2, 2]);
  }
}
// streets worth a landmark entry (walking streets)
const streetMid = (nm) => {
  let sx = 0, sz = 0, n = 0;
  for (const e of roadEls.values()) if (e.tags && e.tags.name === nm && e.geometry) for (const p of geomPts(e.geometry)) { sx += p[0]; sz += p[1]; n++; }
  return n ? [sx / n, sz / n] : null;
};
for (const [nm, disp, en] of [['Phố Tạ Hiện', 'Phố Tạ Hiện', 'Ta Hien beer street'], ['Phố Hàng Mã', 'Phố Hàng Mã', 'Hang Ma street']]) {
  const p = streetMid(nm);
  if (p) marks.push([disp, en, 'beer', Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2, 1]);
}

// areas (toasts) -----------------------------------------------------------
const mk = (n) => marks.find((m) => m[0] === n);
const areas = [];
const addArea = (vi, en, at, r) => { if (at) areas.push([vi, en, Math.round(at[0]), Math.round(at[1]), r]); };
const lm = (n) => { const m = mk(n); return m ? [m[3], m[4]] : null; };
// Old Quarter centre: mean of the "Hàng …" streets north of the lake
{
  let sx = 0, sz = 0, n = 0;
  for (const e of roadEls.values()) {
    const nm = e.tags && e.tags.name;
    if (!nm || !/^Phố Hàng /.test(nm) || !e.geometry) continue;
    for (const p of geomPts(e.geometry)) if (p[1] < 0 && p[1] > -1500 && Math.abs(p[0]) < 900) { sx += p[0]; sz += p[1]; n++; }
  }
  if (n) addArea('Phố cổ Hà Nội', 'Hanoi Old Quarter', [sx / n, sz / n], 420);
}
addArea('Hồ Hoàn Kiếm', 'Hoan Kiem Lake', lm('Hồ Hoàn Kiếm'), 380);
addArea('Phố đi bộ Hồ Gươm', 'Hoan Kiem walking street', lm('Tượng đài Lý Thái Tổ'), 120);
addArea('Ba Đình', 'Ba Dinh political centre', lm('Quảng trường Ba Đình'), 520);
addArea('Hoàng thành Thăng Long', 'Imperial Citadel', lm('Hoàng thành Thăng Long'), 330);
addArea('Văn Miếu – Quốc Tử Giám', 'Temple of Literature', lm('Văn Miếu – Quốc Tử Giám'), 200);
addArea('Hồ Tây', 'West Lake', lm('Hồ Tây'), 1500);
addArea('Hồ Trúc Bạch', 'Truc Bach Lake', lm('Hồ Trúc Bạch'), 400);
addArea('Cầu Long Biên', 'Long Bien Bridge', lm('Cầu Long Biên'), 450);
addArea('Ga Hà Nội', 'Hanoi Railway Station', lm('Ga Hà Nội'), 250);
addArea('Phố Tạ Hiện', 'Ta Hien beer street', lm('Phố Tạ Hiện'), 90);
addArea('Nhà hát Lớn', 'Opera House', lm('Nhà hát Lớn'), 160);
addArea('Nhà thờ Lớn', "St Joseph's Cathedral", lm('Nhà thờ Lớn'), 110);
addArea('Chợ Đồng Xuân', 'Dong Xuan Market', lm('Chợ Đồng Xuân'), 150);
addArea('Công viên Thống Nhất', 'Thong Nhat Park', lm('Công viên Thống Nhất'), 450);

// water labels (named lakes not already a landmark)
for (const w of waterNamed) {
  if (marks.some((m) => m[0] === w.name)) continue;
  if (!inBox(w.c[0], w.c[1], 0) || w.a < 15000) continue;
  marks.push([w.name, '', 'lake', Math.round(w.c[0] * 2) / 2, Math.round(w.c[1] * 2) / 2, 1]);
}

const out = {
  v: 1, origin: { lat: LAT0, lon: LON0 },
  world: { x0: Math.round(WX0), z0: Math.round(WZ0), x1: Math.round(WX1), z1: Math.round(WZ1) },
  attribution: '© OpenStreetMap contributors',
  names, roads, water, green, rail, marks, areas, junc,
};
const json = JSON.stringify(out);
fs.writeFileSync(OUT, json);
console.log(`streets.json: ${(json.length / 1024).toFixed(0)} KB — ${names.length} names, ${roads.length} roads (${nPts} pts), ` +
  `${water.length} water, ${green.length} green, ${rail.length} rail, ${marks.length} marks, ${areas.length} areas, ${junc.length} junctions`);
