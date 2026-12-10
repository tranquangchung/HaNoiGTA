// life_data.js — Hanoi street-life data: famous eateries (real names), menus,
// opening hours, buffs, police alcohol checkpoints and street-job tuning.
// Positions `at` are rough map coordinates relative to Hoan Kiem lake (0,0)
// (x = east, z = south). life.js snaps each one to a free street-side spot.
// Hours are clock hours [open, close); close < open wraps past midnight.

export const BUFFS = {
  coffee: { icon: '☕', vi: 'Tỉnh táo', en: 'Caffeine: run faster', color: '#e0b070' },
  bunCha: { icon: '🛡', vi: 'No bụng', en: 'Full: −40% damage', color: '#8fd16a' },
  tipsy:  { icon: '🍺', vi: 'Ngà ngà', en: 'Tipsy', color: '#ffcf4a' },
};

// buff tuning (seconds are real sim seconds; 1 game hour = 20 s)
export const TUNE = {
  coffeeDur: 90, coffeeRun: 1.45, coffeeWalk: 1.3,
  bunChaDur: 120, bunChaCut: 0.4,           // fraction of damage refunded
  tipsyPerCup: 60, tipsyMax: 300,
  breathR: 30, breathHeat: 1.5, breathCd: 25,
  menuR: 6,                                  // B works within 6 m of a stall
  // street job "Bán bánh mì"
  jobStock: 15, jobPrice: 25000, jobMaxCust: 3, jobPatience: 60,
  jobServeR: 3.5, jobServeSpeed: 3,
  // dog thieves
  thiefDur: 110, thiefSpeed: 11, thiefSprint: 15, thiefReward: 300000,
  thiefCheckEvery: 40, thiefChance: 0.35, thiefGap: 150,
};

const I = (id, vi, en, cost, hp, extra) => Object.assign({ id, vi, en, cost, hp }, extra || {});

export const PLACES = [
  { id: 'phothin', vi: 'Phở Thìn Lò Đúc', en: 'Pho Thin (Lo Duc)', addr: '13 Lò Đúc',
    at: [330, 270], hours: [[6, 11]], color: 0xc0392b, pot: true,
    items: [I('tai', 'Phở bò tái lăn', 'Stir-fried rare beef pho', 60000, 50)] },
  { id: 'phobatdan', vi: 'Phở Bát Đàn', en: 'Pho Bat Dan', addr: '49 Bát Đàn',
    at: [360, -330], hours: [[6, 10]], color: 0xa83a2a, pot: true,
    items: [I('tai', 'Phở tái', 'Rare beef pho', 55000, 45),
      I('chin', 'Phở chín', 'Brisket pho', 55000, 45)] },
  { id: 'phogiatruyen', vi: 'Phở Gia Truyền', en: 'Pho Gia Truyen (family recipe)', addr: '10 Lý Quốc Sư',
    at: [-300, -80], hours: [[6, 11], [18, 23]], color: 0xd35400, pot: true,
    items: [I('taichin', 'Phở tái chín', 'Rare + brisket pho', 70000, 50),
      I('quay', 'Quẩy', 'Fried dough stick', 5000, 5)] },
  { id: 'huonglien', vi: 'Bún chả Hương Liên', en: 'Bun Cha Huong Lien ("Obama")', addr: '24 Lê Văn Hưu',
    at: [60, 360], hours: [[10, 14]], color: 0x2e7d32,
    items: [I('combo', 'Combo Obama: bún chả + nem + bia', 'Obama combo: bun cha, spring roll, beer', 95000, 45, { buff: 'bunCha' }),
      I('buncha', 'Bún chả', 'Bun cha (grilled pork)', 50000, 40, { buff: 'bunCha' })] },
  { id: 'dackim', vi: 'Bún chả Đắc Kim', en: 'Bun Cha Dac Kim', addr: '1 Hàng Mành',
    at: [420, -160], hours: [[10, 15]], color: 0x388e3c,
    items: [I('buncha', 'Bún chả', 'Bun cha (grilled pork)', 70000, 40, { buff: 'bunCha' }),
      I('nem', 'Nem cua bể', 'Crab spring roll', 25000, 12)] },
  { id: 'lavong', vi: 'Chả cá Lã Vọng', en: 'Cha Ca La Vong', addr: '14 Chả Cá',
    at: [470, -520], hours: [[11, 14], [17, 21]], color: 0xb8860b,
    items: [I('chaca', 'Chả cá Lã Vọng', 'Turmeric fish with dill', 170000, 70)] },
  { id: 'banhcuon', vi: 'Bánh cuốn Thanh Trì', en: 'Banh Cuon Thanh Tri', addr: 'Bánh cuốn Thanh Trì',
    at: [-140, 360], hours: [[6, 11]], color: 0x8e44ad,
    items: [I('banhcuon', 'Bánh cuốn chả', 'Steamed rice rolls with pork roll', 40000, 30)] },
  { id: 'giang', vi: 'Cà phê Giảng', en: 'Giang Cafe (egg coffee)', addr: '39 Nguyễn Hữu Huân',
    at: [640, -110], hours: [[7, 22]], color: 0x6d4c41,
    items: [I('trung', 'Cà phê trứng', 'Egg coffee — run faster 90 s', 35000, 5, { buff: 'coffee' }),
      I('den', 'Cà phê đen đá', 'Iced black coffee — run faster 90 s', 25000, 3, { buff: 'coffee' })] },
  { id: 'kem', vi: 'Kem Tràng Tiền', en: 'Trang Tien Ice Cream', addr: '35 Tràng Tiền',
    at: [250, 190], hours: [[13, 22]], color: 0x1e88e5,
    items: [I('que', 'Kem que cốm', 'Green-rice ice pop (+stamina)', 12000, 8, { stamina: true }),
      I('oc', 'Kem ốc quế', 'Ice cream cone (+stamina)', 15000, 10, { stamina: true })] },
  { id: 'biahoi', vi: 'Bia hơi Tạ Hiện', en: 'Ta Hien Beer Street', addr: 'Phố Tạ Hiện',
    at: [660, -290], hours: [[16, 2]], color: 0xf9a825,
    items: [I('bia', 'Cốc bia hơi', 'Glass of fresh beer — tipsy!', 15000, 2, { buff: 'tipsy' }),
      I('lac', 'Lạc rang + nem chua', 'Peanuts + fermented pork roll', 30000, 15)] },
  { id: 'xoiyen', vi: 'Xôi Yến', en: 'Xoi Yen (sticky rice)', addr: '35B Nguyễn Hữu Huân',
    at: [700, -160], hours: [[6, 12]], color: 0xfbc02d,
    items: [I('xoixeo', 'Xôi xéo', 'Mung-bean sticky rice', 30000, 30),
      I('xoithit', 'Xôi thập cẩm', 'Sticky rice with everything', 45000, 40)] },
  { id: 'banhmi', vi: 'Bánh mì 25', en: 'Banh Mi 25', addr: '25 Hàng Cá',
    at: [540, -360], hours: [[6, 21]], color: 0xef6c00, job: true,
    items: [I('pate', 'Bánh mì pate', 'Pate banh mi', 25000, 25),
      I('trung', 'Bánh mì trứng', 'Egg banh mi', 20000, 20)] },
  { id: 'trada', vi: 'Trà đá vỉa hè', en: 'Sidewalk iced tea', addr: 'Bờ Hồ',
    at: [180, -230], hours: [[6, 23]], color: 0x00897b,
    items: [I('trada', 'Cốc trà đá', 'Iced tea (+stamina)', 5000, 4, { stamina: true }),
      I('huongduong', 'Hướng dương', 'Sunflower seeds', 10000, 4)] },
  { id: 'oc', vi: 'Ốc luộc Đinh Liệt', en: 'Boiled snails, Dinh Liet', addr: 'Phố Đinh Liệt',
    at: [470, -210], hours: [[17, 1]], color: 0x5d4037,
    items: [I('ocluoc', 'Đĩa ốc luộc', 'Plate of boiled snails', 60000, 25),
      I('ocxao', 'Ốc xào me', 'Snails in tamarind', 70000, 30)] },
];

// CSGT alcohol checkpoints (night shift 18:00–04:00), snapped to roadside
export const CHECKPOINTS = [
  { id: 'trangtien', at: [300, 130] },
  { id: 'hangdau', at: [600, -640] },
  { id: 'lythuongkiet', at: [-300, 200] },
];
export const CHECK_HOURS = [[18, 4]];

// waving customers' lines
export const CUSTOMER_LINES = [
  ['Cho chị một ổ!', 'One please!'], ['Bánh mì ơi!', 'Banh mi here!'],
  ['Em ơi, bán cho anh ổ!', 'Hey, one for me!'], ['Ổ pate nhiều ớt nhé!', 'Pate, extra chili!'],
];
