// hinh_ch3m11.js — ch3m11 "Giờ cao điểm": hình nền phố cho tuyến đón/trả khách.
// Mọi vật nhìn thấy lấy từ kho (assets/muon/kho/*.glb) qua muon.inst — mỗi bộ
// inst bake vào MỘT InstancedMesh dùng chung atlas = 1 lượt vẽ; người bán là
// K.realPerson (có animation thở/vẫy sẵn từ cast). Không tự dựng hình khối:
// luật KHO.md — vật kho có thì bắt buộc dùng kho.
//
// Ngân sách (DEP): +~59 nghìn tam giác, +~10 lượt vẽ, không đèn mới, không file
// tải ngoài. Toạ độ tính theo hệ trục của tuyến (st.cor từ rushCor): u = phần
// tuyến start→dest (0..1), c = mét ngang (+c về phía pháp tuyến n=(uz,-ux)).
// Cỡ vật theo mét thật (kho_ket.json): day_pho 24.3x6x6.4 · cot_dien cao 9,
// dây span 9.6 · cho_rau 5.4 vuông · o_che cao 2.6 · hang_rao dài 3.3 ·
// coc_giao_thong cao 1.4 (cụm cọc tiêu).
//
// Giao ước: xuất đúng MỘT tên rushHinh(K, st) -> handle|null.
//  - Headless (smoke test không có scene/THREE/document) hoặc thiếu hệ trục
//    tuyến: trả null, không đụng gì.
//  - GLB tải chậm hơn nhiệm vụ kết: mọi .then đều kiểm alive + K.dead() rồi
//    bỏ qua — không bao giờ add vào scene sau khi đã dọn. muon chỉ fetch sau
//    state.started và tải TUẦN TỰ từng bộ: vài giây đầu nhiệm vụ có cụm chưa
//    vào scene (đo được ở test: lúc bắt đầu 0/9 slot, ~6s sau đủ hết).
//  - handle.dispose(): gỡ mọi thứ đã add khỏi scene. KHÔNG dispose geometry/
//    material — atlas và bake cache của muon dùng chung cả game.
import { createMuon } from './muon_xe.js';

// Tất cả đồ đặt một bên tuyến (c > 0) ở khoảng 17..120m trước máy quay: bên c < 0
// là lề phố thành phố trồng cây to + đèn cao áp nên vật đặt đó bị cây che kín
// (đã chụp thử và đối chiếu toạ độ chiếu lên màn ảnh 1440x810). Mỗi lúc chụp
// (u=0.15/0.4/0.65/0.9) đều có ít nhất một cụm trong khung nhìn.
// it = [u, c, ry?] — ry là góc thế giới tuyệt đối quanh trục Y (mặc định ry0: dọc tuyến).
const DEP11 = [
  // dãy nhà ống/cửa hàng: mặt tiền (ry=0) hướng vào tim đường, mỗi dãy một lúc chụp
  { name: 'kho/day_pho', n: 2, at: [[0.28, 12, 0], [0.72, 13, 0]] },
  // cột điện chằng dây, thấy rõ ở lúc 2 và 3
  { name: 'kho/cot_dien', n: 2, at: [[0.55, 9.6], [0.78, 9.6]] },
  // đoạn căng nhất giữa tuyến: hàng rau + ô che + bà bán đứng sau hàng
  { name: 'kho/cho_rau', n: 1, at: [[0.475, 9.8]] },
  { name: 'kho/o_che', n: 1, at: [[0.462, 10.4]] },
  // cuối tuyến: rào chắn + cụm cọc tiêu quây đoạn sửa đường (đã xác nhận thấy trong ảnh)
  { name: 'kho/hang_rao', n: 2, at: [[0.965, 8.9], [0.985, 9.4]] },
  { name: 'kho/coc_giao_thong', n: 1, at: [[0.945, 9.3]] },
];
// người bán đứng sau hàng, mặt hướng ra đường (shirt, tên trong CAST story_cast)
const NGUOI11 = [
  { shirt: 0xb5523b, who: 'Bà bán quà', u: 0.49, c: 12.6 },
  { shirt: 0x2f9e8f, who: 'Cô bán hàng', u: 0.20, c: 10.2 },
];

export function rushHinh(K, st) {
  const ctx = K && K.ctx;
  // headless: không scene, không THREE, không DOM — nhiệm vụ chạy thuần logic
  if (!ctx || !ctx.scene || !K.THREE || typeof document === 'undefined') return null;
  const cor = st && st.cor;
  if (!cor || !cor.L || !(cor.ux || cor.uz)) return null;
  const T = K.THREE;
  const ux = cor.ux, uz = cor.uz, nx = cor.nx, nz = cor.nz, L = cor.L;
  const ry0 = Math.atan2(ux, uz);                       // +z cục bộ => dọc tuyến
  const gy = (x, z) => {
    try { const y = ctx.city && ctx.city.groundY && ctx.city.groundY(x, z); return typeof y === 'number' && isFinite(y) ? y : 0; }
    catch (e) { return 0; }
  };
  const at = (f, c) => {
    const x = cor.ax + ux * f * L + nx * c, z = cor.az + uz * f * L + nz * c;
    return { x, z, y: gy(x, z) };
  };

  let mu = null;
  try { mu = createMuon(ctx); } catch (e) { return null; }
  const alive = { v: true };
  const mine = [];                                      // mọi thứ đã add vào scene
  const q = new T.Quaternion(), eu = new T.Euler();
  const pv = new T.Vector3(), sv = new T.Vector3(1, 1, 1), m4 = new T.Matrix4();

  for (const job of DEP11) {
    let pr = null;
    try { pr = mu.inst(job.name, job.n); } catch (e) { pr = null; }
    if (!pr || typeof pr.then !== 'function') continue; // kho hỏng => bỏ qua, không fallback hình khối
    pr.then((im) => {
      if (!alive.v || K.dead() || !im) return;          // nhiệm vụ kết trước khi GLB về: bỏ
      job.at.forEach((it, i) => {
        const a = at(it[0], it[1]);
        eu.set(0, typeof it[2] === 'number' ? it[2] : ry0, 0); q.setFromEuler(eu);
        pv.set(a.x, a.y, a.z); sv.setScalar(it[3] || 1);
        m4.compose(pv, q, sv); im.set(i, m4);
      });
      im.flush();
      im.group.name = 'hinh11';
      ctx.scene.add(im.group); mine.push(im.group);
    }).catch(() => { /* tải lỗi: muon đã tự retry 2 lần, để yên */ });
  }

  for (const v of NGUOI11) {
    let g = null;
    try { g = K.realPerson(v.shirt, v.who); } catch (e) { g = null; }
    if (!g) continue;                                   // headless/cast lỗi: không người bán
    const a = at(v.u, v.c);
    const s = v.c >= 0 ? -1 : 1;                        // mặt hướng vào tim đường
    g.position.set(a.x, a.y, a.z);
    g.rotation.y = Math.atan2(nx * s, nz * s);
    g.name = 'hinh11';
    ctx.scene.add(g); mine.push(g);
  }

  return {
    dispose() {
      alive.v = false;
      for (const g of mine) if (g.parent) g.parent.remove(g);
      mine.length = 0;
    },
  };
}