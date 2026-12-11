// Phố Quang Trung — trục hiện đại nối Cầu Giấy - Hà Đông (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục đô thị mới; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Quang Trung',
  aliases: ['Đường Quang Trung'],
  refs: [],
  roadWidth: 18,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [8, 16], floors: [5, 12], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dcd8cc', '#c8cdd1', '#e6ddc8', '#b9c4bd', '#d3d8d6'],
    weathering: 0.35, balcony: 0.7, shutters: 0.4, ac: 0.65, plants: 0.3,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'quán ăn', 'khách sạn'],
    signStyle: 'board-over-door',
    names: ['Quán Phở Gia Truyền', 'Tạp Hóa Hoa Sen', 'Văn phòng Kiến trúc'],
    awning: 0.35, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.35, parkedScooters: 0.55, stools: 0.1, vendors: 0.15, trees: 0.7, lanternsAcross: false },
  landmarks: ['Giao Phố Hai Bà Trưng gần giữa trục', 'Giao Phố Ngô Văn Sở ở nửa còn lại'],
  notes: 'Trục đô thị hiện đại: chung cư/văn phòng 5-12 tầng, lộ rộng, dây điện vừa, shop mặt đường trung bình. Round 1 (-300,426 hdg 2.84): lộ xám rộng vạch giữa + dãy căn hộ pastel 5-7 tầng có biển hiệu/mái hiên/xe ôm bên phải = hồ sơ áp dụng đúng; dải đất nâu hai bên = parcel trống OSM (artifact). Round 2 (-426,820 hdg 2.84, nút Ngô Văn Sở): dãy pastel 5-7 tầng hai bên, mái flat xen tile, shutters/mái hiên đúng hồ sơ; dải nâu = parcel trống OSM, khối xám bay = artifact renderer.',
};