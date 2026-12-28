// guide.js — MÀU CHỈ ĐƯỜNG dùng chung + trọng tài "mỗi lúc một đường kẻ, một kim"
// (VIEC code72). Mỗi loại việc một màu, dùng giống nhau ở kim chỉ hướng, đường kẻ
// trên minimap/bản đồ lớn, dấu trên bản đồ và cờ ngoài phố:
//   nhiệm vụ = vàng | Grap (đón lẫn giao) = xanh lá | việc dọc đường (giao cam,
//   trộm chó, rải đinh) = cam đỏ | "tìm chỗ gần nhất" = xanh dương.
// Thứ tự ưu tiên: nhiệm vụ đang chạy (1) > việc dọc đường đã nhận (2) > đơn Grap
// đã nhận (3) > chỗ gần nhất VỪA bấm (2.5 — trên Grap, hết 60 s hoặc tới nơi thì
// trả về 4, dưới Grap) > gợi ý người giao nhiệm vụ kế tiếp (5). Người thắng vẽ
// đường kẻ + kim; những kẻ còn lại chỉ còn dấu nhỏ mờ trên bản đồ.
export const GUIDE_COL = {
  mission: { hex: 0xffd166, css: '#ffd166' },   // nhiệm vụ — vàng
  grap:    { hex: 0x00d26a, css: '#00d26a' },   // Grap đón + giao — xanh lá
  side:    { hex: 0xff5a2a, css: '#ff5a2a' },   // việc dọc đường — cam đỏ
  near:    { hex: 0x2f9bff, css: '#2f9bff' },   // chỗ gần nhất — xanh dương
  race:    { hex: 0xc77dff, css: '#c77dff' },   // đua xe — tím (VIEC: 2 việc không chung màu)
};
export const GUIDE_PRIO = { mission: 1, side: 2, dog: 2, nails: 2, fix: 2, grap: 3, giver: 5 };
const NEAR_FRESH_MS = 60000;   // "vừa bấm" được hiện trước Grap tối đa 60 s

const reg = new Map();          // id -> { prio, at } (at = mốc đăng ký, dùng cho near)

export function setGuide(id, at) {
  const prio = id === 'near' ? 2.5 : (GUIDE_PRIO[id] != null ? GUIDE_PRIO[id] : 3);
  reg.set(id, { prio, at: performance.now() });
}
export function clearGuide(id) { reg.delete(id); }
export function nearFresh() {
  const r = reg.get('near');
  return !!r && performance.now() - r.at < NEAR_FRESH_MS;
}
// id thắng = ưu tiên số nhỏ nhất; near hết "fresh" tụt xuống dưới grap (4)
export function winnerId() {
  let best = null, bp = 99;
  for (const [id, r] of reg) {
    const p = id === 'near' ? (nearFresh() ? r.prio : 4) : r.prio;
    if (p < bp) { bp = p; best = id; }
  }
  return best;
}
export function isGuide(id) { return winnerId() === id; }
// VIEC code97 l4 muc 2: is the job REGISTERED at all (not necessarily winning)?
// The big-map legend uses it to hide a row while its marker is nowhere on the map.
export function hasGuide(id) { return reg.has(id); }
// seam cho automated test (tools/studio/guide_color_test.py) đọc trọng tài
try {
  if (typeof window !== 'undefined') {
    window.__guide = {
      debug: () => ({ winner: winnerId(), nearFresh: nearFresh(), reg: [...reg.entries()].map(([id, r]) => ({ id, prio: r.prio })) }),
      isGuide, GUIDE_COL,
    };
  }
} catch (e) { /* không phải trình duyệt */ }