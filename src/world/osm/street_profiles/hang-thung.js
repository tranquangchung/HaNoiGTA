// Phố Hàng Thùng — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Thùng',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 4, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.2], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['tạp hóa', 'quán cơm', 'đồ gia dụng'], signStyle: 'both', names: ['Tạp Hóa', 'Quán Cơm', 'Đồ Gia Dụng'],
    awning: 0.88, lanterns: 0.2, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.4, stools: 0.3,
    trees: 0.05, vendors: 0.25, lanternsAcross: false },
  notes: 'Phố nhỏ hàng tạp hóa, mặt tiền rất hẹp, xe máy đỗ tràn.',
};
