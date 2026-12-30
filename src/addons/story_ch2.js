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
// m10: mười đứa trên một chiếc xe (tro_muoidua.js) — import tĩnh, file luôn có
import { troMuoiDua } from './tro_muoidua.js';

// các quán quanh hồ Gươm — bán kính 1.22 (ngoài bờ, khung sẽ snap về
// đường gần nhất khi có đồ thị đường).
function lakeShop(a, label) {
  return (city, L) => {
    const lake = (city && city.pois && city.pois.lake && city.pois.lake.rx)
      ? city.pois.lake
      : (L && L.lake) || { x: 0, z: 0, rx: 250, rz: 210 };
    return {
      x: lake.x + Math.cos(a) * lake.rx * 1.22,
      z: lake.z + Math.sin(a) * lake.rz * 1.22,
      name: label,
    };
  };
}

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
      intro: [
        { sp: 'Cô Hạnh', vi: 'Minh ơi! 2 bát phở bò đây, nóng hổi. Mang lên bàn mạt chược tầng 4 giúp cô!' },
        { sp: 'Cô Hạnh', vi: 'Đi êm thôi con. Phanh gấp, vít ga hay xóc ổ gà là đổ hết nước dùng đấy!' },
        { sp: 'Minh', vi: 'Cô yên tâm, cháu chở phở như chở trứng!' },
      ],
      objective: {
        vi: 'Chở hai bát phở tới bàn mạt chược. Rẽ gắt, phanh gấp là bát trượt khỏi khay.',
        en: 'Deliver two bowls of pho to the mahjong table. Sharp turns or hard braking slide the bowls off the tray.',
      },
      //arriveR: bán kính giao hàng/ quay lại quán (m). pay2/pay1: tiền bo khi còn
      // nguyên 2 bát / còn 1 bát (cộng thẳng vào tiền — không dùng def.reward;
      // khung còn trả 50.000đ cơ bản một lần cho nhiệm vụ đã trả).
      params: { arriveR: 8, pay2: 100000, pay1: 50000, dx: 150, dz: -110 },
      // thoại thắng mặc định = nguyên 2 bát; còn 1 bát thì tick chọn câu khác
      // (ch2_phobo truyền opts.success khi succeed).
      success: [
        { sp: 'Khách mạt chược', vi: 'Ơ, còn nguyên cả hai bát à? Cháu đi xe hay đi bộ đấy?' },
      ],
      joke: 'Giao nguyên hai bát phở. Nước dùng không đổ — nhưng cả quán vẫn biết nó đi đâu: trên quần Minh.',
      captions: [
        CAP('Quần hôm nay thơm mùi phở. Ai cần nước dùng cứ vắt 🍜',
          '@quanpho_dauphoi', 'tính tiền nửa nồi nhé'),
        CAP('Ship phở cẩn thận như ship vàng. Vàng thì không bị đổ.',
          '@hoimatchuoc_t4', 'nước dùng còn ít hơn nước mắt cô lúc ù hụt 😭'),
        CAP('Đã giao: 2 bát phở. Đã mất: 1 cái quần, chút liêm sỉ.',
          '@lan_shop', 'em có quần thanh lý này 😂'),
      ],
    },
    // ---- 7. Cướp ghế xem bóng (minigame tro_cuopghe.js) ----
    {
      id: 'ch2m7', num: 7, title: 'Cướp ghế xem bóng', type: 'ch2_cuopghe', hoso: false,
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
    // ---- 8. Trật tự đô thị! ----
    {
      id: 'ch2m8', num: 8, title: 'Trật tự đô thị!', type: 'ch2_tratttu', hoso: false,
      reward: 50000,
      giver: {
        name: 'Bà Tư (trà đá Hàng Bồ)',
        short: 'Bà Tư',
        where: { vi: 'Trà đá Hàng Bồ, phố cổ', en: 'Iced-tea stall, Hang Bo st., Old Quarter' },
        objVi: 'Tìm bà Tư — trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Mrs. Tu — the iced-tea stall on Hang Bo (press Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Bà Tư', vi: 'Minh ơi! Đoàn trật tự đô thị đang tới Hàng Bồ kìa, còn 90 giây nữa thôi!' },
        { sp: 'Bà Tư', vi: 'Dọn hộ bà ba hàng bàn ghế vào trong, nhanh con ơi!' },
        { sp: 'Minh', vi: 'Dạ để con, bà cứ ngồi yên!' },
      ],
      objective: {
        vi: 'Dọn 3 hàng bàn ghế ở Hàng Bồ trong 90 giây: tới từng hàng rồi dừng yên. Có khách ngồi lì, có chủ quán lén bê bàn ra lại. Hết giờ là thua.',
        en: 'In 90 seconds clear the 3 rows of tables & chairs on Hang Bo. Each row plays differently: the first has a seated guest — stop still to let him stand up; the last row, the owner sneaks the tables back out once. Hold still at each row. Time up = fail.',
      },
      // time: giây. rowR: bán kính hàng (m). holdNeed: giây dừng yên để dọn
      // xong 1 hàng. speedCap: m/s tối đa khi dọn. offs: 3 hàng tính theo
      // Spot giver (x,z) — khung dryPoint+snapPoint lại sau.
      // 3 hàng đặt dọc trục Hàng Bồ (cột x=506) để khớp tên phố trong lời thoại
      // kinds: trò riêng của từng hàng theo thứ tự — seated: khách ngồi chờ mời
      // đứng lên; clean: dọn bình thường; sneak: dọn xong chủ quán lén bê ra lại
      // một lần. code133: hết kiểu "3 hàng y nhau, chỉ khác số thứ tự".
      params: {
        time: 90, rowR: 8, holdNeed: 2.0, speedCap: 2.5,
        kinds: ['seated', 'clean', 'sneak'],
        offs: [[0, -62], [0, 62], [0, -124]],
      },
      success: [
        { sp: 'Bà Tư', vi: 'Xong! Vỉa hè sạch bong. Đoàn đi qua còn khen phố mình gương mẫu.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ! Đoàn tới nơi mà ghế vẫn còn ngoài đường. Bà Tư nộp phạt rồi.' },
      ],
      joke: 'Dọn vào thì đoàn đi qua. Bày ra thì đoàn quay lại. 4 lần như thế, cả phố coi như tập thể dục.',
      captions: [
        CAP('Gym miễn phí ở Hàng Bồ, 4 hiệp, mỗi hiệp 30 cái ghế 🏋️',
          '@baTu_nuocche', 'mai tập tiếp nhé cháu'),
        CAP('Hôm nay chạy nhanh hơn cả lúc đua xe.',
          '@tung_bocdau', 'chưa chắc'),
        CAP('Vỉa hè là của chung. Ghế là của bà Tư.',
          '@baTu_nuocche', 'đúng rồi'),
      ],
    },
    // ---- 9. GOAT là ai? ----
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
    // ---- 10. Họp lớp ----
    {
      id: 'ch2m10', num: 10, title: 'Họp lớp', type: 'ch2_hoplop', hoso: false, needBike: true,
      giver: {
        name: 'Lớp trưởng 12A',
        short: 'Lớp trưởng',
        where: { vi: 'Vòng hồ Gươm', en: 'Around Hoan Kiem lake' },
        objVi: 'Tìm Lớp trưởng — vòng hồ Gươm (Q để nói chuyện)',
        objEn: 'Find the class president — around Hoan Kiem lake (press Q to talk)',
        spot: 'holuom',
      },
      intro: [
        { sp: 'Lớp trưởng', vi: 'Minh ơi! Cả lớp mười đứa mà chẳng đứa nào có xe. Mày chở hết nhé!' },
        { sp: 'Minh', vi: 'Mười đứa? Xe tao có một yên!' },
        { sp: 'Lớp trưởng', vi: 'Hồi xưa cả lớp ngồi chung một bàn còn được mà!' },
      ],
      objective: {
        vi: 'Chở mười đứa tới quán họp lớp. Chạy từ từ, xe nghiêng bên nào thì bấm phím mũi tên bên kia.',
        en: 'Carry ten kids to the reunion cafe. Ride slow — when the bike tips one way, press the arrow key on the other side.',
      },
      // m10 mới (tro_muoidua.js): mười đứa trèo lên xe rồi giữ thăng bằng tới quán.
      params: { spot: 'hoplop_quan' },
      success: [
        { sp: 'Lớp trưởng', vi: 'Đủ mười đứa! Mà sao xe mày thấp đi thế?' },
        { sp: 'Minh', vi: 'Nó quỳ rồi mày ạ.' },
      ],
      fail: [],
      joke: 'Mười đứa trên một yên xe: đứa giữ dép, đứa giữ tóc, Minh giữ cần — xe còn sống là may.',
      captions: [
        {
          text: 'Hôm nay chở mười đứa bằng một xe. Xe vẫn sống, tôi thì chưa chắc.',
          comments: [
            { user: '@loptruong_12A', text: 'Lúc về mày chở nhé!' },
            { user: '@beo_tahien', text: 'Mười đứa mà không rủ tao à?' },
          ],
        },
      ],
    },
  ],
};

// Registry spot của chương 2 (story.js resolveSpot tra bảng này trước,
// rồi mới tới tên built-in; toạ độ trả về còn được snap về đường gần nhất).
export const SPOTS = {
  hoplop_quan: lakeShop(3.42, 'quán họp lớp'),
  hoplop_q1: lakeShop(0.6, 'quán sách hồ Gươm'),
  hoplop_q2: lakeShop(2.17, 'quán chè hồ Gươm'),
  hoplop_q3: lakeShop(3.74, 'quán phở hồ Gươm'),
  hoplop_q4: lakeShop(5.31, 'quán cà phê hồ Gươm'),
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

// Ghế nhựa cho trà đá — dùng chung geometry/material (dispose chỉ giải phóng
// buffer GPU, three.js tự upload lại khi dùng tiếp nên dùng chung an toàn).
let stoolGeo = null;
let stoolMat = null;
function addChair(K, x, z) {
  if (!stoolGeo) {
    stoolGeo = new K.THREE.BoxGeometry(0.5, 0.5, 0.5);
    stoolMat = new K.THREE.MeshLambertMaterial({ color: 0x3d7dd8 });
  }
  const o = K.addProp(new K.THREE.Mesh(stoolGeo, stoolMat), x, z);
  o.position.y += 0.25; // addProp đã đặt y = mặt đất; nâng lên nửa quả ghế
  return o;
}

// Bàn gỗ cho m8 — geometry/material dùng chung, một Group = một prop để dropProp gọn.
let tableGeo = null;
let tableMat = null;
function addRowProps(K, r) {
  if (!tableGeo) {
    tableGeo = new K.THREE.BoxGeometry(1.1, 0.75, 0.7);
    tableMat = new K.THREE.MeshLambertMaterial({ color: 0x8a5a33 });
  }
  const objs = [];
  const tg = new K.THREE.Group();
  for (const o of [-1.4, 0, 1.4]) {
    const t = new K.THREE.Mesh(tableGeo, tableMat);
    t.position.set(o, 0.375, 0);
    tg.add(t);
  }
  objs.push(K.addProp(tg, r.x, r.z));
  for (const o of [-2.2, -0.6, 1.0, 2.4]) objs.push(addChair(K, r.x + o, r.z + 1.1));
  return objs;
}

// snapPoint đẩy điểm về node đường gần nhất — đồ thị đường thưa thì nhiều
// điểm ý định cùng rơi vào một node (hàng bàn ghế / quán họp lớp chồng lên
// nhau, có khi nằm ngay chỗ người giao). spreadPoint: nếu node của điểm ý
// định đã cách đủ xa mọi điểm trong taken thì giữ nguyên; không thì quét
// xoắn ốc vàng quanh điểm ý định và chốt node đầu tiên cách taken tối thiểu
// minSep; đồ thị quá thưa không cho điểm nào đủ xa thì chốt node có sep lớn
// nhất. taken là mảng {x,z} các điểm đã chốt — caller push điểm được nhận.
function spreadPoint(x, z, minSep, taken, K) {
  const sepOf = (c) => {
    let sep = Infinity;
    for (let j = 0; j < taken.length; j++) {
      const d = Math.hypot(c.x - taken[j].x, c.z - taken[j].z);
      if (d < sep) sep = d;
    }
    return sep;
  };
  const first = K.snapPoint(x, z);
  const firstSep = sepOf(first);
  if (firstSep >= minSep) return first;
  const GA = 2.3999632297286; // golden angle (rad)
  let best = first;
  let bestSep = firstSep;
  for (let ring = 1; ring <= 16; ring++) { // 16 vòng: grid thưa 140m cần bán kính >192m để thoát cell
    const r = minSep * ring * 1.5; // vòng ngoài đủ xa để nhảy khỏi cell Voronoi
    const n = 8 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = GA * (ring * n + i);
      const c = K.snapPoint(x + Math.cos(a) * r, z + Math.sin(a) * r);
      const sep = sepOf(c);
      if (sep >= minSep) return c;
      if (sep > bestSep) { bestSep = sep; best = c; }
    }
  }
  return best;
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
  // ---- m6 Hai bát phở: hai bát phở đặt trên khay gỗ ở giá cốp — bát trượt
  // vì quán tính khi rẽ / ga / phanh (vật lý ở tro_khaypho.js). Trượt quá mép
  // khay = rơi vỡ; mất cả hai thì quay lại quán lấy bát mới, không thua.
  // Giao: còn 2 bát → pay2, còn 1 bát → pay1 + thoại thắng tương ứng.
  ch2_phobo: {
    init(st, def, spot, K) {
      const P = def.params;
      st.alive = 2;
      st.slipMax = 0;
      st.stage = 'deliver';        // 'deliver' | 'refill' (đang về quán lấy bát mới)
      st.falling = [];             // bát đang rơi giữa không trung
      st.hintT = -99;
      st.lastImp = -1;
      st.prevSpd = K.speed();
      st.accSm = 0;
      st.latSm = 0;
      st.prevVt = null;
      st.home = { x: spot.x, z: spot.z };   // quán cô Hạnh — điểm refill
      st.tray = null; st.run = null; st.bowlObjs = null;
      const d = K.dryPoint(spot.x + P.dx, spot.z + P.dz);
      const d0 = K.snapPoint(d.x, d.z);
      // VIEC 2026-12-29 (đồ đạc giữa lòng đường): điểm giao phở không nằm giữa
      // tim đường — đẩy hai bát phở ra khoảnh trống gần nhất; xe vẫn tới được
      // mép đường rồi lẻn vào (arriveR giữ nguyên). null thì giữ nguyên như cũ.
      const cs = K.clearSpot(d0.x, d0.z, 2.0, 20);
      st.dest = cs ? { x: cs.x, z: cs.z } : d0;
      addBowls(K, st.dest.x, st.dest.z, cs);
      K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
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
      // jolt khi va chạm: đọc sự kiện impact của khung (imp.t đổi = va mới)
      let kick = 0;
      const imp = K.ctx.state && K.ctx.state.impact;
      if (riding && imp && imp.t !== st.lastImp) {
        st.lastImp = imp.t;
        kick = 0.8 + Math.min(imp.speed || 0, 20) * 0.61;
      }
      // khay: tạo lazily khi module động về tới; gắn vào giá cốp khi lên xe
      if (!st.tray && KYx) phoMakeTray(K, st);
      if (st.tray && st.run) {
        if (riding && vs && vs.group && st.tray.parent !== vs.group) {
          vs.group.add(st.tray);
          st.tray.position.set(0, 0.82, -0.78);   // sau lưng người lái, trên bót đuôi
          st.tray.rotation.set(0, 0, 0);
          st.tray.visible = true;
        }
        // quán tính tác dụng lên bát: xe tăng tốc trước → bát trôi ra sau,
        // xe tăng tốc ngang → bát trôi về phía ngược lại (fx/fz ngược dấu a).
        const fx = -lat * (0.7 + 0.03 * sp);
        const fz = -st.accSm;
        const fell = KYx.step(h, st.run, fx, fz, kick);
        st.slipMax = 0;
        for (let i = 0; i < 2; i++) {
          const b = st.run.bowls[i];
          const m = st.bowlObjs[i];
          if (!b.alive) {
            if (fell.indexOf(i) >= 0 && m && m.parent === st.tray) {
              st.alive--;
              phoDropBowl(K, st, i);
            }
            continue;
          }
          const home = KYx.HOME[i];
          m.position.set(home[0] + b.ox, 0.03 + b.y, home[1] + b.oz);
          m.rotation.z = -b.ox * 0.8;   // nghiêng theo hướng trượt cho dễ đọc
          m.rotation.x = b.oz * 0.8;
          st.slipMax = Math.max(st.slipMax, Math.hypot(b.ox, b.oz) / KYx.SLIP_R);
        }
        KYx.steam(st.bowlObjs, st.t);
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
        // mất cả hai bát → về quán lấy bát mới (không fail)
        if (st.alive <= 0 && st.stage === 'deliver') {
          st.stage = 'refill';
          K.toast('Rơi hết rồi! Quay lại quán lấy hai bát khác nhé!',
            'All dropped! Head back to the shop for two more bowls.', '#ffd166');
          K.setBeacon([{ x: st.home.x, z: st.home.z, color: K.KIT.uiGold, h: 30 }]);
        }
      }
      if (st.stage === 'refill') {
        if (riding && K.dist(st.home.x, st.home.z) < 10) {
          phoRefill(K, st);
          K.toast('Cô Hạnh đóng hai bát mới, còn bốc khói. Mang lại bàn mạt chược nhé!',
            'Ms. Hanh ladles two fresh bowls, still steaming. Back to the mahjong table!', '#8aff6a');
          st.stage = 'deliver';
          K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
        }
        return;
      }
      if (K.dist(st.dest.x, st.dest.z) <= P.arriveR) {
        if (riding) {
          const pay = st.alive >= 2 ? P.pay2 : P.pay1;
          K.addMoney(pay);
          K.toast('Giao phở đúng giờ, còn nóng hổi. Tiền bo: ' + pay.toLocaleString('vi-VN') + 'đ.',
            'Delivered hot on time. Tip: ' + pay.toLocaleString('vi-VN') + '₫.', '#8aff6a');
          K.succeed(null, {
            success: [st.alive >= 2
              ? { sp: 'Khách mạt chược', vi: 'Ơ, còn nguyên cả hai bát à? Cháu đi xe hay đi bộ đấy?' }
              : { sp: 'Khách mạt chược', vi: 'Gọi hai bát, sao còn có một? Bát kia ai ăn rồi?' }],
          });
          return;
        }
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Đến nơi rồi — nhưng đang đi bộ. Lên xe đã, kẻo phở nguội.',
            'You are there — but on foot. Get on the scooter first.', '#ffd166');
        }
      }
    },
    hud(st, def, en) {
      return {
        prog: en ? 'Bowls left: ' + st.alive : 'Còn ' + st.alive + ' bát',
        bar: st.stage === 'refill' ? 0 : Math.min(1, st.slipMax),   // đầy = sắp rơi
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
      // Bát rời khay (đã rơi/đã đáp) không còn trong tray → traverse của tray
      // không với tới; dispose từng bát tại chỗ để không rò geometry/material.
      if (st.bowlObjs) {
        for (const m of st.bowlObjs) {
          if (m.parent) m.parent.remove(m);
          m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        }
      }
      st.bowlObjs = null;
      st.run = null;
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

  // ---- m8 Trật tự đô thị!: 60 giây dọn gọn 3 hàng bàn ghế ven Hàng Bồ ----
  // Dừng yên trong bán kính rowR với tốc độ ≤ speedCap thì hold accum; đủ
  // holdNeed giây là hàng đó "vào trong" (props bị drop). Rời chỗ/thông tốc
  // độ thì hold tụt 1.5×. Hết giờ là hỏng.
  ch2_tratttu: {
    init(st, def, spot, K) {
      const P = def.params;
      st.timeLeft = P.time;
      st.row = 0;
      st.hold = 0;
      // 3 hàng cách nhau ≥ 2×rowR và cách chỗ bà Tư — đồ thị đường thưa thì
      // nhiều điểm ý định cùng rơi vào một node, spreadPoint dồn chúng ra
      const taken = [{ x: spot.x, z: spot.z }];
      st.rows = P.offs.map((o) => {
        const d = K.dryPoint(spot.x + o[0], spot.z + o[1]);
        const p = spreadPoint(d.x, d.z, P.rowR * 2, taken, K);
        taken.push(p);
        return p;
      });
      st.rowProps = st.rows.map((r) => addRowProps(K, r));
      // Bàn/ghế prop không có collider → xe lún vào khối bàn (B-A1). Một khối
      // chặn mỗi hàng, phủ cả bàn (x±1.95, z±0.35) lẫn ghế (x−2.45..+2.65,
      // z+0.85..+1.35); gỡ khi dọn xong hàng đó hoặc trong end().
      const cols = K.ctx.city.colliders;
      // code133: giữ nguyên ô collider để hàng sneak bê ra lại thì add lại đúng ô cũ
      st.rowBoxes = st.rows.map((r) => [[r.x - 2.5, 0, r.z - 0.45], [r.x + 2.7, 1.0, r.z + 1.45]]);
      st.rowCols = st.rows.map((r, i) => cols.add(st.rowBoxes[i][0], st.rowBoxes[i][1]));
      // code133: hàng seated có khách còn ngồi — dừng yên mời bạn ấy đứng lên
      st.kinds = def.params.kinds || [];
      st.sneakRow = st.kinds.indexOf('sneak');
      st.sneakDone = false; st.sneakT = 0; st.guestGone = false;
      const gi = st.kinds.indexOf('seated');
      st.guestProp = null;
      if (gi >= 0 && st.rows[gi]) {
        const r = st.rows[gi];
        st.guestProp = K.addProp(K.makeNpc(0x88c0ff, false, 'Khách'), r.x + 0.7, r.z + 1.1);
      }
      K.setBeacon([{ x: st.rows[0].x, z: st.rows[0].z, color: K.KIT.uiGold, h: 22 }]);
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.timeLeft -= h;
      if (st.timeLeft <= 0) {
        st.timeLeft = 0;
        K.toast('Hết giờ! Bàn ghế vẫn còn nằm giữa đường.',
          "Time's up! The tables are still blocking the street.", '#ff4d6d');
        K.fail();
        return;
      }
      const r = st.rows[st.row];
      const kind = st.kinds[st.row] || 'clean'; // code133: mỗi hàng một trò
      if (K.dist(r.x, r.z) <= P.rowR && K.speed() <= P.speedCap) {
        st.hold += h;
        // hàng seated: dừng yên ~1s thì khách tự giác đứng lên, hàng mới dọn được
        if (kind === 'seated' && !st.guestGone && st.hold >= 1) {
          st.guestGone = true;
          if (st.guestProp) st.guestProp.visible = false;
          K.toast('Khách đứng dậy: "Chờ tí, cho tôi uống nốt cốc trà đã!" Dọn được rồi!',
            'The seated guest stands up right away — clear the row!', '#8aff6a');
        }
        // sneak: bàn vừa bị chủ quán lén bê ra lại — chưa dọn được, chờ bàn "ra" hẳn
        if (st.row === st.sneakRow && st.sneakT > 0) {
          st.hold = 0; st.sneakT -= h;
          if (st.sneakT <= 0) {
            for (const o of st.rowProps[st.row]) o.visible = true;
            st.rowCols[st.row] = K.ctx.city.colliders.add(st.rowBoxes[st.row][0], st.rowBoxes[st.row][1]);
            K.toast('Vừa quay lưng, chủ quán lại lén bê bàn ra! Dọn lại đi!',
              'The tables are back out — the owner sneaked them behind your back. Push again!', '#ffd166');
          }
          return;
        }
        if (st.hold < P.holdNeed) return;
        // sneak lần đầu dọn xong: chủ quán lén bê ra lại MỘT lần rồi mới chịu vào
        if (kind === 'sneak' && !st.sneakDone) {
          st.sneakDone = true; st.sneakT = 1.2; st.hold = 0;
          for (const o of st.rowProps[st.row]) o.visible = false;
          K.ctx.city.colliders.remove(st.rowCols[st.row]);
          K.toast('Vừa dọn xong, chủ quán lại lén bê bàn ra! Dọn thêm lần nữa!',
            'The owner sneaks the tables back out! One more push to finish this row.', '#ffd166');
          return;
        }
        for (const o of st.rowProps[st.row]) K.dropProp(o);
        K.ctx.city.colliders.remove(st.rowCols[st.row]);
        st.hold = 0;
        st.row++;
        if (st.row >= st.rows.length) {
          K.toast('Cả ba hàng bàn ghế đã vào trong — đường thoáng sạch!',
            'All three rows are tucked in — the street is clear!', '#8aff6a');
          K.succeed();
          return;
        }
        K.setBeacon([{ x: st.rows[st.row].x, z: st.rows[st.row].z, color: K.KIT.uiGold, h: 22 }]);
        K.toast('Xong hàng ' + st.row + '/' + st.rows.length + ' — bàn ghế đã vào trong.',
          'Row ' + st.row + '/' + st.rows.length + ' done — tables tucked in.', '#8aff6a');
      } else {
        st.hold = Math.max(0, st.hold - h * 1.5);
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const row = Math.min(st.row + 1, st.rows.length) + '/' + st.rows.length;
      const t = Math.ceil(st.timeLeft) + 's';
      // code133: nói trước trò của hàng đang tới để người mới không đoán
      const kind = (st.kinds && st.kinds[st.row]) || 'clean';
      const tag = kind === 'seated' && !st.guestGone
        ? (en ? ' · guest seated, hold to invite' : ' · có khách ngồi lì, dừng lại mời họ đứng lên')
        : kind === 'sneak' && !st.sneakDone
          ? (en ? ' · owner may sneak tables back' : ' · coi chừng chủ quán lén bê bàn ra')
          : '';
      return {
        prog: (en ? 'Row ' + row + ' · ' + t + ' left' : 'Hàng ' + row + ' · còn ' + t) + tag,
        bar: Math.max(0, st.timeLeft) / P.time,
      };
    },
    // dọn collider các hàng chưa dọn ở mọi đường kết thúc (thua/bỏ/chết)
    end(st, def, K) {
      if (st.rowCols) {
        const cols = K.ctx.city.colliders;
        for (const c of st.rowCols) cols.remove(c); // remove() idempotent
        st.rowCols = null;
      }
    },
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

  // ---- m10 Họp lớp: mười đứa trên một chiếc xe, chạy giữ thăng bằng ----
  // Logic nằm hết trong tro_muoidua.js (import tĩnh phía đầu file).
  ch2_hoplop: troMuoiDua,
};