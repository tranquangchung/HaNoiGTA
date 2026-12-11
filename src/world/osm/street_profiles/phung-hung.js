// Phố Phùng Hưng — trục dân cư Ba Đình, đầu nam chạm rìa phố cổ (Hàng Cót), chạy gần song song Lý Nam Đế (nhóm C2).
// V1: ước lượng theo đặc trưng khu dân cư cũ-rìa phố cổ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Phùng Hưng',
  aliases: ['Đường Phùng Hưng'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d9b25a', '#b8c0b4', '#c8bfae'],
    weathering: 0.55, balcony: 0.45, shutters: 0.6, ac: 0.45, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm may', 'văn phòng'],
    signStyle: 'both',
    names: ['Quán Bún', 'Tiệm May Hà Nội', 'Tạp Hóa', 'Phở Street'],
    awning: 0.5, lanterns: 0.2, open: 0.5,
  },
  street: { wires: 0.7, parkedScooters: 0.7, stools: 0.2, vendors: 0.25, trees: 0.5, lanternsAcross: false },
  landmarks: [
    'Đầu phía nam gần Phố Hàng Cót (rìa phố cổ)',
    'Đoạn giữa gần Phố Nguyễn Quang Bích và Phố Bát Đàn',
    'Chạy gần song song Phố Lý Nam Đế ở phía tây',
  ],
  notes: 'Dân cư cũ-rìa phố cổ: nhà ống 3-6 tầng màu kem/vàng nhạt xen block mới, lộ 16 m lề 4 m, dây điện dày, shop nhỏ + tiệm may. Round 1 (-738,-463 hdg 2.96): lộ xám vạch trắng đứt hai mép chạy thẳng tầm mắt; phải = dãy block pastel 4-6 tầng (hồng/kem/vàng nhạt) shutters xanh lá + ban công + tầng trệt shop tối khớp hồ sơ; cột điện bê tông giằng ngang + dây điện dày ✓, xe ôm ven lề ✓; trái = parcel nâu trống superblock rộng + dãy block thấp xa = artifact engine, không phải hồ sơ; hộp xám bay trên trời = artifact renderer; nhãn minimap "Phố Phùng Hưng" + attribution OSM ✓. Round 2 (-737,-463 hdg -0.18, nhìn ngược đầu nam): hai bên dày block pastel 4-6 tầng shutters + ban công khớp hồ sơ; phải = dãy shop mái hiên sọc đỏ/xanh + biển engine ghép tên phố, xe ôm ven lề; parcel nâu hai bên hẹp sát lề; dây điện ngang + cột bê tông ✓; nhãn minimap "Phố Phùng Hưng" ✓.',
};