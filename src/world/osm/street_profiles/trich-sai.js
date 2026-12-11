// Phố Trích Sài — trục ven tây Hồ Tây, biệt thự + quán cà phê (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố biệt thự ven hồ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Trích Sài',
  aliases: ['Đường Trích Sài'],
  refs: [],
  roadWidth: 10,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [6, 11], floors: [2, 5], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#f0ead8', '#e8e4da', '#e0d6c0', '#d8d5cc', '#c8cdd0'],
    weathering: 0.35, balcony: 0.5, shutters: 0.35, ac: 0.45, plants: 0.6,
  },
  shops: {
    kinds: ['quán cà phê', 'nhà hàng', 'khách sạn'],
    signStyle: 'both',
    names: ['Quán Cà Phê', 'Nhà Hàng', 'Khách sạn'],
    awning: 0.4, lanterns: 0.3, open: 0.55,
  },
  street: { wires: 0.45, parkedScooters: 0.5, stools: 0.15, trees: 0.6, vendors: 0.15, lanternsAcross: false },
  landmarks: ['Mặt Hồ Tây một bên', 'Biệt thự cũ ven hồ'],
  notes: 'Phố biệt thự ven hồ: lô rộng nhà 2-5 tầng màu kem, tường bao + cây xanh dày, quán cà phê ngắm hồ, lề 3 m, dây điện trung bình.',
};