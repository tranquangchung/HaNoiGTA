// Phố Lương Văn Can — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Lương Văn Can',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 8, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.6, 5.2], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['cà phê', 'văn phòng phẩm', 'quần áo'], signStyle: 'both', names: ['Đồ Chơi', 'Đồ Chơi Gỗ', 'Gấu Bông'], // HF02: Lương Văn Can is the toy street; names feed the shop sign atlas
    awning: 0.88, lanterns: 0.15, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.2,
    trees: 0.05, vendors: 0.1, lanternsAcross: false },
  notes: 'Trục rộng hiện đại hơn — mặt tiền lớn, ít đèn lồng.',
};
