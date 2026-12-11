// Phố Phú Viên — trục đông thành phố ven sông (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven đô đông-sông; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Phú Viên',
  aliases: ['Đường Phú Viên'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [3, 5], depthy: 'medium', roof: ['tile'],
    palette: ['#e0d6c0', '#d8d5cc', '#c2a88f', '#c8cdd0', '#b8c0b4'],
    weathering: 0.55, balcony: 0.4, shutters: 0.5, ac: 0.4, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng'],
    awning: 0.5, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.6, parkedScooters: 0.55, stools: 0.2, trees: 0.4, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Mặt nước một bên', 'Dân cư ven đô + ruộng vườn'],
  notes: 'Trục ven đô đông: nhà 3-5 tầng mái ngói, shop nhỏ ven lộ, lề 3 m, dây điện khá dày.',
};