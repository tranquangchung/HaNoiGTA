// Phố Cầu Gỗ — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (reference notes
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Cầu Gỗ',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see reference notes)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c98d6a', '#e0c9a0', '#9cb58a', '#8a6b52'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['cà phê', 'nhà nghỉ', 'văn phòng phẩm'], signStyle: 'both', names: ['Cà Phê', 'Nhà Nghỉ Cầu Gỗ', 'Văn Phòng Phẩm'],
    awning: 0.88, lanterns: 0.2, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.2,
    trees: 0.05, vendors: 0.1, lanternsAcross: false },
  notes: 'Phố gần hồ/sông — pha trộn cũ-mới, nhà cao hơn phố nhỏ.',
};
