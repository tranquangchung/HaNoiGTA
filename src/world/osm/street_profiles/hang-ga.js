// Phố Hàng Gà — street profile, group A (format: profiles.js).
// Basis: GX63 wave-92 photo brief stock/anh_goc/PHO_Hang_Ga (7 ảnh đã xem:
// 001/002/003/006/009/011/016 — phiếu đối chiếu trong
// backlog_claims/GX63/plan.txt); OSM: streets.json names idx 1639
// "Phố Hàng Gà" (road cls 4, ~314 m). Ảnh ghi "Hang Ga"/"HÀNG GÀ" lẫn
// nhau — cùng một phố (normName bỏ dấu). Không dùng ảnh làm texture.
export default {
  name: 'Phố Hàng Gà',
  aliases: [],
  refs: ['stock/anh_goc/PHO_Hang_Ga/001.jpg', 'stock/anh_goc/PHO_Hang_Ga/002.jpg',
    'stock/anh_goc/PHO_Hang_Ga/003.jpg', 'stock/anh_goc/PHO_Hang_Ga/006.jpg',
    'stock/anh_goc/PHO_Hang_Ga/009.jpg', 'stock/anh_goc/PHO_Hang_Ga/011.jpg',
    'stock/anh_goc/PHO_Hang_Ga/016.jpg'],
  district: 'oq',
  roadWidth: 5.5, sidewalk: 1.5,
  oneway: false,
  house: { width: [3.2, 4.6], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#efe9da', '#e3d9bd', '#cfc6b2', '#b7b0a0'], weathering: 0.65,
    balcony: 0.16, shutters: 0.45, ac: 0.3, plants: 0.25 },
  shops: { kinds: ['tạp hóa', 'quần áo', 'salon tóc', 'may đo', 'hostel'], signStyle: 'both',
    names: ['Tạp Hóa', 'May Đo', 'Salon', 'Quần Áo', 'Hostel'],
    awning: 0.8, lanterns: 0.15, open: 0.65 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.45,
    trees: 0.6, vendors: 0.35, lanternsAcross: false },
  notes: 'Phố hẹp 5-6 m, cây tán liền hai bên (ảnh 002), nhà ống 3-5 tầng kem ố mốc, biển hộp chồng lớp + mui kín, xe máy và ghế nhựa chiếm kín hè.',
};