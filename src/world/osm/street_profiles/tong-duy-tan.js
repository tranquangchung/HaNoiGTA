// Phố Tống Duy Tân — street profile, group C (format: profiles.js).
// Basis: BACKLOG PH14 (all-night food street, Old Quarter east edge by Hàng
// Bông) + OQ facts; per-street photos unreachable — shop kinds use established
// Old Quarter trade character. Fictional trade names only (no real brands or
// real people), per WAVE 9 rules.
export default {
  name: 'Phố Tống Duy Tân',
  aliases: [],
  refs: ['BACKLOG PH14: all-night food street near Hàng Bông'],
  district: 'oq',
  roadWidth: 7.5, sidewalk: 1.0,
  oneway: false,
  house: { width: [3.4, 5.0], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.15, shutters: 0.5, ac: 0.2, plants: 0.25 },
  shops: { kinds: ['phở', 'bún', 'ốc', 'nướng', 'cháo', 'bánh mì', 'quán nhậu'], signStyle: 'both',
    names: ['Quán Ăn Khuya Phố Cũ', 'Phở Đêm', 'Quán Ốc Đêm', 'Bún Ban Đêm', 'Nướng Than Hoa', 'Cháo Đêm Khuya'],
    awning: 0.85, lanterns: 0.6, open: 0.75 },
  street: { wires: 0.9, parkedScooters: 0.7, stools: 0.8,
    trees: 0.1, vendors: 0.6, lanternsAcross: true },
  notes: 'Phố ăn uống đêm khuya — bàn thấp, ghế nhựa, đèn lồng, xe máy ven hè.',
};