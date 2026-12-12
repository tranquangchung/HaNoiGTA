// Phố Hàng Bạc — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Hàng Bạc',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['bạc', 'trang sức', 'kim khí', 'quà lưu niệm'], signStyle: 'board-over-door', names: ['Bạc Bảo', 'Trang Sức Kim', 'Ký Ức Hà Nội', 'Tiệm Bạc Hà', 'Trang Sức Cúc', 'Kim Khí Hải', 'Bạc Mỹ Nghệ'],
    awning: 0.88, lanterns: 0.5, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.55, stools: 0.3,
    trees: 0.05, vendors: 0.15, lanternsAcross: true },
  notes: 'Phố bạc/kim khí, du lịch — dây đèn lồng buổi tối. PH02 (fp3): đình Kim Ngân model + curated decor (crates/menu boards/lanterns); trees stay rare (6 m lane).',
};
