// Phố Nguyễn Thái Học — phố đô thị khu Ba Đình (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng phố khu Ba Đình; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Phố Nguyễn Thái Học',
  aliases: [],
  refs: [],
  roadWidth: 12,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#d9d4c8', '#c2bbaa', '#b8c2bd', '#cfd6d9', '#e0d8c4'],
    weathering: 0.45, balcony: 0.6, shutters: 0.6, ac: 0.6, plants: 0.5,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng vật tư', 'quán phở', 'tiệm sách'],
    signStyle: 'board-over-door',
    names: ['Văn phòng phẩm Hà Nội', 'Phở Gia Truyền', 'Sách Nguyễn Thái Học'],
    awning: 0.35, lanterns: 0.1, open: 0.5,
  },
  street: { wires: 0.5, parkedScooters: 0.6, stools: 0.1, vendors: 0.1, trees: 0.6, lanternsAcross: false },
  landmarks: ['Quận Ba Đình — khu cơ quan, trường học'],
  notes: 'Phố đô thị khu Ba Đình: xen lẫn nhà cũ 3 tầng và chung cư 4-7 tầng, lề cây xanh, mặt đường hai làn; nhiều cơ quan, trường học, ít biển hiệu thương mại lớn. Đoạn giữa phố có parcel trống và parcel block dùng paint mặc định của engine (houses.js bỏ qua palette hồ sơ với parcel dạng block) — artifact dữ liệu OSM, không sửa bằng hồ sơ.',
};