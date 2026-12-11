// Phố Phan Chu Trinh — nhóm B phố 12. Data game: cls 2, ~682 m, trục
// bắc-nam phía đông (x ≈ +304..+425, z ≈ +633..+1024), khu Pháp.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Phan Chu Trinh',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // trục dài phía đông: block 3-5 tầng dài, mặt tiền liền mạch, tường kem/nâu nhạt
    width: [5, 8], floors: [3, 5],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.5, balcony: 0.4, shutters: 0.5, ac: 0.3, plants: 0.3,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Phan Chu Trinh', 'Văn phòng Phan Chu Trinh'],
    // round 2: pt 2/3 còn mảng cửa cuốn tối ở tầng trệt → tăng open/awning nhẹ
    awning: 0.45, lanterns: 0.05, open: 0.65,
  },
  street: { wires: 0.3, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, trees: 0.85 },
  landmarks: [],
  notes: 'Trục bắc-nam phía đông khu Pháp: block 3-5 tầng mặt tiền liền mạch, lề '
    + 'cây xanh, shop tầng trệt cà phê/văn phòng, biển ngang board-over-door.',
};