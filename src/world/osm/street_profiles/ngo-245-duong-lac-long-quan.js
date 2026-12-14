// Ngõ 245 Đường Lạc Long Quân (LE11): ngõ-plaza gạch xám 4 m; slab sage 2
// tầng mái hồi; slab kem shutter nâu 5 tầng; mustard tan 5 tầng; olive 2 tầng;
// xanh xám 6 tầng; moss green 4 tầng mái hồi; kiosk xanh + mái sọc xanh trắng.
// PHIẾU ĐỐI CHIẾU ≥5 ảnh play-v10 cùng phố (KHÔNG nhóm MO_TA -> grep 0 ->
// ruling 17:00 ảnh gần nhất theo camera): p-ngo-245-duong-lac-long-quan-1
// (0 m, scout), p-ngach-175-42 (39.6 m), p-ngach-89-38 (91.7 m),
// p-hem-89-38-62 (95.1 m), p-ngach-8-ngo-245 (119.7 m).
// Màu hex: plaza gạch xám #9a9284; cobalt gạch #3a4a6a; đường nâu tối
// #3a2a1a; sage #8aa89a; kem shutter nâu #d8cfa8; mustard tan #b09a6a; olive
// #8a8a5a; xanh xám #4a6a8a; moss #3a7a3a; teal #4a7a7a; kiosk #4a7a7a +
// sọc mái #3a5a8a/#e8e8e0; scooter đỏ #a02020; scooter than #2a2a2a.
// Số tầng: slab 3-6; mái hồi 2-4. Chi tiết bắt buộc: shutter nâu trên
// slab kem; kiosk mái sọc; cửa sổ khung kem.
// SAI scout (2/10): "xe máy để ngổn ngang" = engine xếp scooter thành hàng
// thẳng một màu (scout: 6 xe đỏ liền nhau lề trái + 6 xe than giữa ngõ;
// ngach-175-42 cũng hàng xe kem xa xa) -> color+row engine-wide (họ LB59
// charcoal) -> FINDING báo lead chờ ruling; profile giảm parkedScooters
// 0.3->0.15, stools 0.05, vendors 0 để ngõ bớt ngổn ngang.
export default {
  name: 'Ngõ 245 Đường Lạc Long Quân',
  aliases: ['Ngõ 245 Lạc Long Quân'],
  refs: ['p-ngo-245-duong-lac-long-quan-1', 'p-ngach-175-42-duong-lac-long-quan-1', 'p-ngach-89-38-duong-lac-long-quan-1', 'p-hem-89-38-62-duong-lac-long-quan-1', 'p-ngach-8-ngo-245-duong-lac-long-quan-1'],
  roadWidth: 4.0,
  sidewalk: 1.2,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 6], depthy: 'mid', roof: ['tile', 'flat'],
    palette: ['#8aa89a', '#d8cfa8', '#b09a6a', '#8a8a5a', '#4a6a8a', '#3a7a3a'],
    weathering: 0.45, balcony: 0.25, shutters: 0.35, ac: 0.25, plants: 0,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0.15, lanterns: 0.1, open: 0.3 },
  street: { wires: 0.4, parkedScooters: 0.15, stools: 0.05, trees: 0.25, vendors: 0, lanternsAcross: false },
  landmarks: [],
  notes: 'Ngõ-plaza Lạc Long Quân 4 m gạch xám: slab 3-6 tầng sage/kem shutter/mustard/olive/xanh xám + moss mái hồi; SAI scout: scooter xếp hàng thẳng một màu (đỏ + than) = engine row placement -> FINDING lead; profile giảm parkedScooters 0.15; tile t_-10_-6 0 building/60m data-gap.',
};