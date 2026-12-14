// Phố Tràng Tiền — nhóm B phố 4. Data game: cls 2, 6 đoạn tổng ~890 m,
// x ≈ +78..+780, z ≈ +366..+483 (decode streets.json 2026-12-12): đầu tây tại
// Tràng Tiền Plaza, chạy đông-bắc rồi ngang qua mặt trước Nhà hát Lớn (phía
// bắc), vòng về phía đông — phía đông nam hồ Gươm trong khu Pháp. Ảnh thật:
// KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu Pháp +
// vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Tràng Tiền',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // trục nhánh dẫn ra Trần Hưng Đạo: block 3-5 tầng cao hơn phố nhỏ
    width: [5.5, 8], floors: [3, 5],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.5, balcony: 0.45, shutters: 0.55, ac: 0.3, plants: 0.35,
  },
  shops: {
    kinds: ['cà phê', 'quần áo', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Tràng Tiền', 'Tiệm quần áo Tràng Tiền'],
    awning: 0.3, lanterns: 0.05, open: 0.45,
  },
  // round 2: lề vòng 1 thiếu sinh hoạt (không xe đỗ/ghe hàng) → tăng stools+vendors
  // KR37 (12/12): SAI-1 "cây xanh che khuất tầm nhìn công trình" — ảnh thật
  // (stock/thamkhao/trang-tien/1.jpg) mat tien Trang Tien Plaza tho, cay chi
  // o le duong; trees 0.8 -> 0.45 (sparse: scenery.js step 13 -> 19.5 m) de
  // hang cay khong che nua mat tien ma van giu le cay cua khoi Paris.
  street: { wires: 0.35, parkedScooters: 0.6, stools: 0.25, vendors: 0.3, trees: 0.45 },
  landmarks: [],
  notes: 'Trục nhánh khu Pháp: lộ rộng hơn phố nhỏ, block 3-5 tầng xen villa, '
    + 'lề cây + xe máy đỗ nhiều; biển hiệu trung bình, không dây điện chằng chịt.',
};