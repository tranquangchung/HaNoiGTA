// Phố Đội Cấn — trục dân cư đông-tây nối khu Đốc Ngữ - Kim Mã (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu dân cư cũ Ba Đình; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Đội Cấn',
  aliases: ['Đường Đội Cấn'],
  refs: [],
  roadWidth: 14,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d8d5cc', '#b8c0b4', '#c2a88f'],
    weathering: 0.5, balcony: 0.45, shutters: 0.55, ac: 0.45, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán Phở', 'Cửa hàng', 'Văn phòng'],
    awning: 0.45, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.65, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Giao Phố Đốc Ngữ ở đầu phía đông', 'Đoạn giữa yên tĩnh, chỉ ngõ nhỏ hai bên'],
  notes: 'Dân cư cũ Ba Đình: nhà ống 3-6 tầng màu kem/nút xen block thấp, lộ 14 m lề 3.5 m, shop nhỏ + tạp hóa, dây điện khá dày. Round 1 (-4246,-1003 hdg 1.61): lộ xám hẹp không vạch giữa, hai bên là dãy slab 4-6 tầng pastel (vàng/hồng/xanh nhạt) cửa chớp xanh + ban công, bám sát lộ; dải đất nâu giữa lộ và nhà hai bên; cột điện dây điện giữa tầm nhìn; tam giác trắng artifact ở mép lộ. Air: trục chéo xuyên cụm slab 4-7 tầng dày hai bên lộ, parcel nâu trống lớn xa trục, vài parc nhà mái ngói; giữ roadWidth 14 floors 3-6 (thấp nhất trong ảnh ~4 tầng nhưng dãy slab dày, khu nhà cũ thấp hơn nằm ở đoạn khác). Round 2 (-4149,-1008 hdg -1.53): ngược chiều — slab 5-6 tầng pastel hồng/kem sát mép camera bên trái, dãy slab 4-6 tầng cửa chớp xanh bên phải, dải đất nâu theo mép lộ phải, cột điện + dây điện giữa tầm nhìn, tam giác trắng artifact mép lộ; air: cụm slab 4-7 tầng mái ngói/flat dọc trục, parcel nâu trống rộng hai bên. Giữ nguyên số liệu.',
};