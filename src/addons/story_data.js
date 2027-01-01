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
import { HOURS, GATES } from './story_pay.js';
// minigame kéo co ch1m4: lõi + mount + glue nằm trong 1 file (0 import nội bộ)
import { TYPES as TYPES_KEOCO } from './tro_keoco.js';
import { troBatGa } from './tro_batga.js';
import { CHAPTER as CHM52, SPOTS as SPOTSM52, TYPES as TYPESM52 } from './story_m52.js';
import { CHAPTER as CHM53, SPOTS as SPOTSM53, TYPES as TYPESM53 } from './story_m53.js';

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

    // ---- 3. Gà sổng chuồng (ch1_batga) ----
    {
      id: 'ch1m3', num: 3, title: 'Gà sổng chuồng', type: 'ch1_batga', hoso: false,
      giver: {
        name: 'Ông Tài',
        where: { vi: 'Làng gốm Bát Tràng', en: 'Bat Trang pottery village' },
        spot: 'langbatga',
      },
      intro: [
        { sp: 'Ông Tài', vi: 'Minh ơi, gà của bác sổng chuồng rồi! Bắt hộ bác với!' },
      ],
      objective: {
        vi: 'Đuổi theo ba con gà, tới gần bấm Space để nhào ra chụp.',
        en: 'Chase the three chickens — get close and press Space to lunge.',
      },
      success: [
        { sp: '', vi: 'Ông Tài gật gù ôm lấy ba con gà. Cô hàng xóm xông ra lúc nào không ai thấy.' },
      ],
      fail: [
        { sp: '', vi: 'Gà vẫn còn ngoài chuồng. Nghỉ một lát rồi bắt tiếp nhé!' },
      ],
      joke: 'Bắt đủ ba con. Riêng con thứ ba, cả làng gốm Bát Tràng không ai thấy nó đi đâu về đâu.',
      captions: [
        {
          text: 'Bắt gà hộ, suýt bị bắt theo gà.',
          comments: [
            { user: '@bat_trang_gom', text: 'trả con gà mái đây rồi nói chuyện' },
            { user: '@baTu_nuocche', text: 'gà rán hay gà luộc thế cháu' },
          ],
        },
      ],
    },

    // ---- 4. Kéo co với công an phường (ch1_keoco) ----
    {
      id: 'ch1m4', num: 4, title: 'Kéo co với công an phường', type: 'ch1_keoco', hoso: true,
      giver: {
        name: 'Chú bảo vệ (trạm Hàng Da)',
        where: { vi: 'Trạm bảo vệ đầu phố Hàng Da', en: 'Security post, Hang Da st.' },
        spot: 'hangda',
      },
      intro: [
        { sp: 'Chú bảo vệ', vi: 'Minh ơi, xe cháu đỗ dưới lòng đường, công an đang buộc dây kéo đi kìa!', en: 'Minh! Your bike is parked in the middle of the road — the police are tying a rope to drag it away!' },
        { sp: 'Anh Phong', vi: 'Xe này đỗ sai chỗ, anh đưa về phường.', en: 'This bike is parked in the wrong spot. It is going to the precinct.' },
        { sp: 'Minh', vi: 'Em có mỗi cái xe để chạy Grap, anh tha em lần này với!', en: 'This is the only bike I have for my Grap job — please let me off this once!' },
        { sp: 'Anh Phong', vi: 'Mai đội anh thi kéo co mà chưa ai chịu tập cùng. Dây đây, xe đây, kéo được về bên em thì anh trả.', en: 'My team has a tug-of-war match tomorrow and nobody wants to practice. Rope here, bike here — drag it to your side and it is yours.' },
        { sp: 'Minh', vi: 'Bốn anh công an với một mình em á?', en: 'Four police officers against me alone?' },
        { sp: 'Béo', vi: 'Có tao đây! Sáng nay tao ăn hai bát phở rồi.', en: 'I am here! I already had two bowls of pho this morning.' },
      ],
      objective: {
        vi: 'Kéo xe về vạch xanh: bấm lần lượt ← → ← →, càng nhanh càng khỏe. Thắng 2 trong 3 hiệp.',
        en: 'Drag the bike to the green line: tap ← → ← → in turn, faster is stronger. Win 2 of 3 rounds.',
      },
      // lần gặp đầu tiên với anh Phong — thắng thì được trả xe, thua thì kéo lại
      success: [
        { sp: 'Anh Phong', vi: 'Chịu rồi. Xe đây, lần sau đỗ vào chỗ có vạch kẻ nhé.', en: 'You win. Here is the bike — next time park where the lines are painted.' },
        { sp: 'Béo', vi: 'Mai anh thi, bọn em ra cổ vũ!', en: 'You are playing tomorrow — we will come and cheer!' },
      ],
      fail: [
        { sp: 'Chú bảo vệ', vi: 'Nghỉ tay một tí rồi kéo lại, xe vẫn còn kia kìa!', en: 'Rest a bit then pull again — the bike is still right there!' },
      ],
      joke: '',
      // 📒: ghi hồ sơ anh Phong khi xong nhiệm vụ (story.js ghi qua hosoVi/hosoEn)
      hosoVi: 'Đỗ xe dưới lòng đường, được trả xe vì kéo co giỏi',
      hosoEn: 'Parked on the roadway; got the bike back for winning the tug of war',
      captions: [
        {
          text: 'Đỗ xe sai chỗ, phải kéo co với bốn anh công an để lấy xe về. Lấy được xe, mất hai cái tay.',
          en: 'Parked in the wrong spot, had to tug-of-war four police officers to win my bike back. Got the bike, lost both arms.',
          comments: [
            { user: '@anhPhong_CSKV', text: 'mai thi thật, hôm nay coi như khởi động', en: 'the real match is tomorrow — today was just a warm-up' },
            { user: '@beo_tahien', text: 'một nửa công là của tao nhé', en: 'half the work was mine, you know' },
          ],
        },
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

// ---- one flat list, no chapters: missions are simply numbered 1, 2, 3... (m.no) in this order.
const ALL_MISSIONS = [];
for (const ch of [CH1, CH2, CH3, CH4, CH5, CH6, CH7, CH8, CH9, CHM53, CHM52]) ALL_MISSIONS.push(...ch.missions);
ALL_MISSIONS.sort((a, b) => a.num - b.num).forEach((m, i) => { m.no = i + 1; });
export const CHAPTERS = [{ id: 1, title: 'Nhiệm vụ', missions: ALL_MISSIONS }];

// ---- registry hợp nhất các chương (story.js đọc, không import chương trực tiếp) ----
// Mỗi chương là file story_chN.js xuất đúng 3 tên: CHAPTER, SPOTS, TYPES (giao ước CHUNG.md).
// Thêm chương N sau này trong file này chỉ là:
//   1) import { CHAPTER as CHN, SPOTS as SPOTS_N, TYPES as TYPES_N } from './story_chN.js';
//   2) CHAPTERS = [CH1, ..., CHN]
//   3) gộp SPOTS_N/ TYPES_N vào hai registry bên dưới
// Tên spot và tên type phải duy nhất toàn game; type bắt buộc tiền tố `chN_`.
export const SPOTS = { ...SPOTS_CH2, ...SPOTS_CH3, ...SPOTS_CH4, ...SPOTS_CH5, ...SPOTS_CH6, ...SPOTS_CH7, ...SPOTS_CH8, ...SPOTS_CH9, ...SPOTSM53, ...SPOTSM52 };
// Bát Tràng pottery village (lang_battrang.js): east yard mission spot, village
// origin (1434,-148) + (17,27). PHẢI là hàm: story.js resolveSpot chỉ gọi entry
// dạng function, object sẽ bị bỏ qua và nhiệm vụ rơi về tâm phố cổ. noSnap để
// nhiệm vụ bắt đầu đúng chỗ viết, không lia về nút đường gần nhất.
SPOTS.langbatga = () => ({ x: 1451, z: -121, name: 'Làng gốm Bát Tràng', noSnap: true });
export const TYPES = { ...TYPES_CH2, ...TYPES_CH3, ...TYPES_CH4, ...TYPES_CH5, ...TYPES_CH6, ...TYPES_CH7, ...TYPES_CH8, ...TYPES_CH9, ...TYPES_KEOCO, ...TYPESM53, ...TYPESM52 };
// ch1 lives inline in this file: register its mission types directly
TYPES.ch1_batga = troBatGa;

// Q1 (DOT2): hook cho script studio — bản đóng gói (bundle) không còn phát
// riêng src/addons/story_data.js nên mission/ending/campaign/chaos.py đọc
// danh sách từ window.__HN_STORY__ thay vì import. Guard typeof window giữ
// cho smoke test (round.sh + tools/story_*_smoke.mjs) import file này trong
// node. Hook chạy lúc module được đánh giá (boot), trước khi GH.story tồn tại.
if (typeof window !== 'undefined') {
  window.__HN_STORY__ = { CHAPTERS: CHAPTERS, SPOTS: SPOTS, TYPES: TYPES, HOURS: HOURS, GATES: GATES };
}