// Đường Thanh Niên — phố dân cư khu vực ven Hồ Tây (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng phố dân cư; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Thanh Niên',
  aliases: [],
  refs: [],
  roadWidth: 9,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [4, 8], floors: [2, 5], depthy: 'medium', roof: ['tile', 'flat-tank'],
    palette: ['#d8d2c4', '#c9c2b2', '#bfc9c4', '#d3d8da', '#e2dbc8'],
    weathering: 0.5, balcony: 0.5, shutters: 0.65, ac: 0.55, plants: 0.5,
  },
  shops: {
    kinds: ['cơm bình dân', 'quán nước', 'tiệm vàng', 'shop quần áo'],
    signStyle: 'board-over-door',
    names: ['Cơm Bình Dân 37', 'Quán Nước Bà Lan', 'Tiệm Vàng Thanh Niên'],
    awning: 0.5, lanterns: 0.1, open: 0.55,
  },
  street: { wires: 0.7, parkedScooters: 0.8, stools: 0.15, vendors: 0.15, trees: 0.8, lanternsAcross: false },
  landmarks: ['Khu dân cư đông — chợ nhỏ, quán ăn đường phố'],
  notes: 'Phố dân cư cũ mới xen kẽ: nhà 2-5 tầng, mặt tiền hẹp, dây điện chằng chịt, xe máy đỗ lề dày; nhiều quán ăn và shop nhỏ, ít cao ốc. Đoạn gần hồ (f=0.3 trên polyline OSM): một bên là mặt hồ + hàng cây do engine đặt, một bên nhà phố thương mại 4-5 tầng; điểm giữa polyline (mid trong coords.json) nằm đoạn ven hồ trống, không đại diện — chụp ở f=0.3.',
};