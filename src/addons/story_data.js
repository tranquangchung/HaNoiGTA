// story_data.js — dữ liệu cốt truyện (script) cho addon story.js.
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN ĐÃ CHỐT ĐỂ NGUYÊN VĂN (giữ dấu tiếng Việt).
// KHÔNG chứa toạ độ: `spot` là tên địa danh do story.js giải quyết lúc chạy
// (city.pois → LAYOUT → nút đường → toạ độ tên gọi fallback) nên chạy được
// cả bản đồ mặc định lẫn ?map=osm.
//
// Shape:
//   chapter { id, title, quote, missions[] }
//   mission { id, num, title, giver{name, where{vi,en}, spot}, intro[{sp,vi}],
//             objective{vi,en}, type, params, success[], fail[], joke,
//             captions[{text, comments[{user,text}]}], hoso }

// Điểm ghép chương: mỗi chương là 1 file story_chN.js xuất CHAPTER/SPOTS/TYPES
// (giao ước CHUNG.md). Story.js chỉ đọc story_data.js, không import chương.
import { CHAPTER as CH2, SPOTS as SPOTS_CH2, TYPES as TYPES_CH2 } from './story_ch2.js';
import { CHAPTER as CH3, SPOTS as SPOTS_CH3, TYPES as TYPES_CH3 } from './story_ch3.js';
import { CHAPTER as CH4, SPOTS as SPOTS_CH4, TYPES as TYPES_CH4 } from './story_ch4.js';
import { CHAPTER as CH5, SPOTS as SPOTS_CH5, TYPES as TYPES_CH5 } from './story_ch5.js';
import { CHAPTER as CH6, SPOTS as SPOTS_CH6, TYPES as TYPES_CH6 } from './story_ch6.js';
import { CHAPTER as CH7, SPOTS as SPOTS_CH7, TYPES as TYPES_CH7 } from './story_ch7.js';
import { CHAPTER as CH8, SPOTS as SPOTS_CH8, TYPES as TYPES_CH8 } from './story_ch8.js';
import { CHAPTER as CH9, SPOTS as SPOTS_CH9, TYPES as TYPES_CH9 } from './story_ch9.js';
import { CHAPTER as CH10, SPOTS as SPOTS_CH10, TYPES as TYPES_CH10 } from './story_ch10.js';
import { HOURS, GATES } from './story_pay.js';

// ---- Mở đầu: phòng giam (nguyên văn) ----
export const INTRO = {
  place: { vi: 'Phòng giam', en: 'The cell' },
  lines: [
    { sp: 'Bạn tù', vi: 'Thế mày vào đây vì tội gì?' },
    { sp: 'Minh', vi: 'Chuyện dài lắm...' },
    { sp: 'Minh', vi: '...Bắt đầu từ một cái bánh mì.' },
  ],
};

// helper: caption + 1 bình luận (nguyên văn theo kịch bản)
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// ============================ CHƯƠNG 1 ============================
const CH1 = {
  id: 1,
  title: 'Chương 1 — Tân binh phố cổ',
  quote: 'Tiền với tôi không là vấn đề. Vấn đề là tôi không có tiền.',
  missions: [

    // ---- 1. Ổ bánh mì đầu tiên (bread) ----
    {
      id: 'ch1m1', num: 1, title: 'Cái bánh mì đầu tiên', type: 'bread', hoso: false,
      giver: {
        name: 'Cô Lụa bánh mì',
        short: 'Cô Lụa',
        where: { vi: 'Quán trà đá Hàng Bồ, phố cổ', en: 'Iced-tea stall, Hang Bo st., Old Quarter' },
        // dòng mục tiêu HUD khi cần tìm người phát nhiệm vụ (bug 2026-12-11: user
        // không tìm thấy Cô Lụa) — fallback chung ở panelTick nếu thiếu
        objVi: 'Tìm Cô Lụa — quán trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Cô Lụa — iced-tea stall, Hang Bo st. (Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Cô Lụa', vi: 'Minh! Ba cái bánh mì nóng đây. Giao cho ba khách trong phố cổ.' },
        { sp: 'Cô Lụa', vi: 'Nhanh lên con nhé, bánh nguội là khách trả lại hết đấy!' },
        { sp: 'Minh', vi: 'Dạ, con giao ngay đây!' },
      ],
      objective: {
        vi: 'Giao 3 cái bánh mì cho 3 khách ở phố cổ trước khi nguội — thanh "độ nóng" cứ tụt dần, đừng la cà.',
        en: 'Deliver 3 banh mi to 3 customers in the Old Quarter before they go cold — the heat bar drains.',
      },
      // Q5.md item 6 (2026-12-22): drain 1.15 => 87s budget, but the near-optimal
      // road route (pilot.js autopilot) won at sim 79.25s with ~9% heat left —
      // impossible for a first-time player. 0.5 => 200s (~2.5x best route).
      // LOI #40 item 4 (2026-12-22): user asked to DOUBLE the timer for mission 1
      // only: drain 0.5 => 0.25 (~400s). Other missions keep their timers.
      // LOI #40 item 2: customers get real names + real Old Quarter streets (the
      // names on the shop signs where they stand: Hang Quat / Hang Bac / Hang Duong) so the
      // mission board can say WHO + WHERE; stop coords are still computed from
      // the giver spot in story.js — nothing hard-coded here.
      params: {
        count: 3, heat0: 100, drain: 0.25, arriveR: 5, arriveSpeed: 2.5,
        customers: [
          { name: 'cô Hồng', street: 'Hàng Quạt', say: 'Bánh nóng quá, cảm ơn cháu!' },
          { name: 'chú Bình', street: 'Hàng Bạc', say: 'Chú dặn ít ớt mà... thôi, cay cũng ăn!' },
          { name: 'bác Sen', street: 'Hàng Đường', say: 'Bánh này bác ăn từ sáng tới tối!' },
        ],
      },
      success: [
        { sp: '', vi: 'Ba cái bánh mì, ba khách, còn nóng hổi. Tiền công 50k, vừa đủ mua lại đúng hai cái.' },
      ],
      fail: [
        { sp: '', vi: 'Bánh nguội hỏng mất... Giao đủ 3 cái trước khi thanh "độ nóng" về 0!' },
      ],
      joke: 'Khách thứ ba: "Sao còn nửa cái?" — "Dạ bánh nóng quá, cháu nếm hộ xem có bỏng không ạ."',
      captions: [
        CAP('Thu nhập 50k, chi phí nửa cái bánh mì. Lãi ròng: kinh nghiệm 💪',
          '@baTu_nuocche', 'thằng này được, ăn vụng có nửa cái thôi 😂'),
        CAP('Tiền với tôi không là vấn đề. Vấn đề là tôi không có tiền.',
          '@beo_tahien', 'cho tao vay 50k'),
        CAP('Ngày đầu đi làm. Bánh mì nóng, tay nóng, ví lạnh 🥖',
          '@khach_so3', 'trả bác nửa cái kia đây'),
      ],
    },

    // ---- 2. Khách Tây bản đồ giấy (taxi_map) ----
    {
      id: 'ch1m2', num: 2, title: 'Khách Tây bản đồ giấy', type: 'taxi_map', hoso: false, needBike: true,
      giver: {
        name: 'John (khách Tây)',
        where: { vi: 'Đầu phố Đinh Tiên Hoàng, bờ đông hồ Gươm', en: 'Dinh Tien Hoang st., east shore of Hoan Kiem lake' },
        spot: 'nguyenhuuhan',
      },
      intro: [
        { sp: 'John', vi: 'Hi! I have map... 1998! Best map. Bridge — very far, very beautiful!' },
        { sp: 'John', vi: 'You drive, I navigate. OK?' },
        { sp: 'Minh', vi: 'Dạ... được anh. (Nhưng mà đường thì em thuộc hơn.)' },
      ],
      objective: {
        vi: 'Chở John từ Đinh Tiên Hoàng đến cầu Long Biên. Anh ấy chỉ đường theo bản đồ giấy năm 1998, Minh phải chọn câu trả lời. Chọn sai là đi vòng xa hơn.',
        en: 'Drive John from Dinh Tien Hoang to Long Bien bridge. Each time he navigates by the 1998 paper map, pick a reply — wrong picks add detours.',
      },
      params: { legs: 3, time: 300, pickupR: 7, destR: 30, wrongToast: 'John kiên nhẫn chỉ lại đường...' },
      // mỗi lượt: 3 lựa chọn, đúng một cái ok:true; cái sai thêm điểm vòng xa (runtime tự tính toạ độ)
      choices: [
        [
          { vi: '"Cứ đi thẳng ra cầu, em thuộc đường mà anh."', en: '"Straight toward the bridge, leave it to me."', ok: true },
          { vi: '"Mình rẽ vào đường một chiều kia cho gần!"', en: '"The one-way sign looks shorter!"', detour: 1 },
          { vi: '"Vòng qua hồ Tây cho thoáng đường."', en: '"Loop past West Lake for space."', detour: 2 },
        ],
        [
          { vi: '"OK man, bridge. Very fast!"', en: '"OK man, bridge. Very fast!"', ok: true },
          { vi: '"Chui qua ngõ này là tới, đường tắt đấy anh."', en: '"Cut through the small lanes, shortcut."', detour: 1 },
          { vi: '"Đi vòng theo bờ hồ, ngắm cảnh cho đẹp."', en: '"Circle the lake, enjoy the view."', detour: 2 },
        ],
        [
          { vi: '"Sắp tới rồi, đi thẳng thôi. Cầu ngay trước mặt kìa anh, không cần bản đồ đâu!"', en: '"Almost! Straight on, that bridge is real."', ok: true },
          { vi: '"Rẽ phải, đây là đường tắt... chắc vậy."', en: '"Turn right, this is the shortcut... probably."', detour: 1 },
          { vi: '"Khoan anh, cho em chụp tấm bản đồ này làm kỷ niệm đã."', en: '"Stop first, let me re-photograph the map."', detour: 2 },
        ],
      ],
      success: [
        { sp: '', vi: 'John xuống xe, chụp cầu Long Biên 47 tấm. "Very good driver!"' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ. John giơ bản đồ lên: "Map... my map!" Thử lại nhé.' },
      ],
      joke: 'Bản đồ in từ năm 1998, đường đổi hết rồi. Thế mà John vẫn chỉ đúng nhiều hơn Minh.',
      captions: [
        CAP('Hôm nay chở khách quốc tế. Tiếng Anh của tôi: Yes, No, Phở.',
          '@john_backpack', "Very good driver. He say 'Phở' 47 times."),
        CAP('Bản đồ giấy năm 1998 chỉ đường chuẩn hơn tôi. Tôi cũng sinh năm 1998.',
          '@app_chiduong', '🙂'),
        CAP('Hội nhập quốc tế thành công 🌏',
          '@john_backpack', 'where is the bridge 😭'),
      ],
    },

    // ---- 3. Kẽ hở bé tí (park_gap) ----
    {
      id: 'ch1m3', num: 3, title: 'Kẽ hở bé tí', type: 'park_gap', hoso: false, needBike: true,
      giver: {
        name: 'Ông Tài (chủ chiếc xe máy bên trái)',
        where: { vi: 'Phố Hàng Mã, gần chợ', en: 'Hang Ma st., near the market' },
        spot: 'hangma',
      },
      intro: [
        { sp: 'Ông Tài', vi: 'Kẽ giữa hai xe này bé tí. Cháu đỗ lọt vào được thì bác phục.' },
        { sp: 'Ông Tài', vi: 'Mà quệt vào xe nào là đền xe đấy nhé. Cái bên trái là xe bác, đắt lắm.' },
        { sp: 'Minh', vi: 'Chắc... dễ mà bác?' },
      ],
      objective: {
        vi: 'Đỗ xe vào khe giữa hai xe máy ở Hàng Mã: dừng yên trong khe 1,5 giây, không chạm xe nào. Chạm là phải làm lại.',
        en: 'Park in the gap between two scooters on Hang Ma: hold still inside for 1.5 s without touching either (touch = retry).',
      },
      // fix(v1-mis): touchR 1.7 -> 1.0. off (tu slot den moi xe) = touchR + gap (story.js)
      // nen HINH hai xe giu nguyen (off = 2.0); chi mien an toan theo truc mo rong tu
      // 2*(off-touchR) = 0.6 m len 2*gap = 2.0 m. gap truoc day khong noi nao doc (dead data).
      params: { hold: 1.5, slotR: 2.4, touchR: 1.0, gap: 1.0 },
      // gag: đỗ xong không ra được xe (hiện bằng thoại + camera)
      gag: [
        { sp: 'Minh', vi: 'Ơ... vào được rồi. Mà giờ ra kiểu gì?' },
        { sp: 'Minh', vi: 'Hai bên sát quá, xuống xe cũng không được. Chắc tối nay ngủ luôn ở đây.' },
      ],
      success: [
        { sp: '', vi: 'Vừa khít từng phân. Cả phố Hàng Mã đứng xem, im phăng phắc.' },
      ],
      fail: [
        { sp: '', vi: 'Xước vào xe ai đó rồi. Thử lại — từ từ thôi!' },
      ],
      joke: 'Đỗ vừa khít. Rồi Minh nhận ra: mình quên tính đường ra.',
      captions: [
        CAP('Đỗ xe đẳng cấp thế giới 😎',
          '@hangma_shop', 'anh ơi 3 tiếng rồi xe anh vẫn chắn cửa em'),
        CAP('Ai có cần cẩu cho mượn tí.',
          '@ai_hoi', 'có cần cẩu, 2 triệu/giờ'),
        CAP('Vào được là tài. Ra được là... tính sau.',
          '@baTu_nuocche', 'giống đời mày'),
      ],
    },

    // ---- 4. Đúng vạch trắng 📒 (redline5) ----
    {
      id: 'ch1m4', num: 4, title: 'Đúng vạch trắng 📒', type: 'redline5', hoso: true, needBike: true,
      giver: {
        name: 'Chú bảo vệ (trạm Hàng Da)',
        where: { vi: 'Trạm bảo vệ đầu phố Hàng Da', en: 'Security post, Hang Da st.' },
        spot: 'hangda',
      },
      intro: [
        { sp: 'Chú bảo vệ', vi: 'Nhóc, tay lái giỏi hay không, nhìn lúc dừng đèn đỏ là biết.' },
        { sp: 'Chú bảo vệ', vi: 'Đi qua ba ngã tư quanh Hàng Da cho chú xem. Đèn đỏ mà cứ lao là công an tóm đấy.' },
        { sp: 'Chú bảo vệ', vi: 'Có đứa bấm còi giục, có bà gánh hàng băng ngang. Kệ hết, cứ đèn đỏ là đứng im cho chú.' },
      ],
      objective: {
        vi: 'Dừng trước vạch trắng khi đèn đỏ ở 3 ngã tư quanh Hàng Da. Ai bấm còi giục cũng kệ. Vượt đèn đỏ 3 lần là thua.',
        en: 'Stop on the white line at 3 crossings around Hang Da when the light is red. Each crossing has its own twist; 3 line violations = mission failed.',
      },
      params: { need: 3, areaR: 320, minSep: 70, stopR: 11, stopSpeed: 1.5, runSpeed: 5, stopHold: 0.8, strikes: 3 },
      // lần gặp đầu tiên với anh Phong (nguyên văn)
      phong: { sp: 'Anh Phong', vi: 'Dừng đúng vạch, tốt. Tại anh mải nhìn em nên quên phanh. Anh nhớ mặt em rồi đấy.' },
      // 📒: ghi hồ sơ anh Phong khi xong nhiệm vụ
      hosoAdd: {
        vi: 'Dừng đúng vạch đèn đỏ ở 3 ngã tư quanh Hàng Da',
        en: 'Stopped correctly at red lights, 3 crossings around Hang Da',
      },
      success: [
        { sp: '', vi: '3/3 đúng vạch. Và lần đầu tiên trong đời, bị tông vì... đi đúng luật.' },
      ],
      fail: [
        { sp: '', vi: 'Vượt đèn đỏ ba lần. Chú bảo vệ lắc đầu: "Mắt cháu mù màu à? Về đi, mai tập lại."' },
      ],
      joke: 'Dừng chuẩn quá, xe sau không kịp phanh nên tông luôn. Xe sau là xe công an. Minh và anh Phong quen nhau như thế.',
      captions: [
        CAP('Hôm nay đi đúng luật mà vẫn bị tông. Luật quả táo đi vắng à??? 🍎',
          '@anhPhong_CSKV', 'Dừng đúng vạch, tốt. Tại anh mải nhìn em nên quên phanh. Anh nhớ mặt em rồi đấy.'),
        CAP('Bị công an tông xe. Đòi đền thì sợ, không đòi thì xót xe 🥲',
          '@anhPhong_CSKV', 'em cứ đòi đi'),
        CAP('Lần đầu trong đời dừng đèn đỏ đủ cả 3 ngã tư. Nói ra không ai tin.',
          '@anhPhong_CSKV', 'anh tin. Anh đi sau mà.'),
      ],
    },

    // ---- 5. Năm khách một giờ (taxi_chain5) ----
    {
      id: 'ch1m5', num: 5, title: 'Năm khách một giờ', type: 'taxi_chain5', hoso: false, needBike: true,
      giver: {
        name: 'Nhóm khách đợi xe (vòng hồ Gươm)',
        where: { vi: 'Vòng hồ Gươm, phía đường Lê Thái Tổ', en: 'Hoan Kiem lake ring, Le Thai To side' },
        spot: 'holuom',
      },
      intro: [
        { sp: 'Minh', vi: 'Năm cuốc liền quanh hồ, mỗi khách một tật. Chạy hết là có tiền ăn tối.' },
        { sp: 'Minh', vi: 'Khách nào bực quá bỏ đi giữa đường thì phải quay lại chở khách đó từ đầu.' },
      ],
      objective: {
        vi: 'Chở 5 khách quanh hồ Gươm, mỗi khách một yêu cầu: người say xe, người muộn giờ, người thèm trà sữa... Khách nào giận bỏ đi thì chở lại từ khách đó.',
        en: 'Chain 5 passengers around Hoan Kiem lake, each with a weird request (motion-sick, late, milk-tea, chatty, sunglasses man). Drop one and you retry from that passenger.',
      },
      params: {
        time: 600, pickupR: 7, dropR: 10,
        slowCap: 9, slowGrace: 2.5,                 // khách 1 — say xe: không vượt quá slowCap quá lâu
        lateTime: 55,                               // khách 2 — trễ: tới nơi trong lateTime giây
        teaR: 7,                                    // khách 3 — trà sữa: ghé điểm dừng trà sữa trước
        steadyMin: 3, steadyMax: 17, steadyGrace: 2.5, // khách 4 — nói nhiều: giữ tốc độ trong dải
        tip: 500000,                                // khách 5 — kính đen: bo "Không cần trả lại."
      },
      // 5 khách + tính cách (thứ tự = thứ tự chuỗi)
      quirks: [
        { key: 'sick', name: 'Cô gái say xe', vi: 'Đi nhẹ ga thôi, em say xe lắm đấy!', en: 'Drive gently, I get motion-sick!' },
        { key: 'late', name: 'Anh khách muộn giờ', vi: 'Nhanh giúp em, kẻo muộn họp mất!', en: 'Hurry, I will miss my meeting!' },
        { key: 'tea', name: 'Chị khách trà sữa', vi: 'Dọc đường ghé mua giúp em cốc trà sữa nhé!', en: 'Stop for a milk tea on the way, please!' },
        { key: 'chatty', name: 'Bác khách nói nhiều', vi: 'Hồi bao cấp ấy cháu ạ, chỗ này nhé... mà cháu có vội không? Chuyện hơi dài.', en: 'Back in the subsidy era, oh the memories...' },
        { key: 'mystery', name: 'Khách kính đen', vi: '(im lặng)', en: '(silent)' },
      ],
      // khách cuối — nguyên văn
      mysteryLine: { sp: 'Khách kính đen', vi: 'Không cần trả lại.' },
      success: [
        { sp: '', vi: 'Năm cuốc, một giờ. Ví dày lên, tim đập nhanh hơn. Hà Nội bắt đầu để ý tới Minh.' },
      ],
      fail: [
        // code160: thua thật khi hết giờ (updChain), khách giận chỉ quay lại chở từ khách đó
        { sp: '', vi: 'Hết giờ rồi! Chưa chở hết 5 khách quanh hồ Gươm — còn mấy khách nữa đứng chờ bên hồ. Thử lại nhé!' },
      ],
      joke: 'Khách cuối đeo kính đen, im lặng, bo 500k: "Không cần trả lại."',
      captions: [
        CAP('Hôm nay có khách bo 500k. Đời bắt đầu lên hương rồi anh em ơi 🚀',
          '@daica_hangbac', '👍 (0 bạn chung, ảnh đại diện con hổ)'),
        CAP('5 cuốc liền, 1 trà sữa, 1 lần say xe, 1 người lạ bo 500k. Hà Nội diệu kỳ.',
          '@khach_tra_sua', 'trân châu em đâu anh'),
        CAP('Ai là người đeo kính đen, cho em xin thông tin để cảm ơn 🙏',
          '@daica_hangbac', 'rồi sẽ gặp lại'),
      ],
    },
  ],
};

export const CHAPTERS = [CH1, CH2, CH3, CH4, CH5, CH6, CH7, CH8, CH9, CH10];

// ---- registry hợp nhất các chương (story.js đọc, không import chương trực tiếp) ----
// Mỗi chương là file story_chN.js xuất đúng 3 tên: CHAPTER, SPOTS, TYPES (giao ước CHUNG.md).
// Thêm chương N sau này trong file này chỉ là:
//   1) import { CHAPTER as CHN, SPOTS as SPOTS_N, TYPES as TYPES_N } from './story_chN.js';
//   2) CHAPTERS = [CH1, ..., CHN]
//   3) gộp SPOTS_N/ TYPES_N vào hai registry bên dưới
// Tên spot và tên type phải duy nhất toàn game; type bắt buộc tiền tố `chN_`.
export const SPOTS = { ...SPOTS_CH2, ...SPOTS_CH3, ...SPOTS_CH4, ...SPOTS_CH5, ...SPOTS_CH6, ...SPOTS_CH7, ...SPOTS_CH8, ...SPOTS_CH9, ...SPOTS_CH10 };
export const TYPES = { ...TYPES_CH2, ...TYPES_CH3, ...TYPES_CH4, ...TYPES_CH5, ...TYPES_CH6, ...TYPES_CH7, ...TYPES_CH8, ...TYPES_CH9, ...TYPES_CH10 };

// LOI #40 item 1 (2026-12-22): ngoại lệ dẫn đường — ch4 famFireBa có stage
// 'ba_wrong' CỐ Ý để người chơi đi tìm (bà bán nhầm bánh), nên mark/route phải
// tắt trong đúng stage đó. Patch tại đây để KHÔNG sửa story_ch4.js (file của Q4).
// story.js đọc qua TYPES[cur.def.type].guideOff?.(cur.st) trong destTick().
if (TYPES.ch4_family && typeof TYPES.ch4_family.guideOff === 'undefined') {
  TYPES.ch4_family.guideOff = (st) => st && st.stage === 'ba_wrong';
}

// Q1 (DOT2): hook cho script studio — bản đóng gói (bundle) không còn phát
// riêng src/addons/story_data.js nên mission/ending/campaign/chaos.py đọc
// danh sách từ window.__HN_STORY__ thay vì import. Guard typeof window giữ
// cho smoke test (round.sh + tools/story_*_smoke.mjs) import file này trong
// node. Hook chạy lúc module được đánh giá (boot), trước khi GH.story tồn tại.
if (typeof window !== 'undefined') {
  window.__HN_STORY__ = { INTRO: INTRO, CHAPTERS: CHAPTERS, SPOTS: SPOTS, TYPES: TYPES, HOURS: HOURS, GATES: GATES };
}