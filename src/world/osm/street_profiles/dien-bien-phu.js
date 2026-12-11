// Đường Điện Biên Phủ — đại lộ từ Cột cờ Hà Nội vòng về phía nam (nhóm C, profiles.js).
// V2 (Q06 wave 6): thay tên shop placeholder sai district (Kim Mã/Láng/Thành Công)
// bằng tên cơ quan - ngân hàng hợp ngữ; palette thêm tone kem/ochre nhà 50-70.
// Vẫn CHƯA đối chiếu ảnh thật (Wikimedia chặn trên box này) — chờ ảnh Commons.
export default {
  name: 'Đường Điện Biên Phủ',
  aliases: [],
  refs: [],
  roadWidth: 18,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [8, 14], floors: [4, 8], depthy: 'medium', roof: ['flat'],
    palette: ['#dfe3e6', '#cfd8dc', '#e8e4da', '#e3d9bd', '#c9c2b2', '#bfc9c4'],
    weathering: 0.35, balcony: 0.7, shutters: 0.35, ac: 0.75, plants: 0.25,
  },
  shops: {
    kinds: ['văn phòng', 'ngân hàng', 'quán cà phê', 'khách sạn'],
    signStyle: 'board-over-door',
    names: ['Ngân hàng Trung Ương', 'Nhà sách Hà Nội', 'Quán cà phê Sân Vườn', 'Khách sạn Hà Nội', 'Văn phòng Quốc tế'],
    awning: 0.3, lanterns: 0.05, open: 0.45,
  },
  street: { wires: 0.35, parkedScooters: 0.5, stools: 0.05, vendors: 0.05, trees: 0.9, lanternsAcross: false },
  landmarks: ['Cột cờ Hà Nội ở đầu đông bắc', 'Lăng Chủ tịch Hồ Chí Minh ở phía tây bắc'],
  notes: 'Đại lộ hành chính: mặt đường rộng, hai hàng cây xanh hai lề (đường thật có dải phân cách giữa; game không trồng cây giữa tim đường để tránh xuyên thân cây); nhà cao tầng 4-8 tầng văn phòng - khách sạn; lề rộng, ít dây điện treo, ít biển treo kiểu phố cổ. Phía đông là lô đất trống lớn trong dữ liệu OSM (siêu ô vuông, không phải lỗi profile).',
};