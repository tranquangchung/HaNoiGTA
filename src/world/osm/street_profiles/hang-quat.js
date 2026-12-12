// Phố Hàng Quạt — street profile, group A2 (MAP_STREETS.md Đợt 2).
// WAVE 9 PH05 (owner hint: altar goods, red/gold worship items, flags):
// replaced the generic fan/appliance mix with the real worship-goods trade
// character (đồ thờ, vàng mã, cờ hội); bamboo-fan craft (quạt tre) kept as
// heritage secondary. roadWidth/sidewalk UNCHANGED (5 m narrow lane — bake
// positions are chord-stable, chordsOf reads roadWidth per chord).
// Basis: pho_12 street-level ref + OQ facts (REF_NOTES_phoco.md §3).
export default {
  name: 'Phố Hàng Quạt',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.2], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d8b06a', '#e8c9a0', '#c9c2a6', '#a8705a'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['đồ thờ', 'vàng mã', 'cờ hội', 'quạt tre'], signStyle: 'both',
    names: ['Đồ Thờ Vàng Son', 'Cờ Hội Sao La', 'Quạt Tre'],
    awning: 0.88, lanterns: 0.45, open: 0.65 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.15,
    trees: 0.05, vendors: 0.3, lanternsAcross: true },
  notes: 'Phố hàng thờ: bàn thờ, vàng mã, cờ hội đỏ-vàng; quạt tre giữ nghề cũ.',
};
