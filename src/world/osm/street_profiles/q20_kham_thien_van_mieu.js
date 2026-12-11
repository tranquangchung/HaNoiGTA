// q20_kham_thien_van_mieu.js — Q20 "Kham Thien-Van Mieu" quality pass (leaktests, 2026-12-11).
// ONE file for the Q20 corridor: the Van Mieu temple district (13 small streets inside
// x -2200..-1100, z -250..350, district 'outer') + the two Khâm Thiên axis continuations
// (Nguyễn Thượng Hiền east, Trung Phụng south). Phố Khâm Thiên itself is NOT here — its
// wave-E row in streets_e_wave.js was fixed in place instead (no duplicate registration).
// Real-world character notes:
//  - Temple district: quiet scholarly area around Văn Miếu – Quốc Tử Giám; low-rise 2-4 floor
//    houses (villas + tube), lots of trees/plants, sparse day-to-day shops, wide-ish pavements.
//  - Khâm Thiên axis: old Đống Đa commercial street (Chợ Khâm Thiên market at the west end);
//    dense 3-6 floor tube houses, heavy shopfronts, power wires, few trees.
// Same profile shape as the groups A-D files and the wave-E r() resolver.
// NOTE: the Văn Miếu landmark itself is NOT in play-v4 assets (L02 never landed); it is
// referenced descriptively in `landmarks` only — building it is not a Q20 job.

const PAL_TEMPLE = ['#e8e6df', '#dfe3e6', '#d9c8a0', '#c9d2d8', '#e0d5b8']; // white/grey/ochre quiet villas
const PAL_KT = ['#dfe3e6', '#e8e6df', '#c9d2d8', '#d0ccc2', '#c9a88f']; // old Đống Đa grey + warm ochre

const KIND = {
  // quiet temple-district small street
  temple: {
    roadWidth: 7, sidewalk: 1.5,
    house: { width: [4, 7], floors: [2, 4], depthy: 'medium', roof: ['tile', 'flat'], palette: PAL_TEMPLE, weathering: 0.45, balcony: 0.35, shutters: 0.3, ac: 0.4, plants: 0.45 },
    shops: { kinds: ['quán ăn', 'grocery', 'cafe', 'cửa hàng'], signStyle: 'board-over-door', awning: 0.35, lanterns: 0.15, open: 0.45 },
    street: { wires: 0.45, parkedScooters: 0.3, stools: 0.12, trees: 0.6, vendors: 0.15 },
  },
  // Khâm Thiên axis continuation: commercial-corridor residential
  ktaxis: {
    roadWidth: 8, sidewalk: 2,
    house: { width: [4.5, 7], floors: [3, 5], palette: PAL_KT, weathering: 0.5, balcony: 0.4, shutters: 0.25, ac: 0.5, plants: 0.3 },
    shops: { kinds: ['quán ăn', 'grocery', 'cafe', 'cửa hàng', 'phở'], signStyle: 'both', awning: 0.6, lanterns: 0.3, open: 0.55 },
    street: { wires: 0.6, parkedScooters: 0.35, stools: 0.2, trees: 0.35, vendors: 0.18 },
  },
};

// row -> full profile object (defaults filled from the local kind preset; same shape as wave-E r())
function r2(name, kind, over) {
  const k = KIND[kind];
  return {
    name, aliases: over.aliases || [], refs: [], landmarks: over.landmarks || [], notes: over.notes || '',
    oneway: over.oneway || false,
    roadWidth: over.roadWidth !== undefined ? over.roadWidth : k.roadWidth,
    sidewalk: over.sidewalk !== undefined ? over.sidewalk : k.sidewalk,
    house: { ...k.house, ...(over.house || {}) },
    shops: { ...k.shops, ...(over.shops || {}) },
    street: { ...k.street, ...(over.street || {}) },
  };
}

const VM = 'Văn Miếu – Quốc Tử Giám (đền Văn Miếu, nhà tiến sĩ bia rùa; chưa dựng trong game, chỉ ghi chú)';

export default [
  // ---- Van Mieu temple district (13 streets, all 'outer' by districtAt) -----------
  r2('Phố Quốc Tử Giám', 'temple', {
    roadWidth: 9, sidewalk: 2, street: { trees: 0.65 },
    landmarks: [VM],
    notes: 'Phố chính trước Văn Miếu – Quốc Tử Giám: nhà thấp 2-4 tầng, cây xanh dày, shop thưa, yên tĩnh.',
  }),
  r2('Phố Văn Miếu', 'temple', {
    landmarks: [VM],
    notes: 'Phố nhỏ khu Văn Miếu: biệt thự/nhà thấp 2-4 tầng tường trắng-xám-vàng, cây nhiều, shop thưa.',
  }),
  r2('Phố Ngô Tất Tố', 'temple', {
    notes: 'Phố dân cư khu Văn Miếu: nhà 2-4 tầng, cây xanh, shop nhỏ thưa, yên tĩnh.',
  }),
  r2('Phố Ngô Sỹ Liên', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ khu Văn Miếu: nhà thấp 2-4 tầng, tường ngả màu, cây hai bên.',
  }),
  r2('Phố Cao Bá Quát', 'temple', {
    roadWidth: 8,
    notes: 'Phố khu Kim Liên/Văn Miếu: nhà ống 2-4 tầng, shop vừa, lộ 8 m.',
  }),
  r2('Phố Nguyễn Khuyến', 'temple', {
    roadWidth: 8,
    notes: 'Phố khu Kim Liên: nhà ống 2-4 tầng, cây xanh, shop ăn uống nhỏ.',
  }),
  r2('Phố Trần Quý Cáp', 'temple', {
    roadWidth: 8,
    notes: 'Phố khu phía đông Văn Miếu: nhà 2-4 tầng, shop thưa, lộ 8 m.',
  }),
  r2('Phố Yên Thế', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ khu Văn Miếu: nhà thấp 2-3 tầng, yên tĩnh, cây nhiều.',
  }),
  r2('Phố Nguyễn Như Đổ', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ khu phía đông Văn Miếu: nhà thấp, tường ngả màu, shop rất thưa.',
  }),
  r2('Phố Bích Câu', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ phía tây Văn Miếu (làng Bích Câu): nhà thấp 2-3 tầng, cây xanh, yên tĩnh.',
  }),
  r2('Phố Đặng Trần Côn', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ phía tây khu Văn Miếu: nhà thấp, tường vàng ngả, cây nhiều.',
  }),
  r2('Phố Hồ Giám', 'temple', {
    notes: 'Phố nhỏ phía tây Văn Miếu: nhà 2-4 tầng, shop thưa, lộ 7 m.',
  }),
  r2('Phố Phan Phu Tiên', 'temple', {
    roadWidth: 6,
    notes: 'Phố nhỏ phía tây khu đền: nhà thấp 2-3 tầng, cây nhiều, yên tĩnh.',
  }),
  // ---- Khâm Thiên axis continuations (ktaxis preset) -------------------------------
  r2('Phố Nguyễn Thượng Hiền', 'ktaxis', {
    notes: 'Phần nối dài phía đông Khâm Thiên: nhà ống 3-5 tầng, shop mặt phố vừa, lộ 8 m.',
  }),
  r2('Phố Trung Phụng', 'ktaxis', {
    notes: 'Phố dân cư Đống Đa phía nam Khâm Thiên: nhà ống 3-5 tầng, shop thưa hơn trục chính, lộ 8 m.',
  }),
];