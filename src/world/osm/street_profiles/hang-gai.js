// Phố Hàng Gai — street profile, group A (format: profiles.js).
// GH120 12/12/2026: chỉnh theo 5 ảnh stock PHO_Hang_Gai đã đọc (002, 004, 006,
// 011, 012) + phiếu đối chiếu trong claim dir. Kinds giữ nghề lụa/vải + thêm
// thêu (84 Hàng Gai); names hư cấu (không chép biển thật trong ảnh).
export default {
  name: 'Phố Hàng Gai',
  aliases: [],
  refs: ['stock/anh_goc/PHO_Hang_Gai/ 002,004,006,011,012 (12/12/2026)'],
  district: 'oq',
  roadWidth: 5.5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#eedc82', '#f5f5dc', '#eae6d8', '#e1c16e'], weathering: 0.55,
    balcony: 0.3, shutters: 0.5, ac: 0.3, plants: 0.3 },
  shops: { kinds: ['lụa', 'vải', 'khăn', 'thêu'], signStyle: 'both', names: ['Lụa Gai', 'Vải Hà', 'Khăn Ràng'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.6, stools: 0.3,
    trees: 0.05, vendors: 0.15, lanternsAcross: false },
  notes: 'Phố lụa + thêu, ban công gỗ/đá tầng 2-3, tường vàng ngả ố (theo ảnh 12/12).',
};
