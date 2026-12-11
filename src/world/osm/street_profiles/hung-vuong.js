// Đường Hùng Vương — đại lộ nam-bắc chạy qua Lăng Chủ tịch (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng đại lộ Ba Đình; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Hùng Vương',
  aliases: [],
  refs: [],
  roadWidth: 16,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [6, 11], floors: [4, 7], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#e6e1d3', '#c9b280', '#b0bec5', '#d7ccc8', '#efe9dc'],
    weathering: 0.4, balcony: 0.6, shutters: 0.4, ac: 0.7, plants: 0.3,
  },
  shops: {
    kinds: ['hiệu thuốc', 'văn phòng', 'quán ăn', 'siêu thị'],
    signStyle: 'both',
    names: ['Nhà thuốc Thanh Xuân', 'Văn phòng phẩm Hà Nội', 'Cà phê Giảng Võ'],
    awning: 0.5, lanterns: 0.1, open: 0.6,
  },
  street: { wires: 0.4, parkedScooters: 0.75, stools: 0.15, vendors: 0.15, trees: 0.8, lanternsAcross: false },
  landmarks: ['Lăng Chủ tịch Hồ Chí Minh ngay bên đông', 'Đền Quán Thánh ở phía bắc'],
  notes: 'Đại lộ rộng lề rộng; nhà 4-7 tầng kiểu văn phòng/khách sạn xen tường rào biệt thự cũ; nhiều văn phòng, đại sứ quán, hiệu thuốc; biển hiệu ngang hiện đại; một phía đường có lô đất trống lớn trong dữ liệu OSM.',
};