// Phố Hàng Quạt — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (reference notes
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Quạt',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see reference notes)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.2], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d8b06a', '#e8c9a0', '#c9c2a6', '#a8705a'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['quạt', 'đồ điện'], signStyle: 'both', names: ['Quạt', 'Quạt Tre', 'Điện Lạnh'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.3,
    trees: 0.05, vendors: 0.2, lanternsAcross: true },
  notes: 'Phố quạt — hàng thủ công chuyển sang điện.',
};
