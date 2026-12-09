// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
//
// Help contract (read by help.js every time the F1 overlay opens): a hook
// object MAY carry
//   help: [{ key: 'Q', vi: 'Đổi kênh radio (khi đi xe)', en: 'Next radio station (riding)' }, ...]
//   helpTitle: ['Radio', 'Radio']        // optional section title [vi, en]; defaults to the id
// Rows appear in the help screen automatically — list every key your addon uses.
export const ADDONS = [
  'perf',
  'help',
  'settings',
];
