// Đường Yên Phụ — trục ven Hồ Tây phía đông nối vào rìa bắc phố cổ (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố ven hồ (ở + mới xen kẽ); CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Đường Yên Phụ',
  aliases: ['Phố Yên Phụ'],
  refs: [],
  roadWidth: 18,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 11], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#c8cdd0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.55, shutters: 0.45, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['nhà hàng', 'quán cà phê', 'khách sạn', 'cửa hàng'],
    signStyle: 'both',
    names: ['Nhà Hàng Ven Hồ', 'Quán Cà Phê', 'Khách sạn Hồ Tây', 'Cửa hàng Lưu niệm'],
    awning: 0.4, lanterns: 0.2, open: 0.6,
  },
  // Q21 (2026-12-11): trees 0.45 — đại lộ 18 m ven Hồ Tây trước đây không có cây
  // (default 0.2 < ngưỡng treeLines 0.35); bổ sung rặng cây hai bên cho đúng đặc trưng.
  street: { wires: 0.5, parkedScooters: 0.6, stools: 0.15, vendors: 0.25, trees: 0.45, lanternsAcross: false },
  landmarks: [
    'Giao Đường Hồng Hà gần giữa trục',
    'Giao Phố Phạm Hồng Thái',
    'Chạy ven Hồ Tây (mặt hồ một bên)',
    'Chùa Trấn Quốc ở đầu phía đông sát mặt hồ (PH26)',
  ],
  notes: 'Phố ven hồ: nhà ở 3-7 tầng xen biệt thự/căn hộ mới màu sáng, lộ 18 m lề 4 m, shop mặt hồ (nhà hàng/cà phê) dày hơn dân cư thường, dây điện trung bình. Round 1 (-477,-1548 hdg 0.65): lộ rộng 18 m vạch đôi vàng giữa chạy thẳng tầm mắt; phải = dãy nhà phố 4-7 tầng liền kề biển dọc xanh/đỏ/hồng + mái hiên xanh dương + kệ hàng + biển PHỞ BÒ/NHA khớp hồ sơ shop ven hồ; cột điện + dây điện, xe ôm đậu hè ✓; trái = parcel nâu trống superblock rộng + dãy shop thấp xa = artifact engine (mặt hồ không thấy trong mesh đoạn này); nhãn minimap "Đường Yên Phụ" + attribution OSM ✓. Round 2 (-477,-1548 hdg -2.49, nhìn ngược đầu bắc): trái = dãy nhà phố pastel 4-7 tầng liền kề biển dọc + mái hiên + cờ đỏ + biển "…HÀNG VEN HỒ" = engine ghép từ tên profile Nhà Hàng Ven Hồ; xe đẩy hàng/xe ôm hè ✓; phải = parcel nâu trống superblock + skyline thấp xa; lộ 18 m vạch đôi vàng giữa ✓; nhãn minimap "Đường Yên Phụ" ✓. PH26 (WAVE 9): đây là đường kè ven hồ — phần kè/gòe hồ do engine westShore() dựng, decor phố chỉ thêm đèn lồng + biển dọc (đã quan sát thật) + xe ôm + hàng hoa đổ từ đầu tây nối Nghi Tàm; vendors 0.2->0.25.',
};