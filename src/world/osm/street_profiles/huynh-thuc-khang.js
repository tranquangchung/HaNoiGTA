// Phố Huỳnh Thúc Kháng — trục dân cư tây-nam thành phố (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Huỳnh Thúc Kháng',
  aliases: ['Đường Huỳnh Thúc Kháng'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#e0c9a0', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.5, lanterns: 0.2, open: 0.6,
  },
  street: { wires: 0.55, parkedScooters: 0.55, stools: 0.2, trees: 0.5, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Dãy nhà phố 3-7 tầng', 'Cây xanh hai bên'],
  notes: 'Trục dân cư tây-nam: nhà phố 3-7 tầng màu kem-xám, shop + văn phòng xen kẽ, lề 3.5 m, dây điện trung bình.',
};