// Phố Quảng An — trục ven đông Hồ Tây, quán ăn + khách sạn (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố ven hồ kinh doanh; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Quảng An',
  aliases: ['Đường Quảng An'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#f0ead8', '#d8d5cc', '#e0d6c0', '#c8cdd0'],
    weathering: 0.4, balcony: 0.5, shutters: 0.4, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['nhà hàng', 'quán cà phê', 'khách sạn', 'cửa hàng'],
    signStyle: 'both',
    names: ['Nhà Hàng Ven Hồ', 'Quán Cà Phê', 'Khách sạn', 'Cửa hàng'],
    awning: 0.45, lanterns: 0.3, open: 0.6,
  },
  street: { wires: 0.5, parkedScooters: 0.55, stools: 0.15, trees: 0.6, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Mặt Hồ Tây một bên', 'Chùa Trấn Quốc ở đầu phía nam'],
  notes: 'Phố ven đông hồ: nhà 3-6 tầng màu sáng xen biệt thự, nhà hàng/khách sạn ven hồ, lề 3.5 m, cây xanh khá dày.',
};