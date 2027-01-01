// story_m53.js — bài 53 "Cắt đuôi" (nhóm Đường đua). VIEC: KHÔNG tiền thưởng,
// không need/fee — thắng chỉ có tràng cười + cảnh kết quán trà đá. Thua không phạt:
// chơi lại ngay tại chỗ (luật nằm trong tro_catuidui.js).
import { troCatUidui } from './tro_catuidui.js';

// Cùng shape với CAP bên story_data.js (khung đọc def.captions khi lên Phây).
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

const def53 = {
  id: 'ch11m53', num: 53, title: 'Cắt đuôi', type: 'ch11_catuidui', hoso: false, needBike: true,
  giver: {
    name: 'Tùng "Bốc Đầu"',
    short: 'Tùng Bốc Đầu',
    where: { vi: 'Đầu tuyến phố cổ — chỗ anh em hay tập kết', en: 'Start of the old-quarter route — the usual hangout' },
    objVi: 'Tìm Tùng Bốc Đầu — đầu tuyến phố cổ (Q để nói chuyện)',
    objEn: 'Find Tung Boc Dau — start of the old-quarter route (Q to talk)',
    spot: 'dcv',
  },
  intro: [
    { sp: 'Tùng Bốc Đầu', vi: 'Minh! Bốc đầu một phát cho anh em xem!' },
    { sp: 'Minh', vi: 'Ngay đây á? Có ai nhìn không?' },
    { sp: 'Tùng Bốc Đầu', vi: 'Không có ai đâu. Có mỗi anh Phong thôi.' },
  ],
  objective: {
    vi: 'Anh Phong đuổi rồi, chạy! Rẽ vào ngõ, chạy khuất mắt công an 10 giây là thoát.',
    en: 'Anh Phong is chasing you — run! Dive into an alley and stay out of police sight for 10 seconds to shake him.',
  },
  // luật nằm trong tro_catuidui.js: tăng viện theo giây chạy, khuất mắt 10s liên tục là thắng,
  // bị ép dừng 2s là thua — chơi lại tại chỗ, không mất tiền, không phạt, sao sạch.
  params: {},
  success: [],
  joke: 'Cốc trà đá cuối cùng cũng có người trả — chỉ điều là người trả không phải Minh.',
  captions: [
    CAP('Hôm nay tập thể dục với anh Phong.', '@csgt_phong', 'Mai chạy tiếp nhé'),
  ],
};

export const CHAPTER = {
  id: 'ch11',
  title: 'Chuyến của Tùng Bốc Đầu',
  quote: 'Bốc đầu thì phải chạy, mà chạy thì phải biết cắt đuôi.',
  missions: [def53],
};
export const SPOTS = {};
export const TYPES = { ch11_catuidui: troCatUidui };