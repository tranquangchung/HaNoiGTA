// Ngõ Chợ Khâm Thiên — street profile, group C2 (format: profiles.js).
// Basis: BACKLOG PH33 (the market lane off Khâm Thiên). roadWidth 7 keeps the
// runtime carriageway identical to the district default the existing decor
// census was generated against (halfW 3.5); sidewalk 2.5 matches the baked
// off-envelope (max off+r 2.33 m — a scooter at the kerb edge). 390 decor
// items make this the densest lane of the PH33 pair: tarps, strung lanterns
// and morning market crowds. Fictional trade names only, per WAVE 9 rules.
export default {
  name: 'Chợ Khâm Thiên',
  aliases: ['Ngõ Chợ Khâm Thiên', 'Phố Chợ Khâm Thiên'],
  refs: ['BACKLOG PH33: busy, medicine shops, memorial'],
  roadWidth: 7, sidewalk: 2.5,
  oneway: false,
  house: { width: [3, 4.6], floors: [3, 5], depthy: 'medium',
    roof: ['tile', 'flat-tank'], palette: ['#ded4c2', '#d2c6b0', '#c8bfae', '#d8ccb4', '#bfb4a2'],
    weathering: 0.6, balcony: 0.25, shutters: 0.35, ac: 0.35, plants: 0.4 },
  shops: { kinds: ['rau quả', 'thịt', 'gia vị', 'quán ăn'], signStyle: 'board-over-door',
    names: ['Quán Ven Chợ', 'Chè Ven Phố', 'Rau Quả Sạch', 'Gia Vị Hương'],
    awning: 0.75, lanterns: 0.5, open: 0.8 },
  street: { wires: 0.85, parkedScooters: 0.65, stools: 0.35, vendors: 0.5,
    trees: 0.1, lanternsAcross: true },
  landmarks: [
    'Lối vào chợ đông nhất buổi sáng: xe hàng đẩy trên lề, thùng rau nhựa xếp lớp',
  ],
  notes: 'Ngõ chợ: nhà ống 3-5 tầng sát lộ, bạt che hai bên, đèn kéo dài theo ngõ; lề 2.5 m đã có trong dữ liệu decor sẵn có.',
};