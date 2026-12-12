// Phố Hàng Gai — street profile, group A (format: profiles.js).
// GH120 12/12/2026: chỉnh theo 5 ảnh stock PHO_Hang_Gai đã đọc (002, 004, 006,
// 011, 012) + phiếu đối chiếu trong claim dir. Kinds giữ nghề lụa/vải + thêm
// thêu (84 Hàng Gai); names hư cấu (không chép biển thật trong ảnh).
// GX84 (12/12) fidelity pass: stock/anh_goc/PHO_Hang_Gai — 10 ảnh đọc trực
// tiếp 001-008,011,012 (cổ thụ giữa nhà 002/011, xe đẩy lòng đường 008,
// graffiti tường kem 012, cục nóng mặt tiền 003/004/006); no brands added.
// Re-cut 12/12 trên tip sống: UNION với GH120 (giữ floors/palette/balcony/
// plants/parkedScooters/stools/kinds thêu của GH120; chỉ đè ac + trees +
// vendors + notes theo ảnh của GX84).
export default {
  name: 'Phố Hàng Gai',
  aliases: [],
  refs: ['stock/anh_goc/PHO_Hang_Gai/ 002,004,006,011,012 (12/12/2026)'],
  district: 'oq',
  roadWidth: 5.5, sidewalk: 0.8,
  oneway: false,
  house: { width: [3.4, 4.8], floors: [2, 4], depthy: 'deep',
    roof: ['tile', 'flat-tank'], palette: ['#eedc82', '#f5f5dc', '#eae6d8', '#e1c16e'], weathering: 0.55,
    balcony: 0.3, shutters: 0.5,
    // GX84 BUG9604: ảnh 006 (2-4 cục nóng/tầng), 003/004 (1-2 cục/tầng) —
    // houses.js p/tầng = ac*0.5*S.D+0.03 -> 0.5 cho ~0.28/tầng, không quá tải
    // (GH120 đặt 0.3; GX84 nâng theo ảnh, phần còn lại của house giữ GH120).
    ac: 0.5, plants: 0.3 },
  shops: { kinds: ['lụa', 'vải', 'khăn', 'thêu'], signStyle: 'both', names: ['Lụa Gai', 'Vải Hà', 'Khăn Ràng'],
    awning: 0.88, lanterns: 0.3, open: 0.6 },
  street: { wires: 0.95, parkedScooters: 0.6, stools: 0.3,
    // GX84 BUG9601: trees 0.05 -> 0.9 (dưới 0.35 treeLines KHÔNG vẽ —
    // profiles.js treeLines(0.35)); ảnh 001/003/004/006/007 hàng tán dọc
    // đường + 002/011 cổ thụ giữa nhà (2 cây trong gp03 + hàng xacu scenery).
    // BUG9603: vendors 0.15 -> 0.7 (slice gan/cart street.js rộng hơn; ảnh
    // 008 xe đẩy giữa lòng đường, 001/005 người lẫn dòng xe — xe tĩnh thêm
    // trong gp03, phần động thuộc GX61/25_traffic.js KHÔNG đụng).
    trees: 0.9, vendors: 0.7, lanternsAcross: false },
  notes: 'Phố lụa + thêu, ban công gỗ/đá tầng 2-3, tường vàng ngả ố (theo ảnh 12/12); '
    + 'vòm cây cổ thụ + xe đẩy lòng đường (GX84 theo ảnh).',
};