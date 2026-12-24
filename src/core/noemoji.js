// src/core/noemoji.js — shared display-text guard (LOI #25).
// Headless QA containers lack emoji fonts: emoji/symbol codepoints in displayed
// text render as tofu boxes — QA R6–R14 caught them in the fuel gauge, Phây
// chrome, wheelie toasts and mission chips. Addons/UI call noEmoji() at DISPLAY
// time; data strings keep emoji. Ranges: everything in story.js plainTitle
// (#19) EXCEPT arrows U+2190–21FF — arrows render fine in QA fonts and are
// meaningful in help rows ('Mở điện thoại → app Phây') and key labels.
// Covers ⛽ 26FD, ✔ 2714, ⚠ 26A0, ✅ 2705 (within 2200–2BFF), emoji blocks
// 1F000–1FAFF (incl. flags), variation selector, ZWJ, keycap. Vietnamese
// letters and punctuation (– — ' ' · ₫) are outside these ranges.
const EMOJI_RE = /[\u{2200}-\u{2BFF}\u{1F000}-\u{1FAFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
export function noEmoji(s) {
  return String(s == null ? '' : s).replace(EMOJI_RE, '').replace(/[ \t]{2,}/g, ' ').trim();
}