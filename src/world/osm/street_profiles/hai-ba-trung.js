// Phố Hai Bà Trưng — nhóm B phố 7. Data game: cls 2, ~1642 m, trục dài
// đông-tây (x ≈ +114..-827, z ≈ +234..+525), xuyên khu Pháp phía nam-hồ.
// Ảnh thật: KHÔNG tải được từ máy này (egress block) — hồ sơ theo đặc trưng khu
// Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Hai Bà Trưng',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    // đại lộ khu Pháp: villa 2-4 tầng có sân + block 3-4 tầng dài, tường kem/xám
    width: [5, 8], floors: [2, 4],
    palette: ['#efe4c8', '#e0d2ae', '#d3cdb8', '#c9cfc0'],
    weathering: 0.5, balcony: 0.45, shutters: 0.55, ac: 0.25, plants: 0.4,
  },
  shops: {
    kinds: ['cà phê', 'văn phòng', 'quần áo'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Hai Bà Trưng', 'Văn phòng Hai Bà Trưng'],
    // round 2: pt 1/3 tầng trệt còn nhiều cửa cuốn tối → tăng open/awning nhẹ
    awning: 0.4, lanterns: 0.05, open: 0.65,
  },
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.15, vendors: 0.15, trees: 0.85 },
  landmarks: [],
  notes: 'Đại lộ khu Pháp đông-tây: villa sân trước xen block 3-4 tầng, lề cây to, '
    + 'tầng trệt shop thưa, yên tĩnh, biển ngang board-over-door, ít dây điện.',
};