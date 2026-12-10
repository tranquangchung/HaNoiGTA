// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
export const ADDONS = [
  'perf',
  'duo',
  'gfx',
  'metro',
  'help',
  'settings',
  'feed',
  'radio',
  'phone',
  'grab',        // Grab app in the phone: xe ôm to a landmark
  'forecast',    // Dự báo app in the phone: 6-hour rain forecast
  'trade',
  'life',
  'fuel',
  'wanted',
  'collect',
  'garage',
  'events',
  'festival',
  'mp',
  'achieve',
  'boats',
];
