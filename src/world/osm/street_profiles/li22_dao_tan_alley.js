// Ngõ 12 ngách 37 Đào Tấn — residential alley off Phố Đào Tấn (LI22,
// wave thongluong). Reference: stock/anh_goc/DOISONG/001.jpg + 007.jpg
// (chairman ruling 12/12: 0 real photos for this ngách, no fabrication)
// + play-v10 Đào Tấn cluster renders (p-ngo-12-ngach-37-dao-tan-1 etc).
// No roadWidth / sidewalk on purpose: the tile keeps its OSM widths.
export default {
  name: 'Ngõ 12 ngách 37 Đào Tấn',
  aliases: ['Ngách 37 Phố Đào Tấn'],
  refs: [],
  house: {
    width: [3.6, 5.0], floors: [3, 5],
    palette: ['#dad5ce', '#e0d6c0', '#c8b49a', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.45, ac: 0.45, plants: 0.4,
  },
  shops: {
    kinds: ['quán ăn', 'tiệm tạp hóa', 'quán cà phê'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Quán Cà Phê'],
    awning: 0.6, lanterns: 0.2, open: 0.5,
  },
  street: { wires: 0.9, parkedScooters: 0.5, stools: 0.2, vendors: 0.15, trees: 0.4, lanternsAcross: false },
  landmarks: [],
  notes: 'Ngách dân cư 79.9 m nhánh Phố Đào Tấn (LI22): nhà ống 3-5 tầng màu kem-đất, ban công sắt + chậu cây, dây điện dày, xe ga đậu mép đường; giữ width vẽ của tile OSM.',
};