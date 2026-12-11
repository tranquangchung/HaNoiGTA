// Phố Giang Văn Minh — trục bắc-nam nối Giảng Võ (Q09, khu Kim Mã - Giảng Võ).
// Số liệu ước lượng theo cls OSM + đặc trưng khu outer; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này) — chờ vòng ảnh chỉnh số liệu.
export default {
  name: 'Phố Giang Văn Minh',
  aliases: ['Đường Giang Văn Minh'],
  refs: [],
  roadWidth: 16,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e8e6df', '#dfe3e6', '#d0ccc2', '#c9d2d8', '#b8c4cc'],
    weathering: 0.4, balcony: 0.5, shutters: 0.3, ac: 0.6, plants: 0.45,
  },
  shops: {
    kinds: ['văn phòng công ty', 'khách sạn', 'nhà hàng', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Văn phòng', 'Khách sạn', 'Nhà hàng', 'Cửa hàng'],
    awning: 0.3, lanterns: 0.1, open: 0.6,
  },
  street: { wires: 0.45, parkedScooters: 0.5, stools: 0.05, trees: 0.5, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Nam cuối nối Phố Giảng Võ', 'Trục Ba Đình: xen block mới và nhà cũ'],
  notes: 'OSM: cls 1-3, ~616 m bắc-nam tại x[-2655,-2613], đầu nam chạm đầu tây Giảng Võ (x[-2613,-2339] z[-370,-85]). Trục đường phụ hành lang Kim Mã-Giảng Võ: 141 sign/325 item = dày biển commercial, văn phòng + khách sạn nhỏ xen nhà ở; cây xanh 0.5 theo trục. Lộ 16 m lề 3.5 m — rộng hơn default outer 7 m, decor cũ off <=1.13 vẫn hợp lệ.',
};