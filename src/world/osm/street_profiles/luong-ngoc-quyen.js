// Phố Lương Ngọc Quyến — phố nhỏ khu Hoàn Kiếm, OSM trong map ghi "Quyến" (FAST F08, BACKLOG).
// V1: ước lượng theo đặc trưng phố cũ quanh Lương Văn Can (profile cùng khu) + dữ liệu OSM
// (dài ~350 m, 1 đường); CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Lương Ngọc Quyến',
  aliases: ['Đường Lương Ngọc Quyến', 'Phố Lương Ngọc Quyên'],
  refs: [],
  district: 'oq',
  roadWidth: 7,
  sidewalk: 0.8,
  oneway: false,
  house: {
    width: [3.6, 5.2], floors: [3, 5], depthy: 'deep', roof: ['tile', 'flat-tank'],
    palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'],
    weathering: 0.55, balcony: 0.16, shutters: 0.5, ac: 0.2, plants: 0.2,
  },
  shops: {
    kinds: ['cà phê', 'tiệm vàng', 'quần áo', 'văn phòng phẩm'],
    signStyle: 'both',
    names: ['Cà Phê', 'Tiệm Vàng', 'Quần Áo', 'Văn Phòng Phẩm'],
    awning: 0.85, lanterns: 0.15, open: 0.6,
  },
  street: { wires: 0.9, parkedScooters: 0.5, stools: 0.2, trees: 0.05, vendors: 0.1, lanternsAcross: false },
  notes: 'Phố nhỏ khu Hoàn Kiếm: nhà ống 3-5 tầng liền kề, mặt tiền shop dày biển hiệu + mái hiên, dây điện khá dày, ít cây.',
};