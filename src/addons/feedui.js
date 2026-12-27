// feedui.js — makes the always-visible Phây board (#sh-feed, built by the HUD)
// readable and usable:
//   C      open / close the big view (frees the mouse; Esc also closes it)
//   drag the corner grip = resize, A- / A+ = text size, wheel = scroll,
//   every post has Thích (like) and Bình luận (comment).
// The game keeps running while it is open. Sizes are kept in localStorage.
const SAVE_KEY = 'hanoi36_feedui';
const CSS = `
#sh-feed .hd .sp{flex:1}
#sh-feed .fb{pointer-events:auto;cursor:pointer;border:1px solid rgba(154,208,255,.45);background:rgba(79,140,255,.18);color:#dcecff;
 border-radius:6px;font:700 11px/1 system-ui,sans-serif;letter-spacing:0;padding:4px 7px;white-space:nowrap}
#sh-feed .fb:hover{background:rgba(79,140,255,.45)}
#sh-feed .fb.on{background:#c23a58;border-color:#ff8fa3;color:#fff}
#sh-feed .grip{position:absolute;right:0;top:0;width:18px;height:18px;cursor:nesw-resize;touch-action:none;
 background:linear-gradient(45deg,transparent 58%,rgba(154,208,255,.75) 58% 66%,transparent 66% 76%,rgba(154,208,255,.75) 76% 84%,transparent 84%)}
#sh-feed .hd{padding-right:14px;align-items:center}
#sh-feed .big{display:none}
#sh-feed.open{z-index:45;cursor:default;background:rgba(9,14,28,.95);display:flex;flex-direction:column}
#sh-feed.open .big{display:inline-block}
#sh-feed.open .rows{overflow-y:auto;flex:1;gap:10px;padding-right:6px;user-select:text}
#sh-feed.open .rw{flex-wrap:wrap;padding-top:10px}
#sh-feed.open .nm{max-width:none}
#sh-feed.open .tx{flex:1 0 100%;order:3;display:block;-webkit-line-clamp:none;overflow:visible;line-height:1.45}
#sh-feed.open .lk{margin-left:auto;font-size:inherit}
#sh-feed.open .act{order:4;flex:1 0 100%;display:flex;gap:8px}
#sh-feed.open .act .fb{font-size:12.5px;padding:6px 11px}
#sh-feed.open .cm{order:5;flex:1 0 100%;padding-left:10px;border-left:2px solid rgba(79,140,255,.5);opacity:.95}
#sh-feed.open .cm b{color:#9ad0ff}
#sh-feed.open .wr{order:6;flex:1 0 100%;display:flex;gap:6px}
#sh-feed.open .wr input{flex:1;min-width:0;font:inherit;color:#fff;background:#18213a;border:1px solid #4f8cff;border-radius:6px;padding:6px 9px}
@media (pointer:coarse){#sh-feed.open{bottom:12px}}`;

export function create(ctx) {
  const S = { cw: 320, ch: 186, ow: 460, oh: 0, fs: 13, ofs: 15 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) for (const k in S) if (Number.isFinite(s[k])) S[k] = s[k];
  } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private mode */ } };
  let box = null, open = false, writeId = 0, tog = null;
  const mk = (tag, cls, parent, text) => {
    const e = document.createElement(tag); e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const redraw = () => { if (box) box.dataset.dirty = '1'; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function fit() {          // stay on screen and below the top-left panels
    if (!box) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    let top = 12;
    for (const q of ['.sh-tl', '#st-panel']) {
      const n = document.querySelector(q), r = n && n.getBoundingClientRect();
      if (r && r.width && r.left < 330 && r.bottom < vh - 120) top = Math.max(top, r.bottom + 10);
    }
    const w = clamp(open ? S.ow : S.cw, 240, Math.min(open ? 900 : 560, vw - 24));
    const h = clamp(open ? S.oh || Math.round(vh * 0.7) : S.ch, 90, Math.max(110, vh - top - 14));
    box.style.width = w + 'px';
    box.style.maxHeight = h + 'px';
    box.style.height = open || S.ch !== 186 ? h + 'px' : '';
    box.style.setProperty('--fs', (open ? S.ofs : S.fs) + 'px');
    redraw();
  }
  function setOpen(v) {
    if (!box || v === open) return;
    open = v; writeId = 0;
    if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur();
    box.classList.toggle('open', open);
    if (box.style.display !== 'none') box.style.display = open ? 'flex' : 'block';
    tog.textContent = open ? 'Thu nhỏ (C)' : 'C: mở to';
    if (open) {
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      if (ctx.feed) ctx.feed.markRead();
    }
    fit();
  }
  function font(d) {
    const k = open ? 'ofs' : 'fs';
    S[k] = clamp(S[k] + d, 11, 24); save(); fit();
  }
  function button(parent, cls, text, on) {
    const b = mk('button', 'fb ' + cls, parent, text);
    b.type = 'button'; b.tabIndex = -1;
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); on(e); });
    return b;
  }

  // called by the HUD for every post of the open view
  function row(rw, p) {
    const f = ctx.feed, act = mk('div', 'act', rw);
    button(act, p.liked ? 'on' : '', p.liked ? '♥ Đã thích' : '♡ Thích', () => { f.like(p.id); });
    button(act, '', 'Bình luận (' + (p.cmt | 0) + ')', () => { writeId = writeId === p.id ? 0 : p.id; redraw(); });
    for (const c of p.cm || []) {
      const d = mk('div', 'cm', rw);
      mk('b', '', d, c.u + ': '); d.appendChild(document.createTextNode(c.c));
    }
    if (writeId !== p.id) return;
    const wr = mk('div', 'wr', rw), inp = mk('input', '', wr);
    inp.maxLength = 140; inp.placeholder = 'Viết bình luận rồi bấm Enter…';
    const send = () => { const t = inp.value; inp.blur(); writeId = 0; f.comment(p.id, t); redraw(); };
    inp.addEventListener('keydown', (e) => {          // typing never drives the bike
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) send();
      else if (e.key === 'Escape') { inp.blur(); writeId = 0; redraw(); }
    });
    button(wr, '', 'Gửi', send);
    setTimeout(() => inp.focus(), 0);
  }

  function mount() {
    box = document.getElementById('sh-feed');
    if (!box) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const hd = box.querySelector('.hd');
    mk('span', 'sp', hd);
    button(hd, 'big', 'A−', () => font(-1));
    button(hd, 'big', 'A+', () => font(1));
    tog = button(hd, '', 'C: mở to', () => setOpen(!open));
    const grip = mk('div', 'grip', box);
    grip.title = 'Kéo để đổi cỡ';
    let d = null;
    grip.addEventListener('pointerdown', (e) => {
      const r = box.getBoundingClientRect();
      d = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
      try { grip.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
      e.preventDefault(); e.stopPropagation();
    });
    grip.addEventListener('pointermove', (e) => {
      if (!d) return;
      S[open ? 'ow' : 'cw'] = Math.round(clamp(d.w + e.clientX - d.x, 240, 900));
      S[open ? 'oh' : 'ch'] = Math.round(clamp(d.h - (e.clientY - d.y), 90, window.innerHeight));
      fit();
    });
    const end = () => { if (d) { d = null; save(); } };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('click', () => { if (!open) setOpen(true); });
    box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    window.addEventListener('resize', fit);
    fit();
  }

  const api = {
    id: 'feedui',
    helpTitle: ['Bảng Facebook', 'Facebook feed'],
    help: [{ key: 'C', vi: 'Mở to / thu nhỏ bảng Facebook: đọc, thích, bình luận; kéo góc để đổi cỡ', en: 'Open / close the Facebook board: read, like, comment; drag the corner to resize' }],
    row, setOpen,
    get isOpen() { return open; },
    start() { if (!box) mount(); },
    key(e) {
      if (!box || e.repeat || !ctx.state.started) return false;
      if (e.code === 'Escape' && open) { setOpen(false); return true; }
      const a = document.activeElement;
      if (e.code !== 'KeyC' || e.ctrlKey || e.metaKey || (a && /INPUT|TEXTAREA/.test(a.tagName))) return false;
      if (!open && getComputedStyle(box).display === 'none') return false;
      setOpen(!open);
      return true;
    },
  };
  ctx.feedUi = api;
  return api;
}
