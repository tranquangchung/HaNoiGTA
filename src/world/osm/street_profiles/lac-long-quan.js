// Đường Lạc Long Quân — đại lộ hiện đại ven đông hồ Tây (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng đại lộ mới khu Tây Hồ; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Lạc Long Quân',
  aliases: [],
  refs: [],
  roadWidth: 18,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [10, 18], floors: [6, 12], depthy: 'medium', roof: ['flat'],
    palette: ['#d9dee1', '#c6cdd2', '#e2ddd1', '#bcc6c1', '#cfd5d8'],
    weathering: 0.25, balcony: 0.8, shutters: 0.4, ac: 0.75, plants: 0.25,
  },
  shops: {
    kinds: ['chung cư', 'khách sạn', 'văn phòng', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Khu chung cư Hồ Tây', 'Khách sạn Sen', 'Tòa nhà văn phòng'],
    awning: 0.2, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.2, parkedScooters: 0.45, stools: 0.05, vendors: 0.05, lanternsAcross: false },
  landmarks: ['Hồ Tây ở phía tây', 'Chùa Trấn Quốc ở phía nam'],
  notes: 'Đại lộ hiện đại: cao ốc chung cư - văn phòng 6-15 tầng, lề rộng trồng cây; xe hơi nhiều, ít xe máy đỗ, ít hàng vỉa hè. Mặt cắt trong game (mid đoạn thẳng 353 m, (-4193,-4720)): một bên dải nhà dài liền kề (parcel isBlock — số tầng theo parcel, hồ sơ floors không thắng được), một bên hàng cây + mặt hồ Tây; parcel trống rộng ở góc nhìn air là artifact OSM.',
};