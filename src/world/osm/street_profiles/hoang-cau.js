// Phố Hoàng Cầu — trục quanh hồ Hoàng Cầu, Đống Đa (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư thương mại nội thành; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Hoàng Cầu',
  aliases: ['Đường Hoàng Cầu'],
  refs: [],
  roadWidth: 16,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [4, 8], depthy: 'deep', roof: ['flat', 'tile'],
    palette: ['#e8e4da', '#d8d5cc', '#e0d6c0', '#c8cdd0', '#c2a88f'],
    weathering: 0.45, balcony: 0.6, shutters: 0.45, ac: 0.6, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'khách sạn'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Khách sạn'],
    awning: 0.6, lanterns: 0.2, open: 0.65,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.25, trees: 0.4, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Hồ Hoàng Cầu một bên', 'Dãy nhà phố 4-8 tầng'],
  notes: 'Trục dân cư - thương mại Đống Đa: nhà ống 4-8 tầng mặt tiền kín, shop dày, lề 3.5 m, dây điện khá dày.',
};