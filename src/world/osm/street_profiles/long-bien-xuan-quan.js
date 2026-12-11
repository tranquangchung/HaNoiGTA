// Đường Long Biên – Xuân Quan — trục đông bắc ven sông Hồng nối Long Biên với Xuân Quan (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven sông ngoại thành; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Long Biên – Xuân Quan',
  aliases: ['Đường Long Biên - Xuân Quan', 'Phố Long Biên – Xuân Quan'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c2a88f', '#c8cdd0', '#b8c0b4'],
    weathering: 0.5, balcony: 0.45, shutters: 0.45, ac: 0.45, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.55, parkedScooters: 0.55, stools: 0.15, trees: 0.45, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Sông Hồng một bên', 'Gần cầu Chương Dương ở phía tây'],
  notes: 'Trục ven sông đông bắc: nhà 3-6 tầng mái ngói xen mới, shop ven lộ vừa phải, lề 3 m cây thưa, dây điện trung bình.',
};