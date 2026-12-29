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
// caption 2 comment (nhiệm vụ 9)
// caption không comment (nhiệm vụ 10: "0 bình luận, 12 người đã xem")
const CAP0 = (text) => ({ text, comments: [] });

// 4 quán của nhiệm vụ 10 — rải quanh hồ Gươm, mỗi quán một góc hồ.
// Góc cách đều ~90° để cung chạy phủ 4 bờ; bán kính 1.22 (ngoài bờ,
// khung sẽ snap về đường gần nhất khi có đồ thị đường).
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
        vi: 'Chở 2 bát phở tới bàn mạt chược. Lái êm tay: vít ga hay phanh gấp là nước dùng sánh ra ngoài. Cạn nước dùng là thua.',
        en: 'Deliver 2 bowls of pho to the mahjong table. Drive smooth: hard throttle or hard braking spills the broth — run dry and you fail.',
      },
      // broth0: nước dùng ban đầu (%). acc/brakeThresh: ngưỡng gia tốc/giảm tốc
      // êm tay (m/s²) — dưới ngưỡng không tràn. kAccel/kBrake: % tràn mỗi
      // (m/s²) vượt ngưỡng. pay: tiền công nếu nước dùng còn nguyên 100%
      // (thưởng theo % nước dùng, cộng thẳng vào tiền — không dùng def.reward).
      params: {
        broth0: 100, accThresh: 4.5, brakeThresh: 6.0, kAccel: 1.1, kBrake: 1.5,
        arriveR: 8, pay: 100000, dx: 150, dz: -110,
      },
      success: [
        { sp: 'Khách mạt chược', vi: 'Ừ, phở còn nóng... mà sao quần cháu thơm hơn cả bát phở thế?' },
      ],
      fail: [
        { sp: '', vi: 'Nước dùng đổ sạch dọc đường. Hai bát phở nước thành hai bát phở khô, cô Hạnh thở dài.' },
      ],
      joke: 'Tới nơi còn nửa bát. Khách hỏi: "Ơ, nước đâu hết rồi?" Nước đang ở trên quần Minh.',
      captions: [
        CAP('Quần hôm nay thơm mùi phở. Ai cần nước dùng cứ vắt 🍜',
          '@quanpho_dauphoi', 'tính tiền nửa nồi nhé'),
        CAP('Ship phở cẩn thận như ship vàng. Vàng thì không bị đổ.',
          '@hoimatchuoc_t4', 'nước dùng còn ít hơn nước mắt cô lúc ù hụt 😭'),
        CAP('Đã giao: 2 bát phở. Đã mất: nửa bát, 1 cái quần, chút liêm sỉ.',
          '@lan_shop', 'em có quần thanh lý này 😂'),
      ],
    },
    // ---- 7. Giữ chỗ ghế nhựa ----
    {
      id: 'ch2m7', num: 7, title: 'Giữ chỗ ghế nhựa', type: 'ch2_ghenhe', hoso: false,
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
        { sp: 'Béo', vi: 'Ê Minh! Giữ giúp tao 4 cái ghế nhựa ở trà đá bà Tư, tối nay tao với Còi xem bóng!' },
        { sp: 'Béo', vi: 'Nhớ giữ đủ 4 cái nhé — kiểu gì cũng có người tới xin ngồi, mày từ chối cho khéo!' },
        { sp: 'Béo', vi: 'Nhất là các cụ. Cho một cụ ngồi là tí nữa cả hội dưỡng sinh kéo tới, mất sạch ghế.' },
        { sp: 'Minh', vi: 'Yên tâm, có mỗi việc giữ cái ghế!' },
      ],
      objective: {
        vi: 'Giữ 4 ghế nhựa cho Béo & Còi: ai xin ngồi thì chọn câu từ chối cho khéo (phím 1–3). Cuối buổi còn ít nhất 1 ghế là thắng.',
        en: 'Hold 4 plastic chairs for Beo & Coi — whoever asks to sit gets a diplomatic reply (1–3). Lose every chair and the night is ruined; keep one to win.',
      },
      params: { chairs0: 4 },
      // 5 lượt xin ngồi. Mỗi lựa chọn: ok=true là câu khéo (giữ ghế);
      // câu tệ có cost = số ghế mất; seatsCu = "cụ cứ ngồi" — lượt đầu để
      // cụ ngồi thì hội bạn già của cụ kéo tới, câu sai từ lượt sau mất 2 ghế.
      askers: [
        {
          who: 'Một cụ già',
          line: { vi: 'Cháu ơi, cho ông ngồi nhờ tí thôi, ông mỏi chân quá.', en: 'Kid, let me sit for a bit, my legs are tired.' },
          opts: [
            { vi: 'Dạ ghế này bạn cháu dặn giữ rồi ạ. Bên gốc cây kia có ghế đá mát lắm, cụ ra đó ngồi, cháu bưng trà ra cho cụ nhé!', en: 'Sorry grandpa — these chairs are held for a friend. Rest under that tree, I will bring you some tea!', ok: true },
            { vi: 'Vâng, cụ cứ ngồi.', en: 'Sure, have a seat.', cost: 1, seatsCu: true },
            { vi: 'Không được đâu cụ, ghế này có người rồi.', en: 'No, they are taken.', cost: 1 },
          ],
        },
        {
          who: 'Anh shipper',
          line: { vi: 'Cho tôi ngồi nhờ, chờ đơn 5 phút thôi.', en: 'Let me sit here, I only wait 5 minutes for an order.' },
          opts: [
            { vi: 'Anh ra gốc cây kia ngồi cho mát nhé, có đơn em gọi anh ngay!', en: 'Wait at the tree over there, sir — I will call you the moment an order drops!', ok: true },
            { vi: 'Anh ngồi đi, chắc đơn còn lâu mới tới.', en: 'Sit down — your order will take a while.', cost: 1 },
            { vi: 'Em còn đang phải đứng đây anh ạ.', en: 'I am waiting for an order too — this spot is tight.', cost: 1 },
          ],
        },
        {
          who: 'Chị bán chè',
          line: { vi: 'Ghế nhựa mà trông chắc phết nhỉ. Cho chị ngồi tránh nắng một lát nào.', en: 'Plastic chairs? Let me hide from the sun for a bit.' },
          opts: [
            { vi: 'Dạ ghế này có người giữ rồi chị ạ. Bên kia râm hơn, chị ra đó ngồi, em mua mở hàng cho chị cốc chè nhé!', en: 'Sorry — these chairs are all held. Take the stone bench in the shade, I will treat you to a sweet soup!', ok: true },
            { vi: 'Vâng, trời nóng thế này, chị cứ ngồi tạm đi ạ.', en: 'It is hot — just sit at any empty chair.', cost: 1 },
            { vi: 'Có người giữ rồi, chị tìm chỗ khác đi.', en: 'They are all held — manage and find another spot.', cost: 1 },
          ],
        },
        {
          who: 'Ông hóng gió',
          line: { vi: 'Ghế đẹp thế này, ông ngồi một lát thôi cháu.', en: 'Nice chairs — let an old man sit a while.' },
          opts: [
            { vi: 'Dạ ghế này có người giữ rồi ông ạ. Ghế đá ven hồ gió mát hơn nhiều, ông ra đó, cháu mang thêm trà ra cho ông nhé!', en: 'Sorry uncle — all chairs are held. Enjoy the breeze on the stone bench, I will bring you more tea!', ok: true },
            { vi: 'Vâng ông cứ ngồi, cháu đứng cũng được ạ.', en: 'Sure, sit — I can stand for a while.', cost: 1 },
            { vi: 'Ông tìm chỗ khác đi, ghế này của bạn cháu.', en: 'They are held for my friend — try elsewhere, uncle.', cost: 1 },
          ],
        },
        {
          who: 'Bọn nhóc',
          line: { vi: 'Chú ơi cho bọn cháu ngồi ăn kem với ạ!', en: 'Uncle, can we sit? We finished eating!' },
          opts: [
            { vi: 'Mấy đứa sang bên kia ngồi, bên đó còn nhiều ghế lắm. Chú mua thêm cho mỗi đứa một que nữa nhé!', en: 'Those chairs by the road are free — ice cream is on me!', ok: true },
            { vi: 'Ừ ngồi đi, chắc bạn chú còn lâu mới tới.', en: 'Sure, sit down — my friend will be a while.', cost: 1 },
            { vi: 'Hết chỗ rồi. Trẻ con thì đứng mà ăn.', en: 'All taken — you are big enough to stand.', cost: 1 },
          ],
        },
      ],
      success: [
        { sp: 'Bà Tư', vi: 'Béo với Còi vừa gọi, bảo tối nay xem ở quán khác rồi. Còn mấy cái ghế... con giữ khéo thật đấy, giỏi!' },
      ],
      fail: [
        { sp: '', vi: 'Mất sạch ghế. Cả hội dưỡng sinh ngồi chật quán, mỗi Minh đứng.' },
      ],
      joke: 'Minh đứng ba tiếng để giữ ghế cho hai đứa không đến. Cả quán, mỗi Minh là không có ghế ngồi.',
      captions: [
        CAP('Một điều nhịn, chín điều... mất ghế.',
          '@beo_tahien', 'ơ hôm nay à, tao tưởng mai 😅'),
        CAP('Giữ ghế 3 tiếng cho 2 thằng bạn. Bạn bè là để... chờ.',
          '@coi_hangbo', 'mày giữ ghế nào thế'),
        CAP('Hôm nay từ chối 5 người, để dành ghế cho 2 người không đến.',
          '@cuThanh_hangbo', 'thế mai cho ông ngồi nhé'),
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
        { sp: 'Bà Tư', vi: 'Bà hỏi rồi, GOAT là con dê. Hai thằng to đầu sắp đánh nhau xem ai được làm dê!' },
        { sp: 'Minh', vi: 'Dạ để con. Vụ này cả thế giới cãi gần hai chục năm chưa xong, con chỉ xin hòa thôi.' },
      ],
      objective: {
        vi: 'Vượt qua 5 lượt cà khịa. Mỗi lượt chọn một câu (phím 1–3) để hạ nhiệt. Căng thẳng lên 100% là hai phe đánh nhau, hỏng nhiệm vụ. Sau đó đá 5 quả luân lưu với bà Tư, vào 3 quả là xong.',
        en: 'Survive 5 rounds of trash talk. Pick one line each round (keys 1–3) to cool them down. At 100% tension they fight and you fail. Then take 5 penalties against Bà Tư — score 3 to finish.',
      },
      // chữ trên thanh căng thẳng: [từ mức, vi, en]
      moods: [
        [0, 'Còn uống trà', 'Still sipping tea'],
        [31, 'Đã đặt cốc xuống', 'Glasses down'],
        [61, 'Bắt đầu mở điện thoại tìm số liệu', 'Looking up stats'],
        [86, 'Đã tháo dép', 'Sandals off'],
      ],
      // tension0: mức đầu. rise: cộng thêm mỗi lượt (khiêu khích tự tăng).
      // goodCut: trừ khi chọn đúng. max: ngưỡng đánh nhau. add đặt trên
      // từng lựa chọn tệ.
      params: { tension0: 35, rise: 8, goodCut: 15, max: 100, turns: 5 },
      clashes: [
        {
          who: 'Fan Rô',
          line: { vi: '(đập bàn) Rô đủ nghìn bàn rồi nhé! NGHÌN BÀN! M10 nhà mày có chưa?', en: '(slams the table) Ro has a thousand goals! A THOUSAND! What has your M10 got?' },
          opts: [
            { vi: 'Nghìn bàn thì em nể thật. Nhưng bà Tư có đúng ba cái bàn thôi, anh đập nhẹ tay hộ em!', en: 'A thousand goals, respect. But Mrs. Tu only has three tables, so go easy on this one!', ok: true },
            { vi: 'Chuẩn, Rô là nhất! Bên kia đếm mỏi tay cũng chưa tới.', en: 'Right, Ro is the best! The other side can count all day.', add: 12 },
            { vi: 'Nghìn bàn mà trừ penalty đi thì còn mấy bàn hả anh?', en: 'And how many are left without the penalties?', add: 20 },
          ],
          baTu: { vi: 'Nghìn bàn cơ à? Quán nó to thế, thuê mặt bằng hết bao nhiêu?', en: 'A thousand tables? What rent does he pay for a place that big?' },
        },
        {
          who: 'Fan M10',
          line: { vi: 'Nghìn bàn mà có cúp vàng thế giới không? M10 có rồi nhé!', en: 'A thousand goals, but where is the golden cup? M10 has one!' },
          opts: [
            { vi: 'Cúp vàng thì M10 giữ rồi. Anh giữ hộ em cái cốc này đã, sắp đổ vào quần anh kia rồi!', en: 'M10 is holding the cup. Please hold this glass, it is about to spill on his trousers!', ok: true },
            { vi: 'Cúp ấy toàn nhờ penalty, ai chẳng biết.', en: 'That cup was all penalties, everyone knows.', add: 20 },
            { vi: 'Có mỗi một cái mà anh khoe từ năm 2022 tới giờ.', en: 'Just one, and you have bragged about it since 2022.', add: 12 },
          ],
          baTu: { vi: 'Cúp vàng à? Vàng mấy tuổi, được mấy chỉ hả con?', en: 'A gold cup? How many carats, and how much does it weigh?' },
        },
        {
          who: 'Hai phe',
          line: { vi: '(đứng bật dậy, chỉ mặt nhau) Mày biết gì về bóng đá mà nói!', en: '(jump up, pointing) What do YOU know about football!' },
          opts: [
            { vi: 'Khoan! World Cup 2026 hai ông ấy đều thua Tây Ban Nha 1-0. Cùng cảnh ngộ cả, ôm nhau đi hai anh!', en: 'Wait! At the 2026 World Cup they both lost 1-0 to Spain. Same pain, so hug it out!', ok: true },
            { vi: 'Bóng đá thôi mà, có gì đâu mà căng.', en: 'It is only football, relax.', add: 12 },
            { vi: 'Hai ông ấy già rồi, giờ ai còn xem nữa.', en: 'They are both old, who still watches them?', add: 20 },
          ],
          baTu: { vi: 'Thua Tây Ban Nha à? Khổ, thế thua hết bao nhiêu tiền?', en: 'Lost to Spain? Poor things, how much money did they lose?' },
        },
        {
          who: 'Fan Rô',
          line: { vi: '(trèo lên ghế nhựa, bật nhảy, xoay người) SIUUUUU!', en: '(climbs on a plastic stool, jumps and spins) SIUUUUU!' },
          opts: [
            { vi: 'Rô nhảy trên cỏ, có ai nhảy trên ghế nhựa đâu anh! Gãy ghế là bà Tư rút thẻ đỏ đấy!', en: 'Ro does that on grass, not on a plastic stool! Break it and Mrs. Tu shows you a red card!', ok: true },
            { vi: 'Anh xuống ngay, cả phố đang nhìn kìa!', en: 'Get down, the whole street is watching!', add: 12 },
            { vi: 'Nhảy lại đi anh, em quay gửi sang nhóm fan M10.', en: 'Do it again, I will film it for the M10 fan group.', add: 20 },
          ],
          baTu: { vi: 'Nó kêu cái gì đấy? Đau bụng thì nhà vệ sinh ở cuối ngõ!', en: 'What is he yelling? If his tummy hurts, the toilet is down the alley!' },
        },
        {
          who: 'Hai phe',
          line: { vi: '(quay phắt sang Minh) Thế mày bảo ai là GOAT? Nói!', en: '(both turn to Minh) So who is the GOAT? Say it!' },
          opts: [
            { vi: 'GOAT là bà Tư! 30 năm bán trà đá, không chấn thương, không nghỉ trận nào, chưa ăn vạ bao giờ!', en: 'Mrs. Tu is the GOAT! 30 years of iced tea, no injuries, no missed games, never took a dive!', ok: true },
            { vi: 'Em trung lập. Em thích... trọng tài.', en: 'I am neutral. I support... the referee.', add: 12 },
            { vi: 'Ai trả tiền trà cho em thì người đấy là GOAT.', en: 'Whoever pays for my tea is the GOAT.', add: 20 },
          ],
          baTu: { vi: 'Ơ thằng này, thế mày bảo bà là con dê à?', en: 'Hey, are you calling me a goat?' },
        },
      ],
      success: [
        { sp: 'Thằng bé', vi: 'Hai chú ơi, Rô với M10 là ai thế ạ?' },
        { sp: '', vi: '(Hai fan nhìn nhau, im lặng, từ từ ngồi xuống.)' },
        { sp: 'Fan Rô', vi: '...Mày ơi, bọn mình già rồi.' },
        { sp: 'Fan M10', vi: '...Ừ. Uống trà đi.' },
        { sp: 'Bà Tư', vi: 'Đấy, ngồi yên có phải đẹp không! Thế bốn tiếng hai cốc trà đá, đứa nào trả tiền?' },
      ],
      fail: [
        { sp: 'Bà Tư', vi: 'Trời ơi, vỡ hết cốc của bà rồi! Rô với M10 có biết chúng mày là ai đâu mà đánh nhau!' },
      ],
      joke: 'Cãi nhau bốn tiếng, không ai chịu ai. Đến lúc trả tiền thì cả hai đồng thanh: "Minh trả!"',
      captions: [
        { text: 'Vừa hòa giải fan Rô với fan M10. Nobel Hòa bình ship về Hàng Bồ giúp tôi 🕊️', comments: [
          { user: '@cauberungdong', text: 'nhưng Rô vẫn nhất nhé, 1000 bàn SIUUU' },
          { user: '@bin_metxi', text: 'thế cúp vàng đâu 🐐' },
          { user: '@baTu_nuocche', text: 'lại bắt đầu đấy' },
        ] },
        { text: 'Tôi trung lập. Tôi thích... trọng tài.', comments: [
          { user: '@cauberungdong', text: 'chặn nó đi' },
          { user: '@bin_metxi', text: 'lần đầu tao đồng ý với mày' },
        ] },
        CAP('GOAT là bà Tư. 30 năm bán trà đá, chưa ăn vạ lần nào.',
          '@baTu_nuocche', '❤️ mai sang trả nốt tiền hai cốc nhé con'),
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
        { sp: 'Lớp trưởng', vi: 'Minh đấy à! 10 năm rồi còn gì! Hôm nay họp lớp, nghe nói mày chạy xe ôm nên tao mừng quá!' },
        { sp: 'Lớp trưởng', vi: '10 đứa đang ngồi ở 2 quán quanh hồ, mày đón hết về đây nhé. Tiền thì không ai trả đâu, nhưng tình bạn thì có!' },
        { sp: 'Minh', vi: 'Ừ... để tao đi đón. Tình bạn có đổ được xăng không nhỉ?' },
      ],
      objective: {
        vi: 'Đón 10 bạn cũ ở 2 quán quanh Hồ Gươm, rồi chở tới chỗ họp lớp trước khi hết giờ. Dừng xe trước quán là bạn lên. Dọc đường có hai đứa cãi nhau, chọn câu dàn hoà.',
        en: 'Pick up 10 classmates at 2 cafes around Hoan Kiem lake, then reach the meeting point before time runs out. Stay on the scooter and stop still at each cafe. Riding along, two old friends start arguing — pick a smoothing line that keeps the class happy.',
      },
      // time: giây chơi cho "1 giờ" giờ truyện (420s = 7 phút). total: bạn.
      // shopR: bán kính quán. pickupHold/pickupSpeed: dừng yên để đón.
      // meetR/meetSpeed: điều kiện tới điểm họp. shops: 2 quán + số bạn.
      // code133: 4 quán → 2 quán cho đỡ chạy vòng; đổi lấy màn cãi nhau trên
      // xe sau quán đầu — chọn câu dàn hoà (ok) thì cả lớp hò reo + mười giây.
      params: {
        time: 300, total: 10, shopR: 10, pickupHold: 1.2, pickupSpeed: 2.5,
        meetR: 12, meetSpeed: 3.0,
        shops: [
          { spot: 'hoplop_q1', n: 5 }, { spot: 'hoplop_q2', n: 5 },
        ],
      },
      // cãi nhau trên xe: lines kể, opts để người chơi chọn câu dàn hoà
      argue: {
        lines: [
          { sp: '', vi: 'Vừa lên xe, Tú với Hà đã cãi nhau xem ngày xưa đứa nào học giỏi nhất lớp.', en: 'Barely on the bike, Tu and Ha argue about who was top of the class.' },
          { sp: 'Tú', vi: 'Tao chứ ai! Bài nào tao chẳng được 10!', en: 'Me, obviously! I got full marks every time!' },
          { sp: 'Hà', vi: 'Mày chép bài tao mà! Chép luôn cả tên tao vào bài mày!', en: 'You copied me! You even copied my name onto your paper!' },
        ],
        opts: [
          { vi: 'Hà giỏi làm bài, Tú giỏi chép bài. Hai đứa đều nhất, được chưa?', en: 'Ha was best at homework, Tu was best at copying it. Both number one, happy?', ok: true },
          // code133: worst = câu chạm tự ái — Tú với Hà bỏ về (thua rõ lý do)
          { vi: 'Giỏi thế mà giờ hai đứa vẫn phải đi nhờ xe tao à?', en: 'So smart, and you both still need a ride from me?', worst: true },
          { vi: 'Cãi nữa là tao cho xuống đi bộ đấy!', en: 'Keep arguing and you both walk!' },
        ],
      },
      success: [
        { sp: 'Lớp trưởng', vi: 'Đủ 10 đứa rồi! ...Ơ sao mày ôm 6 túi đồ ăn thế? Mày mở quán à?' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ! Cả lớp ăn trước rồi, để phần Minh mỗi cái hóa đơn.' },
      ],
      joke: 'Đi đón mười đứa, về ôm sáu túi đồ ăn. Không đứa nào hỏi Minh ăn chưa.',
      captions: [
        CAP('Họp lớp vui lắm. Chỉ có ví tôi là không vui.',
          '@loptruong_12A', 'lần sau mày lại chở nhé 🥰'),
        CAP('10 năm gặp lại: đứa thành giám đốc, đứa thành mẹ bỉm, tôi thành xe ôm của cả lớp.',
          '@beo_tahien', 'tao vẫn thế'),
        CAP0('Ai còn nợ tôi tiền bánh tráng trộn thì chuyển khoản nhé 🙏 (cả lớp đã xem, không ai trả lời)'),
      ],
    },
  ],
};

// Registry spot của chương 2 (story.js resolveSpot tra bảng này trước,
// rồi mới tới tên built-in; toạ độ trả về còn được snap về đường gần nhất).
export const SPOTS = {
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

// m10: túi đồ ăn giấy xếp mép quán (BAGS[quán] túi mỗi quán, tổng 6 túi khớp
// lời thoại "ôm 6 túi") — geometry/material dùng chung, một Group = một prop
// để lúc đón bạn thì dropProp gọn cả đống túi.
const BAGS = [3, 3]; // code165: chỉ còn 2 quán (params.shops) => 2×3 = 6 túi khớp thoại "ôm 6 túi"
let bagGeo = null;
let bagMat = null;
function addFoodBags(K, x, z, n) {
  if (!bagGeo) {
    bagGeo = new K.THREE.BoxGeometry(0.45, 0.6, 0.35);
    bagMat = new K.THREE.MeshLambertMaterial({ color: 0xc8a165 });
  }
  const tg = new K.THREE.Group();
  for (let j = 0; j < (n == null ? 3 : n); j++) {
    const b = new K.THREE.Mesh(bagGeo, bagMat);
    b.position.set(j * 0.55, 0.3, 0);
    tg.add(b);
  }
  // code98: keep the bag pile on the pavement when the anchor is near kerb
  const a = K.kerb({ x: x + 2, z: z - 1 });
  return K.addProp(tg, a.x, a.z);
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

// Fisher–Yates: mỗi lượt hỏi một hoán vị mới nên câu đúng không còn cố định
// ở phương án 1. Các chỉ số (okIdx/badIdx/seatsIdx/worstIdx) nằm trên st là
// vị trí trong mảng đã đảo (st.optsNow) — debug.state() chỉ copy số nguyên
// thuỷ nên test đọc được chính xác vị trí câu đúng/không nên bấm.
function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

// m7: một lượt xin ngồi — hỏi với phương án đã đảo thứ tự. seatsIdx = vị trí
// phương án "cụ cứ ngồi" (nếu có) — để cụ ngồi lượt đầu thì hội bạn già của
// cụ kéo theo, câu sai từ lượt sau mất 2 ghế.
function ghAsk(st, def, K) {
  const a = def.askers[st.turn];
  st.asking = true;
  st.optsNow = shuffled(a.opts);
  st.okIdx = st.optsNow.findIndex((o) => o && o.ok);
  st.badIdx = st.optsNow.findIndex((o) => o && !o.ok);
  st.seatsIdx = st.optsNow.findIndex((o) => o && o.seatsCu);
  K.talk([{ sp: a.who, vi: a.line.vi }], {
    choices: st.optsNow,
    onPick: (c) => ghReply(st, def, c, K),
  });
}

// m7: xử lý một lượt xin ngồi — trả lời khéo (ok) giữ ghế; trả lời tệ mất
// `cost` ghế, tụt hết ghế là hỏng. Gọi từ onPick (DOM) hoặc TYPES.key (headless).
function ghReply(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  if (c && c.ok) {
    K.toast('Từ chối khéo lắm, ghế vẫn còn nguyên.', 'Smooth talk — the chairs stay put.', '#8aff6a');
  } else {
    // để cụ ngồi lượt đầu → "cụ gọi cả hội bạn già": sai tiếp là mất 2 ghế
    const loss = st.cuSeated ? Math.max((c && c.cost) || 1, 2) : (c && c.cost) || 1;
    st.chairs = Math.max(0, st.chairs - loss);
    for (let i = 0; i < loss && st.chairObjs.length; i++) K.dropProp(st.chairObjs.pop());
    K.toast('Trả lời chưa khéo, mất ' + loss + ' ghế! Còn ' + st.chairs + ' ghế.',
      'Bad reply — lost ' + loss + ' chair(s)! ' + st.chairs + ' left.', '#ff4d6d');
    if (c && c.seatsCu && st.turn === 0) {
      st.cuSeated = true;
      K.toast('Cụ vừa ngồi xuống đã rút điện thoại gọi cả hội dưỡng sinh. Mấy ghế còn lại nguy rồi!',
        'The grandpa settled in and called all his old friends — the remaining chairs are in danger!', '#ffd166');
    }
    if (st.chairs <= 0) {
      K.fail();
      return;
    }
  }
  st.turn++;
  if (st.turn >= def.askers.length) {
    K.toast('Giữ xong ' + st.chairs + '/' + def.params.chairs0 + ' ghế, mà chẳng mất lòng ai.',
      'Held ' + st.chairs + '/' + def.params.chairs0 + ' chairs — everyone stayed happy.', '#8aff6a');
    K.succeed();
  }
}

// m10 (code133): cãi nhau trên xe sau quán đầu — hỏi (headless không hiện hộp
// thoại choices nên chờ TYPES.key Digit1–3). Đáp hay: cả lớp hò reo +10 giây.
function hlAsk(st, def, K) {
  st.asking = true;
  st.optsNow = shuffled(def.argue.opts);
  st.okIdx = st.optsNow.findIndex((o) => o && o.ok);
  // code133: worst = câu khiêu khích riêng (không phải mọi câu không-ok)
  st.worstIdx = st.optsNow.findIndex((o) => o && o.worst);
  if (st.worstIdx < 0) st.worstIdx = st.optsNow.findIndex((o) => o && !o.ok);
  K.talk(def.argue.lines, {
    choices: st.optsNow,
    onPick: (c) => hlReply(st, def, c, K),
  });
}
// gọi từ onPick (DOM) hoặc TYPES.key (headless); xong việc thì dẫn đến quán kế
function hlReply(st, def, c, K) {
  if (!st.asking) return;
  st.asking = false;
  // code133: câu khiêu khích = thua, nói rõ vì sao — Tú với Hà bỏ về thật
  if (c && c.worst) {
    K.toast('Cả xe im bặt. Tú với Hà tự ái, bỏ xuống đi bộ về. Họp lớp thiếu người, hỏng rồi!',
      'Dead silence. Tu and Ha get off: "That line ends it. We are going home."', '#ff4d6d');
    // code160: thua vì Tú với Hà tự ái bỏ về, không phải hết giờ
    K.fail([{ sp: '', vi: 'Tú với Hà tự ái bỏ về rồi — lớp thiếu 2 đứa, không đủ 10 để họp. Thử lại nhé!' }]);
    return;
  }
  if (c && c.ok) {
    st.timeLeft += 10;
    K.toast('Cả xe cười ầm lên, hết cãi nhau! Được thêm 10 giây.',
      'The whole class cheers — the ride gets ten seconds easier.', '#8aff6a');
  } else {
    K.toast('Im được đúng ba giây, rồi hai đứa lại cãi tiếp.',
      'The class groans — the argument drags on and so does the ride.', '#ffd166');
  }
  const P = def.params;
  const s = st.shopPts[st.shop];
  K.setBeacon([{ x: s.x, z: s.z, color: K.KIT.uiGold, h: 30 }]);
  K.toast('Đón xong ' + st.picked + '/' + P.total + ' đứa. Sang quán tiếp theo!',
    st.picked + '/' + P.total + ' aboard — next cafe.', '#8aff6a');
}

// m9: một lượt khiêu khích — hỏi (headless không hiện thoại nên chờ TYPES.key).
function goatAsk(st, def, K) {
  const c = def.clashes[st.turn];
  st.asking = true;
  st.optsNow = shuffled(c.opts);
  st.okIdx = st.optsNow.findIndex((o) => o && o.ok);
  st.badIdx = st.optsNow.findIndex((o) => o && !o.ok);
  // vị trí phương án tệ nhất (add lớn nhất) — test dùng để cố ý kéo căng thẳng
  let w = -1, wa = -1;
  st.optsNow.forEach((o, i) => {
    const add = (o && o.add) || 0;
    if (add > wa) { wa = add; w = i; }
  });
  st.worstIdx = w;
  K.talk([{ sp: c.who, vi: c.line.vi }], {
    choices: st.optsNow,
    onPick: (o) => goatReply(st, def, o, K),
  });
}

// m9: trả lời — mỗi lượt khiêu khích tự tăng `rise`; ok thì hạ `goodCut`,
// tệ thì cộng thêm `add`. Căng thẳng ≥ max là đánh nhau → hỏng.
function goatReply(st, def, o, K) {
  if (!st.asking) return;
  const P = def.params;
  st.asking = false;
  st.tension += P.rise;
  if (o && o.ok) {
    st.tension = Math.max(0, st.tension - P.goodCut);
    K.toast('Hòa giải kịp lúc — căng thẳng hạ ' + P.goodCut + '%.',
      'Mediated in time — tension down ' + P.goodCut + '%.', '#8aff6a');
  } else {
    const add = (o && o.add) || 0;
    st.tension += add;
    K.toast('Trả lời thế làm hai bên căng thêm ' + add + '%!',
      'That reply winds the tension up by ' + add + '%!', '#ff4d6d');
  }
  if (st.tension >= P.max) {
    st.tension = P.max;
    st.goatFail = true; // cờ cho T.end: outro "cốc trà đổ"
    K.fail();
    return;
  }
  const c = def.clashes[st.turn];
  st.turn++;
  const last = st.turn >= P.turns;
  if (last) {   // thằng bé chạy lại hỏi ở đoạn thắng
    st.kid = K.makeNpc(0xffd166, false);
    if (st.kid && st.kid.scale && st.kid.scale.setScalar) st.kid.scale.setScalar(0.68);
    K.addProp(st.kid, st.kx, st.kz);
  }
  const next = () => {
    st.busy = false;
    if (!last) return;
    // Qua hết 5 lượt: mở mini-game đá luân lưu với bà Tư (VIEC.md); nếu file
    // trò không nạp được (headless) thì chạy thẳng kết thúc cũ như trước.
    const endOld = () => {
      K.toast('Qua đủ 5 lượt cà khịa — hai phe ngồi lại uống trà.',
        'All 5 rounds passed — both sides sit back down for tea.', '#8aff6a');
      st.goatWin = true; // cờ cho T.end: outro "thằng bé đi tới, hai fan ngồi xuống"
      K.succeed();
    };
    LUM.then(() => { if (LUx) LUx.startSet(st, def, K); else endOld(); });
  };
  if (o && o.ok && c.baTu) {   // bà Tư góp một câu, chỉ khi hòa giải khéo
    st.busy = true;
    K.talk([{ sp: 'Bà Tư', vi: c.baTu.vi, en: c.baTu.en }], { after: next });
  } else next();
}
function goatMood(def, v, en) {
  let m = def.moods[0];
  for (const x of def.moods) if (Math.round(v) >= x[0]) m = x;
  return m[en ? 2 : 1];
}

export const TYPES = {
  // ---- m6 Hai bát phở: chở hai bát phở còn nóng — xóc quá tay là hết sạch nước dùng ----
  // Nước dùng chỉ giảm khi đang chạy xe (đi bộ lấy xe là an toàn); gia tốc/giảm tốc vượt
  // ngưỡng thì cạn theo mức độ. Giao đúng nơi: tiền tip = pay × % nước dùng còn lại.
  ch2_phobo: {
    init(st, def, spot, K) {
      const P = def.params;
      st.broth = P.broth0;
      st.prevSpd = K.speed();
      st.accSm = 0;
      st.hintT = -99;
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
      // gia tốc làm mượt (EMA) — một nhịp phím vẫn xóc, lết ga từ tốn thì không
      const sp = K.speed();
      const inst = K.clamp((sp - st.prevSpd) / Math.max(h, 1e-4), -25, 25);
      st.accSm += (inst - st.accSm) * Math.min(1, h * 10);
      st.prevSpd = sp;
      if (K.onScooter()) {
        const over = Math.max(0, Math.abs(st.accSm) - (st.accSm > 0 ? P.accThresh : P.brakeThresh));
        if (over > 0) st.broth -= over * (st.accSm > 0 ? P.kAccel : P.kBrake) * h;
        if (st.broth <= 0) {
          st.broth = 0;
          K.toast('Xóc quá, hai bát phở cạn sạch nước dùng.',
            'Too rough — the broth is all gone.', '#ff4d6d');
          K.fail();
          return;
        }
      }
      if (K.dist(st.dest.x, st.dest.z) <= P.arriveR) {
        if (K.onScooter()) {
          const pct = Math.max(0, Math.round(st.broth));
          const pay = Math.round(P.pay * Math.max(0, st.broth) / P.broth0);
          K.addMoney(pay);
          K.toast('Giao phở đúng giờ, còn nóng hổi. Tiền bo: ' + pay.toLocaleString('vi-VN') + 'đ (nước dùng còn ' + pct + '%).',
            'Delivered hot on time. Tip: ' + pay.toLocaleString('vi-VN') + '₫ (broth left ' + pct + '%).', '#8aff6a');
          K.succeed();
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
      const p = Math.max(0, st.broth);
      return {
        prog: (en ? 'Broth ' : 'Nước dùng ') + Math.round(p) + '%',
        bar: p / def.params.broth0,
      };
    },
  },

  // ---- m7 Giữ chỗ ghế nhựa: 5 lượt xin ngồi, trả lời khéo bằng Digit1–3 ----
  // Headless: K.talk có choices mà không có after → openTalk không hiện hộp
  // thoại, st.asking giữ nguyên tới khi TYPES.key nhận Digit1–3. Trình duyệt:
  // phase chuyển 'talk', phím số do khung xử lý (pickChoice → onPick), nên
  // TYPES.key không chạy trùng.
  ch2_ghenhe: {
    init(st, def, spot, K) {
      st.chairs = def.params.chairs0;
      st.turn = 0;
      st.asking = false;
      st.cuSeated = false; // để cụ ngồi lượt đầu → sai tiếp mất 2 ghế
      st.chairObjs = [];
      const bs = K.kerb(spot);   //ghế nhựa + beacon: vỉa hè, không giữa lòng đường
      for (const o of [[2.5, 2.5], [4.5, 2.5], [2.5, 4.5], [4.5, 4.5]]) {
        st.chairObjs.push(addChair(K, bs.x + o[0], bs.z + o[1]));
      }
      K.setBeacon([{ x: bs.x + 3.5, z: bs.z + 3.5, color: K.KIT.uiGold, h: 10 }]);
    },
    tick(h, st, def, K) {
      if (K.dead() || st.asking || st.turn >= def.askers.length) return;
      ghAsk(st, def, K);
    },
    key(e, st, def, K) {
      if (!st.asking) return false;
      const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      const opts = st.optsNow;
      if (idx < 0 || idx >= opts.length) return false;
      ghReply(st, def, opts[idx], K);
      return true;
    },
    hud(st, def, en) {
      const n = def.params.chairs0;
      return { prog: (en ? 'Chairs ' : 'Ghế ') + st.chairs + '/' + n, bar: st.chairs / n };
    },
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
      st.tension = def.params.tension0;
      st.turn = 0;
      st.asking = false;
      st.busy = false;
      st.kx = spot.x + 2.2;
      st.kz = spot.z + 3.4;
      // bàn trà + 2 fan ngồi đối diện: cảnh do goat_scene.js dựng (mount async,
      // object thuộc về scene — không qua addProp để outro còn diễn hoạt được
      // sau cleanupMission). Headless không mount được → chỉ còn beacon.
      st.gs = null;
      st.gsDone = false;
      GS.then((m) => {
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
      if (K.dead() || st.asking || st.busy || st.turn >= def.params.turns) return;
      goatAsk(st, def, K);
    },
    key(e, st, def, K) {
      // chỉ nuốt phím khi trò đang chạy; lúc đó ←/→/Space là phím của trò
      if (st.llOn) return LUx ? LUx.key(e, st, K) : true;
      if (!st.asking) return false;
      const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      const opts = st.optsNow;
      if (idx < 0 || idx >= opts.length) return false;
      goatReply(st, def, opts[idx], K);
      return true;
    },
    hud(st, def, en) {
      if (st.llOn && LUx) {
        const h2 = LUx.hud(st, def, en);
        if (h2) return h2;
      }
      const P = def.params;
      const turn = Math.min(st.turn + 1, P.turns) + '/' + P.turns;
      return {
        prog: en
          ? 'Tension ' + Math.round(st.tension) + '% · ' + goatMood(def, st.tension, 1) + ' · round ' + turn
          : 'Căng thẳng ' + Math.round(st.tension) + '% · ' + goatMood(def, st.tension, 0) + ' · lượt ' + turn,
        bar: Math.min(1, st.tension / P.max),
      };
    },
    // dọn cảnh m9 tại MỌI đường kết thúc (thắng/thua/bỏ/chết/reset): thắng →
    // outro thằng bé tới + fan ngồi xuống; thua → cốc trà đổ; còn lại dọn ngay.
    end(st, def, K) {
      st.gsDone = true;
      // trả phím/camera/bà Tư về nguyên trạng TRƯỚC khi dọn cảnh
      // (LU.end tự guard nếu trò chưa từng chạy)
      if (st.llOn && LUx) LUx.end(st, K);
      if (st.gs) {
        try { st.gs.finish(st.goatWin ? 'win' : st.goatFail ? 'lose' : 'abandon'); } catch (e) { console.warn('goat end err:', e && e.message || e); /* không bao giờ kẹt game */ }
        st.gs = null;
      }
    },
  },

  // ---- m10 Họp lớp!: đón 10 bạn cũ ở 4 quán quanh hồ, rồi về điểm họp ----
  // Dừng yên trong shopR với tốc độ ≤ pickupSpeed thì hold accum; đủ pickupHold
  // giây là quán đó xong: bạn + túi đồ ăn biến mất (lên xe), beacon nhảy sang
  // quán kế tiếp. Xong cả 4 quán → stage 'meet': về st.home (chỗ lớp trưởng,
  // do khung set) trong meetR với tốc độ ≤ meetSpeed là thắng. Hết giờ là hỏng.
  // Không thưởng tiền — "tình bạn thì có".
  ch2_hoplop: {
    init(st, def, spot, K) {
      const P = def.params;
      st.timeLeft = P.time;
      st.stage = 'shops';
      st.shop = 0;
      st.picked = 0;
      st.hold = 0;
      st.hintT = -99; // toast nhắc "lên xe" khi đi bộ tại quán/điểm họp (chống spam)
      // code133: màn cãi nhau trên xe sau quán đầu — asking/optsNow/okIdx/worstIdx
      // theo đúng khuôn ch2_ghenhe (headless chọn bằng TYPES.key Digit1–3)
      st.asking = false; st.argued = false; st.optsNow = null;
      st.okIdx = 0; st.worstIdx = 1;
      // 2 quán cách nhau ≥ meetR+shopR và cách chỗ lớp trưởng (spot cũng là
      // điểm họp) — đồ thị đường thưa thì nhiều quán cùng rơi vào một node,
      // spreadPoint dồn chúng ra
      const taken = [{ x: spot.x, z: spot.z }];
      st.shopPts = P.shops.map((s) => {
        const p0 = K.resolveSpot(s.spot);
        // code98: a resolved shop point can sit on the carriageway — anchor it
        // to the pavement so queued friends and bags never stand in traffic
        const p = K.kerb(spreadPoint(p0.x, p0.z, P.meetR + P.shopR, taken, K));
        taken.push(p);
        return p;
      });
      // mỗi quán: n người bạn (NPC) xếp hàng + một đống túi đồ ăn
      st.shopNpcs = st.shopPts.map((p, i) => {
        const arr = [];
        for (let j = 0; j < P.shops[i].n; j++) {
          const npc = K.makeNpc(0x7fd8ff, false);
          // code98: snap each queued friend to the kerb too (queue runs +x)
          const q = K.kerb({ x: p.x + 1 + j * 1.2, z: p.z + 1 });
          K.addProp(npc, q.x, q.z);
          arr.push(npc);
        }
        return arr;
      });
      st.shopProps = st.shopPts.map((p, i) => addFoodBags(K, p.x, p.z, BAGS[i]));
      K.setBeacon([{ x: st.shopPts[0].x, z: st.shopPts[0].z, color: K.KIT.uiGold, h: 30 }]);
    },
    tick(h, st, def, K) {
      if (K.dead() || st.asking) return; // code133: đang chọn câu dàn hoà thì đóng băng
      const P = def.params;
      st.timeLeft -= h;
      if (st.timeLeft <= 0) {
        st.timeLeft = 0;
        K.toast('Hết giờ! Cả lớp ăn trước rồi, để phần Minh mỗi cái hóa đơn.',
          "Time's up! The reunion started without one person — and you're still holding the food.",
          '#ff4d6d');
        K.fail();
        return;
      }
      if (st.stage === 'meet') {
        if (K.dist(st.home.x, st.home.z) <= P.meetR && K.speed() <= P.meetSpeed) {
          // phải còn ngồi xe — bạn học đã "lên xe" từ các quán, đi bộ không họp được
          if (K.onScooter()) {
            K.toast('Đủ ' + st.picked + ' đứa rồi — đồ ăn còn nguyên, xe vẫn êm!',
              'All ' + st.picked + ' friends are here — food intact, ride smooth!', '#8aff6a');
            K.succeed();
          } else if (st.t - st.hintT > 4) {
            st.hintT = st.t;
            K.toast('Tới điểm họp rồi — nhưng đang đi bộ. Lên xe đã, lớp đang chờ!',
              'At the meeting point — but on foot. Get on the scooter, the class is waiting!', '#ffd166');
          }
        }
        return;
      }
      const s = st.shopPts[st.shop];
      if (K.dist(s.x, s.z) <= P.shopR && K.speed() <= P.pickupSpeed) {
        // (hold tích ở dưới; asking đã return từ đầu tick)
        if (!K.onScooter()) {
          // đi bộ thì bạn học không "lên xe" được — chỉ nhắc, không tích hold
          if (st.t - st.hintT > 4) {
            st.hintT = st.t;
            K.toast('Đến quán rồi — nhưng đang đi bộ. Lên xe đã, bạn học đang chờ kìa!',
              'You are at the cafe — but on foot. Get on the scooter so friends can board!', '#ffd166');
          }
          return;
        }
        st.hold += h;
        if (st.hold < P.pickupHold) return;
        for (const o of st.shopNpcs[st.shop]) K.dropProp(o);
        K.dropProp(st.shopProps[st.shop]);
        st.shopNpcs[st.shop] = [];
        st.picked += P.shops[st.shop].n;
        st.hold = 0;
        st.shop++;
        // code133: sau quán đầu, bạn cũ cãi nhau trên xe — hỏi trước khi dẫn đi
        if (st.shop === 1 && !st.argued && def.argue) {
          st.argued = true;
          hlAsk(st, def, K);
          return;
        }
        if (st.shop >= st.shopPts.length) {
          st.stage = 'meet';
          K.setBeacon([{ x: st.home.x, z: st.home.z, color: K.KIT.uiGold, h: 30 }]);
          K.toast('Đủ ' + st.picked + '/' + P.total + ' đứa — giờ về điểm họp với lớp trưởng!',
            'All ' + st.picked + '/' + P.total + ' aboard — head to the meeting point!', '#8aff6a');
          return;
        }
        K.setBeacon([{ x: st.shopPts[st.shop].x, z: st.shopPts[st.shop].z, color: K.KIT.uiGold, h: 30 }]);
        K.toast('Đón xong ' + st.picked + '/' + P.total + ' đứa. Sang quán tiếp theo!',
          st.picked + '/' + P.total + ' aboard — next cafe.', '#8aff6a');
      } else {
        st.hold = Math.max(0, st.hold - h * 1.5);
      }
    },
    // code133: headless chọn câu dàn hoà bằng Digit1–3 (khuôn ch2_ghenhe)
    key(e, st, def, K) {
      if (!st.asking) return false;
      const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      const opts = st.optsNow;
      if (idx < 0 || idx >= opts.length) return false;
      hlReply(st, def, opts[idx], K);
      return true;
    },
    hud(st, def, en) {
      const P = def.params;
      const where = st.stage === 'shops'
        ? (en ? 'cafe ' : 'quán ') + Math.min(st.shop + 1, st.shopPts.length) + '/' + st.shopPts.length
        : (en ? 'to the meeting point' : 'về điểm họp');
      const t = Math.ceil(st.timeLeft) + 's';
      return {
        prog: (en ? 'Friends ' : 'Bạn ') + st.picked + '/' + P.total + ' · ' + where +
          (en ? ' · ' + t + ' left' : ' · còn ' + t),
        bar: Math.max(0, st.timeLeft) / P.time,
      };
    },
  },
};