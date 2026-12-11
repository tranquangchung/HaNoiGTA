// Đê Phương Trạch — đường đê ven sông Hồng qua vùng ngoại thành bắc (nhóm Đợt D, MAP_STREETS.md).
// Không phải phố: đường đê hai bên là cây nước/cánh đồng — profile "trung thực"
// tối thiểu, CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đê Phương Trạch',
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
  street: { wires: 0.3, parkedScooters: 0.3, stools: 0.05, trees: 0.6, vendors: 0.1, lanternsAcross: false },
  landmarks: ['Sông Hồng một bên', 'Cánh đồng hai bên đê'],
  notes: 'Đê sông: lộ 8 m bê tông, hàng cây chắn gió trên đê, nhà dân 1-2 tầng mái ngói thi thoảng, không shop, điện thoại/dây nhẹ.',
};