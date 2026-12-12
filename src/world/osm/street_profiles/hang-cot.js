// Phố Hàng Cót — street profile, group A2 (MAP_STREETS.md Đợt 2).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (§1) — shop kinds use established Old
// Quarter trade character, values verified by game shots.
// WAVE 9 PH13 (fp4, 2026-12-11): bronze-casting / metalwork street — foundry
// crates, copper ware stacked on the pavement; shop names invented generic.
// Lề 0.8 m nên giữ trees 0.05.
export default {
  name: 'Phố Hàng Cót',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.0], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['lò đồng', 'kim khí', 'đồ đồng'], signStyle: 'both',
    names: ['Cơ Đúc Đồng', 'Đồ Đồng', 'Kim Khí', 'Mâm Đồng'],
    awning: 0.85, lanterns: 0.35, open: 0.65 },
  street: { wires: 0.95, parkedScooters: 0.55, stools: 0.3, trees: 0.05, vendors: 0.25,
    lanternsAcross: false },
  notes: 'Phố lò đồng/kim khí — đúc đồng còn giữ nghề, hòm/phuy đồng xếp hè; lề chỉ 0.8 m nên không có hàng đường (trees giữ 0.05).',
};