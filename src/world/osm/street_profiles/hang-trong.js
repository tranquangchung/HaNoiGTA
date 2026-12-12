// Phố Hàng Trống — street profile, group A (format: profiles.js).
// GR01 (WAVE 67): số đo đời sống phố cập nhật theo ảnh thật đã xem
// (backlog_claims/GR01/GR01_PHIEU.md — thamkhao hang-bac/1-2, hang-buom/1,
// hang-ma/1, hang-manh/3, ta-hien/1); shop kinds theo REF_NOTES_phoco.md §3.
export default {
  name: 'Phố Hàng Trống',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)',
    'stock/thamkhao/hang-bac/1.jpg', 'stock/thamkhao/hang-bac/2.jpg',
    'stock/thamkhao/hang-buom/1.jpg', 'stock/thamkhao/hang-ma/1.jpg',
    'stock/thamkhao/hang-manh/3.jpg', 'stock/thamkhao/ta-hien/1.jpg'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.6], floors: [3, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#e8d9a8', '#d9c27e', '#ddd3b4', '#cfc8b8'], weathering: 0.7,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['tranh', 'đồ gỗ', 'quà'], signStyle: 'both', names: ['Tranh Hàng Trống', 'Đồ Gỗ', 'Quà Lưu Niệm'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.55, stools: 0.3,
    trees: 0.05, vendors: 0.3, lanternsAcross: true },
  notes: 'Phố tranh/trang trí — tên làng tranh Hàng Trống; tường vàng kem '
    + 'mốc vệt, đèn lồng ngang phố, xe máy park hàng, gánh hàng rong (GR01 phiếu).',
};
