// Đường Ngọc Thụy — trục ven đô phía đông bắc (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ngoại thành đông bắc; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Ngọc Thụy',
  aliases: ['Phố Ngọc Thụy'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c2a88f', '#c8cdd0', '#b8c0b4'],
    weathering: 0.55, balcony: 0.45, shutters: 0.5, ac: 0.4, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.5, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.6, parkedScooters: 0.55, stools: 0.2, trees: 0.4, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Gần sông Đuống ở phía đông', 'Ruộng vườn hai bên trục'],
  notes: 'Trục ven đô đông bắc: nhà ống 3-6 tầng xen vườn, shop nhỏ dày ven lộ, lề 3 m, dây điện khá dày.',
};