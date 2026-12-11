// Phố Nguyên Hồng — trục dân cư tây thành phố (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành tây; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Nguyên Hồng',
  aliases: ['Đường Nguyên Hồng'],
  refs: [],
  roadWidth: 13,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#e0c9a0', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'quán cà phê'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Quán Cà Phê'],
    awning: 0.5, lanterns: 0.2, open: 0.6,
  },
  street: { wires: 0.55, parkedScooters: 0.55, stools: 0.2, trees: 0.45, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Dãy nhà phố 3-6 tầng', 'Khu dân cư cũ hai bên'],
  notes: 'Trục dân cư tây: nhà phố 3-6 tầng màu kem-xám, shop nhỏ + cà phê, lề 3 m, dây điện trung bình.',
};