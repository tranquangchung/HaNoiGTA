// Phố Láng Hạ — đại lộ ngoại giao Ba Đình/Đống Đa (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ đại sứ quán văn phòng; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Láng Hạ',
  aliases: ['Đường Láng Hạ'],
  refs: [],
  roadWidth: 22,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [8, 15], floors: [4, 9], depthy: 'medium', roof: ['flat'],
    palette: ['#dfe3e6', '#c9d2d8', '#e8e6df', '#b8c4cc', '#d0ccc2'],
    weathering: 0.3, balcony: 0.4, shutters: 0.2, ac: 0.7, plants: 0.35,
  },
  shops: {
    kinds: ['văn phòng', 'nhà hàng', 'khách sạn', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Nhà hàng', 'Khách sạn', 'Cửa hàng'],
    awning: 0.25, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.25, parkedScooters: 0.45, stools: 0.05, trees: 0.8, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Gần Phố Thái Hà ở phía tây', 'Gần Phố Vọng ở phía nam'],
  notes: 'Đại sứ quán + văn phòng: lô sâu biệt thự/văn phòng 4-9 tầng màu sáng, lộ 22 m hàng cây xanh đôi dày, tường bao cao, shop mặt phố thưa, biển ngang khổ lớn. PH31: decor 312 -> 140 (biển ngang văn phòng 32, bồn cây dày 44, 5 bus stop + 10 ghế đá ghe_da cạnh bus stop, 4 nhà hàng, scooter 24, đèn 6); mix nhà chuẩn hoá float 1.0: md_tube 0.54 + kt_block 0.24 (hint khu tập thể) + gv 0.22 biệt thự tường bao kiểu đại sứ quán (thay dump integer cũ).',
};