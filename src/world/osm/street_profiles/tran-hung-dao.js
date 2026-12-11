// Đường Trần Hưng Đạo — đại lộ trục trung tâm, ngoài phố cổ (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ trung tâm; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Trần Hưng Đạo',
  aliases: ['Đường Trần Hưng Đạo'],
  refs: [],
  roadWidth: 20,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [10, 18], floors: [6, 12], depthy: 'medium', roof: ['flat'],
    palette: ['#dfe3e6', '#c9d2d8', '#e8e4da', '#b8c4c9', '#d4d9d2'],
    weathering: 0.3, balcony: 0.75, shutters: 0.35, ac: 0.7, plants: 0.3,
  },
  shops: {
    kinds: ['văn phòng', 'khách sạn', 'cửa hàng', 'chung cư'],
    signStyle: 'board-over-door',
    names: ['Khách sạn Hà Thành', 'Quán Phở Gia Truyền', 'Cửa hàng Tạp Hóa Trung'],
    awning: 0.3, lanterns: 0.1, open: 0.55,
  },
  street: { wires: 0.25, parkedScooters: 0.5, stools: 0.05, vendors: 0.1, trees: 0.8, lanternsAcross: false },
  landmarks: ['Phố Hàng Bài giao ngay giữa trục', 'Đường Trần Khánh Dư gần đầu phía đông'],
  notes: 'Đại lộ trung tâm: văn phòng/chung cư/khách sạn 6-12 tầng, lộ rộng, ít dây điện, shop mặt đường thưa. Round 1 (384,993 hdg -1.88): slab văn phòng trắng-xám + vạch mép lộ đúng hồ sơ; hai bên là parcel trống nâu (artifact OSM superblock); căn hộ pastel 4-6 tầng hai bên thuộc profile phố kề. Round 2: điểm giao Hàng Bài (-23,866 hdg -1.87); lever open/awning thử shop trệt slab.',
};