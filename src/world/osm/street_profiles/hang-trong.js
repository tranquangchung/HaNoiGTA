// Phố Hàng Trống — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Trống',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.6], floors: [3, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c98d6a', '#e0c9a0', '#9cb58a', '#8a6b52'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['tranh', 'đồ gỗ', 'quà'], signStyle: 'both', names: ['Tranh Hàng Trống', 'Đồ Gỗ', 'Quà Lưu Niệm'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.45, stools: 0.3,
    trees: 0.05, vendors: 0.2, lanternsAcross: false },
  notes: 'Phố tranh/trang trí — tên làng tranh Hàng Trống.',
};
