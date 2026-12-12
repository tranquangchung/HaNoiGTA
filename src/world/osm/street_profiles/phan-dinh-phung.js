// Phố Phan Đình Phùng — đại lộ cây xanh khu Ba Đình (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng đường phố Ba Đình; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Phố Phan Đình Phùng',
  aliases: [],
  refs: [],
  roadWidth: 13,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [5, 9], floors: [2, 4], depthy: 'medium', roof: ['tile', 'flat-tank'],
    palette: ['#f2efe6', '#e8dcc0', '#d9cdb4', '#cfd8cf', '#e4e9e6'],
    weathering: 0.45, balcony: 0.6, shutters: 0.7, ac: 0.5, plants: 0.6,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'nhà sách', 'quán ăn'],
    signStyle: 'board-over-door',
    names: ['Cà phê Cây Si', 'Nhà sách Thăng Long', 'Văn phòng phẩm Kim Mã'],
    awning: 0.25, lanterns: 0.05, open: 0.35,
  },
  street: { wires: 0.3, parkedScooters: 0.45, stools: 0.1, vendors: 0.05, trees: 1, lanternsAcross: false },
  landmarks: ['Phố Cửa Bắc và khu tường thành ở phía tây', 'Hai hàng sấu già hai bên lề — đặc danh của phố'],
  notes: 'Đại lộ hai hàng cây xanh to, lề rộng trồng cây, biệt thự/villa tường rào thấp pha văn phòng - đại sứ quán; ghế đá hai hàng sấu; ít biển treo, ít dây chằng chịt; không nhà ống clone.',
};