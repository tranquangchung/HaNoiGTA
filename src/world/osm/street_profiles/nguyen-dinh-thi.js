// Phố Nguyễn Đình Thi — trục dân cư giữa tây Hồ Tây và bắc phố cổ (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành ven hồ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Nguyễn Đình Thi',
  aliases: ['Đường Nguyễn Đình Thi'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#c8cdd0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'quán cà phê'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Quán Cà Phê'],
    awning: 0.45, lanterns: 0.2, open: 0.6,
  },
  street: { wires: 0.55, parkedScooters: 0.6, stools: 0.2, trees: 0.5, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Giữa Hồ Tây và bắc Hồ Gươm', 'Dãy nhà phố 3-7 tầng'],
  notes: 'Trục dân cư ven hồ: nhà phố 3-7 tầng màu sáng, shop + cà phê xen kẽ, lề 3.5 m, dây điện trung bình-dày.',
};