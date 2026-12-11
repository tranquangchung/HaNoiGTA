// Phố Kim Hoa — phố dân cư ngoại vi phía bắc bản đồ (Q09, khu Kim Mã - Giảng Võ
// về mặt hồ sơ trang trí; toạ độ OSM nằm xa về phía đông-bắc).
// Số liệu ước lượng theo cls OSM + đặc trưng khu outer; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Kim Hoa',
  aliases: ['Đường Kim Hoa'],
  refs: [],
  roadWidth: 9,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4, 7], floors: [3, 5], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e8e6df', '#d0ccc2', '#c9d2d8', '#b8c4cc', '#dfe3e6'],
    weathering: 0.5, balcony: 0.3, shutters: 0.2, ac: 0.45, plants: 0.4,
  },
  shops: {
    kinds: ['grocery', 'quán nước', 'cắt tóc'],
    signStyle: 'board-over-door',
    names: ['Grocery', 'Quán nước', 'Cắt tóc'],
    awning: 0.5, lanterns: 0.1, open: 0.5,
  },
  street: { wires: 0.8, parkedScooters: 0.55, stools: 0.25, trees: 0.35, vendors: 0.3, lanternsAcross: false },
  landmarks: [],
  notes: 'OSM: cls 4 (203 m) + cls 5 (424 m), tổng ~627 m; đoạn cls 5 vượt mép world (z > 2078) nên chỉ ~200 m phía nam hiển thị. Nhà ống 3-5 tầng mái ngói, dây điện dày 0.8, xe máy ven lề, hẻ hàng nhỏ. Decor 373 item (138 sign).',
};