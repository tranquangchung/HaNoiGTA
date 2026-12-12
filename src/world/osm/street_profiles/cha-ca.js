// Phố Chả Cá — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
// WAVE 9 PH13 (fp4, 2026-12-11): the chả cá restaurant street — night tables
// and stools on the pavement, herb buckets, strong lantern rows; shop names
// invented generic dish names (no brands, no real people).
export default {
  name: 'Phố Chả Cá',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.6], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d8b06a', '#e8c9a0', '#c9c2a6', '#a8705a'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['chả cá', 'nhà hàng', 'quán đêm'], signStyle: 'both',
    names: ['Quán Chả Cá', 'Nhà Hàng Đêm', 'Quán Ăn', 'Quán Chè'],
    awning: 0.9, lanterns: 0.75, open: 0.8 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.8, trees: 0.05, vendors: 0.4,
    lanternsAcross: true },
  notes: 'Phố chả cá — bàn ghế quanh hè buổi tối, chậu thì là/mùi tau trước quán, đèn lồng đỏ; lề chỉ 0.8 m nên không có hàng đường (trees giữ 0.05).',
};