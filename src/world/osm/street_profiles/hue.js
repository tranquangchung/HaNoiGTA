// Phố Huế — trục đại lộ nối Long Biên với nội thành (FAST F30, BACKLOG).
// V1: ước lượng theo đặc trưng đại lộ đô thị (tham chiếu kim-ma.js cùng format) + dữ liệu OSM
// (Phố Huế ~1.1 km + Ngõ Huế trùng tên, 2 đường ~85 seg ở bước 15 m); CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Huế',
  aliases: ['Đường Huế'],
  refs: [],
  roadWidth: 24,
  sidewalk: 6,
  oneway: false,
  house: {
    width: [7, 14], floors: [4, 9], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#d8d5cc', '#c2c8cc', '#e4e0d4', '#cbb894', '#b8c0b4'],
    weathering: 0.35, balcony: 0.6, shutters: 0.4, ac: 0.65, plants: 0.5,
  },
  shops: {
    kinds: ['khách sạn', 'văn phòng', 'nhà hàng', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Khách sạn', 'Văn phòng Công ty', 'Nhà hàng', 'Cửa hàng'],
    awning: 0.3, lanterns: 0.1, open: 0.6,
  },
  street: { wires: 0.3, parkedScooters: 0.45, stools: 0.05, trees: 0.5, vendors: 0.1, lanternsAcross: false },
  notes: 'Đại lộ đô thị: block 4-9 tầng xen mặt tiền lớn, lộ 24 m lề 6 m có hàng cây, khách sạn/văn phòng/nhà hàng, dây điện ít.',
};