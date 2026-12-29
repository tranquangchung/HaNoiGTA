// gig_types.js — Grap order-kind data + per-kind rules (VIEC code63).
//   Normal orders (xe ôm / giao hàng) stay ~45 % of offers; the rest split
//   among the specials below. Two identical specials never come back-to-back.
//   'bom' is rare (~6 % of ALL orders) and never announced in the offer box.
// Money multipliers apply to the base fare (gig.js fare()); the -30 % late /
// -50 % spill generic penalties do NOT apply to specials — specialPay() owns
// their pay logic instead.
export const NORMAL_SHARE = 0.45;      // share of offers that stay 'ong'/'hang'
export const VO_INTACT = 3;            // vo: breaks needed before pay = 0
export const HO_MIN = 30000, HO_MAX = 80000;   // ho: advance paid up-front
export const CHAIN_N = 5, CHAIN_BONUS = 50000; // 5 clean orders in a row
// ĐƠN TO (LOI_CHU_GAME_30 #23): ~1/12 of ALL offers, never two in a row,
// long route (>=1200 m), pays exactly the quote (1,000,000–1,500,000đ) when
// on time; late = half. Rolled in gig.js makeOrder, NOT in pickSpecial.
export const TO_REASONS = [
  { vi: 'Đại gia chuyển nhà gấp, vợ sắp về', en: 'A VIP is moving house, urgently', goods: 'đồ nhà VIP' },
  { vi: 'Mang váy cưới tới kịp giờ rước dâu, cô dâu đang mặc quần đùi chờ', en: 'Wedding dress, in time for the ceremony', goods: 'váy cưới', win: [5, 16] },
  { vi: 'Chở bánh sinh nhật 5 tầng, tới nơi còn đủ 5 tầng nhé', en: 'A five-tier birthday cake', goods: 'bánh sinh nhật 5 tầng', win: [8, 21] },
];

// liquid goods spill on a hard hit / rough ride (bug fix: o.spilled never set)
export const LIQUID = ['phở', 'bún chả', 'lẩu', 'trà sữa', 'cháo đêm'];

// hour-gated goods menu ("Đơn hợp giờ"); items not listed here stay always-on.
// Windows are [from, to) on the hour; the 21-4 window wraps past midnight.
// 'lẩu' lives ONLY in 18-21 (VIEC: bỏ lẩu lúc 7 giờ sáng).
export const GOODS_MENU = [
  [5, 9, ['xôi', 'bánh mì', 'phở']],
  [11, 13, ['cơm hộp', 'bún chả']],
  [14, 17, ['trà sữa', 'chè']],
  [18, 21, ['lẩu', 'thùng bia', 'hoa']],
  [21, 28, ['cháo đêm']],            // 21h-4h (28 = 4 + 24)
];
// passenger flavours for 'ong' orders in the same windows (else 'khách')
export const PAX_MENU = [
  [5, 9, ['học sinh', 'dân văn phòng']],
];
// vo only carries breakables
export const VO_GOODS = ['trứng', 'bánh sinh nhật', 'chậu quất', 'đồ sứ'];

// the special kinds. line(S) = the "Dòng luật" row of the offer box + tracker;
// weight tunes the split among available specials (bom ~6 % of all orders).
export const SPECIALS = [
  { id: 'voi', base: 'hang', weight: 1, line: (S) => `Hoả tốc: giao trong ${S} giây`, mult: 1.6 },
  { id: 'vo', base: 'hang', weight: 1, line: () => 'Dễ vỡ: đừng va chạm', mult: 1.4 },
  { id: 'doi', base: 'hang', weight: 1, line: () => 'Hai nhà: giao xong nhà một tới nhà hai' },
  { id: 'ho', base: 'hang', weight: 1, line: (S, o) => `Mua hộ: ứng trước ${o.adv}, nhận lại khi giao`, mult: 1.2 },
  { id: 'bom', base: 'hang', weight: 1, line: () => '', mult: 0.5 },   // never announced
  { id: 'cham', base: 'ong', weight: 1, win: [5, 21], line: () => 'Khách sợ xe: đi dưới 40 km/h', mult: 1.5 },
  { id: 'gap', base: 'ong', weight: 1, win: [7, 17], line: (S) => `Khách vội: tới trong ${S} giây`, mult: 1.5 },
  { id: 'doicho', base: 'ong', weight: 1, line: () => 'Khách hay đổi ý' },
  { id: 'khuya', base: 'ong', weight: 1, night: true, line: () => 'Khách say: đừng lạng lách', mult: 1.6 },
  // 'to' — weight 0 so pickSpecial never picks it; gig.js rolls it separately
  { id: 'to', base: 'hang', weight: 0, line: (S) => `ĐƠN TO: đường xa. Đúng giờ trả đủ, trễ trả một nửa`, mult: 1 },
];
export const SP_BY_ID = {};
for (const k of SPECIALS) SP_BY_ID[k.id] = k;

const r1k = (n) => Math.round((n || 0) / 1000) * 1000;
const inWin = (h, w) => (w[1] > 24 ? (h >= w[0] || h < w[1] - 24) : (h >= w[0] && h < w[1]));

// win = giờ hợp lý ([từ, tới)): không họp lúc nửa đêm, không rước dâu lúc 3 giờ sáng
export const inHours = (w, h) => !w || inWin(h, w);

// goods name pool for a delivery order at hour h (menu ∪ always-on extras)
export function goodsAt(h, always) {
  const out = always.slice();
  for (const w of GOODS_MENU) if (inWin(h, w)) for (const g of w[2]) if (out.indexOf(g) < 0) out.push(g);
  return out;
}
export function paxAt(h) {
  for (const w of PAX_MENU) if (inWin(h, w)) return w[2][Math.floor(Math.random() * w[2].length)];
  return 'khách';
}
export function isLiquid(name) { return LIQUID.indexOf(name) >= 0; }
export function hoAdvance() { return HO_MIN + 5000 * Math.floor(Math.random() * ((HO_MAX - HO_MIN) / 5000 + 1)); }
export function isNight(h) { return h >= 21 || h < 4; }

// pick one special for base ('hang'|'ong') at hour h; excludes lastSp so the
// same special never repeats back-to-back. Returns id or null.
export function pickSpecial(base, h, lastSp, rng) {
  const r = rng || Math.random;
  const pool = SPECIALS.filter((k) => k.base === base && (!k.night || isNight(h)) && inHours(k.win, h) && k.id !== lastSp);
  if (!pool.length) return null;
  let tot = 0; for (const k of pool) tot += k.weight;
  let x = r() * tot;
  for (const k of pool) { x -= k.weight; if (x <= 0) return k.id; }
  return pool[pool.length - 1].id;
}

// pay rule per kind. basePay = the plain fare() result for the order's base
// kind/distance. ev: { late, spilled, fell, rough, intact, bail, bailPay,
// vomit, pay } — see gig.js complete() for what each caller passes.
export function specialPay(id, basePay, ev) {
  ev = ev || {};
  switch (id) {
    case 'voi': return ev.late ? r1k(basePay * 1.6 / 2) : r1k(basePay * 1.6);
    case 'vo': return ev.intact <= 0 ? 0 : r1k(basePay * 1.4);
    case 'doi': return r1k(basePay + 15000);                       // 2 legs counted in basePay
    case 'ho': return r1k(basePay * 1.2);                          // + advance A on top (gig.js)
    case 'cham': return r1k((ev.bail ? (ev.bailPay || 0) : basePay) * 1.5);
    case 'gap': return ev.late ? r1k(basePay) : r1k(basePay * 1.5); // late = plain pay, no -30 %
    case 'doicho': return r1k(ev.pay != null ? ev.pay : basePay);   // recomputed live, always > old
    case 'bom': return r1k(basePay * 0.5);                          // paid on return to sender
    case 'khuya': return ev.vomit ? r1k(basePay * 1.6 / 2) : r1k(basePay * 1.6);
    // ĐƠN TO: ev.pay is the exact quoted price; late = half (still losable)
    case 'to': return ev.late ? r1k((ev.pay || basePay) / 2) : r1k(ev.pay != null ? ev.pay : basePay);
  }
  return basePay;
}

// ---- verbatim bubbles (VIEC code63) — [vi, en], shown ≤4 s, never pause ----
export const LINES = {
  voi_pick: ['Nhanh giúp chị, khách doạ xuống tận quán ngồi đợi rồi!', 'Rush it for me — the customer threatened to wait at my shop!'],
  voi_ok: ['Ơ, em vừa đặt xong mà?', 'Huh, I only just ordered?'],
  voi_late: ['Thôi em ăn mì tôm rồi, để mai em ăn cái này.', 'I had instant noodles already — I will save this for tomorrow.'],
  vo_trung: ['Trứng đấy nhé. Đi êm thì là trứng, đi xóc thì là món trứng rán.', 'These are eggs. Smooth ride = eggs; bumpy ride = fried eggs.'],
  vo_banh: ['Bánh sinh nhật, trên có chữ. Tới nơi mà đọc được là em mừng.', 'A birthday cake, with writing on top. If you can read it on arrival, I will be happy.'],
  vo_khac: ['Nhẹ tay thôi, cái này rơi một cái là thành bộ xếp hình.', 'Gently — one drop and this becomes a puzzle set.'],
  vo_intact: ['Còn nguyên này! Shipper trước giao cho em một túi vụn.', 'All intact! The last shipper handed me a bag of rubble.'],
  vo_broken: ['Em đặt một cái, anh giao cho em ba mươi mảnh.', 'I ordered one, you delivered me thirty pieces.'],
  doi_1: ['Của em một túi thôi, túi kia nhà bên. Họ nhắn em ba lần hỏi xe tới đâu rồi.', 'Mine is just one bag, the other is next door. They texted me three times asking where the bike is.'],
  doi_2: ['Nhà kia nhận trước à? Thế là họ ăn trước em rồi!', 'The other house got theirs first? So they ate before me!'],
  ho_pick: ['Trả tiền trước nhé em, khách này lần trước bảo gửi mà gửi mãi.', 'Pay up front, dear — this customer said "send it later" last time and never did.'],
  ho_deliv: ['Tiền đây, đủ cả tiền công. Đếm đi, em đếm thiếu quen tay.', 'Here is the money, fee included. Count it — I undercount when careless.'],
  cham_pick: ['Đi từ từ thôi cháu, bà còn muốn xem Tết năm nay.', 'Slowly, son — I still want to see Tet this year.'],
  cham_ok: ['Đi thế mới gọi là đi chứ. Mấy đứa kia nó bay.', 'That is how you drive. Those other kids fly.'],
  cham_bail: ['Thôi cho bà xuống! Bà đi xe buýt, bay không quen.', 'Let me off! I am a bus rider — flying is not for me.'],
  gap_pick: ['Em trễ họp mười phút rồi, mà em là người chủ trì!', 'I am ten minutes late to my meeting — and I am chairing it!'],
  gap_ok: ['Kịp rồi! Để em giả vờ là em tới từ sớm.', 'Made it! I will pretend I arrived early.'],
  gap_late: ['Thôi thong thả anh ạ, họp xong mất rồi.', 'No rush then — the meeting is over anyway.'],
  doicho_sw: ['À anh ơi, rẽ chỗ khác nhé. Người yêu em vừa nhắn đang đứng ở kia cơ.', 'Ah, turn somewhere else — my lover just texted, standing over there.'],
  doicho_ok: ['Đúng chỗ rồi. Mà hình như em lại nhầm, thôi kệ, trả anh đây.', 'Right place. Though I think I got it wrong again — never mind, here is your pay.'],
  bom_arr: ['Gọi ba cuộc không ai nghe. Mang trả người gửi vậy.', 'Three calls, nobody answered. Just bring it back to the sender.'],
  bom_ret: ['Lại bom à? Chị gửi em nửa công, túi này chị ăn hộ khách.', 'A bomb again? I will pay you half the fee — I will eat this bag for the customer.'],
  khuya_pick: ['Về nhà em nhé. Nhà em ở... anh cứ chạy đi, thấy cửa nào quen em bảo.', 'Take me home. Home is... just drive, I will point when a door looks familiar.'],
  khuya_ok: ['Đến rồi à? Xe anh đi êm thật, em tưởng vẫn đang ngồi quán.', 'Home already? Your ride was so smooth, I thought I was still at the shop.'],
  khuya_vom: ['Em xin lỗi, bát phở lúc tối nó đòi xuống trước.', 'Sorry — last night\'s phở bowl demanded to get off first.'],
};