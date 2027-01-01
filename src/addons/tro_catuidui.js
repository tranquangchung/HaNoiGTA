// tro_catuidui.js — ch11m53 "Cắt đuôi": thoát cuộc truy đuổi của công an trong phố cổ.
// Luật thuần (testable bằng node) + hình ảnh qua K toolbox. VIEC 53:
//   - Đuổi tăng dần theo giây chạy: 0s một xe máy (anh Phong); 25s +1 xe máy & rào chắn;
//     50s +2 ô tô; 80s +trực thăng rọi đèn (chùm sáng bằng hình, KHÔNG đèn thật).
//   - Ẩn liên tục 10 giây (thanh "Khuất mắt n/10") là thoát, thắng bất cứ lúc nào
//     sau 30 giây đầu; bị thấy lại thì thanh tụt về 0.
//   - Bị ép dừng 2 giây (đuổi bám <2m và xe đứng yên) là thua: chơi lại ngay tại chỗ,
//     KHÔNG mất tiền, KHÔNG phạt, xe còn nguyên, sao về 0 ("sao sạch").
//   - 12 đạo cụ chắn đường dựng ở các ngõ phố cổ: lách qua sát lúc chạy nhanh làm
//     đổ "rầm", chắn kẻ đuổi. Người đi đường không bị thương. Hình lấy từ kho
//     (muon_xe): quán nước ×4, xe đẩy ×3, chồng ghế ×1, ghế nhựa ×2, thùng gỗ ×2
//     = 118.164 tam giác (KHO.md ≤120k/cảnh), 5 lần vẽ (bake chung 1 mesh/tên).
//     Bản tự nặn chỉ là "hình tạm" khi kho chưa tải được (KHO.md cho phép).
// Hệ truy đuổi được "mở riêng" cho bài này (VIEC dòng 11): heatCap 5 (truyện thường 3),
// heat ghim 2.4 (2 sao — dưới ngưỡng bắt 3 sao), chaseGate='ped' tắt spawn tự động,
// wanted.forceSeen=true bỏ chế độ tìm/cooling. cleanupMission tự trả heatCap/chaseGate;
// end() trả forceSeen.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HIDE_NEED = 10, HIDE_GRACE = 30, PIN_NEED = 2;
export const T2 = 25, T3 = 50, T4 = 80;              // giây tăng viện
const HEAT_PIN = 2.4;                                 // ghim heat → 2 sao, không bao giờ bị bắt theo luật core
const SEE_BIKE = 30, SEE_CAR = 40, SEE_HELI = 70;     // bán kính "nhìn thấy mình"
const SAT_D = 2.2, SAT_OFF = 3.5;                    // bám sát 2.2m trong PIN_NEED giây = bắt (mọi tốc độ)
const RE_T = 2.0;                                    // hết kẻ đuổi → 2s sau nạp 1 xe nữa
const CLOSE_R = 10, CLOSE_V = 6, CLOSE_HOLD = 2.05;  // ép bám khi có LOS, <10m
const OBS_N = 12;                                     // số đạo cụ chắn (VIEC: tối thiểu 12)
const OQ = { x0: 320, x1: 878, z0: -618, z1: -60 };   //.getBounds phố cổ (wanted.js)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angNorm = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

// ---- âm thanh: "rầm" khi đổ đạo cụ + "ting" khi thoát + còi tăng viện (synth, không file) ----
let actx = null;
function ac() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { actx = null; }
  return actx;
}
function tone(a, type, f0, f1, t0, dur, g0) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  g.gain.setValueAtTime(g0, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.04);
  o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.06);
}
function sRum() { const a = ac(); if (!a) return; const t = a.currentTime; tone(a, 'sine', 150, 46, t, 0.22, 0.3); tone(a, 'square', 92, 40, t, 0.12, 0.1); }
function sDing() { const a = ac(); if (!a) return; const t = a.currentTime; tone(a, 'sine', 660, 660, t, 0.09, 0.12); tone(a, 'sine', 880, 880, t + 0.1, 0.14, 0.12); }
function sWail() { const a = ac(); if (!a) return; const t = a.currentTime; tone(a, 'sawtooth', 480, 700, t, 0.28, 0.05); tone(a, 'sawtooth', 700, 480, t + 0.28, 0.28, 0.05); }

// ---- hình học: mỗi đạo cụ là MỘT mesh vertex-color (1 draw call, geometer mới —
// dropProp dispose được an toàn). part() = dịch + tô màu vào một geometry. ----
function part(T, geo, col, x, y, z) {
  geo.translate(x, y, z);
  const c = new T.Color(col), n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new T.BufferAttribute(arr, 3));
  return geo;
}
function geoStall(T) {            // quán nước: bàn + 3 ghế nhựa + dù
  const g = [
    part(T, new T.CylinderGeometry(0.62, 0.62, 0.06, 10), 0x8a5a2b, 0, 0.74, 0),
    part(T, new T.CylinderGeometry(0.05, 0.08, 0.72, 6), 0x5a3a1b, 0, 0.37, 0),
    part(T, new T.CylinderGeometry(0.03, 0.03, 2.1, 5), 0x888888, 0, 1.05, 0),
    part(T, new T.ConeGeometry(1.25, 0.5, 10), 0xc23b2e, 0, 2.25, 0),
  ];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.5;
    g.push(part(T, new T.CylinderGeometry(0.17, 0.13, 0.36, 8), 0x2f6fb3, Math.sin(a) * 0.95, 0.18, Math.cos(a) * 0.95));
  }
  return mergeGeometries(g, false);
}
function geoChairs(T) {           // chồng ghế: 3 ghế xếp lên nhau
  const g = [];
  for (let i = 0; i < 3; i++) {
    const y = 0.16 + i * 0.36, ry = i * 0.55;
    const rot = (geo) => { geo.rotateY(ry); return geo; };
    g.push(part(T, rot(new T.BoxGeometry(0.42, 0.05, 0.42)), 0x3f7d4e, 0, y, 0));
    g.push(part(T, rot(new T.BoxGeometry(0.42, 0.36, 0.05)), 0x356942, 0, y + 0.2, -0.19));
    g.push(part(T, rot(new T.BoxGeometry(0.05, 0.3, 0.38)), 0x2c5a41, -0.19, y - 0.16, 0));
    g.push(part(T, rot(new T.BoxGeometry(0.05, 0.3, 0.38)), 0x2c5a41, 0.19, y - 0.16, 0));
  }
  return mergeGeometries(g, false);
}
function geoCart(T) {             // xe đẩy: thùng + hàng + tarp + 4 chân + 2 bánh
  const g = [
    part(T, new T.BoxGeometry(1.3, 0.5, 0.72), 0x8a5a2b, 0, 0.62, 0),
    part(T, new T.BoxGeometry(1.0, 0.24, 0.5), 0xd9c27e, 0, 0.99, 0),
    part(T, new T.BoxGeometry(1.45, 0.07, 0.86), 0x3f6fb3, 0, 1.44, 0),
    part(T, new T.CylinderGeometry(0.025, 0.025, 0.52, 4), 0x777777, -0.6, 1.17, -0.3),
    part(T, new T.CylinderGeometry(0.025, 0.025, 0.52, 4), 0x777777, 0.6, 1.17, -0.3),
    part(T, new T.CylinderGeometry(0.025, 0.025, 0.52, 4), 0x777777, -0.6, 1.17, 0.3),
    part(T, new T.CylinderGeometry(0.025, 0.025, 0.52, 4), 0x777777, 0.6, 1.17, 0.3),
  ];
  for (const s of [-1, 1]) {
    const w = new T.CylinderGeometry(0.17, 0.17, 0.06, 10);
    w.rotateZ(Math.PI / 2);
    g.push(part(T, w, 0x222222, s * 0.55, 0.17, 0));
  }
  return mergeGeometries(g, false);
}
const GEO_BUILD = [geoStall, geoChairs, geoCart];
function geoTea(T) {              // quán trà đá cuối bài: bàn thấp + 3 ghế + ấm + 2 cốc
  const g = [
    part(T, new T.CylinderGeometry(0.55, 0.55, 0.05, 10), 0x9a6a3b, 0, 0.68, 0),
    part(T, new T.CylinderGeometry(0.05, 0.07, 0.66, 6), 0x5a3a1b, 0, 0.34, 0),
    part(T, new T.CylinderGeometry(0.09, 0.09, 0.2, 8), 0xc8ccd2, 0.18, 0.81, 0.1),
    part(T, new T.CylinderGeometry(0.035, 0.03, 0.09, 6), 0xbfe3ef, -0.15, 0.755, 0.2),
    part(T, new T.CylinderGeometry(0.035, 0.03, 0.09, 6), 0xbfe3ef, -0.2, 0.755, -0.12),
  ];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.6;
    g.push(part(T, new T.CylinderGeometry(0.17, 0.13, 0.36, 8), 0x2f6fb3, Math.sin(a) * 0.9, 0.18, Math.cos(a) * 0.9));
  }
  return mergeGeometries(g, false);
}

// ---- kho mô hình (muon_xe, KHO.md): đạo cụ / bàn trà / trực thăng đều lấy từ kho.
// Geometry bake dùng chung + cache theo tên → KHÔNG dispose khi gỡ (pattern pool).
// Dynamic import trong hàm: muon_xe import GLTFLoader tĩnh, node headless không chạy
// được nếu import tĩnh ở đây (pattern story_ch9.js). ----
const KHO_GEO = {};                                   // name -> {geo, mat} | null
let _muonP = null;
function muonOf(K) {
  if (typeof document === 'undefined') return Promise.resolve(null);   // headless: không kho
  if (!_muonP) _muonP = import('./muon_xe.js').then((m) => m.createMuon(K.ctx)).catch(() => null);
  return _muonP;
}
function loadKho(K, name, cb) {                       // cb({geo, mat} | null), bake 1 mesh/tên
  const hit = KHO_GEO[name];
  if (hit !== undefined) { cb(hit); return; }
  muonOf(K).then((muon) => {
    if (!muon) { KHO_GEO[name] = null; cb(null); return; }
    muon.get(name, (root) => {
      if (!root) { KHO_GEO[name] = null; cb(null); return; }
      let out = null;
      try {
        const m = muon.bake(root, 0);
        if (m) {
          m.geometry.computeBoundingBox();
          const bb = m.geometry.boundingBox;
          // canh giữa + đế sát đất: piv xoay đổ tại tâm đáy
          m.geometry.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
          out = { geo: m.geometry, mat: m.material };
        }
      } catch (e) { out = null; }
      KHO_GEO[name] = out; cb(out);
    });
  }).catch(() => cb(null));
}
function ownify(root) {                               // bản sao geometry+material RIÊNG:
  root.traverse((o) => {                              // dropProp dispose được an toàn,
    if (!o.isMesh) return;                            // không đụng cache dùng chung của kho
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  return root;
}
function centerBase(T, root) {                        // canh giữa x/z, đáy về y=0
  root.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(root);
  root.position.x -= (bb.min.x + bb.max.x) / 2;
  root.position.z -= (bb.min.z + bb.max.z) / 2;
  root.position.y -= bb.min.y;
  return bb;
}

function loadKhoRaw(K, name, cb) {                     // cb(root|null) — clone GLB, chưa ownify
  muonOf(K).then((muon) => {
    if (!muon) { cb(null); return; }
    muon.get(name, cb);
  }).catch(() => cb(null));
}
// Quán trà đá kết bài (VIEC dòng 8): bàn ghế nhựa + ấm + cốc trà từ kho. ownify
// = bản sao riêng nên clearProps dispose an toàn; geoTea tự nặn là hình tạm.
function swapTeaKho(K, tea, fb) {
  const T = K.THREE;
  const alive = () => !!tea.parent;
  loadKhoRaw(K, 'kho/ban_ghe_nhua', (root) => {
    if (!root || !alive()) return;
    ownify(root);
    centerBase(T, root);
    tea.remove(fb); fb.geometry.dispose(); fb.material.dispose();
    tea.add(root);
    // ấm + cốc đặt trên mặt bàn (mặt bàn ~0.72m; set cao 0.88m tính ghế)
    loadKhoRaw(K, 'kho/am_tra', (r2) => {
      if (!r2 || !alive()) return;
      ownify(r2); centerBase(T, r2);
      r2.position.set(0.28, 0.72, 0.1);
      tea.add(r2);
      loadKhoRaw(K, 'kho/coc_tra', (r3) => {
        if (!r3 || !alive()) return;
        ownify(r3); centerBase(T, r3);
        r3.position.set(-0.25, 0.72, 0.2);
        tea.add(r3);
      });
    });
  });
}

// 12 đạo cụ theo VIEC dòng 12 (hàng quán / chồng ghế / xe đẩy) — số lượng cân
// trong ngân sách 120k tam giác: 4×13.996 + 3×10.822 + 18.520 + 2×1.500 + 2×4.097
const OBS_KHO = ['kho/quan_xep', 'kho/quan_xep', 'kho/quan_xep', 'kho/quan_xep',
  'kho/xe_day_quan', 'kho/xe_day_quan', 'kho/xe_day_quan',
  'kho/ghe_chong', 'kho/ghe_do', 'kho/ghe_do', 'kho/thung_go', 'kho/thung_go'];

// ---- quét chỗ đặt đạo cụ: déterministe, không hard-code toạ độ ----
// Quét lưới 6m trong OQ, giữ chỗ thoang thoáng trong/ngay mép ngõ (wanted.inAlley),
// cách nhau >=15m; lấy đều OBS_N chỗ rải khắp phố cổ.
function scanSpots(K) {
  const W = (K.ctx.addons || []).find((a) => a && a.id === 'wanted');
  const col = K.ctx.city && K.ctx.city.colliders;
  const out = [];
  if (!W || !W.inAlley || !col || !col.query) return out;
  for (let x = OQ.x0 + 4; x <= OQ.x1 - 4 && out.length < 60; x += 6) {
    for (let z = OQ.z0 + 4; z <= OQ.z1 - 4; z += 6) {
      if (!W.inAlley(x, z)) continue;
      let free = true;
      for (const o of col.query(x, z, 1.7)) {
        if (o.maxy < 0.6) continue;
        const dx = Math.max(o.minx - x, 0, x - o.maxx), dz = Math.max(o.minz - z, 0, z - o.maxz);
        if (dx * dx + dz * dz < 1.7 * 1.7) { free = false; break; }
      }
      if (!free) continue;
      if (out.some((s) => Math.hypot(s[0] - x, s[1] - z) < 15)) continue;
      out.push([x, z]);
    }
  }
  return out;
}
function buildObstacles(st, K) {
  const T = K.THREE;
  const spots = scanSpots(K);
  if (!spots.length) return;                       // không tìm thấy ngõ: vẫn chạy được, không đạo cụ
  const step = Math.max(1, Math.floor(spots.length / OBS_N));
  for (let i = 0; i < spots.length && st.obs.length < OBS_N; i += step) {
    const k = st.obs.length;
    const x = spots[i][0], z = spots[i][1];
    const piv = new T.Group();
    // hình tạm (tự nặn) đến khi mô hình kho tải về thay — KHO.md "có hình tạm không giật"
    const fb = new T.Mesh(GEO_BUILD[k % 3](T), new T.MeshLambertMaterial({ vertexColors: true }));
    piv.add(fb);
    piv.position.set(x, gy(K, x, z), z);
    piv.rotation.y = (k * 2.39996) % (Math.PI * 2);   // rải hướng, không thẳng hàng
    K.ctx.scene.add(piv);                          // KHÔNG qua addProp: geometry kho dùng
    st.obs.push({ x, z, piv, fb, kname: OBS_KHO[k % OBS_KHO.length],   // chung, dropProp dispose
      topped: false, fallT: -1, ax: 1, az: 0 });    // hỏng → tự quản lý, end() gỡ tay
  }
  swapObsKho(st, K);
}
// thay hình tạm bằng mô hình kho khi tải xong (bake 1 mesh chung mỗi tên loại)
function swapObsKho(st, K) {
  const T = K.THREE;
  for (const o of st.obs) {
    if (!o.fb) continue;
    loadKho(K, o.kname, (k) => {
      if (!k || st.over || !o.piv.parent) return;   // nhiệm vụ kết thúc: không đụng scene
      const fb = o.fb; o.fb = null;
      o.piv.remove(fb); fb.geometry.dispose(); fb.material.dispose();   // hình tạm là của mình
      o.piv.add(new T.Mesh(k.geo, k.mat));
    });
  }
}
// đổ đạo cụ "rầm": mọi kẻ đuổi gần bị chắn (stun); người đi đường không bị thương
function topple(st, K, o, ax, az) {
  if (o.topped) return;
  o.topped = true; o.fallT = 0;
  const a = Math.atan2(ax - o.x, az - o.z);
  o.ax = Math.cos(a); o.az = -Math.sin(a);         // trục ngang vuông góc hướng đổ
  sRum();
  for (const c of (st.P && st.P._chasers) || []) {
    if (c.mode === 'out') continue;
    if (Math.hypot(c.x - o.x, c.z - o.z) < 5.5) st.stun.push({ c, t: 2.2 });
  }
  for (const u of st.cars) if (Math.hypot(u.x - o.x, u.z - o.z) < 5.5) u.stun = Math.max(u.stun, 2.2);
}

// ---- đơn vị đuổi của riêng nhiệm vụ: 2 ô tô + 1 trực thăng. Pool cấp module:
// tạo một lần, dùng lại mỗi nhiệm vụ — không dispose, không rò bộ nhớ 10 lượt. ----
let POOL = null;
let _av = null;                                    // Vector3 tạm cho trục đổ
function pool(K) {
  if (POOL && POOL.scene === K.ctx.scene) return POOL;
  const T = K.THREE, ctx = K.ctx;
  const mkCar = () => {
    try { return (ctx.police && ctx.police.makeCar) ? ctx.police.makeCar() : K.makePoliceCar(); }
    catch (e) { return new T.Group(); }
  };
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const dark = new T.MeshLambertMaterial({ color: 0x2b2f36 });
  // trực thăng: thân gộp vertex-color + 2 cánh quay + chùm đèn hình chóp + vệt đất
  const hull = mergeGeometries([
    part(T, new T.BoxGeometry(1.4, 1.3, 3.0), 0xe8edf2, 0, 0, 0),
    part(T, new T.BoxGeometry(1.44, 0.3, 3.04), 0x2a4fa0, 0, -0.2, 0),
    part(T, new T.BoxGeometry(1.0, 0.6, 0.9), 0x223344, 0, 0.12, 1.25),
    part(T, new T.BoxGeometry(0.26, 0.26, 2.6), 0xdfe6ee, 0, 0.28, -2.6),
    part(T, new T.BoxGeometry(0.1, 0.85, 0.5), 0x2a4fa0, 0, 0.62, -3.8),
    part(T, new T.CylinderGeometry(0.08, 0.08, 0.34, 6), 0x555c66, 0, 0.8, 0),
    part(T, new T.BoxGeometry(0.05, 0.5, 0.05), 0x555c66, -0.55, -0.75, 0.2),
    part(T, new T.BoxGeometry(0.05, 0.5, 0.05), 0x555c66, 0.55, -0.75, 0.2),
    part(T, new T.BoxGeometry(0.05, 0.5, 0.05), 0x555c66, -0.55, -0.75, -0.6),
    part(T, new T.BoxGeometry(0.05, 0.5, 0.05), 0x555c66, 0.55, -0.75, -0.6),
  ], false);
  const skidL = new T.CylinderGeometry(0.045, 0.045, 2.4, 6); skidL.rotateX(Math.PI / 2);
  const skidR = new T.CylinderGeometry(0.045, 0.045, 2.4, 6); skidR.rotateX(Math.PI / 2);
  const gHeli = new T.Group();
  // thân + càng = hình tạm, tag userData.heli để thay bằng heli.glb khi tải xong
  const hullM = new T.Mesh(hull, mat); hullM.userData.heli = true;
  gHeli.add(hullM);
  const skids = new T.Mesh(mergeGeometries([
    part(T, skidL.clone(), 0x555c66, -0.55, -1.0, 0.2), part(T, skidR.clone(), 0x555c66, 0.55, -1.0, 0.2),
  ], false), dark);
  skids.userData.heli = true;
  gHeli.add(skids);
  const rotor = new T.Mesh(mergeGeometries([
    part(T, new T.BoxGeometry(6.2, 0.05, 0.2), 0x33383f, 0, 0, 0),
    part(T, new T.BoxGeometry(0.2, 0.05, 6.2), 0x33383f, 0, 0, 0),
  ], false), dark);
  rotor.position.y = 0.98;
  const trotor = new T.Mesh(new T.BoxGeometry(0.06, 1.5, 0.16), dark);
  trotor.position.set(0.14, 0.62, -3.8);
  const cone = new T.Mesh(new T.ConeGeometry(5.0, 16, 14, 1, true),
    new T.MeshBasicMaterial({ color: 0xffef9f, transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  cone.position.y = -8;
  gHeli.add(rotor, trotor, cone);
  // vệt đèn dưới đất: texture canvas 64px (shared, <=1024)
  let spot = null, tex = null;
  if (typeof document !== 'undefined') {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const c2 = cv.getContext('2d');
      const gr = c2.createRadialGradient(32, 32, 3, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,240,170,0.9)'); gr.addColorStop(1, 'rgba(255,240,170,0)');
      c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
      tex = new T.CanvasTexture(cv);
      spot = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false }));
    } catch (e) { spot = null; }
  }
  POOL = { scene: ctx.scene, cars: [mkCar(), mkCar()], g: gHeli, rotor, trotor, cone, spot, tex, shell: null };
  loadHeliShell(K, POOL);
  return POOL;
}
// thay thân trực thăng tạm bằng heli.glb (260KB, dài 8m z±4 — cùng nguồn pursuit.js
// dùng): gỡ quạt tĩnh của GLB, GIỮ rotor/trotor tự quay + cone đèn + vệt đất.
// Geometry GLB thuộc cache dùng chung → không dispose (pattern pursuit.js:321).
function loadHeliShell(K, P) {
  muonOf(K).then((muon) => {
    if (!muon) return;
    muon.get('heli', (root) => {
      if (!root || P.shell) return;
      P.shell = root;
      const kill = [];
      P.g.traverse((o) => { if (o.userData.heli) kill.push(o); });
      for (const o of kill) if (o.parent) o.parent.remove(o);
      let fan = null;                                        // quạt tĩnh = mesh ít đỉnh nhất
      root.traverse((o) => { if (o.isMesh && (!fan || o.geometry.attributes.position.count < fan.geometry.attributes.position.count)) fan = o; });
      if (fan && fan.parent) fan.parent.remove(fan);
      root.scale.setScalar(0.82);                            // 8m → ~6.6m, vừa sải cánh 6.2m
      root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      P.g.add(root);
      P.rotor.position.y = 1.62;                             // trục chính của GLB (đo bằng ảnh)
      P.trotor.position.set(0.12, 1.05, -3.3);
    });
  }).catch(() => { /* giữ thân tạm */ });
}

// ---- helpers nhỏ ----
function gy(K, x, z) {
  try { return (K.ctx.city && K.ctx.city.groundY) ? (K.ctx.city.groundY(x, z) || 0) : 0; }
  catch (e) { return 0; }
}
function roadNode(K, px, pz, dmin, dmax, behind) {
  const R = K.ctx.city && K.ctx.city.roads;
  if (!R || !R.nodes || !R.nodes.length) return null;
  const mid = (dmin + dmax) / 2;
  // hướng tới của người chơi (sin/cos theo heading, cùng ước với 34_police)
  let hx = 0, hz = 0;
  if (behind) {
    const s = K.ctx && K.ctx.player && K.ctx.player.state;
    const v = s && s.vehicle;
    const h = v && v.state && typeof v.state.heading === 'number' ? v.state.heading
      : (s && typeof s.heading === 'number' ? s.heading : null);
    if (h != null) { hx = Math.sin(h); hz = Math.cos(h); }
  }
  let best = null, bs = 1e9;
  for (const n of R.nodes) {
    const d = Math.hypot(n.x - px, n.z - pz);
    if (d < dmin || d > dmax) continue;
    let s = Math.abs(d - mid);
    // diag13 D29-D32: node gần mid nhất có thể NẰM NGAY TRƯỚC đầu người chơi —
    // resp cách 56m nhưng đối diện, bị nhận lại trong 2s, lượt chơi coi như
    // chết. Ưa node phía SAU (dot <= -0.2); hết node sau thì mới quay lại
    // chọn theo khoảng cách như cũ.
    if (behind && (hx || hz)) {
      const dot = ((n.x - px) * hx + (n.z - pz) * hz) / d;
      if (dot > -0.2) s += (dot + 0.2) * 220;
    }
    if (s < bs) { bs = s; best = n; }
  }
  return best;
}
// xe máy core (34_police.js): xe CSGT thật + người cưỡi + đèn nháy — chính core tự chạy AI
function spawnBikes(st, K, n) {
  const P = st.P; if (!P || !P.spawnChaser) return;
  const px = K.px(), pz = K.pz();
  for (let i = 0; i < n; i++) {
    const node = roadNode(K, px, pz, 42 + i * 28, 95 + i * 35, true);
    try { if (node) P.spawnChaser(node.x, node.z, false); } catch (e) { /* core bận */ }
  }
}

export function init(st, def, spot, K) {
  st.t = 0; st.phase = 'run'; st.hidden = 0; st.pinT = 0; st.seen = false; st.reT = 0;
  st.losses = 0; st.stage = 0; st.over = false; st.chkT = 0; st.farT = 0;
  st.cars = []; st.heli = null; st.obs = []; st.stun = [];
  st.tx = 0; st.tz = 0; st.dmin = 999;
  const ctx = K.ctx;
  st.P = ctx.police;
  st.W = (ctx.addons || []).find((a) => a && a.id === 'wanted') || null;
  st.PU = (ctx.addons || []).find((a) => a && a.id === 'pursuit') || null;
  // "mở riêng" hệ truy đuổi cho bài này (VIEC dòng 11):
  if (st.P) {
    st.P.heatCap = 5;                  // truyện thường giới hạn 3 sao
    st.P.chaseGate = 'ped';            // tắt spawn tự động của core — lịch tăng viện ở đây
    try { st.P.setHeat(HEAT_PIN); } catch (e) { /* core chưa sẵn */ }
  }
  if (st.W) st.W.forceSeen = true;     // bỏ chế độ tìm/cooling — truy đuổi chạy tới cùng
  st.stage = 1;
  spawnBikes(st, K, 1);                // 0s: anh Phong đuổi đơn độc
  buildObstacles(st, K);
}

export function tick(h, st, def, K) {
  if (st.over || st.phase !== 'run') return;
  // st.t: story.js đã tự cộng (cur.st.t += h) trước khi gọi tick — không cộng thêm
  // ghim heat 2.4: ngưỡng bắt là 3 sao — không bao giờ bị "bust" theo luật core;
  // heat tăng khi tông xe / chạy nhanh cũng bị phẳng lại ngay
  if (st.P && Math.abs(st.P.heat - HEAT_PIN) > 0.05) { try { st.P.setHeat(HEAT_PIN); } catch (e) { /* core bận */ } }
  // pursuit.js ép police.tier=0 khi có nhiệm vụ truyện (pursuit.js:567) — khi đó
  // xe đuổi chỉ chạy tối đa 13.5 m/s, KHÔNG bao giờ đuổi kịp xe máy 22 m/s, nên
  // chạy thẳng cũng thắng. VIEC dòng 11: bài này "mở riêng" hệ truy đuổi — ghim
  // tier 4 để xe đuổi bám 24.5 m/s. story.update chạy sau pursuit.update nên giá
  // trị này giữ nguyên tới police.update kế; sau nhiệm vụ pursuit tự ghi đè lại.
  if (st.P && st.P.tier !== 4) st.P.tier = 4;
  // chống "chạy xa cho hết pin": xe đuổi core biến mất ở cầu (34_police.js despawn)
  // hoặc tông tường mà chết — hết kẻ đuổi 'run' thì RE_T giây sau nạp thêm 1 xe,
  // spawn tương đối player (42–130m) nên chạy bao xa, bay đâu cũng còn bị đuổi.
  {
    let live = 0;
    for (const c of (st.P && st.P._chasers) || []) if (c.mode === 'run') live++;
    if (live === 0) {
      st.reT += h;
      if (st.reT >= RE_T) { st.reT = 0; spawnBikes(st, K, 1); }
    } else st.reT = 0;
  }
  // "không bao giờ bỏ cuộc" chống lách: Dijkstra của core thỉnh thoảng đẩy kẻ
  // đuổi sang đường phố SONG SONG cách 40–60m và nó ở đó mãi (diag18; bad2:
  // crawler 7 m/s thắng bằng cách ẩn 10s — ngược hẳn VIEC "chạy thẳng bị bắt").
  // Không có kẻ đuổi 'run' nào trong 65m suốt 6s thì kéo gần nhất về phía sau
  // người chơi 42–70m (cùng cách resume() làm): xa hơn SEE_BIKE=30 nên không
  // "nhìn thấy" tức thì — người chơi vẫn phải ẩn đủ 10s mới thắng, chỉ là cuộc
  // đuổi tiếp tục thật chứ không bị routing quirk chấm hộ.
  {
    let near = 1e9, whom = null;
    for (const c of (st.P && st.P._chasers) || []) {
      if (c.mode !== 'run') continue;
      const d = Math.hypot(c.x - K.px(), c.z - K.pz());
      if (d < near) { near = d; whom = c; }
    }
    if (whom && near > 65) {
      st.farT += h;
      if (st.farT >= 6) {
        st.farT = 0;
        const node = roadNode(K, K.px(), K.pz(), 42, 70, true);
        if (node) {
          whom.x = node.x; whom.z = node.z;
          whom.heading = Math.atan2(K.px() - node.x, K.pz() - node.z);
        }
        whom.speed = 0; whom.targetSpeed = 0;
        whom._usT = 0; whom._usX = whom.x; whom._usZ = whom.z;
      }
    } else st.farT = 0;
  }
  // lịch tăng viện: 25s +1 xe máy & rào chắn; 50s +2 ô tô; 80s +trực thăng
  if (st.stage === 1 && st.t >= T2) {
    st.stage = 2;
    spawnBikes(st, K, 1);
    try { if (st.PU && st.PU.debugRoadblock) st.PU.debugRoadblock(); } catch (e) { /* không đặt được rào */ }
    K.toast('Có thêm xe máy với rào chắn!', 'More bikes and a roadblock!', 0xffcf4a);
    sWail();
  } else if (st.stage === 2 && st.t >= T3) {
    st.stage = 3;
    spawnCars(st, K, 2);
    K.toast('Có ô tô công an đuổi kìa!', 'Police cars joining in!', 0xffcf4a);
    sWail();
  } else if (st.stage === 3 && st.t >= T4) {
    st.stage = 4;
    startHeli(st, K);
    K.toast('Trực thăng rọi đèn trên đầu!', 'A helicopter with a searchlight!', 0xff6a4a);
    sWail();
  }
  updateStun(st, h);
  unstick(st, K, h);
  closeIn(st, K, h);
  alleyBrake(st, K);
  updateCars(st, K, h);
  updateHeli(st, K, h);
  updateObs(st, K, h);
  // --- bị thấy / khuất mắt (chFreq ~8Hz) ---
  st.chkT += h;
  if (st.chkT >= 0.12) {
    st.chkT = 0;
    const seen = isSeen(st, K);
    if (seen && !st.seen) K.toast('Bị phát hiện! Tìm chỗ ẩn!', 'Spotted — find cover!', 0xff5a4a);
    st.seen = seen;
  }
  if (st.seen) st.hidden = 0;
  else st.hidden += h;
  if (st.t >= HIDE_GRACE && st.hidden >= HIDE_NEED) { winScene(st, K); return; }
  // --- bị ép dừng 2s → thua (chơi lại ngay tại chỗ) ---
  let dmin = 1e9;
  const dead = !!(K.dead && K.dead());
  if (!dead) {
    for (const c of (st.P && st.P._chasers) || []) {
      if (c.mode !== 'run') continue;
      const d = Math.hypot(c.x - K.px(), c.z - K.pz());
      if (d < dmin) dmin = d;
    }
    for (const u of st.cars) {
      const d = Math.hypot(u.x - K.px(), u.z - K.pz());
      if (d < dmin) dmin = d;
    }
    st.dmin = dmin;
    // bám sát <2.2m trong 2s liên tục = bị bắt — BẤT KỂ tốc độ player. Core không
    // bao giờ tóm được player đang chạy (creep cân bằng ở 3–7m, bust cần 3 sao mà
    // nhiệm vụ này ghim 2), nên luật này chính là "bắt" thật của nhiệm vụ: chạy
    // thẳng mãi trên đường thoáng = bị bắt (VIEC dòng 13); ép dừng cũng nằm gọn.
    if (dmin < SAT_D) st.pinT += h;
    else if (dmin > SAT_OFF) st.pinT = 0;
    if (st.pinT >= PIN_NEED) { loseNow(st, K); }
  }
}

// có kẻ đuổi nào "nhìn thấy mình" không? xe máy 30m, ô tô 40m + LOS, trực thăng 70m + ngõ/cầu che
function isSeen(st, K) {
  const px = K.px(), pz = K.pz();
  const W = st.W;
  const los = (ax, az) => (!W || !W.losClear || W.losClear(ax, az, px, pz));
  for (const c of (st.P && st.P._chasers) || []) {
    if (c.mode !== 'run') continue;
    if (Math.hypot(c.x - px, c.z - pz) < SEE_BIKE && los(c.x, c.z)) return true;
  }
  for (const u of st.cars) {
    if (Math.hypot(u.x - px, u.z - pz) < SEE_CAR && los(u.x, u.z)) return true;
  }
  const hl = st.heli;
  if (hl && hl.on) {
    const covered = !!(st.PU && st.PU.heliCovered && st.PU.heliCovered(px, pz));
    if (!covered && Math.hypot(hl.x - px, hl.z - pz) < SEE_HELI) return true;
  }
  return false;
}

// chống kẹt: AI đuổi của core nhét xe máy vào khe tường nhà Phố Cổ (khe < 1.1m
// mà bán kính xe 0.55) — ga 100%, speed 24.5 mà position đứng yên vĩnh viễn
// (probe 2026-12-31: kẹt ở 492,-67). Phát hiện "speed > 6 mà trôi < 1m trong
// 1 giây" thì dịch kẻ đuổi tới nút đường gần điểm giữa kẻ-đuổi→player; làm lúc
// chúng cách camera hàng trăm mét nên người chơi không thấy. Lưu ý: phải đo
// theo CỬA SỔ 1s, không đo từng frame — xe chạy 24.5 m/s chỉ nhích ~0.4m mỗi
// frame (60fps), đo từng frame sẽ nhầm là kẹt.
function unstick(st, K, h) {
  const cs = (st.P && st.P._chasers) || [];
  if (!cs.length) return;
  const R = K.ctx.city && K.ctx.city.roads;
  for (const c of cs) {
    if (c.mode !== 'run') continue;
    if (c._usT === undefined) { c._usT = 0; c._usX = c.x; c._usZ = c.z; continue; }
    c._usT += h;
    if (c._usT < 1.0) continue;
    const moved = Math.hypot(c.x - c._usX, c.z - c._usZ);
    c._usX = c.x; c._usZ = c.z; c._usT = 0;
    if (!(c.speed > 6) || moved >= 1.0) continue;
    if (R && R.nearest) {
      // 2027-01-01 (bot test): mid-point teleport gave the chaser a free 20-40m
      // jump every second while it was stuck behind the player — the chase became
      // unwinnable. Unstick to the node nearest the CHASER (no distance gift);
      // only fall back to the mid-point node when that would drop the chaser
      // right on top of the player (<12m = instant pin).
      let r = R.nearest(c.x, c.z), n = r && r.node;
      if (n && Math.hypot(K.px() - n.x, K.pz() - n.z) < 12) {
        const m = R.nearest((c.x + K.px()) / 2, (c.z + K.pz()) / 2);
        n = m && m.node;
      }
      if (n) { c.x = n.x; c.z = n.z; c.heading = Math.atan2(K.px() - c.x, K.pz() - c.z); }
    }
  }
}

// ép bám: trên đường thoáng LOS mở, khi kẻ đuổi còn cách <CLOSE_R thì đẩy thêm
// ~CLOSE_V m/s về phía player (total ≤24.5+6) để luật "bám sát 2s" có tác dụng —
// chạy thẳng mãi = bị bắt. Có tường/ngõ che LOS thì KHÔNG đẩy: lách hẻm vẫn là
// cách thoát hợp lệ, và chaser kẹt hẻm thì unstick lo. Chỉ dịch khi LOS chắc chắn.
function closeIn(st, K, h) {
  const W = st.W;
  const px = K.px(), pz = K.pz();
  for (const c of (st.P && st.P._chasers) || []) {
    if (c.mode !== 'run') continue;
    const dx = px - c.x, dz = pz - c.z;
    const d = Math.hypot(dx, dz);
    if (d > CLOSE_R || d <= CLOSE_HOLD) continue;
    if (W && W.losClear && !W.losClear(c.x, c.z, px, pz)) continue;
    // ngõ hẹp: VẪN ép bám khi có LOS — VIEC là chạy "KHUẤT MẮT" 10s, tức ẩn phải
    // cần tường/ngõ che LOS; xe đuổi chậm trong ngõ (alleyBrake 13 < 22.2 m/s)
    // nên người chơi chạy nhanh vẫn thoát được, còn bot bò 7 m/s cứ bám là bị
    // ghim (bad4: crawler thắng oan vì core creep cân bằng 3–7m, xa hơn SAT_D).
    const step = Math.min(CLOSE_V * h, d - CLOSE_HOLD);
    if (step > 0) { c.x += dx / d * step; c.z += dz / d * step; }
  }
}

// Ngõ hẹp (loại 'lane' trong OQ): xe máy đuổi luồn trong đó tối đa 13 m/s —
// chậm hơn xe máy người chơi (22.2) để "rẽ vào ngõ, chạy khuất mắt 10s là
// thoát" (VIEC 53) trở nên khả thi. 34_police.js là core (không sửa được),
// nhưng story.update chạy TRƯỚC police.update mỗi frame và police chỉ tăng
// speed +7*dt (34_police.js:605) rồi mới tích phân vị trí — chặn tốc độ ở đây
// giữ xe đuổi ~13 m/s trong ngõ, ra đường phố lại vọt lên 24.5 như cũ.
const ALLEY_V = 13;
function alleyBrake(st, K) {
  const W = st.W; if (!W || !W.inAlley) return;
  for (const c of (st.P && st.P._chasers) || []) {
    if (c.mode !== 'run') continue;
    if (W.inAlley(c.x, c.z)) c.speed = Math.min(c.speed, ALLEY_V);
  }
}

// kẻ đuổi bị đạo cụ đổ chắn: đứng hình 2.2s
function updateStun(st, h) {
  for (let i = st.stun.length - 1; i >= 0; i--) {
    const s = st.stun[i]; s.t -= h;
    const c = s.c;
    if (s.t <= 0 || !c || c.mode === 'out') { st.stun.splice(i, 1); continue; }
    c.targetSpeed = 0.4; c.throttle = 0; c.brake = 1; c.steer = 0;
    c.speed = Math.min(c.speed, 1.2);
  }
}

// đạo cụ: người lách qua sát lúc nhanh → đổ "rầm"; kẻ đuổi đâm phải → đổ + chắn
function updateObs(st, K, h) {
  if (!st.obs.length) return;
  const px = K.px(), pz = K.pz(), pspd = K.speed();
  if (!_av) _av = new K.THREE.Vector3();
  for (const o of st.obs) {
    if (o.topped) {
      if (o.fallT >= 0 && o.fallT < 1) {
        o.fallT = Math.min(1, o.fallT + h / 0.45);
        _av.set(o.ax, 0, o.az);
        o.piv.quaternion.setFromAxisAngle(_av, o.fallT * 1.45);
      }
      continue;
    }
    const dp = Math.hypot(px - o.x, pz - o.z);
    if (dp < 2.4 && pspd > 4) { topple(st, K, o, px, pz); continue; }
    for (const c of (st.P && st.P._chasers) || []) {
      if (c.mode !== 'run') continue;
      if (Math.hypot(c.x - o.x, c.z - o.z) < 1.9 && c.speed > 2.5) {
        c.x -= Math.sin(c.heading) * 0.4; c.z -= Math.cos(c.heading) * 0.4;  // đẩy nhẹ ra, khỏi nghiến đạo cụ
        topple(st, K, o, c.x, c.z);
        break;
      }
    }
  }
}

// 2 ô tô đuổi: đi theo mạng đường (bỏ qua nút trong ngõ — ô tô không vô ngõ được),
// gặp đạo cụ chắn đầu thì thắng, lâu lâu đâm đổ "rầm" rồi lùi ra
function spawnCars(st, K, n) {
  const P = pool(K); if (!P) return;
  const px = K.px(), pz = K.pz();
  for (let i = 0; i < n && i < P.cars.length; i++) {
    const node = roadNode(K, px, pz, 70 + i * 25, 130 + i * 30, true);
    const g = P.cars[i];
    const x = node ? node.x : px + 80, z = node ? node.z : pz;
    st.cars.push({ g, x, z, heading: 0, speed: 8, targetSpeed: 12, stun: 0, blockT: 0, revT: 0 });
    g.position.set(x, gy(K, x, z), z);
    K.ctx.scene.add(g);
  }
}
function updateCars(st, K, h) {
  if (!st.cars.length) return;
  const px = K.px(), pz = K.pz();
  const R = K.ctx.city && K.ctx.city.roads;
  const W = st.W, col = K.ctx.city && K.ctx.city.colliders;
  for (const u of st.cars) {
    const distP = Math.hypot(px - u.x, pz - u.z);
    let gx = px, gz = pz;
    if (R && R.nodes && R.nodes.length && R.edges && distP > 18) {
      const near = R.nearest ? R.nearest(u.x, u.z) : null;
      const node = near && near.node;
      if (node) {
        const ni = node.i !== undefined ? node.i : R.nodes.indexOf(node);
        let best = null, bestD = 1e9;
        for (const e of R.edges) {
          let other = -1;
          if (e.a === ni) other = e.b; else if (e.b === ni) other = e.a; else continue;
          const nd = R.nodes[other];
          if (!nd) continue;
          if (W && W.inAlley && W.inAlley(nd.x, nd.z)) continue;   // xe không vào ngõ
          const d = Math.hypot(nd.x - gx, nd.z - gz) + Math.hypot(nd.x - u.x, nd.z - u.z) * 0.12;
          if (d < bestD) { bestD = d; best = nd; }
        }
        if (best) { gx = best.x; gz = best.z; }
      }
    }
    const fx0 = Math.sin(u.heading), fz0 = Math.cos(u.heading);
    let blocker = null;
    for (const o of st.obs) {
      const ox = o.x - u.x, oz = o.z - u.z, ahead = ox * fx0 + oz * fz0;
      if (ahead > 0.2 && ahead < 4.2 && Math.abs(ox * fz0 - oz * fx0) < 1.4) { blocker = o; break; }
    }
    if (u.revT > 0) { u.revT -= h; u.targetSpeed = -2.4; }
    else if (u.stun > 0) { u.stun -= h; u.targetSpeed = 0.3; }
    else if (blocker) {
      u.targetSpeed = 0; u.blockT += h;
      if (u.blockT > 1.1 && !blocker.topped) { topple(st, K, blocker, u.x, u.z); u.revT = 1.2; u.blockT = 0; }
    } else { u.blockT = 0; u.targetSpeed = clamp(distP * 0.5 + 6.5, 9, 18.5); }
    const want = Math.atan2(gx - u.x, gz - u.z);
    const dw = angNorm(want - u.heading);
    u.heading += clamp(dw * 2.2, -1.7, 1.7) * h;
    const acc = u.targetSpeed > u.speed ? 7.5 : 12;
    u.speed += clamp(u.targetSpeed - u.speed, -acc * h, acc * h);
    const fx = Math.sin(u.heading), fz = Math.cos(u.heading);
    let nx = u.x + fx * u.speed * h, nz = u.z + fz * u.speed * h;
    if (col && col.query) {                          // không đâm vào tòa nhà: dò và tấp vào lề
      let hit = false;
      for (const b of col.query(nx, nz, 1.1)) {
        if (b.maxy < 0.6) continue;
        const dx = Math.max(b.minx - nx, 0, nx - b.maxx), dz = Math.max(b.minz - nz, 0, nz - b.maxz);
        if (dx * dx + dz * dz < 1.1 * 1.1) { hit = true; break; }
      }
      if (hit) { u.speed *= 0.25; u.heading += 1.1 * h * (dw >= 0 ? 1 : -1); nx = u.x; nz = u.z; }
    }
    u.x = nx; u.z = nz;
    u.g.position.set(u.x, gy(K, u.x, u.z), u.z);
    u.g.rotation.y = u.heading;
  }
}

// trực thăng: bay vòng quanh player ~19m, cao ~16m, đèn rọi xuống — hình chóp + vệt đất
function startHeli(st, K) {
  const P = pool(K); if (!P) return;
  const px = K.px(), pz = K.pz();
  st.heli = { on: true, ang: 0, x: px + 30, z: pz, y: gy(K, px, pz) + 16 };
  K.ctx.scene.add(P.g);
  if (P.spot) K.ctx.scene.add(P.spot);
}
function updateHeli(st, K, h) {
  const hl = st.heli; if (!hl || !hl.on) return;
  const P = POOL;
  const px = K.px(), pz = K.pz();
  hl.ang += h * 0.55;
  const R = 19 + Math.sin(st.t * 0.35) * 4;
  const tx = px + Math.sin(hl.ang) * R, tz = pz + Math.cos(hl.ang) * R;
  hl.x += (tx - hl.x) * Math.min(1, h * 1.6);
  hl.z += (tz - hl.z) * Math.min(1, h * 1.6);
  const ground = gy(K, px, pz);
  hl.y += (ground + 16 - hl.y) * Math.min(1, h * 1.2);
  P.g.position.set(hl.x, hl.y, hl.z);
  P.g.rotation.y = Math.atan2(px - hl.x, pz - hl.z);
  P.rotor.rotation.y += h * 15;
  P.trotor.rotation.z += h * 19;
  const covered = !!(st.PU && st.PU.heliCovered && st.PU.heliCovered(px, pz));
  P.cone.material.opacity = covered ? 0.04 : 0.14;
  if (P.spot) {
    P.spot.position.set(hl.x, ground + 0.06, hl.z);
    P.spot.material.opacity = covered ? 0.1 : 0.5;
  }
}
// gỡ ô tô + trực thăng khỏi scene (pool giữ lại, không dispose)
function clearUnits(st, K) {
  for (const u of st.cars) { if (u.g && u.g.parent) u.g.parent.remove(u.g); }
  st.cars.length = 0;
  if (st.heli && POOL) {
    if (POOL.g.parent) POOL.g.parent.remove(POOL.g);
    if (POOL.spot && POOL.spot.parent) POOL.spot.parent.remove(POOL.spot);
  }
  st.heli = null;
}

// ---- THẮNG: minh chui vào quán trà đá, anh Phong đã ngồi sẵn ----
function winScene(st, K) {
  st.phase = 'win'; st.over = true;
  const T = K.THREE;
  try { if (st.P) st.P.setHeat(0); } catch (e) { /* core bận */ }   // sao sạch, xe máy core tự biến mất
  try { if (st.PU && st.PU.clearRoadblock) st.PU.clearRoadblock(); } catch (e) { /* không có rào */ }
  clearUnits(st, K);
  st.stun.length = 0;
  sDing();
  const x = K.px(), z = K.pz();
  const sp = (K.clearSpot && K.clearSpot(x, z, 1.5, 14)) || { x, z };
  const gx = sp.x, gz = sp.z, gyy = gy(K, gx, gz);
  const tea = new T.Group();
  const fbTea = new T.Mesh(geoTea(T), new T.MeshLambertMaterial({ vertexColors: true }));
  tea.add(fbTea);                                        // hình tạm, kho thay ngay khi tải được
  K.addProp(tea, gx, gz);
  swapTeaKho(K, tea, fbTea);
  const a = Math.atan2(x - gx, z - gz);              // hướng từ bàn về phía player
  const phong = (K.realPerson && K.realPerson((K.KIT && K.KIT.copCloth) || 0, 'Anh Phong')) || null;
  if (phong) {
    phong.rotation.y = a + Math.PI;                  // Phong quay về phía player
    K.addProp(phong, gx - Math.sin(a) * 1.05, gz - Math.cos(a) * 1.05);
  }
  try {                                              // player ngồi vào bên kia bàn
    const hd = a + Math.PI;
    if (K.ctx.player && K.ctx.player.teleport) K.ctx.player.teleport(gx + Math.sin(a) * 1.05, gz + Math.cos(a) * 1.05, hd);
  } catch (e) { /* không dịch được */ }
  const camA = a + 0.9;
  K.ctx.freeCam = { p: [gx + Math.sin(camA) * 3.4, gyy + 1.9, gz + Math.cos(camA) * 3.4], l: [gx, gyy + 1.05, gz], ctd: true };
  K.talk([
    { sp: '', vi: 'Minh chui vào quán trà đá, thở phào, gọi một cốc.' },
    { sp: 'Anh Phong', vi: 'Cho anh cốc nữa.' },
    { sp: 'Minh', vi: '...Anh ngồi đây từ bao giờ thế ạ?' },
    { sp: 'Anh Phong', vi: 'Từ lúc em bốc đầu. Uống đi, mai lên phường kể nốt.' },
  ], { closable: false, after: () => { try { K.succeed([]); } catch (e) { /* framework không có */ } } });
}

// ---- THUA: bị ép dừng 2s → chơi lại ngay tại chỗ, không mất tiền, sao sạch ----
function loseNow(st, K) {
  st.phase = 'lost';
  try { if (st.P) st.P.setHeat(0); } catch (e) { /* core bận */ }
  try { if (st.PU && st.PU.clearRoadblock) st.PU.clearRoadblock(); } catch (e) { /* không có rào */ }
  clearUnits(st, K);
  st.stun.length = 0;
  for (const o of st.obs) { o.topped = false; o.fallT = -1; o.piv.quaternion.set(0, 0, 0, 1); }
  K.talk([
    { sp: 'Anh Phong', vi: 'Xuống xe! Cho em chạy lại, lần này chạy cho tử tế.' },
  ], { after: () => resume(st, K) });
}
function resume(st, K) {
  // st.t KHÔNG reset: VIEC "ẩn liên tục 10s thắng bất cứ lúc nào sau 30s đầu" —
  // 30s đó tính từ lúc bắt đầu truy đuổi. Nếu mỗi lần thua lại reset st.t=0 thì
  // sau mỗi lần thua phải sống thêm 30s nữa không bị thấy, trong khi xe đuổi luôn
  // chạy nhanh hơn xe máy (24.5 > 22.2 m/s, không bao giờ bỏ cuộc) → gần như
  // không thể thắng (thực nghiệm: bot thua 6 lần, segment dài nhất chỉ đạt t=25.8).
  st.hidden = 0; st.pinT = 0; st.seen = false; st.reT = 0; st.farT = 0;
  st.stage = 1; st.phase = 'run'; st.losses++; st.chkT = 0;
  try { if (st.P) st.P.setHeat(HEAT_PIN); } catch (e) { /* core bận */ }
  // kẻ đuổi cũ đang bám sát ngay chỗ thua: dịch hết ra xa 42–95m rồi mới cho chạy
  // lại — không thì luật "bám sát 2s" sập ngay → vòng lặp thua vô hạn khi người
  // chơi không kịp ga. Core đã thu xe (heat=0) thì gọi bù 1 xe.
  const px = K.px(), pz = K.pz();
  let live = 0;
  for (const c of (st.P && st.P._chasers) || []) {
    if (c.mode !== 'run') continue;
    const node = roadNode(K, px, pz, 42 + live * 28, 95 + live * 35, true);
    if (node) { c.x = node.x; c.z = node.z; c.heading = Math.atan2(px - c.x, pz - c.z); }
    c.speed = 0; c.targetSpeed = 0;
    c._usT = 0; c._usX = c.x; c._usZ = c.z;
    live++;
  }
  if (!live) spawnBikes(st, K, 1);     // anh Phong lại lên xe, đuổi tiếp tại chỗ
  syncStage(st, K);                    // bù đơn vị cho các mốc đã qua (loseNow xoá hết)
}
// Đồng bộ stage với st.t luỹ kế, im lặng (không toast) — dùng sau khi resume:
// loseNow đã clearUnits nên xe/rào/trực thăng của các mốc T2/T3/T4 phải nạp lại.
function syncStage(st, K) {
  let guard = 0;
  while (st.stage < 4 && guard++ < 4) {
    if (st.stage === 1 && st.t >= T2) {
      st.stage = 2;
      spawnBikes(st, K, 1);
      try { if (st.PU && st.PU.debugRoadblock) st.PU.debugRoadblock(); } catch (e) { /* không đặt được rào */ }
    } else if (st.stage === 2 && st.t >= T3) { st.stage = 3; spawnCars(st, K, 2); }
    else if (st.stage === 3 && st.t >= T4) { st.stage = 4; startHeli(st, K); }
    else break;
  }
}

export function hud(st, def, en) {
  const n = Math.min(HIDE_NEED, Math.floor(st.hidden || 0));
  return { prog: (en ? 'Hidden ' : 'Khuất mắt ') + n + '/10', bar: n / HIDE_NEED };
}

export function end(st, def, K) {
  st.over = true;
  clearUnits(st, K);
  // obstacle không qua addProp (geometry kho dùng chung) → gỡ tay + dispose
  // phần hình tạm nếu kho chưa kịp thay (geometry kho bake CHUNG, không dispose)
  for (const o of st.obs) {
    if (o.piv && o.piv.parent) o.piv.parent.remove(o.piv);
    if (o.fb) { o.fb.geometry.dispose(); o.fb.material.dispose(); o.fb = null; }
  }
  st.cars.length = 0; st.stun.length = 0; st.obs.length = 0;
  st.heli = null;
  try { if (st.W) st.W.forceSeen = null; } catch (e) { /* restore hook */ }
  try { if (st.P) st.P.setHeat(0); } catch (e) { /* sao sạch sau nhiệm vụ */ }
  if (K.ctx && K.ctx.freeCam && K.ctx.freeCam.ctd) K.ctx.freeCam = null;
  st.P = st.W = st.PU = null;
}

export const troCatUidui = { init, tick, hud, key: () => false, end };