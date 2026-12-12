// Phố Hàng Dầu — street profile, group A (format: profiles.js).
// Basis: PH08 wave-9 brief (shoe-street character: giày dép / sửa giày stalls
// on the pavement) + OQ facts (generations/REF_NOTES_phoco.md §3); per-street
// photos unreachable — shop kinds use established Old Quarter trade words,
// no brands, no real house numbers, no real people.
// roadWidth 7 + sidewalk 2.1: the street already carries baked decor whose
// scooters reach off+r = 2.37 m (checker limit sidewalk+0.3), so the pavement
// width is set to match the existing placement, not the 0.8 lane default.
export default {
  name: 'Phố Hàng Dầu',
  aliases: [],
  refs: [],
  district: 'oq',
  roadWidth: 7, sidewalk: 2.1,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['giày dép', 'sửa giày', 'túi xách', 'dép'], signStyle: 'both', names: ['Giày Dép', 'Sửa Giày', 'Túi Xách'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.45, stools: 0.35,
    trees: 0.08, vendors: 0.25, lanternsAcross: false },
  notes: 'Phố giày dép truyền thống — hàng giày hè phố, đôn thấp, biển hiệu nhỏ.',
};