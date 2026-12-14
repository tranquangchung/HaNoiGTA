// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
export const ADDONS = [
  'perf',
  'achieve',     // "Thành tựu" achievements, ` toggles the list
  'boats',
  'duo',
  'gfx',
  'metro',
  'help',
  'settings',
  'feed',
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
  'boats',
  'ambience',
  'oqsound',
  'roofs',
  'dressing',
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
  'story',       // story framework — Chapter 1 pilot (prison intro + 5 missions)
  'devtools',   // ?dev=1 only: free-fly, teleport menu, super-speed, map-click TP, HUD
];
