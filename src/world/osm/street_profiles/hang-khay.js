// Phố Hàng Khay — nhóm B phố 3. Data game: cls 2, ~171 m, chạy đông-tây
// (x ≈ +45..-53, z ≈ +326..356), phía nam hồ Gươm trong khu Pháp. Ảnh thật:
// KHÔNG tải được từ máy này (egress block, xem REF_NOTES_streetB.md) — hồ sơ theo
// đặc trưng khu Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Hàng Khay',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    width: [5, 7.5], floors: [3, 4],
    // phố ngắn cư trú/ngoại giao: villa kem ochre + block cư trú ngả xám xanh
    palette: ['#efe4c8', '#e0d2ae', '#d3cdb8', '#c9cfc0'],
    weathering: 0.5, balcony: 0.5, shutters: 0.6, ac: 0.25, plants: 0.4,
  },
  shops: {
    // ngắn và quiet: cà phê + văn phòng nhỏ, ít biển
    kinds: ['cà phê', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Hàng Khay', 'Tiệm sách Hàng Khay'],
    // round 2: pt 3 tầng trệt có gian hàng nhưng thiếu biển/mái → tăng open+awning
    awning: 0.35, lanterns: 0.05, open: 0.5,
  },
  street: { wires: 0.3, parkedScooters: 0.4, stools: 0.1, vendors: 0.08, trees: 0.7 },
  landmarks: ['Chùa Hàng Khay ở đầu đông phố'],
  notes: 'Phố ngắn khu Pháp: lề cây xanh, villa 3-4 tầng có ban công + sân trước, '
    + 'xe máy đỗ lề, quiet hơn bờ hồ; không dây điện chằng chịt.',
};