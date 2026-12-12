// Ngách 12/2 Phố Đặng Thai Mai — LF29 (12/12): ngách ~205 m, world
// (-3006.5,-3986.0)->(-2980.5,-3948.5) (roads[7496] cls 5) nối
// (-2980.5,-3948.5)->(-2905.0,-3809.0) (roads[8521] cls 4), tile t_-6_-8
// rows[74,75] service width 4 + rows[9,10,121] residential width 5.5 baked
// (giữ nguyên, KHÔNG đặt roadWidth). streets.json names[2306].
// Gốc rễ lỗi scout "thiếu các chi tiết nhỏ như biển số nhà, đèn":
// dang-thai-mai.js chỉ đăng ký 'Phố Đặng Thai Mai' nên tên ngách rơi DEF.outer
// (real:false) -> street.js:1647 plan lề generic (không sign/plant/gan/cart),
// shopSt MP13 false (không lanterns/awning/sign boards), wires skip,
// treeLines(0.35) bỏ qua (BASE trees 0.2). Profile này bật lại street-life +
// shops đèn hiệu + awning + chậu cây lề theo ảnh GD/064, GD/060, GD/061, DOISONG 014/069.
// "Hoạ tiết nhiễu" (speckle 21_textures.js) + "biển số nhà" (engine không có)
// là FINDING toàn cục -> PHIẾU_LF29.md mục 2, 3, không sửa ở đây.
export default {
  name: 'Ngách 12/2 Phố Đặng Thai Mai',
  aliases: [],
  refs: [],
  roadWidth: 0,
  sidewalk: 1.0,
  oneway: false,
  house: {
    width: [3.5, 6], floors: [2, 4], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#f0ead8', '#e8e4da', '#e0d6c0', '#d8d5cc', '#c8cdd0'],
    weathering: 0.4, balcony: 0.4, shutters: 0.35, ac: 0.4, plants: 0.5,
  },
  shops: {
    kinds: ['quán nước', 'cửa hàng tạp hóa'],
    signStyle: 'board-over-door',
    names: ['Quán Nước', 'Tạp Hóa', 'Cửa Hàng'],
    awning: 0.4, lanterns: 0.3, open: 0.55,
  },
  // trees 0.3 < treeLines min 0.35: ngách hai đoạn width baked 4/5.5 khác nhau,
  // profile một giá trị roadWidth 0 -> treeLines fallback width 10 (scenery
  // offset w/2+1.5) sẽ trồng thân cây vào tường; hẻm hẹp thay bằng chậu cây lề
  // qua plan 'plant' (AP.house.plants 0.5, ảnh DOISONG 069).
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.3, trees: 0.3, vendors: 0.25, lanternsAcross: false },
  landmarks: [],
  notes: 'LF29: ngách 205 m hai đoạn width baked 4/5.5 giữ nguyên OSM; houses từ slug có sẵn 12-2-pho-dang-thai-mai. Chi tiết: backlog_claims/LF29/PHIEU_LF29.md.',
};