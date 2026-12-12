// Ngõ 140 Phố Nghĩa Dũng (LD54): ngõ-plaza gạch xám ~4 m; slab xanh rêu 5-6
// tầng ban công rust; slab kem sage 5 tầng; moss green 4-5 tầng mái hồi; xám
// xanh 5 tầng; nhà cấp 4 mái hồi mustard/olive 1-2 tầng; shop vàng 2 tầng.
// PHIẾU ĐỐI CHIẾU ≥5 ảnh play-v10 cùng phố (KHÔNG nhóm MO_TA -> grep 0 kết
// quả -> ruling 17:00 ảnh gần nhất theo camera): p-ngo-140-pho-nghia-dung-1
// (0 m, scout), p-ngo-109 (28.4 m), p-ngo-111 (30.3 m), p-ngo-121 (34.1 m),
// p-ngo-107 (38.6 m). p-ngach-140-2 (8.1 m) = tường đen kín, KHÔNG dùng.
// Màu hex: nền plaza gạch xám #9a9284; đường nâu tối #4a3626; xanh rêu đậm
// #3a5a3a; ban công rust #a04a30; kem sage #b8bc9a; moss green #4a8a4a; xám
// xanh #7a8a8a; xanh xám #4a5a7a; xám đậm #5a6a7a; mustard #b0a04a; olive
// #a09a4a; shop vàng #c9c04a; xe máy xanh #2a4a9a. Số tầng: slab 4-6; cấp 4
// mái hồi 1-2. Mái: hồi ngói cho cấp 4; phẳng cho slab. Chi tiết bắt buộc:
// cửa sổ khung kem trên slab xám đậm; ban công rust hộp; scooter xanh đỗ lề.
// SAI scout (2/10): vật màu đen lơ lửng giữa không trung giữa ngõ = họ vật
// lơ lửng engine (cầu trắng + chậu terracotta + tán topiary LC38/LC60/LD38/
// LD19); nguồn mesh không gate profile -> FINDING báo lead chờ ruling.
// Giảm clutter giữa ngõ bằng profile: shops kinds [], vendors 0, plants 0.
export default {
  name: 'Ngõ 140 Phố Nghĩa Dũng',
  aliases: ['Ngõ 140 Nghĩa Dũng'],
  refs: ['p-ngo-140-pho-nghia-dung-1', 'p-ngo-109-pho-nghia-dung-1', 'p-ngo-111-pho-nghia-dung-1', 'p-ngo-121-pho-nghia-dung-1', 'p-ngo-107-pho-nghia-dung-1'],
  roadWidth: 4.0,
  sidewalk: 1.2,
  oneway: false,
  house: {
    width: [5, 10], floors: [4, 6], depthy: 'mid', roof: ['tile', 'flat'],
    palette: ['#3a5a3a', '#b8bc9a', '#4a8a4a', '#7a8a8a', '#4a5a7a', '#b0a04a'],
    weathering: 0.45, balcony: 0.3, shutters: 0.25, ac: 0.25, plants: 0,
  },
  shops: { kinds: [], signStyle: 'board-over-door', names: [], awning: 0.1, lanterns: 0.1, open: 0.3 },
  street: { wires: 0.4, parkedScooters: 0.3, stools: 0.1, trees: 0.3, vendors: 0, lanternsAcross: false },
  landmarks: [],
  notes: 'Ngõ-plaza Nghĩa Dũng 4 m gạch xám: slab 4-6 tầng kem sage/xanh rêu/xám xanh + cấp 4 mái hồi mustard; SAI scout: vật đen lơ lửng giữa ngõ = họ vật lơ lửng engine-wide -> FINDING lead chờ ruling; shops[] để loại canopy giữa ngõ.',
};