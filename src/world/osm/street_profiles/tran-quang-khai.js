// Đường Trần Quang Khải — trục khu phố Pháp tây-hoàn kiếm (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố biệt thự kiểu Pháp; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Trần Quang Khải',
  aliases: ['Phố Trần Quang Khải'],
  refs: [],
  district: 'french',
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: { width: [5, 9], floors: [2, 5], plants: 0.25, ac: 0.3 },
  shops: {
    kinds: ['cửa hàng', 'quán cà phê', 'văn phòng', 'khách sạn'],
    names: ['Quán Cà Phê', 'Cửa hàng', 'Văn phòng', 'Khách sạn'],
    open: 0.5,
  },
  street: { trees: 0.7, wires: 0.35 },
  landmarks: ['Biệt thự tường bao cây xanh', 'Gần Hồ Gươm ở phía đông'],
  notes: 'Phố kiểu Pháp: biệt thự 2-5 tầng màu kem cửa chớp, hàng cây xanh dày hai bên lề, shop cà phê/văn phòng thưa, ít dây điện. PH37 (decor identity): phố biệt thự yên tĩnh — decor 68 mục (9 panel gốm mosaic lát lề, 4 ghế đá đầu phía đông hướng Hồ Gươm, 2 bus stop, biển hiệu muted thưa, chậu cây, xe máy lề, 3 quán nhỏ); house mix fr_villa 0.60 + gv 0.24 + md_tube 0.16.',
};