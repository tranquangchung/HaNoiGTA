// Phố Lý Thường Kiệt — trục khu phố Pháp ven hồ Gươm (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố biệt thự kiểu Pháp; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Lý Thường Kiệt',
  aliases: ['Đường Lý Thường Kiệt'],
  refs: [],
  district: 'french',
  roadWidth: 13,
  sidewalk: 3.5,
  oneway: false,
  house: { width: [4.5, 8], floors: [2, 5], plants: 0.3, ac: 0.3 },
  shops: {
    kinds: ['quán cà phê', 'cửa hàng', 'văn phòng'],
    names: ['Quán Cà Phê', 'Cửa hàng', 'Văn phòng'],
    open: 0.5,
  },
  street: { trees: 0.75, wires: 0.3 },
  landmarks: ['Biệt thự kiểu Pháp tường bao', 'Gần Hồ Gươm ở phía tây'],
  notes: 'Phố kiểu Pháp: biệt thự 2-5 tầng màu kem cửa chớp dày, hàng cây hai bên, quán cà phê vỉa hè, dây điện thấp.',
};