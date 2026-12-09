// addons/index.js — feature modules loaded by main.js after the core boots.
// Names are file names in this folder without .js. Each module exports create(ctx) and returns hooks: key(e), start(), update(h), frame(dt).
// A failing addon is skipped with a console warning; the game keeps running.
export const ADDONS = [
  'perf',
  'festival',    // Tết / Trung thu / Quốc khánh decorations + fireworks
];
