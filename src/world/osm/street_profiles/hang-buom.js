// Phố Hàng Buồm — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
// WAVE 9 PH06 (fp4, 2026-12-11): real street identity — sweets/ô mai + Đền
// Bạch Mã at the WEST end (seg 0..8, temple side -1), night food east; shop
// names are invented generic trade names (no brands, no real people).
export default {
  name: 'Phố Hàng Buồm',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 7, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.6, 5.0], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['ô mai', 'kẹo', 'chè', 'quán đêm', 'tạp hóa'], signStyle: 'both',
    names: ['Ô Mai Truyền Thống', 'Tiệm Ô Mai', 'Kẹo Kéo', 'Mứt Quả', 'Quán Chè',
      'Nem Rán', 'Bánh Ngọt', 'Quán Ăn Đêm'],
    awning: 0.88, lanterns: 0.45, open: 0.75 },
  street: { wires: 0.95, parkedScooters: 0.6, stools: 0.45,
    trees: 0.05, vendors: 0.35, lanternsAcross: false },
  notes: 'Phố ô mai + đền Bạch Mã đầu phía tây, hàng ăn đêm phía đông; lề chỉ 0.8 m nên không có hàng đường (trees giữ 0.05), quầy/xe đỗ sát lề.',
};