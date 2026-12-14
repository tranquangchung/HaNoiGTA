// PX01 (WAVE 27) — Old-quarter signboards round 6: REAL shop names from the
// in-repo OSM tile pois (ODbL, node-level) mounted on real OSM building
// facade edges along Hàng Gai / Hàng Bông / Hàng Trống. Curation: real local
// SME names IN; internationally recognized chains + national banks OUT
// (EXCLUDE list, diacritic-folded — full lists in claim done.txt).
// 3 pho_co registry modules, ONE merged mesh each (faces + frames, single
// material: own canvas atlas x vertexColors) => worst case +3 draws (cap +6).
// Board band y = groundY + 3.75..4.60 m — above the base sign2 door boards
// (~2.4-3.2 m) so no overlap. No colliders (band is above head height).
// Base: play-v9. Route: pho_co registry; ONE appended import line at EOF of
// pho_co/index.js — no osm/index.js hunk (landing-collision-free).
import { registerPhoCo } from './pho_co/index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// name | kind | x | z | nx | nz | ry | w | yOff | street | atlas cell
const SIGNS = [
  ["Didongviet.vn", "mobile_phone", -129.89, -376.47, 0.7662, -0.6426, 2.2687, 2.83, 3.94, "hanggai", 0],
  ["Cà Phê Œufs", "bar", -138.59, -379.14, 0.0123, -0.9999, 3.1292, 3.6, 4.19, "hanggai", 1],
  ["Cafè Phố Cổ", "cafe", -148.69, -382.39, 0.0434, -0.9991, 3.0981, 3.22, 4.03, "hanggai", 2],
  ["Nhà Hàng Little Hanoi", "restaurant", -163.03, -379.24, 0.2095, -0.9778, 2.9305, 3.01, 3.79, "hanggai", 3],
  ["Tam han", "clothes", -168.26, -402.81, -0.0797, 0.9968, -0.0798, 3.51, 4.22, "hanggai", 4],
  ["King Roti", "restaurant", -197.09, -398.21, 0.9243, 0.3818, 1.1791, 3.48, 4.27, "hanggai", 5],
  ["K Market", "supermarket", -198.76, -394.06, 0.9701, 0.2425, 1.3258, 1.2, 3.83, "hanggai", 6],
  ["Phòng Trưng Bày Green Palm", "gallery", -200.63, -392.7, 0.0, 1.0, 0.0, 1.26, 3.94, "hanggai", 7],
  ["Trang An", "hotel", -233.87, -373.78, 0.548, 0.8365, 0.58, 2.43, 3.82, "hanggai", 8],
  ["Nhà Hàng Minh Chay Vegan", "restaurant", -224.84, -354.44, -0.5855, -0.8107, -2.5161, 3.6, 4.28, "hanggai", 9],
  ["Coba Bakery", "bakery", -244.11, -343.88, -0.5897, -0.8076, -2.5109, 3.6, 4.25, "hanggai", 10],
  ["Cửa Hàng Thời Trang Lụa Đức Lợi", "tailor", -255.32, -354.03, 0.5472, 0.837, 0.5791, 2.17, 3.89, "hanggai", 11],
  ["Cửa Hàng Thời Trang Ginkgo", "clothes", -267.05, -324.97, -0.5269, -0.8499, -2.5866, 3.6, 3.88, "hanggai", 12],
  ["Gau Coffee & Bakery", "cafe", -283.65, -334.58, 0.5833, 0.8122, 0.6228, 3.6, 4.4, "hanggai", 13],
  ["Khách Sạn Church Boutique", "hotel", -300.89, -305.58, -0.9843, -0.1767, -1.7484, 2.77, 4.34, "hanggai", 14],
  ["Cà Phê Huế", "coffee", -313.59, -295.84, -0.5547, -0.8321, -2.5536, 3.53, 3.96, "hanggai", 15],
  ["Cửa Hàng Kenly Silk", "variety_store", -326.79, -309.59, 0.6508, 0.7593, 0.7086, 1.29, 4.57, "hanggai", 16],
  ["Cửa Hàng Khải Silk", "variety_store", -340.44, -295.75, 0.3987, 0.9171, 0.4101, 1.76, 4.14, "hanggai", 17],
  ["Nhà Hàng Gecko", "restaurant", -344.42, -292.88, 0.5812, 0.8137, 0.6202, 1.81, 4.1, "hanggai", 18],
  ["Tung's Kitchen", "restaurant", -365.4, -281.47, 0.4717, 0.8818, 0.4912, 3.41, 4.09, "hangbong", 19],
  ["Cửa Hàng Mihimihi", "restaurant", -365.61, -257.62, -0.4751, -0.8799, -2.6465, 3.6, 4.26, "hangbong", 20],
  ["Chất Coffee & Drinks", "cafe", -395.93, -264.99, 0.4529, 0.8916, 0.47, 3.6, 4.58, "hangbong", 21],
  ["Cháo sườn Cô Là", "restaurant", -413.72, -235.53, -0.4851, -0.8745, -2.6352, 3.6, 3.82, "hangbong", 22],
  ["Nem Chua Rán Thành Xăm", "fast_food", -454.9, -231.83, 0.4856, 0.8742, 0.5071, 3.6, 4.09, "hangbong", 23],
  ["Hôtel du Palace", "hotel", -452.27, -215.68, -0.5087, -0.8609, -2.6079, 3.58, 4.34, "hangbong", 24],
  ["Pho Ga Nguyet", "restaurant", -508.75, -176.59, -0.4264, -0.9045, -2.7011, 3.6, 3.95, "hangbong", 25],
  ["Local Craft Beer - Tony Vu Brewing", "pub", -538.52, -189.31, 0.9692, 0.2464, 1.3218, 3.6, 4.6, "hangbong", 26],
  ["22land Residence Hotel", "hotel", -535.12, -166.98, -0.5039, -0.8638, -2.6135, 3.6, 3.77, "hangbong", 27],
  ["Khách Sạn Lucky 3", "hotel", -578.53, -144.48, -0.5798, -0.8148, -2.5232, 3.6, 4.32, "hangbong", 28],
  ["Royal Palace Hotel", "hotel", -602.69, -131.3, -0.445, -0.8955, -2.6804, 3.6, 3.92, "hangbong", 29],
  ["Mắt Kính Thanh Lịch", "optician", -610.79, -122.28, -0.8084, -0.5887, -2.2002, 3.6, 4.53, "hangbong", 30],
  ["Eliana Premio Hotel", "hotel", -647.5, -123.69, 0.4338, 0.901, 0.4487, 2.1, 4.43, "hangbong", 31],
  ["Khách Sạn Hanoi Gratitude", "hotel", -660.41, -116.02, 0.4878, 0.8729, 0.5096, 2.73, 3.95, "hangbong", 32],
  ["Cà Phê Kufu", "cafe", -669.48, -94.02, -0.5105, -0.8599, -2.6058, 2.61, 3.85, "hangbong", 33],
  ["Cửa Hàng Giày Dép Mangii", "shoes", -697.66, -95.56, 0.4943, 0.8693, 0.517, 3.6, 4.51, "hangbong", 34],
  ["Khách Sạn Bodega", "hotel", -699.16, -77.58, -0.4668, -0.8844, -2.656, 2.85, 4.34, "hangbong", 35],
  ["Jenny", "clothes", -727.81, -78.21, 0.501, 0.8654, 0.5248, 3.6, 4.04, "hangbong", 36],
  ["Khách Sạn Astoria", "hotel", -739.75, -50.79, -0.4864, -0.8737, -2.6336, 3.6, 3.99, "hangbong", 37],
  ["Silk Path", "hotel", -827.17, -3.2, -0.4657, -0.8849, -2.6571, 3.01, 4.12, "hangbong", 38],
  ["Savoor - The House of Panini", "restaurant", -848.06, -13.97, 0.4472, 0.8944, 0.4636, 3.44, 4.03, "hangbong", 39],
  ["Lions", "clothes", -872.35, 24.27, -0.4472, -0.8944, -2.6779, 2.35, 4.07, "hangbong", 40],
  ["Khách Sạn Lucky", "hotel", -344.45, -262.09, 0.8669, -0.4985, 2.0926, 3.6, 4.44, "hangtrong", 41],
  ["Truong Nguyen Legend", "coffee", -338.94, -251.47, 0.8757, -0.4828, 2.0746, 3.6, 4.18, "hangtrong", 42],
  ["Khách Sạn Maison D'Hanoi", "hotel", -319.4, -245.66, -0.8428, 0.5382, -1.0025, 3.6, 3.77, "hangtrong", 43],
  ["Khách Sạn Golden Lotus", "hotel", -325.17, -226.98, 0.8627, -0.5057, 2.101, 3.6, 4.33, "hangtrong", 44],
  ["The Little Hanoi Caffe and tea", "cafe", -311.31, -231.38, -0.824, 0.5665, -0.9685, 3.6, 4.29, "hangtrong", 45],
  ["Nhà Hàng Jalus Vegan", "restaurant", -312.63, -201.96, 0.8459, -0.5333, 2.1333, 3.6, 4.54, "hangtrong", 46],
  ["Khách Sạn Hồ Hoàn Kiếm", "hotel", -309.04, -193.26, 0.823, -0.568, 2.1749, 3.6, 4.33, "hangtrong", 47],
  ["Cà Phê Canopee", "cafe", -296.88, -178.91, 0.8107, -0.5855, 2.1963, 3.6, 4.53, "hangtrong", 48],
  ["Tiệm Nail Phương Chuột", "beauty", -279.85, -186.96, -0.8666, 0.499, -1.0484, 2.67, 3.97, "hangtrong", 49],
  ["Bánh mì chay Vegan", "restaurant", -289.95, -171.45, 0.7071, -0.7071, 2.3562, 3.6, 4.19, "hangtrong", 50],
  ["Gạo Restaurant", "restaurant", -273.88, -172.84, -0.7926, 0.6097, -0.9151, 3.6, 4.54, "hangtrong", 51],
  ["Golden Sunshine Villa", "hotel", -277.79, -160.4, 0.7855, -0.6189, 2.2381, 2.94, 4.29, "hangtrong", 52],
  ["BRGMart", "supermarket", -264.63, -160.37, -0.8298, 0.558, -0.9788, 3.6, 4.16, "hangtrong", 53],
  ["Kim Huong: Xôi - Bánh Mì - Nuoc Ep", "fast_food", -242.52, -132.3, -0.791, 0.6119, -0.9124, 3.6, 4.54, "hangtrong", 54],
  ["Cà Phê Affett", "cafe", -227.2, -114.01, -0.8028, 0.5963, -0.932, 3.6, 4.14, "hangtrong", 55],
  ["Pepperonis Pizza", "restaurant", -236.79, -92.94, 0.8267, -0.5627, 2.1684, 3.6, 4.39, "hangtrong", 56],
  ["Roma Spa", "cosmetics", -220.85, -62.3, 0.9363, -0.3511, 1.9296, 3.6, 4.55, "hangtrong", 57],
  ["BRGMart", "supermarket", -193.32, -11.46, 0.9203, -0.3911, 1.9727, 3.6, 4.16, "hangtrong", 58],
  ["Nhà hàng Lục Thuỷ", "restaurant", -155.65, 28.89, -0.9164, 0.4002, -1.159, 3.6, 3.78, "hangtrong", 59],
];
const COLS = 4, CW = 256, CH = 64, ROWS = 16, FH = 0.66;
// kind base hues (deg); per-name hash jitter +/-22 deg for enamel variety
const HUE = {
  hotel: 355, hostel: 15, restaurant: 130, cafe: 28, coffee: 28, fast_food: 18,
  bakery: 35, clothes: 210, shoes: 260, cosmetics: 320, beauty: 330,
  convenience: 95, supermarket: 95, variety_store: 75, gift: 45,
  travel_agency: 190, gallery: 285, tailor: 230, optician: 200, pharmacy: 150,
  bar: 270, pub: 270, mobile_phone: 205,
};
function h01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
let __tex = null;
function getAtlas(T) {
  if (typeof document === 'undefined') return null; // node guard
  if (__tex) return __tex;
  const cv = document.createElement('canvas');
  cv.width = COLS * CW; cv.height = ROWS * CH;
  const g = cv.getContext('2d');
  g.fillStyle = '#101418'; g.fillRect(0, 0, cv.width, cv.height);
  const frameCell = SIGNS.length; // last cell = blank white (frames, tinted)
  for (let c = 0; c <= frameCell; c++) {
    const x0 = (c % COLS) * CW, y0 = Math.floor(c / COLS) * CH;
    if (c === frameCell) { g.fillStyle = '#ffffff'; g.fillRect(x0, y0, CW, CH); continue; }
    const s = SIGNS[c];
    const base = HUE[s[1]] != null ? HUE[s[1]] : 210;
    const hue = (base + Math.floor(h01(s[0]) * 44) - 22 + 360) % 360;
    const lit = 26 + Math.floor(h01(s[0] + '#') * 14);
    const gr = g.createLinearGradient(0, y0, 0, y0 + CH);
    gr.addColorStop(0, 'hsl(' + hue + ' 62% ' + (lit + 12) + '%)');
    gr.addColorStop(1, 'hsl(' + hue + ' 68% ' + lit + '%)');
    g.fillStyle = gr; g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = 'rgba(255,255,255,0.72)'; g.lineWidth = 3;
    g.strokeRect(x0 + 4, y0 + 4, CW - 8, CH - 8);
    // white auto-shrinking text, DejaVu Sans (VN diacritics) — base houses.js pattern
    let fs = 34; g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
    const w = g.measureText(s[0]).width;
    if (w > 236) { fs = Math.max(13, Math.floor(fs * 236 / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s[0], x0 + 128, y0 + 34);
  }
  __tex = new T.CanvasTexture(cv);
  __tex.colorSpace = T.SRGBColorSpace;
  __tex.anisotropy = 4;
  return __tex;
}
let __mat = null;
function getMat(T, tex) {
  if (__mat) return __mat; // shared, never disposed (tiny; survives unload)
  __mat = new T.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.9, metalness: 0 });
  return __mat;
}
function cellUV(geo, T, cell) {
  const cx = cell % COLS, cy = Math.floor(cell / COLS);
  const u0 = cx / COLS, uw = 1 / COLS;
  const vTop = 1 - cy / ROWS, vh = 1 / ROWS; // CanvasTexture flipY: canvas row 0 = v 1
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) {
    uv.setXY(k, u0 + uv.getX(k) * uw, vTop - vh + uv.getY(k) * vh);
  }
  uv.needsUpdate = true;
  return geo;
}
function paint(geo, T, r, g, b) {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  return geo;
}
function build(ctx, street) {
  const T = ctx.THREE;
  const tex = getAtlas(T);
  const group = new T.Group(); group.name = 'px01_' + street;
  const h = { group, cols: [], geos: [], draws: 0 };
  if (!tex) return h;
  const gyAt = (x, z) => { const y = ctx.groundY(x, z); return Number.isFinite(y) ? y : 0; };
  const geos = [];
  for (let i = 0; i < SIGNS.length; i++) {
    const s = SIGNS[i];
    if (s[9] !== street) continue;
    const y = gyAt(s[2], s[3]) + s[8];
    // face: plane w x 0.66 at 0.08 m off the wall, own atlas cell, white vertex color
    const fg = cellUV(new T.PlaneGeometry(s[7], FH), T, i);
    paint(fg, T, 1, 1, 1);
    fg.translate(0, 0, 0.08);
    // frame: box (w+0.14) x (h+0.14) x 0.07 behind the face, blank cell tinted dark
    const bg = cellUV(new T.BoxGeometry(s[7] + 0.14, FH + 0.14, 0.07), T, SIGNS.length);
    paint(bg, T, 0.17, 0.15, 0.13);
    bg.translate(0, 0, 0.035);
    for (const gg of [fg, bg]) { gg.rotateY(s[6]); gg.translate(s[2], y, s[3]); }
    geos.push(fg, bg);
  }
  if (!geos.length) return h;
  const merged = mergeGeometries(geos, false);
  for (const gg of geos) gg.dispose(); // merge copies attribute data
  const mesh = new T.Mesh(merged, getMat(T, tex));
  mesh.name = 'px01_faces_' + street;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  group.add(mesh);
  h.geos = [merged]; // registry disposes geos on unload; texture/material stay
  h.draws = 1;
  return h;
}
const MODS = [
  { id: 'px01_hanggai', street: 'hanggai', area: { x: -237.2, z: -347.8, r: 0 } },
  { id: 'px01_hangbong', street: 'hangbong', area: { x: -618.9, z: -128.6, r: 0 } },
  { id: 'px01_hangtrong', street: 'hangtrong', area: { x: -250.1, z: -116.6, r: 0 } },
];
for (const m of MODS) {
  const street = m.street;
  queueMicrotask(() => registerPhoCo({ id: m.id, area: m.area, build: (ctx) => build(ctx, street) }));
}