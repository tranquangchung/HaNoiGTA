// Đường Hoàng Diệu — đại lộ cây xanh ranh giới khu Pháp / Ba Đình (nhóm C, profiles.js).
// V2 (Q06 wave 6): thay tên shop placeholder sai khu (Ngọc Khánh/Quang Trung)
// bằng tên trung tính đúng tuyến. Vẫn CHƯA đối chiếu ảnh thật (Wikimedia chặn).
export default {
  name: 'Đường Hoàng Diệu',
  aliases: [],
  refs: [],
  roadWidth: 16,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [6, 12], floors: [3, 5], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e9e2cf', '#d8c9a3', '#c9b8a0', '#b7c4b1', '#efe9dc'],
    weathering: 0.45, balcony: 0.6, shutters: 0.6, ac: 0.6, plants: 0.4,
  },
  shops: {
    kinds: ['văn phòng', 'quán cà phê', 'nhà sách', 'quán ăn'],
    signStyle: 'board-over-door',
    names: ['Văn phòng Quốc tế', 'Nhà sách Hoàng Diệu', 'Quán ăn gia đình', 'Cửa hàng lưu niệm'],
    awning: 0.3, lanterns: 0.1, open: 0.4,
  },
  street: { wires: 0.4, parkedScooters: 0.5, stools: 0.08, vendors: 0.08, trees: 1, lanternsAcross: false },
  landmarks: ['Cột cờ Hà Nội ở phía bắc'],
  notes: 'Đại lộ hai hàng cây to, lề rộng; phía nam giáp khu phố Pháp biệt thự tường rào, phía bắc cửa quan/nhà 3-5 tầng; xen cơ quan, quán cà phê sân vườn. Một góc lô đất trống hình tam giác trong dữ liệu OSM (siêu ô vuông, không phải lỗi profile).',
};