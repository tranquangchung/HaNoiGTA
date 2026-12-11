// Phố An Dương — phố cũ khu Tây Hồ (truyền thuyết An Dương Vương), nhiều đoạn rời (nhóm Đợt D, MAP_STREETS.md).
// Q21 (2026-12-11): quality pass Nghi Tàm - Yên Phụ. Streets.json có 4 ways cùng tên (cls4 L~189,
// cls3 L~75, cls3 L~74, cls3 L~600 = ~940 m); decor an-duong da ship 390 items (~63 seg gop) CHUA co profile.
// V1: ước lượng theo đặc trưng phố dân cư cũ; CHƯA đối chiếu ảnh thật — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố An Dương',
  aliases: ['Đường An Dương'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4, 8], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#ddd0b8', '#c9b696', '#d6d3c9', '#b2bcae', '#c5cad0'],
    weathering: 0.55, balcony: 0.45, shutters: 0.5, ac: 0.45, plants: 0.55,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm sửa xe', 'quán cà phê'],
    signStyle: 'both',
    names: ['Quán Ăn', 'Cửa hàng', 'Tiệm Sửa Xe', 'Cà Phê'],
    awning: 0.4, lanterns: 0.2, open: 0.6,
  },
  // Q21: trees 0.4 — rặng cây hai bên phố cũ (treeLines min 0.35; default 0.2 không vẽ cây).
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.2, trees: 0.4, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Đoạn dài nhất (~600 m) là trục chính; các đoạn ngắn còn lại nối tiếp'],
  notes: 'Phố cũ nhiều đoạn: nhà ống 3-6 tầng màu đất/xám cũ, shop nhỏ + tiệm sửa xe mặt đường, lộ 12 m lề 3 m, dây điện dày. Số liệu khớp decor 390 items (off+r max ~1.39 <= sidewalk+0.3). V1 ước lượng, chưa đối chiếu ảnh thật.',
};