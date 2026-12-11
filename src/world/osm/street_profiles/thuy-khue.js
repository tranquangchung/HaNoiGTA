// Đường Thụy Khuê — trục rộng phía tây (Tây Hồ/Ba Đình) cắt Đường Hoàng Hoa Thám (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục đô thị cũ-rộng; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Đường Thụy Khuê',
  aliases: ['Phố Thụy Khuê'],
  refs: [],
  roadWidth: 20,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [6, 12], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e4e0d4', '#d0c8b8', '#c8cdd0', '#e8e4da', '#b8c0b4'],
    weathering: 0.45, balcony: 0.5, shutters: 0.45, ac: 0.55, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'văn phòng', 'tiệm vàng'],
    signStyle: 'board-over-door',
    names: ['Phở Oct', 'Quán Gà', 'Văn phòng Công ty', 'Tiệm Vàng'],
    awning: 0.35, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.5, parkedScooters: 0.55, stools: 0.1, vendors: 0.15, trees: 0.5, lanternsAcross: false },
  landmarks: ['Giao Đường Hoàng Hoa Thám gần giữa trục', 'Trục rộng ven khu Tây Hồ - Ba Đình'],
  notes: 'Trục đô thị cũ rộng: nhà ống 3-7 tầng màu kem/xám nhạt + block mới, lộ 20 m lề 4.5 m, shop mặt đường trung bình, dây điện trung bình. Round 1 (-1919,-1536 hdg -1.60): lộ xám vạch trắng đứt mép; phải = dãy nhà phố 4-6 tầng shutters xanh lá + dải biển đỏ "TIỆM VÀNG" = engine ghép từ tên profile Tiệm Vàng + kệ hàng/mái hiên ✓; cột điện + dây điện, xe ôm hè ✓; trái = block pastel 4-6 tầng + dải parcel nâu; hộp xám bay = artifact renderer; nhãn minimap "Đường Thụy Khuê" + vệt nước trên minimap (hướng Hồ Tây) ✓. Round 2 (-1919,-1536 hdg 1.54, nhìn ngược lại): trái = dãy nhà phố 4-6 tầng mái hiên đỏ/xanh + kệ hàng + biển, phải = block pastel mint/xám 4-6 tầng; dải parcel nâu rộng bên phải = superblock; ảnh air thấy công viên xanh xếp hàng cây ở rìa khối (phía tây, hướng Hồ Tây); nhãn minimap "Đường Thụy Khuê" ✓.',
};