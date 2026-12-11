// Đường Âu Cơ — trục xuyên tâm tây thành phố (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục ngoại thành bán kính; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Âu Cơ',
  aliases: ['Phố Âu Cơ'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 11], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#c8cdd0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.5, shutters: 0.4, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.55, parkedScooters: 0.6, stools: 0.15, trees: 0.55, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Gần Phố Phạm Văn Đồng ở phía bắc', 'Gần Hồ Tây ở phía nam'],
  notes: 'Trục xuyên tâm tây: dải nhà ở 3-6 tầng xen biệt thự/căn hộ mới màu sáng, shop nhỏ + tạp hóa ven lộ, lề 4 m, dây điện trung bình.',
};