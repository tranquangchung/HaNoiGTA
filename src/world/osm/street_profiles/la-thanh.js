// Đường La Thành — trục bắc-tây bắc nối Tô Ngọc Vân với trung tâm (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành cũ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường La Thành',
  aliases: ['Phố La Thành'],
  refs: [],
  roadWidth: 16,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [3, 7], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d9c9a8', '#d8d5cc', '#c8cdd0', '#c2a88f'],
    weathering: 0.55, balcony: 0.45, shutters: 0.5, ac: 0.45, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'khách thuê'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Phòng cho thuê'],
    awning: 0.55, lanterns: 0.2, open: 0.6,
  },
  street: { wires: 0.65, parkedScooters: 0.6, stools: 0.2, trees: 0.4, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Gần Phố Xuân Thủy về phía bắc', 'Gần Hồ Giảng Võ về phía nam'],
  notes: 'Trục dân cư cũ nội thành: nhà ống 3-7 tầng liền kề màu đất/kem, shop + phòng cho thuê dày, lề hẹp 3.5 m, dây điện khá dày.',
};