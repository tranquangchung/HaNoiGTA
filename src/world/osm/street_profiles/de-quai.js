// Đê Quai — đường đê/kênh ven đô phía tây thành phố (nhóm Đợt D, MAP_STREETS.md).
// Không phải phố: đường đê hai bên là mặt nước/cánh đồng — profile "trung thực"
// tối thiểu, CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đê Quai',
  aliases: [],
  refs: [],
  roadWidth: 8,
  sidewalk: 1,
  oneway: false,
  house: {
    width: [4, 7], floors: [1, 2], depthy: 'shallow', roof: ['tile'],
    palette: ['#c2a88f', '#a0522d', '#b8a88f', '#8a7a5f'],
    weathering: 0.7, balcony: 0.1, shutters: 0.3, ac: 0.15, plants: 0.3,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0.1, lanterns: 0, open: 0.2 },
  street: { wires: 0.35, parkedScooters: 0.3, stools: 0.05, trees: 0.55, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Mặt nước/kênh một bên', 'Cánh đồng hai bên'],
  notes: 'Đê ven đô: lộ 8 m, cây xanh hai bên đê, nhà 1-2 tầng mái ngói thi thoảng, không shop, dây điện nhẹ.',
};