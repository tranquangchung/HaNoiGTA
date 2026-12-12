// Phố Tạ Hiện — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
export default {
  name: 'Phố Tạ Hiện',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 4, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.2], floors: [3, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c96a4f', '#d9a05a', '#e8c76a', '#a0522d'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['bia', 'bar', 'cà phê'], signStyle: 'both', names: ['Quán Bia Tạ Hiện', 'Bia Hơi Việt', 'Bar Phố'],
    awning: 0.88, lanterns: 0.6, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.85, // beer street: tables on most anchors
    trees: 0.05, vendors: 0.25, lanternsAcross: true },
  notes: 'Phố bia backpacker — ghế nhựa, bàn thấp, đèn lồng dày.',
};
