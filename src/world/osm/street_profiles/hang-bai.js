// Phố Hàng Bài — nhóm B phố 11. Data game: cls 2, ~648 m, trục bắc-nam
// phía đông trung tâm (x ≈ -30..+48, z ≈ +492..+873), khu Pháp.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Hàng Bài',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // trục vừa: block 3-5 tầng dài xen villa sân trước, tường kem/xám ngả
    width: [5, 7.5], floors: [3, 5],
    palette: ['#efe4c8', '#e0d2ae', '#d3cdb8', '#c9cfc0'],
    weathering: 0.5, balcony: 0.45, shutters: 0.5, ac: 0.3, plants: 0.35,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Hàng Bài', 'Văn phòng Hàng Bài'],
    // round 2: pt 1 phải tầng trệt còn cửa cuốn tối → tăng open/awning nhẹ
    awning: 0.45, lanterns: 0.05, open: 0.65,
  },
  street: { wires: 0.3, parkedScooters: 0.55, stools: 0.2, vendors: 0.2, trees: 0.8 },
  landmarks: [],
  notes: 'Trục bắc-nam khu Pháp: block 3-5 tầng xen villa sân trước, lề cây, shop '
    + 'tầng trệt vừa phải, biển ngang board-over-door, ít dây điện.',
};