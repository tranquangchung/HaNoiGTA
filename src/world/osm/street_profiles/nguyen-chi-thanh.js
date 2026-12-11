// Đường Nguyễn Chí Thanh — đại lộ hiện đại Ba Đình/Cầu Giấy (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ văn phòng mới; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Đường Nguyễn Chí Thanh',
  aliases: ['Phố Nguyễn Chí Thanh'],
  refs: [],
  roadWidth: 24,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [8, 16], floors: [5, 10], depthy: 'medium', roof: ['flat'],
    palette: ['#dfe3e6', '#c9d2d8', '#e8e6df', '#b8c4cc', '#d0ccc2'],
    weathering: 0.3, balcony: 0.4, shutters: 0.2, ac: 0.7, plants: 0.3,
  },
  shops: {
    kinds: ['văn phòng', 'khách sạn', 'nhà hàng', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Khách sạn', 'Nhà hàng', 'Cửa hàng'],
    awning: 0.25, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.25, parkedScooters: 0.45, stools: 0.05, trees: 0.75, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Gần Phố Trần Duy Hưng ở phía nam', 'Gần Đại lộ Thăng Long ở phía tây'],
  notes: 'Đại lộ văn phòng: lô sâu nhà cao 5-10 tầng màu xám-trắng hiện đại, lộ 24 m lề 5m cây xanh đôi dày, ít shop mặt phố, ít dây điện (hạ ngầm), biển hiệu ngang khổ lớn.',
};