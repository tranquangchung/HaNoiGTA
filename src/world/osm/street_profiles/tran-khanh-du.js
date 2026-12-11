// Đường Trần Khánh Dư — trục ven đông sông Hồng (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven sông - ven đô; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Trần Khánh Dư',
  aliases: ['Phố Trần Khánh Dư'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c2a88f', '#c8cdd0', '#b8c0b4'],
    weathering: 0.5, balcony: 0.45, shutters: 0.45, ac: 0.45, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.55, parkedScooters: 0.55, stools: 0.2, trees: 0.4, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Mặt nước/kênh một bên', 'Khu dân cư mới hai bên trục'],
  notes: 'Trục ven nước phía đông: nhà 3-6 tầng xen mới, shop ven lộ vừa, lề 3.5 m, dây điện trung bình.',
};