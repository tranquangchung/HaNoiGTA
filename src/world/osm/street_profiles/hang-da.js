// Phố Hàng Da — street profile, group A2 (MAP_STREETS.md Đợt 2).
// GX66 (WAVE 93): chỉnh theo 6 ảnh thật đã đọc stock/anh_goc/PHO_Hang_Da/
// (001/002/003/010/012/013 — GX66_PHIEU.md): tường kem/be ố màu, cửa chớp
// gỗ xanh rêu, biển hộp đèn ngang trên cửa, dây điện chằng chịt, cây bóng
// mát vòm xanh mép vỉa hè, xe máy đậu dày + kinh doanh sát đường.
// GH114: retuned from stock/anh_goc/PHO_Hang_Da photos (003/010/012/013/
// 017 seen with eyes + MO_TA rest) — awning/open/parked/vendors up, shop
// names genericized per WAVE9/GX72 (no real brands); see claim phieu doi
// chieu. GX66 levers kept (palette/floors/shutters/ac/plants/trees 0.55).
export default {
  name: 'Phố Hàng Da',
  aliases: [],
  refs: ['anh_goc/PHO_Hang_Da/001,002,003,010,012,013.jpg (GX66 phiếu)',
    'anh_goc/PHO_Hang_Da/003,010,012,013,017.jpg (GH114 phiếu)'],
  district: 'oq',
  roadWidth: 6, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.2, 4.4], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#e6d5a8', '#f0e8cc', '#d8cba8', '#c2b280'], weathering: 0.6,
    balcony: 0.3, shutters: 0.65, ac: 0.4, plants: 0.45 },
  shops: { kinds: ['thời trang', 'da giày', 'túi', 'in ấn'], signStyle: 'both', names: ['Tiệm Thời Trang', 'Tiệm Da Giày', 'Túi Xách Da', 'In Ấn Quảng Cáo', 'Tiệm May', 'Trà Chanh'],
    awning: 0.7, lanterns: 0.3, open: 0.85 },
  street: { wires: 0.95, parkedScooters: 0.95, stools: 0.35,
    trees: 0.55, vendors: 0.55, lanternsAcross: true },
  notes: 'Phố thời trang + da giày + túi xách Hàng Da; nhà ống 3-4 tầng tường kem ố, ban công sắt đen tầng 2, biển hộp đèn ngang; vỉa hè hẹp xe máy đậu dày + hàng quán sát đường; cây bóng mát vòm xanh.',
};
