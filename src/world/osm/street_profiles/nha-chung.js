// Phố Nhà Chung — nhóm B phố 9. Data game: cls 4, ~305 m, đoạn ngắn
// tây-bắc hồ (x ≈ -221..-284, z ≈ +51..+223), khu Pháp yên tĩnh.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Nhà Chung',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // phố ngắn yên tĩnh: villa 2-4 tầng xen block 3 tầng, tường kem ngả xám
    width: [4.5, 7], floors: [2, 4],
    palette: ['#efe4c8', '#e0d2ae', '#d3cdb8', '#c9cfc0'],
    weathering: 0.5, balcony: 0.45, shutters: 0.55, ac: 0.25, plants: 0.4,
  },
  shops: {
    kinds: ['cà phê', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Nhà Chung', 'Tiệm quần áo Nhà Chung'],
    // round 2: pt 1/2 tầng trệt còn cửa cuốn tối liên tục → tăng open/awning nhẹ
    awning: 0.4, lanterns: 0.05, open: 0.6,
  },
  street: { wires: 0.3, parkedScooters: 0.4, stools: 0.1, vendors: 0.1, trees: 0.7 },
  landmarks: [],
  notes: 'Phố ngắn khu Pháp yên tĩnh: villa 2-4 tầng xen block 3 tầng, lề cây nhỏ, '
    + 'shop thưa tầng trệt, biển ngang board-over-door, ít dây điện.',
};