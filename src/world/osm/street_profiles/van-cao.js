// Đường Văn Cao — trục ven tây Hồ Tây (Tây Hồ) gần Phố Quần Ngựa - Đường Hoàng Hoa Thám (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố ven hồ khu Tây Hồ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Đường Văn Cao',
  aliases: ['Phố Văn Cao'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#cfd4d0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['quán cà phê', 'nhà hàng', 'cửa hàng', 'khách sạn'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê', 'Nhà Hàng', 'Cửa hàng', 'Khách sạn'],
    awning: 0.35, lanterns: 0.2, open: 0.55,
  },
  street: { wires: 0.45, parkedScooters: 0.55, stools: 0.1, vendors: 0.15, trees: 0.6, lanternsAcross: false },
  landmarks: ['Giao Phố Quần Ngựa gần giữa trục', 'Đầu phía đông gần Đường Hoàng Hoa Thám', 'Ven hồ Tây một bên'],
  notes: 'Phố ven hồ khu Tây Hồ: nhà ở 3-6 tầng màu sáng xen căn hộ mới, lộ 16 m lề 4 m, cà phê/nhà hàng mặt đường, dây điện trung bình. Round 1 (-3762,-1350 hdg 2.87): lộ rộng xám đơn, một vạch vàng đứt giữa tim; một bên dãy nhà phố 3-4 tầng pastel mặt hàng, bên kia dải đất trống (parcel superblock của engine); đèn đường đều; chân trời slab 4-5 tầng lặp; cây đường phố thưa. Air: trục chéo, parcel quanh chủ yếu đất trống, một parc công viên + nhà mái ngói lớn cuối góc. Giữ roadWidth 16. Round 2 (-3762,-1350 hdg -0.27): ngược chiều — đoạn này hai bên toàn parcel đất trống + một parc công viên nhạt màu, slab 5-6 tầng và cần cẩu ở chân trời; không lề không cây; dãy nhà phố chỉ ở đoạn khác của trục. Giữ nguyên số liệu.',
};