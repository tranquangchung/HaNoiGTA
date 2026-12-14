// Ngõ 12 Phố Nguyễn Phúc Lai — ngõ hẹp cls service width 4 dài ~112.8 m
// (streets.json idx 330) nhánh từ trục Phố Nguyễn Phúc Lai. Trước profile
// này ngõ rơi default: normName '12 pho nguyen phuc lai' không có key →
// roadWidth 7 (OSM width 4), street.trees 0.2 < ngưỡng treeLines 0.35 →
// 0 hàng cây; default rw 7 ≥ 6.6 → street.js coi ngõ là rộng, hàng
// parkedScooters đặt giữa lòng đường (scout LD47: "vật thể trắng bên trái
// bất thường" + "trống trải thiếu chi tiết sinh hoạt"). V1: 0 ảnh thật
// (grep 'Phúc Lai' toàn stock/anh_goc/*/MO_TA.md = 0 hit; FINDING khai trong
// phiieu_ld47.md) — số theo OSM (cls service, width 4, lanes 0, ~112.8 m,
// tile t_-7_1, 8 chords 14.1 m) + ảnh game p-ngo-12-pho-nguyen-phuc-lai-1
// + DOISONG 001/007/008 (hẻm: nhà ống 3-4 tầng tường kem, cửa gỗ nâu, dây
// điện chằng chịt, cây vươn ra đường, xe máy ven lề). Refs pending Wikimedia.
export default {
  name: 'Ngõ 12 Phố Nguyễn Phúc Lai',
  aliases: [],
  refs: [],
  roadWidth: 4,
  sidewalk: 1.2,
  oneway: false,
  house: {
    width: [4, 6], floors: [3, 5], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#c2a88f', '#b8c0b4'],
    weathering: 0.55, balcony: 0.35, shutters: 0.45, ac: 0.4, plants: 0.4,
  },
  shops: {
    kinds: ['tiệm tạp hóa', 'quán ăn'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán Ăn'],
    awning: 0.5, lanterns: 0.2, open: 0.5,
  },
  street: {
    wires: 0.7, parkedScooters: 0.5, stools: 0.2, vendors: 0.15,
    trees: 0.55, lanternsAcross: false,
  },
  landmarks: [],
  notes: 'Ngõ 112.8 m cls service: lộ 4 m (= width OSM, default 7 sai) lề mòn 1.2 m; rw 4 < 6.6 → narrow: hàng parkedScooters sát lề, decor placeItems lat inward. trees 0.55 >= 0.35 → có hàng cây. Nhà ống 3-5 tầng palette kem/xám/rêu như shot. White-scooter color = engine SCOOT_COLORS (street.js CONTENDED, KZ46 chờ fp3) → FINDING, không đụng.',
};