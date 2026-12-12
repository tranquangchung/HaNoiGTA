// Ngõ Cấm Chỉ — street profile, group C (format: profiles.js).
// Basis: BACKLOG PH14 (alley linking Hàng Bông to the Tống Duy Tân food
// street); OQ alley facts — form mirrors Ngõ Gạch (roadWidth 3). Fictional
// trade names only (no real brands or real people), per WAVE 9 rules.
export default {
  name: 'Ngõ Cấm Chỉ',
  aliases: [],
  refs: ['BACKLOG PH14: alley off Phố Tống Duy Tân / Hàng Bông'],
  district: 'oq',
  roadWidth: 3, sidewalk: 0.8,
  oneway: false,
  house: { width: [2.6, 3.4], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.25 },
  shops: { kinds: ['quán nước', 'bánh mì', 'nướng'], signStyle: 'both',
    names: ['Quán Nước Đêm', 'Bánh Mì Đêm', 'Ốc Nướng Nhỏ'],
    awning: 0.85, lanterns: 0.5, open: 0.7 },
  street: { wires: 0.95, parkedScooters: 0.45, stools: 0.6,
    trees: 0.05, vendors: 0.45, lanternsAcross: true },
  notes: 'Ngõ nhỏ từ Hàng Bông vào Tống Duy Tân — xe đẩy ăn đêm ở cửa ngõ.',
};