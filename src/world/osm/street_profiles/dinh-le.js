// Phố Đinh Lễ — street profile (WAVE 9 PH16, owner hint: bookshops).
// Game map: cls tertiary, L≈213 m, x 91..292 / z 301..375 (tile 0,0), east-west.
// roadWidth 7.5 / sidewalk 2 MATCH the tile defaults in t_0_0.json (the street
// had no profile before, so roadWidthAt returned 0 and the renderer kept the
// streets.json width) — adding the profile must not change the drawn road.
// Values kept fixed after bake (chordsOf reads roadWidth per chord).
export default {
  name: 'Phố Đinh Lễ',
  aliases: [],
  refs: [],
  district: 'french',
  roadWidth: 7.5, sidewalk: 2,
  oneway: false,
  house: {
    // phố sách khu Pháp: villa/xếp 2-4 tầng liền kề, mặt tiền hẹp cho biển sách
    width: [4.5, 7], floors: [2, 4],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.5, balcony: 0.35, shutters: 0.6, ac: 0.2, plants: 0.25,
  },
  shops: {
    kinds: ['sách', 'văn phòng phẩm'],
    signStyle: 'both',
    names: ['Nhà Sách Đinh Lễ', 'Sách Văn Phòng Phẩm', 'Nhà Sách Thiếu Nhi', 'Quầy Sách Cũ'],
    awning: 0.45, lanterns: 0.12, open: 0.6,
  },
  street: { wires: 0.5, parkedScooters: 0.3, stools: 0.25, trees: 0.6, vendors: 0.4, lanternsAcross: false },
  landmarks: [],
  notes: 'Phố sách: nhà sách hai bên lộ, giá sách và bàn sách cũ bày trên hè, '
    + 'biểu ngữ dọc; xe đỗ ven lề, dây điện vừa phải.',
};