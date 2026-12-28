// hoso.js — HỒ SƠ ANH PHONG: the ledger anh Phong keeps of everything the
// player does on the road (KICH_BAN_50.md: "anh Phong ghi sổ mọi vi phạm"; at
// the end of the game the court reads it — the trial itself is V2, not now).
// LOI_CHU_GAME_30 #30: the ledger only keeps STORY missions and BUSTS at 3+
// stars (the caller gates the stars). Every other kind (redlight, wheelie,
// dog, nails…) is refused, and old saves drop those lines on load. The toast
// "📒 Anh Phong vừa ghi chuyện này vào sổ" fires once per kind (first entry only), not every
// time. Other addons keep their guarded one-liner hooks; add() filters.
// API (ctx.hoso, exposed right at create(); GH === ctx):
//   add(kind, vi, en) -> true   append one line (cap 500, persisted at once)
//   count(kind)       -> n      lines of that kind (no arg: total lines)
//   list(kind?)       -> array  lines oldest-first (copy; all kinds or one)
//   kinds             -> table  [kind, vi, en] labels for the UI/tests
// Kinds: story | drunk | streetrace | dog | nails | bust (see KEEP below —
// violation kinds are refused). Persisted in localStorage 'hanoi36_hoso'. The
// Phây app (phay.js) reads count() for one small bottom line and guards when
// this addon is missing or failed to load.
const SAVE_KEY = 'hanoi36_hoso';
const CAP = 500;
// LOI #30: story missions (incl. the chapter kinds story.js passes through
// K.hoso) + busts (3+ stars, gated at the caller). Violation kinds —
// redlight, wheelie — are refused and dropped from old saves.
const KEEP = ['story', 'drunk', 'streetrace', 'dog', 'nails', 'bust'];
const KINDS = [
  ['redlight', '🚦 Vượt đèn đỏ', 'Red-light runs'],
  ['wheelie', '🏍️ Bốc đầu bị bắt gặp', 'Wheelies spotted'],
  ['streetrace', '🏁 Đua xe tốc độ', 'Street races'],
  ['bust', '🚔 Bị công an bắt', 'Busts'],
  ['dog', '🐕 Vụ trộm chó', 'Dog-theft jobs'],
  ['nails', '🔩 Vụ rải đinh', 'Nail-scatterer jobs'],
  ['overload', '📦 Chở hàng quá tải', 'Overloading'],
  ['drunk', '🍺 Nồng độ cồn', 'Drunk riding'],
  ['story', '📒 Cốt truyện — nhiệm vụ', 'Story missions'],
];

export function create(ctx) {
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };

  // ---- load: corrupt/partial data is dropped, never fatal ----
  let lines = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (Array.isArray(raw)) {
      lines = raw
        .filter((l) => l && typeof l.kind === 'string' && typeof l.vi === 'string' && KEEP.indexOf(l.kind) >= 0)
        .map((l) => ({ kind: l.kind, vi: l.vi, en: typeof l.en === 'string' ? l.en : '', t: +l.t || 0 }))
        .slice(-CAP);
    }
  } catch { /* fresh */ }
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(lines)); } catch { /* private mode */ }
  }

  const api = {
    id: 'hoso',
    kinds: KINDS,
    add(kind, vi, en) {
      if (!kind || typeof kind !== 'string' || typeof vi !== 'string') return false;
      if (KEEP.indexOf(kind) < 0) return false;                    // LOI #30
      const first = !lines.some((l) => l.kind === kind);           // LOI #30: toast once per kind
      lines.push({ kind, vi, en: typeof en === 'string' ? en : '', t: Date.now() });
      if (lines.length > CAP) lines.splice(0, lines.length - CAP);
      save();
      if (first) toast('📒 Anh Phong vừa ghi chuyện này vào sổ', 'Brother Phong wrote it down in his ledger', '#ffd54a');
      return true;
    },
    count(kind) {
      if (!kind) return lines.length;
      let n = 0;
      for (const l of lines) if (l.kind === kind) n++;
      return n;
    },
    list(kind) {
      return kind ? lines.filter((l) => l.kind === kind) : lines.slice();
    },
    debug: { info: () => ({ lines: lines.length, byKind: KINDS.map(([k]) => [k, api.count(k)]) }) },
    dispose() { save(); },
  };
  ctx.hoso = api;
  return api;
}