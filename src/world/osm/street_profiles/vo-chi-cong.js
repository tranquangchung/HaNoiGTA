// Đường Võ Chí Công — trục lớn ven tây Hồ Tây nối cầu Nhật Tân (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ ven hồ/thành phố mới; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Võ Chí Công',
  aliases: ['Phố Võ Chí Công'],
  refs: [],
  roadWidth: 20,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [7, 14], floors: [3, 7], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dfe3e6', '#e8e6df', '#c9d2d8', '#d8d5cc', '#b8c0b4'],
    weathering: 0.35, balcony: 0.45, shutters: 0.25, ac: 0.6, plants: 0.4,
  },
  shops: {
    kinds: ['khách sạn', 'nhà hàng', 'cửa hàng', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Khách sạn', 'Nhà hàng', 'Cửa hàng', 'Văn phòng'],
    awning: 0.3, lanterns: 0.1, open: 0.45,
  },
  street: { wires: 0.3, parkedScooters: 0.45, stools: 0.05, trees: 0.75, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Gần cầu Nhật Tân ở phía bắc', 'Gần Hồ Tây ở phía nam'],
  notes: 'Đại lộ ven hồ mới: lộ 20 m dải cây xanh giữa dày, block căn hộ/văn phòng 3-7 tầng màu sáng, biệt thự lô sâu thi thoảng, shop ven hồ thưa, ít dây điện.',
};