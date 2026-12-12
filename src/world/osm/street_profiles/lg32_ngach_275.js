// Ngách 275 Ngõ Văn Chương — LG32 (12/12): ngách ~76 m cls 5,
// (-1653,914)->(-1646.5,869)->(-1616.5,864), tile t_-4_1; baked rows[197,198,200]
// service width 4 GIU NGUYEN (profile roadWidth 0). streets.json names[1371].
// Goc loi scout "ket cau tuong/duong mo, nhoa" + thieu chi tiet:
// khong profile nao dang ky 'van chuong' -> profileAt roi DEF.outer (real:false)
// -> street.js:1647 plan le generic (khong sign/plant/gan/cart), shopSt MP13
// false (khong lanterns/awning/sign boards), wires skip (street.js:1018),
// treeLines(0.35) bo qua (BASE trees 0.2). Profile nay bat lai street-life +
// shops den hieu + awning + chau cay le theo GD/064, GD/060, GD/061, DOISONG 014/069.
// "Texture mo, nhoa" = speckle toan cuc 21_textures.js (anisotropy da 4 o :17/:371)
// + tuong = vertex color template -> FINDING toan cuc, PHIẾU_LG32.md, khong sua o day.
export default {
  name: 'Ngách 275 Ngõ Văn Chương',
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
  // trees 0.3 < treeLines min 0.35: width baked 4, roadWidth 0 -> treeLines
  // fallback 10 (profiles.js:251) se trong than cay vao tuong (offset 6.5 m);
  // hẻm hep thay bằng chau cay le qua plan 'plant' (house.plants 0.5, DOISONG 069).
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.3, trees: 0.3, vendors: 0.25, lanternsAcross: false },
  landmarks: [],
  notes: 'LG32: ngach 76 m width baked 4 giu nguyen OSM; houses tu slug 275-ngo-van-chuong. Chi tiet: backlog_claims/LG32/PHIEU_LG32.md.',
};