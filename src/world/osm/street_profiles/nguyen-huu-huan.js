// Phố Nguyễn Hữu Huân — street profile, group A (format: profiles.js).
// Basis: pho_12 street-level ref + OQ facts (generations/REF_NOTES_phoco.md
// §3); per-street photos unreachable (Wikimedia blocked, §1) — shop kinds use
// established Old Quarter trade character, values verified by game shots.
// GR03 (12/12, WAVE 67): aligned to stock/anh_goc/DOISONG proxy photos (no
// PHO_NGUYEN_HUU_HUAN group in stock yet — claimed dir GR03_PHIEU.md G1);
// street.trees 0.05 -> 0.10 per DOISONG 001/007/008 (street trees on narrow
// sidewalks, canopies reaching over the road); refs now point at stock.
export default {
  name: 'Phố Nguyễn Hữu Huân',
  aliases: [],
  refs: ['stock/anh_goc/DOISONG/001.jpg', 'stock/anh_goc/DOISONG/007.jpg',
    'stock/anh_goc/DOISONG/008.jpg', 'stock/anh_goc/DOISONG/009.jpg',
    'stock/anh_goc/DOISONG/014.jpg (proxy pho co, GR03 G1)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [3, 5], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#d9b25a', '#e8c76a', '#f0e6c8', '#b98d5e'], weathering: 0.55,
    balcony: 0.16, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['sách', 'quần áo', 'cà phê'], signStyle: 'both', names: ['Sách', 'Quần Áo', 'Cà Phê'],
    awning: 0.88, lanterns: 0.25, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.45, stools: 0.25,
    trees: 0.10, vendors: 0.15, lanternsAcross: false },
  notes: 'Phố về hướng hồ Gươm — sách/quần áo, pha cổ kim. GR03: cây phố '
    + 'vỉa hè hẹp theo proxy DOISONG (001/007/008), trees 0.05 -> 0.10.',
};
