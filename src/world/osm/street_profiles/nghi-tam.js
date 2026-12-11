// Phố Nghi Tàm — trục ven bắc Hồ Tây, quán ăn du lịch (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố ven hồ kinh doanh; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Nghi Tàm',
  aliases: ['Đường Nghi Tàm'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#f0ead8', '#d8d5cc', '#e0d6c0', '#c8cdd0'],
    weathering: 0.4, balcony: 0.5, shutters: 0.4, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['nhà hàng', 'quán cà phê', 'khách sạn', 'cửa hàng'],
    signStyle: 'both',
    names: ['Nhà Hàng Ven Hồ', 'Quán Cà Phê', 'Khách sạn', 'Đặc sản'],
    awning: 0.5, lanterns: 0.35, open: 0.65,
  },
  street: { wires: 0.5, parkedScooters: 0.55, stools: 0.2, trees: 0.55, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Mặt Hồ Tây một bên', 'Dãy quán ăn ven hồ'],
  notes: 'Phố ven hồ kinh doanh: biệt thự + nhà 3-6 tầng màu sáng, nhà hàng/cà phê ven hồ dày đèn lồng, lề 3.5 m, dây điện trung bình.',
};