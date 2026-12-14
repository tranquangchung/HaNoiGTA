// Phố Hàng Bông — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
// GH110: retuned from stock/anh_goc/PHO_Hang_Bong photos (002/006/008/009/
// 012/016) — cream-aged palette, iron balconies + plants, AC-heavy facades,
// open storefronts, scooter-packed kerbs; see claim phieu doi chieu.
export default {
  name: 'Phố Hàng Bông',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.6, 5.0], floors: [3, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#f0e2b6', '#e8d596', '#fdf6e3', '#e6dcc8', '#d2b48c'], weathering: 0.55,
    balcony: 0.35, shutters: 0.5, ac: 0.26, plants: 0.30 },
  shops: { kinds: ['bông', 'chăn ga', 'vải', 'quần áo', 'may đo', 'đồng hồ'], signStyle: 'both',
    names: ['Chăn Ga', 'Vải Bông', 'Bông Tơ', 'Tiệm May Đo', 'Cửa Hàng Đồng Hồ', 'Tiệm Vàng Phố Cổ'],
    awning: 0.88, lanterns: 0.25, open: 0.8 },
  street: { wires: 0.95, parkedScooters: 0.95, stools: 0.65,
    trees: 0.05, vendors: 0.5, lanternsAcross: false },
  notes: 'Phố bông/chăn — rộng hơn phố nhỏ, xe cộ qua lại nhiều. GH110: tường '
    + 'vàng kem ố + cửa chớp xanh rêu, ban công sắt + chậu cây, nhiều cục nóng '
    + 'AC, tầng 1 mở toang, xe máy đậu kín vỉa hè, ghế nhựa chiếm lề (ảnh '
    + '002/006/008/009/012/016); trees giữ 0.05 vì offset hàng cây engine '
    + 'thâm chân nhà (F2).',
};
