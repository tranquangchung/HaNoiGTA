// Phố Trần Phú — đại lộ khu phố Pháp, gần hồ Gươm (nhóm C, profiles.js).
// V2 (Q06 wave 6): thay tên shop placeholder sai khu (Nhà Thờ Lớn không ở Trần
// Phú; Cà phê Láng sai district) bằng tên trung tính đúng tuyến. Chưa đối chiếu ảnh.
export default {
  name: 'Phố Trần Phú',
  aliases: [],
  refs: [],
  roadWidth: 15,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [6, 12], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#efe8d8', '#e0d3b4', '#cfc0a8', '#b9c6bb', '#f0ebe0'],
    weathering: 0.4, balcony: 0.7, shutters: 0.65, ac: 0.55, plants: 0.45,
  },
  shops: {
    kinds: ['khách sạn', 'quán cà phê', 'văn phòng', 'nhà hàng'],
    signStyle: 'board-over-door',
    names: ['Khách sạn Hà Nội', 'Nhà hàng Sen', 'Văn phòng Quốc tế'],
    awning: 0.5, lanterns: 0.15, open: 0.6,
  },
  street: { wires: 0.35, parkedScooters: 0.45, stools: 0.05, vendors: 0.05, trees: 0.9, lanternsAcross: false },
  landmarks: ['Cột cờ Hà Nội ở phía bắc', 'Hồ Gươm ở phía đông nam'],
  notes: 'Đại lộ khu Pháp: biệt thự/villa tường rào thấp, cửa sổ có lan can, hàng cây xanh; khách sạn - quán cà phê - văn phòng xen lẫn, phong cách cũ sang trọng. Đoạn giữa đường xem eye-level cho mặt tầng một sạch, không mái hiên/biển hiệu (tùy dữ liệu parcel OSM, không phải lỗi profile).',
};