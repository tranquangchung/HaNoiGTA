// Đường Nguyễn Văn Cừ — trục lớn bắc-nam bờ đông sông Hồng (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ ven sông ngoại thành; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Nguyễn Văn Cừ',
  aliases: ['Phố Nguyễn Văn Cừ'],
  refs: [],
  roadWidth: 20,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [6, 12], floors: [3, 7], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dfe3e6', '#e8e6df', '#c9d2d8', '#d8d5cc', '#b8c0b4'],
    weathering: 0.4, balcony: 0.5, shutters: 0.3, ac: 0.55, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'khách sạn', 'văn phòng'],
    signStyle: 'both',
    names: ['Cửa hàng', 'Quán ăn', 'Khách sạn', 'Văn phòng'],
    awning: 0.4, lanterns: 0.12, open: 0.5,
  },
  street: { wires: 0.4, parkedScooters: 0.5, stools: 0.1, trees: 0.65, vendors: 0.15, lanternsAcross: false },
  landmarks: ['Sông Hồng một bên', 'Gần cầu Long Biên ở phía tây-bắc'],
  notes: 'Đại lộ ven sông bờ đông: lộ 20 m dải cây giữa, block 3-7 tầng xen nhà ống, shop ven lộ vừa, dây điện trung bình.',
};