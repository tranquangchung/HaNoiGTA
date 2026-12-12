// Phố Hàng Điếu — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Điếu',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.0], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['điếu', 'thuốc lá', 'thuốc lào', 'tẩu'], signStyle: 'both', names: ['Điếu', 'Thuốc Lá', 'Đồ Đá', 'Thuốc Lào', 'Tẩu'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.3,
    trees: 0.05, vendors: 0.2, lanternsAcross: true },
  notes: 'Phố điếu — hàng thuốc lá, thuốc lào, tẩu; small tobacco-shop fronts with stools and boxes.',
};
