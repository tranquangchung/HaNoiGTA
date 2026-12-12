// Phố Hàng Bè — street profile, group A (format: profiles.js).
// Basis: PH08 wave-9 brief (food-market lane: real Hanoi Hàng Bè was the
// raft-goods street that fed the lake side; the game brief assigns it the
// food-market character) + OQ facts (generations/REF_NOTES_phoco.md §3);
// per-street photos unreachable — shop kinds use established Old Quarter
// trade words, no brands, no real house numbers, no real people.
export default {
  name: 'Phố Hàng Bè',
  aliases: [],
  refs: [],
  district: 'oq',
  roadWidth: 4.5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.4], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['thực phẩm', 'rau củ', 'đồ ăn chín', 'gia vị'], signStyle: 'both', names: ['Thực Phẩm', 'Rau Củ', 'Đồ Ăn'],
    awning: 0.88, lanterns: 0.35, open: 0.7 },
  street: { wires: 0.95, parkedScooters: 0.3, stools: 0.5,
    trees: 0.05, vendors: 0.45, lanternsAcross: false },
  notes: 'Phố chợ ẩm thực nhỏ — hàng thực phẩm hai bên, đôn nhựa thấp, đèn lồng.',
};