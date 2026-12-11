// Phố Thái Hà — trục thương mại đông dân Đống Đa (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng phố thương mại dân cư; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Thái Hà',
  aliases: ['Đường Thái Hà'],
  refs: [],
  roadWidth: 16,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [4, 8], depthy: 'deep', roof: ['flat', 'tile'],
    palette: ['#e8e4da', '#d8d5cc', '#e0d6c0', '#c8cdd0', '#c2a88f'],
    weathering: 0.45, balcony: 0.6, shutters: 0.45, ac: 0.6, plants: 0.4,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm vàng', 'may mặc', 'văn phòng'],
    signStyle: 'both',
    names: ['Tiệm Vàng', 'Quán ăn', 'May mặc', 'Cửa hàng'],
    awning: 0.7, lanterns: 0.25, open: 0.7,
  },
  street: { wires: 0.65, parkedScooters: 0.65, stools: 0.3, trees: 0.35, vendors: 0.35, lanternsAcross: false },
  landmarks: ['Chợ Thái Hà một đầu trục', 'Dãy nhà phố 4-8 tầng'],
  notes: 'Phố thương mại đông: nhà ống 4-8 tầng liền kề, shop dày biển hiệu + mái hiên, ghế nhựa ven lộ, dây điện khá dày.',
};