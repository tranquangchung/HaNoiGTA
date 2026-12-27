// tools/story_ch3_geo14.mjs — SUA mục 8: chứng minh khoảng cách lớn nhất từ
// đường vành hồ Tây tới polyline kiểm "lạc" của nhiệm vụ 14 nhỏ hơn lostR "rõ ràng".
//
// Chạy:  node tools/story_ch3_geo14.mjs     (từ ROOT, node v16; exit 0 = đạt)
//
// Phương pháp: dựng lại ĐÚNG graph đường của bản đồ mặc định từ phần khởi tạo
// trong src/world/20_city.js (nodes/edges + nearest()) — chép nguyên văn đoạn
// build graph, KHÔNG phải số liệu đo tay. Nếu 20_city.js đổi graph, đoạn chép
// này phải theo (grep "West Lake ring" trong 20_city.js để đối chiếu).
// Lấy lostR/legR thật từ src/addons/story_ch3.js (import CHAPTER).
//
// Kết quả đo (bản đồ mặc định, lấy mẫu vành hồ mỗi 0.5m):
//   - Chỉ 4 mốc chặng: max ~143.4m — dư có 16.6m với lostR 160 => KHÔNG rõ ràng.
//   - Thêm 4 mốc giữa (9 điểm, như st.line trong ch3_fog): max ~40.5m => đạt.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { pathToFileURL } from 'url';

// node v16 không import .js ESM trực tiếp — chép ra .mjs tạm rồi import (như smoke)
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ch3_geo_'));
const modPath = path.join(tmpDir, 'story_ch3.mjs');
fs.copyFileSync(path.join(ROOT, 'src', 'addons', 'story_ch3.js'), modPath);
const { CHAPTER } = await import(pathToFileURL(modPath).href);
const m14 = CHAPTER.missions.find((m) => m.num === 14);
const P = m14.params;                       // { legR, lostR, lostHold, fogDensity }
const lostR = P.lostR;

// ---------------- graph đường: chép nguyên văn từ src/world/20_city.js ----------------
const TAU = Math.PI * 2;
const nodes = [], edges = [];
const nSeen = new Map();
const rnd1 = (v) => Math.round(v * 10) / 10;
function N(x, z) {
  const k = Math.round(x) + '|' + Math.round(z);
  if (nSeen.has(k)) return nSeen.get(k);
  const i = nodes.length;
  nodes.push({ x, z, type: 'p' });
  nSeen.set(k, i);
  return i;
}
function E(a, b, kind, w, o) {
  const e = { a, b, kind: kind || 'street', w: w || 5 };
  if (o) { if (o.skip) e.skip = true; if (o.y != null) e.y = o.y; }
  edges.push(e);
}
const oqN = [];
for (let j = 0; j <= 9; j++) {
  const row = [];
  for (let i = 0; i <= 9; i++) row.push(N(320 + 62 * i, -60 - 62 * j));
  oqN.push(row);
}
for (let j = 0; j <= 9; j++) for (let i = 0; i <= 9; i++) {
  if (i < 9) E(oqN[j][i], oqN[j][i + 1], 'street', 4.5);
  if (j < 9) E(oqN[j][i], oqN[j + 1][i], 'lane', 2.6);
}
const lr = [];
for (let k = 0; k < 28; k++) {
  const a = (k / 28) * TAU;
  lr.push(N(rnd1(Math.cos(a) * 272), rnd1(Math.sin(a) * 232)));
}
for (let k = 0; k < 28; k++) E(lr[k], lr[(k + 1) % 28], 'street', 6);
// West Lake ring: 24 nodes on ellipse (440,370) around (-560,-620)
const tr = [];
for (let k = 0; k < 24; k++) {
  const a = (k / 24) * TAU;
  tr.push(N(rnd1(-560 + Math.cos(a) * 440), rnd1(-620 + Math.sin(a) * 370)));
}
for (let k = 0; k < 24; k++) E(tr[k], tr[(k + 1) % 24], 'street', 6);
const bdC = [N(-810, -70), N(-430, -70), N(-430, 310), N(-810, 310)];
const bdM = [N(-620, -70), N(-430, 120), N(-620, 310), N(-810, 120)];
E(bdC[0], bdM[0], 'street', 5.5); E(bdM[0], bdC[1], 'street', 5.5);
E(bdC[1], bdM[1], 'street', 5.5); E(bdM[1], bdC[2], 'street', 5.5);
E(bdC[2], bdM[2], 'street', 5.5); E(bdM[2], bdC[3], 'street', 5.5);
E(bdC[3], bdM[3], 'street', 5.5); E(bdM[3], bdC[0], 'street', 5.5);
const rs = [N(-620, 760), N(-200, 760), N(420, 760), N(540, 760), N(660, 760),
            N(780, 760), N(900, 760), N(1000, 760), N(1100, 760)];
E(rs[0], rs[1], 'arterial', 7);
for (let k = 1; k < 8; k++) E(rs[k], rs[k + 1], 'arterial', 7, { skip: true });
const mxs = [420, 540, 660, 780, 900], mzs = [460, 580, 700, 820, 940];
const mdN = mzs.map((z) => (z === 460 ? [420, 540, 660, 780, 878, 900] : mxs).map((x) => N(x, z)));
for (let r = 0; r < mdN.length; r++)
  for (let c = 0; c < mdN[r].length - 1; c++) E(mdN[r][c], mdN[r][c + 1], 'street', 5);
for (let c = 0; c < mxs.length; c++) {
  const col = [N(mxs[c], 460), N(mxs[c], 580), N(mxs[c], 700), N(mxs[c], 760), N(mxs[c], 820), N(mxs[c], 940)];
  for (let r = 0; r < col.length - 1; r++) E(col[r], col[r + 1], 'street', 5);
}
const a1e = N(878, 460);
E(oqN[0][9], a1e, 'arterial', 7);
const lbFoot = N(900, -160), a2s = N(1000, -160), lbE = N(1420, -160), lbApr = N(1420, -40);
E(rs[7], a2s, 'arterial', 7);
E(oqN[2][9], lbFoot, 'street', 5);
E(a2s, lbFoot, 'arterial', 7, { skip: true });
E(a2s, lbE, 'arterial', 7, { skip: true, y: 9 });
E(lbE, lbApr, 'street', 5);
const tsA = N(560, -700), tsB = N(560, -980);
E(oqN[9][4], tsA, 'lane', 3);
E(tsA, tsB, 'lane', 3, { skip: true });
const tqS = N(-203, -401), tq = N(-250, -430);
E(tr[2], tqS, 'lane', 4);
E(tqS, tq, 'lane', 4, { skip: true });
E(lr[0], N(252, -20), 'lane', 4, { skip: true });
E(oqN[0][0], lr[27], 'street', 6);
E(oqN[2][0], lr[25], 'street', 6);
E(bdM[1], lr[12], 'street', 6);
E(bdC[0], tr[6], 'street', 6);
E(tr[0], oqN[9][0], 'street', 6);
E(rs[0], bdM[2], 'street', 6);
// ---------------- hết phần chép từ 20_city.js ----------------

// roads.nearest — chép nguyên văn từ 20_city.js
function nearest(x, z) {
  let best = null, bestD = Infinity;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i], na = nodes[e.a], nb = nodes[e.b];
    const dx = nb.x - na.x, dz = nb.z - na.z;
    const L2 = dx * dx + dz * dz || 1;
    let t = ((x - na.x) * dx + (z - na.z) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = na.x + dx * t, pz = na.z + dz * t;
    const d = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (d < bestD) { bestD = d; best = { node: nodes[t < 0.5 ? e.a : e.b], edge: e, t }; }
  }
  return best;
}
// snapPoint như story.js:608 — đổi tọa độ về node của cạnh gần nhất
function snapPoint(x, z) {
  const nr = nearest(x, z);
  const n = nr && nr.node;
  if (n) { x = n.x; z = n.z; }
  return { x, z };
}

// ---------------- tuyến m14: dựng lại đúng như ch3_fog.init ----------------
const tl = { x: -560, z: -620, rx: 400, rz: 330 };       // LAYOUT.tayLake (00_const.js)
const ringPt = (a) =>
  snapPoint(tl.x + Math.cos(a) * tl.rx * 1.1, tl.z + Math.sin(a) * tl.rz * 1.12);
const a0 = 0.6;
const wps = [ringPt(a0)];
for (let k = 1; k <= 4; k++) wps.push(ringPt(a0 + (k * TAU) / 4));
const line = [wps[0]];                                    // như st.line (kèm mốc giữa)
for (let k = 1; k <= 4; k++) {
  line.push(ringPt(a0 + ((k - 1) * TAU) / 4 + TAU / 8));
  line.push(wps[k]);
}

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function distPoly(px, pz, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length - 1; i++) {
    const d = distSeg(px, pz, poly[i].x, poly[i].z, poly[i + 1].x, poly[i + 1].z);
    if (d < m) m = d;
  }
  return m;
}
// lấy mẫu vành hồ Tây: 24 cạnh tr[k]->tr[k+1], bước 0.5m
function maxDistTo(poly) {
  let worst = 0, at = null;
  for (let k = 0; k < 24; k++) {
    const a = nodes[tr[k]], b = nodes[tr[(k + 1) % 24]];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(L / 0.5);
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
      const d = distPoly(px, pz, poly);
      if (d > worst) { worst = d; at = { px, pz, k }; }
    }
  }
  return { worst, at };
}

const r4 = maxDistTo(wps);
const r9 = maxDistTo(line);
console.log('m14 lost-route geometry (bản đồ mặc định, graph 20_city.js)');
console.log('  waypoints: ' + wps.map((w) => '(' + w.x + ',' + w.z + ')').join(' '));
console.log('');
console.log('  CHỈ 4 mốc chặng  : max = ' + r4.worst.toFixed(1) + 'm  (lostR = ' + lostR +
  ', dư ' + (lostR - r4.worst).toFixed(1) + 'm)');
console.log('  9 điểm (thêm mốc): max = ' + r9.worst.toFixed(1) + 'm  (dư ' +
  (lostR - r9.worst).toFixed(1) + 'm) tại (' + r9.at.px.toFixed(1) + ',' + r9.at.pz.toFixed(1) + ') cạnh tr[' + r9.at.k + ']');
console.log('');
const MARGIN = 50;                       // "rõ ràng" = dư tối thiểu 50m
const okCheck = r9.worst <= lostR - MARGIN;
if (!okCheck) {
  console.log('FAIL: max ' + r9.worst.toFixed(1) + 'm cần <= ' + (lostR - MARGIN) + 'm');
  process.exit(1);
}
console.log('PASS: polyline 9 điểm cách vành hồ tối đa ' + r9.worst.toFixed(1) +
  'm <= lostR - ' + MARGIN + 'm = ' + (lostR - MARGIN) + 'm');