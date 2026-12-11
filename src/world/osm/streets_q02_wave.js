// streets_q02_wave.js — WAVE 6 / Q02: quality pass for the
// Hang Dao - Hang Ngang - Dong Xuan area (old-quarter box). The census of
// assets/osm/streets.json (bbox x[-460,-60] z[-1120,-330], len >= 60 m) showed
// these 11 named streets have NO profile in street_profiles/* or the wave-E
// file, so they fell back to the district default look (the 11th, Hang But,
// was caught by the post-pass coverage audit: 27/30 box streets covered).
// This file gives them
// their real street character; schema identical to streets_e_wave.js (single
// file by team rule, registered through the append-only Q02 block at the end
// of profiles.js). V1: estimated from street character + local knowledge, NOT
// photo-matched (commons/google blocked on the test box) — same caveat as
// wave E; real-photo tuning is a later pass.
const PAL = {
  oq: ['#c96f4a', '#b8a88f', '#a0522d', '#8a7a5f', '#d9c8a0'],
  market: ['#c96f4a', '#d9a05f', '#b8a88f', '#a8ab8f', '#9a6b4f'],
};
// Street-character presets; a row overrides only what differs.
const KIND = {
  oq: { roadWidth: 7, sidewalk: 1.5,
    house: { width: [3.2, 4.6], floors: [3, 5], palette: PAL.oq, weathering: 0.6, balcony: 0.15, shutters: 0.4, ac: 0.3, plants: 0.25 },
    shops: { kinds: ['quán ăn', 'cắt tóc', 'grocery', 'cafe'], signStyle: 'both', awning: 0.7, lanterns: 0.5, open: 0.6 },
    street: { wires: 0.9, parkedScooters: 0.45, stools: 0.3, trees: 0.25, vendors: 0.2, lanternsAcross: false } },
};
// row -> full profile object (defaults filled from the kind preset).
// roadWidth: 0 is allowed and means "keep the OSM tile width" (roadWidthAt
// returns 0 for a falsy roadWidth, so loadTile does not override it).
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
  // Market core around Chợ Đồng Xuân (landmark ring x[-372,-266] z[-1078,-977]).
  // NOTE roadWidth: 0 on purpose — normName('Phố Đồng Xuân') === normName('Ngõ
  // Đồng Xuân') === 'dong xuan', so this row also serves the 95 m alley; a
  // preset width would widen the 3.3 m OSM alley road. 0 keeps both at OSM
  // widths (street 6.6, alley 3.3) and only dresses the character.
  r('Phố Đồng Xuân', 'oq', { roadWidth: 0, sidewalk: 1.2,
    house: { width: [3.4, 4.8], palette: PAL.market },
    shops: { kinds: ['vải', 'grocery', 'quần áo', 'quán ăn'], signStyle: 'both', awning: 0.85, lanterns: 0.45, open: 0.7,
      names: ['Vải Hoa', 'Lụa Nha Xá', 'Đồ Sing', 'Quán Chả Giò'] },
    street: { wires: 0.95, parkedScooters: 0.5, stools: 0.35, trees: 0.08, vendors: 0.3 },
    notes: 'Phố chợ Đồng Xuân: mặt hàng vải, đồ lặt vặt, quán ăn; mái hiên che kín, dây điện chằng chịt, xe máy nhiều.' }),
  r('Phố Cầu Đông', 'oq', { roadWidth: 6,
    shops: { kinds: ['grocery', 'quán ăn', 'cắt tóc', 'kim khí'], awning: 0.7, lanterns: 0.4,
      names: ['Hàng Điềm', 'Tạp Hóa Xanh'] },
    notes: 'Phố cũ Cầu Đông (cổng đông chợ Đồng Xuân): nhà ống 3-5 tầng, xưởng nhỏ + shop mặt phố.' }),
  r('Phố Hàng Mành', 'oq', { roadWidth: 5.5,
    shops: { kinds: ['vải', 'rèm cửa', 'grocery', 'quần áo'], signStyle: 'hanging-vertical', awning: 0.75, lanterns: 0.35,
      names: ['Rèm Cửa Hà', 'Vải Cúc', 'Mành Tre'] },
    notes: 'Phố Hàng Mành: truyền thống rèm cửa, vải vóc; biển treo dọc, mái hiên 0.75.' }),
  r('Phố Hàng Cá', 'oq', { roadWidth: 6,
    shops: { kinds: ['cá tươi', 'grocery', 'quán ăn'], awning: 0.65, open: 0.65,
      names: ['Cá tươi Hương', 'Quán Chả Cá'] },
    street: { vendors: 0.35, stools: 0.3, trees: 0.15 },
    notes: 'Phố Hàng Cá: chợ cá tươi sống, thùng nước trên lề, bốc xếp buổi sớm.' }),
  r('Phố Lò Rèn', 'oq', { roadWidth: 6,
    house: { weathering: 0.65 },
    shops: { kinds: ['kim khí', 'grocery', 'quán nước'], awning: 0.6,
      names: ['Xưởng Rèn Trung', 'Kim Khí Xanh'] },
    notes: 'Phố Lò Rèn cũ: xưởng rèn kim khí, nhà cấp 4 lẫn ống 3 tầng, tường phong hóa.' }),
  r('Phố Hàng Rươi', 'oq', { roadWidth: 5.5, sidewalk: 1.2,
    shops: { names: ['Quán Nước Cam', 'Tạp Hóa Sen'] },
    street: { trees: 0.15, vendors: 0.25 },
    notes: 'Ngõ lớn Hàng Rươi: ở là chính, shop nhỏ thưa, cây xanh mép phố.' }),
  // Residential / edge streets of the same box.
  r('Phố Thanh Hà', 'oq', { roadWidth: 7,
    shops: { names: ['Cơm Gia Đình', 'Cắt Tóc Hùng'] },
    street: { trees: 0.35, wires: 0.75 },
    notes: 'Phố ở Thanh Hà: nhà 3-5 tầng, một phần shop mặt phố, cây xanh hai bên.' }),
  r('Phố Nguyễn Thiện Thuật', 'oq', { roadWidth: 8.5, sidewalk: 2,
    house: { width: [3.6, 5.2], floors: [3, 6] },
    shops: { signStyle: 'board-over-door', awning: 0.45, lanterns: 0.2,
      names: ['Cà Phê Ban Mai', 'Nhà Thuốc An'] },
    street: { wires: 0.6, trees: 0.4, stools: 0.2 },
    notes: 'Phố rộng Nguyễn Thiện Thuật: nhà mới 3-6 tầng, biển ngang, ít dây điện, cây xanh.' }),
  r('Phố Cao Thắng', 'oq', { roadWidth: 7,
    shops: { names: ['May Áo Sen', 'Sửa Giày'] },
    street: { trees: 0.3 },
    notes: 'Phố Cao Thắng rìa nam khu cũ: ở lẫn shop, nhà ống 3-5 tầng.' }),
  r('Phố Gầm Cầu', 'oq', { roadWidth: 5, sidewalk: 1,
    house: { floors: [2, 4], weathering: 0.7 },
    shops: { awning: 0.55, open: 0.5, names: ['Chè Cam'] },
    notes: 'Phố Gầm Cầu dưới chân cầu: nhà thấp cũ 2-4 tầng, tường ố, lộ hẹp 5 m.' }),
  r('Phố Hàng Bút', 'oq', { roadWidth: 5.5,
    shops: { kinds: ['grocery', 'quán nước', 'cắt tóc'], awning: 0.7,
      names: ['Tạp Hóa Bút', 'Cửa Hàng Hoa'] },
    street: { trees: 0.2, vendors: 0.2 },
    notes: 'Phố ngắn Hàng Bút rìa tây khu cũ: nhà ống 3-4 tầng, shop nhỏ, lề hẹp.' }),
];