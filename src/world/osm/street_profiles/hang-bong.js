// Phố Hàng Bông — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Bông',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.6, 5.0], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['bông', 'chăn ga', 'vải'], signStyle: 'both', names: ['Chăn Ga', 'Vải Bông', 'Bông Tơ'],
    awning: 0.88, lanterns: 0.25, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.55, stools: 0.25,
    trees: 0.05, vendors: 0.2, lanternsAcross: false },
  notes: 'Phố bông/chăn — rộng hơn phố nhỏ, xe cộ qua lại nhiều.',
};
