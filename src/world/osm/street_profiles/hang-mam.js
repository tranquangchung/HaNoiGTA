// Phố Hàng Mắm — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Mắm',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.6], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c98d6a', '#e0c9a0', '#9cb58a', '#8a6b52'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['mắm', 'cá khô', 'tươi sống'], signStyle: 'board-over-door', names: ['Mắm', 'Cá Khô', 'Tươi Sống'],
    awning: 0.88, lanterns: 0.2, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.45, stools: 0.15,
    trees: 0.05, vendors: 0.3, lanternsAcross: false },
  notes: 'Phố mắm/cá khô — xe ba gác, sạp ven đường.',
};
