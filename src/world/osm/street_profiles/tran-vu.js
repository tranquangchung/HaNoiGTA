// Phố Trấn Vũ — đầu phía tây hồ Trúc Bạch, gần cầu Trấn Vũ (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng phố ven hồ nhỏ; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Phố Trấn Vũ',
  aliases: [],
  refs: [],
  roadWidth: 10,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4, 8], floors: [3, 5], depthy: 'narrow', roof: ['tile', 'flat'],
    palette: ['#e6ddc8', '#d7c7a1', '#c3b49d', '#aebfab', '#ebe4d4'],
    weathering: 0.55, balcony: 0.45, shutters: 0.6, ac: 0.55, plants: 0.5,
  },
  shops: {
    kinds: ['quán ăn', 'cà phê', 'cửa hàng', 'khách thuê'],
    signStyle: 'both',
    names: ['Quán Lẩu Trúc Bạch', 'Cà phê Sen Trúc Bạch', 'Nhà nghỉ Hồ Tây'],
    awning: 0.45, lanterns: 0.25, open: 0.55,
  },
  street: { wires: 0.5, parkedScooters: 0.7, stools: 0.2, vendors: 0.3, trees: 0.5, lanternsAcross: false },
  landmarks: ['Hồ Trúc Bạch ở phía đông', 'Cầu Trấn Vũ ở đầu phía tây'],
  notes: 'Phố ven hồ Trúc Bạch: nhà 3-5 tầng mặt tiền hẹp xen quán ăn - cà phê view hồ; gần cầu Trấn Vũ; biển hiệu kiểu dân dụng, dây điện trung bình. Mặt cắt trong game (điểm f=0.5 polyline): một bên hồ Trúc Bạch, một bên khối chợ/kho 1-2 tầng mái lớn + cụm dân cư 4-6 tầng phía xa; điểm f=0.3 là dải lề hồ trống.',
};