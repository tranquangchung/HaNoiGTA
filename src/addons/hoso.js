// hoso.js — HỒ SƠ ANH PHONG: the ledger anh Phong keeps of everything the
// player does on the road (KICH_BAN_50.md: "anh Phong ghi sổ mọi vi phạm"; at
// the end of the game the court reads it — the trial itself is V2, not now).
// Other addons hook one guarded line each: `if (ctx.hoso && ctx.hoso.add)
// ctx.hoso.add(kind, vi, en)` — red-light camera fines (redlight.js), police
// busts (34_police.js doBust), wheelies spotted by a cop (wheelie.js), dog-
// theft jobs (dogthief.js), nail-scatterer jobs (nails.js), story missions
// (story.js). Every add pops the toast "📒 Anh Phong đã ghi sổ".
// API (ctx.hoso, exposed right at create(); GH === ctx):
//   add(kind, vi, en) -> true   append one line (cap 500, persisted at once)
//   count(kind)       -> n      lines of that kind (no arg: total lines)
//   list(kind?)       -> array  lines oldest-first (copy; all kinds or one)
//   kinds             -> table  [kind, vi, en] labels for the UI/tests
// Kinds: redlight | wheelie | streetrace | bust | dog | nails | overload |
// drunk | story (streetrace/overload/drunk have no hook yet — future addons
// use the same one-liner). Persisted in localStorage 'hanoi36_hoso'. The Phây
// phone app (phay.js) reads count()/kinds for its "Hồ sơ" tab and guards when
// this addon is missing or failed to load.
const SAVE_KEY = 'hanoi36_hoso';
const CAP = 500;
const KINDS = [
  ['redlight', '🚦 Vượt đèn đỏ', 'Red-light runs'],
  ['wheelie', '🏍️ Bốc đầu bị bắt gặp', 'Wheelies spotted'],
  ['streetrace', '🏁 Đua xe tốc độ', 'Street races'],
  ['bust', '🚔 Bị công an bắt', 'Busts'],
  ['dog', '🐕 Vụ trộm chó', 'Dog-theft jobs'],
  ['nails', '🔩 Vụ rải đinh', 'Nail-scatterer jobs'],
  ['overload', '📦 Chở hàng quá tải', 'Overloading'],
  ['drunk', '🍺 Nồng độ cồn', 'Drunk riding'],
  ['story', '📒 Cốt chuyện — nhiệm vụ', 'Story missions'],
];

export function create(ctx) {
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };

  // ---- load: corrupt/partial data is dropped, never fatal ----
  let lines = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (Array.isArray(raw)) {
      lines = raw
        .filter((l) => l && typeof l.kind === 'string' && typeof l.vi === 'string')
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
      lines.push({ kind, vi, en: typeof en === 'string' ? en : '', t: Date.now() });
      if (lines.length > CAP) lines.splice(0, lines.length - CAP);
      save();
      toast('📒 Anh Phong đã ghi sổ', 'Brother Phong wrote it down in his ledger', '#ffd54a');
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