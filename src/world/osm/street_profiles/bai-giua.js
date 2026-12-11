// Đường Bãi Giữa — đường bãi ven sông Hồng phía đông thành phố (nhóm Đợt D, MAP_STREETS.md).
// Không phải phố: đường trên bãi/cồn sông, hai bên là cây bụi và nước —
// profile "trung thực" tối thiểu, CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Bãi Giữa',
  aliases: ['Phố Bãi Giữa'],
  refs: [],
  roadWidth: 7,
  sidewalk: 0.8,
  oneway: false,
  house: {
    width: [3.5, 6], floors: [1, 2], depthy: 'shallow', roof: ['tile'],
    palette: ['#c2a88f', '#b8a88f', '#a0522d', '#8a7a5f'],
    weathering: 0.75, balcony: 0.05, shutters: 0.3, ac: 0.1, plants: 0.35,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0.1, lanterns: 0.05, open: 0.15 },
  street: { wires: 0.35, parkedScooters: 0.25, stools: 0.05, trees: 0.5, vendors: 0.15, lanternsAcross: false },
  landmarks: ['Bãi sông một bên', 'Cây bụi hai bên đường'],
  notes: 'Đường trên bãi sông: lộ 7 m hẹp, nhà 1-2 tầng mái ngói cũ thi thoảng, cây bụi ven đường, không shop, vắng.',
};