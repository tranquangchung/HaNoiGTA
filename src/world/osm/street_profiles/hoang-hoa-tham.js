// Đường Hoàng Hoa Thám — trục tây-bắc quá cảnh Ba Đình/Tây Hồ (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư-xe cộ cũ-nay xen kẽ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Hoàng Hoa Thám',
  aliases: ['Phố Hoàng Hoa Thám'],
  refs: [],
  roadWidth: 18,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#c2a88f', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.15, trees: 0.5, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Gần Phố Xuân Diệu về phía tây', 'Gần Cầu Giấy về phía đông'],
  notes: 'Trục dân cư dài cũ-nay xen kẽ: nhà ống 3-7 tầng pastel xen block căn hộ, shop mặt phố dày vừa, lề 4 m cây xanh rải, dây điện trung bình.',
};