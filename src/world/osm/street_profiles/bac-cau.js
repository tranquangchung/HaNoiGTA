// Phố Bắc Cầu — trục dẫn ra cầu Bắc qua sông Đuống (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven đô bắc; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Bắc Cầu',
  aliases: ['Đường Bắc Cầu'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [2, 5], depthy: 'medium', roof: ['tile'],
    palette: ['#e0d6c0', '#c2a88f', '#d8d5cc', '#b8a88f', '#c8cdd0'],
    weathering: 0.6, balcony: 0.35, shutters: 0.5, ac: 0.35, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng'],
    awning: 0.55, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.65, parkedScooters: 0.5, stools: 0.2, trees: 0.35, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Cầu Bắc một đầu trục', 'Ruộng hai bên'],
  notes: 'Trục ven đô bắc: nhà 2-5 tầng mái ngói màu đất, shop nhỏ + hàng đường, lề 3 m, dây điện dày, cây thưa.',
};