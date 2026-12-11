// Phố Nhà Thờ — nhóm B phố 10. Data game: cls 4, ~113 m, đoạn ngắn
// tây hồ (x ≈ -221..-285, z ≈ -36..-16), khu Pháp yên tĩnh, tên phố = "phố nhà thờ".
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Nhà Thờ',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // phố ngắn siêu nhỏ: villa 2-3 tầng xen block 2-3 tầng, tường kem ngả hồng
    width: [4, 6.5], floors: [2, 3],
    palette: ['#efe4c8', '#e0d2ae', '#e6d6c0', '#c9cfc0'],
    weathering: 0.5, balcony: 0.4, shutters: 0.6, ac: 0.2, plants: 0.4,
  },
  shops: {
    kinds: ['cà phê', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Nhà Thờ'],
    // round 2: pt 1/3 tầng trệt còn cửa cuốn tối liên tục → tăng open/awning nhẹ
    awning: 0.35, lanterns: 0.05, open: 0.55,
  },
  street: { wires: 0.25, parkedScooters: 0.35, stools: 0.1, vendors: 0.08, trees: 0.7 },
  landmarks: ['Gần Nhà thờ Lớn (địa danh osm_landmarks)'],
  notes: 'Phố ngắn khu Pháp yên tĩnh: villa 2-3 tầng, lề cây nhỏ, shop rất thưa, '
    + 'biển ngang board-over-door, ít dây điện.',
};