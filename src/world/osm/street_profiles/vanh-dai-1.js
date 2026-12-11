// Đường Vành đai 1 — tuyến vành đai trong bao quanh trung tâm (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đường vành đai đô thị; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Vành đai 1',
  aliases: ['Phố Vành đai 1'],
  refs: [],
  roadWidth: 20,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [6, 12], floors: [3, 7], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dfe3e6', '#d8d5cc', '#c9d2d8', '#e0d6c0', '#b8c0b4'],
    weathering: 0.4, balcony: 0.45, shutters: 0.3, ac: 0.6, plants: 0.35,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'quán ăn', 'kho'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Cửa hàng', 'Quán ăn', 'Kho'],
    awning: 0.3, lanterns: 0.08, open: 0.4,
  },
  street: { wires: 0.35, parkedScooters: 0.4, stools: 0.05, trees: 0.65, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Gần Phố Đại La ở phía đông', 'Gần Phố Nguyễn Trãi ở phía tây'],
  notes: 'Vành đai trong: lộ 20 m dải phân cách cây, block văn phòng/căn hộ 3-7 tầng lùi sâu lô, shop thưa, ít dây điện.',
};