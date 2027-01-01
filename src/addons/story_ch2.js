import { HINH06 } from './hinh_m06.js';
// story_ch2.js — Chương 2 — Ăn uống & vỉa hè (nhiệm vụ 6–10).
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN CHỐT ĐỂ NGUYÊN VĂN (joke, caption).
// Phần còn lại (lời thoại mở đầu, lựa chọn, params, thưởng) do Q1 viết theo
// CHUNG.md: ngắn, cùng giọng, không đưa người thật vào.
//
// Giao ước (xem comment cuối story_data.js): file này xuất đúng 3 tên
// CHAPTER, SPOTS, TYPES. story.js KHÔNG import file này trực tiếp —
// story_data.js gộp registry rồi khung đọc.
//
// Toạ độ: KHÔNG hard-code — spot đi qua city.pois → LAYOUT → snap đường
// (resolveSpot của khung). SPOTS dưới đây tính theo elipse hồ Gươm
// (city.pois.lake → LAYOUT.lake fallback), cùng hệ số 1.22 với 'holuom'.

// caption helper — cùng shape với CAP bên story_data.js
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// dep06 VIEC 2026-12-31: lớp hình ch2m6 (quán phở, cảnh cờ tướng ven hồ,
// khay/bát đẹp, nước dùng bắn) — file riêng, import tĩnh theo VIEC; headless
// mock THREE thì mọi builder của nó trả null nên nhiệm vụ chạy y như cũ.

// m9: cảnh bàn trà + 2 fan ngồi (goat_scene.js) — nạp động để smoke test
// headless (thư mục tmp không có file này) chỉ nhận reject rồi chạy như cũ.
const GS = import('./goat_scene.js').catch(() => null);
// m9 cuối: mini-game đá luân lưu (tro_luanluu.js) — cũng nạp động, headless
// không có file thì LUx giữ nguyên null và nhiệm vụ chạy theo kết quả cũ.
let LUx = null;
const LUF = import('./tro_luanluu.js').catch(() => null);
const LUM = LUF.then((m) => { LUx = m && m.LU; });
// m6: khay gỗ + vật lý bát phở trượt (tro_khaypho.js) — cũng nạp động; headless
// thiếu file thì KYx null, nhiệm vụ chạy không khay (vẫn giao/ăn thưởng bình thường).
let KYx = null;
const KYF = import('./tro_khaypho.js').catch(() => null);
const KYM = KYF.then((m) => { KYx = m || null; });
// m7: minigame cướp ghế (tro_cuopghe.js) — nạp động, headless không có
// file thì CG_MOD giữ null và nhiệm vụ chạy thẳng theo kết quả cũ.
let CG_MOD = null;
const CGF = import('./tro_cuopghe.js').catch(() => null);
CGF.then((m) => { CG_MOD = m; });
// caption 2 comment (nhiệm vụ 9)


export const CHAPTER = {
  id: 2,
  title: 'Chương 2 — Ăn uống & vỉa hè',
  quote: 'Tiên học lễ, hậu học... ăn.',
  missions: [
    // ---- 6. Hai bát phở ----
    {
      id: 'ch2m6', num: 6, title: 'Hai bát phở', type: 'ch2_phobo', hoso: false, needBike: true,
      giver: {
        name: 'Cô Hạnh (quán phở Hàng Bồ)',
        short: 'Cô Hạnh',
        where: { vi: 'Quán phở đầu Hàng Bồ, phố cổ', en: 'Pho shop, Hang Bo st., Old Quarter' },
        objVi: 'Tìm Cô Hạnh — quán phở đầu Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Ms. Hanh — the pho shop on Hang Bo (press Q to talk)',
        spot: 'hangbo',
      },
      // VIEC vòng 2: người nhận thật — ông Sửu & ông Dần đánh cờ tướng ven hồ.
      intro: [
        { sp: 'Cô Hạnh', vi: 'Minh ơi! Mang hai bát phở ra bờ hồ cho ông Sửu với ông Dần hộ cô!',
          en: 'Minh! Take two bowls of pho out to the lake for old Suu and old Dan!' },
        { sp: 'Minh', vi: 'Hai ông không ra quán ăn hả cô?',
          en: "They won't come eat at the shop, miss?" },
        { sp: 'Cô Hạnh', vi: 'Hai ông đánh cờ từ sáng, ai đứng lên trước là coi như thua!',
          en: "They've been playing chess since dawn — whoever stands up first loses!" },
      ],
      objective: {
        vi: 'Mang hai bát phở cho ông Sửu và ông Dần trước khi nguội. Lái êm kẻo đổ.',
        en: 'Get two bowls of pho to Mr. Suu and Mr. Dan before they go cold. Ride smooth or they spill.',
      },
      //arriveR: bán kính giao hàng (m). pay2/pay1: tiền bo khi còn nguyên 2 bát /
      // còn 1 bát. clock: số giây phở nguội. wps: các điểm mốc trên tuyến đường
      // thật (~756 m, ≥4 khúc rẽ) từ quán ra bờ hồ; dest = điểm cuối. holes: vị
      // trí ổ gà / gờ giảm tốc đặt dọc tuyến.
      params: {
        arriveR: 8, pay2: 100000, pay1: 50000, clock: 100,
        wps: [[568, -246], [568, -184], [506, -184], [506, -122], [444, -122],
          [444, -60], [382, -60], [382, -122], [320, -122], [320, -60],
          [265.2, -51.6], [272, 0], [252, -20]],
        holes: [[2, 0], [6, 1]],   // [đoạn wps, 0=ổ gà | 1=gờ giảm tốc]
      },
      // thoại thắng mặc định = nguyên 2 bát; còn 1 bát thì tick chọn câu khác.
      success: [
        { sp: 'Ông Sửu', vi: 'Còn nguyên hai bát! Cháu lái xe hay bay đấy?',
          en: 'Both bowls still full! Do you ride a scooter or fly?' },
        { sp: 'Ông Dần', vi: 'Ăn đi rồi đánh tiếp. Tôi sắp chiếu tướng rồi!',
          en: 'Eat up then keep playing. I am one move from check!' },
        { sp: 'Ông Sửu', vi: 'Ông nói câu đấy từ hôm qua!',
          en: 'You have said that since yesterday!' },
      ],
      captions: [
        { text: 'Giao phở cho hai cụ đánh cờ. Phở nóng, cờ còn nóng hơn.',
          en: 'Delivered pho to two chess-playing grandpas. The pho is hot, the chess game hotter.',
          comments: [{ user: '@quanpho_dauphoi', text: 'hai ông ấy nợ cô tám bát rồi đấy' }] },
      ],
    },
    // ---- 7. Cướp ghế xem bóng (minigame tro_cuopghe.js) ----
    {
      id: 'ch2m7', num: 7, title: 'Cướp ghế xem bóng', type: 'ch2_cuopghe', hoso: false,
      need: 20000, fee: 20000, feeVi: 'Gọi một cốc nước', feeEn: 'Bought a drink',
      needLine: { sp: 'Béo', vi: 'Muốn ngồi xem thì phải gọi nước! Có 20 nghìn mà mày còn {M} à?' },
      reward: 30000,
      giver: {
        name: 'Béo (bạn thân)',
        short: 'Béo',
        where: { vi: 'Trà đá Hàng Bồ, phố cổ', en: 'Iced-tea stall, Hang Bo st., Old Quarter' },
        objVi: 'Tìm Béo — trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Beo — the iced-tea stall on Hang Bo (press Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh ơi, tối nay quán bà Tư hết chỗ xem bóng rồi! Mày vào giành cho tao một ghế!' },
        { sp: 'Bà Tư', vi: 'Năm người mà có bốn cái ghế. Nhạc tắt là ngồi, ai đứng thì về!' },
      ],
      objective: {
        vi: 'Nhạc bật thì chạy quanh vòng ghế. Nhạc tắt thì lao vào ghế trống, bấm Space để ngồi.',
        en: 'While the music plays, run around the ring. When it stops, dash for a free chair and press Space to sit.',
      },
      success: [
        { sp: 'Béo', vi: 'Giỏi! Dậy cho tao ngồi.' },
        { sp: 'Minh', vi: 'Thế tao ngồi đâu?' },
        { sp: 'Béo', vi: 'Mày đứng xem, trẻ mà!' },
      ],
      fail: [
        { sp: '', vi: 'Hết ghế rồi! Nhưng chưa kết thúc — chơi lại vòng đó.' },
      ],
      joke: 'Cướp được ghế cho bạn, còn mình thì đứng xem — đúng chất bạn thân.',
      captions: [
        {
          text: 'Cướp được cái ghế duy nhất trong quán. Cho thằng khác ngồi.',
          comments: [
            { user: 'Béo', text: 'Ghế êm lắm mày ạ' },
            { user: 'Cụ già', text: 'Lần sau ông nhường, ông chạy từ tốn thôi' },
          ],
        },
      ],
    },
    // ---- 9. GOAT là ai? ---- (số cũ 8 "Trật tự đô thị!" đã bỏ theo VIEC 37 bài)
    {
      id: 'ch2m9', num: 9, title: 'GOAT là ai?', type: 'ch2_goat', hoso: false,
      giver: {
        name: 'Bà Tư (trà đá Hàng Bồ)',
        short: 'Bà Tư',
        where: { vi: 'Trà đá Hàng Bồ, phố cổ', en: 'Iced-tea stall, Hang Bo st., Old Quarter' },
        objVi: 'Tìm bà Tư — trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Mrs. Tu — the iced-tea stall on Hang Bo (press Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Bà Tư', vi: 'Minh ơi cứu bà! Hai thằng kia cãi nhau Rô với M10 từ trưa, gọi đúng hai cốc trà đá mà ngồi bốn tiếng rồi!' },
      ],
      objective: {
        vi: 'Đá luân lưu thắng cả hai ông: Ri Con bắt gôn trước, Râu Con bắt gôn sau. Mỗi trận đá 5 quả, vào 3 quả là thắng.',
        en: 'Win two shoot-outs: Ri Con in goal first, then Râu Con. 5 kicks each, score 3 to win.',
      },
      params: {},
      // the whole argument: one boast, one answer, no replies to pick
      row: [
        { sp: 'Ri Con', act: 'slam', vi: '(đập bàn) Rô đủ nghìn bàn rồi nhé! NGHÌN BÀN! M10 nhà mày có chưa?', en: '(slams the table) Ro has a thousand goals! A THOUSAND! What has your M10 got?' },
        { sp: 'Râu Con', act: 'pointMe', vi: 'Nghìn bàn mà có cúp vàng thế giới không? M10 có rồi nhé!', en: 'A thousand goals, but where is the golden cup? M10 has one!' },
      ],
      success: [],
      fail: [
        { sp: 'Bà Tư', vi: 'Trời ơi, vỡ hết cốc của bà rồi! Rô với M10 có biết chúng mày là ai đâu mà đánh nhau!' },
      ],
      joke: 'Cãi nhau bốn tiếng, không ai chịu ai. Đến lúc trả tiền thì cả hai đồng thanh: "Minh trả!"',
      captions: [
        { text: 'GOAT là bà Tư! Ba mươi năm bán trà đá, chưa nghỉ trận nào!', comments: [
          { user: '@cauberungdong', text: 'Ronaldo là BOAT' },
          { user: '@bin_m10', text: 'Messi là GOAT' },
          { user: '@baTu_nuocche', text: '...' },
        ] },
      ],
    },
  ],
};

// Registry spot của chương 2 (story.js resolveSpot tra bảng này trước,
// rồi mới tới tên built-in; toạ độ trả về còn được snap về đường gần nhất).
export const SPOTS = {
};

// Registry type của chương 2 — các nhiệm vụ 6..10 gắn vào đây
// (mỗi type một commit, tiền tố ch2_). Khung đọc TYPES[def.type]:
// init(st,def,spot,K) / tick(h,st,def,K) / hud(st,def,en) / key(e,st,def,K)? / end(st,def,K)?
// Lưu ý: khung (curUpd) đã tự cộng st.t mỗi tick — tick của chương KHÔNG cộng lại.

// Hai bát phở đặt ở điểm trả hàng (khối đơn giản, dropProp của khung sẽ dispose).
// VIEC 2026-12-29: có face ({fx,fz} hướng ra đường) thì cặp bát xếp song song
// lề (offset vuông góc với hướng đường) để cả hai bát ra khỏi tim đường.
function addBowls(K, x, z, face) {
  let o2 = [2.2, 1.1];
  if (face) {
    const L = Math.hypot(o2[0], o2[1]);
    let px = face.fz, pz = -face.fx;                 // vuông góc hướng ra đường
    if (px * o2[0] + pz * o2[1] < 0) { px = -px; pz = -pz; }
    o2 = [px * L, pz * L];
  }
  for (const o of [[0, 0], o2]) {
    const g = new K.THREE.Group();
    const bowl = new K.THREE.Mesh(
      new K.THREE.CylinderGeometry(1.1, 0.7, 0.5, 12),
      new K.THREE.MeshLambertMaterial({ color: 0xf5f0e6 })
    );
    bowl.position.y = 0.25;
    g.add(bowl);
    K.addProp(g, x + o[0], z + o[1]);
  }
}

// ---- m6: tiện ích khay phở (tray gắn giá cốp xe, bát trượt trong khay) ----
// Xe đang điều khiển (khung gán player.state.vehicle mỗi khi lên/xuống xe).
function phoVehOf(K) {
  const p = K.ctx && K.ctx.player && K.ctx.player.state;
  return p ? p.vehicle : null;
}
// Toạ độ con trong hệ toạ độ xe → thế giới (trục +z xe = trước, +x = phải).
function phoLocalToWorld(vs, lx, lz) {
  const c = Math.cos(vs.heading), s = Math.sin(vs.heading);
  return { x: vs.x + lx * c + lz * s, z: vs.z - lx * s + lz * c };
}
function phoGroundAt(K, x, z) {
  const c = K.ctx && K.ctx.city;
  return c && c.groundY ? c.groundY(x, z) : 0;
}
// Khay + hai bát: tạo lazily trong tick (module nạp động có thể về muộn).
// Khay nằm trong scene nhưng invisible cho tới khi người chơi lên xe — lúc đó
// gắn vào group xe (đổi xe → gắn lại sang xe mới); xuống xe vẫn ở trên xe.
function phoMakeTray(K, st) {
  if (!KYx) return;
  st.tray = KYx.makeTray(K);
  st.tray.visible = false;
  K.ctx.scene.add(st.tray);
  st.run = KYx.trayRun();
  st.bowlObjs = [KYx.makeBowl(K), KYx.makeBowl(K)];
  for (const b of st.bowlObjs) st.tray.add(b);
}
// Bát trượt ra khỏi khay: rời khay, ném parabol ra đường, đáp xuống là
// thành vũng + mảnh vỡ (prop) kèm tiếng "choang".
function phoDropBowl(K, st, i) {
  const m = st.bowlObjs && st.bowlObjs[i];
  if (!m) return;
  const b = st.run.bowls[i];
  const home = KYx.HOME[i];
  const lx = home[0] + b.ox, lz = home[1] + b.oz;
  const vs = phoVehOf(K);
  let wx = m.position.x, wy = 0.9, wz = m.position.z;
  let dx = 1, dz = 0;
  if (vs && vs.heading != null) {   // xe thật có toạ độ; mock headless có thể thiếu
    const w = phoLocalToWorld(vs, lx, lz);
    wx = w.x; wz = w.z; wy = (vs.y || 0) + 0.82;
    const c = Math.cos(vs.heading), s = Math.sin(vs.heading);
    const L = Math.hypot(b.ox, b.oz) || 1;   // hướng văng: từ tim khay ra ngoài
    dx = (b.ox * c + b.oz * s) / L;
    dz = (-b.ox * s + b.oz * c) / L;
  }
  const sp = K.speed();
  st.tray.remove(m);
  K.ctx.scene.add(m);
  m.position.set(wx, wy, wz);
  st.falling.push({
    m, vx: dx * (1 + sp * 0.08), vy: 1.5, vz: dz * (1 + sp * 0.08),
  });
  K.toast('Trượt khỏi khay — mất một bát phở rồi!',
    'Slid off the tray — one bowl of pho lost!', '#ff4d6d');
}
// Mất cả hai bát: cô Hạnh đóng lại hai bát mới tại quán (nhiệm vụ không thua).
function phoRefill(K, st) {
  st.run = KYx.trayRun();
  // Bát cũ (đã rơi / đang rơi): gỡ khỏi scene + dispose. makeBowl tạo geometry/
  // material RIÊNG cho từng bát nên dispose an toàn (không dùng chung singleton).
  for (const f of st.falling) if (f.m.parent) f.m.parent.remove(f.m);
  st.falling = [];
  for (const m of st.bowlObjs) {
    if (m.parent) m.parent.remove(m);
    m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
  st.bowlObjs = [KYx.makeBowl(K), KYx.makeBowl(K)];
  for (const b of st.bowlObjs) st.tray.add(b);
  st.alive = 2;
  st.slipMax = 0;
}
// ---- VIEC vòng 2: tuyến mốc + về lại quán khi mất bát / phở nguội ----
// Chiều dài polyline của tuyến (mét) — gate "đi quá nửa đường" chống thắng
// bằng cách đứng yên / dịch chuyển lạ.
function phoPathLen(wps) {
  let L = 0;
  for (let i = 1; i < wps.length; i++) L += Math.hypot(wps[i].x - wps[i - 1].x, wps[i].z - wps[i - 1].z);
  return L;
}
// Dịch người chơi (+ xe nếu đang lái) về sát quán, hướng đầu về wps[0]: mất
// bát hoặc phở nguội thì cô Hạnh chan bát khác ngay, không bắt đi bộ quay đầu.
function phoTeleportShop(K, st) {
  const w0 = st.wps[0];
  const city = K.ctx.city || {};
  const wet = (x, z) => { try { return !!(city.waterAt && city.waterAt(x, z)); } catch (e) { return false; } };
  let x = st.home.x + (w0.x - st.home.x) * 0.15;
  let z = st.home.z + (w0.z - st.home.z) * 0.15;
  const d = K.dryPoint(x, z);
  if (d && !wet(d.x, d.z)) { x = d.x; z = d.z; } else { x = st.home.x; z = st.home.z; }
  const p = K.snapPoint(x, z);
  const hd = Math.atan2(w0.x - p.x, w0.z - p.z);
  const pl = K.ctx.player;
  if (pl && typeof pl.teleport === 'function') pl.teleport(p.x, p.z, hd);
  const vs = phoVehOf(K);            // đang lái: dừng xe, hướng đầu về wps[0]
  if (vs) { vs.vx = 0; vs.vz = 0; vs.speed = 0; if (vs.heading != null) vs.heading = hd; }
  const cam = pl && pl.camera;       // on-foot camera không tự theo heading — snap
  if (cam && typeof cam.yaw === 'number') { cam.yaw = hd; cam.snap = true; }
  st.lastX = K.px(); st.lastZ = K.pz();
}
// Mất cả hai bát / phở nguội → cô Hạnh chan bát nóng khác, thoại nguyên văn
// VIEC, người chơi về lại sát quán, beacon chỉ wps[0]; nhiệm vụ không thua.
function phoBackToShop(K, st, kind) {
  if (kind === 'cooled') {
    K.toast('Phở nguội mất rồi! Đây, cô chan bát nóng khác, nhanh lên!',
      'The pho went cold! Here, a fresh hot bowl — hurry!', '#ffd166');
  } else {
    K.toast('Đổ hết rồi à? Đây, cô chan bát khác, đi êm thôi!',
      'Spilled them all? Here, another bowl — ride smooth!', '#ffd166');
  }
  if (KYx && st.tray) phoRefill(K, st);
  else { st.alive = 2; st.slipMax = 0; }
  st.cool = 0;
  st.wi = 0;
  st.leftHome = false; st.moved = 0;
  st.stage = 'deliver';
  phoTeleportShop(K, st);
  K.setBeacon([{ x: st.wps[0].x, z: st.wps[0].z, color: K.KIT.uiGold, h: 26 }]);
}

const SIU_T = 1.4, JUMP_MAX = 9;   // m9: seconds the big SIUUU stays after the landing; never wait longer than JUMP_MAX

// ---- m7 Cướp ghế xem bóng (tro_cuopghe.js) ----
// toạ độ cục bộ theo trục st.u (ux,uz) tại vòng ghế (st.cx, st.cz)
function cgAt(st, lat, s) {
  return { x: st.cx + st.ux * s + st.uz * lat, z: st.cz + st.uz * s - st.ux * lat };
}
// Minh dựng xe + tới giữa vòng (trò chơi tự ghim Minh vào vòng ghế)
function cgGetOff(st, K) {
  const pl = K.ctx && K.ctx.player, ps = pl && pl.state;
  if (!ps) return;
  const v = !ps.onFoot && ps.vehicle;
  if (v && pl.detachVehicle) {
    pl.detachVehicle();
    if (v.group && v.state) {
      const b = cgAt(st, -2.2, -4.5);
      v.state.x = b.x; v.state.z = b.z; v.state.heading = Math.atan2(st.ux, st.uz);
      v.group.position.x = b.x; v.group.position.z = b.z; v.group.rotation.y = v.state.heading;
    }
  }
  if (pl.teleport) pl.teleport(st.cx, st.cz, Math.atan2(st.ux, st.uz));
}
// vào trò: dựng 4 đối thủ + Béo (hóng ở góc trà đá), mount minigame
function cgGo(st, def, K) {
  st.phase = 'cg'; st.talking = false;
  K.setBeacon([]);
  cgGetOff(st, K);
  const mod = CG_MOD;
  const live = !!(mod && K.ctx && K.ctx.scene && K.THREE);
  st.cgNpcs = [];
  let beo = null;
  if (live) {
    const roster = (mod && mod.NPC_ROSTER) || [];
    for (let i = 0; i < 4; i++) {
      const r = roster[i] || { who: 'Anh khách', shirt: 0x3a4454 };
      const a = cgAt(st, 6.5, -4 + i * 2.4);
      const g = (K.realPerson && K.realPerson(r.shirt, r.who)) || new K.THREE.Group();
      st.cgNpcs.push(K.addProp(g, a.x, a.z) || g);
    }
    beo = (K.realPerson && K.realPerson(0xffb84d, 'Béo')) || null;
    if (beo) {
      const a = cgAt(st, 5.1, -1.4);
      beo = K.addProp(beo, a.x, a.z) || beo;
      beo.rotation.y = Math.atan2(st.cx - a.x, st.cz - a.z);
    }
  }
  if (!live) {
    // headless (không màn hình): chạy core thuần, thắng thì vào thoại luôn
    st.cg = { mod: mod || null, G: mod ? mod.newGame((Math.random() * 1e9) | 0) : null, handle: null };
    if (!st.cg.G) { st.phase = 'cgwin'; st.cgWinT = 99; return; }
    return;
  }
  st.cg = { mod, G: mod.newGame((Math.random() * 1e9) | 0), handle: null, beo };
  st.cg.handle = mod.mount(K, {
    O: { x: st.cx, z: st.cz }, u: { x: st.ux, z: st.uz },
    G: st.cg.G, npcs: st.cgNpcs, beo,
    onEvent: (ev, g) => cgEvent(st, def, K, ev, g),
  });
}
// sự kiện từ core (trình duyệt qua onEvent, headless qua drainEvents trong tick)
function cgEvent(st, def, K, ev, G) {
  if (ev.t === 'round') {
    st.round = ev.round || 0;
    st.chairs = Math.max(1, 4 - (ev.round || 0));
  } else if (ev.t === 'musicOff') {
    K.cue('NGỒI!', 'SIT DOWN!', '#8aff6a', 1.4, 1.2);
  } else if (ev.t === 'push') {
    K.cue('Ê, chưa tắt nhạc!', 'The music is still on!', '#ff4d6d', 1.0, 1.0);
  } else if (ev.t === 'cuTalk') {
    K.toast('Cụ già: "Ông mỏi chân quá..." — mà mắt thì dán vào mấy cái ghế.',
      'Old man: "My legs are tired..." — eyes locked on the chairs.', '#ffd166');
  } else if (ev.t === 'slip') {
    K.toast('Tới sau một nhịp — trượt mất đà, ngồi bệt xuống đất luôn!',
      'A beat too late — he slipped and plopped onto the ground!', '#ffd166');
  } else if (ev.t === 'roundWin') {
    K.toast('Vòng ' + (ev.round + 1) + ' xong! Sang vòng ' + (ev.round + 2) + ' — bớt một ghế.',
      'Round ' + (ev.round + 1) + ' done! Next round: one chair less.', '#8aff6a');
  } else if (ev.t === 'roundLose') {
    // Bà Tư la + chơi lại ĐÚNG vòng đó, nhiệm vụ không hỏng
    K.toast('Bà Tư: "Hết ghế rồi! Làm lại vòng này!"',
      'Ms. Tu: "No chairs left! Run this round again!"', '#ff4d6d');
    const cg = st.cg;
    if (cg) {
      if (cg.handle) { cg.handle.replay(); cg.G = cg.handle.G; }
      else if (cg.mod && cg.G) cg.G = cg.mod.replayGame(cg.G);
    }
  } else if (ev.t === 'win') {
    st.cgOver = true;
    st.phase = 'cgwin';
    st.cgWinT = 0;
    const cg = st.cg;
    if (cg && cg.handle) cg.handle.winScene();
  }
}
function cgTalk(st, def, K) {
  st.talking = true;
  K.talk(def.success, {
    after: () => {
      st.talking = false; st.over = true;
      dropCg(st);
      K.succeed([]);
    },
  });
}
function dropCg(st) {
  const cg = st.cg;
  if (cg && cg.handle) { try { cg.handle.dispose(); } catch (e) { /* không bao giờ kẹt game */ } }
  st.cg = null;
}

export const TYPES = {
  // ---- m6 Hai bát phở: giao hai bát phở cho ông Sửu & ông Dần đánh cờ tướng
  // ven hồ. Tuyến đường thật ~756 m với 12 khúc rẽ, hai chỗ nhìn thấy trước là
  // ổ gà/gờ giảm tốc; bát trượt trên khay theo quán tính (vật lý tro_khaypho.js).
  // Mất cả hai bát hoặc phở nguội (P.clock giây) → cô Hạnh chan bát khác, người
  // chơi về lại sát quán (không thua). Giao: còn 2 bát → pay2 + thoại mặc định;
  // còn 1 bát → pay1 + thoại hai cụ giành bát.
  ch2_phobo: {
    init(st, def, spot, K) {
      const P = def.params;
      st.alive = 2;
      st.slipMax = 0;
      st.stage = 'deliver';        // 'deliver' | 'serve' (đặt bát lên bàn) | 'done'
      st.falling = [];             // bát đang rơi giữa không trung
      st.hintT = -99;
      st.lastImp = -1;
      st.prevSpd = K.speed();
      st.accSm = 0;
      st.latSm = 0;
      st.prevVt = null;
      st.cool = 0;                 // giây kể từ lúc rời quán — phở nguội dần
      st.home = { x: spot.x, z: spot.z };   // quán cô Hạnh — điểm chan bát mới
      st.tray = null; st.run = null; st.bowlObjs = null;
      // Mốc trên tuyến đường thật; điểm cuối là điểm giao (clearSpot kiếm chỗ
      // trống近 bàn cờ — xe vẫn tới được, arriveR giữ nguyên).
      st.wps = P.wps.map((w) => {
        const d = K.dryPoint(w[0], w[1]);
        return K.snapPoint(d.x, d.z);
      });
      const last = st.wps[st.wps.length - 1];
      const cs = K.clearSpot(last.x, last.z, 2.0, 20);
      st.dest = cs ? { x: cs.x, z: cs.z } : last;
      st.wps[st.wps.length - 1] = st.dest;
      st.wi = 0;
      // B4: delivery only counts after leaving the shop and riding at least
      // half of the route (no winning by standing still / teleport)
      st.halfDist = 0.5 * phoPathLen(st.wps);
      st.leftHome = false; st.moved = 0; st.lastX = spot.x; st.lastZ = spot.z;
      st.fx = null;                        // vệt nước/phở vắt khi bát rơi
      // ổ gà / gờ giảm tốc: giữa các đoạn đường chỉ định, nhìn thấy từ xa —
      // chạy qua với tốc độ là bát nhún lên theo cùng EMA.
      st.holes = (P.holes || []).map((hk) => {
        const a = st.wps[hk[0]], b = st.wps[hk[0] + 1];
        const d = K.dryPoint((a.x + b.x) / 2, (a.z + b.z) / 2);
        const s = K.snapPoint(d.x, d.z);
        const ang = Math.atan2(-(b.z - a.z), -(b.x - a.x));   // local +x ⊥ hướng chạy
        const kd = hk[1] ? 'bump' : 'hole';
        HINH06.hazard(K, st, s.x, s.z, ang, kd);
        return { x: s.x, z: s.z, kind: kd, r: hk[1] ? 2.1 : 1.3, cool: 0 };
      });
      st.h06shop = HINH06.shop(K, st.home, spot, st.dest);       // quán phở cô Hạnh
      st.h06dest = HINH06.chessScene(K, st.dest, st.home);       // 2 cụ đánh cờ tướng
      st.hud06 = HINH06.trayHud(K, st);                          // khay nhìn từ trên
      K.setBeacon([{ x: st.wps[0].x, z: st.wps[0].z, color: K.KIT.uiGold, h: 26 }]);
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      // gia tốc dọc làm mượt (EMA) — một nhịp phím vẫn xóc, lết ga từ tốn thì không
      const sp = K.speed();
      const inst = K.clamp((sp - st.prevSpd) / Math.max(h, 1e-4), -25, 25);
      st.accSm += (inst - st.accSm) * Math.min(1, h * 8);
      st.prevSpd = sp;
      const vs = phoVehOf(K);
      const riding = K.onScooter();
      // B4: accumulate travel distance from the shop's position
      if (!st.leftHome && K.dist(st.home.x, st.home.z) > 25) st.leftHome = true;
      const px = K.px(), pz = K.pz();
      st.moved += Math.hypot(px - st.lastX, pz - st.lastZ);
      st.lastX = px; st.lastZ = pz;
      // gia tốc ngang (hệ toạ độ xe) — chỉ tính được khi có vx/vz thật (trình duyệt)
      let lat = 0;
      if (riding && vs && vs.vx != null && vs.vz != null && vs.heading != null) {
        const c = Math.cos(vs.heading), s = Math.sin(vs.heading);
        const vt = vs.vx * c - vs.vz * s;   // vận tốc theo trục ngang (phải)
        if (st.prevVt != null) {
          const li = K.clamp((vt - st.prevVt) / Math.max(h, 1e-4), -30, 30);
          st.latSm += (li - st.latSm) * Math.min(1, h * 8);
        }
        st.prevVt = vt;
        lat = st.latSm;
      } else { st.latSm = 0; st.prevVt = null; }
      // jolt khi va chạm + chạy qua ổ gà/gờ giảm tốc (cùng EMA lên bát)
      let kick = 0;
      const imp = K.ctx.state && K.ctx.state.impact;
      if (riding && imp && imp.t !== st.lastImp) {
        st.lastImp = imp.t;
        kick = 0.8 + Math.min(imp.speed || 0, 20) * 0.61;
      }
      if (riding && st.holes) {
        for (const hz of st.holes) {
          hz.cool = Math.max(0, hz.cool - h);
          if (hz.cool <= 0 && sp > 2.5 && K.dist(hz.x, hz.z) < hz.r) {
            hz.cool = 2.0;   // chỉ xóc một lần mỗi lượt chạy qua
            kick += hz.kind === 'bump' ? 0.3 + sp * 0.08 : 0.5 + sp * 0.12;
          }
        }
      }
      // khay: tạo lazily khi module động về tới; gắn vào giá cốp khi lên xe
      if (!st.tray && KYx) phoMakeTray(K, st);
      HINH06.tick(K, st, h);   // khói pot quán + HUD khay + vệt nước
      if (st.h06dest && st.h06dest.tick) st.h06dest.tick(h);   // bát bay lên bàn cờ
      if (st.tray && st.run) {
        const serving = st.stage === 'serve' || st.stage === 'done';
        if (riding && vs && vs.group && !serving && st.tray.parent !== vs.group) {
          vs.group.add(st.tray);
          st.tray.position.set(0, 0.82, -0.78);   // sau lưng người lái, trên bót đuôi
          st.tray.rotation.set(0, 0, 0);
          st.tray.visible = true;
        }
        // quán tính tác dụng lên bát: xe tăng tốc trước → bát trôi ra sau,
        // xe tăng tốc ngang → bát trôi về phía ngược lại (fx/fz ngược dấu a).
        const fx = -lat * (0.7 + 0.03 * sp);
        const fz = -st.accSm;
        // đang giao: bát đã bay lên bàn — dừng vật lý, khay ẩn, HUD trống
        const fell = serving ? [] : KYx.step(h, st.run, fx, fz, kick);
        st.slipMax = 0;
        st.bowlOff = [];
        for (let i = 0; i < 2; i++) {
          const b = st.run.bowls[i];
          const m = st.bowlObjs[i];
          st.bowlOff.push(b.alive && !serving ? [b.ox, b.oz] : null);
          if (!b.alive) {
            if (!serving && fell.indexOf(i) >= 0 && m && m.parent === st.tray) {
              st.alive--;
              phoDropBowl(K, st, i);
            }
            continue;
          }
          if (serving) continue;
          const home = KYx.HOME[i];
          m.position.set(home[0] + b.ox, 0.03 + b.y, home[1] + b.oz);
          m.rotation.z = -b.ox * 0.8;   // nghiêng theo hướng trượt cho dễ đọc
          m.rotation.x = b.oz * 0.8;
          st.slipMax = Math.max(st.slipMax, Math.hypot(b.ox, b.oz) / KYx.SLIP_R);
        }
        KYx.steam(st.bowlObjs, st.t);
        // phở nguội dần: khói mờ theo đồng hồ (steam() tính lại opacity mỗi frame)
        const coolF = K.clamp(st.cool / P.clock, 0, 1);
        if (coolF > 0 && st.stage === 'deliver') {
          for (const m of st.bowlObjs) {
            const puffs = m && m.userData && m.userData.puffs;
            if (!puffs) continue;
            for (const p of puffs) p.material.opacity *= 1 - 0.85 * coolF;
          }
        }
        // bát đang rơi: parabol + quay tít, đáp đất là vỡ + "choang"
        for (let i = st.falling.length - 1; i >= 0; i--) {
          const f = st.falling[i];
          f.vy -= 14 * h;
          f.m.position.x += f.vx * h;
          f.m.position.y += f.vy * h;
          f.m.position.z += f.vz * h;
          f.m.rotation.x += 6 * h; f.m.rotation.z += 4 * h;
          const gy = phoGroundAt(K, f.m.position.x, f.m.position.z) + 0.02;
          if (f.m.position.y <= gy) {
            f.m.position.y = gy;
            st.falling.splice(i, 1);
            K.ctx.scene.remove(f.m);
            K.addProp(KYx.makeBroken(K), f.m.position.x, f.m.position.z);
            KYx.clang(K);
          }
        }
        // mất cả hai bát / phở nguội → cô Hạnh chan bát khác tại quán (không thua)
        if (st.stage === 'deliver') {
          if (st.alive <= 0) { phoBackToShop(K, st, 'dropped'); return; }
          st.cool += h;
          if (st.cool >= P.clock) { phoBackToShop(K, st, 'cooled'); return; }
        }
      }
      // mốc đường: tới gần mốc hiện tại thì beacon nhảy sang mốc kế tiếp
      // (setBeacon chỉ gọi khi đổi mốc — gọi lại nó rời + gắn lại prop)
      if (st.stage === 'deliver' && riding && st.wi < st.wps.length - 1
          && K.dist(st.wps[st.wi].x, st.wps[st.wi].z) < 13) {
        st.wi++;
        const w = st.wps[st.wi];
        K.setBeacon([{ x: w.x, z: w.z, color: K.KIT.uiGold, h: 26 }]);
      }
      // tới điểm giao: dừng bên bàn cờ, bát còn nguyên bay lên bàn, hai cụ nhận
      if (st.stage === 'deliver' && riding && st.leftHome && st.moved >= st.halfDist
          && K.dist(st.dest.x, st.dest.z) <= P.arriveR) {
        st.stage = 'serve';
        st.serveT = 0;
        if (st.tray) st.tray.visible = false;
        const keep = [];
        for (let i = 0; i < 2; i++) if (st.run && st.run.bowls[i] && st.run.bowls[i].alive) keep.push(st.bowlObjs[i]);
        if (st.h06dest && st.h06dest.serve) st.h06dest.serve(keep.length, keep);
        return;
      }
      // B4: riding but too short a trip — stay silent (hint only for on-foot arrival)
      if (!riding && st.stage === 'deliver' && st.t - st.hintT > 4
          && K.dist(st.dest.x, st.dest.z) <= P.arriveR) {
        st.hintT = st.t;
        K.toast('Đến nơi rồi — nhưng đang đi bộ. Lên xe đã, kẻo phở nguội.',
          'You are there — but on foot. Get on the scooter first.', '#ffd166');
      }
      // đang giao: ~6.5 s bát bay lên + hai cụ húp/giành → thoại thắng
      // (headless không có cảnh: 1 s cho khỏi chờ)
      if (st.stage === 'serve') {
        st.serveT += h;
        if (st.serveT >= (st.h06dest ? 6.5 : 1.0)) {
          st.stage = 'done';
          const pay = st.alive >= 2 ? P.pay2 : P.pay1;
          // B3: the tip is only paid on the FIRST win (same save.paid gate as
          // succeed) — replays used to farm the tip every time.
          if (K.save.paid.indexOf(def.id) < 0) {
            K.addMoney(pay);
            K.toast('Giao phở nóng hổi cho hai cụ đánh cờ. Tiền bo: ' + pay.toLocaleString('vi-VN') + 'đ.',
              'Delivered hot to the two chess players. Tip: ' + pay.toLocaleString('vi-VN') + '₫.', '#8aff6a');
          }
          K.succeed(null, st.alive >= 2 ? {} : {
            success: [
              { sp: 'Ông Dần', vi: 'Có một bát thôi à? Thế ai thua thì nhịn!',
                en: 'Only one bowl? Then the loser skips his!' },
              { sp: 'Ông Sửu', vi: 'Thôi, chia đôi. Tôi ăn thịt, ông húp nước.',
                en: 'Fine, we split it. I take the meat, you take the broth.' },
            ],
          });
          return;
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const left = Math.max(0, Math.ceil(P.clock - st.cool));
      return {
        prog: st.stage === 'deliver'
          ? (en ? 'Bowls: ' + st.alive + ' · ' + left + 's' : 'Còn ' + st.alive + ' bát · ' + left + 's')
          : (en ? 'Serving the bowls…' : 'Đang mời hai cụ ăn phở…'),
        bar: st.stage === 'deliver' ? Math.min(1, st.slipMax) : 1,   // đầy = sắp rơi
      };
    },
    end(st, def, K) {
      // dọn sạch: khay + bát (traverse dispose), bát đang rơi, prop vỡ do
      // addProp lo. Bỏ nhiệm vụ giữa chừng cũng chạy qua đây (cleanupMission).
      if (st.tray) {
        if (st.tray.parent) st.tray.parent.remove(st.tray);
        st.tray.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        st.tray = null;
      }
      if (st.falling) {
        for (const f of st.falling) K.ctx.scene.remove(f.m);
        st.falling = [];
      }
      // Bát rời khay (đã rơi / đã bay lên bàn) không còn trong tray → traverse
      // của tray không với tới; dispose từng bát tại chỗ để không rò geometry.
      if (st.bowlObjs) {
        for (const m of st.bowlObjs) {
          if (m.parent) m.parent.remove(m);
          m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        }
      }
      st.bowlObjs = null;
      st.run = null;
      HINH06.dispose(K, st);   // HUD khay + vệt nước + phở vắt (quán/bàn qua clearProps)
    },
  },

  // ---- m7 Cướp ghế xem bóng: minigame ghế nhạc (tro_cuopghe.js) ----
  // 'go': tới vòng ghế (clearSpot kiếm chỗ trống bán kính 5 m gần trà đá);
  // 'cg': minigame — mount tự chạy, tick chỉ chạy core khi headless;
  // đứng yên lúc nhạc tắt là thua vòng → chơi lại đúng vòng đó;
  // 'cgwin': thắng vòng cuối — chờ Béo đi tới ngồi (~3 s) rồi mới hiện thoại.
  // _cg: smoke/testInject module tro_cuopghe thật (dynamic import không chạy
  // được khi nạp file qua data-URL); trình duyệt thì import động tự nạp.
  ch2_cuopghe: {
    init(st, def, spot, K) {
      st.round = 0; st.chairs = 4; st.cgOver = false; st.cgWinT = 0;
      st.phase = 'go'; st.talking = false; st.over = false;
      const bs = K.kerb(spot);   // vỉa hè, không giữa lòng đường
      const c = K.clearSpot(bs.x, bs.z, 5, 25) || bs;   // khoảng trống ≥ 5 m quanh vòng ghế
      st.cx = c.x; st.cz = c.z;
      let dx = c.x - bs.x, dz = c.z - bs.z;
      const dl = Math.hypot(dx, dz);
      if (dl < 0.5) { dx = 1; dz = 0; } else { dx /= dl; dz /= dl; }
      st.ux = dx; st.uz = dz;
      K.setBeacon([{ x: st.cx, z: st.cz, color: K.KIT.uiGold, h: 10 }]);
    },
    tick(h, st, def, K) {
      if (K.dead() || st.over || st.talking) return;
      if (st.phase === 'go') {
        if (K.dist(st.cx, st.cz) < 5) cgGo(st, def, K);
        return;
      }
      if (st.phase === 'cg') {
        const cg = st.cg;
        if (!cg || cg.handle) return;             // trình duyệt: mount tự chạy trận
        if (!cg.mod || !cg.G || cg.G.over) return;
        let rem = h;
        while (rem > 1e-6) { const s2 = Math.min(rem, 1 / 30); cg.mod.stepGame(cg.G, s2); rem -= s2; }
        for (const ev of cg.mod.drainEvents(cg.G)) cgEvent(st, def, K, ev, cg.G);
        return;
      }
      if (st.phase === 'cgwin') {
        st.cgWinT += h;
        if (st.cgWinT >= 3.2) cgTalk(st, def, K);  // cho Béo đi tới ngồi ghế trước
      }
    },
    hud(st, def, en) {
      if (st.phase === 'go') return { prog: en ? 'To the chair ring' : 'Ra vòng ghế', bar: -1 };
      if (st.phase === 'cgwin') return { prog: en ? 'Chair grabbed!' : 'Cướp được ghế rồi!', bar: 1 };
      const r = (st.round || 0) + 1, ch = st.chairs || 4;
      return {
        prog: en ? 'Round ' + r + '/4: ' + ch + ' chairs left' : 'Vòng ' + r + '/4: còn ' + ch + ' ghế',
        bar: ch / 4,
      };
    },
    key: () => false,
    end(st, def, K) { st.talking = false; st.over = true; dropCg(st); },
    _cg: (m) => { CG_MOD = m; },
  },

  // ---- m9 GOAT là ai?: 5 lượt khiêu khích, giữ thanh căng thẳng dưới max ----
  // Cùng cơ chế hỏi-chọn với m7 (Digit1–3 qua TYPES.key khi headless). Mỗi lượt
  // tension += rise; chọn ok thì −goodCut, tệ thì +add; tension ≥ max là đánh nhau.
  ch2_goat: {
    init(st, def, spot, K) {
      st.part = 'row';     // row (two lines) -> jump (no words) -> penalties
      st.act = null;       // what the scene plays now: slam, pointMe, jump
      st.jumpT = 0;
      st.busy = false;
      // bàn trà + 2 fan ngồi đối diện: cảnh do goat_scene.js dựng (mount async,
      // object thuộc về scene — không qua addProp để outro còn diễn hoạt được
      // sau cleanupMission). Headless không mount được → chỉ còn beacon.
      st.gs = null;
      st.gsDone = false;
      GS.then((m) => {
        st.gsTried = true;
        if (m && !st.gsDone) {
          try { st.gs = m.mount(K, spot, st); } catch (e) { /* không có cảnh, nhiệm vụ vẫn chạy */ }
        }
      });
      // beacon đặt sát quán chị Tư, KHÔNG giữa bàn: camera hội thoại nhìn xuyên
      // qua hình trụ additive sẽ phủ vàng hết cảnh
      K.setBeacon([{ x: spot.x + 1.2, z: spot.z + 1.2, color: K.KIT.uiGold, h: 10 }]);
    },
    tick(h, st, def, K) {
      // mini-game luân lưu (cuối m9): delegated sang tro_luanluu.js khi đang chạy
      if (st.llOn) { if (!K.dead() && LUx) LUx.tick(h, st, K); return; }
      if (K.dead() || st.busy) return;
      if (st.part === 'row') {
        st.busy = true;
        K.talk(def.row.map((L) => ({ ...L, on: () => { st.act = L.act; } })), {
          after: () => { st.busy = false; st.part = 'jump'; st.act = 'jump'; },
        });
      } else if (st.part === 'jump') {
        const p = K.ctx.player.state;          // Minh stands and watches
        if (!st.jumpAt) st.jumpAt = [p.x, p.z];
        p.x = st.jumpAt[0]; p.z = st.jumpAt[1]; p.speed = 0; p.vx = p.vz = 0;
        st.jumpT += h;
        const seen = st.landAt != null && st.jumpT - st.landAt > SIU_T;
        if (!seen && st.jumpT < JUMP_MAX && (st.gs || !st.gsTried)) return;   // no scene (tests): nothing to watch
        st.part = 'kick'; st.busy = true;
        LUM.then(() => {
          if (st.gsDone) return;
          if (LUx) LUx.startSet(st, def, K); else { st.goatWin = true; K.succeed(); }
        });
      }
    },
    key(e, st, def, K) {
      // chỉ nuốt phím khi trò đang chạy; lúc đó ←/→/Space là phím của trò
      if (st.llOn) return LUx ? LUx.key(e, st, K) : true;
      return false;
    },
    hud(st, def, en) {
      if (st.llOn && LUx) {
        const h2 = LUx.hud(st, def, en);
        if (h2) return h2;
      }
      return null;
    },
    // dọn cảnh m9 tại MỌI đường kết thúc (thắng/thua/bỏ/chết/reset): thắng →
    // hai ông ngồi xuống lại; còn lại dọn ngay.
    end(st, def, K) {
      st.gsDone = true;
      // trả phím/camera/bà Tư về nguyên trạng TRƯỚC khi dọn cảnh
      // (LU.end tự guard nếu trò chưa từng chạy)
      if (st.llOn && LUx) LUx.end(st, K);
      if (st.gs) {
        try { st.gs.finish(st.goatWin ? 'win' : 'abandon'); } catch (e) { console.warn('goat end err:', e && e.message || e); /* không bao giờ kẹt game */ }
        st.gs = null;
      }
    },
  },

};