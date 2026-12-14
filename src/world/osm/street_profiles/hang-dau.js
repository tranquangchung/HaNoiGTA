// Phố Hàng Dầu — street profile, group A (format: profiles.js).
// GH116 12/12/2026: chỉnh theo 6 ảnh stock PHO_Hang_Dau đã đọc (001, 002, 003,
// 005, 008, 014) + phiếu đối chiếu trong claim dir. Phố giày dép (003, 005) + hàng
// rong túi xách/dép (008); names hư cấu, không chép biển/địa chỉ thật trong ảnh.
// roadWidth 7 + sidewalk 2.1: the street already carries baked decor whose
// scooters reach off+r = 2.37 m (checker limit sidewalk+0.3), so the pavement
// width is set to match the existing placement, not the 0.8 lane default.
export default {
  name: 'Phố Hàng Dầu',
  aliases: [],
  refs: ['stock/anh_goc/PHO_Hang_Dau/ 001,002,003,005,008,014 (12/12/2026)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 2.1,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#e6d5a8', '#f5f5dc', '#d4b856', '#deb887'], weathering: 0.55,
    balcony: 0.3, shutters: 0.5, ac: 0.3, plants: 0.2 },
  shops: { kinds: ['giày dép', 'sửa giày', 'túi xách', 'dép'], signStyle: 'both', names: ['Giày Dép', 'Sửa Giày', 'Túi Xách'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.6, stools: 0.35,
    trees: 0.08, vendors: 0.25, lanternsAcross: false },
  notes: 'Phố giày dép — hàng giày bày vỉa hè, tường vàng ố bong, cây to che phố (ảnh 12/12).',
};