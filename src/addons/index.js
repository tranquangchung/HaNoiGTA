// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
export const ADDONS = [
  'perf',
  'talklog',     // "Xem lại thoại": first in line so its Esc wins while open
  'achieve',     // "Thành tựu" achievements, ` toggles the list
  'danfolk_dacau',  // folk game: đá cầu, its keys come before 'nearby' while a rally is on
  'danfolk_kite',   // folk game: kites on the river bank
  'danfolk_loco',   // folk game: hopscotch in the Old Quarter
  'muon_dia_danh',  // borrowed landmark models (Turtle Tower), loaded only near them
  'nguoi_that',  // real people on piers, boats, helipads, street stalls
  'nearby',      // central "what can I do here" hints + E/B/Q dispatch (yields to story)
  'truc_thang',  // code114: sightseeing helicopter — early so flight keys C/O/Esc beat thuoclao(KeyO)/feedui+phone(KeyC); parked keys pass through
  'gig',         // "Grap": shipper / xe ôm gigs — early so its Y/N keys beat redlight/life/mute
  'boats',
  'thuyen_dep',    // Thuyen Big Van: cruise boat on West Lake past Tran Quoc Pagoda
  'gfx',
  'metro',
  'help',
  'tips',          // onboarding — 60s đầu, mỗi lần một gợi ý, bấm đúng phím là tắt
  'voice',       // spoken dialogue (before settings: it sets the volume)
  'settings',
  'feed',
  'feedui',      // compat shim: C opens Facebook on the phone dock (VIEC code71)
  'radio',
  'phone',
  'grab',
  'forecast',
  'trade',
  'police_car',
  'life',
  'fuel',
  'wanted',
  'csgt',        // traffic police at the junctions, seen by 'wanted'
  'collect',
  'garage',
  'events',
  'festival',
  'mp',
  'ambience',
  'roofs',
  'dressing',
  'streetnames',   // street plates, the street name under the minimap, names on the big map
  'coords',        // position under the minimap + where the last bump was, for bug reports
  'vehdetail',
  'pursuit',
  'fuelsos',
  'dogthief',
  'nails',
  'thuoclao',
  'biahoi',
  'shipper',     // retired shift (;) — stats/console only; no help/achievement/map traces (VIEC code43 r2 #6)
  'wheelie',
  'redlight',    // "Vượt đèn đỏ": light countdown boards, red-run scan
  'hoso',        // hồ sơ anh Phong — violation ledger (localStorage)
  'phay',        // Phây post screen — mission-end captions + wall
  'grap_tut',    // code46 VIEC#3: dẫn đơn Grap đầu tiên sau ch1m1
  'story',       // story framework — Chapter 1 pilot (prison intro + 5 missions)
  'softpole',    // power poles and light posts: the bike slips past, never through
  'sidejobs',    // 5 bà bán hàng rong + việc đền gánh bà Sáu id 21 (VIEC code43 B: givers removed)
  'trafmuon',    // task-4 (VIEC code107 #4): GLB skins for traffic cars/buses
  'citymuon',    // task-5 (VIEC code107 #5): GLB bus stops + wooden moored boats
  'muon_cau',    // code121: Long Bien bridge from the original Sketchfab model (lazy, < 450 m)
  'oto',         // thuê/trả ô tô điện VF tại 2 điểm (VIEC code115) — chạy cuối để
                 // nhận KeyE/KeyH sau nearby/feedui/redlight, không nuốt phím của ai
 'bi_an',       // việc bí ẩn "Số lạ" nhắn (VIEC code146) — chạy cuối, không nuốt phím
 'pho_tau',     // cà phê đường tàu + ngồi chờ tàu + chụp ảnh P
 'lang_battrang', // Làng gốm Bát Tràng bên kia sông (VIEC battrang #1) — luôn có, dựng khi đến gần
];
