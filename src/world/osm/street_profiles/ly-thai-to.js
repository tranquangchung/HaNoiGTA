// Phố Lý Thái Tổ — nhóm B phố 5. Data game: cls 3, ~457 m, trục bắc-
// nam lệch đông hồ Gươm (x ≈ +242..+328, z ≈ -206..+54). Ảnh thật: KHÔNG tải
// được từ máy này (egress block) — hồ sơ theo đặc trưng khu Pháp + vị trí trong
// game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Lý Thái Tổ',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // trục lớn khu Pháp: block 3-5 tầng dài, thưa hơn phố nhỏ
    width: [5.5, 8], floors: [3, 5],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.5, balcony: 0.4, shutters: 0.5, ac: 0.3, plants: 0.3,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Lý Thái Tổ', 'Văn phòng Lý Thái Tổ'],
    awning: 0.35, lanterns: 0.05, open: 0.5,
  },
  street: { wires: 0.35, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, trees: 0.9 },
  landmarks: ['Trục nối góc hồ Gươm với phía bắc khu Pháp'],
  notes: 'Trục lớn khu Pháp: lộ rộng + lề cây đôi, block 3-5 tầng dài xen villa, '
    + 'xe máy đỗ lề nhiều, biển hiệu trung bình; không dây điện chằng chịt.',
};