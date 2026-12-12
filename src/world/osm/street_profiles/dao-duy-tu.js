// Phố Đào Duy Từ — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Đào Duy Từ',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.5], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['tạp hóa', 'quán cơm', 'may vá'], signStyle: 'both', names: ['Tạp Hóa', 'Quán Cơm', 'May Vá'],
    awning: 0.88, lanterns: 0.15, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.4, stools: 0.3,
    trees: 0.05, vendors: 0.2, lanternsAcross: false },
  notes: 'Phố ở yên tĩnh — ban công/chaucây nhiều, ít biển lớn.',
};
