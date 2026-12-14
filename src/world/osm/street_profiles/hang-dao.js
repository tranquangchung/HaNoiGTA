// Phố Hàng Đào — street profile, group A (format: profiles.js).
// GH115 12/12/2026: chỉnh theo 7 ảnh stock PHO_Hang_Dao đã đọc (001, 003, 008,
// 009, 011, 013, 015) + phiếu đối chiếu trong claim dir. Kinds giữ nghề phố
// lụa/vải; names hư cấu (không chép biển thật trong ảnh).
export default {
  name: 'Phố Hàng Đào',
  aliases: [],
  refs: ['stock/anh_goc/PHO_Hang_Dao/ 001,003,008,009,011,013,015 (12/12/2026)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [2, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#f3e5ab', '#f5eed3', '#e6dcc8', '#c9c2b4'], weathering: 0.55,
    balcony: 0.3, shutters: 0.5, ac: 0.3, plants: 0.3 },
  shops: { kinds: ['vải', 'lụa', 'quần áo'], signStyle: 'both', names: ['Lụa Hà Đông', 'Áo Dài Cúc', 'Vải Mai', 'Tơ Nhụy'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.8, stools: 0.3,
    trees: 0.05, vendors: 0.3, lanternsAcross: false },
  notes: 'Phố lụa/dệt may, mặt tiền liền mạch, dải biển ngang dày; tường vàng kem - be, ban công sắt, nhiều máy lạnh (theo ảnh 12/12).',
};
