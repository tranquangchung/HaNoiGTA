// Phố Kim Mã — đại lộ Ba Đình nối nút Đào Tấn - Kim Mã (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng đại lộ đô thị; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Kim Mã',
  aliases: ['Đường Kim Mã'],
  refs: [],
  roadWidth: 24,
  sidewalk: 6,
  oneway: false,
  house: {
    width: [7, 14], floors: [4, 9], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#d8d5cc', '#c2c8cc', '#e4e0d4', '#cbb894', '#b8c0b4'],
    weathering: 0.35, balcony: 0.6, shutters: 0.4, ac: 0.65, plants: 0.5,
  },
  shops: {
    kinds: ['khách sạn', 'văn phòng', 'nhà hàng', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Khách sạn', 'Văn phòng Công ty', 'Nhà hàng', 'Cửa hàng'],
    awning: 0.3, lanterns: 0.1, open: 0.6,
  },
  // Q09 (2026-12-11): trees 0.4 — boulevard tree line (scenery.js treeLines min 0.35;
  // the inherited outer default 0.2 drew no trees along Kim Mã). Other numbers unchanged.
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.05, vendors: 0.1, trees: 0.4, lanternsAcross: false },
  landmarks: ['Giao Phố Đào Tấn ở đoạn giữa phía đông', 'Trục đại lộ xen biệt thự cũ và block mới'],
  notes: 'Đại lộ đô thị: block 4-9 tầng xen biệt thự cũ, lộ 24 m lề 6 m, khách sạn/văn phòng mặt đường, dây điện ít. Round 1 (-3830,-178 hdg 1.59): lộ đại lộ xám rộng ~24 m không vạch tim kéo dài tận chân trời, hai bên toàn parcel nâu superblock trống trải, dãy slab 5-9 tầng pastel tập trung ở trung cảnh hai bên, slab cao hơn gần mép phải; nút Đào Tấn hiện trên minimap là trục vàng; hộp xám bay artifact trên trời; tam giác trắng mép lộ. Air: lưới lộ xám xuyên parcel nâu khổng lồ, lộ chính có vạch chéo + manhole chi tiết mặt đường. Giữ roadWidth 24 floors 4-9 (slab trung cảnh cao 6-8 tầng, đúng dải đại lộ). Round 2 (-3829,-179 hdg -1.55, cùng điểm vòng 1 nhìn ngược — điểm dịch phía tây -3940,-173 rơi lên parcel đất vì trục uốn, đã bỏ): lộ xám + nút giao tiền cảnh, parcel nâu trống hai bên, trung cảnh slab 5-8 tầng pastel + slab tháp vàng cao nhất giữa tầm nhìn, slab trắng dài bên phải + cột đèn, biển xanh "NGÕ 469 PHỐ KIM MÃ", xe máy đỏ ven lề phải; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};