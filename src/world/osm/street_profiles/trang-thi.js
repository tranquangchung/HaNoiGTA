// Phố Tràng Thi — street profile, WAVE 9 PH17 (fp6).
// Nhóm đường hồ Gươm phía nam/đông-ngang: đoạn từ góc Hàng Khay chạy dài
// (~830 m trong game). Đặc trưng khu Pháp: mặt tiền colonial 2-3 tầng màu
// kem/ochre, cửa sổ có shutter, lề rộng trồng cây, cơ quan + nhà sách + quán
// cà phê bàn ghế lề đường. Ảnh thật: KHÔNG tải được từ máy này (egress block,
// xem REF_NOTES) — hồ sơ theo đặc trưng khu Pháp + tri thức street; đối chiếu
// landmark K20 (thư viện quốc gia đầu phố) đã đặt trong game.
export default {
  name: 'Phố Tràng Thi',
  aliases: [],
  refs: [],
  district: 'french',
  roadWidth: 7.5, sidewalk: 2,
  oneway: false,
  house: {
    width: [6, 10], floors: [2, 3],
    // mặt tiền colonial rộng: villa kem ochre + block ngả xám xanh, ít phong hóa
    palette: ['#efe4c8', '#e6d5ae', '#d8d2bc', '#c9cfc0'],
    weathering: 0.45, balcony: 0.4, shutters: 0.7, ac: 0.2, plants: 0.3,
  },
  shops: {
    // cơ quan/văn phòng + nhà sách + cà phê lề đường; biển gỗ treo trên đầu cửa
    kinds: ['cà phê', 'văn phòng', 'sách', 'bưu điện'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Tràng Thi', 'Nhà Sách', 'Văn Phòng', 'Quán Trà Đá'],
    awning: 0.35, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.3, parkedScooters: 0.35, stools: 0.15,
    trees: 0.85, vendors: 0.05, lanternsAcross: false },
  landmarks: ['Thư viện Quốc gia ở đầu phố'],
  notes: 'Phố colonial mặt tiền rộng: villa 2-3 tầng có shutter + ban công, lề cây xanh '
    + 'rợp, quán cà phê bàn ghế đặt lề, văn phòng + nhà sách; quiet, không dây điện chằng chịt.',
};