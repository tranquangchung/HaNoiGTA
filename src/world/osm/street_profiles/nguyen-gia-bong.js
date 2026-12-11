// Đường Nguyễn Gia Bồng — trục đông thành phố ven rìa ngoại thành (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven đô đông; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Nguyễn Gia Bồng',
  aliases: ['Phố Nguyễn Gia Bồng'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [2, 5], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#c2a88f', '#d8d5cc', '#b8a88f', '#c8cdd0'],
    weathering: 0.6, balcony: 0.35, shutters: 0.5, ac: 0.35, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng'],
    awning: 0.55, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.6, parkedScooters: 0.5, stools: 0.2, trees: 0.35, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Ruộng vườn hai bên', 'Dân cư ven đô xa trung tâm'],
  notes: 'Trục ven đô đông: nhà 2-5 tầng mái ngói xen vườn, shop nhỏ + hàng đường, lề 3 m, dây điện dày.',
};