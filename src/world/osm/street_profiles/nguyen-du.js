// Phố Nguyễn Du — trục mới rộng nối Phố Huế - Lê Duẩn, quận Hai Bà Trưng (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục đô thị mới; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Nguyễn Du',
  aliases: ['Đường Nguyễn Du'],
  refs: [],
  roadWidth: 22,
  sidewalk: 5,
  oneway: false,
  house: {
    width: [9, 17], floors: [5, 12], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#d8d5cc', '#c2c8cc', '#e4e0d4', '#aab4b8', '#cfd4d0'],
    weathering: 0.3, balcony: 0.7, shutters: 0.3, ac: 0.7, plants: 0.35,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'quán ăn', 'khách sạn'],
    signStyle: 'board-over-door',
    names: ['Quán Bún Chả', 'Phòng Khám Đa Khoa', 'Văn phòng Công ty'],
    awning: 0.3, lanterns: 0.1, open: 0.55,
  },
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.05, vendors: 0.1, trees: 0.8, lanternsAcross: false },
  landmarks: ['Giao Phố Huế ở đầu phía đông', 'Giao Phố Nguyễn Gia Thiều gần giữa trục', 'Giao Lê Duẩn ở đầu phía tây'],
  notes: 'Trục đô thị mới: căn hộ/văn phòng 5-12 tầng, lộ rộng 22 m có lề 5 m, dây điện ít, shop mặt đường trung bình. Round 1 (-628,1046 hdg -1.79): phải = dãy block pastel 5-6 tầng mái flat, shutters xanh, ban công, tầng trệt cửa cuốn tối ("tường chết" lặp lại nhóm B); trái = parcel OSM trống nâu dài hàng trăm m + mặt nước teal đường chân trời = gap worldgen + mesh hồ, không phải hồ sơ; lộ xám rộng vạch trắng, dây điện ít khớp hồ sơ; nhãn minimap "Phố Nguyễn Du" ✓. Round 2 (-628,1046 hdg 1.35, nhìn về Phố Huế): lộ xám vạch trắng chạy thẳng tầm mắt; trái = dãy block pastel 4-7 tầng shutters xanh + ban công khớp hồ sơ, lề hẹp; phải = parcel nâu trống + mặt nước teal = Hồ Thiền Quang theo nhãn minimap (mesh hồ của data OSM, không phải hồ sơ); nhãn minimap "Phố Nguyễn Du" + attribution OSM ✓. Bài học: chuỗi note chứa nháy đơn bên trong string một nháy làm vỡ syntax profile → osm_city import chết → rơi về default city (cỏ trống); mọi note phải nháy kép bên trong.',
};