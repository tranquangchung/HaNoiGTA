// Phố Liễu Giai — trục rộng qua nút Cầu vượt Nguyễn Chí Thanh (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục đô thị mới-cũ xen kẽ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Liễu Giai',
  aliases: ['Đường Liễu Giai'],
  refs: [],
  roadWidth: 20,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [6, 12], floors: [4, 8], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#d8d5cc', '#c2c8cc', '#e4e0d4', '#cbb894', '#b8c0b4'],
    weathering: 0.4, balcony: 0.55, shutters: 0.4, ac: 0.6, plants: 0.45,
  },
  shops: {
    kinds: ['văn phòng', 'cửa hàng', 'quán ăn', 'khách sạn'],
    signStyle: 'board-over-door',
    names: ['Văn phòng Công ty', 'Quán Cà Phê', 'Cửa hàng', 'Khách sạn'],
    awning: 0.3, lanterns: 0.1, open: 0.55,
  },
  street: { wires: 0.4, parkedScooters: 0.55, stools: 0.1, vendors: 0.15, trees: 0.6, lanternsAcross: false },
  landmarks: ['Gần Cầu vượt Nguyễn Chí Thanh ở giữa trục', 'Giao Phố Đào Tấn', 'Trục rộng xen block mới và nhà cũ'],
  notes: 'Trục đô thị rộng: block 4-8 tầng xen nhà ống cũ màu kem/xám, lộ 20 m lề 4.5 m, văn phòng + shop mặt đường, dây điện ít-trung bình. Round 1 (-4081,-321 hdg -0.28): nút giao rộng Liễu Giai × Nguyễn Chí Thanh, lộ xám vạch vàng, slab 6-8 tầng pastel bên phải + slab thấp bên trái, cầu vượt giữa tầm nhìn (landmark), xe máy giữa tim đường; air: nút giao lớn + mặt phẳng trắng nhạt góc dưới (nghi deck cầu vượt / artifact renderer), parcel nâu hai bên. Giữ roadWidth 20. Round 2 (-4040,-374 hdg 2.86; điểm dịch từ nút giao vì camera vòng đầu rơi lên parcel đất ven nút): dải lộ xám hẹp + đường song hành bên trái, slab 4-6 tầng pastel vàng/hồng phía trước-trái, slab lớn trắng-xanh bên phải + mặt phẳng deck cầu vượt màu nâu trên góc phải (artifact), dây điện cột gỗ bên trái; giữ nguyên số liệu.',
};