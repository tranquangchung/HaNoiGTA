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
        name: 'Cô Tư bánh mì',
        short: 'Cô Tư',
        where: { vi: 'Quán trà đá Hàng Bồ, phố cổ', en: 'Iced-tea stall, Hang Bo st., Old Quarter' },
        // dòng mục tiêu HUD khi cần tìm người phát nhiệm vụ (bug 2026-12-11: user
        // không tìm thấy Cô Tư) — fallback chung ở panelTick nếu thiếu
        objVi: 'Tìm Cô Tư — quán trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find Cô Tư — iced-tea stall, Hang Bo st. (Q to talk)',
        spot: 'hangbo',
      },
      intro: [
        { sp: 'Cô Tư', vi: 'Minh! Ba cái bánh mì nóng đây. Giao cho ba khách trong phố cổ.' },
        { sp: 'Cô Tư', vi: 'Bánh mà nguội là khách trả hàng hết đó.' },
        { sp: 'Minh', vi: 'Dạ, con giao ngay đây!' },
      ],
      objective: {
        vi: 'Giao 3 cái bánh mì cho 3 khách ở phố cổ trước khi nguội — thanh "độ nóng" tụt dần theo giờ.',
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
        count: 3, heat0: 100, drain: 0.25, arriveR: 9, arriveSpeed: 6,
        customers: [
          { name: 'cô Hồng', street: 'Hàng Quạt' },
          { name: 'chú Bình', street: 'Hàng Bạc' },
          { name: 'bác Sen', street: 'Hàng Đường' },
        ],
      },
      success: [
        { sp: '', vi: 'Ba cái bánh mì, ba khách, còn nóng hổi. 20k đầu tiên trong đời.' },
      ],
      fail: [
        { sp: '', vi: 'Bánh nguội hỏng mất... Giao đủ 3 cái trước khi thanh "độ nóng" về 0!' },
      ],
      joke: 'Khách thứ ba: "Sao còn nửa cái?" — "Dạ bánh nóng quá, em thổi hộ."',
      captions: [
        CAP('Thu nhập 20k, chi phí nửa cái bánh mì. Lãi ròng: kinh nghiệm 💪',
          '@baTu_nuocche', 'thằng này được, ăn vụng có nửa cái thôi 😂'),
        CAP('Tiền với tôi không là vấn đề. Vấn đề là tôi không có tiền.',
          '@beo_tahien', 'cho tao vay 50k'),
        CAP('Ngày đầu đi làm. Bánh mì nóng, tay nóng, ví lạnh 🥖',
          '@khach_so3', 'trả em nửa cái kia đây'),
      ],
    },

    // ---- 2. Khách Tây bản đồ giấy (taxi_map) ----
    {
      id: 'ch1m2', num: 2, title: 'Khách Tây bản đồ giấy', type: 'taxi_map', hoso: false,
      giver: {
        name: 'John (khách Tây)',
        where: { vi: 'Đầu phố Đinh Tiên Hoàng, bờ đông hồ Gươm', en: 'Dinh Tien Hoang st., east shore of Hoan Kiem lake' },
        spot: 'nguyenhuuhan',
      },
      intro: [
        { sp: 'John', vi: 'Hi! I have map... 1998! Best map. Bridge — very far, very beautiful!' },
        { sp: 'John', vi: 'You drive, I navigate. OK?' },
        { sp: 'Minh', vi: 'Dạ... được anh. (Cơ mà đường thì em thuộc hơn cơ.)' },
      ],
      objective: {
        vi: 'Chở John từ Đinh Tiên Hoàng đến cầu Long Biên. Mỗi lần anh ta chỉ đường theo bản đồ giấy 1998, chọn một câu trả lời — chọn sai là vòng xa thêm.',
        en: 'Drive John from Dinh Tien Hoang to Long Bien bridge. Each time he navigates by the 1998 paper map, pick a reply — wrong picks add detours.',
      },
      params: { legs: 3, time: 300, pickupR: 7, destR: 30, wrongToast: 'John kiên nhẫn chỉ lại đường...' },
      // mỗi lượt: 3 lựa chọn, đúng một cái ok:true; cái sai thêm điểm vòng xa (runtime tự tính toạ độ)
      choices: [
        [
          { vi: '"Đi thẳng hướng cầu, em lo được anh."', en: '"Straight toward the bridge, leave it to me."', ok: true },
          { vi: '"Đi theo biển một chiều kia chắc tắt hơn!"', en: '"The one-way sign looks shorter!"', detour: 1 },
          { vi: '"Vòng qua hồ Tây cho thoáng đường."', en: '"Loop past West Lake for space."', detour: 2 },
        ],
        [
          { vi: '"OK man, bridge. Very fast!"', en: '"OK man, bridge. Very fast!"', ok: true },
          { vi: '"Luồn theo hẻm nhỏ, đường tắt nhé."', en: '"Cut through the small lanes, shortcut."', detour: 1 },
          { vi: '"Đi vòng theo bờ hồ, ngắm cảnh cho đẹp."', en: '"Circle the lake, enjoy the view."', detour: 2 },
        ],
        [
          { vi: '"Gần rồi! Đi thẳng, cây cầu kia là thật."', en: '"Almost! Straight on, that bridge is real."', ok: true },
          { vi: '"Rẽ phải, đây là đường tắt... chắc vậy."', en: '"Turn right, this is the shortcut... probably."', detour: 1 },
          { vi: '"Khoan đã anh, cho em chụp lại bản đồ cái."', en: '"Stop first, let me re-photograph the map."', detour: 2 },
        ],
      ],
      success: [
        { sp: '', vi: 'John xuống cầu, chụp cầu Long Biên 47 tấm. "Very good driver!"' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ. John giơ bản đồ lên: "Map... my map!" Thử lại nhé.' },
      ],
      joke: 'Bản đồ vẽ cả cây cầu chưa xây. Anh ta vẫn đúng hơn Minh.',
      captions: [
        CAP('Hôm nay chở khách quốc tế. Tiếng Anh của tôi: Yes, No, Phở.',
          '@john_backpack', "Very good driver. He say 'Phở' 47 times."),
        CAP('Bản đồ giấy năm 1998 chỉ đường chuẩn hơn tôi. Tôi sinh năm 2002.',
          '@app_chiduong', '🙂'),
        CAP('Hội nhập quốc tế thành công 🌏',
          '@john_backpack', 'where is the bridge 😭'),
      ],
    },

    // ---- 3. Kẽ hở ba mươi phân (park_gap) ----
    {
      id: 'ch1m3', num: 3, title: 'Kẽ hở ba mươi phân', type: 'park_gap', hoso: false,
      giver: {
        name: 'Ông Tài (chủ chiếc xe máy bên trái)',
        where: { vi: 'Phố Hàng Mã, gần chợ', en: 'Hang Ma st., near the market' },
        spot: 'hangma',
      },
      intro: [
        { sp: 'Ông Tài', vi: 'Kẽ giữa hai xe này bé tí. Cháu đỗ lọt vào được thì bác phục.' },
        { sp: 'Ông Tài', vi: 'Nhưng chạm phải xe nào thì đền tiền đó... à nhầm, tiền phạt đó.' },
        { sp: 'Minh', vi: 'Chắc... dễ mà bác?' },
      ],
      objective: {
        vi: 'Đỗ xe vào khe giữa hai xe máy ở Hàng Mã: dừng yên trong kẽ hở 1,5 giây mà không chạm xe nào (chạm = thử lại).',
        en: 'Park in the gap between two scooters on Hang Ma: hold still inside for 1.5 s without touching either (touch = retry).',
      },
      // fix(v1-mis): touchR 1.7 -> 1.0. off (tu slot den moi xe) = touchR + gap (story.js)
      // nen HINH hai xe giu nguyen (off = 2.0); chi mien an toan theo truc mo rong tu
      // 2*(off-touchR) = 0.6 m len 2*gap = 2.0 m. gap truoc day khong noi nao doc (dead data).
      params: { hold: 1.5, slotR: 2.4, touchR: 1.0, gap: 1.0 },
      // gag: đỗ xong không ra được xe (hiện bằng thoại + camera)
      gag: [
        { sp: 'Minh', vi: '...Ơ. Vào được rồi. Mà sao xe không nhích ra được?' },
        { sp: 'Minh', vi: 'Hai xe sát quá. Chắc tối nay ngủ trên xe.' },
      ],
      success: [
        { sp: '', vi: 'Vừa khít từng phân. Cả phố Hàng Mã đứng lặng vì nể.' },
      ],
      fail: [
        { sp: '', vi: 'Xước vào xe ai đó rồi. Thử lại — từ từ thôi!' },
      ],
      joke: 'Đỗ vừa khít. Rồi nhận ra mình cũng không có cách nào để ra.',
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
      id: 'ch1m4', num: 4, title: 'Đúng vạch trắng 📒', type: 'redline5', hoso: true,
      giver: {
        name: 'Chú bảo vệ (trạm Hàng Da)',
        where: { vi: 'Trạm bảo vệ đầu phố Hàng Da', en: 'Security post, Hang Da st.' },
        spot: 'hangda',
      },
      intro: [
        { sp: 'Chú bảo vệ', vi: 'Nhóc, muốn là dân chuyên thì dừng đúng vạch khi đèn đỏ.' },
        { sp: 'Chú bảo vệ', vi: 'Năm ngã tư quanh Hàng Da. Đèn đỏ mà cứ lao là gặp chuyện với CSGT đó.' },
      ],
      objective: {
        vi: 'Dừng đúng vạch ở 5 ngã tư liên tiếp quanh Hàng Da khi đèn đỏ. Vượt đèn = hỏng hết.',
        en: 'Stop on the white line at 5 consecutive crossings around Hang Da when the light is red. Running a red = mission failed.',
      },
      params: { need: 5, areaR: 320, minSep: 70, stopR: 11, stopSpeed: 1.5, runSpeed: 5, stopHold: 0.8 },
      // lần gặp đầu tiên với anh Phong (nguyên văn)
      phong: { sp: 'Anh Phong', vi: 'Dừng đúng vạch. Tốt. Anh nhớ mặt em rồi.' },
      // 📒: ghi hồ sơ anh Phong khi xong nhiệm vụ
      hosoAdd: {
        vi: 'Dừng đúng vạch đèn đỏ ở 5 ngã tư quanh Hàng Da',
        en: 'Stopped correctly at red lights, 5 crossings around Hang Da',
      },
      success: [
        { sp: '', vi: '5/5 đúng vạch. Và lần đầu tiên trong đời, bị tông vì... đi đúng luật.' },
      ],
      fail: [
        { sp: '', vi: 'Vượt đèn đỏ! Chỗ này CSGT đứng chờ nhóc ơi. Thử lại.' },
      ],
      joke: 'Dừng chuẩn đến mức xe sau tông vào. Xe sau là anh Phong. Lần gặp đầu tiên.',
      captions: [
        CAP('Hôm nay đi đúng luật mà vẫn bị tông. Luật quả táo à???',
          '@anhPhong_CSKV', 'Dừng đúng vạch. Tốt. Anh nhớ mặt em rồi.'),
        CAP('Bị công an tông xe. Đòi đền thì sợ, không đòi thì tiếc 🥲',
          '@anhPhong_CSKV', 'em cứ đòi đi'),
        CAP('Lần đầu trong đời dừng đèn đỏ đủ 5 ngã tư. Có ai tin không?',
          '@anhPhong_CSKV', 'anh tin. Anh đi sau mà.'),
      ],
    },

    // ---- 5. Năm khách một giờ (taxi_chain5) ----
    {
      id: 'ch1m5', num: 5, title: 'Năm khách một giờ', type: 'taxi_chain5', hoso: false,
      giver: {
        name: 'Nhóm khách đợi xe (vòng hồ Gươm)',
        where: { vi: 'Vòng hồ Gươm, phía đường Lê Thái Tổ', en: 'Hoan Kiem lake ring, Le Thai To side' },
        spot: 'holuom',
      },
      intro: [
        { sp: 'Minh', vi: 'Năm cuốc liên tiếp quanh hồ, mỗi khách một tính. Xong ca là ăn.' },
        { sp: 'Minh', vi: 'Mà lỡ để khách xuống xe giữa chừng thì đứt chuỗi — phải quay lại đón lại từ khách đó.' },
      ],
      objective: {
        vi: 'Chở 5 khách quanh hồ Gươm, mỗi khách một yêu cầu kỳ quặc (say xe, trễ giờ, trà sữa, nói nhiều, kính đen). Đứt một là thử lại từ khách đó.',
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
        { key: 'sick', name: 'Cô gái say xe', vi: 'Đi nhẹ chân thôi, em say xe lắm đó!', en: 'Drive gently, I get motion-sick!' },
        { key: 'late', name: 'Anh khách trễ giờ', vi: 'Nhanh giúp em, kẻo trễ họp mất!', en: 'Hurry, I will miss my meeting!' },
        { key: 'tea', name: 'Chị khách trà sữa', vi: 'Tới nơi rồi ghé mua giúp em ly trà sữa nhé!', en: 'After the drop, grab me a milk tea!' },
        { key: 'chatty', name: 'Bác khách nói nhiều', vi: 'À mà hồi thời bao cấp, chỗ này biết bao nhiêu kỷ niệm...', en: 'Back in the subsidy era, oh the memories...' },
        { key: 'mystery', name: 'Người đàn ông kính đen', vi: '(im lặng)', en: '(silent)' },
      ],
      // khách cuối — nguyên văn
      mysteryLine: { sp: 'Người kính đen', vi: 'Không cần trả lại.' },
      success: [
        { sp: '', vi: 'Năm cuốc, một giờ. Ví dày hơn, tim đập nhanh hơn. Hà Nội bắt đầu chơi với Minh.' },
      ],
      fail: [
        { sp: '', vi: 'Đứt chuỗi rồi! Làm lại từ khách đang dở.' },
      ],
      joke: 'Khách cuối đeo kính đen, im lặng, bo 500k: "Không cần trả lại."',
      captions: [
        CAP('Hôm nay có khách bo 500k. Đời bắt đầu lên hương rồi anh em ơi 🚀',
          '@daica_hangbac', '👍 (0 bạn chung, ảnh đại diện con hổ)'),
        CAP('5 cuốc liền, 1 trà sữa, 1 lần say xe, 1 người lạ bo 500k. Hà Nội diệu kỳ.',
          '@khach_so4', 'trân châu em đâu anh'),
        CAP('Ai là người đeo kính đen lúc 9h tối, cho em xin in4 để cảm ơn 🙏',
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
  window.__HN_STORY__ = { INTRO: INTRO, CHAPTERS: CHAPTERS, SPOTS: SPOTS, TYPES: TYPES };
}