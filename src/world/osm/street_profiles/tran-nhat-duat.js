// Đường Trần Nhật Duật — đại lộ trục phía đông, gần Ô Quan Chưởng (nhóm C, profiles.js).
// V1: ước lượng theo đặc trưng đại lộ ven sông mới; CHƯA đối chiếu ảnh thật
// (Wikimedia chặn trên box này) — chờ ảnh Commons để chỉnh số liệu.
export default {
  name: 'Đường Trần Nhật Duật',
  aliases: [],
  refs: [],
  roadWidth: 16,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [7, 13], floors: [3, 7], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#e8e1cf', '#d7c8a5', '#c5b9a3', '#b0bfae', '#efe9db'],
    weathering: 0.4, balcony: 0.65, shutters: 0.4, ac: 0.65, plants: 0.35,
  },
  shops: {
    kinds: ['nhà hàng', 'khách sạn', 'cà phê', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Nhà hàng Sông Hồng', 'Cà phê Bến Sông', 'Khách sạn Hà Nội'],
    awning: 0.3, lanterns: 0.15, open: 0.45,
  },
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.1, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Phố Ô Quan Chưởng giao ở đầu phía bắc', 'Phố Tạ Hiện ở phía tây'],
  notes: 'Đại lộ mới: nhà 3-7 tầng xen biệt thự, hành lang cây xanh giữa đường; quán cà phê - nhà hàng; đường thoáng, xe hơi nhiều. Mặt cắt trong game (mid đoạn 172 m, (220,-716)): đại lộ nhiều làn + dải cây xanh giữa, hai bên là parcel trống rất rộng (artifact OSM), chỉ rìa đông nam có dải nhà; không thấy sông Hồng từ điểm này — bỏ landmark sông trong V1. PH37 (hint "dyke road, bus, ceramic mosaic"): ghi nhận hint như danh tính đại lộ — 7 bus stop + ghế đá, 20 panel gốm mosaic tại stop/lối crossing, planting dày hai lề, biển nhà hàng/khách sạn thưa; không prop sông/bến (không thấy sông — field note ở trên). decor 121 mục; mix md_tube 0.54 + fr_villa 0.24 + gv 0.22.',
};