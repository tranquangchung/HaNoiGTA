// Đường Nguyễn Hoàng Tôn — trục ngoại thành tây bắc xa (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven đô xa; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Nguyễn Hoàng Tôn',
  aliases: ['Phố Nguyễn Hoàng Tôn'],
  refs: [],
  roadWidth: 10,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [2, 4], depthy: 'medium', roof: ['tile'],
    palette: ['#e0d6c0', '#c2a88f', '#d8d5cc', '#b8a88f', '#b8c0b4'],
    weathering: 0.65, balcony: 0.3, shutters: 0.5, ac: 0.3, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng'],
    awning: 0.55, lanterns: 0.15, open: 0.45,
  },
  street: { wires: 0.6, parkedScooters: 0.45, stools: 0.2, trees: 0.4, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Ruộng vườn hai bên', 'Ven đô xa trung tâm'],
  notes: 'Trục ven đô xa: nhà 2-4 tầng mái ngói màu đất, shop nhỏ thưa, lề 2.5 m, dây điện dày, cây rải.',
};