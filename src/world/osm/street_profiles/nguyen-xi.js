// Phố Nguyễn Xí — street profile (WAVE 9 PH16, owner hint: bookshops block
// with Phố Đinh Lễ; Nguyễn Xí is its short south-running stub, L≈62 m).
// Game map: cls residential, x 198..214 / z 346..406 (tile 0,0).
// roadWidth 5.5 / sidewalk 2 MATCH the tile defaults in t_0_0.json (no profile
// before → renderer kept the streets.json width); narrow lane (< 6.6).
export default {
  name: 'Phố Nguyễn Xí',
  aliases: [],
  refs: [],
  district: 'french',
  roadWidth: 5.5, sidewalk: 2,
  oneway: false,
  house: {
    width: [4, 6], floors: [2, 4],
    palette: ['#f0e6cc', '#e2d4b0', '#d5cdb6', '#c8cec2'],
    weathering: 0.55, balcony: 0.3, shutters: 0.55, ac: 0.25, plants: 0.3,
  },
  shops: {
    kinds: ['sách', 'tạp hóa'],
    signStyle: 'board-over-door',
    names: ['Nhà Sách Nguyễn Xí', 'Tạp Hóa Nguyễn Xí'],
    awning: 0.5, lanterns: 0.1, open: 0.55,
  },
  street: { wires: 0.7, parkedScooters: 0.5, stools: 0.3, trees: 0.35, vendors: 0.25, lanternsAcross: false },
  landmarks: [],
  notes: 'Ngõ nối từ Đinh Lễ: dân cư là chính, quầy sách nhỏ và tạp hóa ở đầu phố; '
    + 'làn hẹp, xe máy đỗ hai bên.',
};