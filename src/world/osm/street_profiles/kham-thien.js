// Phố Khâm Thiên — street profile, group C2 (format: profiles.js).
// Basis: BACKLOG PH33 (busy Đống Đa old street, medicine-shop row, small memorial
// corner). Numbers aligned with the wave-E registry entry for this street
// (roadWidth 8 → halfW 4, the width the existing decor census was generated
// against) and with the existing decor off-envelope (max off+r 2.41 m →
// sidewalk 2.5 keeps every baked item inside kerb+pavement). Fictional trade
// names only, per WAVE 9 rules.
export default {
  name: 'Phố Khâm Thiên',
  aliases: ['Đường Khâm Thiên'],
  refs: ['BACKLOG PH33: busy, medicine shops, memorial'],
  roadWidth: 8, sidewalk: 2.5,
  oneway: false,
  house: { width: [3.2, 5.2], floors: [3, 5], depthy: 'medium',
    roof: ['tile', 'flat'], palette: ['#e0d8c8', '#d5cbb8', '#c9c2b2', '#ddd0b8', '#c4b9a6'],
    weathering: 0.55, balcony: 0.3, shutters: 0.4, ac: 0.45, plants: 0.35 },
  shops: { kinds: ['nhà thuốc', 'tạp hóa', 'quán ăn', 'pha chế'], signStyle: 'both',
    names: ['Nhà Thuốc Ven Phố', 'Tạp Hóa Ven Phố', 'Quán Bình Dân', 'Quán Chè Ven Phố'],
    awning: 0.55, lanterns: 0.45, open: 0.7 },
  street: { wires: 0.8, parkedScooters: 0.6, stools: 0.3, vendors: 0.4,
    trees: 0.15, lanternsAcross: false },
  landmarks: [
    'Dãy nhà thuốc hai bên lộ, biển hiệu dày từ mặt đường lên tầng hai',
    'Góc tưởng niệm nhỏ đầu phố: bia đá trên bệ hoa, im lặng giữa phố đông',
  ],
  notes: 'Phố cũ đông đúc: nhà ống 3-5 tầng, shop mặt phố dày (nhà thuốc là thương hiệu chính), lề xe máy; góc tưởng niệm nhỏ ở đầu phố.',
};