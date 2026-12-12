// Phố Hàng Mã — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
// PK01: lanterns 0.35->0.6 — Hàng Mã shops hang lantern strings thick under
// the eaves (public trade-street character; no per-street photo available).
export default {
  name: 'Phố Hàng Mã',
  aliases: [],
  refs: ['ref/pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c96a4f', '#d9a05a', '#e8c76a', '#a0522d'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['vàng mã', 'giấy lễ', 'đồ lễ'], signStyle: 'both', names: ['Vàng Mã Hà Thành', 'Giấy Vàng', 'Đồ Lễ Tâm'],
    awning: 0.88, lanterns: 0.6, open: 0.6 }, // PK01: denser eave lantern rows (instanced, +0 draws)
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.25,
    trees: 0.05, vendors: 0.25, lanternsAcross: false },
  notes: 'Phố vàng mã/grấy lễ — tông đỏ-vàng, biển khổ lớn.',
};
