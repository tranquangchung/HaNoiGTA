// Phố Hàng Lược — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
// WAVE 9 PH13 (fp4, 2026-12-11): Tết flower street — flower buckets, potted
// kumquat/apricot and comb/craft shops; shop names invented generic (no
// brands, no real people). Lề 0.8 m nên giữ trees 0.05.
export default {
  name: 'Phố Hàng Lược',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.2], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['hoa Tết', 'lược mộc', 'cây cảnh', 'quán nước'], signStyle: 'both',
    names: ['Tiệm Hoa Tết', 'Lược Mộc', 'Quán Nước', 'Cây Cảnh', 'Hoa Tơi', 'Mâm Cúng'],
    awning: 0.85, lanterns: 0.5, open: 0.7 },
  street: { wires: 0.95, parkedScooters: 0.55, stools: 0.35, trees: 0.05, vendors: 0.3,
    lanternsAcross: true },
  notes: 'Phố hoa Tết + lược mộc: xô hoa cúc/hoá đào và cây cảnh trước nhà những ngày cận Tết; lề chỉ 0.8 m nên không có hàng đường (trees giữ 0.05).',
};