// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
export const ADDONS = [
  'perf',
  'talklog',     // "Xem lại thoại": first in line so its Esc wins while open
  'achieve',     // "Thành tựu" achievements, ` toggles the list
  'nearby',      // central "what can I do here" hints + E/B/Q dispatch (yields to story)
  'boats',
  'gfx',
  'metro',
  'help',
  'tips',          // onboarding — 60s đầu, mỗi lần một gợi ý, bấm đúng phím là tắt
  'settings',
  'feed',
  'feedui',      // Phây board: open (C), resize, like, comment
  'radio',
  'phone',
  'grab',
  'forecast',
  'trade',
  'life',
  'fuel',
  'wanted',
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
  'bulky',
  'thuoclao',
  'biahoi',
  'shipper',
  'wheelie',
  'redlight',    // "Vượt đèn đỏ": light countdown, red-light cameras, Y challenge
  'hoso',        // hồ sơ anh Phong — violation ledger (localStorage)
  'phay',        // Phây post screen — mission-end captions + wall
  'grap_tut',    // code46 VIEC#3: dẫn đơn Grap đầu tiên sau ch1m1
  'story',       // story framework — Chapter 1 pilot (prison intro + 5 missions)
  'sidejobs',    // người giao việc vặt + 5 bà bán hàng rong tông đổ gánh (VIEC code20 A+B)
  'story_ending',// finale — prison cell court + Phây-wall credits (Q1.md mục D)
];
