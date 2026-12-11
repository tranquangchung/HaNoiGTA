// Đường Hồng Hà — trục dài ven đông Hồ Tây nối ra ngoại thành bắc (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ven hồ - ven đô; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Hồng Hà',
  aliases: ['Phố Hồng Hà'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#c8cdd0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['quán cà phê', 'nhà hàng', 'cửa hàng', 'khách sạn'],
    signStyle: 'both',
    names: ['Quán Cà Phê', 'Nhà Hàng', 'Cửa hàng', 'Khách sạn'],
    awning: 0.4, lanterns: 0.2, open: 0.55,
  },
  street: { wires: 0.5, parkedScooters: 0.6, stools: 0.15, trees: 0.55, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Ven đông Hồ Tây', 'Gần Phố Yên Phụ ở phía nam'],
  notes: 'Trục ven hồ - ven đô: nhà 3-7 tầng màu sáng xen cây, shop cà phê/nhà hàng ven hồ dày hơn dân cư thường, lề 4 m, dây điện trung bình.',
};