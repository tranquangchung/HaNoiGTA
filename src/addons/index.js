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
  'roofs',
  'dressing',
  'vehdetail',
  'pursuit',
  'redlight',    // "Vượt đèn đỏ": light countdown, red-light cameras, Y challenge
];
