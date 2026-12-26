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
// caption 2 comment (nhiệm vụ 9)
const CAP2 = (text, c1, c2) => ({ text, comments: [c1, c2] });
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
    // ---- 6. Hai tô phở ----
    {
      id: 'ch2m6', num: 6, title: 'Hai tô phở', type: 'ch2_phobo', hoso: false,
      giver: {
        name: 'Cô Hạnh (quán phở Hàng Bồ)',
        short: 'Cô Hạnh',
        where: { vi: 'Quán phở đầu Hàng Bồ, phố cổ', en: 'Pho shop, Hang Bo st., Old Quarter' },
        objVi: 'Tìm Cô Hạnh — quán phở đầu Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Ms. Hanh — the pho shop on Hang Bo (press Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Cô Hạnh', vi: 'Minh ơi! 2 tô phở bò đây, nóng hổi. Mang lên bàn mạt chược tầng 4 giúp cô!' },
        { sp: 'Cô Hạnh', vi: 'Đi êm thôi con. Phanh gấp, vít ga hay xóc ổ gà là đổ hết nước dùng đấy!' },
        { sp: 'Minh', vi: 'Cô yên tâm, cháu chở phở như chở trứng!' },
      ],
      objective: {
        vi: 'Chở 2 tô phở tới bàn mạt chược. Lái êm tay: vít ga hay phanh gấp là nước dùng sánh ra ngoài. Cạn nước dùng là thua.',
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
        { sp: 'Cô Hạnh', vi: 'Ừ, phở còn nóng... mà sao quần con thơm hơn tô phở của cô thế?' },
      ],
      fail: [
        { sp: '', vi: 'Nước dùng đổ sạch dọc đường. Hai tô phở nước thành hai tô phở khô, cô Hạnh thở dài.' },
      ],
      joke: 'Tới nơi còn nửa tô. Khách hỏi: "Ơ, nước đâu hết rồi?" Nước đang ở trên quần Minh.',
      captions: [
        CAP('Quần hôm nay thơm mùi phở. Ai cần nước dùng cứ vắt 🍜',
          '@quanpho_dauphoi', 'tính tiền nửa nồi nhé'),
        CAP('Ship phở cẩn thận như ship vàng. Vàng thì không bị đổ.',
          '@hoimatchuoc_t4', 'nước dùng còn ít hơn nước mắt cô lúc ù hụt 😭'),
        CAP('Đã giao: 2 tô phở. Đã mất: nửa tô, 1 cái quần, chút liêm sỉ.',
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
      joke: 'Cụ bảo "ngồi tí thôi cháu", ba tiếng sau cả hội dưỡng sinh có mặt. Còn Béo với Còi thì không bao giờ đến.',
      captions: [
        CAP('Một điều nhịn, chín điều... mất ghế.',
          '@beo_tahien', 'ơ hôm nay à, tao tưởng mai 😅'),
        CAP('Giữ ghế 3 tiếng cho 2 thằng bạn. Bạn bè là để... chờ.',
          '@coi_hangbo', 'mày giữ ghế nào thế'),
        CAP('Hôm nay quen thêm 6 cụ. Mất 4 cái ghế.',
          '@cuThanh_hangbo', 'cháu ngoan lắm, mai lại giữ cho ông nhé'),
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
        { sp: 'Bà Tư', vi: 'Minh ơi! Đoàn trật tự đô thị đang tới Hàng Bồ kìa, còn 60 giây nữa thôi!' },
        { sp: 'Bà Tư', vi: 'Dọn hộ bà ba hàng bàn ghế vào trong, nhanh con ơi!' },
        { sp: 'Minh', vi: 'Dạ con phi xe ra ngay!' },
      ],
      objective: {
        vi: 'Có 60 giây để dọn 3 hàng bàn ghế ở Hàng Bồ. Tới từng hàng rồi dừng yên một lát là dọn xong. Hết giờ là thua.',
        en: 'In 60 seconds, stop still at each of the 3 rows of tables & chairs on Hang Bo and hold to push them in. Time up = fail.',
      },
      // time: giây. rowR: bán kính hàng (m). holdNeed: giây dừng yên để dọn
      // xong 1 hàng. speedCap: m/s tối đa khi dọn. offs: 3 hàng tính theo
      // Spot giver (x,z) — khung dryPoint+snapPoint lại sau.
      // 3 hàng đặt dọc trục Hàng Bồ (cột x=506) để khớp tên phố trong lời thoại
      params: { time: 60, rowR: 8, holdNeed: 2.0, speedCap: 2.5, offs: [[0, -62], [0, 62], [0, -124]] },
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
        { sp: 'Bà Tư', vi: 'Minh ơi lên đây bà kể: hai thằng bạn tranh nhau xem ai là GOAT, căng như dây đàn!' },
        { sp: 'Bà Tư', vi: 'Con nói khéo vào, đừng để chúng nó đánh nhau ngay trước trà đá của bà.' },
        { sp: 'Minh', vi: 'Dạ, con tiếp chuyện, con giữ hòa khí!' },
      ],
      objective: {
        vi: 'Qua 5 lượt khiêu khích — mỗi lượt chọn câu hòa giải (1–3) để giữ thanh căng thẳng dưới 100%. Căng thẳng đủ 100% là hai phe đánh nhau, hỏng nhiệm vụ.',
        en: 'Survive 5 provocations — pick a mediating line each turn (1–3) and keep the tension bar under 100%. If it hits 100%, they fight and you fail.',
      },
      // tension0: mức đầu. rise: cộng thêm mỗi lượt (khiêu khích tự tăng).
      // goodCut: trừ khi chọn đúng. max: ngưỡng đánh nhau. add đặt trên
      // từng lựa chọn tệ.
      params: { tension0: 35, rise: 8, goodCut: 15, max: 100, turns: 5 },
      clashes: [
        {
          who: 'Fan Rô',
          line: { vi: 'Rô 1000 bàn! M10 có bằng gì?', en: 'Ro has 1000 goals! What does M10 even have?' },
          opts: [
            { vi: 'Hai anh đều GOAT theo cách riêng — bà Tư pha trà xong rồi, ngồi xuống bình luận nhé!', en: 'You are both GOATs in your own way — tea is ready, sit down and debate!', ok: true },
            { vi: 'Đúng rồi, Rô là nhất!', en: 'True, Ro is the best!', add: 12 },
            { vi: 'M10 mới là số 1, hai anh cãi tiếp đi.', en: 'M10 is number one — keep arguing.', add: 20 },
          ],
        },
        {
          who: 'Fan M10',
          line: { vi: 'Anh nói vậy là anh ghét tôi!', en: 'Saying that means you hate me!' },
          opts: [
            { vi: 'Ghét gì được, tranh bóng đá thôi mà — trà đá nguội mất!', en: 'Hate you for what? It is just football — the tea will go cold!', ok: true },
            { vi: 'Tôi chỉ nói sự thật.', en: 'I just speak the truth.', add: 20 },
            { vi: 'Hai anh cãi tiếp đi, tôi pha trà.', en: 'Keep arguing, I will make tea.', add: 12 },
          ],
        },
        {
          who: 'Hai phe',
          line: { vi: 'Cả hai đứng lên cùng lúc: "Nói lại lần nữa xem?"', en: 'Both stand up at once: "Say that again?"' },
          opts: [
            { vi: 'Khoan đã — trọng tài đâu rồi? Hay là cả hai anh cùng đi tìm trọng tài luôn!', en: 'Hold on — where is the referee? Maybe you two go find him together!', ok: true },
            { vi: 'Im lặng hết đi, không ai được cãi nhau nữa.', en: 'Everyone stay silent, nobody talks back.', add: 12 },
            { vi: 'Cả hai im ngay, không thì tôi gọi công an.', en: 'Freeze, or I am calling the police.', add: 20 },
          ],
        },
        {
          who: 'Fan Rô',
          line: { vi: '(đứng lên) Anh định làm gì?', en: '(standing up) What are you gonna do?' },
          opts: [
            { vi: 'Ngồi xuống! SIUUU hay 🐐 gì cũng phải trả tiền trà đã!', en: 'Sit down! SIUUU or 🐐, the tea bill comes first!', ok: true },
            { vi: 'Ngồi xuống ngay!', en: 'Sit down, now!', add: 12 },
            { vi: 'Đánh nhau thì đừng tại trà đá bà Tư.', en: 'If you fight, do it somewhere else.', add: 20 },
          ],
        },
        {
          who: 'Hai phe',
          line: { vi: 'Cả hai cùng nhìn Minh — trọng tài cuối cùng là Minh.', en: 'Both look at Minh — the final referee is him.' },
          opts: [
            { vi: 'GOAT hôm nay là bà Tư — 30 năm bán trà đá không nghỉ ngày nào!', en: 'Today the GOAT is Mrs. Tu — 30 years of selling iced tea, not a single day off!', ok: true },
            { vi: 'Tôi trung lập. Tôi thích... trọng tài.', en: 'I am neutral. I like... the referee.', add: 12 },
            { vi: 'Rô thắng, hết chuyện rồi.', en: 'Ro wins, case closed.', add: 20 },
          ],
        },
      ],
      success: [
        { sp: 'Bà Tư', vi: 'Xong! Hai phe hết căng, cùng đồng thanh: GOAT là bà Tư.' },
      ],
      fail: [
        { sp: 'Bà Tư', vi: 'Đánh nhau rồi! Trà đá đổ, cái TV chịu đòn theo. Bà Tư thở dài.' },
      ],
      joke: 'Hai phe chỉ đoàn kết đúng một lần: cùng chửi trọng tài.',
      captions: [
        CAP2('Hòa giải thành công 2 phe GOAT. Nobel Hòa bình đâu??',
          { user: '@cauberungdong', text: 'Rô 1000 bàn SIUUU' },
          { user: '@bin_metxi', text: 'ai hỏi 🐐' }),
        CAP('Tôi trung lập. Tôi thích... trọng tài.',
          '@cauberungdong + @bin_metxi', '😡😡'),
        CAP('GOAT là bà Tư, 30 năm bán trà đá không nghỉ ngày nào.',
          '@baTu_nuocche', '❤️'),
      ],
    },
    // ---- 10. Họp lớp ----
    {
      id: 'ch2m10', num: 10, title: 'Họp lớp', type: 'ch2_hoplop', hoso: false,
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
        { sp: 'Lớp trưởng', vi: '10 đứa đang ngồi ở 4 quán quanh hồ, mày đón hết về đây nhé. Tiền thì không ai trả đâu, nhưng tình bạn thì có!' },
        { sp: 'Minh', vi: 'Ừ... để tao đi đón. Tình bạn có đổ được xăng không nhỉ?' },
      ],
      objective: {
        vi: 'Đón 10 bạn cũ ở 4 quán quanh hồ Gươm rồi tới điểm họp trước khi hết giờ. Ngồi trên xe, dừng yên trước quán là bạn lên. Đi bộ thì không đón được.',
        en: 'Pick up 10 classmates at 4 cafes around Hoan Kiem lake, then reach the meeting point before time runs out. Stay on the scooter and stop still at each cafe — on foot nobody boards.',
      },
      // time: giây chơi cho "1 giờ" giờ truyện (420s = 7 phút). total: bạn.
      // shopR: bán kính quán. pickupHold/pickupSpeed: dừng yên để đón.
      // meetR/meetSpeed: điều kiện tới điểm họp. shops: 4 quán + số bạn.
      params: {
        time: 420, total: 10, shopR: 10, pickupHold: 1.2, pickupSpeed: 2.5,
        meetR: 12, meetSpeed: 3.0,
        shops: [
          { spot: 'hoplop_q1', n: 3 }, { spot: 'hoplop_q2', n: 3 },
          { spot: 'hoplop_q3', n: 2 }, { spot: 'hoplop_q4', n: 2 },
        ],
      },
      success: [
        { sp: 'Lớp trưởng', vi: 'Đủ 10 đứa rồi! ...Ơ sao mày ôm 6 túi đồ ăn thế? Mày mở quán à?' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ! Cả lớp ăn trước rồi, để phần Minh mỗi cái hóa đơn.' },
      ],
      joke: 'Quán nào cũng gửi đồ ăn mang về, Minh ôm 6 túi. Lớp trưởng: "Mày mở quán à?" Không ai trả tiền.',
      captions: [
        CAP('Họp lớp vui lắm. Chỉ có ví tôi là không vui.',
          '@loptruong_12A', 'lần sau mày lại chở nhé 🥰'),
        CAP('10 năm gặp lại: đứa thành giám đốc, đứa thành mẹ bỉm, tôi thành xe ôm của cả lớp.',
          '@beo_tahien', 'tao vẫn thế'),
        CAP0('Ai còn nợ tôi tiền bánh tráng trộn thì chuyển khoản nhé 🙏'),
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

// Hai tô phở đặt ở điểm trả hàng (khối đơn giản, dropProp của khung sẽ dispose).
function addBowls(K, x, z) {
  for (const o of [[0, 0], [2.2, 1.1]]) {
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

// m10: ba túi đồ ăn giấy xếp mép quán — geometry/material dùng chung, một
// Group = một prop để lúc đón bạn thì dropProp gọn cả đống túi.
let bagGeo = null;
let bagMat = null;
function addFoodBags(K, x, z) {
  if (!bagGeo) {
    bagGeo = new K.THREE.BoxGeometry(0.45, 0.6, 0.35);
    bagMat = new K.THREE.MeshLambertMaterial({ color: 0xc8a165 });
  }
  const tg = new K.THREE.Group();
  for (let j = 0; j < 3; j++) {
    const b = new K.THREE.Mesh(bagGeo, bagMat);
    b.position.set(j * 0.55, 0.3, 0);
    tg.add(b);
  }
  return K.addProp(tg, x + 2, z - 1);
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
    K.fail();
    return;
  }
  st.turn++;
  if (st.turn >= P.turns) {
    K.toast('5 lượt khiêu khích qua hết — hai phe ngồi lại uống trà.',
      'All 5 provocations passed — both sides sit back down for tea.', '#8aff6a');
    K.succeed();
  }
}

export const TYPES = {
  // ---- m6 Hai tô phở: chở hai tô phở còn nóng — xóc quá tay là hết sạch nước dùng ----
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
      st.dest = K.snapPoint(d.x, d.z);
      addBowls(K, st.dest.x, st.dest.z);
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
          K.toast('Xóc quá, hai tô phở cạn sạch nước dùng.',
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
          K.toast('Giao phở đúng giờ, còn nóng hổi. Tiền boa: ' + pay + 'đ (nước dùng còn ' + pct + '%).',
            'Delivered hot on time. Tip: ' + pay + ' (broth left ' + pct + '%).', '#8aff6a');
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
      for (const o of [[2.5, 2.5], [4.5, 2.5], [2.5, 4.5], [4.5, 4.5]]) {
        st.chairObjs.push(addChair(K, spot.x + o[0], spot.z + o[1]));
      }
      K.setBeacon([{ x: spot.x + 3.5, z: spot.z + 3.5, color: K.KIT.uiGold, h: 10 }]);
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
      if (K.dist(r.x, r.z) <= P.rowR && K.speed() <= P.speedCap) {
        st.hold += h;
        if (st.hold < P.holdNeed) return;
        for (const o of st.rowProps[st.row]) K.dropProp(o);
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
      return {
        prog: en ? 'Row ' + row + ' · ' + t + ' left' : 'Hàng ' + row + ' · còn ' + t,
        bar: Math.max(0, st.timeLeft) / P.time,
      };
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
      // hai fan ngồi hai bên bàn trà đối diện nhau
      st.npcA = K.makeNpc(0xd9534f, false);
      st.npcB = K.makeNpc(0x5b8def, false);
      K.addProp(st.npcA, spot.x + 2.5, spot.z + 1);
      K.addProp(st.npcB, spot.x + 4.5, spot.z + 3);
      K.setBeacon([{ x: spot.x + 3.5, z: spot.z + 2, color: K.KIT.uiGold, h: 14 }]);
    },
    tick(h, st, def, K) {
      if (K.dead() || st.asking || st.turn >= def.params.turns) return;
      goatAsk(st, def, K);
    },
    key(e, st, def, K) {
      if (!st.asking) return false;
      const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      const opts = st.optsNow;
      if (idx < 0 || idx >= opts.length) return false;
      goatReply(st, def, opts[idx], K);
      return true;
    },
    hud(st, def, en) {
      const P = def.params;
      const turn = Math.min(st.turn + 1, P.turns) + '/' + P.turns;
      return {
        prog: en
          ? 'Tension ' + Math.round(st.tension) + '% · turn ' + turn
          : 'Căng thẳng ' + Math.round(st.tension) + '% · lượt ' + turn,
        bar: Math.min(1, st.tension / P.max),
      };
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
      // 4 quán cách nhau ≥ meetR+shopR và cách chỗ lớp trưởng (spot cũng là
      // điểm họp) — đồ thị đường thưa thì nhiều quán cùng rơi vào một node,
      // spreadPoint dồn chúng ra
      const taken = [{ x: spot.x, z: spot.z }];
      st.shopPts = P.shops.map((s) => {
        const p0 = K.resolveSpot(s.spot);
        const p = spreadPoint(p0.x, p0.z, P.meetR + P.shopR, taken, K);
        taken.push(p);
        return p;
      });
      // mỗi quán: n người bạn (NPC) xếp hàng + một đống túi đồ ăn
      st.shopNpcs = st.shopPts.map((p, i) => {
        const arr = [];
        for (let j = 0; j < P.shops[i].n; j++) {
          const npc = K.makeNpc(0x7fd8ff, false);
          K.addProp(npc, p.x + 1 + j * 1.2, p.z + 1);
          arr.push(npc);
        }
        return arr;
      });
      st.shopProps = st.shopPts.map((p) => addFoodBags(K, p.x, p.z));
      K.setBeacon([{ x: st.shopPts[0].x, z: st.shopPts[0].z, color: K.KIT.uiGold, h: 30 }]);
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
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
        if (st.shop >= st.shopPts.length) {
          st.stage = 'meet';
          K.setBeacon([{ x: st.home.x, z: st.home.z, color: K.KIT.uiGold, h: 30 }]);
          K.toast('Đủ ' + st.picked + '/' + P.total + ' đứa — giờ về điểm họp với lớp trưởng!',
            'All ' + st.picked + '/' + P.total + ' aboard — head to the meeting point!', '#8aff6a');
          return;
        }
        K.setBeacon([{ x: st.shopPts[st.shop].x, z: st.shopPts[st.shop].z, color: K.KIT.uiGold, h: 30 }]);
        K.toast('Đón xong ' + st.picked + '/' + P.total + ' đứa — qua quán kế tiếp.',
          st.picked + '/' + P.total + ' aboard — next cafe.', '#8aff6a');
      } else {
        st.hold = Math.max(0, st.hold - h * 1.5);
      }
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