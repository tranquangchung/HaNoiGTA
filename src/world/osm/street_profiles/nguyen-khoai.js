// Đường Nguyễn Khoái — trục đông-nam nội thành mới (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành mới; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Nguyễn Khoái',
  aliases: ['Phố Nguyễn Khoái'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [4, 8], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#e8e4da', '#d8d5cc', '#c8cdd0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.55, shutters: 0.4, ac: 0.55, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.6,
  },
  street: { wires: 0.55, parkedScooters: 0.6, stools: 0.2, trees: 0.45, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Gần sông Kim Ngưu một bên', 'Khu dân cư mới hai bên trục'],
  notes: 'Trục dân cư đông-nam: nhà 4-8 tầng xen block căn hộ, shop mặt phố vừa dày, lề 4 m, dây điện trung bình-dày.',
};