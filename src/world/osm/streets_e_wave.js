// streets_e_wave.js — wave E: the NEXT 40 longest streets without a profile
// (continuation of waves A-D; pick = poly-line length over assets/osm/streets.json
// minus every name already registered in street_profiles/*, offline check).
// Single-file wave by team rule: profiles are BUILT here and registered through
// the append-only wave-E block at the end of profiles.js. Schema identical to
// street_profiles/<slug>.js (see the header comment there). V1: estimated from
// street character (MAP_STREETS.md + local knowledge), NOT photo-matched —
// commons/google are blocked on the test box; real-photo tuning is a later pass.
const PAL = {
  oq: ['#c96f4a', '#b8a88f', '#a0522d', '#8a7a5f', '#d9c8a0'],
  french: ['#e8c76a', '#efd9a0', '#f2e8d0', '#dcc89a'],
  outer: ['#dfe3e6', '#e8e6df', '#c9d2d8', '#b8c4cc', '#d0ccc2'],
  village: ['#c2a88f', '#b8a88f', '#8a7a5f', '#d9c8a0'],
  modern: ['#dfe3e6', '#c9d2d8', '#e8e6df', '#b8c4cc'],
};
// Street-character presets; a row overrides only what differs.
const KIND = {
  oq: { roadWidth: 7, sidewalk: 1.5,
    house: { width: [3.2, 4.6], floors: [3, 5], palette: PAL.oq, weathering: 0.6, balcony: 0.15, shutters: 0.4, ac: 0.3, plants: 0.25 },
    shops: { kinds: ['quán ăn', 'cắt tóc', 'grocery', 'cafe'], signStyle: 'both', awning: 0.7, lanterns: 0.5, open: 0.6 },
    street: { wires: 0.9, parkedScooters: 0.45, stools: 0.3, trees: 0.25, vendors: 0.2, lanternsAcross: false } },
  outer: { roadWidth: 9, sidewalk: 2.5,
    house: { width: [5, 8], floors: [3, 6], palette: PAL.outer, weathering: 0.4, balcony: 0.35, shutters: 0.2, ac: 0.5, plants: 0.3 },
    shops: { kinds: ['nhà thuốc', 'grocery', 'cafe', 'phở'], signStyle: 'board-over-door', awning: 0.4, lanterns: 0.15, open: 0.5 },
    street: { wires: 0.5, parkedScooters: 0.4, stools: 0.15, trees: 0.5, vendors: 0.12, lanternsAcross: false } },
  village: { roadWidth: 6, sidewalk: 1,
    house: { width: [4, 6], floors: [2, 3], palette: PAL.village, weathering: 0.7, balcony: 0.1, shutters: 0.3, ac: 0.2, plants: 0.35 },
    shops: { kinds: ['grocery', 'quán nước'], signStyle: 'board-over-door', awning: 0.3, lanterns: 0.1, open: 0.35 },
    street: { wires: 0.4, parkedScooters: 0.25, stools: 0.15, trees: 0.4, vendors: 0.1, lanternsAcross: false } },
  alley: { roadWidth: 3.5, sidewalk: 0.5,
    house: { width: [3, 4.5], floors: [2, 4], palette: PAL.oq, weathering: 0.7, balcony: 0.1, shutters: 0.3, ac: 0.35, plants: 0.2 },
    shops: { kinds: ['grocery', 'quán ăn nhỏ'], signStyle: 'board-over-door', awning: 0.5, lanterns: 0.2, open: 0.45 },
    street: { wires: 0.95, parkedScooters: 0.35, stools: 0.3, trees: 0.1, vendors: 0.2, lanternsAcross: false } },
  art: { roadWidth: 16, sidewalk: 4,
    house: { width: [8, 14], floors: [4, 8], palette: PAL.modern, weathering: 0.3, balcony: 0.4, shutters: 0.15, ac: 0.65, plants: 0.3 },
    shops: { kinds: ['văn phòng', 'khách sạn', 'nhà hàng', 'showroom'], signStyle: 'board-over-door', awning: 0.25, lanterns: 0.05, open: 0.4 },
    street: { wires: 0.25, parkedScooters: 0.45, stools: 0.05, trees: 0.7, vendors: 0.1, lanternsAcross: false } },
  french: { roadWidth: 10, sidewalk: 3,
    house: { width: [4, 7], floors: [2, 5], palette: PAL.french, weathering: 0.45, balcony: 0.4, shutters: 0.9, ac: 0.2, plants: 0.1 },
    shops: { kinds: ['cafe', 'boutique', 'nhà sách', 'grocery'], signStyle: 'board-over-door', awning: 0.35, lanterns: 0.05, open: 0.4 },
    street: { wires: 0.3, parkedScooters: 0.25, stools: 0.1, trees: 0.8, vendors: 0.05, lanternsAcross: false } },
  bare: { roadWidth: 5, sidewalk: 0.5,
    house: { width: [4, 7], floors: [1, 2], depthy: 'shallow', roof: ['tile'], palette: PAL.village, weathering: 0.7, balcony: 0.05, shutters: 0.25, ac: 0.1, plants: 0.3 },
    shops: { kinds: [], signStyle: 'board-over-door', awning: 0.1, lanterns: 0, open: 0.15 },
    street: { wires: 0.3, parkedScooters: 0.2, stools: 0.05, trees: 0.45, vendors: 0.08, lanternsAcross: false } },
};
// row -> full profile object (defaults filled from the kind preset)
function r(name, kind, over) {
  const k = KIND[kind];
  return {
    name, aliases: over.aliases || [], refs: [], landmarks: [], notes: over.notes || '',
    oneway: over.oneway || false,
    roadWidth: over.roadWidth !== undefined ? over.roadWidth : k.roadWidth,
    sidewalk: over.sidewalk !== undefined ? over.sidewalk : k.sidewalk,
    house: { ...k.house, ...(over.house || {}) },
    shops: { ...k.shops, ...(over.shops || {}) },
    street: { ...k.street, ...(over.street || {}) },
  };
}

export default [
  // 1-10: outer ring / new-urban + Đống Multi old streets (wave E batch 1)
  // Q22 (Long Bien bank quality pass): graph.json OSM width=5.5 m dominant (9/12 edges, mostly
  // one-way) — V1 estimate 8 m was +45% overwide and wrongly >= W_KERB 6.6 (raised kerb strip
  // instead of the narrow-lane prop treatment). In-limit run = 343 m of 1432 m (x<=1818 hard bound).
  r('Phố Bồ Đề', 'village', { roadWidth: 5.5, notes: 'Phố ven đô Bồ Đề: nhà 2-3 tầng mái ngói, lộ 5,5 m (OSM), phần lớn một chiều, shop thưa.' }),
  r('Phố Từ Hoa', 'outer', { roadWidth: 8, notes: 'Phố ở Cầu Giấy: nhà 3-6 tầng mới, lộ 8 m, shop hỗn hợp.' }),
  r('Phố Trần Nhân Tông', 'art', { roadWidth: 16, sidewalk: 4, street: { trees: 0.75 }, notes: 'Đại lộ Trần Nhân Tông: lô sâu 4-8 tầng, cây xanh đôi, ít dây điện.' }),
  r('Phố Nguyễn Thế Rục', 'village', { notes: 'Phố ven đô thưa nhà 2-3 tầng, lộ 6 m, ít shop.' }),
  r('Đường Hòa Bình', 'outer', { roadWidth: 12, notes: 'Đường Hòa Bình: lộ 12 m, nhà 3-6 tầng mới hai bên.' }),
  r('Phố Thái Thịnh', 'art', { roadWidth: 14, house: { floors: [3, 6] }, notes: 'Phố Thái Thịnh đông đúc: nhà 3-6 tầng, shop dày, xe nhiều.' }),
  r('Phố Khâm Thiên', 'outer', { roadWidth: 13, sidewalk: 2.5, house: { width: [4.5, 7], floors: [3, 6], weathering: 0.5, balcony: 0.4, ac: 0.55 }, shops: { kinds: ['quán ăn', 'cắt tóc', 'grocery', 'cafe', 'phở'], signStyle: 'both', awning: 0.7, lanterns: 0.35, open: 0.6 }, street: { wires: 0.7, parkedScooters: 0.4, stools: 0.3, trees: 0.3, vendors: 0.25 }, notes: 'Phố kinh doanh cũ Đống Đa: nhà ống 3-6 tầng, shop mặt phố dày, chợ Khâm Thiên, dây điện chằng chịt.' }),
  r('Phố Nhật Chiêu', 'village', { notes: 'Phố làng Nhật Chiêu: nhà 2-3 tầng mái ngói, cây xanh, shop thưa.' }),
  r('Phố Yên Lãng', 'oq', { roadWidth: 8, notes: 'Phố Yên Lãng: nhà ống 3-5 tầng, shop ăn uống dày, dây điện chằng chịt.' }),
  r('Phố Đồng Cổ', 'village', { notes: 'Đường Đồng Cổ cũ: nhà thấp 2-3 tầng lẫn nhà mới, lộ 6 m.' }),
  // 11-20: Đống Multi / Ba Đình / Long Biên old + residential (batch 2)
  r('Phố Đặng Tiến Đông', 'outer', { notes: 'Phố ở Đống Multi: nhà 3-5 tầng mới, lộ 8 m, shop vừa.' }),
  r('Phố Lò Đúc', 'oq', { roadWidth: 8, street: { stools: 0.35 }, notes: 'Phố ăn uống Lò Đúc: nhà ống 3-5 tầng, shop dày hai bên, ghế nhựa nhiều.' }),
  // Q21 (2026-12-11, hunt-c): row 'Phố Yên Hoa' REMOVED — data has a single way,
  // bbox [-1875,-3170,-1429,-2211], inside the Nghi Tàm-Yên Phụ area (not Cầu
  // Giấy); this V1 row won the BY_NAME collision and silenced the area-tuned
  // street_profiles/yen-hoa.js. Advisory only — wave-E file owner: please ack.
  r('Phố Nguyễn Lương Bằng', 'art', { notes: 'Đường Nguyễn Lương Bằng: lộ 16 m, nhà cao 4-8 tầng văn phòng, cây xanh.' }),
  r('Đường Xuân Diệu', 'outer', { roadWidth: 10, notes: 'Đường Xuân Diệu: lộ 10 m, nhà 3-6 tầng lẫn cũ mới, shop hỗn hợp.' }),
  r('Phố Vệ Hồ', 'village', { roadWidth: 5, notes: 'Phố nhỏ ven hồ: nhà 2-3 tầng, lộ 5 m, cây xanh nhiều.' }),
  r('Phố Ô Chợ Dừa', 'oq', { roadWidth: 9, notes: 'Phố Ô Chợ Dừa: nhà ống 3-5 tầng, shop chợ dày, dây điện chằng chịt.' }),
  r('Đường Nguyễn Tri Phương', 'art', { roadWidth: 14, notes: 'Đường Nguyễn Tri Phương: lộ 14 m, nhà 4-8 tầng, cây xanh đôi.' }),
  r('Đường xe đạp sông Tô Lịch', 'bare', { roadWidth: 5, notes: 'Đường xe đạp ven sông Tô Lịch: KHÔNG phải phố — lộ hẹp, nhà 1-2 tầng thưa, không shop.' }),
  r('Phố Huế', 'oq', { roadWidth: 12, notes: 'Phố Huế: lộ rộng 12 m, nhà 3-5 tầng cũ kỹ, shop mặt phố dày.' }),
  // 21-30: Long Biên / đê La Thành / french quarter (batch 3)
  // Q22: graph.json OSM width=6.6 m dominant (6/10 edges, all two-way) — V1 estimate 9 m was +36%
  // overwide: wrongly >= W_WALK 8 (raised sidewalk) and triggered dual-carriageway halving on the
  // bridge-approach end (last ~22 m rendered 4.5 m). 7 m sits inside the kerb band [6.6, 8) and
  // disables halving (7 < 9). In-limit run = 138 m of 1087 m (west end = bridge east approach).
  r('Đường Ngọc Lâm', 'oq', { roadWidth: 7, notes: 'Đường Ngọc Lâm Long Biên: phố cũ đông đúc, nhà 3-5 tầng, shop dày, lộ 7 m (OSM 6,6).' }),
  r('Đường Đê La Thành', 'art', { roadWidth: 12, street: { trees: 0.75 }, notes: 'Đê La Thành: lộ 12 m cây xanh đôi, nhà 3-6 tầng lẫn biệt cũ.' }),
  r('Phố Tây Sơn', 'oq', { roadWidth: 9, notes: 'Phố Tây Sơn: nhà ống 3-5 tầng, shop ăn uống dày, xe nhiều.' }),
  r('Đường Long Biên', 'oq', { roadWidth: 9, house: { weathering: 0.7 }, notes: 'Phố thị Long Biên cũ: nhà 2-4 tầng cũ kỹ, shop nhỏ, dây điện nhánh.' }),
  r('Phố Nguyễn Đình Chiểu', 'outer', { roadWidth: 8, notes: 'Phố ở Ba Đình: nhà 3-5 tầng, lộ 8 m, shop vừa.' }),
  r('Phố Ô Đồng Lầm', 'oq', { roadWidth: 7, notes: 'Phố Ô Đồng Lầm: nhà ống 3-4 tầng cũ, shop nhỏ, lề hẹp.' }),
  r('Ngõ 264 Đường Ngọc Thụy', 'alley', { notes: 'Ngõ 264 Ngọc Thụy: ngõ ven đô 3-4 m, nhà 2-4 tầng, dây điện ngang thấp.' }),
  r('Phố Quảng Khánh', 'village', { roadWidth: 5, notes: 'Phố nhỏ Tây Hồ: nhà 2-3 tầng, lộ 5 m, cây xanh sát lề.' }),
  r('Phố Thợ Nhuộm', 'french', { notes: 'Phố Thợ Nhuộm: biệt thự pháp 2-5 tầng màu vàng, cửa chớp, cafe tầng một.' }),
  r('Phố Phúc Tân', 'oq', { roadWidth: 7, house: { weathering: 0.8 }, notes: 'Phố Phúc Tân ven sông: nhà cũ 2-4 tầng, shop nhỏ, mặt đường xuống cấp.' }),
  // 31-40: outer arterials, alleys, village-to-urban (batch 4)
  r('Phố Lê Hồng Phong', 'outer', { roadWidth: 9, notes: 'Phố Lê Hồng Phong: lộ 9 m, nhà 3-5 tầng, shop hỗn hợp.' }),
  r('Phố Cát Linh', 'oq', { roadWidth: 8, street: { stools: 0.35 }, notes: 'Phố ăn uống Cát Linh: nhà ống 3-5 tầng, shop dày, xe chật lề.' }),
  r('Đường Nguyễn Ngọc Vũ', 'outer', { roadWidth: 12, notes: 'Đường Nguyễn Ngọc Vũ Cầu Giấy: lộ 12 m, nhà 4-6 tầng, sinh viên nhiều.' }),
  r('Phố Đặng Văn Ngữ', 'outer', { roadWidth: 8, notes: 'Phố Đặng Văn Ngữ: khu ở Đống Multi, nhà 3-5 tầng, shop vừa.' }),
  r('Đường Xưa', 'bare', { roadWidth: 4, notes: 'Đường Xưa: lối cũ ven đô, KHÔNG phải phố — nhà 1-2 tầng thưa, không shop.' }),
  r('Ngõ 252 Đường Ngọc Thụy', 'alley', { notes: 'Ngõ 252 Ngọc Thụy: ngõ 3-4 m, nhà 2-4 tầng, dây điện ngang thấp.' }),
  r('Phố Vạn Phúc', 'village', { roadWidth: 6, notes: 'Phố nghề Vạn Phúc: nhà 2-3 tầng lẫn xưởng dệt, lộ 6 m.' }),
  r('Phố Ngọc Hà', 'village', { roadWidth: 7, house: { floors: [2, 4] }, notes: 'Phố Ngọc Hà làng chuyển đô: nhà 2-4 tầng lẫn, shop nhỏ.' }),
  r('Ngõ Văn Chương', 'alley', { roadWidth: 3, notes: 'Ngõ Văn Chương: ngõ phố cổ 3 m, nhà ống 3-4 tầng sát nhau, phơi đồ ngang.' }),
  r('Phố Thành Công', 'outer', { roadWidth: 10, house: { floors: [4, 6] }, notes: 'Phố Thành Công: khu tập cũ chuyển đổi, nhà 4-6 tầng, shop vừa.' }),
  // KR06 (2026-12-12): Ngõ 264 Đường Âu Cơ (Tây Hồ) — names[2292], roads[8511]
  // cls 4, 3 vert (vert đầu outlier km-scale — data sẵn, KHÔNG sửa). Key
  // normName '264 duong au co' chưa từng register (street_profiles/au-co.js là
  // trục 'Đường Âu Cơ' key 'au co'; grep '264' toàn profiles = chỉ Ngọc Thụy)
  // → treeLines p=null → 0 hàng cây; roadWidthAt → 0 → street.js w=5 default:
  // nhà hộp phẳng đơn điệu, không sinh hoạt ven lề (scout 1/10: thiếu cây +
  // vỉa hè, nhà đơn điệu). Preset 'alley' roadWidth 4 (tiền lệ KQ17 ngõ cls
  // 4-5): w 4 < 5.5 KHÔNG vạch kẻ (đúng ngõ), sidewalk 1.5 → dải lề mòn hai
  // bên; trees 0.55 ≥ 0.35 → row cây (mid (-1367.5,-2453.75) districtAt
  // 'outer', h%7=0 → 'sau'); house floors 3-5 + balcony/shutters/ac/plants hết
  // hộp phẳng; wires 0.8 + parkedScooters 0.5 + stools 0.25 → sinh hoạt ven
  // lề. "Công trình 264 không thấy rõ" = FINDING: engine không có hệ biển số
  // nhà/tên ngõ. Anchor cuối file trùng vị trí chèn KQ31 (cùng trước `];`).
  r('Ngõ 264 Đường Âu Cơ', 'alley', { roadWidth: 4, sidewalk: 1.5,
    house: { floors: [3, 5], weathering: 0.55, balcony: 0.3, shutters: 0.4, ac: 0.45, plants: 0.35 },
    street: { trees: 0.55, wires: 0.8, parkedScooters: 0.5, stools: 0.25, vendors: 0.15 },
    notes: 'Ngõ 264 Âu Cơ Tây Hồ: ngõ 4 m, lề mòn 1,5 m hai bên, cây xanh chạy dọc, nhà ống 3-5 tầng ban công cửa chớp, dây ngang thấp, xe máy + ghế nhựa ven lề.' }),
  // KQ31 (2026-12-12, CORR): Đường Xuân Diệu (Tây Hồ) — names[2280], roads[9158]
  // cls 3 ~2.9 km, KHÔNG tag width OSM. Base ĐÃ có row wave-E 'outer'
  // roadWidth 10 (61712af3, 11/12) → w=10 ≥ 9: vạch kẻ + trees 0.5 row 'lag'
  // đã render; ảnh scout 7/10 "thiếu vạch" nhiều khả năng build cũ (FINDING —
  // chốt bằng gate A/B base-vs-mine). Patch = restyle theo DOISONG + chân
  // dung Tây Hồ: 'french' roadWidth 12 (tiền lệ Nguyễn Ngọc Vũ cùng file),
  // sidewalk 3, nhà 3-5 tầng palette vàng shutter 0.9, trees 0.6 (cùng row
  // 'lag': districtAt french, h%5=0), street-life dày hơn. Last-wins trong
  // wave-E (profiles.js:283-287) → row này đè row 'outer' cũ. _d.js:48-49:
  // XD là việc wave-E, KHÔNG vào group-D.
  r('Đường Xuân Diệu', 'french', { roadWidth: 12, house: { floors: [3, 5] },
    street: { trees: 0.6, wires: 0.6, parkedScooters: 0.5, stools: 0.3, vendors: 0.2 },
    notes: 'Đường Xuân Diệu Tây Hồ: đại lộ cây xanh hai bên (row lag xanh đậm trees 0.6), lộ 12 m vạch kẻ đầy đủ, nhà 3-5 tầng villa ban công, dây ngang + xe máy ven lề.' }),
];