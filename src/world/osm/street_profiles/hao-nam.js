// Phố Hào Nam — trục dân cư - shop Đống Đa/Ô Chợ Dừa (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư nội thành; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Hào Nam',
  aliases: ['Đường Hào Nam'],
  refs: [],
  roadWidth: 13,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [4, 7], depthy: 'deep', roof: ['flat', 'tile'],
    palette: ['#e8e4da', '#d8d5cc', '#e0d6c0', '#c8cdd0', '#c2a88f'],
    weathering: 0.5, balcony: 0.55, shutters: 0.45, ac: 0.55, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'quán cà phê'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Quán Cà Phê'],
    awning: 0.6, lanterns: 0.2, open: 0.65,
  },
  street: { wires: 0.65, parkedScooters: 0.6, stools: 0.25, trees: 0.3, vendors: 0.3, lanternsAcross: false },
  landmarks: ['Gần Phố Ô Chợ Dừa ở phía nam', 'Dãy nhà phố 4-7 tầng'],
  notes: 'Trục dân cư - shop: nhà ống 4-7 tầng mặt tiền kín, shop dày ven lộ, lề 3 m, dây điện khá dày.',
};