// Cầu Long Biên — cầu đường sắt-hồ sơ bắc qua sông Hồng (nhóm Đợt D, MAP_STREETS.md).
// Không phải phố: mặt cầu là sàn xe, hai bên là lan can thép — profile "trung thực"
// tối thiểu (nhà 1 tầng xám = mái tôn thiết bị hai đầu cầu), CHƯA đối chiếu ảnh thật.
export default {
  name: 'Cầu Long Biên',
  aliases: [],
  refs: [],
  roadWidth: 12,
  sidewalk: 0.5,
  oneway: false,
  house: {
    width: [4, 8], floors: [1, 1], depthy: 'shallow', roof: ['flat'],
    palette: ['#8a8f94', '#6f767c', '#9aa0a5', '#5f666c'],
    weathering: 0.8, balcony: 0, shutters: 0.1, ac: 0.1, plants: 0,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0, lanterns: 0, open: 0 },
  street: { wires: 0, parkedScooters: 0.15, stools: 0, trees: 0, vendors: 0.05, lanternsAcross: false },
  landmarks: ['Sàn cầu vượt sông Hồng', 'Hai đầu cầu: Long Biên (đông) và Chương Dương (tây)'],
  notes: 'Cầu dài nhất bắc qua sông Hồng: mặt cầu 12 m xe hai làn + hè hẹp, không nhà phố không shop không dây điện; mái 1 tầng xám hai đầu cầu là cấu trúc thiết bị, không phải nhà ở.',
};