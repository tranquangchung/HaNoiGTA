// Phố Hàng Thiếc — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Thiếc',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.0], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['đồ thiếc', 'kim khí', 'cơ khí', 'đồ gia dụng'], signStyle: 'both',
    names: ['Đồ Thiếc', 'Tôn', 'Kim Khí', 'Cơ Khí', 'Đồ Gia Dụng', 'Quạt', 'Bulông'],
    awning: 0.88, lanterns: 0.25, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.2,
    trees: 0.05, vendors: 0.15, lanternsAcross: true },
  notes: 'Phố thiếc — hàng kim khí nhỏ: tôn sheets, cơ khí, đồ gia dụng; boxes and stools on the pavement.',
};
