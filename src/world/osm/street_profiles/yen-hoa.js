// Phố Yên Hoa — trục nhà hàng/khách sạn ven Tây Hồ nối Nghi Tàm ra hướng bắc (nhóm Đợt D, MAP_STREETS.md).
// Q21 (2026-12-11): quality pass Nghi Tàm - Yên Phụ. Streetcls 4, L ~1167 m, x[-1876,-1429] z[-3170,-2211];
// decor an-pho Yen Hoa da ship 390 items (khuong mat do sign/stool/plant/scooter/lantern) nhung CHUA co profile.
// V1: ước lượng theo đặc trưng phố ven hồ Tây; CHƯA đối chiếu ảnh thật — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Yên Hoa',
  aliases: ['Đường Yên Hoa'],
  refs: [],
  roadWidth: 9,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d8d5cc', '#b8c0b4', '#c8cdd0'],
    weathering: 0.45, balcony: 0.45, shutters: 0.45, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['nhà hàng', 'quán cà phê', 'khách sạn', 'cửa hàng'],
    signStyle: 'both',
    names: ['Nhà Hàng Ven Hồ', 'Quán Cà Phê', 'Khách sạn', 'Đặc sản'],
    awning: 0.45, lanterns: 0.3, open: 0.7,
  },
  // Q21: trees 0.45 — hàng cây hai bên trục ven hồ (treeLines min 0.35; default 0.2 không vẽ cây).
  street: { wires: 0.5, parkedScooters: 0.55, stools: 0.2, trees: 0.45, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Nối Phố Nghi Tàm ở đầu phía nam', 'Dãy nhà hàng mặt hồ/khách sạn xen nhà ở'],
  notes: 'Phố ven hồ kiểu nhà hàng - khách sạn 3-6 tầng + nhà ở xen kẽ, lộ 9 m lề 2.5 m, biển hiệu hai bên, ghế nhựa vỉa hè. Số liệu khớp decor 390 items (off+r max ~1.48 <= sidewalk+0.3). V1 ước lượng, chưa đối chiếu ảnh thật.',
};