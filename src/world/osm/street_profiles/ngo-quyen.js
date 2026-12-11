// Phố Ngô Quyền — nhóm B phố 6. Data game: cls 3, ~962 m, trục dài
// đông-bắc → tây-nam (x ≈ +306..+135, z ≈ +331..+883), xuyên khu Pháp phía đông.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Ngô Quyền',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // đại lộ khu Pháp dài: block 3-5 tầng dài xen villa có sân
    width: [5.5, 8], floors: [3, 5],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.5, balcony: 0.4, shutters: 0.5, ac: 0.3, plants: 0.3,
  },
  shops: {
    kinds: ['cà phê', 'quần áo', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Ngô Quyền', 'Tiệm sách Ngô Quyền'],
    // round 2: tầng trệt đọc toàn cửa cuốn tối (họ "tường chết") → tăng open/awning
    awning: 0.45, lanterns: 0.05, open: 0.7,
  },
  street: { wires: 0.35, parkedScooters: 0.6, stools: 0.2, vendors: 0.25, trees: 0.9 },
  landmarks: ['Chợ Ngô Quyền ở đầu bắc phố'],
  notes: 'Đại lộ khu Pháp dài: lộ rộng + lề cây đôi, block 3-5 tầng xen villa sân '
    + 'trước, xe máy đỗ lề, biển hiệu trung bình; không dây điện chằng chịt.',
};