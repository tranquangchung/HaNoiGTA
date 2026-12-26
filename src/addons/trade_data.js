// trade_data.js — static data for the trading economy (trade.js).
// Real Hanoi guild streets ("phố nghề" of the 36 streets) and craft villages.
// Prices are VND. `base` is the fair city price of one unit; market goods
// (gold / silver / diamond) follow a drifting market price instead.

// ---- goods ----
// kg: weight of one unit (capacity is in kg).  origin: shop that makes / sells it.
// market: follows a drifting price (see MARKETS).  fragile: breaks on crashes.
// wet: loses value in rain.  gold: robbery target at night.
// season: availability / demand key (see SEASONS).
// low: starter good (VIEC code57 #2) — a street with 0đ can begin here; the
// buy-back price is capped so one flip earns 10–25 %, never a money loop.
export const GOODS = {
  vang_sjc:   { vi: 'Vàng miếng SJC (1 chỉ)', en: 'SJC gold bar (1 chi)', kg: 0.05, origin: 'hangbac', market: 'gold', mk: 1.0, gold: true },
  vang_nhan:  { vi: 'Nhẫn tròn 9999 (1 chỉ)', en: '9999 ring gold (1 chi)', kg: 0.05, origin: 'hangbac', market: 'gold', mk: 0.955, gold: true },
  bac:        { vi: 'Bạc 999 (1 lượng)', en: 'Silver 999 (1 tael)', kg: 0.1, origin: 'hangbac', market: 'silver', mk: 1.0 },
  kimcuong:   { vi: 'Kim cương 5 ly', en: 'Diamond 5.4 mm', kg: 0.01, origin: 'hangbac', market: 'diamond', mk: 1.0 },
  vong_bac:   { vi: 'Vòng bạc', en: '925 silver bangle', kg: 0.05, base: 110000, origin: 'hangbac', low: true },
  lua:        { vi: 'Lụa Vạn Phúc (1 cây)', en: 'Van Phuc silk bolt', kg: 2, base: 420000, origin: 'hangdao', wet: true },
  khan_lua:   { vi: 'Khăn lụa Vạn Phúc', en: 'Van Phuc silk scarf', kg: 0.3, base: 150000, origin: 'hangdao', wet: true, low: true },
  den_long:   { vi: 'Đèn lồng giấy', en: 'Paper lantern', kg: 1, base: 45000, origin: 'hangma', season: 'lantern' },
  den_sao:    { vi: 'Đèn ông sao', en: 'Star lantern (Mid-Autumn)', kg: 0.6, base: 35000, origin: 'hangma', season: 'trungthu' },
  dau_lan:    { vi: 'Đầu lân giấy bồi', en: 'Papier-mâché lion head', kg: 2.5, base: 180000, origin: 'hangma', season: 'trungthu', low: true },
  tranh_theu: { vi: 'Tranh thêu Quất Động', en: 'Quat Dong embroidery', kg: 1, base: 650000, origin: 'hanggai' },
  son_mai:    { vi: 'Hộp sơn mài Hạ Thái', en: 'Ha Thai lacquer box', kg: 2, base: 380000, origin: 'hanggai' },
  khay_son:   { vi: 'Khay sơn mài nhỏ', en: 'Mini lacquer tray', kg: 0.6, base: 140000, origin: 'hanggai', low: true },
  quat_giay:  { vi: 'Quạt giấy Chàng Sơn', en: 'Chang Son paper fan', kg: 0.3, base: 60000, origin: 'hangquat', low: true },
  o_mai:      { vi: 'Ô mai Hàng Đường (hộp)', en: 'O mai preserved fruit (box)', kg: 0.5, base: 120000, origin: 'hangduong', season: 'tetgift', low: true },
  com:        { vi: 'Cốm làng Vòng', en: 'Vong village young rice', kg: 0.5, base: 90000, origin: 'hangduong', season: 'com', low: true },
  gom:        { vi: 'Bình gốm Bát Tràng', en: 'Bat Trang ceramic vase', kg: 3, base: 220000, origin: 'battrang', fragile: true, low: true },
  bac_dx:     { vi: 'Chạm bạc Đồng Xâm', en: 'Dong Xam silverwork', kg: 0.8, base: 1500000, origin: 'battrang' },
  dong_nx:    { vi: 'Tượng đồng Ngũ Xã', en: 'Ngu Xa bronze statue', kg: 4, base: 900000, origin: 'battrang' },
  dao:        { vi: 'Cành đào Nhật Tân', en: 'Nhat Tan peach blossom', kg: 4, base: 450000, origin: 'nhattan', season: 'tet' },
  quat_tl:    { vi: 'Cây quất Tứ Liên', en: 'Tu Lien kumquat tree', kg: 8, base: 700000, origin: 'nhattan', season: 'tet' },
  sen:        { vi: 'Hoa sen Tây Hồ (bó)', en: 'West Lake lotus bunch', kg: 1, base: 80000, origin: 'nhattan', season: 'sen', low: true },
  tra_sen:    { vi: 'Trà sen Tây Hồ', en: 'West Lake lotus tea', kg: 0.3, base: 350000, origin: 'nhattan' },
};

// ---- drifting markets (precious metals / stones) ----
// base: starting price of 1 unit.  vol: hourly random-walk sigma.
// trend: max |daily trend| (re-rolled every in-game day).  lo/hi: clamp vs base.
export const MARKETS = {
  gold:    { vi: 'Vàng SJC', en: 'Gold SJC', base: 12500000, vol: 0.0035, trend: 0.009, lo: 0.7, hi: 1.6 },
  silver:  { vi: 'Bạc 999', en: 'Silver 999', base: 1500000, vol: 0.006, trend: 0.014, lo: 0.6, hi: 1.8 },
  diamond: { vi: 'Kim cương', en: 'Diamond', base: 32000000, vol: 0.009, trend: 0.02, lo: 0.6, hi: 1.9 },
};

// ---- shops ----
// street: [x, z, side] -> placed on the sidewalk of the Old Quarter street at z
// (side +1 = south kerb, -1 = north kerb). at: explicit point (outside the OQ).
// buy: demand multipliers on `base` when the shop BUYS a good from the player
// (default `def`). market goods: `mkt` maps market -> multiplier on market price.
export const SHOPS = [
  { id: 'hangbac', vi: 'Hàng Bạc', en: 'Hang Bac — jewellery street', col: '#ffd24a',
    tag: ['vàng · bạc · kim cương', 'gold · silver · diamonds'], street: [599, -184, 1],
    def: 1.04, buy: { bac_dx: 1.32, tranh_theu: 1.12, son_mai: 1.14 },
    mkt: { gold: 0.985, silver: 0.985, diamond: 0.985 }, sellMkt: 1.015 },
  { id: 'hangdao', vi: 'Hàng Đào', en: 'Hang Dao — silk street', col: '#ff7fb0',
    tag: ['lụa Vạn Phúc', 'Van Phuc silk'], street: [475, -246, -1],
    def: 1.05, buy: { tranh_theu: 1.22, quat_giay: 1.25, son_mai: 1.1 },
    mkt: { diamond: 1.045 } },
  { id: 'hangma', vi: 'Hàng Mã', en: 'Hang Ma — paper & lantern street', col: '#ff5a3c',
    tag: ['đèn lồng · đồ chơi Trung thu', 'lanterns · Mid-Autumn toys'], street: [723, -432, 1],
    def: 1.05, buy: { o_mai: 1.2, gom: 1.18, dong_nx: 1.12, com: 1.2 } },
  { id: 'hanggai', vi: 'Hàng Gai', en: 'Hang Gai — embroidery & lacquer', col: '#7fd0ff',
    tag: ['thêu Quất Động · sơn mài Hạ Thái', 'Quat Dong embroidery · Ha Thai lacquer'], street: [413, -122, 1],
    def: 1.05, buy: { lua: 1.28, khan_lua: 1.25, quat_giay: 1.18, gom: 1.26 } },
  { id: 'hangquat', vi: 'Hàng Quạt', en: 'Hang Quat — fan street', col: '#9dff9d',
    tag: ['quạt Chàng Sơn', 'Chang Son fans'], street: [351, -308, 1],
    def: 1.05, buy: { son_mai: 1.28, den_long: 1.24, tra_sen: 1.15 } },
  { id: 'hangduong', vi: 'Hàng Đường', en: 'Hang Duong — sweets street', col: '#ffb35c',
    tag: ['ô mai · cốm làng Vòng', 'o mai · Vong green rice'], street: [537, -370, -1],
    def: 1.05, buy: { tra_sen: 1.32, sen: 1.3, gom: 1.22 } },
  { id: 'battrang', vi: 'Kho gốm Bát Tràng', en: 'Bat Trang pottery depot', col: '#c9a6ff',
    tag: ['gốm · bạc Đồng Xâm · đồng Ngũ Xã', 'pottery · Dong Xam silver · Ngu Xa bronze'], at: [1427, -96],
    def: 1.24, buy: { lua: 1.42, khan_lua: 1.38, den_long: 1.34, den_sao: 1.3, o_mai: 1.34,
      quat_giay: 1.4, tranh_theu: 1.3, com: 1.38, son_mai: 1.3 },
    mkt: { silver: 1.09 } },
  { id: 'nhattan', vi: 'Chợ hoa Nhật Tân', en: 'Nhat Tan flower market', col: '#ff9ad5',
    tag: ['đào · quất · sen Tây Hồ', 'peach · kumquat · lotus'], at: [-246, -888],
    def: 1.2, buy: { o_mai: 1.3, gom: 1.34, quat_giay: 1.25, den_long: 1.22, lua: 1.25 } },
  // pawn shop: lends ~50 % of an item's fair value against a ticket, sells forfeits cheap
  { id: 'camdo', vi: 'Tiệm cầm đồ', en: 'Pawn shop', col: '#c8c8c8',
    tag: ['cầm đồ · hàng thanh lý', 'pawn loans · forfeited goods'], street: [661, -556, -1], pawn: true },
];

// ---- pawn terms ----
// loan: share of fair value lent.  interest: redeem surcharge.  days: in-game days
// until the ticket is forfeited.  fmin/fmax: forfeit sale price vs fair value.
export const PAWN = { loan: 0.5, interest: 0.10, days: 3, fmin: 0.58, fmax: 0.7, lots: 3 };

// ---- capacity (kg) ----
export const CAPACITY = { foot: 8, scooter: 30, motor: 34, cyclo: 60, car: 120, bus: 200 };

// ---- daily buy-back quota (VIEC code57 #2) ----
// Each shop buys at most BUY_Q units of ANY goods per in-game day, so the
// player cannot grind an endless money loop off one street. Resets each day.
export const BUY_Q = 24;

// ---- calendar ----
// A game year = 24 in-game days (2 days per lunar month). Day 0 = 1st of month 1 (Tết).
export const DAYS_PER_MONTH = 2;
export const START_DAY = 12;          // fresh game starts in month 7 -> Trung thu soon

// season key -> function(month) -> { avail, mult } (mult raises demand AND origin price)
export function seasonInfo(key, month) {
  switch (key) {
    case 'trungthu':
      return { avail: true, mult: month === 8 ? 1.8 : month === 7 ? 1.3 : 1 };
    case 'lantern':
      return { avail: true, mult: month === 8 ? 1.4 : (month === 12 || month === 1) ? 1.2 : 1 };
    case 'tet':
      return { avail: month === 12 || month === 1, mult: month === 1 ? 1.8 : month === 12 ? 1.4 : 1 };
    case 'tetgift':
      return { avail: true, mult: (month === 12 || month === 1) ? 1.4 : 1 };
    case 'com':
      return { avail: month >= 8 && month <= 10, mult: (month === 8 || month === 9) ? 1.3 : 1 };
    case 'sen':
      return { avail: month >= 5 && month <= 7, mult: month === 6 ? 1.2 : 1 };
    default:
      return { avail: true, mult: 1 };
  }
}

// festival banner per month (shown in the panels)
export function festival(month) {
  if (month === 8) return ['Tết Trung thu — đèn lồng, đầu lân lên giá!', 'Mid-Autumn festival — lanterns and lion heads in demand!'];
  if (month === 7) return ['Sắp Trung thu — đồ chơi bắt đầu lên giá', 'Mid-Autumn is coming — toys getting pricier'];
  if (month === 1) return ['Tết Nguyên đán — đào Nhật Tân, quất Tứ Liên giá cao!', 'Lunar New Year — peach blossom and kumquat at a premium!'];
  if (month === 12) return ['Giáp Tết — chợ hoa Nhật Tân mở bán đào, quất', 'Run-up to Tết — Nhat Tan sells peach & kumquat'];
  if (month >= 8 && month <= 10) return ['Mùa thu — cốm làng Vòng', 'Autumn — Vong green rice season'];
  if (month >= 5 && month <= 7) return ['Mùa hè — sen Tây Hồ nở', 'Summer — West Lake lotus season'];
  return null;
}
