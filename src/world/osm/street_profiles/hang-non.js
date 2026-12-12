// Phố Hàng Nón — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Nón',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.0], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d8b06a', '#e8c9a0', '#c9c2a6', '#a8705a'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['nón lá', 'phụ kiện', 'nón rơm'], signStyle: 'both', names: ['Nón Lá', 'Phụ Kiện', 'Mũ', 'Nón Rơm'],
    awning: 0.88, lanterns: 0.35, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.3,
    trees: 0.05, vendors: 0.3, lanternsAcross: true },
  notes: 'Phố nón lá — hàng nón lá, mũ rơm; hat crates and stools on the pavement, lanterns across.',
};
