// src/addons/tro_matphanh.js
// Nhiệm vụ 34 — "Phanh mới, ăn lắm": nhận xe, chọn gói 500k, chạy ra đường lớn
// thì RƠI PHANH. Từ đó xe tự chạy, không dừng được: ← → lái, Space chỉ kêu
// "cạch cạch". Tông vào đồ mềm (thúng xốp, đống rơm, dây phơi, sạp chăn) để
// chậm dần; chạm người/ô tô/xe buýt mất tim (3-4 tim); về 0 là THẮNG. Giữa
// game: tấm ga giường mắc một góc màn hình 4 giây — bấm Space liên tục để giật.
// KHÔNG import gì cả — mọi thứ lấy từ K. Export MATPHANH cho story_ch7.js.
// Phase: choose -> ride -> auto -> (sheet) -> stop -> winwalk | lost.

// ------------------------------------------------------------------ hằng số
const TAU = Math.PI * 2;
// Ba gói 500k: nhanh (khởi động cao, tốc độ tối đa cao), chắc (4 tim), đẹp
// (LED 7 màu, người đi đường né sớm hơn).
const PACKS = [
  { key: 'nhanh', spdMax: 15.5, hearts: 3, start: 11.5, dodgeR: 8 },
  { key: 'chac', spdMax: 12.5, hearts: 4, start: 8.5, dodgeR: 8 },
  { key: 'dep', spdMax: 12.5, hearts: 3, start: 8.5, dodgeR: 11.5, led: true },
];
const PICK_VI = [
  'Chốt gói tốc độ! Leo xe, chạy theo cột cờ vàng — mà đừng tin phanh của anh Cường.',
  'Chốt gói an toàn! Leo xe, chạy theo cột cờ vàng — an toàn thì ít nhất cũng có phanh... chắc.',
  'Chốt gói LED! Leo xe, chạy theo cột cờ vàng — đẹp thì phải có đèn, mất phanh thì phải có né.',
];
const PICK_EN = [
  'Speed pack locked! Get on and follow the gold flag — and do NOT trust Tho Cuong\'s brakes.',
  'Safety pack locked! Get on and follow the gold flag — safety at least means brakes... probably.',
  'LED pack locked! Get on and follow the gold flag — pretty needs lights, brakes-free needs dodging.',
];
// Ba lựa chọn GIỮ NGUYÊN bản cũ (nhiệm vụ độ xe 500k).
const CHOICES = [
  'Tốc độ là trên hết — 350k tốc độ, 100k bám đường, 50k LED',
  'An toàn là chính — 100k tốc độ, 350k bám đường, 50k LED',
  'LED 7 màu trước đã — 50k tốc độ, 50k bám đường, 400k LED',
];
const LED7 = [0xff4d6d, 0xff8a3d, 0xffd166, 0x8aff6a, 0x38e1ff, 0x3ad5d0, 0xc77dff];
const KINDS = ['foam', 'straw', 'line', 'stall'];
const HIT_TOAST = {
  foam: { vi: 'Bốp! Một cái thúng xốp dính ngang tay lái.', en: 'Smack! A foam tub is hanging on the handlebar.' },
  straw: { vi: 'Bụp! Đống rơm dính đầy cả xe.', en: 'Whump! Straw all over the bike now.' },
  line: { vi: 'Phần! Dây phơi quần áo quất vào mặt, một cái áo dính luôn.', en: 'The clothesline whipped your face — a shirt stuck on.' },
  stall: { vi: 'Rầm! Sạp chăn ga — dính cứng luôn không bay nữa.', en: 'Into a bedding stall — that one is stuck for good.' },
};
const SHOUTS = [
  { vi: 'Á! Bộ ơi! Bộ đi đâu mà nhanh thế!', en: 'Hey! Watch out!' },
  { vi: 'Ôi trời ơi — đi xe mà không thắng thế kia à!', en: 'Oh dear — is that bike got no brakes?!' },
  { vi: 'Á á — ai đấy, đi xe mà không có phanh hả bộ?', en: 'Ah! A bike with no brakes?!' },
  { vi: 'Coi bộ! Nhà tôi cả đời chưa thấy ai chạy như mày!', en: 'Mate! Never seen anyone ride like that!' },
];
const CLUTCH_COL = [0xc77dff, 0x38e1ff, 0xff8a3d, 0x8aff6a];
const SHIRT_COL = [0x4d9fff, 0xff6b6b, 0x8aff6a, 0xffd166];
// Instance cap: 3 InstancedMesh = 3 draw call cho cả trường vật mềm + decor.
const CAPC = 80, CAPB = 88, CAPS = 24;
// 12 chỗ đính đồ dính trên XE + NGƯỜI lái (local: x phải, y lên, z trước).
// 8 slot đầu gắn trên xe, 4 slot sau (cao hơn) gắn trên người Minh — tông áo/
// ga giường thì đồ dính lên người thật, không chỉ trên xe (cho đúng chuyện
// cười cuối: "hai cái áo, một cái ga giường và một cái quần").
const SLOTS = [
  [-0.42, 0.78, -0.52], [0.42, 0.78, -0.52],
  [-0.5, 0.98, -0.3], [0.5, 0.98, -0.3],
  [-0.3, 0.95, 0.55], [0.3, 0.95, 0.55],
  [-0.44, 0.6, 0.1], [0.44, 0.6, 0.1],
  // trên người lái (vai, ngực, đầu, sau lưng)
  [-0.22, 1.32, 0.02], [0.22, 1.32, 0.02], [0, 1.62, 0.06], [0, 1.15, -0.28],
];
// Nhịp độ trường vật: khoảng cách 24-30 m => MỌI cửa sổ 60 m luôn có >=2 vật,
// và xe luôn bị "blocked" (không dâng tốc độ) giữa 2 vật liên tiếp.
const SP_MIN = 24, SP_MAX = 30;
// Chậm lại mỗi lần tông = spdMax/8 (~12% bar — thấy giật trên đồng hồ).
const NOTCH_DIV = 16; // vòng 2 task 7: mỗi tông chỉ "xén" 1/16 tốc độ tối đa ->
                      // ~11 cú tông mới dừng hẳn, thời lượng cả trò ~60-100 s
// Khi tốc độ mục tiêu xuống dưới mức này: xe tự lết dần về 0 (không còn ga).
const CRAWL_SP = 2.2, CRAWL_DRAG = 1.0;
// Máy quay liếc theo cái phanh rơi trong bao nhiêu giây (VIEC vòng 2 #2).
const GLANCE_SEC = 1.15;

// ------------------------------------------------------------------ scratch
// Không tạo object mới mỗi frame — tất cả dùng chung (SC khởi tạo trong init).
let SC = null;
const PJ = { s: 0, e: 0, h: 0 };   // kết quả proj
const PP = { x: 0, z: 0, h: 0 };   // kết quả pointAt
let _hero = null;                  // Thợ Cường cảnh thắng — gắn thẳng vào scene

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function wrapA(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }
function rndOf(st) { // mulberry32 — seed trong def.params.seed, mỗi lần chơi khác nhau
  st._s32 = (st._s32 + 0x6D2B79F5) | 0;
  let t = st._s32;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function groundAt(st, x, z) {
  let y = 0;
  try {
    const city = st._K && st._K.ctx && st._K.ctx.city;
    if (city && city.groundY) y = city.groundY(x, z) || 0;
  } catch (e) { y = 0; }
  return y;
}
function vehOf(K) {
  const ps = K.ctx.player && K.ctx.player.state;
  return ps && ps.vehicle ? ps.vehicle : null;
}
function ridingOf(K) {
  const ps = K.ctx && K.ctx.player && K.ctx.player.state;
  return !!(ps && ps.vehicle && !ps.onFoot);
}

// ------------------------------------------------------------------ lộ trình
// Dựng vòng Hồ Tây y hệt lakeCircuit của story_ch7 (ring thật trong city.roads,
// fallback ellipse), rồi dày lên bước ~8m để xe tự chạy + vật cản + beacon chạy
// theo cung đường mượt. st.px_/pz_/cum/segLen/plen.
function buildPath(K, st, anchor) {
  const city = (K.ctx && K.ctx.city) || {};
  const R = city.roads || null;
  const pois = city.pois || {};
  const L = K.LAYOUT || {};
  const tay = pois.tayLake || L.tayLake || { x: -560, z: -620, rx: 400, rz: 330 };
  const cx = tay.x, cz = tay.z;
  let ring = null, bd = Infinity;
  for (const r of (R && R.rings) || []) {
    if (!r || r.x == null || r.z == null || r.r == null) continue;
    const d = Math.hypot(r.x - cx, r.z - cz);
    if (d < bd) { bd = d; ring = r; }
  }
  let pts = [];
  if (ring && R && R.nodes && R.nodes.length) {
    for (const n of R.nodes) {
      if (!n || typeof n.x !== 'number') continue;
      const d = Math.hypot(n.x - ring.x, n.z - ring.z);
      if (Math.abs(d - ring.r) <= 40) pts.push({ x: n.x, z: n.z });
    }
  }
  pts.sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
  const out = [];
  for (const p of pts) {
    let ok = true;
    for (const q of out) if (Math.hypot(p.x - q.x, p.z - q.z) < 45) { ok = false; break; }
    if (ok) out.push(p);
  }
  if (out.length < 8) {
    out.length = 0;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      out.push({ x: cx + Math.cos(a) * (tay.rx + 60), z: cz + Math.sin(a) * (tay.rz + 60) });
    }
  }
  let bi = 0, best = Infinity;
  for (let i = 0; i < out.length; i++) {
    const d = anchor ? Math.hypot(anchor.x - out[i].x, anchor.z - out[i].z) : i;
    if (d < best) { best = d; bi = i; }
  }
  const nodes = out.slice(bi).concat(out.slice(0, bi));
  // Dày node: mỗi cạnh chia bước ~8m.
  const xs = [], zs = [];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1e-6;
    const steps = Math.max(1, Math.round(len / 8));
    for (let k = 0; k < steps; k++) {
      xs.push(a.x + dx * (k / steps));
      zs.push(a.z + dz * (k / steps));
    }
  }
  const n = xs.length;
  st.px_ = xs; st.pz_ = zs; st.pn = n;
  st.cum = new Array(n + 1); st.cum[0] = 0;
  st.segLen = new Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const l = Math.hypot(xs[j] - xs[i], zs[j] - zs[i]) || 1e-6;
    st.segLen[i] = l;
    st.cum[i + 1] = st.cum[i] + l;
  }
  st.plen = st.cum[n];
  st.pi = 0;
  st.center = { x: cx, z: cz };
}
// Điểm trên path tại cung s (kết quả ở PP — dùng ngay, đừng giữ reference).
function pointAt(st, s) {
  const n = st.pn, cum = st.cum;
  if (s < 0) s = 0;
  if (s > st.plen - 0.001) s = st.plen - 0.001;
  let i = st.pi || 0;
  if (i >= n) i = 0;
  while (i > 0 && cum[i] > s) i--;
  while (i < n - 1 && cum[i + 1] <= s) i++;
  st.pi = i;
  const t = (s - cum[i]) / st.segLen[i];
  const j = (i + 1) % n;
  PP.x = st.px_[i] + (st.px_[j] - st.px_[i]) * t;
  PP.z = st.pz_[i] + (st.pz_[j] - st.pz_[i]) * t;
  PP.h = Math.atan2(st.px_[j] - st.px_[i], st.pz_[j] - st.pz_[i]);
  return PP;
}
// Chiếu (x,z) xuống path: trả PJ {s: cung, e: liệng trái(+)/phải(−), h: hướng}.
function proj(st, x, z) {
  const n = st.pn;
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = st.px_[i], az = st.pz_[i];
    const dx = st.px_[j] - ax, dz = st.pz_[j] - az;
    const L2 = st.segLen[i] * st.segLen[i];
    let t = ((x - ax) * dx + (z - az) * dz) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - x, qz = az + dz * t - z;
    const d2 = qx * qx + qz * qz;
    if (d2 < best) { best = d2; bi = i; bt = t; }
  }
  const i = bi;
  PJ.s = st.cum[i] + bt * st.segLen[i];
  PJ.h = Math.atan2(st.px_[(i + 1) % n] - st.px_[i], st.pz_[(i + 1) % n] - st.pz_[i]);
  // left normal L = (cos h, -sin h) với h = atan2(dx, dz) => L = (dz, -dx)/len
  const dx = st.px_[(i + 1) % n] - st.px_[i], dz = st.pz_[(i + 1) % n] - st.pz_[i];
  const l = st.segLen[i];
  PJ.e = ((x - st.px_[i]) * (dz / l) - (z - st.pz_[i]) * (dx / l));
  return PJ;
}

// ------------------------------------------------------------------ instance
function scInit(K) {
  const T = K.THREE;
  SC = {
    m4: new T.Matrix4(), qt: new T.Quaternion(), eu: new T.Euler(),
    col: new T.Color(), v: new T.Vector3(), vs: new T.Vector3(),
  };
}
// Nặn quả cầu thành đống rơm: chân bè, ngọn nhọn, mặt lởm chởm theo từng búi.
function hayGeo(g) {
  const p = g.attributes && g.attributes.position;
  if (!p) return g;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = p.getY(i) + 0.5;
    const a = Math.atan2(z, x), r0 = Math.hypot(x, z);
    if (r0 < 1e-4) continue;
    const tuft = 1 + 0.10 * Math.sin(a * 11 + u * 9) + 0.07 * Math.sin(a * 5 - u * 14);
    const r = (u < 0.02 ? 0.4 : 0.5 * Math.pow(1 - u, 0.62) + 0.05) * tuft;
    p.setX(i, x / r0 * r); p.setZ(i, z / r0 * r);
  }
  g.computeVertexNormals();
  return g;
}
function makeField(K, st) {
  const T = K.THREE;
  st.geoC = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  st.geoB = new T.BoxGeometry(1, 1, 1);
  st.geoS = hayGeo(new T.SphereGeometry(0.5, 22, 9));
  // geometry/material của trò này tự dispose trong end() — exempt trong audit smoke.
  st.geoC.__ledExempt = st.geoB.__ledExempt = st.geoS.__ledExempt = true;
  st.matF = new T.MeshLambertMaterial({});
  st.matF.__ledExempt = true;
  st.iC = new T.InstancedMesh(st.geoC, st.matF, CAPC);
  st.iB = new T.InstancedMesh(st.geoB, st.matF, CAPB);
  st.iS = new T.InstancedMesh(st.geoS, st.matF, CAPS);
  st.nC = 0; st.nB = 0; st.nS = 0;
  const meshes = [st.iC, st.iB, st.iS];
  for (const m of meshes) {
    m.frustumCulled = false;
    if (m.instanceMatrix.setUsage) m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < m.count; i++) {
      putI(st, m, i, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0xffffff); // ẩn hết, chờ đặt
    }
    if (K.ctx.scene) K.ctx.scene.add(m);
  }
}
function putI(st, mesh, idx, x, y, z, sx, sy, sz, rx, ry, rz, col) {
  if (!mesh || idx < 0) return;
  SC.eu.set(rx, ry, rz);
  SC.qt.setFromEuler(SC.eu);
  SC.m4.compose(SC.v.set(x, y, z), SC.qt, SC.vs.set(sx, sy, sz));
  mesh.setMatrixAt(idx, SC.m4);
  if (col !== undefined && col !== null) {
    SC.col.setHex(col);
    mesh.setColorAt(idx, SC.col);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  mesh.instanceMatrix.needsUpdate = true;
}
function hideI(st, mesh, idx) {
  putI(st, mesh, idx, 0, -50, 0, 0, 0, 0, 0, 0, 0, null);
}

// ------------------------------------------------------------------ vật cản
// Trường vật mềm vô hạn: spawn tới hết path rồi RECYCLE về phía trước — người
// chơi né hết cũng không bao giờ hết đồ để tông. Mỗi vật = 1-3 instance dùng
// chung field (không tạo object mới).
function buildObs(K, st, anchor, s0) {
  st.obs = [];
  st.seen = {};
  let s = s0 + 95;
  let kind = (rndOf(st) * 4) | 0;
  const end = Math.min(s0 + 900, st.plen - 80);
  while (s < end) {
    const o = { s, kind: KINDS[kind % 4], lat: 0, r: 1.2, hit: 0, fall: 0, slot: -1 };
    // VẬT NẰM TRÊN MẶT ĐƯỜNG (|lat| <= 1.5) — không đè lề/cây/ghế; người đi
    // đường và xe NPC tránh xa (xem avoidObs + lat của NPC_DEFS/peds).
    if (o.kind === 'line') o.lat = 0;
    else o.lat = (rndOf(st) * 2 - 1) * 1.5;
    if (o.kind === 'foam') o.r = 1.0;
    else if (o.kind === 'straw') o.r = 1.3;
    else if (o.kind === 'line') o.r = 2.2;
    else o.r = 1.4;
    placeObs(st, o, true);
    st.obs.push(o);
    s += SP_MIN + rndOf(st) * (SP_MAX - SP_MIN);
    kind++;
  }
  st.recS = end; // con trỏ recycle: vật bị bỏ lại phía sau được nối tiếp phía trước
}
// Không cho xe/người đi đường respawn đè vào vật cản: nếu có vật chưa tông
// trong +-12 m thì dịch ra xa 14 m (tối đa 3 lần).
function avoidObs(st, s) {
  for (let k = 0; k < 3; k++) {
    let bad = false;
    for (const o of st.obs) {
      if (!o.hit && Math.abs(o.s - s) < 12) { bad = true; break; }
    }
    if (!bad) return s;
    s += 14;
  }
  return s;
}
// Mỗi loại đồ MÀU TƯƠNG PHẢN + to hơn để nhìn thấy từ 40 m:
//  - foam: 3 cái thúng xốp TRẮNG xếp chồng (cyl)
//  - straw: 2 đống rơm VÀNG kim (sphere) kế nhau
//  - line: 2 cột + 3 áo màu sắc (+1 ga giường trắng) phơi ngang đường
//  - stall: sạp chăn — bàn gỗ + chăn màu sáng
// Instance: foam 3C, straw 2S, line 2C+4B, stall 2B (ngân sách CAPC/B/S còn dư).
const FOAM_COL = [0xf7f4ea, 0xece7d6, 0xf7f4ea];
function placeObs(st, o, fresh) {
  const p = pointAt(st, o.s);
  const lx = Math.cos(p.h), lz = -Math.sin(p.h); // left normal
  const cx = p.x + lx * o.lat, cz = p.z + lz * o.lat;
  const gy = groundAt(st, cx, cz);
  o.x = cx; o.z = cz; o.gy = gy; o.ry = p.h;
  if (o.kind === 'foam') {
    // 3 thúng trắng xếp chồng, cái dưới to nhất
    o.i0 = st.nC++; o.i1 = st.nC++; o.i2 = st.nC++;
    putI(st, st.iC, o.i0, cx, gy + 0.19, cz, 1.25, 0.38, 1.25, 0, o.ry, 0, FOAM_COL[0]);
    putI(st, st.iC, o.i1, cx, gy + 0.55, cz, 1.05, 0.36, 1.05, 0, o.ry + 0.4, 0, FOAM_COL[1]);
    putI(st, st.iC, o.i2, cx, gy + 0.89, cz, 0.85, 0.34, 0.85, 0, o.ry + 0.8, 0, FOAM_COL[2]);
  } else if (o.kind === 'straw') {
    // 2 đống rơm vàng: một to một nhỏ kế nhau
    o.i0 = st.nS++; o.i1 = st.nS++; o.i2 = -1;
    o.scol = 0xd8ad45;
    putI(st, st.iS, o.i0, cx - lx * 0.55, gy + 0.72, cz - lz * 0.55, 1.8, 1.5, 1.65, 0, o.ry, 0, o.scol);
    putI(st, st.iS, o.i1, cx + lx * 0.85, gy + 0.48, cz + lz * 0.85, 1.25, 1.0, 1.15, 0, o.ry + 0.7, 0, 0xc79a3a);
  } else if (o.kind === 'line') {
    // dây phơi ngang đường: 2 cột xám + 3 áo màu + 1 ga trắng, mắc ở ~1.05 m
    o.i0 = st.nC++; o.i1 = st.nC++;
    putI(st, st.iC, o.i0, cx - 2.1 * lx, gy + 0.85, cz - 2.1 * lz, 0.1, 1.7, 0.1, 0, 0, 0, 0x9aa0a8);
    putI(st, st.iC, o.i1, cx + 2.1 * lx, gy + 0.85, cz + 2.1 * lz, 0.1, 1.7, 0.1, 0, 0, 0, 0x9aa0a8);
    o.i2 = st.nB++; o.i3 = st.nB++; o.i4 = st.nB++; o.i5 = st.nB++;
    o.ccol = [];
    const offs = [-1.4, -0.45, 0.55, 1.5];
    for (let k = 0; k < 4; k++) {
      const isSheet = k === 3;
      const col = isSheet ? 0xf5f0e0 : SHIRT_COL[(rndOf(st) * SHIRT_COL.length) | 0];
      o.ccol.push(col);
      const sx = isSheet ? 1.0 : 0.55, sy = isSheet ? 0.95 : 0.68;
      putI(st, st.iB, o.i2 + k, cx + lx * offs[k], gy + (isSheet ? 0.95 : 1.08), cz + lz * offs[k],
        sx, sy, 0.07, 0, p.h, 0, col);
    }
  } else {
    // sạp chăn: bàn gỗ + tấm chăn nhiều màu sáng
    o.i0 = st.nB++; o.i1 = st.nB++; o.i2 = -1;
    o.bcol = CLUTCH_COL[(rndOf(st) * 4) | 0];
    putI(st, st.iB, o.i0, cx, gy + 0.38, cz, 1.7, 0.75, 0.9, 0, o.ry, 0, 0x8a6a43);
    putI(st, st.iB, o.i1, cx, gy + 0.95, cz, 1.5, 0.42, 0.8, 0, o.ry, 0, o.bcol);
  }
}
function recycleObs(st, o) {
  // Nối tiếp phía trước trường bằng con trỏ recS — giữ đúng khoảng 24-30 m để
  // cửa sổ 60 m luôn có >=2 vật và không bao giờ có "hole" dài.
  st.recS += SP_MIN + rndOf(st) * (SP_MAX - SP_MIN);
  o.s = st.recS;
  o.lat = o.kind === 'line' ? 0 : (rndOf(st) * 2 - 1) * 1.5;
  o.hit = 0; o.fall = 0; o.slot = -1;
  placeObs(st, o, true);
}
// Pool mảnh văng (6 slot box, dùng vòng) — mỗi lần tông cho 2 mảnh bay tóe ra,
// 0.5 s rồi ẩn. Tránh cấp phát instance mới mỗi hit cho vỡ ngân sách CAPB.
function debrisIdx(st) {
  if (!st.dB) {
    st.dB = [];
    for (let i = 0; i < 6; i++) st.dB.push(st.nB++);
    st.dNext = 0;
  }
  const a = st.dB[st.dNext % 6], b = st.dB[(st.dNext + 1) % 6];
  st.dNext += 2;
  return [a, b];
}
const DEBRIS_COL = { foam: 0xf7f4ea, straw: 0xd8ad45, line: -1, stall: -2 };
// Va vào vật mềm: chậm lại một khoảng (notch), đồ dính lên xe/người, mảnh
// văng tóe ra + xe giật (jolt) cho cảm giác "thấm".
function hitObs(st, K, o) {
  const pack = st.pack;
  o.hit = 1; o.fall = 0.45;
  st.hits++;
  st.jolt = 0.35; // giật trên đồng hồ + lái loạng choạng (xem driveAuto)
  st.spd = Math.max(0, st.spd - pack.notch);
  if (K.ctx.audio && K.ctx.audio.impact) K.ctx.audio.impact('soft', 3);
  if (!st.seen[o.kind]) {
    st.seen[o.kind] = 1;
    const t = HIT_TOAST[o.kind];
    K.toast(t.vi, t.en, '#ffd166');
  }
  // mảnh văng tóe 2 bên
  const [d0, d1] = debrisIdx(st);
  o.d0 = d0; o.d1 = d1; o.dt = 0.5;
  o.dcol = DEBRIS_COL[o.kind] === -1
    ? SHIRT_COL[(rndOf(st) * SHIRT_COL.length) | 0]
    : DEBRIS_COL[o.kind] === -2 ? (o.bcol || 0xc77dff) : DEBRIS_COL[o.kind];
  fillDecor(st, o.kind);
  if (!st.sheetArmed && st.spd <= 0.5 * pack.spdMax) st.sheetArmed = 1;
}
function tickObs(st, K, h) {
  for (const o of st.obs) {
    // mảnh văng tóe ra (0.5 s) — chạy song song với anim tum
    if (o.dt > 0) {
      o.dt -= h;
      const p = clamp(1 - o.dt / 0.5, 0, 1);
      const up = Math.sin(p * Math.PI) * 1.1;
      const k = 1 - p * 0.6;
      const lx = Math.cos(o.ry), lz = -Math.sin(o.ry);
      putI(st, st.iB, o.d0, o.x - lx * (0.5 + p * 1.6), o.gy + 0.6 + up, o.z - lz * (0.5 + p * 1.6),
        0.5 * k, 0.5 * k, 0.5 * k, p * 3, o.ry + p * 4, 0, o.dcol);
      putI(st, st.iB, o.d1, o.x + lx * (0.5 + p * 1.9), o.gy + 0.5 + up * 0.8, o.z + lz * (0.5 + p * 1.9),
        0.42 * k, 0.42 * k, 0.42 * k, p * 4, o.ry - p * 3, 0, o.dcol);
      if (o.dt <= 0) { hideI(st, st.iB, o.d0); hideI(st, st.iB, o.d1); o.d0 = -1; o.d1 = -1; }
    }
    if (o.hit && o.fall > 0) {
      // anim tum: cả cụm đồ bay vòng lên rồi biến mất, đồ đã bay lên người
      o.fall -= h;
      const p = clamp(1 - o.fall / 0.45, 0, 1);
      const up = Math.sin(p * Math.PI) * 0.7;
      const k = 1 - p * 0.7;
      const rr = o.ry + p * 6;
      const lx = Math.cos(o.ry), lz = -Math.sin(o.ry);
      if (o.kind === 'foam') {
        // 3 thúng: cái giữa/vuốt bay xa nhất
        putI(st, st.iC, o.i0, o.x, o.gy + 0.19 + up * 0.5, o.z, 1.25 * k, 0.38 * k, 1.25 * k, rr * 0.3, rr * 0.5, p * 2, FOAM_COL[0]);
        putI(st, st.iC, o.i1, o.x - lx * p * 1.4, o.gy + 0.55 + up, o.z - lz * p * 1.4, 1.05 * k, 0.36 * k, 1.05 * k, rr * 0.6, rr, p * 4, FOAM_COL[1]);
        putI(st, st.iC, o.i2, o.x + lx * p * 1.8, o.gy + 0.89 + up * 1.3, o.z + lz * p * 1.8, 0.85 * k, 0.34 * k, 0.85 * k, rr, rr * 1.3, p * 6, FOAM_COL[2]);
      } else if (o.kind === 'straw') {
        putI(st, st.iS, o.i0, o.x - lx * (0.55 + p * 1.2), o.gy + 0.5 + up, o.z - lz * (0.55 + p * 1.2), 1.7 * k, 1.05 * k, 1.45 * k, rr * 0.4, rr, p * 3, o.scol || 0xe9c445);
        putI(st, st.iS, o.i1, o.x + lx * (0.85 + p * 1.5), o.gy + 0.34 + up * 1.2, o.z + lz * (0.85 + p * 1.5), 1.15 * k, 0.72 * k, 1.0 * k, rr * 0.5, rr * 1.2, p * 5, 0xd9b44a);
      } else if (o.kind === 'line') {
        // cột đổ ra 2 bên, áo + ga bay tung lên rồi quấn lên người
        putI(st, st.iC, o.i0, o.x - lx * 2.1, o.gy + 0.85 * k, o.z - lz * 2.1, 0.1, 1.7 * k, 0.1, 0, 0, p * 5, 0x9aa0a8);
        putI(st, st.iC, o.i1, o.x + lx * 2.1, o.gy + 0.85 * k, o.z + lz * 2.1, 0.1, 1.7 * k, 0.1, 0, 0, -p * 5, 0x9aa0a8);
        const offs = [-1.4, -0.45, 0.55, 1.5];
        for (let kk = 0; kk < 4; kk++) {
          const isSheet = kk === 3;
          const sx = isSheet ? 1.0 : 0.55, sy = isSheet ? 0.95 : 0.68;
          putI(st, st.iB, o.i2 + kk,
            o.x + lx * (offs[kk] * (1 + p)), o.gy + (isSheet ? 0.95 : 1.08) + up * (1 + kk * 0.2), o.z + lz * (offs[kk] * (1 + p)),
            sx * k, sy * k, 0.07, p * (3 + kk), o.ry + p * kk, p * 2, o.ccol ? o.ccol[kk] : 0xf5f0e0);
        }
      } else { // stall
        putI(st, st.iB, o.i0, o.x, o.gy + 0.38 + up * 0.4, o.z, 1.7 * k, 0.75 * k, 0.9 * k, rr * 0.2, rr, 0, 0x8a6a43);
        putI(st, st.iB, o.i1, o.x, o.gy + 0.95 + up, o.z, 1.5 * k, 0.42 * k, 0.8 * k, rr * 0.3, rr, p * 3, o.bcol);
      }
      if (o.fall <= 0) {
        if (o.kind === 'foam') { hideI(st, st.iC, o.i0); hideI(st, st.iC, o.i1); hideI(st, st.iC, o.i2); }
        else if (o.kind === 'straw') { hideI(st, st.iS, o.i0); hideI(st, st.iS, o.i1); }
        else if (o.kind === 'line') { hideI(st, st.iC, o.i0); hideI(st, st.iC, o.i1); for (let kk = 0; kk < 4; kk++) hideI(st, st.iB, o.i2 + kk); }
        else { hideI(st, st.iB, o.i0); hideI(st, st.iB, o.i1); }
        o.hit = 2; // đã xong — recycle sau khi đi qua
      }
      continue;
    }
    // chưa tông: kiểm tra va chạm; xa sau lưng 45 m: recycle, trường vô hạn
    if (!o.hit) {
      const ds = o.s - st.s;
      if (ds > -5 && ds < 6) {
        const de = Math.abs(st.e - o.lat);
        if (de < o.r + 0.7) hitObs(st, K, o);
      } else if (st.s - o.s > 45) {
        recycleObs(st, o);
      }
    } else if (o.hit === 2 && st.s - o.s > 45) {
      recycleObs(st, o); // tông xong bỏ xa — cũng recycle
    }
  }
}
// Đĩa phanh RƠI: văng khỏi xe, nảy trên mặt đường (rơi theo trọng lực + rebound),
// lăn lùi lại sau xe và dừng hẳn. Máy quay liếc theo nó GLANCE_SEC giây rồi về
// sau lưng xe (ctx.freeCam — xem tick). Không còn chữ vàng khổng lồ: lời Minh
// đi qua hộp thoại thường có tên người nói (mở sau khi hết liếc — xem tick).
function brakeFall(st, K, sFall) {
  const p = pointAt(st, sFall - 2);
  const lx = Math.cos(p.h), lz = -Math.sin(p.h);
  st.brk = {
    s: sFall - 2, lat: (rndOf(st) * 2 - 1) * 1.2,
    v: st.real * 0.55 + 2.5, spin: 0,
    y: 0.9, vy: 1.6, rest: 0,          // rơi từ trục bánh sau, nảy 1-2 cái
    idx: st.nC++, x: p.x + lx * 1.2, z: p.z + lz * 1.2,
  };
  if (K.ctx.audio && K.ctx.audio.impact) K.ctx.audio.impact('wall', 8);
  // chữ nhỏ trên HUD (không che màn hình) — chi tiết trong lời Minh ở hộp thoại
  K.toast('Keng! Cái đĩa phanh văng mất rồi!', 'Clang! The brake disc just flew off!', '#ff8a7a');
  K.toast('Mất phanh rồi! Tông vào thúng xốp, đống rơm, quần áo để chậm lại.',
    'Brakes are gone! Hit the foam tubs, straw piles and laundry to slow down.', '#ff8a7a');
  K.setBeacon([]);
  st.glance = GLANCE_SEC;   // máy quay liếc theo phanh (tick xử lý freeCam)
  st.brkTalk = 1;           // mở hộp thoại lời Minh khi hết liếc
}
function tickBrake(st, h) {
  const b = st.brk;
  if (!b) return;
  if (!b.rest) {
    // rơi + nảy: trọng lực 9.8, chạm đất thì rebound 0.45 (2-3 cái là nằm)
    b.vy -= 9.8 * h;
    b.y += b.vy * h;
    if (b.y <= 0) {
      b.y = 0;
      if (b.vy < -1.2) { b.vy = -b.vy * 0.45; b.spin += 3; } // còn năng lượng: nảy tiếp
      else { b.vy = 0; b.rest = 1; }                          // hết năng lượng: nằm im
    }
    b.v = Math.max(0, b.v - 2.2 * h);
    b.s -= b.v * h; // lăn/trượt lùi về sau
    b.spin += (b.rest ? 0 : b.v * h * 2.5 + h * 4);
  }
  const p = pointAt(st, b.s);
  const lx = Math.cos(p.h), lz = -Math.sin(p.h);
  const bx = p.x + lx * b.lat, bz = p.z + lz * b.lat;
  const gy = groundAt(st, bx, bz);
  b.x = bx; b.z = bz; b.gy = gy; // để camera liếc theo
  const tilt = b.rest ? 0.12 : Math.sin(b.spin) * 0.5;
  putI(st, st.iC, b.idx, bx, gy + 0.07 + b.y, bz, 0.5, 0.09, 0.5,
    tilt, p.h + b.spin * 0.5, tilt * 0.7, 0xb8bec8);
}
// ------------------------------------------------------------------ tường hồ
// Wall mềm (soft collider, cao 1.3m > 0.95m => chặn thật) dọc mép hồ bên trong
// path — không bao giờ rơi tõm xuống Hồ Tây. Chỉ collider, không visual.
function buildWalls(K, st, s0) {
  st.cols = [];
  const city = K.ctx && K.ctx.city;
  if (!city || !city.colliders || !city.colliders.add) return;
  const sEnd = Math.min(st.plen - 10, s0 + 1400);
  for (let s = s0 - 10; s < sEnd; s += 11) {
    const p = pointAt(st, s);
    let dx = st.center.x - p.x, dz = st.center.z - p.z;
    const l = Math.hypot(dx, dz) || 1;
    const wx = p.x + (dx / l) * 4.5, wz = p.z + (dz / l) * 4.5;
    const gy = groundAt(st, wx, wz);
    const it = city.colliders.add(
      { x: wx - 1.5, y: gy, z: wz - 1.5 },
      { x: wx + 1.5, y: gy + 1.3, z: wz + 1.5 });
    if (it) { it.soft = true; st.cols.push(it); }
  }
}
function killWalls(st) {
  const city = st._K && st._K.ctx && st._K.ctx.city;
  if (!city || !city.colliders || !city.colliders.remove) return;
  for (const it of st.cols || []) city.colliders.remove(it);
  st.cols = [];
}

// ------------------------------------------------------------------ đồ dính xe
// Mỗi lần tông một loại đồ, món đó "dính" lên một trong 12 chỗ (8 trên xe,
// 4 trên người Minh — xem SLOTS) và đung đưa theo gió tới hết nhiệm vụ.
// Áo/quần/ga (line, stall) ưu tiên slot trên NGƯỜI lái cho đúng chuyện cười
// cuối; xốp/rơm (foam, straw) ưu tiên slot trên xe. Instance chung field —
// 0 draw call mới.
const DECOR_DEF = {
  foam: { m: 'C', sx: 0.5, sy: 0.4, sz: 0.5, col: 0xf2eee2 },
  straw: { m: 'S', sx: 0.7, sy: 0.6, sz: 0.65, col: 0xd8ad45 },
  line: { m: 'B', sx: 0.46, sy: 0.6, sz: 0.07, col: -1 },     // màu áo random
  stall: { m: 'B', sx: 0.7, sy: 0.35, sz: 0.5, col: -2 },      // màu chăn random
};
function fillDecor(st, kind) {
  if (!st.decor || st.decor.length >= SLOTS.length) return;
  const rider = kind === 'line' || kind === 'stall'; // đồ mặc lên người trước
  let slot = -1;
  for (let pass = 0; pass < 2 && slot < 0; pass++) {
    for (let i = 0; i < SLOTS.length; i++) {
      const idx = rider ? (i + 8) % SLOTS.length : i; // rider: duyệt slot người trước
      if (st.slotUse[idx] < 0) { slot = idx; break; }
    }
  }
  if (slot < 0) return;
  st.slotUse[slot] = kind;
  const d = DECOR_DEF[kind];
  const col = d.col === -1 ? SHIRT_COL[(rndOf(st) * SHIRT_COL.length) | 0]
    : d.col === -2 ? CLUTCH_COL[(rndOf(st) * 4) | 0] : d.col;
  const mesh = d.m === 'C' ? st.iC : d.m === 'S' ? st.iS : st.iB;
  const idx = d.m === 'C' ? st.nC++ : d.m === 'S' ? st.nS++ : st.nB++;
  mesh.setColorAt(idx, SC.col.setHex(col) || SC.col);   // không tô thì đồ dính trắng toát
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  st.decor.push({ slot, m: d.m, idx, sx: d.sx, sy: d.sy, sz: d.sz, col, ph: rndOf(st) * TAU });
}
function decorTick(st) {
  if (!st.decor || !st.decor.length) return;
  const veh = st._veh;
  if (!veh || !veh.group) return;
  const s = veh.state;
  const ch = Math.cos(s.heading), sh = Math.sin(s.heading);
  const gy = s.y != null ? s.y : groundAt(st, s.x, s.z);
  for (const d of st.decor) {
    const sl = SLOTS[d.slot];
    const wx = s.x + sl[0] * ch + sl[2] * sh;
    const wz = s.z - sl[0] * sh + sl[2] * ch;
    const wob = Math.sin(st.t * 7 + d.ph) * 0.12;
    SC.eu.set(wob * 0.5, s.heading, wob);
    SC.qt.setFromEuler(SC.eu);
    SC.m4.compose(SC.v.set(wx, gy + sl[1], wz), SC.qt, SC.vs.set(d.sx, d.sy, d.sz));
    const mesh = d.m === 'C' ? st.iC : d.m === 'S' ? st.iS : st.iB;
    mesh.setMatrixAt(d.idx, SC.m4);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
// ------------------------------------------------------------------ LED 7 màu
// Gói "đẹp": rig LED 7 instance gắn vào xe, đổi màu nhịp 6.6Hz. Geometry dùng
// chung st.geoB (dispose 1 lần trong end), material riêng.
function buildLed(st, K, veh) {
  if (!veh || !veh.group || !K.THREE || st.led) return;
  st.ledMat = new K.THREE.MeshBasicMaterial({});
  st.ledMat.__ledExempt = true; // tự dispose trong ledKill — exempt audit smoke
  st.led = new K.THREE.InstancedMesh(st.geoB, st.ledMat, 7);
  st.led.frustumCulled = false;
  for (let i = 0; i < 7; i++) {
    SC.eu.set(0, 0, 0);
    SC.qt.setFromEuler(SC.eu);
    SC.m4.compose(SC.v.set(0, 0.24 + (i % 2) * 0.06, (i - 3) * 0.34),
      SC.qt, SC.vs.set(0.12, 0.06, 0.3));
    st.led.setMatrixAt(i, SC.m4);
    st.led.setColorAt(i, SC.col.setHex(LED7[i]));
  }
  st.led.instanceMatrix.needsUpdate = true;
  st.ledV = veh;
  veh.group.add(st.led);
}
function ledTick(st) {
  if (!st.led) return;
  const ph = Math.floor(st.t * 6.6) % 7;
  for (let i = 0; i < 7; i++) st.led.setColorAt(i, SC.col.setHex(LED7[(i + ph) % 7]));
  if (st.led.instanceColor) st.led.instanceColor.needsUpdate = true;
}
function ledKill(st) {
  if (!st.led) return;
  if (st.ledV && st.ledV.group) st.ledV.group.remove(st.led);
  st.led.dispose(); // chỉ gỡ instance buffer; geo chung dispose ở fieldKill
  if (st.ledMat) st.ledMat.dispose();
  st.led = null; st.ledMat = null; st.ledV = null;
}
// ------------------------------------------------------------------ xe NPC
// Xe chạy kinematic trên path (không gọi veh.update — xe không ai lái không
// được step bởi engine). Chỉ set state.x/z/heading/vx/vz + group position.
// Xe NPC chạy sát lề (|lat| >= 2.6) — tránh đè vào vật cản giữa
// đường (|lat| <= 1.5 + nửa thân xe ~0.9 => vẫn hở 0.2 m).
const NPC_DEFS = [
  { type: 'car', dir: 1, spd0: 6.2, spd1: 8.4, lat: -2.6 },
  { type: 'bus', dir: -1, spd0: 7.5, spd1: 10, lat: 2.9 },
  { type: 'car', dir: 1, spd0: 6.2, spd1: 8.4, lat: 2.6 },
];
function buildNpcs(st, K, s0) {
  st.npcs = [];
  const vt = K.ctx && K.ctx.vehicleTypes;
  if (!vt) return;
  for (let i = 0; i < NPC_DEFS.length; i++) {
    const d = NPC_DEFS[i];
    const fac = vt[d.type];
    if (!fac) continue;
    let veh = null;
    try { veh = fac({ x: 0, z: 0, heading: 0 }); } catch (e) { veh = null; }
    if (!veh) continue;
    // factory không tự add vào scene (xf trafmuon.js) — phải add, dispose() tự remove
    if (K.ctx && K.ctx.scene && !veh.group.parent) K.ctx.scene.add(veh.group);
    st.npcs.push({
      veh, type: d.type, dir: d.dir, lat: d.lat,
      spd: d.spd0 + rndOf(st) * (d.spd1 - d.spd0),
      s: avoidObs(st, s0 + 120 + i * 140), hurt: 0, hurtCd: 0,
      r: (veh.dims && veh.dims.r) || 0.6,
    });
  }
  for (const n of st.npcs) placeNpc(st, n);
}
function placeNpc(st, n) {
  const p = pointAt(st, ((n.s % st.plen) + st.plen) % st.plen);
  const lx = Math.cos(p.h), lz = -Math.sin(p.h);
  const x = p.x + lx * n.lat, z = p.z + lz * n.lat;
  const gy = groundAt(st, x, z);
  const hd = p.h + (n.dir < 0 ? Math.PI : 0);
  const s = n.veh.state;
  s.x = x; s.z = z; s.y = gy; s.heading = hd;
  s.speed = n.spd;
  s.vx = Math.sin(hd) * n.spd; s.vz = Math.cos(hd) * n.spd;
  s.occupied = false;
  const rr = n.r + 0.5;
  if (s.aabb) { s.aabb.minX = x - rr; s.aabb.maxX = x + rr; s.aabb.minZ = z - rr; s.aabb.maxZ = z + rr; }
  n.veh.group.position.set(x, gy, z);
  n.veh.group.rotation.y = hd;
  n.x = x; n.z = z;
}
function tickNpcs(st, K, h) {
  for (const n of st.npcs) {
    n.hurt = Math.max(0, n.hurt - h);
    n.hurtCd = Math.max(0, n.hurtCd - h);
    n.s += n.spd * n.dir * h;
    // recycle: xa quá (trước/sau) => respawn phía trước, dày hơn sau sheet
    let rel = n.s - st.s;
    while (rel > st.plen / 2) rel -= st.plen;
    while (rel < -st.plen / 2) rel += st.plen;
    const gap = st.dense ? 70 + rndOf(st) * 80 : 130 + rndOf(st) * 150;
    if (rel > gap || rel < -60) n.s = avoidObs(st, st.s + gap + rndOf(st) * 40);
    placeNpc(st, n);
    // chạm xe: mất tim (applyImpact vẫn shake/âm thanh — đã chặn máu ở protect)
    const dx = st.x - n.x, dz = st.z - n.z;
    const rr = st.pR + n.r + 0.9;
    if (dx * dx + dz * dz < rr * rr && !n.hurt && n.hurtCd <= 0 && st.phase !== 'lost') {
      n.hurt = 1.6; n.hurtCd = 2.2;
      st.hearts--;
      if (n.veh.honk) { try { n.veh.honk(); } catch (e) { /* headless */ } }
      K.toast('Rủi rồi! Va phải xe — còn ' + st.hearts + ' tim.',
        'Ouch! Hit a vehicle — ' + st.hearts + ' heart(s) left.', '#ff8a7a');
      if (st.hearts <= 0) phaseLost(st, K);
    }
  }
}
// ------------------------------------------------------------------ người đi đường
// 3 người: 2 đi ven đường, 1 băng qua đường. Trong dodgeR của gói, họ nhảy
// tránh + hú một câu ngắn (cooldown chung). Chạm = mất tim, ngã, tự dậy.
const PED_WHOS = ['Bà Tư', 'Anh shipper', 'Cô bán hàng'];
function buildPeds(st, K, s0) {
  st.peds = [];
  for (let i = 0; i < 3; i++) {
    let g = null;
    try { g = K.makeNpc(SHIRT_COL[(i + 1) % SHIRT_COL.length], i === 1, PED_WHOS[i]); } catch (e) { g = null; }
    if (!g) continue;
    const p = {
      g, who: PED_WHOS[i],
      s: avoidObs(st, s0 + 70 + i * 130 + rndOf(st) * 60),
      lat: (i % 2 ? 1 : -1) * (4.0 + rndOf(st) * 0.6),
      baseLat: 0, ph: rndOf(st) * TAU,
      cross: i === 2, hop: 0, down: 0,
    };
    p.baseLat = p.lat;
    K.addProp(g, 0, 0); // khung dispose khi nhiệm vụ kết thúc
    placePed(st, p);
    st.peds.push(p);
  }
}
function placePed(st, p) {
  const pth = pointAt(st, ((p.s % st.plen) + st.plen) % st.plen);
  let lat = p.lat;
  if (p.cross) lat = Math.sin(st.t * 0.35 + p.ph) * 3.2;
  else lat += Math.sin(st.t * 0.5 + p.ph) * 0.5;
  const lx = Math.cos(pth.h), lz = -Math.sin(pth.h);
  const x = pth.x + lx * lat, z = pth.z + lz * lat;
  p.g.position.set(x, groundAt(st, x, z), z);
  p.g.rotation.y = pth.h + (p.cross ? Math.PI / 2 : 0);
  p.g.rotation.z = p.down > 0 ? 1.45 : 0;
  p.x = x; p.z = z;
}
function tickPeds(st, K, h) {
  const dodgeR = st.pack ? st.pack.dodgeR : 8;
  st.shoutCd = Math.max(0, (st.shoutCd || 0) - h);
  for (const p of st.peds) {
    p.down = Math.max(0, p.down - h);
    if (p.cross) { /* băng qua: lat dao động, s cố định */ }
    else p.s += 1.1 * h; // đi bộ chậm theo đường
    let rel = p.s - st.s;
    if (st.s - p.s > 60 || rel < -st.plen / 2) { p.s = avoidObs(st, st.s + 120 + rndOf(st) * 140); p.hop = 0; }
    // né khi xe không phanh lao tới
    const ds = p.s - st.s;
    if (ds > 0 && ds < dodgeR + 30 && p.down <= 0) {
      const away = p.lat >= st.e ? 1 : -1;
      if (ds < dodgeR) {
        p.hop = Math.min(1, p.hop + 3 * h);
        p.lat = clamp(p.lat + away * 2.2 * h * (1 + p.hop), -5.2, 5.2);
        if (st.shoutCd <= 0) {
          st.shoutCd = 2.5;
          const q = SHOUTS[(rndOf(st) * SHOUTS.length) | 0];
          K.toast(q.vi, q.en, '#ffd166');
        }
      }
    } else {
      p.hop = 0;
      p.lat += (p.baseLat - p.lat) * Math.min(1, h * 0.8); // về vị trí cũ
    }
    placePed(st, p);
    // chạm người: mất tim, ngã 2s rồi tự dậy
    if (p.down <= 0 && st.phase !== 'lost') {
      const dx = st.x - p.x, dz = st.z - p.z;
      if (dx * dx + dz * dz < 1.0) {
        p.down = 2.0;
        st.hearts--;
        placePed(st, p);
        K.toast('Ai vậy!! Va phải người — còn ' + st.hearts + ' tim.',
          'Ouch! Hit somebody — ' + st.hearts + ' heart(s) left.', '#ff8a7a');
        if (st.hearts <= 0) phaseLost(st, K);
      }
    }
  }
}

// ------------------------------------------------------------------ ga giường
// Giữa game: khi tốc độ xuống nửa bar, một tấm ga giường "mắc" một góc màn
// hình 4 giây — bấm Space liên tục (>=5 lần) để giật ra. Giật được: sạch sẽ;
// không đủ: ga giường dính luôn (co lại góc màn) + đoạn sau giao thông dày hơn.
let sheetEl = null, sheetStyle = null;
function sheetShow() {
  if (typeof document === 'undefined' || !document.body) return;
  if (!sheetStyle) {
    sheetStyle = document.createElement('style');
    sheetStyle.textContent =
      '#troSheet{position:fixed;left:50%;bottom:5vh;transform:translateX(-50%);z-index:70;' +
      'width:min(430px,72vw);padding:13px 18px;border-radius:14px;background:#f2ead8;' +
      'box-shadow:0 6px 24px rgba(0,0,0,.45);text-align:center;font:600 15px system-ui,sans-serif;' +
      'color:#4a3a22;animation:troFlap .16s infinite alternate;pointer-events:none}' +
      '@keyframes troFlap{from{transform:translateX(-50%) rotate(-1.6deg)}to{transform:translateX(-50%) rotate(1.6deg)}}';
    document.head.appendChild(sheetStyle);
  }
  sheetEl = document.createElement('div');
  sheetEl.id = 'troSheet';
  sheetEl.textContent = 'Tấm ga giường mắc vào mặt! Bấm SPACE liên tục để giật ra!';
  document.body.appendChild(sheetEl);
}
function sheetKill() {
  if (sheetEl && sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl);
  sheetEl = null;
}
function sheetClick(K) {
  if (K.ctx.audio && K.ctx.audio.impact) {
    try { K.ctx.audio.impact('wall', 2.6); } catch (e) { /* headless */ }
  }
}
function sheetBegin(st, K) {
  st.phase = 'sheet';
  st.sheetT = 4.0; st.sheetHits = 0;
  sheetShow();
  K.toast('Tấm ga giường bay vào mặt! Giật bằng SPACE!',
    'A bedsheet caught your face! Mash SPACE to tear it off!', '#c77dff');
}
function sheetTick(st, K, h) {
  st.sheetT -= h;
  if (st.sheetT > 0) return;
  st.sheetDone = 1;
  st.dense = 1; // đoạn sau: xe dày hơn
  if (st.sheetHits >= 5) {
    sheetKill();
    // (bỏ chữ vàng khổng lồ — chỉ còn toast nhỏ + đồ trên người Minh)
    K.toast('Giật được tấm ga giường rồi! Nhưng đường phía trước vắng được bao lâu nhỉ...',
      'Sheet torn off! But how long is the clear road ahead...', '#8aff6a');
  } else {
    if (sheetEl) {
      sheetEl.style.animation = 'none';
      sheetEl.style.transform = 'translateX(-50%) scale(.55)';
      sheetEl.style.opacity = '.85';
      sheetEl.textContent = 'Ga giường dính luôn rồi... hết giật rồi.';
    }
    K.toast('Giật không kịp — ga giường dính cứng luôn, mặc luôn vậy!',
      "Too slow — the bedsheet is stuck on. You're wearing it now!", '#ff8a7a');
  }
  st.phase = 'auto';
}
// ------------------------------------------------------------------ thắng: Thợ Cường
// Cảnh thắng: Thợ Cường cầm cái phanh chạy lại. Gắn THẲNG vào scene (không
// addProp — cleanupMission dispose prop trước khi mở thoại), _hero module-level,
// dispose ở init kế hoặc end() khi không thắng.
function heroKill() {
  if (!_hero) return;
  if (_hero.parent) _hero.parent.remove(_hero);
  if (_hero._geo) _hero._geo.dispose();
  if (_hero._mat) _hero._mat.dispose();
  _hero = null;
}
function heroMake(st, K) {
  const T = K.THREE;
  const g = new T.Group();
  let p = null;
  try { p = K.realPerson && K.realPerson(0x2f6fb3, 'Thợ Cường'); } catch (e) { p = null; }
  if (!p) { try { p = K.makeNpc(0x2f6fb3, false, 'Thợ Cường'); } catch (e) { p = null; } }
  if (p) { p.position.set(0, 0, 0); g.add(p); }
  const geo = new T.CylinderGeometry(0.22, 0.22, 0.05, 12);
  const mat = new T.MeshLambertMaterial({ color: 0x9aa0a8 });
  geo.__ledExempt = mat.__ledExempt = true; // heroKill dispose — exempt audit smoke
  const disc = new T.Mesh(geo, mat);
  disc.position.set(0.35, 1.0, 0.2);
  disc.rotation.z = 0.4;
  g.add(disc);
  g._geo = geo; g._mat = mat;
  if (K.ctx.scene) K.ctx.scene.add(g);
  _hero = g;
  return g;
}
// ------------------------------------------------------------------ tiệm độ xe
// Bàn máy + hộp đồ + 2 xe chờ — replica đạo vụ tiệm cũ (frame dispose khi hết).
function makeGarageProps(K, spot) {
  const T = K.THREE;
  const colors = (K.KIT && K.KIT.scooter && K.KIT.scooter.length) ? K.KIT.scooter : [0x3a7bd5, 0xd53a3a];
  const bench = new T.Group();
  const top = new T.Mesh(new T.BoxGeometry(2.4, 0.12, 1.0), new T.MeshLambertMaterial({ color: 0x8a6a4a }));
  top.position.y = 0.86;
  const legM = new T.MeshLambertMaterial({ color: 0x4a4f5a });
  const l1 = new T.Mesh(new T.BoxGeometry(0.12, 0.8, 0.12), legM);
  l1.position.set(-1.05, 0.4, 0);
  const l2 = new T.Mesh(new T.BoxGeometry(0.12, 0.8, 0.12), new T.MeshLambertMaterial({ color: 0x4a4f5a }));
  l2.position.set(1.05, 0.4, 0);
  const toolbox = new T.Mesh(new T.BoxGeometry(0.5, 0.28, 0.3), new T.MeshLambertMaterial({ color: 0xc94a3e }));
  toolbox.position.set(0.7, 1.06, 0.1);
  bench.add(top, l1, l2, toolbox);
  K.addProp(bench, (spot.x || 0) + 3.2, (spot.z || 0) + 2.2);
  for (let i = 0; i < 2; i++) {
    const p = K.makeParkedScooter(colors[(i + 3) % colors.length]);
    K.addProp(p, (spot.x || 0) - 2.4 - i * 2.6, (spot.z || 0) + 1.4 + i * 1.1);
  }
}
// ------------------------------------------------------------------ lái tự động
// Xe tự chạy theo path: ga/phanh bám st.spd (mục tiêu), steer = tay người chơi
// (ctx.input.left/right) + trợ lái nhẹ theo cong đường và liệng ngang.
function driveAuto(st, K, h) {
  const veh = st._veh;
  if (!veh) return;
  const s = veh.state;
  const ap = K.ctx.player && K.ctx.player.autopilot;
  const p = pointAt(st, st.s);
  const err = wrapA(p.h - s.heading);
  const assist = clamp(err * 0.9 - st.e * 0.04, -0.45, 0.45);
  const inp = K.ctx.input || {};
  const steerIn = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  // giật sau khi tông: lái loạng choạng ~0.35 s cho "thấm" (jolt tự tắt)
  if (st.jolt > 0) st.jolt = Math.max(0, st.jolt - h * 1.0);
  const wob = st.jolt > 0 ? Math.sin(st.t * 55) * 0.35 * st.jolt : 0;
  const steer = clamp(steerIn + assist + wob, -1, 1);
  const nearStop = st.spd < 1.2;
  const throttle = !nearStop && st.real < st.spd - 0.2 ? 1 : 0;
  const brake = (st.real > st.spd + 1.2 || nearStop) && st.real > 0.05 ? 1 : 0;
  if (ap && ap.set) ap.set({ throttle, steer, brake });
  // kẹp cứng: không bao giờ chạy nhanh hơn mục tiêu quá 2.5 m/s
  if (st.real > st.spd + 2.5) {
    const k = (st.spd + 2.5) / Math.max(0.01, st.real);
    s.vx *= k; s.vz *= k; s.speed *= k;
  }
}
// Pinned against a wall / tree / parked car, or far off the road: the brakeless
// bike cannot reverse and the rider cannot get off, so the run had no way to end.
// The bang costs one notch of speed and the bike bounces back to mid-road.
function unstick(st, K, h) {
  const veh = st._veh;
  if (!veh || st.glance > 0) return;
  const pinned = st.real < 1 && st.spd > 1.2;
  st.pinT = pinned || Math.abs(st.e) > 16 ? (st.pinT || 0) + h : 0;
  if (st.pinT < 1) return;
  st.pinT = 0;
  st.spd = Math.max(0, st.spd - st.pack.notch);
  const p = pointAt(st, (st.s + 5) % st.plen), v = veh.state;
  v.x = p.x; v.z = p.z; v.heading = p.h;
  v.speed = Math.min(4, st.spd); v.vx = Math.sin(p.h) * v.speed; v.vz = Math.cos(p.h) * v.speed;
  st.jolt = 0.35;
  if (K.ctx.audio && K.ctx.audio.impact) K.ctx.audio.impact('wall', 5);
  K.toast('Đâm kẹt rồi! Xe bật ra đường, chạy chậm đi một chút.', 'Stuck! The bike bounced back onto the road, a bit slower.', '#ffd166');
}
// metres ridden from the shop along the ring; negative = the wrong way round
const rideD = (st) => (st.s > st.plen / 2 ? st.s - st.plen : st.s);
function driveStop(st, K, h) {
  const veh = st._veh;
  if (!veh) return;
  const ap = K.ctx.player && K.ctx.player.autopilot;
  if (ap && ap.set) ap.set({ throttle: 0, steer: 0, brake: 1 });
}
// Chặn mất máu không mong muốn: mission này KHÔNG có HP/wanted. _lastHurtT = t
// mỗi tick => applyImpact bỏ qua toàn bộ block máu+toast (vẫn shake/âm thanh);
// máu sàn 55; heat công an hu ngay.
function protect(st, K) {
  const cs = K.ctx.state;
  if (cs && typeof cs.t === 'number') cs._lastHurtT = cs.t;
  const ps = K.ctx.player && K.ctx.player.state;
  if (ps && typeof ps.health === 'number' && ps.health < 55) ps.health = 55;
  const pol = K.ctx.police;
  if (pol && pol.heat > 0 && pol.addHeat) { try { pol.addHeat(-0.9); } catch (e) { /* headless */ } }
}
// ------------------------------------------------------------------ hết tim
const FAINT_LINES = [{
  sp: '',
  vi: 'Xe tự chạy mất, Minh thì xuống xe giữa đường tự lúc nào. Thợ Cường: "Kệ nó, anh vác xe về."',
}];
function phaseLost(st, K) {
  if (st.phase === 'lost' || st.phase === 'lostDone') return;
  st.phase = 'lost';
  st.lostT = 0;
  st.spd = 0;
  // kéo một vật cản gần nhất ra trước mặt cho đúng kịch bản "dừng trong hàng chăn"
  let best = null, bd = Infinity;
  for (const o of st.obs || []) {
    if (o.hit) continue;
    const d = Math.abs(o.s - st.s);
    if (d < bd) { bd = d; best = o; }
  }
  if (best) {
    best.s = st.s + 16;
    best.lat = clamp(st.e, -2.5, 2.5);
    placeObs(st, best, true);
  }
}
// ------------------------------------------------------------------ phase chính
function pickPack(st, K, i) {
  if (st.phase !== 'choose') return;
  i = clamp(i | 0, 0, PACKS.length - 1);
  const pack = PACKS[i];
  st.pack = pack; st.packIdx = i;
  if (pack.notch == null) pack.notch = pack.spdMax / NOTCH_DIV;
  st.hearts = pack.hearts;
  st.spd = 0; st.real = 0;
  st.phase = 'ride';
  K.toast(PICK_VI[i], PICK_EN[i], '#ffd166');
}
function init(st, def, spot, K) {
  heroKill();
  scInit(K);
  st._K = K;
  st.t = 0;
  st.seed = (def.params && def.params.seed != null)
    ? (def.params.seed | 0) : ((Math.random() * 2147483647) | 0);
  st._s32 = st.seed;
  st.phase = 'choose';
  st.pack = null; st.packIdx = -1; st.hearts = 3;
  st.spd = 0; st.real = 0;
  st.s = 0; st.e = 0;
  st.x = spot.x || 0; st.z = spot.z || 0;
  st.pR = 0.6;
  st.hits = 0; st.seen = {};
  st.decor = []; st.slotUse = new Array(SLOTS.length).fill(-1);
  st.nagCd = 0; st.shoutCd = 0;
  st.sheetArmed = 0; st.sheetDone = 0; st.sheetT = 0; st.sheetHits = 0; st.dense = 0;
  st.lostT = 0; st.heroT = 0; st.hero = null; st._keepHero = 0;
  st._veh = null; st.brk = null;
  st.jolt = 0; st.pinT = 0; st.glance = 0; st.brkTalk = 0; st.dB = null; st.dNext = 0;
  st._K.ctx.freeCam = null;
  const anchor = { x: spot.x || 0, z: spot.z || 0 };
  buildPath(K, st, anchor);
  st.s0 = 0; st.sFall = 60;
  makeField(K, st);
  buildObs(K, st, anchor, 0);
  buildWalls(K, st, 0);
  buildNpcs(st, K, 0);
  buildPeds(st, K, 0);
  makeGarageProps(K, spot);
  const bp = pointAt(st, 70);
  K.setBeacon([{ x: bp.x, z: bp.z, color: (K.KIT && K.KIT.uiGold) || 0xffd166, h: 20 }]);
  K.talk([{ sp: 'Thợ Cường', vi: 'Thế chốt đi em! 500k, ba gói phanh mới — gói nào cũng kèm "ăn" cả.' }], {
    choices: CHOICES.map((c) => ({ vi: c })),
    onPick: (c, i) => { if (st.phase === 'choose') pickPack(st, K, i); },
    // headless: openTalk chỉ gọi after() — mặc định gói 1
    after: () => { if (st.phase === 'choose') pickPack(st, K, 0); },
  });
}
function tick(h, st, def, K) {
  if (!st || st.phase === 'idle' || st.phase === 'won' || st.phase === 'lostDone') return;
  // Nếu nhiệm vụ kết thúc/lui pha giữa lúc máy quay đang liếc theo phanh:
  // trả camera về ngay để không kẹt freeCam.
  if (st.glance > 0 && st.phase !== 'auto') { st.glance = 0; st.brkTalk = 0; K.ctx.freeCam = null; }
  // st.t do khung (story.js) công trước khi gọi tick — ở đây chỉ đọc, không cộng.
  if (st.t > 300) { st.phase = 'lostDone'; K.fail(null); return; } // watchdog
  protect(st, K);
  const veh = vehOf(K);
  st._veh = veh;
  const riding = ridingOf(K) && veh;
  if (veh) {
    st.real = veh.state.speed || 0;
    st.x = veh.state.x; st.z = veh.state.z;
    st.pR = (veh.dims && veh.dims.r) || 0.6;
    const pj = proj(st, st.x, st.z);
    st.s = pj.s; st.e = pj.e;
  } else {
    st.real = 0;
  }
  if (st.pack && st.pack.led && !st.led && veh) buildLed(st, K, veh);
  if (st.phase === 'choose') return;
  if (st.phase === 'ride') {
    if (!riding) {
      st.nagCd -= h;
      if (st.nagCd <= 0) {
        st.nagCd = 4;
        K.toast('Xe đây! Lên xe chạy theo cột cờ vàng ra đường lớn.',
          "The bike's here! Follow the gold flag out to the big road.", '#ffd166');
      }
      return;
    }
    st.nagCd = Math.max(0, st.nagCd - h);
    if ((rideD(st) < -25 || rideD(st) > st.sFall + 200) && !st.nagCd) {
      st.nagCd = 8;
      K.toast('Lạc đường rồi! Quay lại chỗ cột cờ vàng gần tiệm anh Cường.', 'Off course! Go back to the gold flag near the shop.', '#ffd166');
    }
    if (rideD(st) >= st.sFall && rideD(st) < st.sFall + 200) {
      st.spd = st.pack.start; // gói nhanh khởi động cao hơn
      brakeFall(st, K, st.sFall);
      st.phase = 'auto';
    }
    return;
  }
  if (st.phase === 'auto' || st.phase === 'sheet') {
    if (!riding) {
      // xuống xe giữa lúc mất phanh = ngất giữa đường
      st.lostT += h;
      if (st.lostT > 0.5) { st.phase = 'lostDone'; K.fail(FAINT_LINES); return; }
    }
    // thắng: thanh TỐC ĐỘ về 0 — kiểm tra TRƯỚC khi tự dâng tốc độ
    if (st.spd <= 0.03) { st.phase = 'stop'; st.heroT = 0; return; }
    // đường thông thì tốc độ tự dâng lại; sắp tông thì để đó. Cửa sổ chặn rộng
    // hơn khoảng cách vật tối đa (SP_MAX=30) => giữa 2 vật luôn "blocked",
    // tốc độ chỉ giảm khi tông (không dâng lên lại => dừng được thật).
    let blocked = false;
    for (const o of st.obs) {
      if (!o.hit && o.s > st.s + 2 && o.s < st.s + 36) { blocked = true; break; }
    }
    if (st.spd < CRAWL_SP) {
      // gần hết tốc độ: xe hết ga, tự lết dần về 0 (cắt đuôi chậm chán)
      st.spd = Math.max(0, st.spd - CRAWL_DRAG * h);
    } else if (!blocked) {
      st.spd = Math.min(st.pack.spdMax, st.spd + 0.88 * h);
    }
    driveAuto(st, K, h);
    unstick(st, K, h);
    tickObs(st, K, h);
    tickNpcs(st, K, h);
    tickPeds(st, K, h);
    tickBrake(st, h);
    decorTick(st);
    ledTick(st);
    // máy quay liếc theo cái phanh rơi ~1.15 s (freeCam), rồi về sau lưng xe
    // và mở hộp thoại lời Minh (hộp thoại thường, có tên người nói để phát tiếng)
    if (st.glance > 0) {
      st.glance -= h;
      const b = st.brk;
      if (b && b.x != null) {
        const pc = pointAt(st, b.s - 3.5); // camera sau lưng phanh, nhìn ra trước
        const clx = Math.cos(pc.h), clz = -Math.sin(pc.h);
        K.ctx.freeCam = {
          p: [pc.x + clx * 1.6, groundAt(st, pc.x, pc.z) + 1.7, pc.z + clz * 1.6],
          l: [b.x, (b.gy || 0) + 0.35 + (b.y || 0) * 0.5, b.z],
        };
      }
      if (st.glance <= 0) {
        K.ctx.freeCam = null; // về lại camera sau lưng xe (lerp mượt)
        if (st.brkTalk) {
          st.brkTalk = 0;
          K.talk([{ sp: 'Minh', vi: 'Ơ... cái gì vừa rơi đấy? ...PHANH!', en: 'Hey... what just fell off? ...THE BRAKE!' }]);
        }
      }
    }
    // giữa game: tấm ga giường — chỉ khi đường trước mặt vắng
    if (st.phase === 'auto' && st.glance <= 0 && st.sheetArmed && !st.sheetDone) {
      let clear = true;
      for (const o of st.obs) {
        if (!o.hit && o.s > st.s && o.s < st.s + 40) { clear = false; break; }
      }
      if (clear) {
        const half = st.plen / 2;
        for (const n of st.npcs) {
          let rel = n.s - st.s;
          if (rel > half) rel -= st.plen; else if (rel < -half) rel += st.plen;
          if (Math.abs(rel) < 30) { clear = false; break; }
        }
      }
      if (clear) sheetBegin(st, K);
    }
    if (st.phase === 'sheet') sheetTick(st, K, h);
    return;
  }
  if (st.phase === 'stop') {
    driveStop(st, K, h);
    tickBrake(st, h);
    decorTick(st);
    ledTick(st);
    if (!riding) { st.phase = 'lostDone'; K.fail(FAINT_LINES); return; }
    // Thợ Cường cầm phanh chạy lại chỗ Minh
    if (!st.hero) st.hero = heroMake(st, K);
    st.heroT += h;
    const k = clamp(st.heroT / 1.4, 0, 1);
    const hp = pointAt(st, st.s + 8 - 5 * k);
    st.hero.position.set(hp.x, groundAt(st, hp.x, hp.z), hp.z);
    st.hero.rotation.y = hp.h + Math.PI;
    if (k >= 1) {
      st.phase = 'won'; st._keepHero = 1;
      // thẻ Facebook có ẢNH thật: Minh đầy đồ dính (vẽ canvas — xem makePhoto)
      K.succeed(null, { photo: makePhoto(st) });
    }
    return;
  }
  if (st.phase === 'lost') {
    driveStop(st, K, h);
    st.lostT += h;
    if (st.real < 0.7 || st.lostT > 3) { st.phase = 'lostDone'; K.fail(null); }
    return;
  }
}
function hud(st, def, en) {
  if (!st) return { prog: '', bar: -1 };
  if (st.phase === 'choose') {
    return { prog: en ? 'Pick your 500k brake pack' : 'Chọn gói phanh 500k', bar: -1 };
  }
  if (st.phase === 'ride') {
    const left = Math.round(Math.abs(st.sFall - rideD(st)));
    return {
      prog: en ? 'To the big road — ' + left + ' m' : 'Leo ra đường lớn — còn ' + left + ' m',
      bar: clamp(rideD(st) / st.sFall, 0, 1),
    };
  }
  if (st.phase === 'auto' || st.phase === 'sheet') {
    const pk = st.pack || PACKS[0];
    let hs = '';
    for (let i = 0; i < pk.hearts; i++) hs += i < st.hearts ? '♥' : '♡';
    return {
      prog: hs + '  ' + (en ? 'Hit soft stuff until this bar is empty' : 'Tông đồ mềm cho thanh này về 0 là thắng'),
      bar: clamp(st.spd / pk.spdMax, 0, 1),
    };
  }
  if (st.phase === 'stop' || st.phase === 'won') return { prog: en ? 'Stopped!' : 'Dừng rồi!', bar: 0 };
  if (st.phase === 'lost') return { prog: en ? 'Out of hearts...' : 'Hết tim rồi...', bar: 0 };
  return { prog: '', bar: -1 };
}
function key(e, st, def, K) {
  if (!st) return false;
  const ph = st.phase;
  if (ph !== 'auto' && ph !== 'sheet' && ph !== 'stop' && ph !== 'lost') return false;
  if (e.code === 'Space') {
    if (ph === 'sheet') {
      st.sheetT -= 0.55;
      st.sheetHits++;
      sheetClick(K);
    } else if (K.ctx.audio && K.ctx.audio.impact) {
      // phanh không còn — Space chỉ có tiếng "cạch cạch"
      try { K.ctx.audio.impact('soft', 1.2); } catch (err) { /* headless */ }
    }
    return true;
  }
  if (e.code === 'KeyE') return true; // không xuống xe giữa lúc mất phanh
  return false; // tên lửa không bao giờ nuốt — lái đọc ctx.input.left/right
}
// ------------------------------------------------------------------ ảnh thẻ
// Vẽ thẳng lên canvas 480x360: Minh ngồi trên xe, người phủ đầy đồ dính —
// áo xanh, áo đỏ, ga giường trắng, quần xanh lá, bundle rơm vàng, thúng xốp
// trắng buộc sau lưng. Return dataURL JPEG cho thẻ Facebook (phay.js nhận
// string). Headless (không có document): return null — thẻ tự ẩn khung ảnh.
function makePhoto(st) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const cv = document.createElement('canvas');
    cv.width = 480; cv.height = 360;
    const g = cv.getContext('2d');
    if (!g) return null;
    // trời + nắng
    const sky = g.createLinearGradient(0, 0, 0, 240);
    sky.addColorStop(0, '#6db9e8'); sky.addColorStop(1, '#cfe9f7');
    g.fillStyle = sky; g.fillRect(0, 0, 480, 240);
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(414, 52, 26, 0, TAU); g.fill();
    // đường
    g.fillStyle = '#5a5a63'; g.fillRect(0, 240, 480, 120);
    g.strokeStyle = '#e8e4d8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 248); g.lineTo(480, 248); g.stroke();
    g.setLineDash([26, 20]); g.strokeStyle = '#d9d4c4';
    g.beginPath(); g.moveTo(0, 306); g.lineTo(480, 306); g.stroke();
    g.setLineDash([]);
    // vệt tốc độ phía sau
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(28 + i * 10, 262 + i * 22); g.lineTo(96 + i * 10, 262 + i * 22); g.stroke();
    }
    // xe: 2 bánh + thân + ghi đông
    const wheel = (x, y) => {
      g.fillStyle = '#1d1d22'; g.beginPath(); g.arc(x, y, 27, 0, TAU); g.fill();
      g.fillStyle = '#9aa0a8'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill();
    };
    wheel(152, 302); wheel(272, 302);
    g.fillStyle = '#d53a3a';
    g.beginPath();
    g.moveTo(138, 292); g.lineTo(168, 252); g.lineTo(238, 252); g.lineTo(284, 290);
    g.lineTo(276, 300); g.lineTo(150, 302); g.closePath(); g.fill();
    g.strokeStyle = '#22222a'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(244, 252); g.lineTo(258, 222); g.stroke(); // ghi đông
    g.beginPath(); g.moveTo(250, 220); g.lineTo(268, 226); g.stroke();
    g.fillStyle = '#33333b'; g.fillRect(158, 244, 40, 10); // yên
    // người lái: chân (quần xanh lá)
    g.fillStyle = '#4a7f4f';
    g.beginPath();
    g.moveTo(186, 240); g.lineTo(206, 240); g.lineTo(216, 292); g.lineTo(200, 296);
    g.closePath(); g.fill();
    // thân: tấm ga giường trắng phủ xuống
    g.fillStyle = '#f5f0e0';
    g.beginPath();
    g.moveTo(172, 190);
    g.quadraticCurveTo(160, 224, 166, 252);
    g.quadraticCurveTo(176, 262, 190, 254);
    g.quadraticCurveTo(204, 264, 218, 252);
    g.quadraticCurveTo(226, 220, 214, 190);
    g.closePath(); g.fill();
    g.strokeStyle = '#d9d2bc'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(172, 226); g.quadraticCurveTo(192, 236, 214, 226); g.stroke();
    // hai cái áo dính: xanh trước ngực, đỏ sau lưng
    g.fillStyle = '#4d9fff';
    g.save(); g.translate(204, 214); g.rotate(0.3); g.fillRect(-13, -16, 26, 32); g.restore();
    g.fillStyle = '#ff6b6b';
    g.save(); g.translate(170, 206); g.rotate(-0.25); g.fillRect(-12, -14, 24, 28); g.restore();
    // tay ra ghi đông
    g.strokeStyle = '#e8b48c'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(206, 200); g.lineTo(250, 222); g.stroke();
    // bundle rơm vàng trên vai + thúng xốp trắng buộc sau lưng
    g.fillStyle = '#e9c445';
    g.beginPath(); g.ellipse(168, 186, 15, 10, -0.4, 0, TAU); g.fill();
    g.fillStyle = '#f2eee2'; g.fillRect(146, 214, 24, 18);
    g.strokeStyle = '#b8b2a0'; g.lineWidth = 2; g.strokeRect(146, 214, 24, 18);
    // đầu + tóc + mặt hoảng
    g.fillStyle = '#e8b48c'; g.beginPath(); g.arc(206, 168, 17, 0, TAU); g.fill();
    g.fillStyle = '#33333b';
    g.beginPath(); g.arc(206, 162, 17, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    g.fillStyle = '#22222a';
    g.beginPath(); g.arc(212, 166, 2.2, 0, TAU); g.fill();
    g.beginPath(); g.arc(219, 167, 2.2, 0, TAU); g.fill();
    g.beginPath(); g.arc(215, 176, 3.4, 0, TAU); g.fill(); // miệng chữ O
    // giọt mồ hôi
    g.fillStyle = '#9ad7f5';
    g.beginPath(); g.ellipse(228, 156, 3, 5, 0.4, 0, TAU); g.fill();
    return cv.toDataURL('image/jpeg', 0.85);
  } catch (e) {
    return null; // lỗi canvas gì đó — thẻ hiện không ảnh, không sập nhiệm vụ
  }
}
function end(st, def, K) {
  if (!st) return;
  st.glance = 0; st.brkTalk = 0; st.jolt = 0; //camera liếc: trả về sau lưng xe
  if (K.ctx) K.ctx.freeCam = null;
  if (!st._keepHero) heroKill();
  st._keepHero = 0;
  st.hero = null;
  ledKill(st);
  const meshes = [st.iC, st.iB, st.iS];
  for (const m of meshes) {
    if (!m) continue;
    if (m.parent) m.parent.remove(m);
    try { m.dispose(); } catch (e) { /* guard */ }
  }
  st.iC = st.iB = st.iS = null;
  const geos = [st.geoC, st.geoB, st.geoS, st.matF];
  for (const g of geos) {
    if (g && g.dispose) { try { g.dispose(); } catch (e) { /* guard */ } }
  }
  st.geoC = st.geoB = st.geoS = st.matF = null;
  killWalls(st);
  for (const n of st.npcs || []) {
    if (n.veh && n.veh.dispose) { try { n.veh.dispose(); } catch (e) { /* guard */ } }
  }
  st.npcs = [];
  st.peds = [];   //ped đã addProp — clearProps dispose sau T.end
  st.obs = [];
  st.decor = [];
  st.slotUse = null;
  st.brk = null;
  sheetKill();
  const ap = K.ctx.player && K.ctx.player.autopilot;
  if (ap && ap.stop) ap.stop();
  st._veh = null;
  st._K = null;
  st.phase = 'idle';
}

export const MATPHANH = { init, tick, update: tick, hud, key, end };