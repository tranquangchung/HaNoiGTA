// Phố Hàng Buồm — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (reference notes
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Buồm',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see reference notes)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.6, 5.0], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['thực phẩm', 'quần áo', 'gia dụng'], signStyle: 'both', names: ['Chả Lụa', 'Tạp Hóa', 'Quần Áo Hà'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.6, stools: 0.25,
    trees: 0.05, vendors: 0.2, lanternsAcross: false },
  notes: 'Trục phố cổ đông đúc, xe đỗ hai lề dày, dây điện chằng chịt.',
};
