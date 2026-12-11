// Phố Vũ Miên — đoạn ngắn khu dân cư Tây Hồ nối trục Yên Phụ/Nghi Tàm (nhóm Đợt D, MAP_STREETS.md).
// Q21 (2026-12-11): quality pass Nghi Tàm - Yên Phụ. Streetcls 4, L ~796 m, x[-1958,-1724] z[-2875,-2634];
// decor Yen Hoa/Vu Mien da ship 390 items nhung CHUA co profile.
// V1: ước lượng theo đặc trưng phố dân cư cũ Tây Hồ; CHƯA đối chiếu ảnh thật — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Vũ Miên',
  aliases: ['Đường Vũ Miên'],
  refs: [],
  roadWidth: 9,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#ddd2bc', '#c8b898', '#d5d2c8', '#b4bcb0', '#c4c9cc'],
    weathering: 0.5, balcony: 0.5, shutters: 0.5, ac: 0.45, plants: 0.55,
  },
  shops: {
    kinds: ['cửa hàng', 'quán phở', 'tiệm nước', 'quán ăn'],
    signStyle: 'board-over-door',
    names: ['Quán Phở', 'Cửa hàng', 'Tiệm Nước', 'Quán Ăn'],
    awning: 0.35, lanterns: 0.15, open: 0.55,
  },
  // Q21: trees 0.35 — rặng cây thưa hai bên (đúng ngưỡng treeLines min 0.35; default 0.2 không vẽ cây).
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.2, trees: 0.35, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Nối trục Yên Phụ ở phía đông', 'Dân cư yên tĩnh, ít xe qua lại'],
  notes: 'Phố dân cư: nhà ống 3-6 tầng màu kem/xám, lộ 9 m lề 2.5 m, shop nhỏ mặt đường, dây điện dày. Số liệu khớp decor 390 items (off+r max ~1.49 <= sidewalk+0.3). V1 ước lượng, chưa đối chiếu ảnh thật.',
};