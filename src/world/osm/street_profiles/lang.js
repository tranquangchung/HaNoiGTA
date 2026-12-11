// Đường Láng — trục cổ làng Láng ven tây nam thành phố (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư-làng nghề ven đô; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Láng',
  aliases: ['Phố Láng', 'Phố Láng Thượng'],
  refs: [],
  roadWidth: 16,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c2a88f', '#c8cdd0', '#b8c0b4'],
    weathering: 0.55, balcony: 0.4, shutters: 0.5, ac: 0.4, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'xe máy'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Sửa xe'],
    awning: 0.5, lanterns: 0.2, open: 0.6,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.2, trees: 0.45, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Gần Phố Xuân Diệu ở phía đông', 'Gần Văn Miếu – Quốc Tử Giám về phía bắc'],
  notes: 'Trục làng cổ ven đô: nhà ống 3-6 tầng mái ngói màu đất xen vườn cây, shop nhỏ + hàng ăn đường, lề hẹp, dây điện trung bình, cây xanh rải.',
};