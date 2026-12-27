// feedui.js — VIEC code71: the old always-visible #sh-feed Phây board is GONE;
// the one-and-only phone (phone.js) replaced it, docked bottom-left. This file
// keeps the ctx.feedUi API alive for old callers and forwards the old keys:
//   C   → enlarge the phone and open the Facebook app (like/comment live in
//         the phone's feed screen now)
//   I   → enlarge / dock the phone (handled by phone.js itself)
// row() is kept as a no-op: the HUD no longer renders board rows.
export function create(ctx) {
  const phone = () => (ctx.addons || []).find((a) => a && a.id === 'phone');
  const api = {
    id: 'feedui',
    helpTitle: ['Facebook', 'Facebook'],
    help: [
      { key: 'C', vi: 'Mở Facebook trên điện thoại: đọc, thích, bình luận', en: 'Open Facebook on the phone: read, like, comment' },
      { key: 'I', vi: 'Phóng to / thu gọn điện thoại', en: 'Enlarge / dock the phone' },
    ],
    // old HUD board hook — the phone feed screen renders rows itself now
    row() { /* no-op (board removed) */ },
    setOpen(v) { const p = phone(); if (p) p.setOpen(!!v); },
    get isOpen() { const p = phone(); return !!(p && p.isOpen); },
    start() { /* nothing to mount — the phone owns the screen now */ },
    key(e) {
      if (e.repeat || !ctx.state.started) return false;
      const p = phone();
      if (!p) return false;
      // C: enlarge the phone straight into Facebook (phone.js does the same —
      // whoever runs first wins, both paths are identical)
      if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey) {
        const a = document.activeElement;
        if (a && /INPUT|TEXTAREA/.test(a.tagName)) return false;
        if (p.isOpen) { /* already open — C just re-focuses the feed */ }
        else if (!ctx.state.started || p.debug().display === 'none') return false;
        p.setOpen(true);
        p.act('app:feed');
        return true;
      }
      return false;   // everything else (I, Esc, arrows) belongs to phone.js
    },
  };
  ctx.feedUi = api;
  return api;
}