// Phố Trúc Bạch — street profile, group C (format: profiles.js).
// Basis: BACKLOG PH25 (lake rim + phở cuốn street on the Trúc Bạch peninsula,
// north-west shore of Hồ Tây); OQ facts — ven-hồ shop-house street, 7 m
// roadway, narrow pavement lined with phở cuốn restaurants and lake-side trees.
// Fictional trade names only (no real brands or real people), per WAVE 9 rules.
export default {
  name: 'Phố Trúc Bạch',
  aliases: ['Đường Trúc Bạch'],
  refs: ['BACKLOG PH25: lake rim, phở cuốn'],
  district: 'oq',
  roadWidth: 7, sidewalk: 1.5,
  oneway: false,
  house: { width: [3.2, 5.5], floors: [2, 4], depthy: 'medium',
    roof: ['tile', 'flat-tank'], palette: ['#e8e0cc', '#d9d2c2', '#cfd6cf', '#e2d4bd', '#c2b8a8'], weathering: 0.5,
    balcony: 0.35, shutters: 0.45, ac: 0.3, plants: 0.45 },
  shops: { kinds: ['quán phở cuốn', 'quán ăn', 'cà phê'], signStyle: 'both',
    names: ['Phở Cuốn Ven Hồ', 'Quán Chè Ven Hồ', 'Cà Phê Phố Cổ', 'Nhà Hàng Ven Hồ'],
    awning: 0.6, lanterns: 0.4, open: 0.65 },
  street: { wires: 0.7, parkedScooters: 0.5, stools: 0.55,
    trees: 0.18, vendors: 0.35, lanternsAcross: false },
  notes: 'Phố ven hồ Trúc Bạch — hàng phở cuốn hai bên lộ, lề hẹp, xen cây xanh hướng hồ.',
};