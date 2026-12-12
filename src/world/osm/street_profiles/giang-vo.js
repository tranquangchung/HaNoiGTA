// Phố Giảng Võ — trục dân cư nối Phố Nguyễn Thái Học vào khu Giảng Võ (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu dân cư cũ Ba Đình/Kim Mã; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Giảng Võ',
  aliases: ['Đường Giảng Võ'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#cbb894', '#d8d5cc', '#b8c0b4', '#c8cdd0'],
    weathering: 0.5, balcony: 0.45, shutters: 0.5, ac: 0.45, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'văn phòng', 'tiệm photo'],
    signStyle: 'both',
    names: ['Quán Phở', 'Cửa hàng', 'Văn phòng', 'Tiệm Photo'],
    awning: 0.4, lanterns: 0.15, open: 0.5,
  },
  // Q09 (2026-12-11): trees 0.35 — sparse tree line at the treeLines threshold.
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, trees: 0.35, lanternsAcross: false },
  landmarks: ['Giao Phố Nguyễn Thái Học ở đầu phía tây-nam', 'Đoạn giữa dân cư yên tĩnh, nhiều ngõ nhỏ hai bên', 'Hồ Giảng Võ cạnh tổ hợp công trình lớn (PH31)'],
  notes: 'Dân cư cũ: nhà ống 3-7 tầng màu kem/xám xen block, lộ 16 m lề 4 m, shop nhỏ mặt đường, dây điện khá dày. Round 1 (-2495,-177 hdg 2.22): lộ xám hẹp, bên phải dãy slab 4-5 tầng pastel (vàng/hồng/xanh) cửa chớp + sau lưng là tổ hợp mái trắng khổng lồ công trình lớn (landmark khu Giảng Võ), bên trái parcel nâu trống trải dài + slab thấp chân trời; cờ xanh cột bên lề trái, chậu cây góc phải; tam giác trắng artifact mép lộ. Air: mái trắng hình sao/cross của tổ hợp lớn giữa parcel nâu, lưới lộ xám + slab rải rác; giữ roadWidth 16 floors 3-7 (tổ hợp landmark cao hơn nhà ở thường). Round 2 (-2400,-254 hdg -0.87): ngược chiều — tổ hợp slab trắng-xanh cao 4-5 tầng mái nghiêng bên trái, dãy slab 4-5 tầng pastel kéo dài bên phải, hai bên lộ toàn parcel nâu mới san lấp, tam giác trắng artifact mép lộ; air: lưới lộ xám xuyên parcel nâu + mái trắng dài công trình, mảng tường xám không texture ở góc trên (artifact/landmark). Giữ nguyên số liệu. PH31 (hint khu tập thể + hồ): giữ nguyên số liệu field-verified; decor 301 -> 80 (biển hiệu dân cư 13, đèn 12, chậu cây 14, scooter 14, 3 quán nhỏ, 3 bus stop) + 8 ghế đá ghe_da trên dãy chord gần nhất điểm quan sát tổ hợp (-2450,-210) Round 1/2 — hồ và tổ hợp là landmark/engine, decor không dựng kết cấu hồ; mix nhà kt_block 0.56 + md_tube 0.36 + alley 0.08 đúng hint khu tập thể.',
};