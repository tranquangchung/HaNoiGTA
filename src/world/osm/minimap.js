// minimap.js — "where am I in Hanoi" for ?map=osm (no-op on the hand-made city).
// Loads assets/osm/streets.json (tools/osm/names.mjs) and provides:
//  * a real street map as the HUD minimap / big-map base (hud.setMapBase):
//    roads by class, lakes + Sông Hồng, parks, railway, street-name + ward-name labels,
//    landmark icons — pre-rendered into 256 px tiles per zoom level (LRU cache),
//    so a frame only blits a handful of tiles;
//  * the current street name under the minimap (nearest named street ≤ 15 m,
//    debounced) and a toast when entering a famous area (Phố cổ, Hồ Gươm, Ba Đình…)
//    and on arrival at any of ~100 named places.
// API: ctx.osmNames = { ready, data, streetAt(x, z, maxD), street, area, stats }.
// Data: © OpenStreetMap contributors (ODbL).

const TILE_PX = 256;
const LEVELS = [1.44, 0.72, 0.36, 0.18, 0.09]; // px per metre per zoom level
const MAX_TILES = 72;                          // LRU canvas cache
const NEW_TILES_PER_DRAW = 2;                  // render budget per map draw
const STREET_D = 15;                           // metres: "on" a street
const FONT = 'system-ui,Segoe UI,Roboto,sans-serif';

// palette: dark "night map" that sits well in the HUD panel
const COL = {
  void: '#10141c', land: '#1f2531', green: '#24402f', green2: '#22392c',
  water: '#2f6488', waterEdge: '#3f7aa2', rail: '#6d6a74',
};
// road classes from names.mjs: 0 trunk, 1 primary, 2 secondary, 3 tertiary,
// 4 residential, 5 service/living, 6 pedestrian/footway, 7 alley (ngõ)
const RC = [
  { w: 15, min: 3.2, col: '#f0a43a', edge: '#8a5414' },
  { w: 13, min: 2.8, col: '#f3c95a', edge: '#8c6a1c' },
  { w: 11, min: 2.4, col: '#e8dc9a', edge: '#77703f' },
  { w: 9, min: 2.0, col: '#c9ccd6', edge: '#5d6170' },
  { w: 6.5, min: 1.4, col: '#9aa1b0', edge: null },
  { w: 4.5, min: 1.0, col: '#6f7686', edge: null },
  { w: 4, min: 1.0, col: '#b39a77', edge: null, dash: true },
  { w: 3.2, min: 0.8, col: '#555c6b', edge: null },
];
const ICON = {
  lake: '#5fb4e8', temple: '#e0603c', church: '#a77be0', theatre: '#e25fa0', market: '#f0a040',
  train: '#9aa3b5', bridge: '#c8a46a', monument: '#ffd166', castle: '#d9a441', square: '#ffd166',
  park: '#6cc070', gate: '#d9a441', beer: '#f6c34a',
  museum: '#4fc3c8', hospital: '#ff6b6b', school: '#8fa8ff', library: '#8fa8ff',
};

// MP14: ward-level locality names for the map labels (minimap + big map).
// Real OSM data: place=neighbourhood|quarter|suburb nodes inside the map bbox,
// deduplicated by name (best rank, nearest to the group centroid) — extracted
// from the same Overpass cache that produced assets/osm/streets.json
// (tools/osm/names.mjs LANDMARK_Q). [name, x, z] metres, same projection.
// (c) OpenStreetMap contributors (ODbL).
const WARDS = [
  ['Ái Mộ', 1754, -1442],
  ['An Dương', -1220, -2866],
  ['An Xá', -120, -1654],
  ['Ba Đình', -1670, -1187],
  ['Bái Ân', -4723, -2771],
  ['Bắc Cầu', 43, -4800],
  ['Bồ Đề', 1429, -3157],
  ['Cống Vị', -4545, -1031],
  ['Cống Yên', -4586, -1881],
  ['Cửa Nam', -176, 623],
  ['Đại Yên', -3219, -909],
  ['Đoài Môn', -4917, -1301],
  ['Đống Đa', -3564, 1998],
  ['Đồng Nhân', 1263, 1620],
  ['Đường Hoa', -2538, -4634],
  ['Gia Quất Hạ', 1747, -3031],
  ['Gia Thượng', 1557, -3760],
  ['Giảng Võ', -3699, 393],
  ['Hai Bà Trưng', -45, 1532],
  ['Hào Nam', -2835, 404],
  ['Hoàn Kiếm', -188, -387],
  ['Hoàng Cầu', -3154, 850],
  ['Hoè Nhai', -489, -1473],
  ['Hồ Khẩu', -4188, -2064],
  ['Hồng Hà', -8, -2185],
  ['Hữu Tiệp', -2593, -1104],
  ['Kẻ Bưởi', -4521, -2566],
  ['Kẻ Đáy', -4449, 2027],
  ['Khu phố cổ', -256, -721],
  ['Kim Liên', -1413, 1906],
  ['Kim Mã Hạ', -2715, -267],
  ['Kim Mã Thượng', -4154, -806],
  ['Láng Hạ', -4570, 1638],
  ['Liễu Giai', -3611, -924],
  ['Linh Quang', -1695, 605],
  ['Lương Yên', 942, 1928],
  ['Mỹ Đức', -1481, 1319],
  ['Nam Đồng', -2675, 1253],
  ['Nghi Tàm', -2093, -3280],
  ['Nghĩa Dũng', -937, -2390],
  ['Ngọc Hà', -2583, -773],
  ['Ngọc Khánh', -4139, -78],
  ['Ngũ Xá', -1205, -1918],
  ['Nhược Công', -3658, 732],
  ['Ô Chợ Dừa', -2779, 636],
  ['Phú Viên', 1727, -577],
  ['Phúc Xá', -390, -1862],
  ['Quan La', -4931, -4510],
  ['Quan La Sở', -4540, -4122],
  ['Quan Thổ', -2225, 1027],
  ['Quảng Bá', -3064, -4127],
  ['Quần Ngựa', -3951, -1274],
  ['Tân Ấp', -663, -2092],
  ['Tây Hồ', -2954, -3554],
  ['Thạch Khối', -637, -1595],
  ['Thanh Giám', -1671, 332],
  ['Thịnh Hào', -2415, 572],
  ['Thịnh Quang', -4053, 1984],
  ['Thịnh Yên', 327, 1923],
  ['Thổ Quan', -1939, 1236],
  ['Thủ Lệ', -4894, -435],
  ['Thụy Khuê', -3186, -1577],
  ['Trích Sài', -4423, -2886],
  ['Trung Kính Thượng', -4890, 1797],
  ['Trung Phụng', -1456, 1539],
  ['Tứ Liên', -1953, -4010],
  ['Vạn Bảo', -2933, -1039],
  ['Vạn Phúc', -2991, -501],
  ['Văn Chương', -1967, 633],
  ['Văn Miếu - Quốc Tử Giám', -1697, 1069],
  ['Vân Hồ', -588, 2006],
  ['Vĩnh Phúc (phía Đông)', -3588, -1292],
  ['Vĩnh Phúc (phía Tây)', -4284, -1598],
  ['Võng Thị', -4282, -2624],
  ['Xã Đàn', -2352, 1484],
  ['Xóm Phô', 1159, -3183],
  ['Xuân Biểu', -2400, -535],
  ['Xuân Tảo', -4756, -3496],
  ['Yên Ninh', -861, -1618],
  ['Yên Phụ', -1698, -2677],
  ['Yên Thái', -4521, -2290],
  ['Yên Thành', -828, -1473],
  ['Yên Thế', -1274, 26],
];

export function create(ctx) {
  const city = ctx.city;
  if (!city || !city.group || city.group.name !== 'city-osm') return null;

  const stats = { tiles: 0, tileMs: 0, tileMax: 0, labelMs: [], draws: 0, drawMs: 0 };
  const api = { ready: false, data: null, street: null, area: null, place: null, placeCount: 0, streetAt, stats };
  ctx.osmNames = api;

  // ---------- data ----------
  let D = null;          // decoded data
  const roads = [];      // {c, n, p: Float32Array, x0,z0,x1,z1}
  const polys = [];      // {kind: 'w'|'h'|'g'|'g2'|'r', p, bbox}
  let marks = [], areas = [];
  const SG = 40;         // street grid cell (m)
  const sgrid = new Map(); // cell -> Int32Array-ish list of road*4096+seg
  const skey = (i, j) => (i + 2048) * 4096 + (j + 2048);

  function dec(a) {
    const n = a.length / 2, p = new Float32Array(a.length);
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) {
      x += a[i * 2]; z += a[i * 2 + 1];
      p[i * 2] = x / 2; p[i * 2 + 1] = z / 2;
    }
    return p;
  }
  function bboxOf(o) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const p = o.p;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
      if (p[i + 1] < z0) z0 = p[i + 1]; if (p[i + 1] > z1) z1 = p[i + 1];
    }
    o.x0 = x0; o.z0 = z0; o.x1 = x1; o.z1 = z1;
    return o;
  }
  function ingest(j) {
    D = j;
    for (const [c, n, e] of j.roads) roads.push(bboxOf({ c, n, p: dec(e) }));
    for (const [k, e] of j.water) polys.push(bboxOf({ kind: k ? 'h' : 'w', p: dec(e) }));
    for (const [k, e] of j.green) polys.push(bboxOf({ kind: k ? 'g2' : 'g', p: dec(e) }));
    for (const e of j.rail) polys.push(bboxOf({ kind: 'r', p: dec(e) }));
    // draw order: green, water, holes, rail
    const ord = { g2: 0, g: 1, w: 2, h: 3, r: 4 };
    polys.sort((a, b) => ord[a.kind] - ord[b.kind]);
    marks = j.marks.map(([vi, en, icon, x, z, pri]) => ({ vi, en, icon, x, z, pri,
      short: vi.length > 24 ? vi.slice(0, 22).trimEnd() + '…' : vi }));
    areas = j.areas.map(([vi, en, x, z, r]) => ({ vi, en, x, z, r }))
      .sort((a, b) => a.r - b.r); // smallest (most specific) first
    // street lookup grid: named roads only
    roads.forEach((r, ri) => {
      if (r.n < 0) return;
      const p = r.p;
      for (let s = 0; s + 3 < p.length; s += 2) {
        const i0 = Math.floor(Math.min(p[s], p[s + 2]) / SG), i1 = Math.floor(Math.max(p[s], p[s + 2]) / SG);
        const j0 = Math.floor(Math.min(p[s + 1], p[s + 3]) / SG), j1 = Math.floor(Math.max(p[s + 1], p[s + 3]) / SG);
        for (let i = i0; i <= i1; i++) for (let jj = j0; jj <= j1; jj++) {
          const k = skey(i, jj);
          let L = sgrid.get(k);
          if (!L) sgrid.set(k, L = []);
          L.push(ri * 4096 + (s >> 1));
        }
      }
    });
    api.data = j; api.ready = true;
    // place the minimap's labels now (one-off ~50 ms at load) instead of on the first drawn tile
    placeLabels(1);
    placeWards(1); // MP14: ward names placed with the street labels
  }
  fetch('assets/osm/streets.json')
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(ingest)
    .catch((e) => console.warn('[osmmap] streets.json unavailable:', e.message));

  // nearest named street within maxD metres -> name index (or -1); also sets lastD
  let lastD = 0;
  function streetIdx(x, z, maxD) {
    const i0 = Math.floor((x - maxD) / SG), i1 = Math.floor((x + maxD) / SG);
    const j0 = Math.floor((z - maxD) / SG), j1 = Math.floor((z + maxD) / SG);
    let best = -1, bd = maxD * maxD, bc = 9;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const L = sgrid.get(skey(i, j));
      if (!L) continue;
      for (let q = 0; q < L.length; q++) {
        const ri = (L[q] / 4096) | 0, s = (L[q] - ri * 4096) * 2;
        const r = roads[ri], p = r.p;
        const ax = p[s], az = p[s + 1], dx = p[s + 2] - ax, dz = p[s + 3] - az;
        const l2 = dx * dx + dz * dz || 1e-6;
        let t = ((x - ax) * dx + (z - az) * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ax + dx * t - x, ez = az + dz * t - z;
        // footways lose ties against carriageways (bias 4 m)
        const d2 = ex * ex + ez * ez + (r.c >= 6 ? 16 : 0);
        if (d2 < bd || (d2 === bd && r.c < bc)) { bd = d2; best = r.n; bc = r.c; }
      }
    }
    lastD = Math.sqrt(bd);
    return best;
  }
  function streetAt(x, z, maxD) {
    if (!D) return null;
    const i = streetIdx(x, z, maxD || STREET_D);
    return i >= 0 ? D.names[i] : null;
  }

  // ---------- label placement (once per zoom level) ----------
  // Street names run along the polyline (one glyph at a time, following bends);
  // placement is global per zoom level so labels continue seamlessly across tiles.
  const measure = document.createElement('canvas').getContext('2d');
  const labelsByLevel = [];
  const wardsByLevel = [];
  const charW = new Map(); // font|char -> px
  function fontPx(L) { return L <= 1 ? 20 : 19; }
  function cw(font, ch) {
    const k = font + ch;
    let w = charW.get(k);
    if (w === undefined) { measure.font = font; w = measure.measureText(ch).width; charW.set(k, w); }
    return w;
  }
  // point + direction at arclength t along p (cum = cumulative lengths)
  function along(p, cum, t, out) {
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= t) lo = m; else hi = m; }
    const l = cum[hi] - cum[lo] || 1e-6, f = (t - cum[lo]) / l;
    const x0 = p[lo * 2], z0 = p[lo * 2 + 1], x1 = p[hi * 2], z1 = p[hi * 2 + 1];
    out[0] = x0 + (x1 - x0) * f; out[1] = z0 + (z1 - z0) * f; out[2] = Math.atan2(z1 - z0, x1 - x0);
    return out;
  }
  const tmp3 = [0, 0, 0];
  function placeLabels(L) {
    const tL0 = performance.now();
    const ppm = LEVELS[L];
    const fp = fontPx(L), font = '600 ' + fp + 'px ' + FONT;
    const maxCls = L <= 1 ? 5 : L === 2 ? 3 : L === 3 ? 2 : 1;
    const cand = [];
    for (const r of roads) {
      if (r.n < 0 || (r.c > maxCls && !(r.c === 6 && L <= 1))) continue;
      if (!r.cum) {
        const p = r.p, cum = new Float32Array(p.length / 2);
        for (let i = 1; i < cum.length; i++) cum[i] = cum[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
        r.cum = cum;
      }
      cand.push(r);
    }
    cand.sort((a, b) => a.c - b.c || b.cum[b.cum.length - 1] - a.cum[a.cum.length - 1]);
    const placed = [];
    const GC = 160 / ppm;
    const grid = new Map();
    const gk = (i, j) => i * 100003 + j;
    const boxesHit = (b) => {
      const i0 = Math.floor(b[0] / GC), i1 = Math.floor(b[2] / GC), j0 = Math.floor(b[1] / GC), j1 = Math.floor(b[3] / GC);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const c = grid.get(gk(i, j));
        if (c) for (const o of c) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true;
      }
      return false;
    };
    const addBox = (b) => {
      const i0 = Math.floor(b[0] / GC), i1 = Math.floor(b[2] / GC), j0 = Math.floor(b[1] / GC), j1 = Math.floor(b[3] / GC);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const k = gk(i, j);
        let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(b);
      }
    };
    const REPEAT = 650 / ppm;          // same name again only this far apart (m)
    const lastAt = new Map();          // name -> [[x,z]...]
    const hh = fp * 0.55 / ppm;        // half text height (m)
    for (const r of cand) {
      const text = D.names[r.n];
      let tw = 0;
      for (const ch of text) tw += cw(font, ch);
      const len = tw / ppm, total = r.cum[r.cum.length - 1];
      if (total < len + 12 / ppm) continue;
      const mine = lastAt.get(r.n) || [];
      const step = Math.max(len * 0.5, 40);
      // try the middle first, then fan out
      const mid = total / 2, tries = [];
      for (let k = 0; mid - k * step >= len / 2 + 4 / ppm || mid + k * step <= total - len / 2 - 4 / ppm; k++) {
        if (mid + k * step <= total - len / 2) tries.push(mid + k * step);
        if (k && mid - k * step >= len / 2) tries.push(mid - k * step);
        if (tries.length > 24) break;
      }
      for (const s of tries) {
        along(r.p, r.cum, s, tmp3);
        const cx = tmp3[0], cz = tmp3[1];
        if (mine.some((m) => Math.hypot(m[0] - cx, m[1] - cz) < REPEAT)) continue;
        // straight enough? sample the span, track bends + box
        let ok = true, prevA = null, turn = 0;
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, sx = 0;
        for (let q = 0; q <= 8; q++) {
          along(r.p, r.cum, s - len / 2 + len * q / 8, tmp3);
          if (prevA !== null) {
            let d = tmp3[2] - prevA; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
            if (Math.abs(d) > 0.5) { ok = false; break; }
            turn += Math.abs(d);
          }
          prevA = tmp3[2]; sx += Math.cos(tmp3[2]);
          if (tmp3[0] < x0) x0 = tmp3[0]; if (tmp3[0] > x1) x1 = tmp3[0];
          if (tmp3[1] < z0) z0 = tmp3[1]; if (tmp3[1] > z1) z1 = tmp3[1];
        }
        if (!ok || turn > 0.9) continue;
        const b = [x0 - hh, z0 - hh, x1 + hh, z1 + hh];
        if (boxesHit(b)) continue;
        addBox(b); mine.push([cx, cz]); lastAt.set(r.n, mine);
        placed.push({ text, r, s0: s - len / 2, len, rev: sx < 0, b, c: r.c });
        if (mine.length >= 8) break;
      }
    }
    labelsByLevel[L] = placed;
    stats.labelMs[L] = Math.round(performance.now() - tL0);
    return placed;
  }
  // MP14: ward names — horizontal labels at OSM locality points, placed per zoom
  // level against the street-label boxes of that level and against conservative
  // landmark-label boxes (marks draw per frame on top of the tiles), so the three
  // name layers (ward / street / lake) never overlap at any zoom.
  function wardBoxes(L) {
    const fp = fontPx(L);
    const boxes = [];
    for (const lb of labelsByLevel[L]) boxes.push(lb.b);
    // conservative mark label boxes in screen px -> world m: minimap font is the
    // worst case (fs 19, icon 30); at L>=3 the big map hides pri1/pri2 labels
    // (drawMarks gating) so only pri 0 marks are seeded there
    const fs0 = Math.max(19, fp), chW = fs0 * 0.62, halfH = 17;
    const priOnly = LEVELS[L] < 0.2;
    for (const m of marks) {
      if (priOnly && m.pri !== 0) continue;
      const txt = m.vi.length >= m.short.length ? m.vi : m.short;
      const tw = txt.length * chW + 16;
      const b = m.icon === 'lake'
        ? [m.x - tw / 2, m.z - halfH, m.x + tw / 2, m.z + halfH]
        : [m.x - 17, m.z - halfH, m.x + 19 + tw, m.z + halfH];
      boxes.push(b);
    }
    return boxes;
  }
  function placeWards(L) {
    if (!labelsByLevel[L]) placeLabels(L);
    const ppm = LEVELS[L], fp = fontPx(L);
    const font = '600 ' + fp + 'px ' + FONT;
    const placed = [];
    const GC = 160 / ppm;
    const grid = new Map();
    const gk = (i, j) => i * 100003 + j;
    const boxesHit = (b) => {
      const i0 = Math.floor(b[0] / GC), i1 = Math.floor(b[2] / GC), j0 = Math.floor(b[1] / GC), j1 = Math.floor(b[3] / GC);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const c = grid.get(gk(i, j));
        if (c) for (const o of c) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true;
      }
      return false;
    };
    const addBox = (b) => {
      const i0 = Math.floor(b[0] / GC), i1 = Math.floor(b[2] / GC), j0 = Math.floor(b[1] / GC), j1 = Math.floor(b[3] / GC);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const k = gk(i, j);
        let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(b);
      }
    };
    for (const b of wardBoxes(L)) addBox(b);
    const hh = fp * 0.6 / ppm;
    for (const [name, x, z] of WARDS) {
      let tw = 0;
      for (const ch of name) tw += cw(font, ch);
      const half = tw / ppm / 2 + hh * 0.25;
      const b = [x - half, z - hh, x + half, z + hh];
      if (boxesHit(b)) continue;
      addBox(b);
      placed.push({ text: name, x, z, b });
    }
    wardsByLevel[L] = placed;
    return placed;
  }
  // MP14: per-level grid of street + ward label boxes (world m). Landmark labels
  // draw per frame on top of the tiles; they yield (icon-only) where they would
  // overprint a street or ward name — no two text layers ever overlap.
  const labelGrids = new Map();
  function labelGrid(L) {
    let G = labelGrids.get(L);
    if (G) return G;
    placeWards(L); // ensures labelsByLevel[L] + wardsByLevel[L] exist
    const GC = 160 / LEVELS[L];
    const grid = new Map();
    const addBox = (b) => {
      const i0 = Math.floor(b[0] / GC), i1 = Math.floor(b[2] / GC), j0 = Math.floor(b[1] / GC), j1 = Math.floor(b[3] / GC);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const k = i * 100003 + j;
        let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(b);
      }
    };
    for (const lb of labelsByLevel[L]) addBox(lb.b);
    for (const wl of wardsByLevel[L]) addBox(wl.b);
    G = { GC, grid };
    labelGrids.set(L, G);
    return G;
  }
  function drawLabel(g, lb, ox, oz, ppm, font, fill) {
    const r = lb.r;
    // glyph i centred at its arclength; reversed runs read left-to-right too
    let acc = 0;
    for (const ch of lb.text) {
      const w = cw(font, ch);
      const t = lb.rev ? lb.s0 + lb.len - (acc + w / 2) / ppm : lb.s0 + (acc + w / 2) / ppm;
      acc += w;
      along(r.p, r.cum, t, tmp3);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.translate((tmp3[0] - ox) * ppm, (tmp3[1] - oz) * ppm);
      g.rotate(lb.rev ? tmp3[2] + Math.PI : tmp3[2]);
      if (fill) g.fillText(ch, 0, 0); else g.strokeText(ch, 0, 0);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- tile rendering ----------
  const tiles = new Map(); // key -> {cv, used}
  let useClock = 0;
  function tileKey(L, i, j) { return (L * 4096 + (i + 2048)) * 4096 + (j + 2048); }
  function tracePath(g, p, ox, oz, ppm, close) {
    g.moveTo((p[0] - ox) * ppm, (p[1] - oz) * ppm);
    for (let i = 2; i < p.length; i += 2) g.lineTo((p[i] - ox) * ppm, (p[i + 1] - oz) * ppm);
    if (close) g.closePath();
  }
  function renderTile(L, i, j) {
    const t0 = performance.now();
    const rec = renderTile0(L, i, j);
    const ms = performance.now() - t0;
    stats.tiles++; stats.tileMs += ms; if (ms > stats.tileMax) stats.tileMax = ms;
    return rec;
  }
  function renderTile0(L, i, j) {
    const ppm = LEVELS[L], span = TILE_PX / ppm;
    const ox = i * span, oz = j * span, x1 = ox + span, z1 = oz + span;
    let rec = null;
    if (tiles.size >= MAX_TILES) { // recycle the least recently used canvas
      let lk = -1, lu = Infinity;
      for (const [k, t] of tiles) if (t.used < lu) { lu = t.used; lk = k; }
      rec = tiles.get(lk); tiles.delete(lk);
    }
    if (!rec) { const cv = document.createElement('canvas'); cv.width = cv.height = TILE_PX; rec = { cv, used: 0 }; }
    const g = rec.cv.getContext('2d');
    const W = D.world;
    g.fillStyle = COL.void; g.fillRect(0, 0, TILE_PX, TILE_PX);
    g.fillStyle = COL.land;
    g.fillRect((W.x0 - ox) * ppm, (W.z0 - oz) * ppm, (W.x1 - W.x0) * ppm, (W.z1 - W.z0) * ppm);
    const vis = (o, m) => o.x1 > ox - m && o.x0 < x1 + m && o.z1 > oz - m && o.z0 < z1 + m;
    // areas: parks, water (+ island holes), rail
    for (const o of polys) {
      if (!vis(o, 10)) continue;
      g.beginPath();
      tracePath(g, o.p, ox, oz, ppm, o.kind !== 'r');
      if (o.kind === 'r') {
        g.setLineDash([4, 3]); g.strokeStyle = COL.rail; g.lineWidth = Math.max(1.2, 2.2 * ppm); g.stroke(); g.setLineDash([]);
      } else {
        g.fillStyle = o.kind === 'w' ? COL.water : o.kind === 'h' ? COL.land : o.kind === 'g' ? COL.green : COL.green2;
        g.fill();
        if (o.kind === 'w') { g.strokeStyle = COL.waterEdge; g.lineWidth = 1; g.stroke(); }
      }
    }
    // roads: casings for major classes, then fills, small classes first
    g.lineCap = 'round'; g.lineJoin = 'round';
    const skipBelow = ppm < 0.2 ? 4 : ppm < 0.3 ? 6 : 9; // drop small classes when zoomed out
    for (let pass = 0; pass < 2; pass++) {
      for (let c = 7; c >= 0; c--) {
        if (c >= skipBelow && c !== 4) continue;
        if (c === 4 && ppm < 0.12) continue;
        const st = RC[c];
        if (pass === 0 && !st.edge) continue;
        const w = Math.max(st.min, st.w * ppm);
        g.lineWidth = pass === 0 ? w + 2 : w;
        g.strokeStyle = pass === 0 ? st.edge : st.col;
        if (pass === 1 && st.dash) g.setLineDash([3, 2]);
        g.beginPath();
        let any = false;
        for (const r of roads) {
          if (r.c !== c || !vis(r, 20)) continue;
          tracePath(g, r.p, ox, oz, ppm, false); any = true;
        }
        if (any) g.stroke();
        if (pass === 1 && st.dash) g.setLineDash([]);
      }
    }
    // street names along the road
    const labels = labelsByLevel[L] || placeLabels(L);
    const font = '600 ' + fontPx(L) + 'px ' + FONT;
    g.font = font;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(16,20,28,0.92)';
    for (let pass = 0; pass < 2; pass++) {
      g.fillStyle = pass === 0 ? '#fff1cc' : '#e6eaf2';
      for (const lb of labels) {
        if ((lb.c <= 2) !== (pass === 0)) continue;
        const b = lb.b;
        if (b[2] < ox || b[0] > x1 || b[3] < oz || b[1] > z1) continue;
        drawLabel(g, lb, ox, oz, ppm, font, false); // halo first so glyphs never clip each other
        drawLabel(g, lb, ox, oz, ppm, font, true);
      }
    }
    // MP14: ward names (horizontal, cool grey) — placed against street + landmark
    // label boxes, so ward/street/lake names never overlap at this zoom
    const wlabels = wardsByLevel[L] || placeWards(L);
    if (wlabels.length) {
      g.font = '600 ' + fontPx(L) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 4; g.strokeStyle = 'rgba(16,20,28,0.92)';
      g.fillStyle = '#aab6cc';
      for (const wl of wlabels) {
        const b = wl.b;
        if (b[2] < ox || b[0] > x1 || b[3] < oz || b[1] > z1) continue;
        const sx = (wl.x - ox) * ppm, sy = (wl.z - oz) * ppm;
        g.strokeText(wl.text, sx, sy);
        g.fillText(wl.text, sx, sy);
      }
    }
    tiles.set(tileKey(L, i, j), rec);
    return rec;
  }

  // icon sprites per landmark kind (drawn once)
  const iconCache = new Map();
  function icon(kind, sz) {
    const k = kind + sz;
    let cv = iconCache.get(k);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = cv.height = sz;
    const g = cv.getContext('2d'), r = sz / 2;
    g.fillStyle = ICON[kind] || '#ffd166';
    g.strokeStyle = 'rgba(10,12,18,0.95)'; g.lineWidth = Math.max(1.5, sz / 12);
    g.beginPath(); g.arc(r, r, r - 1.5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#10141c'; g.strokeStyle = '#10141c'; g.lineWidth = Math.max(1.5, sz / 11);
    const u = sz / 16;
    g.beginPath();
    switch (kind) {
      case 'temple': case 'gate': case 'castle': // curved pagoda roof
        g.moveTo(3 * u, 8 * u); g.quadraticCurveTo(8 * u, 4 * u, 13 * u, 8 * u); g.lineTo(11 * u, 8 * u);
        g.lineTo(11 * u, 12 * u); g.lineTo(5 * u, 12 * u); g.lineTo(5 * u, 8 * u); g.closePath(); g.fill(); break;
      case 'hospital': g.fillStyle = '#ffffff'; g.fillRect(7 * u, 4 * u, 2 * u, 8 * u); g.fillRect(4 * u, 7 * u, 8 * u, 2 * u); break;
      case 'museum': g.moveTo(3.5 * u, 6.5 * u); g.lineTo(8 * u, 3.5 * u); g.lineTo(12.5 * u, 6.5 * u); g.closePath(); g.fill();
        for (let q = 0; q < 3; q++) g.fillRect((4.6 + q * 2.6) * u, 7.2 * u, 1.4 * u, 4 * u); g.fillRect(3.5 * u, 11.5 * u, 9 * u, 1.3 * u); break;
      case 'school': case 'library': g.moveTo(3 * u, 6.5 * u); g.lineTo(8 * u, 4 * u); g.lineTo(13 * u, 6.5 * u); g.lineTo(8 * u, 9 * u); g.closePath(); g.fill();
        g.fillRect(5.5 * u, 8 * u, 5 * u, 3.5 * u); break;
      case 'church': g.fillRect(7 * u, 3.5 * u, 2 * u, 9 * u); g.fillRect(4.5 * u, 6 * u, 7 * u, 2 * u); break;
      case 'train': g.fillRect(4.5 * u, 4 * u, 7 * u, 7 * u); g.fillStyle = ICON.train; g.fillRect(5.5 * u, 5 * u, 5 * u, 2.5 * u);
        g.fillStyle = '#10141c'; g.fillRect(5 * u, 11.5 * u, 1.5 * u, 1.5 * u); g.fillRect(9.5 * u, 11.5 * u, 1.5 * u, 1.5 * u); break;
      case 'market': g.moveTo(3.5 * u, 7 * u); g.lineTo(12.5 * u, 7 * u); g.lineTo(11 * u, 12 * u); g.lineTo(5 * u, 12 * u); g.closePath(); g.fill();
        g.beginPath(); g.arc(8 * u, 7 * u, 2.5 * u, Math.PI, 0); g.stroke(); break;
      case 'theatre': g.arc(8 * u, 8 * u, 4 * u, 0, Math.PI * 2); g.fill(); g.fillStyle = ICON.theatre;
        g.beginPath(); g.arc(8 * u, 9 * u, 2 * u, 0, Math.PI); g.fill(); break;
      case 'bridge': g.lineWidth = 1.6 * u; g.moveTo(3 * u, 10 * u); g.quadraticCurveTo(8 * u, 4 * u, 13 * u, 10 * u); g.stroke(); break;
      case 'park': g.moveTo(8 * u, 3 * u); g.lineTo(12 * u, 10 * u); g.lineTo(4 * u, 10 * u); g.closePath(); g.fill(); g.fillRect(7.3 * u, 10 * u, 1.4 * u, 3 * u); break;
      case 'beer': g.fillRect(5 * u, 5 * u, 5 * u, 7.5 * u); g.lineWidth = 1.2 * u; g.strokeRect(10 * u, 6.5 * u, 2 * u, 3.5 * u); break;
      case 'lake': g.lineWidth = 1.4 * u; for (let k2 = 0; k2 < 2; k2++) { const y = (6.5 + k2 * 3.5) * u; g.moveTo(3.5 * u, y); g.bezierCurveTo(6 * u, y - 2 * u, 8 * u, y + 2 * u, 12.5 * u, y - u); } g.stroke(); break;
      default: // monument / square: star
        for (let q = 0; q < 10; q++) { const rr = q % 2 ? 2 * u : 5 * u, a = -Math.PI / 2 + q * Math.PI / 5; g.lineTo(8 * u + Math.cos(a) * rr, 8 * u + Math.sin(a) * rr); }
        g.closePath(); g.fill();
    }
    iconCache.set(k, cv);
    return cv;
  }

  // landmark icons + labels (per frame; ~40 entries, cheap). lbox reused, no allocations.
  const lbox = new Float32Array(64 * 4);
  function drawMarks(g, px, pz, scale, w, h, big, L) {
    const cx = w / 2, cy = h / 2;
    const isz = big ? Math.round(Math.max(22, w / 34)) : 30;
    const fs = big ? Math.round(Math.max(13, w / 52)) : 19;
    g.font = '700 ' + fs + 'px ' + FONT;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    let nb = 0;
    for (let pass = 0; pass < 2; pass++) { // pass 0: pri 0, pass 1: the rest
      for (let k = 0; k < marks.length; k++) {
        const m = marks[k];
        if ((m.pri === 0) !== (pass === 0)) continue;
        if (big && ((m.pri === 1 && scale < 0.2) || (m.pri === 2 && scale < 0.28))) continue;
        const x = cx + (m.x - px) * scale, y = cy + (m.z - pz) * scale;
        if (x < -40 || x > w + 40 || y < -20 || y > h + 20) continue;
        const lake = m.icon === 'lake';
        // minor places: icon only on the minimap unless close (keeps street names readable)
        const iconOnly = !big && m.pri === 2 && Math.abs(m.x - px) + Math.abs(m.z - pz) > 140;
        const txt = big ? m.vi : m.short;
        const tw = iconOnly ? 0 : g.measureText(txt).width;
        // label box (icon + text) — skip if it collides with an earlier one
        const bx0 = lake ? x - tw / 2 : x - isz / 2, bx1 = lake ? x + tw / 2 : x + isz / 2 + 4 + tw;
        const by0 = y - Math.max(isz, fs) / 2, by1 = y + Math.max(isz, fs) / 2;
        let clash = false;
        // MP14: mark labels also clash against street/ward name boxes (world m) —
        // they yield (icon-only, existing path below) instead of overprinting the
        // baked tile text
        if (!clash) {
          const G = labelGrid(L), GC = G.GC;
          const wx0 = px + (bx0 - cx) / scale, wx1 = px + (bx1 - cx) / scale;
          const wz0 = pz + (by0 - cy) / scale, wz1 = pz + (by1 - cy) / scale;
          const i0 = Math.floor(wx0 / GC), i1 = Math.floor(wx1 / GC), j0 = Math.floor(wz0 / GC), j1 = Math.floor(wz1 / GC);
          for (let i = i0; i <= i1 && !clash; i++) for (let j = j0; j <= j1; j++) {
            const c = G.grid.get(i * 100003 + j);
            if (c) for (const o of c) if (wx0 < o[2] && wx1 > o[0] && wz0 < o[3] && wz1 > o[1]) { clash = true; break; }
          }
        }
        for (let q = 0; q < nb; q++) {
          const o = q * 4;
          if (bx0 < lbox[o + 2] && bx1 > lbox[o] && by0 < lbox[o + 3] && by1 > lbox[o + 1]) { clash = true; break; }
        }
        if (clash && pass === 1) continue;
        if (nb < 64) { const o = nb * 4; lbox[o] = bx0; lbox[o + 1] = by0; lbox[o + 2] = bx1; lbox[o + 3] = by1; nb++; }
        g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,22,0.92)';
        if (lake) { // lakes: italic blue name, no pin (classic map style)
          g.font = 'italic 700 ' + fs + 'px ' + FONT;
          g.textAlign = 'center';
          g.strokeText(m.vi, x, y); g.fillStyle = '#9fd6ff'; g.fillText(m.vi, x, y);
          g.font = '700 ' + fs + 'px ' + FONT; g.textAlign = 'left';
          continue;
        }
        const s2 = m.pri === 2 && !big ? 24 : isz;
        g.drawImage(icon(m.icon, s2), x - s2 / 2, y - s2 / 2);
        if (clash || iconOnly) continue; // icon only
        g.strokeText(txt, x + isz / 2 + 4, y);
        g.fillStyle = '#ffe7a3'; g.fillText(txt, x + isz / 2 + 4, y);
      }
    }
  }

  // map base for hud: blits cached tiles, then landmarks
  function mapBase(g, px, pz, scale, w, h, big) {
    if (!D) return false;
    const t0 = performance.now(), n0 = stats.tiles;
    drawBase(g, px, pz, scale, w, h, big);
    if (stats.tiles === n0) { stats.draws++; stats.drawMs += performance.now() - t0; } // blit-only cost
    return true;
  }
  function drawBase(g, px, pz, scale, w, h, big) {
    let L = 0;
    for (let k = 0; k < LEVELS.length; k++) if (LEVELS[k] >= scale * 0.9) L = k;
    const ppm = LEVELS[L], span = TILE_PX / ppm, k = scale / ppm, tpx = TILE_PX * k;
    const wx0 = px - w / 2 / scale, wz0 = pz - h / 2 / scale;
    const i0 = Math.floor(wx0 / span), i1 = Math.floor((px + w / 2 / scale) / span);
    const j0 = Math.floor(wz0 / span), j1 = Math.floor((pz + h / 2 / scale) / span);
    g.fillStyle = COL.void; g.fillRect(0, 0, w, h);
    useClock++;
    let budget = NEW_TILES_PER_DRAW;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      let t = tiles.get(tileKey(L, i, j));
      if (!t) {
        if (budget <= 0) continue;
        budget--; t = renderTile(L, i, j);
      }
      t.used = useClock;
      // +0.5 px overlap hides seams from fractional scaling
      g.drawImage(t.cv, (i * span - wx0) * scale, (j * span - wz0) * scale, tpx + 0.5, tpx + 0.5);
    }
    // idle draw: pre-render one tile of the surrounding ring so driving into
    // new ground never has to render a whole row of tiles in one frame
    if (budget === NEW_TILES_PER_DRAW && !big) {
      let done = false;
      for (let i = i0 - 1; i <= i1 + 1 && !done; i++) for (let j = j0 - 1; j <= j1 + 1 && !done; j++) {
        if (i >= i0 && i <= i1 && j >= j0 && j <= j1) continue;
        const t = tiles.get(tileKey(L, i, j));
        if (t) { t.used = useClock; continue; }
        renderTile(L, i, j).used = useClock; done = true;
      }
    }
    drawMarks(g, px, pz, scale, w, h, big, L);
    // attribution (ODbL) on the big map
    if (big) {
      g.font = '600 ' + Math.round(Math.max(11, w / 80)) + 'px ' + FONT;
      g.textAlign = 'right'; g.textBaseline = 'bottom';
      g.fillStyle = 'rgba(230,235,245,0.75)';
      g.fillText(D.attribution, w - 8, h - 6);
    }
    return true;
  }
  if (ctx.hud && ctx.hud.setMapBase) ctx.hud.setMapBase(mapBase);

  // ---------- street name pill + area toasts ----------
  let pill = null, pillTxt = '';
  function ensurePill() {
    if (pill) return pill;
    const mw = document.getElementById('sh-mapwrap');
    if (!mw) return null;
    if (getComputedStyle(mw).position === 'static') mw.style.position = 'relative';
    pill = document.createElement('div');
    pill.id = 'osm-street';
    pill.style.cssText = 'position:absolute;left:50%;bottom:9px;transform:translateX(-50%);max-width:168px;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 9px;border-radius:9px;' +
      'background:rgba(10,14,22,0.82);border:1px solid rgba(255,209,102,0.55);color:#fff4d6;' +
      'font:800 12px system-ui,sans-serif;letter-spacing:.3px;pointer-events:none;opacity:0;transition:opacity .35s';
    mw.appendChild(pill);
    return pill;
  }
  function setPill(t) {
    if (t === pillTxt) return;
    pillTxt = t;
    const p = ensurePill();
    if (!p) return;
    if (t) p.textContent = t;
    p.style.opacity = t ? '1' : '0';
  }

  let acc = 0, cand = -1, candT = 0, cur = -1, offT = 0;
  let areaCur = null, areaCand = null, areaT = 0;
  const lang = () => (ctx.hud && ctx.hud.lang) || 'vi';
  function tickNames(dt) {
    const ps = ctx.player && ctx.player.state;
    if (!ps || !D) return;
    const s = streetIdx(ps.x, ps.z, STREET_D);
    // street: candidate must hold for 0.6 s (debounce junction flicker)
    if (s >= 0) {
      offT = 0;
      if (s !== cand) { cand = s; candT = 0; } else candT += dt;
      if (s !== cur && (candT >= 0.6 || cur < 0)) { cur = s; api.street = D.names[s]; setPill(api.street); }
    } else {
      offT += dt;
      if (offT > 3 && cur >= 0) { cur = -1; cand = -1; api.street = null; setPill(''); }
    }
    if (ctx.state && ctx.state.started === false) return; // greet the spawn area once play starts
    // area: smallest circle containing the player; leaving needs 15% hysteresis
    let a = null;
    for (const ar of areas) {
      const d = Math.hypot(ps.x - ar.x, ps.z - ar.z);
      if (d < ar.r * (ar === areaCur ? 1.15 : 1)) { a = ar; break; }
    }
    if (a !== areaCand) { areaCand = a; areaT = 0; } else areaT += dt;
    if (a !== areaCur && areaT >= 1.0) {
      areaCur = a; api.area = a ? a.vi : null;
      if (a && ctx.hud && ctx.hud.toast) {
        const vi = lang() === 'vi';
        ctx.hud.toast((vi ? a.vi : (a.en || a.vi)), vi ? (a.en || '') : a.vi, 0xffd166);
      }
    }
    // arriving at a named place (≤ 55 m): one toast per place per 5 game-minutes
    if (!seenAt || seenAt.length !== marks.length) seenAt = new Float64Array(marks.length).fill(-1e9);
    const now = (ctx.state && ctx.state.t) || 0;
    for (let k = 0; k < marks.length; k++) {
      const m = marks[k];
      if (m.icon === 'lake') continue; // lakes come with their area toast
      const dx = ps.x - m.x, dz = ps.z - m.z;
      if (dx * dx + dz * dz > 55 * 55 || now - seenAt[k] < 300) continue;
      seenAt[k] = now;
      api.place = m.vi; api.placeCount++;
      if (a && a.vi === m.vi) continue;
      if (ctx.hud && ctx.hud.toast) {
        const vi = lang() === 'vi';
        ctx.hud.toast((vi ? 'Đến: ' + m.vi : 'Arrived: ' + (m.en || m.vi)), vi ? (m.en || '') : m.vi, ICON_HEX[m.icon] || 0xffd166);
      }
      break;
    }
  }
  let seenAt = null;
  const ICON_HEX = {};
  for (const k in ICON) ICON_HEX[k] = parseInt(ICON[k].slice(1), 16);

  return {
    id: 'osmmap',
    update(h) {
      acc += h;
      if (acc >= 0.2) { tickNames(acc); acc = 0; }
    },
  };
}
