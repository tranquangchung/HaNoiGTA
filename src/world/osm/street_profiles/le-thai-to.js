// Phố Lê Thái Tổ — nhóm B phố 2. Bờ TÂY hồ Gươm trong data game
// (streets.json: cls 2, ~454 m, x ≈ -162..-117, z ≈ -255..+12). Ảnh thật: KHÔNG
// tải được từ máy này (egress block, xem REF_NOTES_streetB.md) — hồ sơ theo đặc
// trưng khu Pháp + vị trí trong game; đối chiếu bằng ảnh game 2 vòng.
export default {
  name: 'Phố Lê Thái Tổ',
  refs: [],
  district: 'french',
  oneway: false,
  house: {
    width: [4.5, 7], floors: [2, 4],
    // villa ngoại giao / cư trú bờ tây: kem ngả xám, ít sơn nổi bật hơn bờ đông
    palette: ['#e9e2cf', '#dcd6c2', '#cfd4c8', '#e3d9bd'],
    weathering: 0.5, balcony: 0.45, shutters: 0.6, ac: 0.2, plants: 0.4,
  },
  shops: {
    // bờ tây quieter: ít mặt hàng loạt, chủ yếu nhà ở + văn phòng nhỏ
    kinds: ['văn phòng', 'cà phê'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê Bờ Tây', 'Tiệm sách Lê Thái Tổ'],
    // round 2: tầng trệt vòng 1 đọc quá trống (cửa cuốn nâu liên tục) → mở thêm
    awning: 0.3, lanterns: 0.05, open: 0.45,
  },
  street: { wires: 0.3, parkedScooters: 0.3, stools: 0.05, vendors: 0.05, trees: 0.8 },
  landmarks: ['Hồ Gươm ở phía đông (bờ hồ + cầu Thê Húc nhìn ngang từ đây)'],
  notes: 'Bờ tây hồ Gươm: lề rộng, villa 2-4 tầng có cổng + cây sân trước, ít biển '
    + 'hiệu, không dây điện chằng chịt; yên tĩnh hơn bờ đông (Đinh Tiên Hoàng).',
};