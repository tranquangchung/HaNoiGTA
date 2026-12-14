// GI03 (WAVE 50) — Ga Hà Nội & phố Lê Duẩn: BIỂN HIỆU & ÁNH SÁNG (c).
// Real-name shop boards from the in-repo mirror OSM pull (maps.mail.ru
// overpass, UA GI03-research/1.0, ODbL node-level), kept within 45 m of the
// Le Duẩn centerline; chains + national banks OUT (px01 curation rule).
// Boards stack ABOVE the base signBand door band (houses.js y 2.6-3.3) at
// y 3.9-4.25, snapped to the building line (carriageway hw 10 + sidewalk 6).
// Night: one warm emissive glow quad per shop + amber lamp globes (lamps.js
// geometry H 3.6 / ARM 0.55), both registered in night.js. OSM has 0
// street_lamps in the corridor, so lamp spacing (24 m, alternating sides,
// skip east forecourt z 415-515) is a design choice read from
// stock/thamkhao/ga-ha-noi/2.jpg (amber sodium glow) — fact in done.txt.
// 4 merged meshes => +4 draws (task cap +6, corner cap 15 shared).
// frustumCulled = false so the draws census is camera-independent.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerGlobe } from './night.js';

// name | kind | x | z | nx | nz | ry | w | yOff   (game coords, ODM y-up)
// GI03 data: shop names from maps.mail.ru mirror OSM (ODbL), generated offline
const SIGNS = [
  ["M2", "clothes", -1116.94, -130.64, -1.0, 0.0, -1.5708, 1.5, 3.92, "leduan", 0],
  ["Nam Phở Gà", "restaurant", -1148.85, -122.2, 1.0, 0.0, 1.5708, 2.6, 4.08, "leduan", 1],
  ["Cửa Hàng Thời Trang Maily", "clothes", -1117.83, -79.02, -1.0, 0.0, -1.5708, 3.4, 4.15, "leduan", 2],
  ["80+ coffee", "cafe", -1149.59, -79.0, 1.0, 0.0, 1.5708, 2.6, 4.17, "leduan", 3],
  ["Cà Phê Brother's", "cafe", -1150.78, -10.11, 1.0, 0.0, 1.5708, 3.4, 4.23, "leduan", 4],
  ["Lẩu Thành Còi", "restaurant", -1152.61, 96.77, 1.0, 0.0, 1.5708, 3.08, 4.03, "leduan", 5],
  ["Ray Quan", "restaurant", -1152.75, 104.77, 1.0, 0.0, 1.5708, 2.28, 3.97, "leduan", 6],
  ["Thủy Bún Ốc", "restaurant", -1121.11, 111.84, -1.0, 0.0, -1.5708, 2.76, 4.16, "leduan", 7],
  ["Bánh Mì Chay SQ", "restaurant", -1153.65, 157.34, 1.0, 0.0, 1.5708, 3.4, 4.21, "leduan", 8],
  ["Tamero Craft beer", "pub", -1154.03, 179.46, 1.0, 0.0, 1.5708, 3.4, 4.05, "leduan", 9],
  ["Hanoi Aria Central Hotel & Spa", "hotel", -1122.91, 216.66, -1.0, 0.0, -1.5708, 3.4, 4.19, "leduan", 10],
  ["d'Lions", "restaurant", -1155.12, 242.54, 1.0, 0.0, 1.5708, 2.12, 3.95, "leduan", 11],
  ["Nhà Hàng Làng Tôi", "restaurant", -1123.9, 273.98, -1.0, 0.0, -1.5708, 3.4, 3.96, "leduan", 12],
  ["Phiêu", "cafe", -1127.89, 434.68, -1.0, 0.0, -1.5708, 1.8, 4.22, "leduan", 13],
  ["Siêu Thị Hapro", "supermarket", -1128.92, 472.17, -1.0, 0.0, -1.5708, 3.24, 3.99, "leduan", 14],
  ["Chã - Coffee, Banh Mi, Juice, Beer, Vegetarian Food", "fast_food", -1129.19, 481.97, -1.0, 0.0, -1.5708, 3.4, 3.95, "leduan", 15],
];
const LAMPS = [
  [-1121.0, -280.0, 1],
  [-1144.0, -256.0, -1],
  [-1121.0, -232.0, 1],
  [-1144.0, -208.0, -1],
  [-1121.0, -184.0, 1],
  [-1144.0, -160.0, -1],
  [-1121.23, -136.0, 1],
  [-1144.64, -112.0, -1],
  [-1122.06, -88.0, 1],
  [-1145.47, -64.0, -1],
  [-1122.88, -40.0, 1],
  [-1146.29, -16.0, -1],
  [-1123.71, 8.0, 1],
  [-1147.12, 32.0, -1],
  [-1124.53, 56.0, 1],
  [-1147.94, 80.0, -1],
  [-1125.36, 104.0, 1],
  [-1148.77, 128.0, -1],
  [-1126.18, 152.0, 1],
  [-1149.59, 176.0, -1],
  [-1127.01, 200.0, 1],
  [-1150.42, 224.0, -1],
  [-1127.83, 248.0, 1],
  [-1151.24, 272.0, -1],
  [-1128.66, 296.0, 1],
  [-1152.11, 320.0, -1],
  [-1129.77, 344.0, 1],
  [-1153.43, 368.0, -1],
  [-1131.09, 392.0, 1],
  [-1154.76, 416.0, -1],
  [-1156.08, 464.0, -1],
  [-1157.4, 512.0, -1],
  [-1135.06, 536.0, 1],
  [-1158.72, 560.0, -1],
  [-1136.18, 584.0, 1],
  [-1159.5, 608.0, -1],
  [-1136.82, 632.0, 1],
  [-1160.13, 656.0, -1],
  [-1137.45, 680.0, 1],
  [-1160.77, 704.0, -1],
  [-1138.08, 728.0, 1],
  [-1161.4, 752.0, -1],
  [-1138.72, 776.0, 1],
  [-1162.03, 800.0, -1],
  [-1139.35, 824.0, 1],
  [-1162.66, 848.0, -1],
  [-1139.98, 872.0, 1],
];
const GLOWS = [
  [-1116.84, -130.64, -1.5708, 1.05, 1.8, 1.7],
  [-1148.95, -122.2, 1.5708, 1.82, 1.8, 1.7],
  [-1117.73, -79.02, -1.5708, 2.38, 1.8, 1.7],
  [-1149.69, -79.0, 1.5708, 1.82, 1.8, 1.7],
  [-1150.88, -10.11, 1.5708, 2.38, 1.8, 1.7],
  [-1152.71, 96.77, 1.5708, 2.16, 1.8, 1.7],
  [-1152.85, 104.77, 1.5708, 1.6, 1.8, 1.7],
  [-1121.01, 111.84, -1.5708, 1.93, 1.8, 1.7],
  [-1153.75, 157.34, 1.5708, 2.38, 1.8, 1.7],
  [-1154.13, 179.46, 1.5708, 2.38, 1.8, 1.7],
  [-1122.81, 216.66, -1.5708, 2.38, 1.8, 1.7],
  [-1155.22, 242.54, 1.5708, 1.48, 1.8, 1.7],
  [-1123.8, 273.98, -1.5708, 2.38, 1.8, 1.7],
  [-1127.79, 434.68, -1.5708, 1.26, 1.8, 1.7],
  [-1128.82, 472.17, -1.5708, 2.27, 1.8, 1.7],
  [-1129.09, 481.97, -1.5708, 2.38, 1.8, 1.7],
];
const COLS = 4, CW = 256, CH = 64, ROWS = 16, FH = 0.66;
const Y0 = 0.15;   // corridor ground (main-street decor convention)
const LH = 3.6;    // lamp post height (lamps.js H)
const LARM = 0.55; // lamp arm reach (lamps.js ARM)
const HUE = {
  hotel: 355, hostel: 15, restaurant: 130, cafe: 28, fast_food: 18,
  bakery: 35, clothes: 210, shoes: 260, cosmetics: 320, beauty: 330,
  convenience: 95, supermarket: 95, variety_store: 75, gift: 45,
  travel_agency: 190, gallery: 285, tailor: 230, optician: 200, pharmacy: 150,
  bar: 270, pub: 270, mobile_phone: 205, internet_cafe: 205,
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
    // white auto-shrinking text, DejaVu Sans (VN diacritics)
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
let __signMat = null, __glowMat = null, __postMat = null, __globeMat = null;
function getMats(T) {
  if (!__signMat) __signMat = new T.MeshStandardMaterial({ map: __tex, vertexColors: true, roughness: 0.9, metalness: 0 });
  if (!__glowMat) {
    __glowMat = new T.MeshStandardMaterial({ color: 0x241a10, emissive: 0xffb066, emissiveIntensity: 0.04, roughness: 0.6, metalness: 0 });
    registerGlobe(__glowMat); // first creation; build() re-registers every build (E05)
  }
  if (!__postMat) __postMat = new T.MeshStandardMaterial({ color: 0x33383a, roughness: 0.5, metalness: 0.45 });
  if (!__globeMat) {
    __globeMat = new T.MeshStandardMaterial({ color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0 });
    registerGlobe(__globeMat);
  }
  return { sign: __signMat, glow: __glowMat, post: __postMat, globe: __globeMat };
}
function cellUV(geo, T, cell) {
  const cx = cell % COLS, cy = Math.floor(cell / COLS);
  const u0 = cx / COLS, uw = 1 / COLS;
  const vTop = 1 - cy / ROWS, vh = 1 / ROWS; // CanvasTexture flipY: canvas row 0 = v 1
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * uw, vTop - vh + uv.getY(k) * vh);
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
function build(ctx, T) {
  const tex = getAtlas(T);
  const M = getMats(T);
  registerGlobe(M.glow); registerGlobe(M.globe); // E05: build-time — dispose() empties nightGlobes, cached mats survive
  const meshes = [];
  let tris = 0;
  const add = (geos, mat, name) => {
    const merged = mergeGeometries(geos, false);
    for (const gg of geos) gg.dispose(); // merge copies attribute data
    tris += (merged.index ? merged.index.count : merged.attributes.position.count) / 3;
    const mesh = new T.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    meshes.push(mesh);
  };
  if (tex) {
    const geos = [];
    for (let i = 0; i < SIGNS.length; i++) {
      const s = SIGNS[i], y = Y0 + s[8];
      const fg = cellUV(new T.PlaneGeometry(s[7], FH), T, i);
      paint(fg, T, 1, 1, 1);
      fg.translate(0, 0, 0.08);
      const bg = cellUV(new T.BoxGeometry(s[7] + 0.14, FH + 0.14, 0.07), T, SIGNS.length);
      paint(bg, T, 0.17, 0.15, 0.13);
      bg.translate(0, 0, 0.035);
      for (const gg of [fg, bg]) { gg.rotateY(s[6]); gg.translate(s[2], y, s[3]); }
      geos.push(fg, bg);
    }
    add(geos, M.sign, 'gi03_faces');
  }
  const gg = [];
  for (const g of GLOWS) {
    const pg = new T.PlaneGeometry(g[3], g[4]);
    pg.rotateY(g[2]); pg.translate(g[0], Y0 + g[5], g[1]);
    gg.push(pg);
  }
  add(gg, M.glow, 'gi03_glow');
  const posts = [], globes = [];
  for (const l of LAMPS) {
    const side = l[2];
    const post = new T.CylinderGeometry(0.05, 0.085, LH, 6);
    post.translate(l[0], Y0 + LH / 2, l[1]);
    posts.push(post);
    const arm = new T.BoxGeometry(LARM, 0.05, 0.05);
    arm.translate(l[0] - side * LARM / 2, Y0 + LH - 0.08, l[1]);
    posts.push(arm);
    const globe = new T.SphereGeometry(0.15, 8, 6);
    globe.translate(l[0] - side * (LARM - 0.06), Y0 + LH - 0.24, l[1]);
    globes.push(globe);
  }
  add(posts, M.post, 'gi03_lamp_posts');
  add(globes, M.globe, 'gi03_lamp_globes');
  return { meshes, tris: Math.round(tris) };
}
export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const C = { built: 0, errs: 0, signs: SIGNS.length, lamps: LAMPS.length,
    glows: GLOWS.length, tris: 0, draws: 0 };
  if (typeof window !== 'undefined') window.__gi03 = C;
  const group = new THREE.Group();
  group.name = 'gi03-leduan';
  ctx.scene.add(group); // pr12/pw10 pattern: addon attaches its own group
  function buildAll() {
    const h = build(ctx, THREE);
    for (const m of h.meshes) group.add(m);
    C.built = 1; C.tris = h.tris; C.draws = h.meshes.length;
  }
  return {
    id: 'gi03signs',
    group,
    count: () => (C.built ? C.signs + C.lamps : 0),
    update() {
      if (C.built) return;
      try { buildAll(); } catch (e) { C.errs++; console.warn('[gi03]', e.message); }
    },
  };
}