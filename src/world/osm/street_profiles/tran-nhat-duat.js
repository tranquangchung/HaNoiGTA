// Đường Trần Nhật Duật — đại lộ trục phía đông, gần Ô Quan Chưởng (nhóm C, profiles.js).
// V2 (GY24, 12/12): đã đối chiếu ảnh thật stock/anh_goc/GE/ (03, 04, 016, 078, 091)
// + RA/17-19 (qua MO_TA) — phiếu chi tiết trong claim dir GY24/PHIEU_GY24.md.
// FINDING GY24: dữ liệu game đặt street cách ring sông 370-483 m và cầu Long Biên
// không băng qua ring nước nào (đo bằng probe tile/nav) — "ven sông + nhìn cầu"
// không đặt được đúng toạ độ; đã báo điều phối. Số liệu dưới đây theo phiếu ảnh.
export default {
  name: 'Đường Trần Nhật Duật',
  aliases: [],
  refs: [],
  roadWidth: 16,
  sidewalk: 4.5,
  oneway: false,
  house: {
    width: [3, 5], floors: [3, 5], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#e3d8c8', '#f5deb3', '#f5f5dc', '#e0e5ec', '#a9a9a9'],
    weathering: 0.55, balcony: 0.65, shutters: 0.4, ac: 0.65, plants: 0.35,
  },
  shops: {
    kinds: ['nhà hàng', 'khách sạn', 'cà phê', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Nhà hàng Sông Hồng', 'Cà phê Bến Sông', 'Khách sạn Hà Nội'],
    awning: 0.3, lanterns: 0.15, open: 0.45,
  },
  // GY24: wires 0.3 -> 0.65 theo ảnh "hàng trăm dây chằng chịt trên cao" (RA17-19, GE078/091);
  // cột + dây merge vertex-colour nên tăng mật độ không thêm draw call.
  street: { wires: 0.65, parkedScooters: 0.5, stools: 0.1, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Phố Ô Quan Chưởng giao ở đầu phía bắc', 'Phố Tạ Hiện ở phía tây'],
  notes: 'Đại lộ mới: nhà 3-7 tầng xen biệt thự, hành lang cây xanh giữa đường; quán cà phê - nhà hàng; đường thoáng, xe hơi nhiều. Mặt cắt trong game (mid đoạn 172 m, (220,-716)): đại lộ nhiều làn + dải cây xanh giữa, hai bên là parcel trống rất rộng (artifact OSM), chỉ rìa đông nam có dải nhà; không thấy sông Hồng từ điểm này — bỏ landmark sông trong V1. PH37 (hint "dyke road, bus, ceramic mosaic"): ghi nhận hint như danh tính đại lộ — 7 bus stop + ghế đá, 20 panel gốm mosaic tại stop/lối crossing, planting dày hai lề, biển nhà hàng/khách sạn thưa; không prop sông/bến (không thấy sông — field note ở trên). decor 121 mục; mix md_tube 0.54 + fr_villa 0.24 + gv 0.22. GY24 (12/12): sửa số nhà theo ảnh thật — mặt tiền 3-5 m, 3-5 tầng, palette hex từ MO_TA GE078/RA17-19, wires 0.65; nhà trong tile góc có OSM levels vẫn dùng cao OSM (profile floors chỉ áp nhà không levels).',
};