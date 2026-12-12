// PL10 (WAVE 32) - landmark tourist signs in EN (brown tourist signs), 15 real
// landmarks. Chairman principle: càng giống thật càng tốt - all wording copied
// verbatim from in-repo OSM marks[] (name + name:en, ODbL) in
// assets/osm/streets.json, the in-repo verification channel (internet blocked);
// nothing guessed or invented. One brown sign per landmark: VN line, EN line,
// direction arrow + distance computed from real sign->landmark geometry
// (rounded to 10 m). 15 pho_co modules (pl10_<key>), ONE merged mesh each
// (post + frame + face) => draws=1 per module; BUDGET=6 is per-module; worst
// case in-view total ~+4 (lake cluster) <= +6 cap. Shared atlas singleton
// 4x4 cells (2048x1024): 15 sign cells + 1 blank cell for frame/post tint.
// Node-safe: getAtlas returns null without document (offline tools untouched).
import { registerPhoCo } from './pho_co/index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// [key, vn, en, x, z, nx, nz, ry, arrow, distLabel]
const SIGNS = [
  ["hoankiem", "Hồ Hoàn Kiếm", "Hoan Kiem Lake", -124.9, 70.01, -0.9651, -0.262, -1.8358, "up-left", "130 m"],
  ["turtletower", "Tháp Rùa", "Turtle Tower", -114.78, 192.91, -0.971, 0.2393, -1.3292, "up-left", "130 m"],
  ["ngocson", "Đền Ngọc Sơn", "Ngoc Son Temple", -67.47, -332.38, 0.0384, -0.9993, 3.1032, "up-left", "130 m"],
  ["cathedral", "Nhà thờ Lớn", "St Joseph's Cathedral", -434.77, 204.28, -0.2884, 0.9575, -0.2926, "up", "200 m"],
  ["operahouse", "Nhà hát Lớn", "Hanoi Opera House", 731.7, 374.82, 0.7915, -0.6112, 2.2284, "up", "220 m"],
  ["dongxuan", "Chợ Đồng Xuân", "Dong Xuan Market", -138.24, -1167.58, 0.7821, -0.6231, 2.2436, "up", "200 m"],
  ["oquanchuong", "Ô Quan Chưởng", "O Quan Chuong Gate", 87.39, -890.02, 0.7711, -0.6367, 2.261, "up-right", "130 m"],
  ["longbien", "Cầu Long Biên", "Long Bien Bridge", 715.02, -1630.65, -0.3857, -0.9226, -2.7457, "right", "130 m"],
  ["railwaystation", "Ga Hà Nội", "Hanoi Railway Station", -1154.32, 613.51, 0.9999, 0.0132, 1.5576, "right", "130 m"],
  ["flagtower", "Cột cờ Hà Nội", "Hanoi Flag Tower", -1347.35, -249.84, -0.202, 0.9794, -0.2034, "up", "180 m"],
  ["mausoleum", "Lăng Chủ tịch Hồ Chí Minh", "Ho Chi Minh Mausoleum", -1664.73, -848.73, 0.9798, 0.2001, 1.3693, "up", "190 m"],
  ["onepillar", "Chùa Một Cột", "One Pillar Pagoda", -1977.09, -618.38, -0.1031, 0.9947, -0.1033, "up", "160 m"],
  ["citadel", "Hoàng thành Thăng Long", "Imperial Citadel", -1203.54, -706.54, 0.988, 0.1544, 1.4158, "up-right", "130 m"],
  ["literature", "Văn Miếu – Quốc Tử Giám", "Temple of Literature", -1728.14, -177.66, 0.3283, -0.9446, 2.8071, "up", "140 m"],
  ["tranquoc", "Chùa Trấn Quốc", "Tran Quoc Pagoda", -1655.33, -1982.05, 0.9861, 0.1663, 1.4038, "right", "130 m"]
];

const COLS = 4, CW = 512, CH = 256, ROWS = 4;
const PW = 0.09;      // post thickness (m)
const PANEL_Y = 2.2;  // panel centre height above ground (m)
const BROWN = '#5d432c';
// canvas-space arrow dirs (y down): bin names computed by the extractor
const ARROWS = {
  'up': [0, -1], 'up-right': [0.7071, -0.7071], 'right': [1, 0],
  'down-right': [0.7071, 0.7071], 'down': [0, 1], 'down-left': [-0.7071, 0.7071],
  'left': [-1, 0], 'up-left': [-0.7071, -0.7071],
};
let __tex = null;
function getAtlas(T) {
  if (typeof document === 'undefined') return null;
  if (__tex) return __tex;
  const cv = document.createElement('canvas');
  cv.width = COLS * CW; cv.height = ROWS * CH;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); // cell 15 = blank
  const font = (px) => 'bold ' + px + 'px "DejaVu Sans", sans-serif';
  const fit = (txt, px, maxw) => {
    g.font = font(px);
    const w = g.measureText(txt).width;
    if (w > maxw) { px = Math.max(15, Math.floor(px * maxw / w)); g.font = font(px); }
    return px;
  };
  for (let i = 0; i < SIGNS.length; i++) {
    const s = SIGNS[i];
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
    g.fillStyle = BROWN; g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5;
    g.strokeRect(x0 + 7.5, y0 + 7.5, CW - 15, CH - 15);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(s[1], 40, 452); g.fillText(s[1], x0 + CW / 2, y0 + 52);  // VN line
    fit(s[2], 50, 452); g.fillText(s[2], x0 + CW / 2, y0 + 122); // EN line
    const dir = ARROWS[s[8]] || ARROWS.up;
    g.font = font(44);
    const dw = g.measureText(s[9]).width;
    const gw = 64 + 16 + dw, sx = x0 + (CW - gw) / 2, cx = sx + 32, cy = y0 + 202;
    const dx = dir[0], dy = dir[1], px = -dy, py = dx;
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - dx * 24, cy - dy * 24); g.lineTo(cx + dx * 10, cy + dy * 10); g.stroke();
    g.beginPath();
    g.moveTo(cx + dx * 30, cy + dy * 30);
    g.lineTo(cx + dx * 8 + px * 13, cy + dy * 8 + py * 13);
    g.lineTo(cx + dx * 8 - px * 13, cy + dy * 8 - py * 13);
    g.closePath(); g.fill();
    g.textAlign = 'left'; g.fillText(s[9], sx + 80, cy);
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
function build(ctx, key) {
  const T = ctx.THREE;
  const tex = getAtlas(T);
  const group = new T.Group(); group.name = 'pl10_' + key;
  const h = { group, cols: [], geos: [], draws: 0 };
  if (!tex) return h;
  const gyAt = (x, z) => { const y = ctx.groundY(x, z); return Number.isFinite(y) ? y : 0; };
  const geos = [];
  for (let i = 0; i < SIGNS.length; i++) {
    const s = SIGNS[i];
    if (s[0] !== key) continue;
    const w = Math.min(1.9, Math.max(1.35, 0.062 * Math.max(s[1].length, s[2].length)));
    const ph = w / 2;                // cell aspect 2:1 -> undistorted
    const postH = PANEL_Y - ph / 2;  // ground -> panel bottom
    const gy = gyAt(s[3], s[4]);
    const pg = new T.BoxGeometry(PW, postH, PW); // post: grey steel
    paint(pg, T, 0.36, 0.34, 0.31);
    pg.translate(0, postH / 2, 0);
    const bg = cellUV(new T.BoxGeometry(w + 0.12, ph + 0.12, 0.07), T, SIGNS.length);
    paint(bg, T, 0.23, 0.17, 0.12); // frame: dark brown, blank cell x vertex tint
    bg.translate(0, PANEL_Y, 0.035);
    const fg = cellUV(new T.PlaneGeometry(w, ph), T, i);
    paint(fg, T, 1, 1, 1);          // face: own atlas cell, white
    fg.translate(0, PANEL_Y, 0.075);
    for (const gg of [pg, bg, fg]) { gg.rotateY(s[7]); gg.translate(s[3], gy, s[4]); }
    geos.push(pg, bg, fg);
  }
  if (!geos.length) return h;
  const merged = mergeGeometries(geos, false);
  for (const gg of geos) gg.dispose(); // merge copies attribute data
  const mesh = new T.Mesh(merged, getMat(T, tex));
  mesh.name = 'pl10_sign_' + key;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  group.add(mesh);
  h.geos = [merged]; // registry disposes geos on unload; texture/material stay
  h.draws = 1;
  return h;
}
const MODS = [
  { id: 'pl10_hoankiem', key: 'hoankiem', area: { x: -124.9, z: 70.0, r: 0 } },
  { id: 'pl10_turtletower', key: 'turtletower', area: { x: -114.8, z: 192.9, r: 0 } },
  { id: 'pl10_ngocson', key: 'ngocson', area: { x: -67.5, z: -332.4, r: 0 } },
  { id: 'pl10_cathedral', key: 'cathedral', area: { x: -434.8, z: 204.3, r: 0 } },
  { id: 'pl10_operahouse', key: 'operahouse', area: { x: 731.7, z: 374.8, r: 0 } },
  { id: 'pl10_dongxuan', key: 'dongxuan', area: { x: -138.2, z: -1167.6, r: 0 } },
  { id: 'pl10_oquanchuong', key: 'oquanchuong', area: { x: 87.4, z: -890.0, r: 0 } },
  { id: 'pl10_longbien', key: 'longbien', area: { x: 715.0, z: -1630.7, r: 0 } },
  { id: 'pl10_railwaystation', key: 'railwaystation', area: { x: -1154.3, z: 613.5, r: 0 } },
  { id: 'pl10_flagtower', key: 'flagtower', area: { x: -1347.3, z: -249.8, r: 0 } },
  { id: 'pl10_mausoleum', key: 'mausoleum', area: { x: -1664.7, z: -848.7, r: 0 } },
  { id: 'pl10_onepillar', key: 'onepillar', area: { x: -1977.1, z: -618.4, r: 0 } },
  { id: 'pl10_citadel', key: 'citadel', area: { x: -1203.5, z: -706.5, r: 0 } },
  { id: 'pl10_literature', key: 'literature', area: { x: -1728.1, z: -177.7, r: 0 } },
  { id: 'pl10_tranquoc', key: 'tranquoc', area: { x: -1655.3, z: -1982.0, r: 0 } },
];
for (const m of MODS) {
  const key = m.key;
  queueMicrotask(() => registerPhoCo({ id: m.id, area: m.area, build: (ctx) => build(ctx, key) }));
}
