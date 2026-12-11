// Đường Vành đai 2 — tuyến vành đai ngoài, trục nhanh ven đô (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục nhanh vành đai; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Vành đai 2',
  aliases: ['Phố Vành đai 2'],
  refs: [],
  roadWidth: 26,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [7, 14], floors: [3, 6], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dfe3e6', '#c9d2d8', '#e8e6df', '#d0ccc2', '#b8c0b4'],
    weathering: 0.4, balcony: 0.4, shutters: 0.25, ac: 0.55, plants: 0.3,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'xe máy', 'kho'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Cửa hàng', 'Sửa xe', 'Kho'],
    awning: 0.25, lanterns: 0.05, open: 0.35,
  },
  street: { wires: 0.3, parkedScooters: 0.35, stools: 0.05, trees: 0.7, vendors: 0.08, lanternsAcross: false },
  landmarks: ['Gần Cầu Thăng Long ở phía bắc', 'Gần Phố Nguyễn Trãi ở phía đông'],
  notes: 'Trục nhanh vành đai: lộ 26 m dải cây xanh giữa dày, nhà 3-6 tầng lùi sâu sau hàng cây, shop rất thưa, gần như không dây điện trên cao.',
};