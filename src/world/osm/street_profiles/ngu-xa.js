// Phố Ngũ Xã — trục ven bắc Hồ Tây (khu Trúc Bạch, nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố ven hồ - biệt thự/quán sáng; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Ngũ Xã',
  aliases: ['Đường Ngũ Xã'],
  refs: [],
  roadWidth: 14,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [4, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d8d5cc', '#cfd4d0', '#e0d6c0', '#b8c0b4'],
    weathering: 0.45, balcony: 0.55, shutters: 0.45, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['quán cà phê', 'nhà hàng', 'khách sạn', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Quán Cà Phê', 'Nhà Hàng', 'Khách sạn', 'Cửa hàng'],
    awning: 0.4, lanterns: 0.25, open: 0.6,
  },
  street: { wires: 0.45, parkedScooters: 0.55, stools: 0.15, vendors: 0.2, lanternsAcross: false },
  landmarks: [
    'Giao Phố Trần Tế Xương - Phố Lạc Chính ở giữa trục',
    'Gần Phố Trúc Bạch - Phố Mạc Đĩnh Chi',
    'Ven Hồ Tây (phía bắc bán đảo Trúc Bạch)',
  ],
  notes: 'Ven hồ Trúc Bạch: nhà ống shop house 4-6 tầng màu sáng xen quán ăn-cửa hàng mặt phố, lộ 14 m lề 4 m, dây điện khá dày. Round 1 (-1105,-1915 hdg -1.28, probe snap lệch ~30 so điểm yêu cầu): corridor phố bị mặt nước teal của hồ Trúc Bạch phủ trúng (artifact engine — lộ thật nằm dưới mặt nước), hai bên slab shop house 4-6 tầng pastel bám sát lộ hẹp, biển "CỬA HÀNG"/"QUẦN ÁO PHỐ"/"TẠP HÓA" + mui đỏ/vàng + sạp hàng ven lộ, dây điện chằng chịt ngang street, nhãn minimap "Phố Ngũ Xã" + hồ trên minimap; air: dải teal hồ cắt chéo xuyên cụm slab dày, lưới lộ xám + parcel nâu bên trái, toast HUD mẹo điều khiển. Nâng floors 3-6 → 4-6 (dãy shop house 4-6 tầng, không thấy nhà 3 tầng), giữ roadWidth 14. Round 2 (POS snap -1108,-1901 hdg 1.86 — snap kéo điểm yêu cầu về cùng node mép corridor như vòng 1, không nhìn ngược dọc corridor được: 2 lần thử nxa2/nxa3 thất bại, eye close-up mặt đứng): dãy shop house 4-5 tầng kem/xanh lá cửa chớp xanh lá/nâu + ban công + biển "KARAOKE" + mui vàng + dải cửa chớp tầng thương mại sát mặt đất, tiền cảnh đất nâu + xe máy đậu, mảng nước teal + cờ đỏ mép trái, dây điện ngang view; air cùng điểm snap: cụm slab dày 4-7 tầng pastel mái ngói nâu, mặt nước teal hồ xuyên giữa các block, mảng xanh nhạt bên trái, lưới lộ xám + parcel nâu bên trái, toast HUD. Giữ nguyên số liệu.',
};