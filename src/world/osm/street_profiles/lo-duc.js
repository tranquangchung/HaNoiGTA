// Phố Lò Đúc — trục dân cư đông đúc quận Hai Bà Trưng (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu dân cư cũ-đông đúc; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Lò Đúc',
  aliases: ['Đường Lò Đúc'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d8d5cc', '#c2a88f', '#b8c0b4'],
    weathering: 0.55, balcony: 0.5, shutters: 0.55, ac: 0.5, plants: 0.5,
  },
  shops: {
    kinds: ['quán ăn', 'cửa hàng', 'tiệm đồng hồ', 'văn phòng'],
    signStyle: 'both',
    names: ['Quán ăn', 'Tạp Hóa', 'Tiệm đồng hồ', 'Văn phòng'],
    awning: 0.5, lanterns: 0.2, open: 0.55,
  },
  street: { wires: 0.7, parkedScooters: 0.7, stools: 0.2, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Giao Phố Nguyễn Cao ở đoạn giữa', 'Dân cư đông dày đặc hai bên trục'],
  notes: 'Dân cư cũ đông đúc: nhà ống 3-6 tầng san sát màu kem/nút, shop hàng loạt mặt đường, dây điện dày, xe máy nhiều. Round 1 (701,1910 hdg 0.64): lộ xám hẹp tận chân trời, tam giác trắng artifact hai mép lộ, mép phải slab vàng 5-6 tầng sát camera, trung cảnh trái cụm slab 4-6 tầng pastel vàng/hồng/xanh xếp vòng cung, hai bên parcel nâu superblock rộng + dải lộ xám ngang bên trái, hộp xám bay artifact trên trời, cột đèn trung cảnh; air: trục lộ xám xuyên parcel nâu, lưới lộ xám cong quanh parcel, cụm slab 4-6 tầng mái ngói pastel (cụm L lớn góc trái + slab đơn giữa + cụm trên xa). Giữ roadWidth 16 floors 3-6. Round 2 (701,1910 hdg -2.50, cùng điểm vòng 1 nhìn ngược): bên trái dãy slab 4-6 tầng pastel vàng/trắng sát camera, bên phải dãy slab kem dài 4-6 tầng cửa chớp nâu/xanh kéo theo trục, trung cảnh cụm slab 4-6 tầng pastel + slab trắng cửa xanh, hai bên parcel nâu + tam giác trắng artifact mép lộ, lộ xám tận chân trời + cột đèn; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};