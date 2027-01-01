// ban_thu.js: mission picker for the TEST build only (injected by ban_thu.py, never in the real game).
(() => {
const M = /*M*/[];
const PLACES = [['Cà phê đường tàu', 557, -762, 10], ['Thả diều', 975, -176, 10], ['Lò cò', 726, -176, 10], ['Đá cầu', -17, -231, 10],
  ['Rối nước (20h)', 196, -142, 20], ['Bia hơi (20h)', 614, -300, 20], ['Trạm đo cồn (20h)', 256, 110, 20], ['Ga Cát Linh', -632, 396, 10]];
const G = () => window.GH, info = () => G().story.debug.info();
const hour = (h) => { G().state.dayT = (((h - 6) % 24) + 24) % 24 / 24; };
const go = (n) => { try { sessionStorage.setItem('thu', n); } catch (e) { /* storage blocked */ } location.reload(); };
const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* storage blocked */ } return null; };
const last = () => +(ss('thuDang') || 0);
const css = document.createElement('style');
css.textContent = '#thuB{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99998;background:#ffd166;color:#1a1a1a;border:0;border-radius:9px;padding:7px 14px;font:700 14px system-ui;cursor:pointer}' +
 '#thuP{position:fixed;inset:4vh 6vw;z-index:99999;background:#10162af5;color:#fff;border:2px solid #ffd166;border-radius:14px;padding:16px;overflow:auto;font:15px system-ui;display:none}' +
 '#thuP h3{margin:12px 0 6px;color:#ffd166;font-size:16px}#thuP .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:6px}' +
 '#thuP button{background:#22305a;color:#fff;border:1px solid #4a5c94;border-radius:8px;padding:8px 10px;font:14px system-ui;text-align:left;cursor:pointer}#thuP button:hover{background:#35488a}' +
 '#thuP button.n{background:#7a4b00;border-color:#ffd166}#thuP button.f{background:#1c5a3a;border-color:#6fe0a0}' +
 '#thuP .m{display:flex;gap:4px}#thuP .m>button:first-child{flex:1}#thuP .m>.ok{width:42px;text-align:center;font-weight:800;font-size:18px;color:#5b6ea8;padding:4px}' +
 '#thuP .m.x>.ok{background:#1fae54;border-color:#7dffab;color:#fff}#thuP .m.x>button:first-child{border-color:#1fae54}';
css.textContent += '#thuP .m>.gc{width:42px;text-align:center;padding:4px;color:#8fa3dd}#thuP .m.co>.gc{background:#7a4b00;border-color:#ffd166;color:#ffd166}' +
 '#thuGL{color:#ffd166;font-weight:700;font-size:16px}#thuGN{width:100%;box-sizing:border-box;margin:6px 0;padding:9px;border-radius:8px;border:1px solid #ffd166;background:#0b1020;color:#fff;font:15px/1.4 system-ui;resize:vertical}#thuGS{color:#7dffab;margin-bottom:6px}';
document.head.appendChild(css);
const b = document.createElement('button'), p = document.createElement('div');
b.id = 'thuB'; b.textContent = 'CHỌN NHIỆM VỤ (F2)'; p.id = 'thuP';
document.body.append(b, p);
let was = false;
const open = (on) => { if (!G() || !G().state) return; if (on && p.style.display !== 'block') was = !!G().state.paused; p.style.display = on ? 'block' : 'none'; G().state.paused = on ? true : was; b.blur(); if (on) { if (document.pointerLockElement) document.exitPointerLock(); const i = info(), m = M.find((x) => x[1] === i.cur); note(m ? m[0] : last()); } else document.activeElement && document.activeElement.blur(); };
const btn = (t, f, c) => { const x = document.createElement('button'); x.textContent = t; x.className = c || ''; x.onclick = () => { x.blur(); f(); }; return x; };
const sec = (t, list) => { const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = t; g.className = 'g'; g.append(...list); p.append(h, g); };
// green ticks: missions the owner has played and approved; kept in this browser only
// OK0 = approved by message; {on, off} = clicks in this browser, so a longer OK0 still shows up later
const OK0 = [1, 2, 3, 5, 6, 11, 12, 13, 14, 15, 16, 17, 19, 20, 22, 23, 24, 26, 28, 31, 32, 33, 34, 36, 41, 42, 44], rows = [];
let sv = null; try { sv = JSON.parse(localStorage.getItem('thuDuyet')); } catch (e) { /* private window */ }
if (Array.isArray(sv)) sv = { on: sv, off: [] };
sv = sv && sv.on && sv.off ? sv : { on: [], off: [] };
const OK = new Set([...OK0, ...sv.on].filter((n) => !sv.off.includes(n)));
const GR = {};   // the two groups of the list: still to play, approved
const place = () => {   // a tick moves the mission down to the approved group at once, a second click brings it back
  if (!GR.no) return;
  for (const [n, d] of rows) GR[OK.has(n) ? 'ok' : 'no'].g.append(d);
  const k = rows.filter((r) => OK.has(r[0])).length;
  GR.no.h.textContent = '🎮 Chưa duyệt: chơi thử rồi chấm giúp (' + (rows.length - k) + ')';
  GR.ok.h.textContent = '✅ Đã duyệt (' + k + ')';
};
const paint = () => { place(); for (const [n, d] of rows) { d.classList.toggle('x', OK.has(n)); d.lastChild.title = OK.has(n) ? 'Đã duyệt, bấm để bỏ tích' : 'Bấm để tích là được rồi'; } const c = document.getElementById('thuDem'); if (c) c.textContent = 'Đã duyệt ' + rows.filter((r) => OK.has(r[0])).length + '/' + M.length + '. Chơi xong thấy được thì bấm ô ✓ cạnh tên nhiệm vụ, bấm lại là bỏ tích.'; };
const tick = (n) => { const on = !OK.has(n); if (on) OK.add(n); else OK.delete(n); sv.on = sv.on.filter((x) => x !== n); sv.off = sv.off.filter((x) => x !== n); sv[on ? 'on' : 'off'].push(n); try { localStorage.setItem('thuDuyet', JSON.stringify(sv)); } catch (e) { /* private window */ } paint(); };
// the owner's remarks, one per mission (0 = anything else); kept in this browser, copied in one go
let NT = {}; try { NT = JSON.parse(localStorage.getItem('thuGhiChu')) || {}; } catch (e) { /* private window */ }
let noteN = 0;
const noteName = (n) => { const m = M.find((x) => x[0] === n); return m ? 'Nhiệm vụ ' + (ALL.indexOf(n) + 1) + ': ' + m[2] : 'Chuyện chung'; };
const noteAll = () => [...ALL, 0].filter((n) => NT[n] && NT[n].trim());
const noteText = () => { const s = [...document.scripts].map((x) => x.src + x.textContent.slice(0, 4000)).concat(performance.getEntriesByType('resource').map((x) => x.name)).map((x) => (x.match(/game\.([0-9a-f]{4})[0-9a-f]*\.js/) || [])[1]).find(Boolean);
  return 'Ghi chú chơi thử' + (s ? ' (bản ' + s + ')' : '') + '\n' + noteAll().map((n) => '- ' + noteName(n) + ': ' + NT[n].trim()).join('\n'); };
const notePaint = () => { for (const [n, d] of rows) d.classList.toggle('co', !!(NT[n] && NT[n].trim()));
  document.getElementById('thuGL').textContent = 'Đang ghi cho: ' + noteName(noteN);
  document.getElementById('thuGS').textContent = noteAll().length ? 'Đã ghi ' + noteAll().length + ' chỗ, tự lưu. Xong hết thì bấm "Chép hết ghi chú" rồi dán vào khung chat.' : 'Gõ vào đây, tự lưu. Muốn ghi cho bài khác thì bấm ✎ cạnh tên bài đó.'; };
const note = (n) => { noteN = n; const x = document.getElementById('thuGN'); x.value = NT[n] || ''; notePaint(); p.scrollTop = 0; x.focus(); };
const noteCopy = () => { const s = document.getElementById('thuGS'), t = noteText();
  if (!noteAll().length) { s.textContent = 'Chưa ghi gì cả.'; return; }
  const ok = () => { s.textContent = 'Đã chép ' + noteAll().length + ' ghi chú, dán vào khung chat là được.'; };
  const by = () => { const x = document.createElement('textarea'); x.value = t; p.append(x); x.select(); let y = false; try { y = document.execCommand('copy'); } catch (e) { /* old browser */ } x.remove(); if (y) ok(); else window.prompt('Chép dòng này:', t); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, by); else by(); };
const ALL = M.map((m) => m[0]).sort((x, y) => x - y);
const mb = (m) => {
  const d = document.createElement('div'); d.className = 'm'; rows.push([m[0], d]);
  d.dataset.n = m[0];   // the number shown is the place in the list (1, 2, 3...), the old id number stays inside
  d.append(btn('Nhiệm vụ ' + (ALL.indexOf(m[0]) + 1) + ': ' + m[2], () => go(m[0])), btn('✎', () => note(m[0]), 'gc'), btn('✓', () => tick(m[0]), 'ok'));
  return d;
};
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
{ const w = document.createElement('div'), l = document.createElement('div'), x = document.createElement('textarea'), g = document.createElement('div'), s = document.createElement('div');
  l.id = 'thuGL'; x.id = 'thuGN'; s.id = 'thuGS'; g.className = 'g'; x.rows = 3; x.placeholder = 'Chỗ nào xấu, khó, lỗi thì ghi vào đây';
  x.oninput = () => { NT[noteN] = x.value; if (!x.value.trim()) delete NT[noteN]; try { localStorage.setItem('thuGhiChu', JSON.stringify(NT)); } catch (e) { /* private window */ } notePaint(); };
  let sure = 0;
  const del = btn('Xoá hết ghi chú', () => { if (Date.now() - sure > 4000) { sure = Date.now(); s.textContent = 'Bấm lần nữa là xoá hết ghi chú.'; return; } sure = 0; NT = {}; localStorage.removeItem('thuGhiChu'); x.value = ''; notePaint(); });
  g.append(btn('📋 Chép hết ghi chú', noteCopy, 'f'), btn('Ghi chuyện chung', () => note(0)), del);
  w.append(l, x, s, g); p.append(w); p.addEventListener('keyup', (e) => e.stopPropagation()); }
sec('Bản chơi thử: bấm nhiệm vụ nào là chơi nhiệm vụ đó từ đầu', [
  btn('↻ Chơi lại nhiệm vụ này từ đầu', () => { const i = info(), id = i.cur || i.next, m = M.find((x) => x[1] === id); go(last() || (m ? m[0] : 1)); }),
  btn('Thêm 5 triệu', () => { G().player.state.money += 5e6; open(false); }),
  btn('Xoá sao truy nã', () => { G().police.setHeat(0); open(false); }),
  btn('Đầy máu, no bụng', () => { const s = G().player.state; s.health = 100; s.fed = 100; s.stamina = 100; open(false); }),
  btn('Nhảy tới chỗ nhiệm vụ bí ẩn cần (F3)', () => { open(false); jump(); }),
  btn('📋 Chép danh sách đã tích', () => {
    const l = [...OK].filter((n) => ALL.includes(n)).sort((x, y) => x - y), t = 'Đã duyệt ' + l.length + '/' + M.length + ': ' + l.map((n) => M.find((x) => x[0] === n)[2]).join(', '), c = document.getElementById('thuDem');
    const ok = () => { c.textContent = 'Đã chép, dán vào khung chat là được. ' + t; };
    const by = () => { window.prompt('Chép dòng này:', t); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, by); else by();
  }),
  btn('Đóng (F2)', () => open(false))]);
{ const c = document.createElement('div'); c.id = 'thuDem'; c.style.cssText = 'margin-top:12px;color:#7dffab;font-weight:700'; p.append(c); }
// every mission has one row; paint() sorts them into the two groups. The newest ones come first.
const FIRST = [54, 53, 39, 21];
M.slice().sort((x, y) => (FIRST.includes(y[0]) - FIRST.includes(x[0])) || x[0] - y[0]).forEach(mb);
for (const k of ['no', 'ok']) { sec(' ', []); GR[k] = { h: p.children[p.children.length - 2], g: p.lastChild }; }
sec('Nhiệm vụ bí ẩn của "Số lạ" (bấm là tới nơi, F3 nhảy tới bước kế)', [['tau_dien', '☂️ Chiếc ô đỏ'], ['dep', '🩴 Chiếc dép tổ ong'], ['thung', '📦 Ba thùng xốp'],
  ['oto', '🐔 Bà cụ và con gà'], ['truc_thang', '🚁 Cụ Rùa từ trên trời']].map((q) => btn(q[1], () => {
  open(false); if (!G().state.started) window.ghStart();
  const st = info(), P = G().player; if (st.cur) G().story.giveUp();
  if (P.state.vehicle && !P.state.onFoot && P.detachVehicle) P.detachVehicle();
  P.state.money = Math.max(P.state.money || 0, 1e6); hour(9);
  G().bian.mature(); G().bian.force(q[0]); G().bian.accept(); setTimeout(() => jump(), 700); })));
sec('Chỗ chơi: bấm là tới nơi', PLACES.map((q) => btn(q[0], () => { open(false); const P = G().player;
  if (P.state.vehicle && !P.state.onFoot && P.detachVehicle) P.detachVehicle(); hour(q[3]); P.teleport(q[1], q[2], 0); })));
paint(); notePaint();
b.onclick = () => open(p.style.display !== 'block');
for (const t of ['pointerdown', 'mousedown', 'wheel', 'touchstart']) { p.addEventListener(t, (e) => e.stopPropagation()); b.addEventListener(t, (e) => e.stopPropagation()); }
window.addEventListener('keydown', (e) => {
  if (e.code === 'F2') { e.preventDefault(); e.stopImmediatePropagation(); open(p.style.display !== 'block'); }
  else if (e.code === 'F3') { e.preventDefault(); e.stopImmediatePropagation(); if (G() && G().state.started) { open(false); jump(); } }
  else if (p.style.display === 'block') { e.stopImmediatePropagation(); if (e.code === 'Escape') open(false); }
}, true);
// after the reload: put the story just before mission n, then start the game
const n = +(ss('thu') || 0);
if (n) {
  ss('thu', null); ss('thuDang', n);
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
