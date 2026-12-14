// Phố Hàng Cân — street profile, group A2 (MAP_STREETS.md Đợt 2).
// WAVE 9 PH12 (owner hint: locks, hardware, bamboo ladders): replaced the
// generic cân/đồ-đo mix with the real kim-khí trade character (khóa, kim khí,
// thang tre). roadWidth/sidewalk UNCHANGED (5 m narrow lane — bake positions
// are chord-stable, chordsOf reads roadWidth per chord).
// Basis: pho_12 street-level ref + OQ facts (REF_NOTES_phoco.md §3).
// WAVE 97 GH112: photos stock/anh_goc/PHO_Hang_Can (001/005/006/011/012) — 2-4 tầng
// tường kem, ban công tầng 2 hay gặp (0.16→0.35), cây bóng mát rễ trồi trên vỉa hè
// (trees 0.05→0.25), vỉa hè ngồi bán (vendors 0.3→0.4); nghề: thêm đồ thờ + mộc/tre
// nứa (005/006 + MO_TA), GIỮ kim khí/thang tre của PH12. 002/009 = ảnh lạc nhóm
// Hàng Bạc (biển "HÀNG BẮC" trong ảnh) — KHÔNG dùng. names GIẢ theo nghề (GX72).
export default {
  name: 'Phố Hàng Cân',
  aliases: [],
  refs: ['pho_12.jpg (cn.bing+weserv, see REF_NOTES_phoco.md)'],
  district: 'oq',
  roadWidth: 5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.0, 4.0], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#c9a35f', '#e6d7b2', '#a8ab8f', '#9a6b4f'], weathering: 0.55,
    balcony: 0.35, shutters: 0.5, ac: 0.16, plants: 0.2 },
  shops: { kinds: ['khóa', 'kim khí', 'thang tre', 'đồ thờ', 'mộc'], signStyle: 'both',
    names: ['Kim Khí Tân Tiến', 'Khóa An', 'Thang Tre', 'Đồ Thờ Hưng Yên', 'Mộc An'],
    awning: 0.88, lanterns: 0.35, open: 0.65 },
  street: { wires: 0.95, parkedScooters: 0.5, stools: 0.1,
    trees: 0.25, vendors: 0.4, lanternsAcross: true },
  notes: 'Phố kim khí + đồ thờ/mộc-tre: khóa, bản lề, thang tre, bàn thờ gỗ, tre nứa — hàng bày sát cửa, cờ lọng nhô đường.',
};