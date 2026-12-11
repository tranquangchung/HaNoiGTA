// Phố Quảng Bá — trục ven tây-bắc Hồ Tây, làng cá + quán nổi (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng làng ven hồ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Quảng Bá',
  aliases: ['Đường Quảng Bá'],
  refs: [],
  roadWidth: 10,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [2, 5], depthy: 'medium', roof: ['tile'],
    palette: ['#e8e4da', '#e0d6c0', '#d8d5cc', '#c2a88f', '#b8c0b4'],
    weathering: 0.55, balcony: 0.35, shutters: 0.45, ac: 0.35, plants: 0.55,
  },
  shops: {
    kinds: ['nhà hàng', 'quán ăn', 'cửa hàng'],
    signStyle: 'both',
    names: ['Nhà Hàng', 'Quán ăn', 'Đặc sản'],
    awning: 0.45, lanterns: 0.3, open: 0.55,
  },
  street: { wires: 0.55, parkedScooters: 0.5, stools: 0.25, trees: 0.5, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Mặt Hồ Tây một bên', 'Bến cá nhỏ'],
  notes: 'Làng ven hồ: nhà 2-5 tầng mái ngói xen cây, quán ăn/đặc sản ven hồ, lề hẹp 2.5 m, dây điện khá dày.',
};