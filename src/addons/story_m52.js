// story_m52.js — bài 52 "Bún chả giờ trưa" (nhóm Quán xá). Luật + hình ở
// tro_buncha.js; file này chỉ đăng ký CHAPTER/SPOTS/TYPES như các chương khác.
// Thoại chép NGUYÊN VĂN theo VIEC.md. Không tiền thưởng, không need/fee.
import { troBuncha } from './tro_buncha.js';

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Quán bún chả cô Hạnh (m52): vỉa hè phố cổ Hàng Bông — lưng quán áp mặt
  // tiền nhà, trước mặt là lòng đường; tro_buncha.js tự dựng xe + bàn ghế trên
  // vỉa hè đó; noSnap vì sân quán tự dựng, mặt bằng theo streetAt của tro.
  buncha52: () => ({ x: 516.5, z: -54.6, name: 'quán bún chả cô Hạnh', noSnap: true }),
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch11_buncha: troBuncha,
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 11,
  title: 'Chương 11 — Một phút của cô Hạnh',
  quote: 'Trông quán hộ một phút. Giờ tôi biết nướng chả.',
  missions: [
    {
      id: 'ch11m52', num: 54, title: 'Bún chả giờ trưa', type: 'ch11_buncha',
      giver: {
        name: 'Cô Hạnh', short: 'Cô Hạnh',
        where: { vi: 'quán bún chả cô Hạnh, gần quán phở của cô', en: "Ms. Hanh's bun cha stall, near her pho shop" }, spot: 'buncha52',
        objVi: 'Tìm cô Hạnh — quán bún chả phố cổ (Q để nói chuyện)',
        objEn: 'Find Ms. Hanh — the bun cha stall in the Old Quarter (press Q to talk)',
      },
      intro: [
        { sp: 'Cô Hạnh', vi: 'Minh! Trông hộ cô cái quán, cô đi vệ sinh một phút!' },
        { sp: 'Minh', vi: 'Một phút thôi cô nhé!' },
        { sp: 'Cô Hạnh', vi: 'Ừ, một phút!' },
      ],
      objective: {
        vi: 'Lấy thịt ở rổ bên trái, nướng ở bếp giữa, chín thì gắp, lấy bún bên phải rồi bưng ra bàn có khách. Mũi tên để chạy, Space để làm. Đủ 12 bàn trong 2 phút.',
        en: 'Take meat from the left basket, grill it in the middle, pick it up when done, add noodles on the right, carry it to a waiting customer. Arrows to run, Space to act. 12 tables in 2 minutes.',
      },
      params: {},
      success: [
        { sp: 'Cô Hạnh', vi: 'Cô về rồi đây! Đông không cháu?' },
        { sp: 'Minh', vi: 'Cô đi hai tiếng rồi cô ơi!' },
        { sp: 'Cô Hạnh', vi: 'Ừ, cô gặp bà hàng xóm.' },
      ],
      fail: [],   // thua: khách bỏ về —toast lời cô Hạnh rồi chơi lại tại chỗ, không văng nhiệm vụ
      joke: '',
      captions: [
        { text: 'Trông quán hộ một phút. Giờ tôi biết nướng chả.', comments: [
          { user: '@cohanh_buncha', text: 'Mai cô lại đi một phút nhé' },
        ] },
      ],
    },
  ],
};