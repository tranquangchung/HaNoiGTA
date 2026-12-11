// Phố Quán Thánh — phố cũ khu Ba Đình, đầu phố là chùa Quán Thánh (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng phố cũ ven hồ; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Phố Quán Thánh',
  aliases: [],
  refs: [],
  roadWidth: 8,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [3, 5], depthy: 'medium', roof: ['tile', 'flat-tank'],
    palette: ['#d6cfc0', '#c8bfae', '#b9c4bd', '#cfd4d6', '#ddd5c2'],
    weathering: 0.55, balcony: 0.55, shutters: 0.7, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['quán phở', 'tiệm sửa xe', 'cửa hàng tạp hóa', 'quán cà phê'],
    signStyle: 'both',
    names: ['Phở Gia Truyền Quán Thánh', 'Sửa Xe Tài', 'Tạp Hóa Bà Hợi'],
    awning: 0.55, lanterns: 0.3, open: 0.6,
  },
  street: { wires: 0.8, parkedScooters: 0.75, stools: 0.2, vendors: 0.2, trees: 0.6, lanternsAcross: false },
  landmarks: ['Chùa Quán Thánh ở đầu phố phía tây'],
  notes: 'Phố cũ ven hồ: nhà 3-5 tầng mặt tiền hẹp, mái ngói xen mái bằng, biển treo dọc + biển trên cửa, dây điện dày, xe máy - xe ôm đỗ nhiều lề; đầu phố phía tây là chùa Quán Thánh (minimap gọi Đền Quán Thánh). Đoạn giữa phố phía đông là parcel trống lớn; đoạn gần đền mở ra sân rộng trước đền — artifact dữ liệu OSM, không sửa bằng hồ sơ.',
};