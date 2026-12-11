// Phố Lý Nam Đế — trục dân cư Ba Đình nối Phan Đình Phùng - Trần Phú (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu dân cư cũ ngoài phố cổ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Lý Nam Đế',
  aliases: ['Đường Lý Nam Đế'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [6, 12], floors: [4, 8], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d8d5cc', '#b8c0b4', '#c2a88f'],
    weathering: 0.5, balcony: 0.5, shutters: 0.5, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'văn phòng', 'garage'],
    signStyle: 'both',
    names: ['Phở Gia Truyền', 'Quán Cafe Cũ', 'Văn phòng Công ty', 'Tiệm Ảnh'],
    awning: 0.45, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, trees: 0.7, lanternsAcross: false },
  landmarks: [
    'Giao Phố Phan Đình Phùng ở đầu phía nam',
    'Giao Phố Lê Văn Linh gần giữa trục',
    'Giao Phố Phùng Hưng',
    'Giao Phố Tôn Thất Thiệp',
    'Giao Phố Trần Phú ở đầu phía bắc',
  ],
  notes: 'Khu dân cư cũ Ba Đình: xen nhà ống 4-8 tầng màu kem/nút + biệt thự cũ, lộ 14 m lề 3.5 m, dây điện khá dày, shop nhỏ mặt đường + garage. Round 1 (-726,-977 hdg -0.19): mesh block 4-7 tầng dày đặc hai bên (clamp của engine từ [4,8]), palette hồng/kem khớp, shutters xanh dương, tầng trệt shop + mái hiên sọc + biển engine ghép từ tên phố, dây điện ngang qua ✓; hai dải nâu parcel trống hai bên lộ = artifact engine; nhãn minimap "Phố Lý Nam Đế" ✓; biệt thự cũ không thấy trong mesh (chỉ block). Round 2 (-751,-850 hdg 2.95, nhìn ngược nam theo trục): lộ xám vạch trắng đứt hai mép chạy thẳng tầm mắt; trái = dãy block pastel 4-7 tầng shutters xanh + ban công khớp hồ sơ, phải = slab trắng dải cửa sổ ngang kiểu văn phòng + block hồng mép phải; dây điện ngang + đèn đường ✓; dải nâu parcel trống hai bên = artifact engine superblock, không phải hồ sơ; nhãn minimap "Phố Lý Nam Đế" + attribution OSM ✓.',
};