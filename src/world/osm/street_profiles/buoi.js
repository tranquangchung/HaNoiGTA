// Đường Bưởi — trục thương mại dài khu vực Tây Hồ (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng phố thương mại cũ; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Bưởi',
  aliases: ['Phố Bưởi'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [4, 7], depthy: 'narrow', roof: ['flat', 'tile'],
    palette: ['#e3dac5', '#d4c39e', '#c0b19b', '#a9b9a7', '#eae3d3'],
    weathering: 0.55, balcony: 0.55, shutters: 0.5, ac: 0.65, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'văn phòng', 'cà phê', 'siêu thị'],
    signStyle: 'both',
    names: ['Quán Bún Bưởi', 'Tạp Hóa Hoa', 'Cà phê Sen Tây Hồ'],
    awning: 0.6, lanterns: 0.3, open: 0.65,
  },
  street: { wires: 0.65, parkedScooters: 0.65, stools: 0.25, vendors: 0.35, lanternsAcross: false },
  landmarks: ['Phố Nguyễn Văn Huyên chạy song song phía tây'],
  notes: 'Phố thương mại đông đúc kiểu phố mới: nhà 4-7 tầng mặt tiền hẹp liền kề, biển hiệu ngang dọc đủ màu; xe đỗ hai bên, dây điện nhiều; bán hàng vỉa hè. Điểm chụp vòng 1 (-4858,-1570): một bên là parcel trống rất rộng (artifact parcel OSM, không sửa được bằng hồ sơ), một bên dải nhà liền kề; vòng 2 dịch về phía đầu đã xây (-4770,-1215): một bên dải nhà 4-6 tầng sát lề, bên kia hành lang đường song song + khối nhà thưa ở xa. Mid trong coords.json rơi vào đoạn way rời phía nam, không dùng.',
};