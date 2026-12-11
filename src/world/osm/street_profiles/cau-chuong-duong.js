// Cầu Chương Dương — cầu dây văng mới bắc qua sông Hồng (nhóm Đợt D, MAP_STREETS.md).
// Không phải phố: mặt cầu là sàn xe, hai bên lan can bê tông — profile "trung thực"
// tối thiểu, CHƯA đối chiếu ảnh thật.
export default {
  name: 'Cầu Chương Dương',
  aliases: [],
  refs: [],
  roadWidth: 14,
  sidewalk: 0.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [1, 1], depthy: 'shallow', roof: ['flat'],
    palette: ['#9aa0a5', '#7d848a', '#b0b6ba', '#6f767c'],
    weathering: 0.6, balcony: 0, shutters: 0.05, ac: 0.1, plants: 0,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0, lanterns: 0, open: 0 },
  street: { wires: 0, parkedScooters: 0.15, stools: 0, trees: 0, vendors: 0.05, lanternsAcross: false },
  landmarks: ['Sàn cầu dây văng vượt sông Hồng', 'Hai đầu cầu: Chương Dương (tây) và Long Biên (đông)'],
  notes: 'Cầu dây văng qua sông Hồng hạ lưu cầu Long Biên: mặt cầu 14 m bốn làn + hè hẹp, không nhà phố không shop; nhà 1 tầng xám hai đầu cầu là trụ/tòa thiết bị.',
};