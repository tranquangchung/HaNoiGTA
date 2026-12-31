// ban_thu.js: mission picker for the TEST build only (injected by ban_thu.py, never in the real game).
(() => {
const M = /*M*/[], NEW = [11, 40, 37, 44, 28, 19, 21, 34, 38, 42, 20, 36, 25, 24, 22, 23, 3, 4, 6, 7, 9, 10, 21, 34, 39], FIX = [1, 11, 14, 15, 16, 17, 18, 19, 27, 28, 37, 48];
const PLACES = [['Cà phê đường tàu', 557, -762, 10], ['Thả diều', 975, -176, 10], ['Lò cò', 726, -176, 10], ['Đá cầu', -17, -231, 10],
  ['Rối nước (20h)', 196, -142, 20], ['Bia hơi (20h)', 614, -300, 20], ['Trạm đo cồn (20h)', 256, 110, 20], ['Ga Cát Linh', -632, 396, 10]];
const G = () => window.GH, info = () => G().story.debug.info();
const hour = (h) => { G().state.dayT = (((h - 6) % 24) + 24) % 24 / 24; };
const go = (n) => { sessionStorage.setItem('thu', n); location.reload(); };
const last = () => +(sessionStorage.getItem('thuDang') || 0);
const css = document.createElement('style');
css.textContent = '#thuB{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99998;background:#ffd166;color:#1a1a1a;border:0;border-radius:9px;padding:7px 14px;font:700 14px system-ui;cursor:pointer}' +
 '#thuP{position:fixed;inset:4vh 6vw;z-index:99999;background:#10162af5;color:#fff;border:2px solid #ffd166;border-radius:14px;padding:16px;overflow:auto;font:15px system-ui;display:none}' +
 '#thuP h3{margin:12px 0 6px;color:#ffd166;font-size:16px}#thuP .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:6px}' +
 '#thuP button{background:#22305a;color:#fff;border:1px solid #4a5c94;border-radius:8px;padding:8px 10px;font:14px system-ui;text-align:left;cursor:pointer}#thuP button:hover{background:#35488a}' +
 '#thuP button.n{background:#7a4b00;border-color:#ffd166}#thuP button.f{background:#1c5a3a;border-color:#6fe0a0}' +
 '#thuP .m{display:flex;gap:4px}#thuP .m>button:first-child{flex:1}#thuP .m>.ok{width:42px;text-align:center;font-weight:800;font-size:18px;color:#5b6ea8;padding:4px}' +
 '#thuP .m.x>.ok{background:#1fae54;border-color:#7dffab;color:#fff}#thuP .m.x>button:first-child{border-color:#1fae54}';
document.head.appendChild(css);
const b = document.createElement('button'), p = document.createElement('div');
b.id = 'thuB'; b.textContent = 'CHỌN NHIỆM VỤ (F2)'; p.id = 'thuP';
document.body.append(b, p);
let was = false;
const open = (on) => { if (!G() || !G().state) return; if (on && p.style.display !== 'block') was = !!G().state.paused; p.style.display = on ? 'block' : 'none'; G().state.paused = on ? true : was; b.blur(); };
const btn = (t, f, c) => { const x = document.createElement('button'); x.textContent = t; x.className = c || ''; x.onclick = () => { x.blur(); f(); }; return x; };
const sec = (t, list) => { const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = t; g.className = 'g'; g.append(...list); p.append(h, g); };
// green ticks: missions the owner has played and approved; kept in this browser only
// OK0 = approved by message; {on, off} = clicks in this browser, so a longer OK0 still shows up later
const OK0 = [1, 2, 5, 12, 13, 15, 16, 17, 26, 31, 32, 33, 34, 36, 41], rows = [];
let sv = null; try { sv = JSON.parse(localStorage.getItem('thuDuyet')); } catch (e) { /* private window */ }
if (Array.isArray(sv)) sv = { on: sv, off: [] };
sv = sv && sv.on && sv.off ? sv : { on: [], off: [] };
const OK = new Set([...OK0, ...sv.on].filter((n) => !sv.off.includes(n)));
const paint = () => { for (const [n, d] of rows) { d.classList.toggle('x', OK.has(n)); d.lastChild.title = OK.has(n) ? 'Đã duyệt, bấm để bỏ tích' : 'Bấm để tích là được rồi'; } const c = document.getElementById('thuDem'); if (c) c.textContent = 'Đã duyệt ' + OK.size + '/' + M.length + '. Chơi xong thấy được thì bấm ô ✓ cạnh tên nhiệm vụ, bấm lại là bỏ tích.'; };
const tick = (n) => { const on = !OK.has(n); if (on) OK.add(n); else OK.delete(n); sv.on = sv.on.filter((x) => x !== n); sv.off = sv.off.filter((x) => x !== n); sv[on ? 'on' : 'off'].push(n); try { localStorage.setItem('thuDuyet', JSON.stringify(sv)); } catch (e) { /* private window */ } paint(); };
const ALL = M.map((m) => m[0]).sort((x, y) => x - y);
const mb = (m) => {
  const d = document.createElement('div'); d.className = 'm'; rows.push([m[0], d]);
  d.dataset.n = m[0];   // the number shown is the place in the list (1, 2, 3...), the old id number stays inside
  d.append(btn('Nhiệm vụ ' + (ALL.indexOf(m[0]) + 1) + ': ' + m[2], () => go(m[0]), NEW.includes(m[0]) ? 'n' : FIX.includes(m[0]) ? 'f' : ''), btn('✓', () => tick(m[0]), 'ok'));
  return d;
};
const by = (l) => M.filter((m) => l.includes(m[0])).map(mb);
// jump to where the errand wants the player next: a few steps short of it, looking at it
const say = (t) => G().hud.toast(t, '', '#ffd166');
// a story mission that waits for its giver: that person is the next step
const giver = () => { const i = info(), o = i.giverPos; return o && i.phase === 'idle' ? { x: o.x, z: o.z, who: i.giverName, obj: 'Gặp ' + i.giverName + ': bấm Q để nói chuyện' } : null; };
const jump = (nv) => {   // nv: a mission was picked, so an unfinished stranger errand must not win
  const g = G(), P = g.player, s = P.state, t = nv ? giver() : (g.bian && g.bian.step) || giver(), v = !s.onFoot && s.vehicle;
  if (!t) { say('Đang làm nhiệm vụ rồi, đi theo lá cờ trên bản đồ (M). Muốn đổi thì bấm F2.'); return; }
  if (g.freeCam || (g.thuyen && g.thuyen.riding) || (v && (v.onWater || /canoe|swan|cruise|heli/.test(v.type)))) { say('Đang trên tàu, thuyền hoặc trực thăng: ' + t.obj); return; }
  let q = null;
  for (const r of v ? [10, 14, 7] : [6, 5, 8, 4]) for (let i = 0; i < 12 && !q; i++) {
    const a = i * Math.PI / 6, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r;
    if (g.city.waterAt && g.city.waterAt(x, z)) continue;
    let free = true;
    for (let k = 0; k <= 1 && free; k += 0.25) for (const c of g.city.colliders.query(x + (t.x - x) * k * 0.7, z + (t.z - z) * k * 0.7, v ? 1.6 : 0.6)) if (c.miny < 1.8 && c.maxy > 0.3) { free = false; break; }
    if (free) q = [x, z];
  }
  q = q || [t.x, t.z];
  const h = Math.atan2(t.x - q[0], t.z - q[1]);
  P.teleport(q[0], q[1], h); if (P.camera) { P.camera.yaw = h; P.camera.snap = true; }
  if (t.who) { g.story.toggleFlag(true); if (v && P.detachVehicle) setTimeout(() => { if (!s.onFoot) P.detachVehicle(); }, 250); say(t.obj); return; }   // beside the bike, facing the person
  say(t.obj + ' (F3: nhảy tới bước kế)');
};
sec('Bản chơi thử: bấm nhiệm vụ nào là chơi nhiệm vụ đó từ đầu', [
  btn('↻ Chơi lại nhiệm vụ này từ đầu', () => { const i = info(), id = i.cur || i.next, m = M.find((x) => x[1] === id); go(last() || (m ? m[0] : 1)); }),
  btn('Thêm 5 triệu', () => { G().player.state.money += 5e6; open(false); }),
  btn('Xoá sao truy nã', () => { G().police.setHeat(0); open(false); }),
  btn('Đầy máu, no bụng', () => { const s = G().player.state; s.health = 100; s.fed = 100; s.stamina = 100; open(false); }),
  btn('Nhảy tới chỗ nhiệm vụ bí ẩn cần (F3)', () => { open(false); jump(); }),
  btn('📋 Chép danh sách đã tích', () => {
    const l = [...OK].sort((x, y) => x - y), t = 'Đã duyệt ' + l.length + '/50: ' + l.join(', '), c = document.getElementById('thuDem');
    const ok = () => { c.textContent = 'Đã chép, dán vào khung chat là được. ' + t; };
    const by = () => { window.prompt('Chép dòng này:', t); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, by); else by();
  }),
  btn('Đóng (F2)', () => open(false))]);
{ const c = document.createElement('div'); c.id = 'thuDem'; c.style.cssText = 'margin-top:12px;color:#7dffab;font-weight:700'; p.append(c); }
// the 37 missions of this branch. A rewrite moves from REDO to TRY when it ships.
const TRY = [11, 40, 37, 44, 28, 19, 21, 38, 42, 20, 25, 24, 22, 23, 3, 4, 6, 7, 9, 14, 39], REDO = [], KEEP = [...OK0, ...TRY, ...REDO];
sec('🎮 Chơi thử rồi chấm giúp (' + TRY.length + ')', by(TRY));
sec('✅ Đã duyệt (' + OK0.length + ')', by(OK0));
if (REDO.length) sec('🔨 Đang làm lại, tạm thời vẫn là bản cũ (' + REDO.length + ')', by(REDO));
if (M.length > KEEP.length) sec('❓ Chưa quyết giữ hay bỏ (' + (M.length - KEEP.length) + ')', M.filter((m) => !KEEP.includes(m[0])).map(mb));
sec('Nhiệm vụ bí ẩn của "Số lạ" (bấm là tới nơi, F3 nhảy tới bước kế)', [['tau_dien', '☂️ Chiếc ô đỏ'], ['dep', '🩴 Chiếc dép tổ ong'], ['thung', '📦 Ba thùng xốp'],
  ['oto', '🐔 Bà cụ và con gà'], ['truc_thang', '🚁 Cụ Rùa từ trên trời']].map((q) => btn(q[1], () => {
  open(false); if (!G().state.started) window.ghStart();
  const st = info(), P = G().player; if (st.cur) G().story.giveUp();
  if (P.state.vehicle && !P.state.onFoot && P.detachVehicle) P.detachVehicle();
  P.state.money = Math.max(P.state.money || 0, 1e6); hour(9);
  G().bian.mature(); G().bian.force(q[0]); G().bian.accept(); setTimeout(() => jump(), 700); })));
sec('Chỗ chơi: bấm là tới nơi', PLACES.map((q) => btn(q[0], () => { open(false); const P = G().player;
  if (P.state.vehicle && !P.state.onFoot && P.detachVehicle) P.detachVehicle(); hour(q[3]); P.teleport(q[1], q[2], 0); })));
paint();
b.onclick = () => open(p.style.display !== 'block');
for (const t of ['pointerdown', 'mousedown', 'wheel', 'touchstart']) { p.addEventListener(t, (e) => e.stopPropagation()); b.addEventListener(t, (e) => e.stopPropagation()); }
window.addEventListener('keydown', (e) => {
  if (e.code === 'F2') { e.preventDefault(); e.stopImmediatePropagation(); open(p.style.display !== 'block'); }
  else if (e.code === 'F3') { e.preventDefault(); e.stopImmediatePropagation(); if (G() && G().state.started) { open(false); jump(); } }
  else if (p.style.display === 'block') { e.stopImmediatePropagation(); if (e.code === 'Escape') open(false); }
}, true);
// after the reload: put the story just before mission n, then start the game
const n = +(sessionStorage.getItem('thu') || 0);
if (n) {
  sessionStorage.removeItem('thu'); sessionStorage.setItem('thuDang', n);
  const t = setInterval(() => {
    if (!G() || !G().story || !G().player || !window.ghStart) return;
    clearInterval(t);
    const m = M.find((x) => x[0] === n), done = M.filter((x) => x[0] < n).map((x) => x[1]);
    G().story.debug.load({ introSeen: true, pick: m[1], done, paid: done.slice(), cardSeen: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    const s = G().player.state; s.money = Math.max(s.money || 0, 5e6); s.health = 100; s.fed = 100;
    hour(m[3]); window.ghStart(); hour(m[3]);
    window.__thu = n;
    let k = 0; const w = setInterval(() => {                   // straight to the person who gives it, flag on the map
      const i = info(); if (++k > 60 || i.cur) { clearInterval(w); return; }
      if (!giver() || i.placePending) return;
      clearInterval(w); setTimeout(() => jump(true), 500);
    }, 250);
  }, 200);
}
})();
