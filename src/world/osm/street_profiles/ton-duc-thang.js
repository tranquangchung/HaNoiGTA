// Phố Tôn Đức Thắng — trục yên tĩnh giao Phố Nguyễn Thái Học - Chu Văn An ở đầu đông (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu cơ quan/dân cư Ba Đình; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Tôn Đức Thắng',
  aliases: ['Đường Tôn Đức Thắng'],
  refs: [],
  roadWidth: 14,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [6, 11], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#d9d4c8', '#cfd6d9', '#cbb894', '#b8c0b4'],
    weathering: 0.45, balcony: 0.55, shutters: 0.5, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'quán ăn'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Quán Phở', 'Cửa hàng'],
    awning: 0.35, lanterns: 0.1, open: 0.5,
  },
  street: { wires: 0.5, parkedScooters: 0.55, stools: 0.1, vendors: 0.15, lanternsAcross: false },
  landmarks: [
    'Giao Phố Nguyễn Thái Học - Phố Chu Văn An ở đầu phía đông',
    'Đoạn giữa yên tĩnh, nhiều ngõ nhỏ hai bên',
  ],
  notes: 'Trục cơ quan/dân cư: nhà cũ 3-6 tầng xen block, lề cây xanh, shop thưa, dây điện trung bình. Round 1 (-2049,446 hdg -0.41): đoạn phát triển — bên trái dãy nhà phố 4-5 tầng mái hiên sọc đỏ/xanh + biển dọc "VÀNG BẠC" + giàn phơi, bên phải slab 4-6 tầng pastel hồng/xanh + kho trắng lớn biển "NHÀ THỢ HÀNG B…" (landmark), lộ xám rộng dải đất nâu giữa tim, lề đất phải, cột đèn; air: cụm slab mái ngói 4-6 tầng + lưới lộ xuyên parcel nâu, mặt phẳng hồng nhạt không texture bên phải (artifact). Giữ roadWidth 14 floors 3-6. Round 2 (-2050,447 hdg 2.73, cùng điểm nhìn ngược): dãy slab 5-6 tầng pastel vàng/xanh/hồng nhìn từ phía đối diện bên trái, dải đất nâu giữa tim lộ kéo dài, cụm slab 4-6 tầng mái hiên đỏ/xanh + đèn giao thông trung tâm, parcel nâu bên phải + slab trắng chân trời, hộp xám bay artifact góc trên; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};