// Đường Lê Duẩn — đại lộ từ Ga Hà Nội xuống phía nam (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng đại lộ hành chính; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Lê Duẩn',
  aliases: [],
  refs: [],
  roadWidth: 20,
  sidewalk: 6,
  oneway: false,
  house: {
    width: [10, 18], floors: [4, 9], depthy: 'medium', roof: ['flat'],
    palette: ['#d8dde0', '#c5ccd1', '#e3ded2', '#b8c2bd', '#cfd6d9'],
    weathering: 0.3, balcony: 0.8, shutters: 0.3, ac: 0.8, plants: 0.2,
  },
  shops: {
    kinds: ['văn phòng', 'khách sạn', 'ngân hàng', 'quán cà phê'],
    signStyle: 'board-over-door',
    names: ['Bộ Tài chính', 'Khách sạn Ba Mẫu', 'Ngân hàng Láng'],
    awning: 0.25, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.25, parkedScooters: 0.45, stools: 0.03, vendors: 0.03, trees: 0.6, lanternsAcross: false },
  landmarks: ['Ga Hà Nội ở phía bắc', 'Hồ Ba Mẫu ở phía đông'],
  notes: 'Đại lộ hành chính lớn: mặt đường rất rộng, dải phân cách trồng cây xanh; cao ốc văn phòng - khách sạn - bộ ngành 4-9 tầng; lề rộng, ít biển treo nhỏ.',
};