// Phố Lãn Ông — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Lãn Ông',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.4], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['thuốc bắc', 'đông y', 'phòng khám'], signStyle: 'board-over-door', names: ['Thuốc Bắc', 'Phòng Khám', 'Thảo Dược'],
    awning: 0.88, lanterns: 0.4, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.35,
    trees: 0.05, vendors: 0.25, lanternsAcross: true },
  notes: 'Phố Lãn Ông — thầy thuốc/thuốc bắc. PH04 (fp5): landmark lan_ong_tu_thuoc '
    + '(tủ thuốc bắc display: drawer cabinet + weighing counter + herb sacks) at '
    + '(-353.5,-726.6) south side mid-street; decor mix = medicine-street props.',
};
