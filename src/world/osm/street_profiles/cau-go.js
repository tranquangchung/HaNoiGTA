// Phố Cầu Gỗ — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
// PH08 wave-9: west end is the lake corner (gần mặt hồ) — café stools +
// gift shops + greener street, per brief "lake corner".
export default {
  name: 'Phố Cầu Gỗ',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c98d6a', '#e0c9a0', '#9cb58a', '#8a6b52'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['cà phê', 'nhà nghỉ', 'quà lưu niệm'], signStyle: 'both', names: ['Cà Phê', 'Nhà Nghỉ Cầu Gỗ', 'Quà Lưu Niệm'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.3,
    trees: 0.15, vendors: 0.15, lanternsAcross: false },
  notes: 'Phố đầu hồ — góc Cầu Gỗ gần mặt hồ; cà phê sân, nhà nghỉ, cây xanh.',
};
