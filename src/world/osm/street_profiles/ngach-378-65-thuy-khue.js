// Ngách 378/65 Đường Thuỵ Khuê — ngõ hẹp cls 5 dài ~113 m (streets.json idx
// 2696) nhánh từ trục Đường Thuỵ Khuê, khu Tây Hồ. Trước profile này ngõ rơi
// default: normName '378 65 duong thuy khue' không có key → roadWidth 7
// (OSM width 4), street.trees 0.2 < ngưỡng treeLines 0.35 → 0 hàng cây, life
// động 0 (scout KQ17: thiếu vỉa hè + cây xanh hai bên, cảnh đơn điệu, nhà
// chắn tầm nhìn giữa lot). V1: 0 ảnh thật (grep fold 'thuy khue'/'378 65' toàn
// stock/anh_goc = 0 hit; FINDING khai trong phiieu_kq17.md) — số theo OSM
// (cls 5, width 4, ~113 m, tile t_-9_-5/t_-8_-5) + ảnh game
// p-ngach-378-65-duong-thuy-khue-1.jpg + DOISONG 001/004/007/014/030 (ngõ +
// trục phố Hà Nội: cây hai bên, lề mòn, dây ngang, xe máy ven, nhà ống
// ban công). Refs pending Wikimedia.
export default {
  name: 'Ngách 378/65 Đường Thuỵ Khuê',
  aliases: [],
  refs: [],
  roadWidth: 4,
  sidewalk: 1.2,
  oneway: false,
  house: {
    width: [4, 6], floors: [4, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#c2a88f', '#b8c0b4'],
    weathering: 0.55, balcony: 0.35, shutters: 0.45, ac: 0.4, plants: 0.4,
  },
  shops: {
    kinds: ['tiệm tạp hóa', 'quán ăn'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán Ăn'],
    awning: 0.5, lanterns: 0.2, open: 0.5,
  },
  street: {
    wires: 0.7, parkedScooters: 0.5, stools: 0.2, vendors: 0.15,
    trees: 0.55, lanternsAcross: false,
  },
  landmarks: ['Nhánh từ Đường Thuỵ Khuê, lot P392 (-4046.9,-2078.9) 64x28 m'],
  notes: 'Ngõ 113 m cls 5: lộ 4 m (= width OSM,default 7 sai) lề mòn 1.2 m, hàng cây một loài/ngõ (trees 0.55 >= 0.35, offset 3.5 m >= guard roadAt KM53), dây điện ngang dày 0.7, xe máy ven lề 0.5. sidewalk 1.2 < 6.6 → street.js dải lề mòn/kerb thấp. Nhà giữa lot = alley_house P392-005 plot fill generated → FINDING, không tự sửa data.',
};