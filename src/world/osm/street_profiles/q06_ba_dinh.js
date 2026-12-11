// q06_ba_dinh.js — WAVE 6 / Q06: five Ba Dinh-core street profiles that had none.
// Before this file these streets fell through to the 'outer' district default
// (narrow 3.6-4.9 m shophouses, Old-Quarter awnings/hanging signs/lanterns,
// trees 0.2), which reads wrong for Ba Dinh: wider blocks, 3-5 storey houses,
// board-over-door signs, leafy tree rows. Registered append-only from the
// wave-6 block at the end of profiles.js (same pattern as wave E).
// 'Đường Bắc Sơn' and 'Phố Bắc Sơn' are two separate OSM ways far apart but
// normalise to the same key 'bac son' — one profile serves both by design
// (same name, same character). Phố Lê Hồng Phong is NOT here: wave E already
// registered that key and a second registration would silently override it.
// V2 numbers from known Ba Dinh street character; Wikimedia still blocked on
// this box so refs stay pending. Schema: see any street_profiles/<slug>.js.

// Phố Chùa Một Cột — temple lane to One Pillar Pagoda, west end of the area.
const chuaMotCot = {
  name: 'Phố Chùa Một Cột',
  aliases: ['Đường Chùa Một Cột'],
  refs: [],
  roadWidth: 9,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4, 7], floors: [2, 3], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8d9a8', '#dfd3b4', '#c9b8a0', '#b7c4b1', '#efe9dc'],
    weathering: 0.45, balcony: 0.35, shutters: 0.45, ac: 0.4, plants: 0.55,
  },
  shops: {
    kinds: ['quán nước', 'đồ lưu niệm', 'quán cà phê'],
    signStyle: 'board-over-door',
    names: ['Quán nước Chùa Một Cột', 'Đồ lưu niệm Hà Nội', 'Quán cà phê Vườn'],
    awning: 0.15, lanterns: 0.1, open: 0.5,
  },
  street: { wires: 0.35, parkedScooters: 0.35, stools: 0.12, vendors: 0.08, trees: 1, lanternsAcross: false },
  landmarks: ['Khu di tích Chùa Một Cột ở đầu phố'],
  notes: 'Đường nhỏ vào khu Chùa Một Cột - Lăng Bác: nhà 2-3 tầng cũ, hàng cây to kín hai bên, lề hẹp, không khí làng trong phố; biển treo và mành cửa gần như không có.',
};

// Đường/Phố Bắc Sơn — quiet residential north-west of the DBP corridor.
const bacSon = {
  name: 'Đường Bắc Sơn',
  aliases: ['Phố Bắc Sơn'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 4], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e5ddc8', '#d8c9a3', '#cfd8dc', '#e8e4da', '#c9c2b2'],
    weathering: 0.45, balcony: 0.5, shutters: 0.45, ac: 0.55, plants: 0.35,
  },
  shops: {
    kinds: ['quán ăn', 'quán cà phê', 'tạp hoá', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Quán ăn gia đình', 'Quán cà phê Bắc Sơn', 'Tạp hoá Minh', 'Nhà thuốc Bắc Sơn'],
    awning: 0.2, lanterns: 0.05, open: 0.45,
  },
  street: { wires: 0.35, parkedScooters: 0.5, stools: 0.1, vendors: 0.05, trees: 0.8, lanternsAcross: false },
  landmarks: [],
  notes: 'Phố ở dân Ba Dinh ven tây bắc Đường Điện Biên Phủ: nhà 3-4 tầng mới 1990-2000, hàng cây xanh hai bên, quán ăn - cà phê nhỏ, ít dây điện.',
};

// Đường Độc Lập — old ministry quarter street west of Cot Co flag tower.
const docLap = {
  name: 'Đường Độc Lập',
  aliases: ['Phố Độc Lập'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [6, 11], floors: [3, 5], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#efe9dc', '#e3d9bd', '#d8c9a3', '#cfd8dc', '#c9b8a0'],
    weathering: 0.4, balcony: 0.55, shutters: 0.5, ac: 0.6, plants: 0.4,
  },
  shops: {
    kinds: ['văn phòng', 'quán cà phê', 'cửa hàng'],
    signStyle: 'board-over-door',
    names: ['Văn phòng Quốc tế', 'Quán cà phê Độc Lập', 'Văn phòng phẩm Hà Nội'],
    awning: 0.15, lanterns: 0.05, open: 0.4,
  },
  street: { wires: 0.3, parkedScooters: 0.45, stools: 0.06, vendors: 0.04, trees: 0.85, lanternsAcross: false },
  landmarks: [],
  notes: 'Đường cơ quan ven tây Cột cờ Hà Nội: nhà 3-5 tầng kiểu 50-70 xen biệt thự sân vườn, hai hàng cây to, quiet, chủ yếu văn phòng chứ không phải hàng phố.',
};

// Phố Chu Văn An — school street north of the DBP start, north-south.
const chuVanAn = {
  name: 'Phố Chu Văn An',
  aliases: ['Đường Chu Văn An'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 5], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#dfe3e6', '#e3d9bd', '#cfd8dc', '#d8c9a3'],
    weathering: 0.4, balcony: 0.55, shutters: 0.45, ac: 0.6, plants: 0.35,
  },
  shops: {
    kinds: ['nhà sách', 'văn phòng phẩm', 'quán ăn', 'quán cà phê'],
    signStyle: 'board-over-door',
    names: ['Nhà sách Tri Thức', 'Văn phòng phẩm Hà Nội', 'Quán ăn gia đình'],
    awning: 0.2, lanterns: 0.05, open: 0.5,
  },
  street: { wires: 0.3, parkedScooters: 0.5, stools: 0.1, vendors: 0.05, trees: 0.85, lanternsAcross: false },
  landmarks: [],
  notes: 'Phố học đường gần trường Chu Văn An: nhà sách - văn phòng phẩm - quán ăn sinh viên, nhà 3-5 tầng, hàng cây xanh, sáng sớm đông phụ huynh.',
};

// Phố Tôn Thất Thiệp — quiet residential at the east end of the area.
const tonThatThiep = {
  name: 'Phố Tôn Thất Thiệp',
  aliases: ['Đường Tôn Thất Thiệp'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 5], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#e9e2cf', '#cfd8dc', '#e3d9bd', '#c9c2b2', '#efe9dc'],
    weathering: 0.45, balcony: 0.5, shutters: 0.4, ac: 0.6, plants: 0.35,
  },
  shops: {
    kinds: ['quán ăn', 'quán cà phê', 'tạp hoá', 'văn phòng'],
    signStyle: 'board-over-door',
    names: ['Quán bún Gia Truyền', 'Quán cà phê vỉa hè'],
    awning: 0.2, lanterns: 0.05, open: 0.45,
  },
  street: { wires: 0.35, parkedScooters: 0.5, stools: 0.12, vendors: 0.06, trees: 0.8, lanternsAcross: false },
  landmarks: [],
  notes: 'Phố dân ở quiet phía đông khu Ba Dinh: nhà 3-5 tầng, bún - cà phê vỉa hè buổi sáng, cây xanh, ít xe cộ.',
};

export default [chuaMotCot, bacSon, docLap, chuVanAn, tonThatThiep];