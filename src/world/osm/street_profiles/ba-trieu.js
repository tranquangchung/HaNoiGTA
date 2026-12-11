// Phố Bà Triệu — nhóm B phố 8. Data game: cls 2, ~1951 m, trục bắc-nam
// phía tây (x ≈ -197..-352, z ≈ +688..+1838), xuyên khu Pháp về phía ngoại thành.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Bà Triệu',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // đại lộ bắc-nam: block 3-5 tầng dài xen villa sân trước, tường kem/xám ngả
    width: [5, 8], floors: [3, 5],
    palette: ['#efe4c8', '#e0d2ae', '#d3cdb8', '#c9cfc0'],
    weathering: 0.5, balcony: 0.4, shutters: 0.5, ac: 0.3, plants: 0.35,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Bà Triệu', 'Văn phòng Bà Triệu'],
    // round 2: pt 3 tầng trệt còn cửa cuốn tối liên tục → tăng open/awning nhẹ
    awning: 0.4, lanterns: 0.05, open: 0.65,
  },
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.15, vendors: 0.15, trees: 0.9 },
  landmarks: [],
  notes: 'Đại lộ bắc-nam khu Pháp: block 3-5 tầng xen villa sân trước, lề cây đôi, '
    + 'tầng trệt shop thưa yên tĩnh, biển ngang board-over-door, ít dây điện.',
};