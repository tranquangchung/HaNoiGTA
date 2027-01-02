import { chickenProp } from './tro_batga.js';
import { cam } from './cam_do.js';
// story_ch3.js — Chương 3: Tắc đường & người thương (nhiệm vụ 11–15).
// Nguồn kịch bản: KICH_BAN_50.md — tiêu đề/caption/bình luận/câu hài NGUYÊN VĂN;
// lời thoại còn thiếu tự viết ngắn, cùng giọng, không đưa người thật vào.
//
// File gần như tự chứa: chỉ mượn con gà của tro_batga.js — THREE/KIT/LAYOUT/clamp và mọi hàm khác nhận
// qua bộ đồ nghề K do khung đưa vào (xem CHUNG.md). Nhờ vậy file chạy được cả trong
// game lẫn smoke test (tools/story_ch3_smoke.mjs) với K giả.
//
// Giao ước: xuất đúng 3 tên CHAPTER, SPOTS, TYPES.
//   - type nhiệm vụ tiền tố `ch3_`, id `ch3m11`..`ch3m15`.
//   - def.reward do khung cộng một lần khi thắng lần đầu — chương không tự cộng.
//   - đạo cụ qua K.addProp được khung dọn khi nhiệm vụ kết (cleanupMission).
//
// Địa danh kịch bản không có trên bản đồ v1 → dùng khu thay thế (ghi trong báo cáo):
//   Kim Mã        → đại đường Ba Đình (vuông LAYOUT.baDinh)
//   Giảng Võ      → hàng đường ngang khu hiện đại (LAYOUT.modern, z = pois.modern.z)
//   Đại Cồ Việt   → hàng phố cổ j=1 (LAYOUT.oq, z = oq.z1 - oqStreet)
//   đường Thanh Niên → vòng hồ Tây (LAYOUT.tayLake)

import { rushHour } from './dong_xe.js';
import { rushHinh } from './hinh_ch3m11.js';

// mission 11: one bump too many, back to the start with the client still on the seat
function rushAgain(st, def, K) {
  K.talk([{ sp: 'Anh khách', vi: 'Quẹt bốn cái rồi em ơi! Quay lại, chạy cẩn thận cho anh!', en: 'Four bumps! Go back and ride carefully!' }], {
    after: () => {
      const ps = K.ctx.player && K.ctx.player.state; if (ps && ps.health < 70) ps.health = 70;
      st.mt = 0; st.quet = 0; st.impT = -99; st.panic = def.params.panic0; st.warn55 = st.warn85 = false;
      st.scrapeT = 0; st.kerbAt = -99;   // VIEC ch3m11 b1: nhịp nhắc vỉa hè reset theo lượt chạy lại
      const a = st.pick || st.start, h = Math.atan2(st.dest.x - st.start.x, st.dest.z - st.start.z), pl = K.ctx.player;
      if (pl && pl.teleport) { pl.teleport(st.start.x + Math.sin(h) * 14 - Math.cos(h) * 2, st.start.z + Math.cos(h) * 14 + Math.sin(h) * 2, h); if (pl.camera) { pl.camera.yaw = h; pl.camera.snap = true; } }
      else if (a) K.toast('Quay lại điểm xuất phát nhé!', 'Back to the start!', '#ffd166');
    },
  });
}
const TAU = Math.PI * 2;

// ---------------- helpers dùng chung ----------------

// km/h từ m/s, làm tròn — dùng cho HUD
const kmh = (v) => Math.round(v * 3.6);

// khoảng cách từ điểm tới đoạn thẳng (2D) — kiểm "lạc" của nhiệm vụ sương
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const qx = ax + dx * t, qz = az + dz * t;
  return Math.hypot(px - qx, pz - qz);
}

// VIEC ch3m11 b1/b7: hành lang tuyến xe — lòng đường các cạnh chính dọc start→dest, mỗi
// đoạn mang hệ trục CỦA CHÍNH NÓ (ax/az/ux/uz/len/hw) để phép kẹp đo ngang theo tim đường
// thật. Vỉa hè, bãi cỏ, phố nhánh không phải đường đi; rẽ khỏi tuyến bị giữ ở mép ngã tư.
// |null nếu thiếu dữ liệu đường (smoke test).
function rushCor(K, a, b) {
  const city = K.ctx.city, tr = K.ctx.traffic;
  const nodes = (city && city.roads && city.roads.nodes) || [];
  let edges = (tr && tr.dbgE) || null;
  if (!edges) edges = ((city && city.roads && city.roads.edges) || []).map((e) => {
    const A = nodes[e.a], B = nodes[e.b];
    if (!A || !B) return null;
    const dx = B.x - A.x, dz = B.z - A.z, len = Math.max(1e-3, Math.hypot(dx, dz));
    return { a: e.a, b: e.b, kind: e.kind, w: e.w || 7, ax: A.x, az: A.z, ux: dx / len, uz: dz / len, len, rail: !!e.rail };
  }).filter(Boolean);
  if (!edges.length) return null;
  const lx = b.x - a.x, lz = b.z - a.z, L = Math.hypot(lx, lz) || 1, ux = lx / L, uz = lz / L;
  const nx = uz, nz = -ux;
  const hwOf = (e) => (e.a < 100 && e.b < 100 ? (e.kind === 'lane' ? 1.3 : 3.5) : e.kind === 'arterial' && e.skip ? 8 : (e.w || 7) / 2);
  const segs = [];
  for (const e of edges) {
    if (e.rail || e.len < 6) continue;
    const mx = e.ax + e.ux * e.len / 2, mz = e.az + e.uz * e.len / 2;
    const t = (mx - a.x) * ux + (mz - a.z) * uz;
    if (Math.hypot(a.x + ux * t - mx, a.z + uz * t - mz) > 6 || Math.abs(e.ux * ux + e.uz * uz) < 0.86) continue;
    let s0 = (e.ax - a.x) * ux + (e.az - a.z) * uz, s1 = s0 + e.len;
    if (s0 > s1) { const q = s0; s0 = s1; s1 = q; }
    // b7: mỗi đoạn giữ nguyên hệ trục của cạnh (ax/az/ux/uz/len/hw) — phép kẹp đo
    // ngang theo TIM ĐƯỜNG CỦA TỪNG CẠNH, không theo đường thẳng start→dest.
    segs.push({ s0: s0 - 2, s1: s1 + 2, hw: hwOf(e), ax: e.ax, az: e.az, ux: e.ux, uz: e.uz, len: e.len });
  }
  // b7: bỏ mở rộng "miệng ngã tư" (b1/b6) — nó chưa bao giờ có hiệu lực (hw bị ép
  // min(cw+1.2, mxHw) <= mxHw) và phép kẹp theo cạnh bên dưới đã giữ xe trong lòng
  // đường chính qua ngã tư: phố nhánh vuông góc với cạnh chính nên rẽ vào là quá
  // hạn ngang thuần túy, bị đẩy ngược lại.
  if (!segs.length) return null;
  return { ax: a.x, az: a.z, ux, uz, nx, nz, L, segs };
}

// ---------------- Đạo cụ: khối three.js đơn giản, dùng chung geometry/material ----------------
const _geoCache = {};
function G(K, name, make) {
  if (!_geoCache[name]) _geoCache[name] = make(K.THREE);
  return _geoCache[name];
}
const _matCache = {};
function M(K, key, color, extra) {
  const k = key + '|' + color + '|' + (extra ? JSON.stringify(extra) : '');
  if (!_matCache[k]) {
    _matCache[k] = new K.THREE.MeshLambertMaterial(
      Object.assign({ color }, extra ? { transparent: true, opacity: extra.opacity } : {}));
  }
  return _matCache[k];
}
// khối hộp (đơn vị) đã scale + dịch trong group đạo cụ
function box(K, color, sx, sy, sz, x, y, z, opacity) {
  const m = new K.THREE.Mesh(G(K, 'box', (T) => new T.BoxGeometry(1, 1, 1)),
    M(K, 'lam' + (opacity != null ? '|t' : ''), color, opacity != null ? { opacity } : null));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}
// vũng nước ngập (phi bản mỏng, trong suốt)
// muddy street flood: brown-grey, pale ripple lines, a little shine
let _flood = null;
function floodMat(K) {
  if (_flood) return _flood;
  const T = K.THREE, c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#8b8069'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    const x = (i * 149) % 512, y = (i * 53) % 128, w = 18 + (i * 29) % 60;
    g.strokeStyle = i % 3 ? 'rgba(206,196,168,0.22)' : 'rgba(60,54,42,0.28)'; g.lineWidth = 1 + i % 2;
    g.beginPath(); g.ellipse(x, y, w, 3 + i % 4, 0, 0.2, 2.9); g.stroke();
  }
  const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(12, 2); map.colorSpace = T.SRGBColorSpace;
  return (_flood = new T.MeshPhongMaterial({ map, specular: 0x6b6250, shininess: 40, transparent: true, opacity: 0.8, emissive: 0x17130c }));
}
function makePuddle(K, len, wid) {
  const g = new K.THREE.Group();
  const m = box(K, 0x6f6655, len, 0.1, wid, 0, 0.07, 0, 0.55); m.material = floodMat(K); g.add(m);
  return g;
}
// hàng phở bên đường: thân quầy + mui + nồi nước dùng
function makePhoStall(K) {
  const g = new K.THREE.Group();
  g.add(box(K, 0x8a5a33, 2.4, 1.1, 1.3, 0, 0.55, 0));
  g.add(box(K, 0xc0392b, 2.9, 0.08, 1.8, 0, 1.42, 0));
  g.add(box(K, 0xd9d9d9, 0.5, 0.35, 0.5, -0.7, 1.27, 0));
  return g;
}
// xe kem: thùng + cột + ống kem + bóng kem
function makeCone(K) {
  const T = K.THREE, g = new T.Group();
  const c = new T.Mesh(new T.ConeGeometry(0.045, 0.14, 8), new T.MeshLambertMaterial({ color: 0xd9a05b })); c.rotation.x = Math.PI; c.position.y = 0.07; g.add(c);
  const b = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), new T.MeshLambertMaterial({ color: 0xfff3e0 })); b.position.y = 0.17; g.add(b);
  const u = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), new T.MeshLambertMaterial({ color: 0xff8fb1 })); u.position.y = 0.23; g.add(u);
  return g;
}
function makeIceCart(K) {
  const g = new K.THREE.Group();
  g.add(box(K, 0xe8e4d8, 1.6, 1.0, 0.9, 0, 0.5, 0));
  g.add(box(K, 0xff8fb1, 1.7, 0.12, 1.0, 0, 1.06, 0));
  const pole = new K.THREE.Mesh(G(K, 'cyl', (T) => new T.CylinderGeometry(0.5, 0.5, 1, 8)),
    M(K, 'lam', 0x9a9a9a));
  pole.scale.set(0.08, 1.6, 0.08); pole.position.set(0, 1.8, 0);
  g.add(pole);
  for (let k = 0; k < 8; k++) {                 // striped umbrella
    const t = new K.THREE.Mesh(new K.THREE.ConeGeometry(1.35, 0.5, 2, 1, true, (k * Math.PI) / 4, Math.PI / 4), new K.THREE.MeshLambertMaterial({ color: k % 2 ? 0xffffff : 0xff5f8f, side: K.THREE.DoubleSide }));
    t.position.y = 2.65; g.add(t);
  }
  const big = makeCone(K); big.scale.setScalar(3.2); big.position.set(0.55, 1.15, 0); g.add(big);
  if (typeof document !== 'undefined' && document.createElement) try {      // KEM on both long sides
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const x = c.getContext('2d'); x.fillStyle = '#ff5f8f'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#fff'; x.font = '900 74px system-ui'; x.textAlign = 'center'; x.fillText('KEM', 128, 75);
    const m = new K.THREE.MeshBasicMaterial({ map: new K.THREE.CanvasTexture(c) });
    for (const q of [1, -1]) { const b = new K.THREE.Mesh(new K.THREE.PlaneGeometry(1.3, 0.5), m); b.position.set(0, 0.52, q * 0.465); if (q < 0) b.rotation.y = Math.PI; g.add(b); }
  } catch (e) { /* no canvas: a plain cart */ }
  return g;
}
// code131 (SUA ch3m12): true when a traffic vehicle/ped is within r metres of
// (x,z) — a nearby NPC makes an engine stall unfair, not the player's fault.
function floodObstacleNear(K, x, z, r) {
  const T = K.ctx && K.ctx.traffic;
  if (!T) return false;
  const A = [T.cars, T.buses, T.scooters, T.cyclos, T.peds];
  for (let i = 0; i < A.length; i++) {
    const a = A[i]; if (!a) continue;
    for (let j = 0; j < a.length; j++) {
      const o = a[j], dx = o.x - x, dz = o.z - z;
      if (dx * dx + dz * dz < r * r) return true;
    }
  }
  return false;
}
// code131 (SUA ch3m12): traffic must not stand and block the flooded lane.
// A vehicle nearly stopped inside the corridor (and near the player) is nudged
// sideways along its edge's lateral axis, away from the lane centre line.
function floodClearLane(st, def, K, px, pz, h) {
  const T = K.ctx && K.ctx.traffic;
  if (!T || !T.dbgE) return;
  const P = def.params;
  const A = [T.cars, T.buses, T.scooters, T.cyclos];
  for (let i = 0; i < A.length; i++) {
    const a = A[i]; if (!a) continue;
    for (let j = 0; j < a.length; j++) {
      const v = a[j];
      if ((v.cur || 0) >= 1.5) continue;                        // rolling: leave it
      if (v.x < st.zx0 - 30 || v.x > st.zx1 + 30) continue;
      if (Math.abs(v.z - st.rowZ) > P.laneTol) continue;
      const dx = v.x - px;
      if (Math.abs(dx) > 40 || Math.abs(v.z - pz) > 14) continue; // only near the player
      const e = T.dbgE[v.edge]; if (!e) continue;
      // lateral axis of +lat is (e.uz,-e.ux)*v.dir; push away from the lane
      // centre line (east-west edges) or away from the player (N-S edges).
      const lx = e.uz * v.dir, lz = -e.ux * v.dir;
      const eastWest = Math.abs(e.ux) >= Math.abs(e.uz);
      const s = eastWest ? (v.z >= st.rowZ ? 1 : -1) : (dx >= 0 ? 1 : -1);
      const proj = eastWest ? s * lz : s * lx;
      const w = e.w || 10;
      v.lat = Math.max(-w * 0.4, Math.min(w * 0.4, v.lat + proj * 2 * h));
    }
  }
}

// code133: buýt tấp bến + ba gác chắn làn — chướng ngại giữa tuyến ch3m13
function makeWaveBus(K) {
  // code155: the real bus model instead of a box pile; old boxes stay as fallback
  const vt = K.ctx && K.ctx.vehicleTypes;
  if (vt && vt.bus) {
    const g = new K.THREE.Group();
    const v = vt.bus({ x: 0, z: 0, heading: 0 });
    v.group.rotation.y = Math.PI / 2;              // length along x like the old box
    g.add(v.group);
    return g;
  }
  const g = new K.THREE.Group();
  g.add(box(K, 0x2f9e8f, 6.6, 2.2, 2.3, 0, 1.4, 0));        // thân buýt
  g.add(box(K, 0xf2f2f2, 6.0, 0.7, 2.35, 0, 2.1, 0));       // dải cửa sổ
  g.add(box(K, 0x333333, 6.2, 0.5, 2.1, 0, 0.28, 0));       // gầm xe
  return g;
}
function makeWaveTrike(K) {
  // code155: cyclo model (cargo trike) instead of boxes; fallback below
  const vt = K.ctx && K.ctx.vehicleTypes;
  if (vt && vt.cyclo) {
    const g = new K.THREE.Group();
    const v = vt.cyclo({ x: 0, z: 0, heading: 0 });
    v.group.rotation.y = Math.PI / 2;              // cab toward +x like the old box
    g.add(v.group);
    return g;
  }
  const g = new K.THREE.Group();
  g.add(box(K, 0x8d6e4f, 1.9, 0.5, 1.2, -0.35, 0.55, 0));   // thùng hàng
  g.add(box(K, 0xb03a2e, 0.9, 1.0, 1.1, 0.85, 0.85, 0));    // cabin lái
  const pole = new K.THREE.Mesh(G(K, 'cyl', (T) => new T.CylinderGeometry(0.5, 0.5, 1, 8)),
    M(K, 'lam', 0x9a9a9a));
  pole.scale.set(0.06, 1.1, 0.06); pole.position.set(0.85, 1.9, 0);
  g.add(pole);
  return g;
}
// trả mưa về như cũ: forceRain(0) = forceUntil <= lastT => hu ngay, lịch trời tự nhiên chạy tiếp
function restoreRain(st, K) {
  if (st.cleaned) return;
  st.cleaned = true;
  const w = K.ctx.weather;
  if (st.rainForced && w && w.forceRain) w.forceRain(0);
}

// đèn giao thông: lightsAt() có thể trả null (không có cột đèn) => coi là không có đèn,
// nhiệm vụ "sóng xanh" cho đi qua. Số giây còn lại của pha đèn: lightSeconds().
function lightState(K, g, r) {
  const tr = K.ctx && K.ctx.traffic;
  if (!tr || typeof tr.lightsAt !== 'function') return null;
  try {
    // cổng nằm giữa lòng đường còn cột đèn đứng bên lề: soi đèn theo tọa độ
    // cột (g.pz) nếu có, không thì theo tọa độ cổng
    const s = tr.lightsAt(g.x, g.pz != null ? g.pz : g.z, r);
    return s == null ? null : s;
  } catch (e) { return null; }
}
function stateLabel(s) {
  return s === 'green' ? 'XANH' : s === 'amber' ? 'VÀNG' : s === 'red' ? 'ĐỎ' : 'không đèn';
}
function stateLabelEn(s) {
  return s === 'green' ? 'GREEN' : s === 'amber' ? 'AMBER' : s === 'red' ? 'RED' : 'no light';
}
// SUA mục 17: số giây còn lại của pha đèn ở cổng kế tiếp — HUD phải nói rõ
// "còn mấy giây", không chỉ màu. Ưu tiên addon redlight.js (nó học pha thật
// từ thế giới, light(i) trả [x, z, state 0..2, giây còn lại, camera]); addon
// không có mặt (hoặc chưa học được cột nào gần cổng) thì tự canh: nhớ lúc đèn
// đổi màu rồi trừ theo chu kỳ chuẩn của 25_traffic (xanh 10 / vàng 3 / đỏ 13).
// Chưa canh được pha nào (đèn đổi màu quá nhanh, mất tín hiệu...) thì trả -1:
// HUD chỉ hiện màu như cũ, không đoán mò.
const LIGHT_DUR = { green: 10, amber: 3, red: 13 };
function lightSeconds(K, st, g) {
  if (!g) return -1;
  const rl = ((K.ctx && K.ctx.addons) || []).find((a) => a && a.id === 'redlight');
  if (rl && typeof rl.nearList === 'function' && typeof rl.light === 'function') {
    try {
      const gz = g.pz != null ? g.pz : g.z;
      const list = rl.nearList() || [];
      for (const i of list) {
        const L = rl.light(i);
        if (L && L[3] >= 0 && Math.abs(L[0] - g.x) < 15 && Math.abs(L[1] - gz) < 15) return L[3];
      }
    } catch (e) { /* redlight lỗi => rơi xuống tự canh */ }
  }
  const s = lightState(K, g, 8);
  if (s == null || !(s in LIGHT_DUR)) return -1;
  if (st.lsS !== s) { st.lsS = s; st.lsT0 = st.t; st.lsSeen = true; }
  if (!st.lsSeen) return -1;
  const r = LIGHT_DUR[s] - (st.t - (st.lsT0 || 0));
  return r < 0 ? 0 : r;
}
function gateBeacon(g, s, K) {
  const c = s === 'green' ? K.KIT.uiGreen : s === 'red' ? K.KIT.uiRed : K.KIT.uiGold;
  return { x: g.x, z: g.z, color: c, h: 16 };
}

// sương: khung chưa có API => nhớ density gốc khi init, ghi đè mỗi tick trong
// mission, trả lại khi end (weather chỉ damp dần nên ghi đè mỗi tick là thắng).
function restoreFog(st, K) {
  if (st.cleaned) return;
  st.cleaned = true;
  const sc = K.ctx.scene;
  if (st.fogOn && sc && sc.fog && typeof st.fog0 === 'number') sc.fog.density = st.fog0;
}

// SUA mục 5: nhiệm vụ 11/12/13/15 chỉ tính tiến độ và tới đích khi ĐANG
// ĐI XE (K.onScooter()). Xuống xe: đóng băng toàn bộ (không cộng tiến độ,
// không tính lỗi/va chạm, đồng hồ hết giờ st.mt dừng chạy), cứ >= 6s thì
// nhắc quay lại xe. Lên xe lại: đặt st.resyncPx để type đang dùng vạch
//.prevPx (m12 mốc nước, m13 cổng đèn) đồng bộ lại vị trí, tránh đếm nhầm.
// Cách dùng: đầu tick gọi `if (!bikeGate(h, st, K)) return;`
function bikeGate(h, st, K) {
  const on = !!(K.onScooter && K.onScooter());
  st.mt = (st.mt || 0) + (on ? h : 0);
  if (on) {
    if (st.wasOn === false) st.resyncPx = true;
    st.wasOn = true;
    return true;
  }
  if (st.t - (st.remindAt === undefined ? -99 : st.remindAt) >= 6) {
    st.remindAt = st.t;
    K.toast('Sao lại xuống xe? Nhiệm vụ này phải ngồi trên xe, quay lại xe đi đã.',
      'Off the scooter? This route has to be ridden all the way — get back on to continue.', '#ffd166');
  }
  st.wasOn = false;
  return false;
}

// SUA mục 6: số dư ví — đọc theo đúng thứ tự ưu tiên của addMoneyGuard
// (story.js): ctx.player.state / ctx.player / ctx.state. Không đọc được ví
// (null) thì KHÔNG thu tiền: thà tặng kem còn hơn để ví âm.
function walletOf(K) {
  const c = (K && K.ctx) || {};
  const objs = [c.player && c.player.state, c.player, c.state];
  for (const o of objs) if (o && typeof o.money === 'number') return o.money;
  return null;
}

// SUA mục 6: tên người thương đã chọn ở nhiệm vụ 14 (K.save.ch3.love.name);
// chưa có (chưa qua 14, hoặc chơi lại 15 trước) thì dùng "Cô ấy".
function loveName(K) {
  const s = K && K.save && K.save.ch3;
  return (s && s.love && s.love.name) || 'Cô ấy';
}
// dạng giữa câu: "Cô ấy" -> "cô ấy", còn tên riêng giữ nguyên (Nhi/Vy/Trang)
function loveMid(K) {
  const n = loveName(K);
  return n === 'Cô ấy' ? 'cô ấy' : n;
}
// dạng đầu câu: luôn viết hoa — "cô ấy" -> "Cô ấy" (SUA V2 mục 3)
function loveCap(K) {
  const n = loveMid(K);
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// ---- 14: lời thoại các chặng + màn chọn người thương ----
const LEG_TALKS = [
  [
    { sp: 'Giọng trong sương', vi: '"Đúng hướng rồi anh. Sương che hết biển số nhà, nhưng em biết anh ở đâu. Cứ thế mà chạy."' },
    { sp: 'Minh', vi: '"Em đứng chỗ nào để anh nhìn... à thôi, anh còn không nhìn thấy tay mình nữa."' },
    { sp: 'Giọng trong sương', vi: '"Không thấy thì nghe em nói. Còn xa đấy, anh bật loa ngoài lên nhé."' },
  ],
  [
    { sp: 'Giọng trong sương', vi: '"Anh biết vì sao hôm nay sương dày không? Thành phố đi xem mặt đấy, nó ngượng nên che lại."' },
    { sp: 'Minh', vi: '"Thế tới điểm hẹn là anh nhìn thấy em chứ?"' },
    { sp: 'Giọng trong sương', vi: '"Chưa chắc đâu. Còn một chặng nữa cơ mà."' },
  ],
  [
    { sp: 'Giọng trong sương', vi: '"Chặng cuối rồi. Điểm hẹn cuối — chỗ nào sương mỏng nhất thì tới đó."' },
    { sp: 'Minh', vi: '"Sương dày mấy anh cũng tới. Giọng em hay thế này, bảo chạy ra sông Hồng anh cũng chạy."' },
  ],
];
// SUA V3 (code139): ngã rẽ giọng lạ, ở ngã rẽ thật duy nhất của đường ven hồ (chặng đầu). Giọng quen bảo rẽ phải; một
// giọng khác bảo rẽ trái "đường tắt". Theo giọng lạ => beacon dẫn sang điểm vòng
// (lệch ~80m, vẫn trong tầm kiểm lạc đã nới), tới nơi thì thoại "vũng nước mắm"
// rồi quay lại tuyến chính — không fail. Giọng lạ chỉ là người thử vui, KHÔNG
// nói trước màn ba cô gái (FINALE_TALK) để giữ bất ngờ của m14/m15.
const FORK_TALK = [
  { sp: '', vi: 'Kia rồi, đường chia hai ngả. Sương đặc lại, sóng điện thoại rè rè.' },
  { sp: 'Giọng trong sương', vi: '"Anh rẽ phải nhé, cứ men theo bờ hồ là tới."' },
  { sp: 'Một giọng khác', vi: '"Đừng nghe nó! Rẽ trái đi anh, đường tắt đấy, hai phút là tới!"' },
];
const DECOY_TALK = [
  { sp: '', vi: 'Đi mãi chẳng thấy tắt đâu... Bên đường chỉ có một cái chuồng gà.' },
  { sp: 'Một giọng khác', vi: '"Hi hi, em đùa đấy. Anh tin người thế!"' },
  { sp: 'Giọng trong sương', vi: '"Thấy chưa? Nghe người lạ là vào chuồng gà. Anh quay lại bờ hồ đi, em chỉ tiếp cho."' },
];
const FINALE_TALK = [
  { sp: '', vi: 'Sương thưa dần. Ba cô gái đứng chờ ở điểm hẹn — cùng một kiểu cười.' },
  { sp: 'Giọng trong sương', vi: '"Alo... tới rồi à? Ba đứa bọn em thay nhau gọi chỉ đường cho anh. Giờ chọn đi: tối nay chở ai?"' },
];
const LOVE_NAMES = ['Nhi', 'Vy', 'Trang'];   // tên tự đặt (kịch bản không nêu) — xem báo cáo

// ---- 15: các bộ chủ đề nói chuyện — mỗi ~30s một câu, KHÔNG lặp trong một lượt; hết câu thì thôi hỏi ----
let topicFrom = 0;   // chơi lại thì hỏi tiếp câu chưa hỏi
const TOPIC_SETS = [
  {
    q: '"Trên xe của anh, chuyện gì là vui nhất?"',
    choices: [
      { vi: '"Có anh Tây mang bản đồ năm 1998 ra chỉ đường cho anh. Mà anh ấy chỉ đúng mới đau."', d: 12, rep: 'Haha, anh thật thà ghê.', en: 'Haha, you are so honest.' },
      { vi: '"Hôm nào được khách bo, tối đó anh gọi bánh mì có cả trứng lẫn pate."', d: 7, rep: 'Sang thế cơ à.', en: 'That fancy, huh.' },
      { vi: '"Vui nhất là lúc hết ca, được về nhà ngủ."', d: -15, rep: 'Vâng... thế em có làm phiền anh không?', en: 'Yes... am I bothering you?' },
    ],
  },
  {
    q: '"Anh đã bao giờ nhìn hoàng hôn trên cầu Long Biên chưa?"',
    choices: [
      { vi: '"Rồi, nhưng toàn ngắm một mình. Hôm nào rảnh anh đưa em đi nhé?"', d: 12, rep: 'Anh hứa rồi đấy nhé.', en: 'You promised, got it.' },
      { vi: '"Rồi, có khách trả tiền là anh chạy tới đó."', d: 7, rep: 'Ra là phải trả tiền cơ ạ.', en: 'So it costs money.' },
      { vi: '"Xa lắm em ơi, giờ đó cầu tắc cứng."', d: -15, rep: 'Vâng. Thế thôi vậy.', en: 'Yeah. That is that then.' },
    ],
  },
  {
    q: '"Sao anh biết đường đến chỗ hẹn nhanh thế?"',
    choices: [
      { vi: '"Anh thuộc đường từ đầu rồi. Giả vờ lạc để em chỉ đường lâu hơn thôi."', d: 12, rep: 'Ghê thật. Thế mà em cứ lo.', en: 'Amazing. I was worried for nothing.' },
      { vi: '"Anh chạy xe ôm mà, đường nào chẳng biết."', d: 7, rep: 'Ừ nhỉ, em quên mất.', en: 'True, I forgot.' },
      { vi: '"Đợi anh chút, anh xem đơn đã."', d: -15, rep: '...xem đơn.', en: '...checking orders.' },
    ],
  },
  {
    q: '"Nếu trời đổ mưa ngay bây giờ thì anh làm gì?"',
    choices: [
      { vi: '"Anh có một cái áo mưa. Em mặc, còn anh mặc... tinh thần."', d: 12, rep: 'Tinh thần thì ướt lắm anh ơi.', en: 'Spirits get soaked too, you know.' },
      { vi: '"Mình tấp vào quán trà đá, chờ tạnh rồi đi tiếp."', d: 7, rep: 'Cũng được, em thích trà đá.', en: 'Not bad, I like iced tea.' },
      { vi: '"Mưa thì giá cuốc xe tăng gấp rưỡi em ạ."', d: -15, rep: 'Anh định tính tiền em đấy à?', en: 'Were you about to charge me?' },
    ],
  },
  {
    q: '"Hồi đi học anh giỏi môn gì nhất?"',
    choices: [
      { vi: '"Môn Địa. Đường nào anh cũng thuộc, trừ đường về nhà lúc mẹ đang giận."', d: 12, rep: 'Haha, đường đó em cũng hay lạc.', en: 'Haha, I get lost on that road too.' },
      { vi: '"Thể dục, nhất là đoạn chạy khỏi bác bảo vệ."', d: 7, rep: 'Bảo sao anh đi nhanh thế.', en: 'No wonder you ride so fast.' },
      { vi: '"Anh giỏi hết. Em hỏi câu nào khó hơn đi."', d: -15, rep: 'Vâng, thưa giáo sư.', en: 'Yes, professor.' },
    ],
  },
  {
    q: '"Anh thấy em hôm nay có gì khác không?"',
    choices: [
      { vi: '"Có. Hôm nay em ngồi sau xe anh."', d: 12, rep: 'Ừ... câu này em chấm mười điểm.', en: 'Mm... that one gets ten points.' },
      { vi: '"Em cắt tóc à? Hay là... mới gội?"', d: 7, rep: 'Mới gội. Đoán cũng gần đúng.', en: 'Just washed it. Close guess.' },
      { vi: '"Hình như em nặng hơn, xe hơi xệ bánh sau."', d: -15, rep: 'Anh dừng xe cho em xuống thử xem còn xệ không nhé?', en: 'Stop the bike so I can test the sag?' },
    ],
  },
  {
    q: '"Bạn anh bảo anh kể chuyện cười hay lắm. Kể em nghe đi!"',
    choices: [
      { vi: '"Có anh xe ôm chở người mình thích đi một vòng hồ, hồi hộp quá quên cả gạt chân chống. Để anh gạt đã."', d: 12, rep: 'Ơ, chuyện thật à? Gạt lên nhanh đi anh!', en: 'Oh, is that true? Kickstand up, go!' },
      { vi: '"Thằng Béo ăn hết ba bát phở rồi bảo đang giảm cân: giảm từ bốn xuống ba."', d: 7, rep: 'Anh ấy có ý chí đấy chứ.', en: 'He has some willpower.' },
      { vi: '"Chuyện của anh em không hiểu được đâu."', d: -15, rep: 'Thế thôi, em ngắm hồ vậy.', en: 'Fine, I will watch the lake then.' },
    ],
  },
  {
    q: '"Sau này anh muốn làm gì?"',
    choices: [
      { vi: '"Mở một quán trà đá có đúng hai ghế: anh một ghế, em một ghế."', d: 12, rep: 'Thế khách ngồi đâu? Mà thôi, khỏi cần khách.', en: 'Then where do customers sit? Forget it, no customers.' },
      { vi: '"Trả hết nợ đã. Xong rồi mới dám ước tiếp."', d: 7, rep: 'Thật thà thế này thì em tin.', en: 'That honesty, I believe you.' },
      { vi: '"Anh chỉ mong hết vòng hồ này cho nhanh."', d: -15, rep: 'Em cũng bắt đầu mong thế rồi đấy.', en: 'I am starting to hope that too.' },
    ],
  },
];

// cột sáng ở mốc kế tiếp; mốc có xe kem thì ghi rõ tên
// next place to go: an ice-cream cart close by, else the nearest part of the lake road not ridden yet
// (either way round is fine), else the cart that was missed
function dateGoal(st, K) {
  const cart = (max) => {
    let b = null, bd = max;
    for (const c of st.carts) { if (c.sold) continue; const d = K.dist(c.x, c.z); if (d < bd) { bd = d; b = c; } }
    return b;
  };
  let g = cart(70);
  if (!g) { let bd = 1e9; for (const w of st.wps) { if (w.been) continue; const d = K.dist(w.x, w.z); if (d < bd) { bd = d; g = w; } } }
  return g || cart(1e9);
}
function dateBeacon(st, K) {
  const g = dateGoal(st, K);
  if (!g || g === st.goal) return;
  st.goal = g;
  K.setBeacon([Object.assign({ x: g.x, z: g.z, color: K.KIT.uiGold, h: 12 }, g.ice ? { label: 'Xe kem' } : null)]);
}
const iceHere = (st, K) => st.carts.find((c) => !c.sold && K.dist(c.x, c.z) < 11 + 2);
const ICE_LINES = [
  ['Kem cốm đấy anh. Để em nếm thử hộ anh nhé... ơ, hết rồi.', 'Young-rice flavour. Let me taste it for you... oh, all gone.'],
  ['Que này kem sữa dừa. Cho anh ngửi một cái thôi nhé.', 'Coconut milk. You may smell it once.'],
];
// mua một cây kem ở bất kỳ xe kem nào chưa mua: dừng cạnh xe rồi bấm B, hoặc đứng yên 1,5 giây. Hết tiền thì cô ấy trả.
function buyIce(h, st, def, K) {
  const P = def.params;
  for (const c of st.carts) {
    if (c.sold || c.told || K.dist(c.x, c.z) > 45) continue;
    c.told = true;
    K.toast(loveName(K) + ': "Xe kem kìa anh! Dừng lại, dừng lại!"', 'Her: "Ice cream! Stop, stop!"', '#ffd166');
  }
  const cart = iceHere(st, K);
  if (!cart || K.speed() > 2.5) { st.kemT = 0; return false; }
  st.kemT += h;
  if (st.kemT < 1.5) return false;
  st.kemT = 0;
  cart.sold = true;
  const bal = walletOf(K);
  if (bal !== null && bal < P.kemPrice) {
    K.toast('Minh mở ví: không đủ tiền mua kem. ' + loveCap(K) + ' rút ví: "Để em trả. Anh nợ em một cuốc xe."',
      'Not enough for ice cream. She pays: "You owe me one ride."', '#ffd166');
  } else {
    if (bal !== null) K.addMoney(-P.kemPrice);
    const ln = ICE_LINES[Math.min(st.kem, ICE_LINES.length - 1)];
    K.toast(loveName(K) + ': "' + ln[0] + '"', 'Her: "' + ln[1] + '"', '#ffd166');
    st.aff = K.clamp(st.aff + P.kemAff, 0, 100);
    st.hudA = st.aff;
  }
  st.kem++;
  st.hudK = st.kem;
  if (st.h && st.h.grp && !st.h.gone && K.ctx.scene) {        // she really holds it
    const c = makeCone(K), side = st.kem === 1 ? 1 : -1;
    c.scale.setScalar(1.5);
    if (!cam(st.h.char, c, { tay: side > 0 ? 'P' : 'T', diem: [0, 0.06, 0] })) {   // fist grips the cone
      c.position.set(0.26 * side, 1.12, 0.3); st.h.grp.add(c);
    }
  }
  return true;
}

// SUA V3 (code139): ngã rẽ giọng lạ. Chọn "rẽ trái" => beacon dẫn sang điểm
// vòng lệch ~80m ra phía NGOÀI hồ (ra ngoài nhiều đường nhánh hơn, snapPoint
// kéo về nút đường gần nhất); tới nơi thì thoại DECOY_TALK rồi beacon quay về
// mốc cuối. Chọn phải (mặc định/headless) => giữ nguyên tuyến.
// The one real fork of the lake road: a junction close to the first leg whose side street leads away from the lake.
function findFork(st, K) {
  const R = K.ctx.city && K.ctx.city.roads, tl = K.LAYOUT.tayLake, a = st.line[0], m = st.line[1], b = st.line[2];
  if (!R || !R.nodes || !R.edges) return null;
  const lake = (n) => Math.hypot(n.x - tl.x, n.z - tl.z);
  let best = null, bd = 60;
  R.nodes.forEach((n, i) => {
    const d = Math.min(distSeg(n.x, n.z, a.x, a.z, m.x, m.z), distSeg(n.x, n.z, m.x, m.z, b.x, b.z));
    if (d >= bd || Math.hypot(n.x - a.x, n.z - a.z) < 120 || Math.hypot(n.x - b.x, n.z - b.z) < 120) return;
    const next = R.edges.filter((e) => e.a === i || e.b === i).map((e) => R.nodes[e.a === i ? e.b : e.a]);
    if (next.length < 3) return;
    const side = next.reduce((p, q) => (lake(q) > lake(p) ? q : p)), L = Math.hypot(side.x - n.x, side.z - n.z);
    if (L < 60) return;
    const k = Math.min(110, L - 15) / L;
    bd = d; best = { x: n.x, z: n.z, dx: n.x + (side.x - n.x) * k, dz: n.z + (side.z - n.z) * k, ux: (side.x - n.x) / L, uz: (side.z - n.z) / L };
  });
  return best;
}
// the hen house the wrong voice leads to, on the verge at the end of the side street
function decoyCoop(st, K) {
  const T = K.THREE, f = st.fork, g = new T.Group(), M = (c) => new T.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); g.add(m); return m; };
  box(2.2, 0.12, 1.5, 0x8a5a33, 0, 0.45, 0); box(2.2, 0.9, 0.08, 0xa8713f, 0, 0.95, -0.7);
  for (let i = -5; i <= 5; i++) box(0.05, 0.9, 0.05, 0xc89558, i * 0.21, 0.95, 0.7);
  for (const x of [-1.05, 1.05]) { box(0.08, 0.9, 1.4, 0xa8713f, x, 0.95, 0); for (const z of [-0.65, 0.65]) box(0.09, 0.45, 0.09, 0x6b4526, x, 0.22, z); }
  const roof = box(2.7, 0.09, 2, 0xb8452f, 0, 1.5, 0); roof.rotation.x = 0.16;
  [[-0.5, 0.5, 0.1], [0.4, 0.5, 0], [-1.5, 0, 1.2], [0.2, 0, 1.6], [1.6, 0, 1]].forEach((q, i) => { const h = chickenProp(K, [0xf3efe4, 0xc98a4b, 0x9aa0ab][i % 3], 0x5a4030).g; h.position.set(q[0], q[1], q[2]); h.rotation.y = i * 1.3; g.add(h); });
  const x = f.dx + f.ux * 9 + f.uz * 5.5, z = f.dz + f.uz * 9 - f.ux * 5.5;
  K.addProp(g, x, z); g.rotation.y = Math.atan2(f.dx - x, f.dz - z);
}
function fogFork(st, def, K) {
  const pick = (c, i) => {
    if (st.forkPicked) return;
    st.forkPicked = true;
    if (Math.min(Math.max(i | 0, 0), 1) !== 1) return;
    st.decoy = { x: st.fork.dx, z: st.fork.dz };
    decoyCoop(st, K);
    K.setBeacon([{ x: st.decoy.x, z: st.decoy.z, color: K.KIT.uiGold, h: 14 }]);
    K.toast('Giọng lạ: "Đi theo em, gần lắm!"',
      'The strange voice: "Follow me, it is close!" — the fog hides every sign.', '#ffd166');
  };
  K.talk(FORK_TALK, {
    choices: [
      { vi: 'Tin giọng quen: rẽ phải, men theo bờ hồ.', en: 'Trust the voice I know — right, the lake road.' },
      { vi: 'Tin giọng lạ: rẽ trái, đi đường tắt.', en: 'The other voice promises a shortcut — try it.' },
    ],
    onPick: pick,
    after: () => pick(null, 0),   // headless không có onPick => mặc định rẽ phải
  });
}

// SUA V3 (code139): xe ngược chiều trong sương — prop tự dựng bằng box (không
// model nặng): thân + cabin + 2 đèn pha nhấp nháy. Hiện từ ~70m phía trước,
// còi từ 70m và lần nữa khi còn 32m; chạy về phía mình 6 m/s, tới gần 14m thì
// đánh giá: >7 m/s => rít ga + nhắc đi chậm, chậm => giọng trong sương khen.
// Trôi qua rồi (16s) thì dropProp dọn sạch.
function fogCarMesh(K) {
  const T = K.THREE;
  // code155: real car model with two blink boxes for the fog headlights;
  // old boxes stay as fallback when vehicleTypes is missing (smoke mode)
  const vt = K.ctx && K.ctx.vehicleTypes;
  if (vt && vt.car) {
    const g = new T.Group();
    g.add(vt.car({ x: 0, z: 0, heading: 0 }).group);
    const hlm = new T.MeshLambertMaterial({ color: 0xffe9a8 });
    const l1 = new T.Mesh(new T.BoxGeometry(0.3, 0.16, 0.1), hlm);
    l1.position.set(-0.55, 0.7, 2.15);
    const l2 = new T.Mesh(new T.BoxGeometry(0.3, 0.16, 0.1), hlm);
    l2.position.set(0.55, 0.7, 2.15);
    g.add(l1, l2);
    g.userData = { lights: [l1, l2] };
    return g;
  }
  const g = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(1.8, 0.7, 4),
    new T.MeshLambertMaterial({ color: 0x36424e }));
  body.position.y = 0.75;
  const cab = new T.Mesh(new T.BoxGeometry(1.6, 0.5, 1.8),
    new T.MeshLambertMaterial({ color: 0x6b7684 }));
  cab.position.set(0, 1.25, -0.4);
  const hlm = new T.MeshLambertMaterial({ color: 0xffe9a8 });
  const l1 = new T.Mesh(new T.BoxGeometry(0.42, 0.2, 0.12), hlm);
  l1.position.set(-0.55, 0.8, 2);
  const l2 = new T.Mesh(new T.BoxGeometry(0.42, 0.2, 0.12), hlm);
  l2.position.set(0.55, 0.8, 2);
  g.add(body); g.add(cab); g.add(l1); g.add(l2);
  g.userData = { lights: [l1, l2] };   // gán cả object: fake THREE trong smoke không sẵn userData
  return g;
}
function fogCarSpawn(st, def, K) {
  const w = st.wps[2];
  const fx = w.x - K.px(), fz = w.z - K.pz();
  const fl = Math.hypot(fx, fz) || 1;
  const ux = fx / fl, uz = fz / fl;
  // bên trái mình = (uz, -ux): xe ngược chiều chạy lọt vào đó, mình nép phải
  const g = fogCarMesh(K);
  const sx = K.px() + ux * 70 + uz * 3, sz = K.pz() + uz * 70 - ux * 3;
  g.position.set(sx, 0, sz);
  g.rotation.y = Math.atan2(-ux, -uz);
  st.car = {
    g, x: sx, z: sz, ux: -ux, uz: -uz,
    t: 0, blink: 0, honk: false, passed: false,
  };
  K.addProp(g, sx, sz);   // addProp đặt position theo x/z — phải truyền vào
  const A = K.ctx && K.ctx.audio;
  if (A && A.horn) A.horn('car', 0.9);
  K.toast('Có đèn xe ngược chiều! Đi chậm lại, nép sang phải.',
    'Headlights in the fog — oncoming car! Ease off and keep right.', '#ffd166');
}
function fogCarTick(h, st, def, K) {
  const c = st.car;
  if (!c) return;
  c.t += h;
  c.blink += h;
  if (c.blink > 0.3) {                       // nhấp nháy đèn pha cho thấy từ xa
    c.blink = 0;
    const ls = c.g.userData && c.g.userData.lights;
    if (ls) for (const l of ls) l.visible = !l.visible;
  }
  const spd = (def.params && def.params.carSpd) || 6;
  c.x += c.ux * spd * h;
  c.z += c.uz * spd * h;
  c.g.position.set(c.x, 0, c.z);
  const d = K.dist(c.x, c.z);
  if (!c.honk && d < 32) {
    c.honk = true;
    const A = K.ctx && K.ctx.audio;
    if (A && A.horn) A.horn('car', 0.7);
  }
  if (!c.passed && d < 14) {
    c.passed = true;
    if (K.speed() > 7) {
      K.toast('Kéttt! Suýt nữa thì đâm. Đi chậm lại, sương dày lắm!',
        'A long screech!! Slow down — the fog is thick!', '#ff4d6d');
    } else {
      K.toast('Giọng trong sương: "Đúng rồi, cứ chậm mà chắc anh nhé."',
        'Fog voice: "Good. Slow and sure — the fog is thick."', '#ffd166');
    }
  }
  if (c.t > 16 || (c.passed && d > 30)) {    // trôi qua rồi: dọn prop
    st.car = null;
    K.dropProp(c.g);
  }
}

function fogFinale(st, K) {
  const w = st.wps[st.wps.length - 1], tl = K.LAYOUT.tayLake;
  let ix = tl.x - w.x, iz = tl.z - w.z;
  const il = Math.hypot(ix, iz) || 1;
  ix /= il; iz /= il;
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 4.5;
    K.addProp(K.makeNpc(K.KIT.shirt[i], false),
      w.x + ix * 9 - iz * off, w.z + iz * 9 + ix * off);
  }
  const pick = (c, i) => {
    if (st.picked) return;
    st.picked = true;
    const idx = Math.min(Math.max(i | 0, 0), 2);
    K.save.ch3 = K.save.ch3 || {};
    K.save.ch3.love = { who: idx, name: LOVE_NAMES[idx] };
    K.persist();
    K.succeed([{ sp: '', vi: 'Ba cô gái cùng cười. Người được chọn trèo lên xe, và sương tan đúng lúc đó.' }]);
  };
  K.talk(FINALE_TALK, {
    choices: [
      { vi: 'Giọng nói trong sương — người đã chỉ đường: Nhi.', en: 'The fog voice — the one who guided me: Nhi.' },
      { vi: 'Người lúc nào cũng cười trước khi nói: Vy.', en: 'The one who laughed first: Vy.' },
      { vi: 'Người ít nói nhất mà chỉ đường chuẩn nhất: Trang.', en: 'The quietest one, best directions: Trang.' },
    ],
    onPick: pick,
    after: () => pick(null, 0),   // headless không có onPick => mặc định Nhi
  });
}

// ---------------- SPOTS: tên địa danh → toạ độ (khung tự snap về đường) ----------------
export const SPOTS = {
  // Kim Mã (thay thế): đầu đại đường Ba Đình, góc tây bắc
  kimma: (city, L) => ({ x: L.baDinh.x - 170, z: L.baDinh.z - 170, name: 'Đại lộ Ba Đình' }),
  // Giảng Võ (thay thế): đầu hàng đường ngang khu hiện đại — đoạn ngập
  giangvo: (city, L) => {
    const pz = (city && city.pois && city.pois.modern && city.pois.modern.z) ||
      (L.modern.z0 + L.modern.z1) / 2;
    return { x: L.modern.x0 + 20, z: pz, name: 'Khu hiện đại — đoạn ngập' };
  },
  // Đại Cồ Việt (thay thế): đầu hàng phố cổ j=1 (LAYOUT.oq), tuyến có 9 cột đèn
  dcv: (city, L) => ({ x: L.oq.x0 + 25, z: L.oq.z1 - L.oqStreet, name: 'Phố cổ — tuyến sóng xanh' }),
  // Thanh Niên (thay thế): SUA V2 mục 1 — nút đường THOÁNG gần Trấn Quốc nhất.
  // Bản cũ (pq.z + 25) bị khung snap theo cạnh tqS→tq kéo vào nút tq (-250,-430)
  // nằm trong collider chùa Trấn Quốc -> story_city_test báo giver "nam TRONG
  // building collider". Giờ duyệt chính đồ thị đường (city.roads.nodes): chọn
  // nút gần pois.tranQuoc nhất mà không ngập nước (city.waterAt) và không nằm
  // trong collider nhà (city.colliders.query, dải Y [groundY, groundY+1.7]
  // giống collideCircle) — không hard-code tọa độ. Nút đường là điểm bất động
  // của snapPoint nên giver đứng đúng nút đã chọn.
  thannien: (city, L) => {
    const tl = L.tayLake;
    const pq = (city && city.pois && city.pois.tranQuoc) || { x: tl.x + tl.rx + 20, z: tl.z };
    const clear = (x, z) => {
      try { if (city.waterAt && city.waterAt(x, z, 0)) return false; } catch (e) { /* không đọc được nước */ }
      const col = city.colliders;
      if (!col || typeof col.query !== 'function') return true;
      try {
        const gy = (city.groundY && city.groundY(x, z)) || 0;
        // gọi NGUYÊN cả object (query là method của SpatialHash, cần this)
        for (const b of col.query(x, z, 0) || []) {
          const y0 = b.miny != null ? b.miny : b.y0;
          const y1 = b.maxy != null ? b.maxy : b.y1;
          if (y0 !== undefined && y1 !== undefined && (y1 < gy + 0.05 || y0 > gy + 1.7)) continue;
          return false; // thân nhà chắn ngang tầm người [gy, gy+1.7]
        }
      } catch (e) { /* không đọc được collider -> coi như thoáng */ }
      return true;
    };
    let best = null, bd = Infinity;
    for (const n of (city && city.roads && city.roads.nodes) || []) {
      const d = Math.hypot(n.x - pq.x, n.z - pq.z);
      if (d >= bd) continue;
      if (!clear(n.x, n.z)) continue;
      bd = d; best = n;
    }
    return best
      ? { x: best.x, z: best.z, name: 'Đầu đường Thanh Niên — trong sương' }
      : { x: pq.x, z: pq.z + 25, name: 'Đầu đường Thanh Niên — trong sương' };
  },
  // Vòng hồ Gươm (Buổi hẹn đầu): mép hồ phía tây nam, khung snap về đường vành hồ
  vongho: (city, L) => {
    const a = 2.2;
    return {
      x: L.lake.x + Math.cos(a) * L.lake.rx * 1.16,
      z: L.lake.z + Math.sin(a) * L.lake.rz * 1.16,
      name: 'Vòng hồ Gươm — điểm hẹn',
    };
  },
};

// ---------------- TYPES ----------------
export const TYPES = {

  // ---- 11. Giờ cao điểm: đồng hồ 08:00→08:30 + thanh hoảng loạn của khách ----
  // hoảng loạn tăng khi đứng yên/va chạm, giảm khi đi trơn tru → tiền bo cuối cuộc.
  ch3_rush: {
    init(st, def, spot, K) {
      const P = def.params;
      const L = K.LAYOUT;
      // Tuyến: vòng đại đường Ba Đình — điểm đón ở nút cực tây, điểm trả ở nút
      // cực đông trong bán kính 320m quanh tâm Ba Dinh (không hard-code toạ độ).
      const bd = L.baDinh;
      const nodes = (K.ctx.city && K.ctx.city.roads && K.ctx.city.roads.nodes) || [];
      let start = null, dest = null;
      for (const n of nodes) {
        if (Math.hypot(n.x - bd.x, n.z - bd.z) > 320) continue;
        if (!start || n.x < start.x) start = n;
        if (!dest || n.x > dest.x) dest = n;
      }
      if (!start || !dest) {
        start = K.snapPoint(bd.x - 190, bd.z - 190);
        dest = K.snapPoint(bd.x + 190, bd.z - 190);
      }
      st.start = { x: start.x, z: start.z };
      st.dest = { x: dest.x, z: dest.z };
      st.panic = P.panic0;
      st.hudD = Math.hypot(dest.x - start.x, dest.z - start.z); // hud() không nhận K → tick nhét sẵn
      st.hudP = P.panic0;
      st.lastImp = (K.ctx.state && K.ctx.state.impact && K.ctx.state.impact.t) || 0;
      st.impT = -99; // thời điểm (st.mt) của va chạm gần nhất
      st.warn55 = false; st.warn85 = false;
      // SUA mục 5: đồng hồ nhiệm vụ chạy khi đang trên xe (st.mt); st.t vẫn
      // là thời gian thực do khung cộng, chỉ dùng cho nhịp nhắc khi xuống xe.
      st.mt = 0; st.wasOn = true; st.remindAt = -99;
      // LOI #56 / GOPY mục C: anh khách (người phát nhiệm vụ) đứng ở điểm đón vẫy
      // tay; đồng hồ 08:00 + thanh hoảng loạn chỉ chạy sau khi anh ấy thực sự NGỒI
      // SAU trên yên. Không có rig (headless) thì giữ hành vi cũ: khách chỉ là text.
      st.dropping = false;
      const bs = K.kerb(spot);   // khách đứng vỉa hè, không giữa lòng đường
      st.pick = { x: bs.x, z: bs.z };
      st.phase = 'pickup';
      st.h = K.pax({ x: bs.x, z: bs.z, tpl: 4, palette: { shirt: 0x35507e }, name: 'khách' });
      if (st.h) {
        K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18, label: 'Đón khách' }]);
      } else {
        st.phase = 'ride';
        K.setBeacon([{ x: dest.x, z: dest.z, color: K.KIT.uiGold, h: 26 }]);
      }
      try { st.dong = rushHour(K.ctx, st.start, st.dest); } catch (e) { st.dong = null; }
      try { st.cor = rushCor(K, st.start, st.dest); } catch (e) { st.cor = null; }
      // VIEC ch3m11 (hình mới): phố giờ cao điểm từ kho — dãy cửa hàng, cột điện
      // chằng dây, hàng rau, ô che, rào chắn, cọc tiêu + người bán. Headless trả null.
      try { st.hinh = rushHinh(K, st); } catch (e) { st.hinh = null; }
      K.toast('8h sáng, đường đông nghẹt. Khách muộn họp rồi.',
        '8 AM rush hour — the client is already late.', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      if (st.dong) st.dong.tick(h);
      // LOI #56: pha đón — khách chưa lên xe thì đồng hồ/hoảng loạn đóng băng,
      // beacon chỉ vào điểm đón; lên xe chậm gần khách là anh ấy tự trèo lên.
      if (st.phase === 'pickup') {
        const hp = st.h;
        if (!hp || hp.gone) {           // bảo hiểm: handle biến mất → chạy như bản cũ
          st.phase = 'ride';
          K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
          return;
        }
        if (hp.st === 'wait' && K.dist(st.pick.x, st.pick.z) < 13 && K.speed() < 10 && K.onScooter()) {
          hp.board({
            onSeated: () => {
              if (st.phase !== 'pickup') return;
              st.phase = 'ride';
              K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
              K.toast('Anh khách lên xe rồi: "Đi nhanh giúp anh! Anh bám chắc rồi!"',
                'The client is on board — "Speed, please! Hold on tight to the handlebar."', '#8aff6a');
            },
          });
        }
        return;
      }
      // LOI #56: đồng hồ + hoảng loạn chỉ chạy khi khách ĐANG trên yên. Khách đang
      // tới/trèo (toBike/climb) hoặc vừa bị bỏ lại ở lề (off/idle): đóng băng, gần
      // xe + dừng lại thì đón tiếp tục (board từ 'idle' cũng được).
      const hf = st.h;
      if (hf && !hf.gone && hf.st !== 'seat') {
        if (!st.dropping) {
          if (hf.st === 'idle' && K.dist(hf.grp.position.x, hf.grp.position.z) < 13
            && K.onScooter() && K.speed() < 10) hf.board({});
          if (st.t - (st.remindAt === undefined ? -99 : st.remindAt) >= 8) {
            st.remindAt = st.t;
            const back = hf.st === 'wait' || hf.st === 'home';
            K.toast(back
              ? 'Bỏ quên khách rồi! Quay lại đón anh ấy đã.'
              : 'Khách chưa lên xe. Dừng lại sát chỗ anh ấy đã.',
            back
              ? 'The client is still at the pickup point — go back and pick him up to continue.'
              : 'The passenger is not seated yet — stop near him so he can get on.', '#ffd166');
          }
        }
        return;
      }
      if (!bikeGate(h, st, K)) return; // SUA mục 5: xuống xe là đóng băng
      const spd = K.speed();

      // VIEC ch3m11 b1/b7: mặt đường là sân chơi duy nhất — vỉa hè, bãi cỏ, phố nhánh
      // không leo được. Chạm mép thì trượt dọc mép: vận tốc hướng ra ngoài bị triệt,
      // thêm ít lực cản cho chậm lại; không giật, không quay ngang, không ném xe.
      // Không tính quẹt, không phạt. Đi bộ thì không giữ gì cả.
      // b7: đo ngang theo TIM CỦA TỪNG Cạnh chính, không theo đường thẳng start→dest —
      // điểm đón khách lệch khỏi tim đường gần 1 m ở đầu tây, nên giới hạn theo hệ
      // trục tuyến cũ để xe leo lên mép vỉa hè phía nam tới ~0,8 m ngay đoạn đầu
      // (YÊU CẦU 6: không vượt mép đường quá 0,3 m). Chọn đoạn cạnh gần xe nhất
      // (t kẹp trong đoạn thật — miệng ngã tư vẫn thuộc lòng đường chính nó nối vào),
      // giới hạn = hw của cạnh đó, đẩy ngược theo pháp tuyến ngang của chính cạnh đó.
      const vst = K.ctx.player.state, v = vst.vehicle && vst.vehicle.state;
      if (v && st.cor) {
        let bg = null, bpx = 0, bpz = 0, bd = 1e18;
        for (const g of st.cor.segs) {
          let t = (v.x - g.ax) * g.ux + (v.z - g.az) * g.uz;
          if (t < 0) t = 0; else if (t > g.len) t = g.len;
          const px = v.x - (g.ax + g.ux * t), pz = v.z - (g.az + g.uz * t);
          const d2 = px * px + pz * pz;
          if (d2 < bd) { bd = d2; bg = g; bpx = px; bpz = pz; }
        }
        if (bg) {
          const enx = bg.uz, enz = -bg.ux;               // đơn vị ngang của CHÍNH cạnh này
          const lat = bpx * enx + bpz * enz;             // xe so với tim cạnh
          const over = Math.abs(lat) - bg.hw;
          if (over > 0) {
            const sg = lat >= 0 ? 1 : -1, ox = enx * sg, oz = enz * sg;
            v.x -= ox * (over + 0.02); v.z -= oz * (over + 0.02);
            const out = v.vx * ox + v.vz * oz;
            if (out > 0) { v.vx -= ox * out; v.vz -= oz * out; }
            const dr = Math.max(0.5, 1 - 2 * h);   // trượt mép: chậm lại một chút
            v.vx *= dr; v.vz *= dr;
            st.scrapeT = (st.scrapeT || 0) + h;
            if (st.scrapeT > 0.5 && st.t - (st.kerbAt === undefined ? -99 : st.kerbAt) >= 6) {
              st.kerbAt = st.t;
              K.toast('Vỉa hè của người đi bộ! Lách trong đường thôi.',
                'The pavement is for pedestrians! Weave inside the road.', '#ffd166');
            }
          } else st.scrapeT = 0;
        }
      }

      // va chạm: ctx.state.impact.t đổi giá trị = một cú va chạm mới
      const imp = K.ctx.state && K.ctx.state.impact;
      if (imp && imp.t !== st.lastImp) {
        st.lastImp = imp.t;
        const again = st.mt - st.impT < 1.5;       // still the same bump
        st.impT = st.mt;
        if (!again && !(imp.kind === 'vehicle' && imp.fault === 'npc')) {
          st.panic = K.clamp(st.panic + P.panicHit, 0, 100);
          st.quet = (st.quet || 0) + 1;
          if (st.quet > P.maxQuet) { rushAgain(st, def, K); return; }
          K.toast('Quẹt xe ' + st.quet + '/' + P.maxQuet + '! Anh khách ôm chặt lấy Minh.', 'Bump ' + st.quet + '/' + P.maxQuet + '! The client holds on tight.', '#ff4d6d');
        }
      }

      // thanh hoảng loạn: đứng yên thì tăng, đi trơn tru thì giảm
      if (spd < 1) st.panic = K.clamp(st.panic + P.panicIdle * h, 0, 100);
      else if (spd >= P.smoothSpeed && st.mt - st.impT > P.smoothGrace)
        st.panic = K.clamp(st.panic - P.panicSmooth * h, 0, 100);

      if (!st.warn55 && st.panic >= 55) {
        st.warn55 = true;
        K.toast('Anh khách gọi sếp: "Em đang trên đường rồi ạ." Nói thật đấy, anh ấy ở trên đường nãy giờ.',
          'The client calls his boss: "I\'m on my way." — he has been on the way for ages.', '#ffd166');
      }
      if (!st.warn85 && st.panic >= 85) {
        st.warn85 = true;
        K.toast('Anh khách không giục nữa. Anh ấy bắt đầu soạn đơn xin nghỉ việc.',
          'The client has stopped believing in the next kilometre.', '#ff4d6d');
      }

      // đồng hồ trong nhiệm vụ: 08:00 → 08:30 ánh xạ với P.time (chỉ chạy khi trên xe)
      if (st.mt >= P.time) { K.fail(); return; }

      // tới nơi
      const d = K.dist(st.dest.x, st.dest.z);
      st.hudD = d; st.hudP = st.panic;
      if (d < P.destR && spd < P.arriveSpeed) {
        // LOI #56: tới nơi — khách xuống xe, bước vào lề RỒI mới tính bo + hiện kết.
        // (Đồng hồ/hoảng loạn đã đóng băng từ lúc alight nên tiền bo chốt đúng lúc tới.)
        const finish = () => {
          const tip = Math.round((P.tipBase * (1 - 0.75 * st.panic / 100)) / 1000) * 1000;
          // B3: tip only on the FIRST win (same save.paid gate as succeed)
          if (tip > 0 && K.save.paid.indexOf(def.id) < 0) {
            K.addMoney(tip);
            K.toast('Tiền bo: +' + Math.round(tip / 1000) + 'k — hoảng loạn ' +
              Math.round(st.panic) + '%',
              'Tip: +' + Math.round(tip / 1000) + 'k — panic ' + Math.round(st.panic) + '%',
              '#8aff6a');
          } else {
            K.toast('Khách xuống xe, không nói một lời, cũng không bo một đồng.',
              'The client gets off without a word. No tip.', '#ff4d6d');
          }
          K.succeed();
        };
        const hh = st.h;
        if (!st.dropping && hh && !hh.gone && hh.st === 'seat') {
          st.dropping = true;
          hh.alight({
            after: () => {
              st.dropping = false;
              if (st.phase !== 'ride') return;   // nhiệm vụ đã đổi/kết giữa chừng
              finish();
            },
          });
          return;
        }
        if (st.dropping) return;
        finish();
        return;
      }
    },

    end(st) { if (st.dong) st.dong.end(); st.dong = null; if (st.hinh && st.hinh.dispose) st.hinh.dispose(); st.hinh = null; },

    hud(st, def, en) {
      const P = def.params;
      const mt = st.mt || 0; // SUA mục 5: đồng hồ hiển thị theo thời gian trên xe
      const mm = String(Math.floor(Math.min(1, mt / P.time) * 30)).padStart(2, '0');
      // bar 0..1 theo hợp đồng — kẹp lại cho chắc khi mt hơi vượt P.time
      const bar = Math.max(0, Math.min(1, 1 - mt / P.time));
      return en
        ? { prog: '08:' + mm + ' · bumps ' + (st.quet || 0) + '/' + P.maxQuet, bar }
        : { prog: '08:' + mm + ' · quẹt xe ' + (st.quet || 0) + '/' + P.maxQuet, bar };
    },
  },

  // ---- 12. Ét o ét ngày mưa: lội đoạn ngập, giữ tốc độ trong dải ----
  // quá chậm → chết máy, quá nhanh → tạo sóng; TỔNG 3 lần (chết máy + sóng) là thua.
  // Mưa: bật bằng API thời tiết có sẵn (forceRain), trả lại như cũ trong end.
  ch3_flood: {
    init(st, def, spot, K) {
      const P = def.params, L = K.LAYOUT;
      const pois = (K.ctx.city && K.ctx.city.pois) || {};
      const rowZ = (pois.modern && pois.modern.z) || (L.modern.z0 + L.modern.z1) / 2;
      st.rowZ = rowZ;
      st.zx0 = L.modern.x0 + P.zonePad0;
      st.zx1 = L.modern.x1 - P.zonePad1;
      st.stalls = 0; st.waves = 0; st.lowT = 0; st.hiT = 0;
      st.warned = false; st.cleaned = false; st.rainForced = false;
      st.graceT = 0; st.lastPx = null; // code131: unfair-stall guard state
      st.end = K.snapPoint(L.modern.x1 - 60, rowZ);
      st.hudP = 0;
      // mốc lội nước chia đều đoạn ngập (mặc định 3 mốc 25/50/75%):
      // phải băng qua TỪNG mốc khi ở trong làn nước mới được tính —
      // chạy phố song song ngoài làn lách tới đích là không thắng (SUA mục 3).
      st.cps = [];
      for (let i = 1; i <= P.cpN; i++) st.cps.push(st.zx0 + (i / (P.cpN + 1)) * (st.zx1 - st.zx0));
      st.cpIdx = 0; st.prevPx = null; st.endHinted = false;
      // SUA mục 5: đồng hồ nhiệm vụ chạy khi đang trên xe (st.mt)
      st.mt = 0; st.wasOn = true; st.remindAt = -99;
      // bật mưa nếu trời đang không mưa (đang mưa rồi thì giữ nguyên, end không đụng)
      const w = K.ctx.weather;
      if (w && w.forceRain && w.isRaining && !w.isRaining()) {
        w.forceRain(P.rainSec);
        st.rainForced = true;
      }
      // đạo cụ: 4 vũng nước trải dọc đoạn ngập + 2 hàng phở bên đường
      const seg = (st.zx1 - st.zx0) / 4;
      for (let i = 0; i < 4; i++) K.addProp(makePuddle(K, seg - 6, 10), st.zx0 + (i + 0.5) * seg, rowZ);
      K.addProp(makePhoStall(K), st.zx0 + 45, rowZ - 10);
      K.addProp(makePhoStall(K), st.zx1 - 55, rowZ + 10);
      K.setBeacon([
        { x: st.end.x, z: st.end.z, color: K.KIT.uiGold, h: 22 },
      ].concat(st.cps.map((cx) => ({ x: cx, z: rowZ, color: K.KIT.uiGreen, h: 10 }))));
      K.toast('Mưa rồi — đoạn ngập trước mặt, phải qua đủ ' + st.cps.length +
        ' mốc giữa chỗ nước. Đi đều ga, đừng nhanh quá cũng đừng chậm quá.',
        'Rain is on — flooded stretch ahead with ' + st.cps.length +
        ' checkpoints to cross in the lane. Feather the throttle, hold the speed band.', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      if (!bikeGate(h, st, K)) return; // SUA mục 5: xuống xe là đóng băng
      const px = K.px(), pz = K.pz(), spd = K.speed();
      // code131: westward drift = being bulldozed backwards or reversing —
      // the stall counter must not eat strikes for that (speed is unsigned).
      const drift = st.lastPx == null ? 0 : (st.lastPx - px) / Math.max(h, 1e-4);
      st.lastPx = px;
      st.hudP = K.clamp((px - st.zx0) / (st.zx1 - st.zx0), 0, 1);
      floodClearLane(st, def, K, px, pz, h); // code131: keep the lane clear
      if (st.mt >= P.time) { restoreRain(st, K); K.fail(); return; }

      if (!st.warned && px > st.zx0 - 20 && Math.abs(pz - st.rowZ) < 45) {
        st.warned = true;
        K.toast('Vào chỗ ngập rồi. Giữ tốc độ trong khoảng: ' +
          kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h.',
          'Water up to the kickstand — allowed band: ' +
          kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h.', '#ffd166');
      }

      const inZone = px > st.zx0 && px < st.zx1 && Math.abs(pz - st.rowZ) < P.laneTol;
      if (inZone) {
        if (st.graceT > 0) st.graceT -= h; // code131: post-stall grace window
        // chết máy: quá chậm
        if (spd < P.minSpd) {
          st.lowT += h;
          if (st.lowT >= P.stallHold) {
            // code131: a stall only counts when the water is really the cause —
            // not when a vehicle/ped blocks the way, the player is pushed or
            // reversing backwards, or the last strike is still in its grace.
            if (drift > 0.6 || st.graceT > 0 || floodObstacleNear(K, px, pz, 7.5)) {
              st.lowT = 0;
            } else {
              st.lowT = -1.5; st.stalls++; st.graceT = 3;
              // lỗi tính TỔNG (chết máy + sóng): đúng "Sai 3 lần là toi" (SUA mục 4)
              const total = st.stalls + st.waves;
              K.toast('Chết máy giữa dòng nước! (' + total + '/' + P.strikes + ')',
                'Stalled in the middle of the water! (' + total + '/' + P.strikes + ')', '#ff4d6d');
              if (total >= P.strikes) { restoreRain(st, K); K.fail(); return; }
            }
          }
        } else if (st.lowT < 0) st.lowT = Math.min(0, st.lowT + h * 2);
        else st.lowT = 0;
        // tạo sóng: quá nhanh
        if (spd > P.maxSpd) {
          st.hiT += h;
          if (st.hiT >= P.waveHold) {
            st.hiT = -1.2; st.waves++;
            const total = st.stalls + st.waves; // lỗi tính TỔNG (SUA mục 4)
            K.toast('Ga mạnh quá, sóng tạt ướt cả hàng phở! (' + total + '/' + P.strikes + ')',
              'Full throttle — your wave soaks the pho stall! (' + total + '/' + P.strikes + ')', '#ff4d6d');
            if (total >= P.strikes) { restoreRain(st, K); K.fail(); return; }
          }
        } else if (st.hiT < 0) st.hiT = Math.min(0, st.hiT + h * 2);
        else st.hiT = 0;
      } else { st.lowT = Math.max(0, st.lowT); st.hiT = Math.max(0, st.hiT); }

      // mốc lội nước: chỉ tính khi băng qua vạch MÀ đang ở trong làn
      // (|pz - rowZ| < laneTol). Chạy song song ngoài làn sẽ không đếm mốc nào.
      // Lên xe lại (SUA mục 5): đồng bộ vạch về vị trí hiện tại, không đếm nhầm.
      if (st.prevPx === null || st.resyncPx) { st.prevPx = px; st.resyncPx = false; st.lastPx = null; }
      if (st.cpIdx < st.cps.length && st.prevPx < st.cps[st.cpIdx] && px >= st.cps[st.cpIdx] &&
        Math.abs(pz - st.rowZ) < P.laneTol) {
        st.cpIdx++;
        K.toast('Mốc lội nước ' + st.cpIdx + '/' + st.cps.length + ' — qua được rồi.',
          'Water checkpoint ' + st.cpIdx + '/' + st.cps.length + ' — through it.', '#ffd166');
      }
      st.prevPx = px;

      // tới điểm cuối đoạn ngập: chưa qua đủ mốc thì chưa thắng, nhắc quay lại lội qua làn
      const d = K.dist(st.end.x, st.end.z);
      if (d < P.endR && spd < P.arriveSpeed) {
        if (st.cpIdx >= st.cps.length) { restoreRain(st, K); K.succeed(); return; }
        if (!st.endHinted) {
          st.endHinted = true;
          K.toast('Chưa lội xong đâu, phải qua đủ ' + st.cps.length +
            ' mốc giữa chỗ nước mới được tính. Quay lại đi!',
            'Not through the flood yet — cross all ' + st.cps.length +
            ' water-lane checkpoints first. Turn back and ride through the lane!', '#ff4d6d');
        }
      }
    },

    hud(st, def, en) {
      const P = def.params;
      const prog = st.hudP || 0;
      const strikes = st.stalls + st.waves;
      const cpN = st.cps ? st.cps.length : P.cpN;
      const cp = st.cpIdx || 0;
      const band = kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h';
      return en
        ? { prog: 'Flooded stretch · checkpoints ' + cp + '/' + cpN + ' · keep ' + band + ' · ' + Math.round(prog * 100) + '% · mistakes ' + strikes + '/' + P.strikes, bar: prog }
        : { prog: 'Đoạn ngập · mốc ' + cp + '/' + cpN + ' · giữ ' + band + ' · ' + Math.round(prog * 100) + '% · lỗi ' + strikes + '/' + P.strikes, bar: prog };
    },

    end(st, def, K) { restoreRain(st, K); },
  },

  // ---- 13. Sóng xanh: chạy một mạch — không dừng hẳn quá ~1s, không vượt đèn ----
  // lightsAt() có thể trả null (không có cột đèn) => coi là không có đèn, cho qua (theo CHUNG).
  // Khả thắng (mô phỏng ở smoke test T11): chu kỳ 26s = xanh 10 + vàng 3 + đỏ 13,
  // mỗi ngã có pha lệch riêng. Cổng cách nhau 62m; gặp đỏ thì nhả ga lăn chậm
  // (giữ trên ngưỡng dừng) canh giờ, gặp xanh/vàng thì bấm ga — không bao giờ dừng hẳn.
  ch3_wave: {
    init(st, def, spot, K) {
      const P = def.params, L = K.LAYOUT;
      const rowZ = L.oq.z1 - L.oqStreet;            // hàng phố cổ j=1 (Đại Cồ Việt thay thế)
      const startX = L.oq.x0 + 25;
      // cổng = cột đèn gần hàng này và phía đông điểm đầu, lấy từ city.lightsPoles;
      // không có đủ cột thì rải lại theo oqStreet — không hard-code tọa độ.
      // SUA mục 17: beacon/cổng đặt GIỮA LÒNG ĐƯỜNG (rowZ), không phải chân cột
      // đèn bên lề bắc — mép lề hàng này có hàng xe đẩy chắn mất tuyến, dẫn
      // beacon lên lề là xe khựng vào hàng xe ngay đầu tuyến (đo được bằng
      // mission.py). Cột đèn thật vẫn lưu trong g.pz để soi đèn theo pz.
      const poles = (K.ctx.city && K.ctx.city.lightsPoles) || [];
      let gates = poles
        .filter((p) => Math.abs(p.z - rowZ) < 12 && p.x > startX + 12 && p.x <= L.oq.x1 + 5)
        .map((p) => ({ x: p.x, z: rowZ, pz: p.z }))
        .sort((a, b) => a.x - b.x);
      if (gates.length < 5) {
        gates = [];
        for (let x = L.oq.x0 + L.oqStreet; x <= L.oq.x1 + 1; x += L.oqStreet)
          gates.push({ x, z: rowZ, pz: rowZ + 5.8 });
      }
      // code133: tuyến rút còn ~60% cho đỡ lặp — phần cuối phố để cho nhiệm vụ khác
      if (gates.length > 5) gates = gates.slice(0, Math.max(4, Math.round(gates.length * 0.6)));
      const start = K.snapPoint(startX, rowZ);
      st.rowZ = rowZ; st.gates = gates; st.gate = 0;
      // code133: chuỗi "Xanh x2, x3…" — qua cổng lúc xanh cộng chuỗi, đèn khác đứt
      st.combo = 0; st.best = 0;
      st.prevPx = start.x; st.stopT = 0; st.moved = false;
      // SUA mục 5: đồng hồ nhiệm vụ chạy khi đang trên xe (st.mt)
      st.mt = 0; st.wasOn = true; st.remindAt = -99;
      // SUA mục 17: graceT = cửa thứ tha vài giây đầu sau khi lăn bánh (va nhẹ
      // chưa tính thua); hudSec = số giây pha đèn hiện trên HUD (-1 = chưa rõ);
      // ls* = bộ tự canh pha đèn dự phòng khi không có addon redlight
      st.graceT = 0; st.hudSec = -1; st.lsS = null; st.lsT0 = 0; st.lsSeen = false;
      st.hudG = 1; st.hudD = gates.length ? Math.max(0, Math.round(gates[0].x - start.x)) : 0; st.hudS = null;
      if (gates.length) K.setBeacon([gateBeacon(gates[0], lightState(K, gates[0], P.checkR), K)]);
      // code133: chướng ngại giữa đường — buýt tấp bến đỗ sát làn bắc (có collider,
      // phải lách), ba gác từ từ tấp vào làn nam khi khách tới gần. Đạo cụ dọn
      // bằng clearProps cuối nhiệm vụ; collider buýt/ba gác gỡ ở hook end.
      st.waveCols = [];
      if (gates.length > 2) {
        const span = gates[gates.length - 1].x - gates[0].x;
        const busX = gates[0].x + span * 0.42, trikeX = gates[0].x + span * 0.72;
        const busZ = rowZ - 3.4, trikeZ0 = rowZ + 5.0, trikeZ1 = rowZ + 2.2;
        K.addProp(makeWaveBus(K), busX, busZ);
        st.trikeProp = K.addProp(makeWaveTrike(K), trikeX, trikeZ0);
        st.trikeX = trikeX; st.trikeZ1 = trikeZ1; st.trikeIn = false; st.trikeDir = 0;
        // code133: collider chỉ khi có thành phố thật (stub smoke không có)
        const cols = K.ctx.city && K.ctx.city.colliders;
        if (cols) {
          st.waveCols.push(cols.add([busX - 3.5, 0, busZ - 1.3], [busX + 3.5, 2.4, busZ + 1.3]));
          st.waveCols.push(cols.add([trikeX - 1.2, 0, trikeZ1 - 0.8], [trikeX + 1.2, 1.5, trikeZ1 + 0.8]));
        }
      }
      K.toast('Tùng Bốc Đầu: "Luật đây: chạy một mạch hết tuyến. Dừng quá một giây, xuống xe hay vượt đèn đỏ là thua. Mày thắng thì tao bao cà phê."',
        'Tung: "Green wave: roll through, hit the gas only on green — a full stop over a second, getting off the bike, or a red light and you lose. Coffee is on me."', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      // SUA V2 mục 2: đã lăn bánh mà xuống xe = THUA NGAY (check trước
      // bikeGate) — hết lách bằng cách xuống xe chờ đèn xanh rồi lên lại.
      // Xuống xe khi chưa lăn bánh vẫn là đóng băng như cũ (bikeGate).
      if (st.moved && !(K.onScooter && K.onScooter())) {
        K.toast('Tùng Bốc Đầu: "Đang chạy mà xuống xe à? Thua rồi nhé!"',
          'Dismounted while rolling — the green wave waits for no one!', '#ff4d6d');
        K.fail(); return;
      }
      if (!bikeGate(h, st, K)) return; // SUA mục 5: xuống xe là đóng băng
      const px = K.px(), pz = K.pz(), spd = K.speed();
      // lên xe lại: đồng bộ vạch cổng về vị trí hiện tại — KHÔNG để prevPx = null
      // (null < g.x ép về 0 => kích hoạt cổng giả ngay khi vừa vượt vạch)
      if (st.resyncPx) { st.prevPx = px; st.resyncPx = false; }
      // SUA mục 17: vừa lăn bánh thì mở cửa thứ tha P.grace giây — va xe đẩy,
      // đèn tắt, ai đó chặn đầu… chưa kịp thắng đã xử thua ngay là oan
      if (!st.moved && spd > 1) { st.moved = true; st.graceT = P.grace || 0; }
      if (st.graceT > 0) st.graceT = Math.max(0, st.graceT - h);
      const g = st.gates[st.gate];

      // vừa vượt qua vạch cổng theo hướng đông? xem đèn đúng lúc đó
      if (g && st.prevPx < g.x && px >= g.x && Math.abs(pz - st.rowZ) < P.laneTol) {
        const s = lightState(K, g, P.checkR);
        if (s === 'red') {
          K.toast('Vượt đèn đỏ! Tùng Bốc Đầu: "Thế thì tao cũng làm được. Không tính!"',
            'Ran a red light!', '#ff4d6d');
          K.fail(); return;
        }
        st.gate++;
        K.toast('Đèn ' + st.gate + '/' + st.gates.length + ' — ' + stateLabel(s),
          'Light ' + st.gate + '/' + st.gates.length + ' — ' + stateLabelEn(s), '#8aff6a');
        // code133: qua cổng lúc XANH thì cộng chuỗi, đèn khác là đứt; chuỗi từ x2
        // thì có chữ to dần + tiếng còi reo
        st.combo = s === 'green' ? (st.combo || 0) + 1 : 0;
        st.best = Math.max(st.best || 0, st.combo);
        if (st.combo >= 2) {
          K.cue('Xanh x' + st.combo + '!', 'Green x' + st.combo + '!', '#8aff6a', 0.9, 0.45 + Math.min(st.combo, 5) * 0.05);
          try { if (K.ctx.audio && K.ctx.audio.honk) K.ctx.audio.honk(); } catch (e) { /* tắt tiếng */ }
        }
        if (st.gate >= st.gates.length) { K.succeed(); return; }
      }
      st.prevPx = px;

      // code133: ba gác từ từ tấp vào làn khi khách tới gần (~38m) — thấy nó
      // là lách kịp; collider đã đặt sẵn ở vị trí tấp xong
      if (st.trikeProp && !st.trikeIn && px > st.trikeX - 38) st.trikeIn = true;
      if (st.trikeIn && st.trikeDir === 0 && st.trikeProp.position.z > st.trikeZ1) {
        st.trikeDir = 1;
        K.toast('Xe ba gác tạt ra giữa đường, lách qua đi!',
          'A slow cargo trike pulls into your lane — weave past!', '#ffd166');
      }
      if (st.trikeDir === 1 && st.trikeProp) {
        st.trikeProp.position.z = Math.max(st.trikeZ1, st.trikeProp.position.z - h * 1.1);
        if (st.trikeProp.position.z <= st.trikeZ1) st.trikeDir = 0;
      }

      // đèn của cổng kế tiếp: dẫn beacon, fed HUD và luật dừng
      const ng = st.gates[st.gate];
      const ns = ng ? lightState(K, ng, P.checkR) : null;
      st.hudG = Math.min(st.gate + 1, st.gates.length);
      st.hudS = ns;
      st.hudSec = lightSeconds(K, st, ng); // SUA mục 17: -1 = chưa rõ, không hiện
      st.hudD = ng ? Math.max(0, Math.round(ng.x - px)) : 0;
      if (ng) K.setBeacon([gateBeacon(ng, ns, K)]);

      // luật sóng xanh: đã lăn bánh thì dừng hẳn quá ~1 giây ở BẤT KỲ đâu là
      // mất — kể cả lúc đèn đỏ. Gặp đỏ thì giảm tốc, canh giờ, không dừng.
      // SUA mục 17: trừ cửa thứ tha P.grace giây đầu sau khi lăn bánh — mới
      // lăn bánh mà va nhẹ rồi dừng lại chưa tính thua.
      if (st.moved && spd < P.stopSpd && st.graceT <= 0) {
        st.stopT += h;
        if (st.stopT >= P.stopHold) {
          K.toast('Tùng Bốc Đầu: "Dừng lại làm gì, ngắm cảnh à? Thua rồi nhé!"',
            'Came to a full stop mid-route — the green wave has no brakes!', '#ff4d6d');
          K.fail(); return;
        }
      } else {
        st.stopT = Math.max(0, st.stopT - h * 1.5);
      }

      if (st.mt >= P.time) { K.fail(); return; }
    },

    hud(st, def, en) {
      const total = st.gates.length || 1;
      const lbl = en ? stateLabelEn(st.hudS) : stateLabel(st.hudS);
      // SUA mục 17: gắn thêm số giây của pha đèn — "ĐỎ (xanh sau 8s)" /
      // "XANH (còn 6s)"; chưa canh được giây (hudSec < 0) thì chỉ hiện màu
      const sec = st.hudSec;
      let secTxt = '';
      if (sec != null && sec >= 0) {
        const n = Math.ceil(sec);
        secTxt = st.hudS === 'red'
          ? (en ? ' (green in ' + n + 's)' : ' (xanh sau ' + n + 's)')
          : (en ? ' (' + n + 's left)' : ' (còn ' + n + 's)');
      }
      const tip = en ? ' — never stop, time it' : ' — đừng dừng, canh giờ mà chạy';
      // code133: chuỗi xanh đang chạy thì hiện luôn trên HUD
      const combo = (st.combo || 0) >= 2 ? (en ? ' · Green x' + st.combo : ' · Xanh x' + st.combo) : '';
      return en
        ? { prog: 'Light ' + st.hudG + '/' + total + ' · ' + st.hudD + 'm · ' + lbl + secTxt + combo + tip, bar: (st.hudG - 1) / total }
        : { prog: 'Đèn ' + st.hudG + '/' + total + ' · còn ' + st.hudD + 'm · ' + lbl + secTxt + combo + tip, bar: (st.hudG - 1) / total };
    },

    end(st, def, K) {
      // code133: gỡ collider buýt/ba gác (đạo cụ được clearProps dọn sẵn)
      for (const c of st.waveCols || []) {
        try { K.ctx.city.colliders.remove(c); } catch (e) { /* remove idempotent */ }
      }
    },
  },

  // ---- 14. Giọng nói trong sương: sương dày, cô gái chỉ đường từng chặng ----
  // SUA V3 (code139): RÚT NGẮN tuyến còn nửa vành hồ — 3 mốc (xuất phát, giữa,
  // cuối), 2 chặng; đi chậm ~120-150s thay cho 330-415s của vòng kín 4 chặng
  // (code132 đo). Trong sương có hai chuyện: ngã rẽ GIỌNG LẠ (FORK_TALK — theo
  // giọng lạ thì vòng lại một đoạn ngắn, không fail) và xe ngược chiều hiện đèn
  // + còi từ xa (fogCarSpawn/fogCarTick) để kịp giảm tốc mà né. Va chạm trong
  // nhiệm vụ luôn kèm nhắc "Đi chậm lại, sương dày lắm!".
  // Tuyến mốc suy ra từ LAYOUT.tayLake rồi snapPoint kéo về nút đường gần nhất
  // — không hard-code tọa độ.
  // "Lạc" = cách MỌI đoạn của tuyến quá lostR trong lostHold giây (đo theo đoạn
  // thẳng tới polyline; không dùng khoảng cách tới điểm vì các mốc cách nhau
  // ~500m). polyline gồm 3 mốc chặng + 2 mốc giữa (mỗi 45°) — khoảng cách lớn
  // nhất từ đường vành hồ tới polyline ~41m, dư mái so với lostR 160. Khi đang
  // theo giọng lạ (st.decoy) thì nới lostR vì điểm vòng cố tình lệch ~80m.
  ch3_fog: {
    init(st, def, spot, K) {
      const P = def.params, tl = K.LAYOUT.tayLake;
      const ringPt = (a) =>
        K.snapPoint(tl.x + Math.cos(a) * tl.rx * 1.1, tl.z + Math.sin(a) * tl.rz * 1.12);
      const a0 = 0.6;                                  // phía Trấn Quốc — đầu đường Thanh Niên
      st.wps = [ringPt(a0), ringPt(a0 + Math.PI / 2), ringPt(a0 + Math.PI)];
      // mốc giữa: xen kẽ giữa hai mốc chặng (mỗi 45°) — không phải điểm đến,
      // không kích hoạt thoại/chặng, chỉ cho polyline bám sát vành hồ.
      st.line = [st.wps[0], ringPt(a0 + Math.PI / 4), st.wps[1],
        ringPt(a0 + (3 * Math.PI) / 4), st.wps[2]];
      st.wp = 1; st.lostT = 0; st.warned = false;
      st.done = false; st.picked = false; st.cleaned = false;
      st.fork = findFork(st, K); st.forkDone = !st.fork; st.forkPicked = false;
      st.carDone = false; st.car = null; st.decoy = null;
      // va chạm: nhớ mức impact lúc vào để chỉ báo khi nó NHẢY (crash mới)
      st.impT = (K.ctx.state && K.ctx.state.impact && K.ctx.state.impact.t) || 0;
      st.impAt = -99;
      st.hudL = 0; st.hudD = 0;
      // chơi lại thì mốc giữa nói câu khác (đổi theo lượt chơi) — mỗi lượt một giọng
      K.save.ch3 = K.save.ch3 || {};
      st.run = K.save.ch3.fogRuns || 0;
      K.save.ch3.fogRuns = st.run + 1;
      const sc = K.ctx.scene;
      st.fogOn = !!(sc && sc.fog);
      st.fog0 = st.fogOn ? sc.fog.density : null;
      K.setBeacon([{ x: st.wps[1].x, z: st.wps[1].z, color: K.KIT.uiGold, h: 14 }]);
      K.toast('Giọng trong sương: "Vòng hồ nhé anh. Chặng nào em chỉ chặng đó."',
        'Fog voice: "Around the lake — each leg, I call the next."', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      if (st.done) return;
      if (st.fogOn && K.ctx.scene && K.ctx.scene.fog) K.ctx.scene.fog.density = P.fogDensity;
      st.hudL = st.wp - 1;
      // va chạm trong sương:impact.t nhảy = có cú đâm mới -> nhắc đi chậm lại
      const imp = K.ctx.state && K.ctx.state.impact;
      const it = (imp && imp.t) || 0;
      if (it !== st.impT) {
        st.impT = it;
        if (st.t - st.impAt > 4) {
          st.impAt = st.t;
          K.toast('Đi chậm lại, sương dày lắm!', 'Slow down — the fog is thick!', '#ff4d6d');
        }
      }
      if (st.wp > 2) return;
      const w = st.wps[st.wp];
      const d = K.dist(w.x, w.z);
      st.hudD = Math.round(d);
      fogCarTick(h, st, def, K);
      // đang theo giọng lạ: tới "đường tắt" thì thoại vũng nước mắm, quay lại tuyến
      if (st.decoy && K.dist(st.decoy.x, st.decoy.z) < P.legR) {
        st.decoy = null;
        K.talk(DECOY_TALK, {
          after: () => K.setBeacon([{ x: st.wps[st.wp].x, z: st.wps[st.wp].z, color: K.KIT.uiGold, h: 14 }]),
        });
        return;
      }
      // tới mốc chặng giữa -> giọng nói chỉ chặng cuối (dialogue tạm dừng game)
      if (st.wp === 1 && d < P.legR) {
        st.wp = 2;
        K.talk(LEG_TALKS[st.run % LEG_TALKS.length], {
          after: () => K.setBeacon([{ x: st.wps[2].x, z: st.wps[2].z, color: K.KIT.uiGold, h: 14 }]),
        });
        return;
      }
      // ngã rẽ giọng lạ: đúng chỗ đường chia hai ngả thật; chọn hướng nào cũng tới, không thua
      if (!st.forkDone && K.dist(st.fork.x, st.fork.z) < P.forkAt) {
        st.forkDone = true;
        fogFork(st, def, K);
        return;
      }
      // xe ngược chiều: đèn + còi từ xa để kịp né (chỉ khi không đang vòng giọng lạ)
      if (st.wp === 2 && !st.carDone && !st.decoy && d < P.carAt) {
        st.carDone = true;
        fogCarSpawn(st, def, K);
      }
      // tới mốc cuối -> màn ba cô gái
      if (d < P.legR) {
        st.done = true;
        fogFinale(st, K);
        return;
      }
      // lạc đường? — khoảng cách gần nhất tới polyline của tuyến (kèm mốc giữa)
      const px = K.px(), pz = K.pz();
      let dm = Infinity;
      for (let i = 0; i < st.line.length - 1; i++) {
        const a = st.line[i], b = st.line[i + 1];
        const dd = distSeg(px, pz, a.x, a.z, b.x, b.z);
        if (dd < dm) dm = dd;
      }
      if (dm > (st.decoy ? P.lostR + 80 : P.lostR)) {
        st.lostT += h;
        if (!st.warned && st.lostT > 6) {
          st.warned = true;
          K.toast('Sương dày quá, lạc rồi! Quay lại đường ven hồ đi!',
            'Thick fog — get back on the lake route!', '#ff4d6d');
        }
        if (st.lostT >= P.lostHold) {
          st.done = true;
          restoreFog(st, K);
          K.fail();
          return;
        }
      } else {
        st.lostT = Math.max(0, st.lostT - h);
      }
    },

    hud(st, def, en) {
      const leg = Math.min((st.hudL || 0) + 1, 2);
      return en
        ? { prog: 'Leg ' + leg + '/2 · ' + (st.hudD || 0) + 'm · thick fog — follow the voice', bar: (st.hudL || 0) / 2 }
        : { prog: 'Chặng ' + leg + '/2 · còn ' + (st.hudD || 0) + 'm · sương dày — theo giọng nói', bar: (st.hudL || 0) / 2 };
    },

    end(st, def, K) { restoreFog(st, K); },
  },

  ch3_date: {
    init(st, def, spot, K) {
      const P = def.params, lk = K.LAYOUT.lake;
      const a0 = Math.atan2((spot.z - lk.z) / (lk.rz * 1.11), (spot.x - lk.x) / (lk.rx * 1.09));
      // 16 mốc vành hồ Gươm; snapPoint đưa về nút đường gần nhất nên có thể
      // trùng nhau -> bỏ mốc trùng (tránh hai mốc liên tiếp cùng một chỗ)
      const wps = [];
      for (let k = 0; k < P.wps; k++) {
        const a = a0 + ((k + 1) * TAU) / P.wps;
        const w = K.snapPoint(lk.x + Math.cos(a) * lk.rx * 1.09, lk.z + Math.sin(a) * lk.rz * 1.11);
        if (!w) continue;
        if (wps.some((q) => Math.hypot(w.x - q.x, w.z - q.z) < 2)) continue;
        wps.push(w);
      }
      if (!wps.length) wps.push(K.snapPoint(lk.x + lk.rx * 1.09, lk.z) || { x: lk.x + lk.rx, z: lk.z });
      st.wps = wps; st.carts = []; st.goal = null;
      st.i = 0;
      // hai xe kem ở 1/3 và 2/3 vòng, tính theo số mốc thật (mốc trùng đã bỏ nên chỉ số cứng có thể không tồn tại)
      st.kemAt = [Math.floor(wps.length / 3), Math.floor((2 * wps.length) / 3)].filter((k, i, a) => k < wps.length && a.indexOf(k) === i);
      st.kemT = 0;
      st.aff = P.aff0;
      st.kem = 0;
      st.evT = 0;
      st.evIdx = 0;
      st.done = false;
      st.hudA = P.aff0; st.hudK = 0; st.hudI = 0;
      // SUA mục 5: chỉ tính tiến độ khi đang trên xe
      st.mt = 0; st.wasOn = true; st.remindAt = -99;
      // LOI #56 / GOPY mục C: cô ấy đứng ở điểm hẹn vẫy tay; vòng hồ + thanh tình
      // cảm chỉ chạy sau khi thực sự lên xe sau. Không rig (headless) → hành vi cũ.
      const bs = K.kerb(spot);   // điểm đón trên vỉa hè, không giữa lòng đường
      st.pick = { x: bs.x, z: bs.z };
      st.phase = 'pickup';
      st.h = K.pax({ x: bs.x, z: bs.z, tpl: 7, palette: { shirt: 0xf2a6c8 }, name: 'cô ấy' });
      // xe kem dọc đường — phải dừng hẳn cạnh xe mới mua được (buyIce)
      for (const k of st.kemAt) {
        const w = wps[k];
        if (!w) continue;
        const ox = w.x - lk.x, oz = w.z - lk.z, ol = Math.hypot(ox, oz) || 1;
        // facing the road, clear of trees and houses, the seller behind it
        const col = K.ctx.city && K.ctx.city.colliders, tx = -oz / ol, tz = ox / ol;
        let cx = w.x + (ox / ol) * 7, cz = w.z + (oz / ol) * 7;
        for (const t of [0, 4, -4, 8, -8, 12, -12]) {
          const qx = w.x + (ox / ol) * 7 + tx * t, qz = w.z + (oz / ol) * 7 + tz * t;
          if (col && (col.query(qx, qz, 1.6) || []).length) continue;
          cx = qx; cz = qz; break;
        }
        const cart = makeIceCart(K); K.addProp(cart, cx, cz); cart.rotation.y = Math.atan2(ox, oz);
        st.carts.push({ x: cx, z: cz, ice: true, sold: false });
        if (K.realPerson) { const p = K.realPerson(0x7fd8c0, 'Chú bán kem'); if (p) { K.addProp(p, cx + (ox / ol) * 1.1, cz + (oz / ol) * 1.1); p.rotation.y = Math.atan2(-ox, -oz); } }
      }
      if (st.h) K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 14, label: 'Đón khách' }]);
      else { st.phase = 'ride'; dateBeacon(st, K); }
      // SUA mục 6: gọi tên người thương đã chọn ở 14 (fallback "Cô ấy")
      K.toast(loveName(K) + ': "Em đứng đây này! Anh dừng sát vào, em lên."', 'Her: "Over here! Stop close, I will hop on."', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      if (st.done) return;
      // LOI #56: pha đón — cô ấy chưa lên xe thì vòng hồ/tình cảm/chủ đề đóng băng
      if (st.phase === 'pickup') {
        const hp = st.h;
        if (!hp || hp.gone) {           // bảo hiểm: handle biến mất → chạy như bản cũ
          st.phase = 'ride';
          dateBeacon(st, K);
          return;
        }
        if (hp.st === 'wait' && K.dist(st.pick.x, st.pick.z) < 13 && K.speed() < 10 && K.onScooter()) {
          hp.board({
            onSeated: () => {
              if (st.phase !== 'pickup') return;
              st.phase = 'ride';
              dateBeacon(st, K);
              K.toast(loveName(K) + ': "Em ôm chặt anh nhé... tại gió to thôi đấy."',
                'Her: "Hold on tight — the wind off the lake is strong."', '#ffd166');
            },
          });
        }
        return;
      }
      // LOI #56: tình cảm/mốc vòng hồ chỉ chạy khi cô ấy ĐANG ngồi sau. Vừa xuống
      // lề (offMax...) thì đứng chờ ở đó; người chơi dừng gần + trên xe → lên tiếp.
      const hf = st.h;
      if (hf && !hf.gone && hf.st !== 'seat') {
        if (hf.st === 'idle' && K.dist(hf.grp.position.x, hf.grp.position.z) < 13
          && K.onScooter() && K.speed() < 10) hf.board({});
        st.hudA = st.aff; st.hudK = st.kem; st.hudI = st.i;
        return;
      }
      if (!bikeGate(h, st, K)) return; // SUA mục 5: xuống xe là đóng băng
      const spd = K.speed();
      // tình cảm tụt dần khi cứ chạy mà không chịu nói chuyện
      if (spd > P.moveSpeed) {
        if (st.evIdx < TOPIC_SETS.length) st.aff = K.clamp(st.aff - P.affDecay * h, 0, 100);   // hết chuyện để hỏi thì không trừ oan
        st.evT += h;
      }
      st.hudA = st.aff; st.hudK = st.kem; st.hudI = st.i;
      // tình cảm về 0: cô ấy xuống xe giữa đường = hỏng buổi hẹn, không tiền công, được hẹn lại
      if (st.aff <= 0) {
        st.done = true;
        const fin = () => K.fail();
        const hh = st.h;
        if (hh && !hh.gone && hh.st === 'seat') hh.alight({ after: fin });
        else fin();
        return;
      }
      // vòng hồ: đi chiều nào cũng tính; kem mua ở xe nào trước cũng được
      buyIce(h, st, def, K);
      for (const w of st.wps) if (!w.been && K.dist(w.x, w.z) < P.wpR) { w.been = true; st.i++; }
      st.hudI = st.i; st.hudK = st.kem;
      if (st.i >= st.wps.length && st.carts.every((c) => c.sold)) {
        st.done = true;
        K.save.ch3 = K.save.ch3 || {};
        K.save.ch3.affection = Math.round(st.aff);
        K.persist();
        // LOI #56: đủ một vòng — cô ấy xuống xe, bước vào lề rồi mới hiện kết.
        const fin = () => K.succeed([{
          sp: '',
          vi: 'Đủ một vòng hồ, hết hai cây kem. Cô ấy xuống xe rồi mà cứ đứng đấy, chưa chịu về.',
        }]);
        const hh = st.h;
        if (hh && !hh.gone && hh.st === 'seat') hh.alight({ after: fin });
        else fin();
        return;
      }
      dateBeacon(st, K);
      // cứ ~30s chạy tới là cô ấy đưa một chủ đề — chọn 1/3 để giữ tình cảm
      if (st.i < st.wps.length && spd > P.moveSpeed && st.evT >= P.topicEvery && st.evIdx < TOPIC_SETS.length) {
        st.evT = 0;
        const set = TOPIC_SETS[topicFrom % TOPIC_SETS.length];
        st.evIdx++; topicFrom++;
        let fired = false;
        const pick = (c) => {
          if (fired) return;
          fired = true;
          const ch = c && typeof c.d === 'number' ? c : set.choices[1];   // headless: mặc định đáp án giữa
          st.aff = K.clamp(st.aff + ch.d, 0, 100);
          st.hudA = st.aff;
          // bug153 #7: en slot must be English, not the vi reaction again
          K.toast(loveName(K) + ': "' + ch.rep + '"', loveName(K) + ': "' + (ch.en || ch.rep) + '"', '#ffd166');
        };
        K.talk([{ sp: loveName(K), vi: set.q }], {
          choices: set.choices,
          onPick: pick,
          after: () => pick(null),
        });
      }
    },

    // B cạnh xe kem: mua luôn, khỏi chờ
    key(e, st, def, K) {
      if (e.code !== 'KeyB' || st.done || st.phase !== 'ride' || !st.carts) return false;
      if (!iceHere(st, K)) return st.carts.some((c) => c.sold && K.dist(c.x, c.z) < 13);     // bought here already: no service menu
      if (K.speed() > 2.5) K.toast('Dừng xe lại đã rồi mua kem.', 'Stop first, then buy.', '#ffd166');
      else st.kemT = 99;
      return true;
    },

    hud(st, def, en) {
      const tot = (st.wps && st.wps.length) || def.params.wps;
      const aff = Math.round(st.hudA || 0);
      const kem = (st.hudK || 0) + '/' + ((st.carts && st.carts.length) || 2);
      if (st.phase === 'ride' && !st.done && st.goal && st.goal.ice) {
        return en ? { prog: 'Stop by the ice-cream cart (B to buy) · ice cream ' + kem + ' · affection ' + aff + '%', bar: aff / 100 }
          : { prog: 'Dừng cạnh xe kem, bấm B để mua · kem ' + kem + ' · tình cảm ' + aff + '%', bar: aff / 100 };
      }
      return en
        ? { prog: 'Date · lake loop ' + (st.hudI || 0) + '/' + tot + ' · ice cream ' + kem + ' · affection ' + aff + '%', bar: aff / 100 }
        : { prog: 'Hẹn hò · vòng hồ ' + (st.hudI || 0) + '/' + tot + ' · kem ' + kem + ' · tình cảm ' + aff + '%', bar: aff / 100 };
    },
  },
};

// ---------------- CHAPTER ----------------
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

export const CHAPTER = {
  id: 3,
  title: 'Chương 3 — Tắc đường & người thương',
  quote: 'Bản đồ nói 500 mét. Hà Nội nói 40 phút.',
  missions: [

    // ---- 11. Giờ cao điểm ----
    {
      id: 'ch3m11', num: 11, title: 'Giờ cao điểm', type: 'ch3_rush', hoso: false, reward: 80000, needBike: true,
      giver: {
        name: 'Anh khách muộn họp',
        short: 'Anh khách',
        where: { vi: 'Vỉa hè đại lộ Ba Đình, giờ cao điểm', en: 'Sidewalk, Ba Dinh boulevard, rush hour' },
        objVi: 'Tìm anh khách — vỉa hè đại lộ Ba Đình (Q để nói chuyện)',
        objEn: 'Find the client — Ba Dinh boulevard sidewalk (Q to talk)',
        spot: 'kimma',
      },
      intro: [
        { sp: 'Anh khách', vi: '8 rưỡi anh họp rồi! Chạy nhanh giúp anh với, tuần này anh muộn bốn hôm rồi.' },
        { sp: 'Anh khách', vi: 'Tới kịp anh bo thêm. Mà anh yếu tim, em đừng quẹt vào ai nhé!' },
        { sp: 'Minh', vi: 'Dạ, anh bám chắc nhé. Đường này vắng nhất rồi đấy, còn nhìn thấy mặt đường.' },
      ],
      objective: {
        vi: 'Chở khách tới công ty trước 8h30. Lạng lách giữa dòng xe, không leo vỉa hè. Quẹt xe quá 3 lần là phải chạy lại từ đầu.',
        en: 'Get the client to the office before 8:30. Weave through the traffic, kerbs are off-limits: more than 3 bumps and you start over.',
      },
      params: {
        // phải dừng hẳn sát đích, chạy ngang qua không tính
        time: 200, destR: 9, arriveSpeed: 2, maxQuet: 3,
        panic0: 25, panicIdle: 4, panicHit: 10, panicSmooth: 6, smoothSpeed: 5, smoothGrace: 2.5,
        tipBase: 60000,
      },
      success: [
        { sp: '', vi: '8 giờ 29. Anh khách nhảy xuống, chân còn run, nhưng vẫn móc ví bo. Kịp họp thật!' },
      ],
      fail: [
        { sp: '', vi: 'Muộn họp thật rồi. Anh khách gọi sếp: "Em đang trên đường." Thử lại nhé, đi êm và đừng để kẹt một chỗ quá lâu.' },
      ],
      joke: 'Khách gọi sếp: "Em đang trên đường ạ." Không nói dối câu nào. Anh ấy ở trên đường 30 phút rồi.',
      captions: [
        CAP('Luồn lách như ninja 🥷', '@nhanvien_kimma', 'tới nơi sếp còn chưa tới 😎'),
        CAP('Kim Mã 8h sáng: 3 cây số, 45 phút, 1 khách khóc.', '@nhanvien_kimma', 'em không khóc, em đổ mồ hôi mắt'),
        CAP('Tám tiếng ở công ty, bốn tiếng ở ngã tư.', '@sep_tong', 'ai cho em nghỉ họp?'),
      ],
    },

    // ---- 12. Ét o ét ngày mưa ----
    {
      id: 'ch3m12', num: 12, title: 'Ét o ét ngày mưa', type: 'ch3_flood', hoso: false, reward: 50000, needBike: true,
      giver: {
        name: 'Anh shipper (đơn bún chả)',
        short: 'Anh shipper',
        where: { vi: 'Đầu phố khu mới, đoạn đang ngập', en: 'End of the modern-district street, the flooded stretch' },
        objVi: 'Tìm anh shipper — đầu phố khu mới (Q để nói chuyện)',
        objEn: 'Find the shipper — start of the modern-district street (Q to talk)',
        spot: 'giangvo',
      },
      intro: [
        { sp: 'Anh shipper', vi: 'Xe em chết máy giữa đoạn ngập rồi... mà bún chả tới chậm là hết giờ.' },
        { sp: 'Anh shipper', vi: 'Anh nhớ đi nhẹ ga thôi. Phóng nhanh là sóng tạt vào hàng phở bên đường, bà chủ ra đuổi đấy.' },
        { sp: 'Anh shipper', vi: 'Phải lội đúng qua từng mốc giữa chỗ ngập, đi vòng bên ngoài không tính đâu anh. Sai 3 lần là hỏng.' },
        { sp: 'Minh', vi: 'Đưa bún chả đây anh giao cho. Em cứ đứng đó trông... trông nước cũng được.' },
      ],
      objective: {
        vi: 'Lội qua đoạn ngập, đi trúng cả 3 mốc giữa chỗ nước. Giữ tốc độ vừa phải: nhanh quá thì tạo sóng, chậm quá thì chết máy. Sai 3 lần là thua.',
        en: 'Ride the flooded stretch in one go, crossing all 3 evenly spaced marks in the water lane. Keep the speed in the band — 3 mistakes and you are done.',
      },
      params: {
        minSpd: 1.8, maxSpd: 9.5, stallHold: 0.9, waveHold: 0.45, strikes: 3, cpN: 3,
        zonePad0: 50, zonePad1: 90, laneTol: 22, endR: 26, arriveSpeed: 10,
        time: 420, rainSec: 900,
      },
      success: [
        { sp: '', vi: 'Bún chả giao đúng giờ, còn nóng. Riêng mình thì ướt như chuột lột.' },
      ],
      fail: [
        { sp: '', vi: 'Kẹt giữa dòng rồi, bún chả thành bún nước. Thử lại nhé: đi đều ga, đừng nhanh quá cũng đừng chậm quá.' }, // code165: lỗi 3 là tổng chết máy + sóng, không chỉ chết máy
      ],
      joke: 'Sóng của Minh hất ướt cả hàng phở. Cống rãnh mà đòi sóng sánh với đại dương. Hôm nay cống thắng.',
      captions: [
        CAP('Xe máy hay ca nô? Cả hai 🚤', '@hangpho_giangvo', 'thằng nào vừa tạo sóng thần ở đây 😡'),
        CAP('Hà Nội không có biển. Hà Nội có Giảng Võ.', '@ai_hoi', '+1'),
        CAP('Xe chết máy 3 lần, tôi chết 1 lần.', '@tiemsua_xe', 'mai qua anh sửa, giá mùa mưa'),
      ],
    },

    // ---- 13. Sóng xanh ----
    {
      // không có 📒 trong kịch bản, sổ anh Phong chỉ ghi vi phạm => hoso: false
      id: 'ch3m13', num: 13, title: 'Sóng xanh', type: 'ch3_wave', hoso: false, reward: 150000, needBike: true,
      giver: {
        name: 'Tùng "Bốc Đầu"',
        short: 'Tùng Bốc Đầu',
        where: { vi: 'Đầu tuyến phố cổ — hàng cột đèn', en: 'Start of the old-quarter route — the signal-pole row' },
        objVi: 'Tìm Tùng Bốc Đầu — đầu tuyến phố cổ (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — start of the old-quarter route (Q to talk)',
        spot: 'dcv',
      },
      intro: [
        { sp: 'Tùng Bốc Đầu', vi: 'Tao thách mày: chạy hết tuyến phố cổ này một mạch, đèn nào cũng xanh. Không dừng, không xuống xe, không vượt đèn đỏ.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Làm được thì tao công nhận mày là tay lái cứng. Không làm được thì bao cà phê cả tuần.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Đã chạy là không được đứng yên quá một giây, hết giờ cũng thua. Có xe buýt đỗ bến với xe ba gác chắn đường, lách mà đi. Phanh là hèn!' },
        { sp: 'Minh', vi: 'Được. Mày chuẩn bị tiền cà phê đi, tao uống loại đắt nhất.' },
      ],
      objective: {
        vi: 'Chạy một mạch qua hết các đèn: không dừng, không xuống xe, không vượt đèn đỏ. Thấy đèn đỏ thì đi chậm lại, canh cho nó xanh. Nhớ lách xe buýt và xe ba gác.',
        en: 'Ride through every light in one go: no stopping, no dismounting, no reds. Slow down before a red and let it turn green. Dodge the bus and the trike.',
      },
      // SUA mục 17: grace = 8s cửa thứ tha sau khi lăn bánh (mặc định nếu thiếu)
      params: { time: 300, stopSpd: 0.5, stopHold: 1.0, laneTol: 20, checkR: 8, grace: 8 },
      success: [
        { sp: '', vi: 'Tới nơi, không dừng một lần nào. Tùng Bốc Đầu không nói câu gì, lẳng lặng vào quán gọi cà phê.' },
      ],
      fail: [
        { sp: '', vi: 'Hỏng rồi. Thử lại nhé: thấy đèn đỏ từ xa thì đi chậm lại chờ xanh, đừng đứng hẳn và đừng xuống xe.' },
      ],
      joke: 'Thua xong, Tùng Bốc Đầu bảo: "Ừ thì... tao đùa thôi mà." Tiền cà phê thì không đùa.',
      captions: [
        CAP('Đi hết phố cổ không phải dừng đèn đỏ nào. Đúng luật 100%. Lần đầu trong đời 🟢', '@tung_bocdau', 'tuyệt đối điện ảnh 🎬'),
        CAP('Hôm nay thắng Tùng Bốc Đầu. Bằng cách đi đúng luật.', '@tung_bocdau', 'không tính'),
        CAP('Đèn xanh thì đi, đèn đỏ thì... tôi không biết, tôi không gặp.', '@anhPhong_CSKV', '👀'),
      ],
    },

    // ---- 14. Giọng nói trong sương ----
    {
      id: 'ch3m14', num: 14, title: 'Giọng nói trong sương', type: 'ch3_fog', hoso: false, needBike: true,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Góc đường phía Trấn Quốc — đầu đường Thanh Niên', en: 'Corner near Tran Quoc — the Thanh Niên approach' },
        objVi: 'Tìm Béo — đầu đường Thanh Niên (Q để nói chuyện)',
        objEn: 'Find Beo — Thanh Niên street start (Q to talk)',
        spot: 'thannien',
      },
      intro: [
        { sp: 'Béo', vi: 'Tao hẹn cho mày một em rồi nhé! Mày cứ chạy vòng hồ, em ấy đợi ở điểm cuối.' },
        { sp: 'Béo', vi: 'Sương dày không thấy đường đâu, em ấy gọi bằng số ẩn để chỉ đường. Mặt thì tao chưa thấy, nhưng giọng hay lắm!' },
        { sp: 'Giọng trong sương', vi: '"Alo, anh Minh ạ? Anh cứ đi vòng hồ, tới đâu em chỉ tới đó. Sương dày lắm, anh đi chậm thôi nhé."' },
        { sp: 'Minh', vi: '"Vâng. Anh chạy theo giọng em."' },
      ],
      objective: {
        vi: 'Chạy quanh hồ theo giọng chỉ đường để gặp cô ấy. Sương dày lắm, đi nhanh là đâm, cứ chậm thôi. Lạc khỏi bờ hồ quá 15 giây là mất sóng, lỡ hẹn.',
        en: 'Ride around the lake following the voice: reach the last mark and meet her. The fog is thick — speed means crashes, so ride slow. Off the lake route for 15 seconds and the call drops — date over.',
      },
      params: { legR: 30, lostR: 160, lostHold: 15, fogDensity: 0.02, forkAt: 48, carAt: 120, carSpd: 6 },
      success: [
        { sp: '', vi: 'Xin được số điện thoại rồi! Béo nhắn: "Cưới nhớ mời tao."' },
      ],
      fail: [
        { sp: '', vi: 'Đang nói chuyện thì điện thoại "tút" một cái, mất sóng. Thử lại nhé: đi sát đường ven hồ.' },
      ],
      joke: 'Sương mù quá, lạc mãi mới gặp được nhau. Hai người cùng cười, rồi cho nhau số điện thoại.', // code165: giọng lạ mới chỉ sai, giọng cô ấy chỉ đúng
      captions: [
        CAP('Hôm nay lạc đường. Nhưng tìm được số điện thoại ❤️', '@nguoithuong', 'ai lạc đường thì tự biết 🙂'),
        CAP('Sương mù Hà Nội đẹp lắm. Nhất là khi có người chỉ đường sai.', '@nguoithuong', 'em chỉ đúng mà 😤'),
        CAP('Đường một chiều, tình cảm hai chiều 😌', '@beo_tahien', 'ôi giời ơi 🤮'),
      ],
    },

    // ---- 15. Buổi hẹn đầu ----
    {
      id: 'ch3m15', num: 15, title: 'Buổi hẹn đầu', type: 'ch3_date', hoso: false, needBike: true,
      // code46 VIEC#6: hai kem 10k/cây — ví phải có 20.000₫ trước khi nhận (kem đã trừ trong nhiệm vụ)
      need: 20000,
      needLine: { sp: 'Minh', vi: 'Rủ người ta đi chơi mà ví còn mấy đồng lẻ, lấy gì mua kem? Chạy vài đơn Grap đã.' },
      giver: {
        name: 'Cô ấy',
        short: 'Cô ấy',
        where: { vi: 'Ven hồ Gươm — điểm hẹn', en: 'Hoan Kiem lakefront — the date spot' },
        objVi: 'Tìm cô ấy — điểm hẹn ven hồ Gươm (Q để nói chuyện)',
        objEn: 'Find her — the Hoan Kiem lakefront date spot (Q to talk)',
        spot: 'vongho',
      },
      intro: [
        { sp: 'Cô ấy', vi: '"Đi một vòng hồ thôi nhé. Anh mà nói chuyện vui thì em cho đi thêm vòng nữa."' },
        { sp: 'Cô ấy', vi: '"Dọc đường có hai xe kem, mỗi xe một vị. Anh nhớ dừng lại mua cho em đủ cả hai nhé."' },
        { sp: 'Cô ấy', vi: '"Không vội đâu, anh cứ đi chậm mà nói chuyện. Nhưng nghĩ kỹ rồi hẵng nói nhé."' },
        { sp: 'Minh', vi: '"Một vòng hồ, hai cây kem, và... để anh nghĩ xem nói gì đã."' },
      ],
      objective: {
        vi: 'Chở cô ấy một vòng hồ Gươm, dừng lại mua kem ở 2 xe kem dọc đường. Cô ấy hỏi thì chọn câu trả lời cho khéo. Thanh tình cảm về 0 là cô ấy xuống xe.',
        en: 'Ride her around Hoan Kiem lake and stop by both ice-cream carts. Answer topics well to keep the affection bar up — hit 0 and it is a breakup.',
      },
      // SUA mục 6: kem có giá (2 cây/điểm, giá nhỏ) — trừ ví khi mua, hết tiền
      // thì bỏ qua, không bao giờ để ví âm
      params: { wps: 16, wpR: 34, iceR: 10, kemPrice: 10000, kemAff: 6, aff0: 60, affDecay: 0.3, moveSpeed: 3, topicEvery: 30 },
      success: [
        { sp: 'Cô ấy', vi: 'Hay là... mình đi thêm vòng nữa? Lần này khỏi mua kem, em no rồi.' },
      ],
      fail: [
        { sp: 'Cô ấy', vi: 'Cho em xuống đây thôi anh ạ.' },
        { sp: '', vi: 'Xe nhẹ hẳn đi, mà sao Minh thấy nặng. Về nghĩ lại cách nói chuyện rồi hẹn cô ấy lần nữa.' },
      ],
      joke: 'Hai cây kem, cô ấy ăn cả hai. "Anh không ăn à?" — "Anh... không thích kem." (Minh rất thích kem.)',
      captions: [
        { text: 'Hôm nay mới biết mình không thích kem 🍦', comments: [ { user: '@nguoithuong', text: 'hôm nay có người không thích kem 🙂' }, { user: '@beo_tahien', text: 'thằng này mê kem nhất lớp' } ] },
        CAP('Buổi hẹn đầu: 1 vòng hồ, 2 cây kem, tôi ăn 0 cây.', '@nguoithuong', 'lần sau em mời 🥰'),
        CAP('Người ta bảo tôi ít nói. Tôi cũng nghĩ thế.', '@nguoithuong', 'anh nói nhiều nhất hồ Gươm luôn đấy'),
      ],
    },
  ],
};