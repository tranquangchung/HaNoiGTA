// phay.js — PHÂY: the in-game social network (KICH_BAN_50.md line 6: every
// mission ends with a Phây screen — pick 1 of 3 captions, press Đăng, the
// comments follow the chosen caption, the wall stays reviewable in the phone
// app). story.js (parallel agent) drives missions through the public API:
//   ctx.phay.post({ id, title, photo, captions:[{text, comments:[{user,text}]}], onDone })
// -> phone-style modal (fuelsos panel styling: same fonts/colours/radius),
// keys 1/2/3 pick a caption, Enter or click posts it; then like counter ticks
// up, the chosen caption's comments pop in ~0.8s apart, "Đóng"/Esc closes and
// fires onDone({posted, caption, id}). Every post persists to localStorage
// 'hanoi36_phay' (newest-first wall, cap 50; photos stripped if quota bites).
// A "Phây" phone app is registered lazily (id 'phay' — the built-in feed app
// already owns the name). LOI #30: ONE profile page — Minh's posts, badges,
// done missions, friends; the ledger is a single small line at the bottom.
// While the modal is open the game self-pauses (con_lai #3 — before: input was
// blocked but traffic/time kept running, Minh stood mid-road and got run over):
// movement input is zeroed, a capture-phase key listener swallows every key
// (same pattern as 51_mmenu.js), and ctx.state.paused freezes the sim. The
// like/comment tick moves to frame(dt), which main.js runs even while paused.
// post() while a modal is already open -> FIFO queue; each
// entry opens in turn and fires its own onDone.
import { noEmoji } from '../core/noemoji.js';
const SAVE_KEY = 'hanoi36_phay';
const CAP_WALL = 50;                     // wall entries kept (photos are the fat part)
const COMMENT_GAP = 0.8;                 // seconds between comment pops
const LIKE_TICK = 0.45;                  // seconds between like-counter bumps
const POST_DELAY = 0.6;                  // pause after Đăng before comments start
const PHOTO_MAX = 2_000_000;             // dataURL chars — above this, drop the photo
const rnd = (n) => (Math.random() * n) | 0;

export function create(ctx) {
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };

  // ---------------- wall persistence ----------------
  let wall = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (Array.isArray(raw)) wall = raw.filter((e) => e && typeof e.cap === 'string').slice(-CAP_WALL);
  } catch { wall = []; }
  function saveWall() {
    const put = () => localStorage.setItem(SAVE_KEY, JSON.stringify(wall));
    try { put(); } catch {
      // quota hit — photos are the bulk; drop them all and retry once
      for (const e of wall) e.photo = null;
      try { put(); } catch { /* give up — wall lives on in memory */ }
    }
  }
  const validPhoto = (p) => typeof p === 'string' && p.startsWith('data:image/') && p.length <= PHOTO_MAX;

  // ---------------- tiny WebAudio (guarded, like the other addons) ----------------
  let ac = null;
  function audioInit() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function blip(freq, dur, type, gain, when) {
    if (!ac || (ctx.audio && ctx.audio.muted)) return;
    try {
      const t0 = ac.currentTime + (when || 0);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch { /* audio glitch is never fatal */ }
  }
  const sndPost = () => { blip(660, 0.09, 'triangle', 0.1, 0); blip(880, 0.1, 'triangle', 0.09, 0.09); };
  const sndLike = () => blip(980 + rnd(300), 0.045, 'sine', 0.05);
  const sndReply = () => { blip(523, 0.1, 'square', 0.07, 0); blip(784, 0.14, 'square', 0.07, 0.11); };
  const sndClose = () => blip(392, 0.08, 'sine', 0.06);

  // the protagonist — Minh, the only playable character (LOI #31 removed duo.js)
  // LOI #25: avatar is chrome text (no central stripper) — plain initial
  function hero() { return { k: 'minh', name: 'Minh', av: 'M', col: '#ffc857' }; }
  // req.who — nhiệm vụ cốt truyện chỉ định người ĐĂNG bài: nhiệm vụ 47 Béo lén
  // đăng hộ Minh (Đại ca cấm), nhiệm vụ 50 anh Phong đăng hộ. Shape {av,name,col}
  // (k tùy chọn); thiếu/không hợp lệ → hero() như cũ. postsHtml vốn đã chịu
  // entry không có who nên tường cũ không ảnh hưởng.
  function reqWho(req) {
    try {
      const w = req && req.who;
      if (!w || typeof w !== 'object' || typeof w.name !== 'string' || !w.name) return hero();
      return {
        k: typeof w.k === 'string' && w.k ? w.k : 'guest',
        name: w.name.slice(0, 24),
        av: (typeof w.av === 'string' && w.av) || '📱',
        col: (typeof w.col === 'string' && w.col) || '#9ad0ff',
      };
    } catch { return hero(); }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - (+t || Date.now())) / 1000);
    if (s < 60) return 'vừa xong';
    if (s < 3600) return ((s / 60) | 0) + ' phút trước';
    if (s < 86400) return ((s / 3600) | 0) + ' giờ trước';
    return ((s / 86400) | 0) + ' ngày trước';
  };

  // ---------------- DOM overlay (built lazily, like every other panel) ----------------
  let root = null, card = null;
  function buildDom() {
    if (root) return;
    root = document.createElement('div');
    root.id = 'ps-root';
    root.style.cssText = 'position:fixed;inset:0;z-index:74;display:none;align-items:center;' +
      'justify-content:center;background:rgba(8,9,12,.55);';
    card = document.createElement('div');
    card.id = 'ps-card';
    card.style.cssText = 'width:min(560px,92vw);max-height:86vh;overflow-y:auto;padding:16px 18px;' +
      'background:linear-gradient(180deg,#17181d,#101116);border:1px solid #2c2f3a;color:#e8e9ee;' +
      'font:13px/1.45 system-ui,sans-serif;border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.6);';
    root.appendChild(card);
    (document.getElementById('sh-root') || document.getElementById('ui') || document.body).appendChild(root);
  }

  // ---------------- session state ----------------
  // cur = { req, phase:'choose'|'posted', t, shown, sel, likes, tickT, likeN,
  //         capIdx, cap, cmts, entry, posted }   queue = post() calls that arrived mid-modal
  let cur = null;
  const queue = [];
  let wasPaused = false;   // con_lai #3: trạng thái pause trước khi modal tự pause

  function renderChoose() {
    const req = cur.req, h = reqWho(req);
    const photo = validPhoto(req.photo)
      ? `<img src="${esc(req.photo)}" alt="" style="width:100%;max-height:300px;object-fit:cover;border-radius:12px;margin:8px 0;">`
      : `<div style="height:120px;border-radius:12px;margin:8px 0;display:flex;align-items:center;justify-content:center;` +
        `font-size:34px;background:linear-gradient(135deg,#2b3a55,#1b2436);"></div>`;
    const caps = req.captions.map((c, i) =>
      `<button class="ps-cap" data-i="${i}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:9px 11px;` +
      `border-radius:12px;cursor:pointer;font:13px/1.45 system-ui,sans-serif;color:${i === cur.sel ? '#0d0e12' : '#e8e9ee'};` +
      `background:${i === cur.sel ? 'linear-gradient(135deg,#4f8cff,#7aa5ff)' : '#1d1f27'};` +
      `border:1px solid ${i === cur.sel ? '#4f8cff' : '#2c2f3a'};">` +
      `<b style="color:${i === cur.sel ? '#0d0e12' : '#4f8cff'};">${i + 1}.</b> ${esc(c.text)}</button>`).join('');
    card.innerHTML =
      `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">` +
      `<span style="font-size:20px;">${h.av}</span><b style="color:${h.col};">${esc(h.name)}</b>` +
      `<span style="color:#8b8fa3;">đang dùng Facebook</span></div>` +
      (req.title ? `<div style="font-size:15px;font-weight:700;margin:4px 0 2px;">${esc(req.title)}</div>` : '') +
      photo + caps +
      `<div style="color:#8b8fa3;font-size:11px;margin-top:10px;text-align:center;">` +
      `Nhấn <b>1/2/3</b> chọn · <b>Enter</b> đăng · <b>Esc</b> bỏ qua</div>`;
    for (const b of card.querySelectorAll('.ps-cap')) {
      b.addEventListener('click', () => {
        if (!cur || cur.phase !== 'choose') return;
        doPost(+b.dataset.i);
      });
    }
  }

  function renderPostedHead() {
    const req = cur.req, h = reqWho(req), c = cur.cap;
    const photo = validPhoto(req.photo)
      ? `<img src="${esc(req.photo)}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px;margin:8px 0;">`
      : '';
    card.innerHTML =
      `<div style="display:flex;align-items:center;gap:8px;">` +
      `<span style="font-size:20px;">${h.av}</span><b style="color:${h.col};">${esc(h.name)}</b>` +
      `<span style="color:#8b8fa3;font-size:11px;">vừa xong</span></div>` +
      (req.title ? `<div style="font-size:14px;font-weight:700;margin-top:4px;">${esc(req.title)}</div>` : '') +
      photo +
      `<div style="margin:8px 0;padding:10px 12px;background:#1d1f27;border:1px solid #2c2f3a;border-radius:12px;">${esc(c.text)}</div>` +
      `<div id="ps-likes" style="color:#8b8fa3;font-size:12px;"></div>` +
      `<div id="ps-cmts"></div>` +
      `<div style="text-align:center;margin-top:10px;">` +
      `<button id="ps-done" style="display:none;padding:7px 22px;border-radius:12px;cursor:pointer;` +
      `font:13px system-ui,sans-serif;color:#0d0e12;background:linear-gradient(135deg,#4f8cff,#7aa5ff);` +
      `border:1px solid #4f8cff;">Đóng</button></div>` +
      `<div style="color:#8b8fa3;font-size:11px;margin-top:8px;text-align:center;">Enter / Esc để đóng</div>`;
    document.getElementById('ps-done').addEventListener('click', () => { if (cur && cur.phase === 'posted') closeModal(true); });
    renderLikes();
  }
  function renderLikes() {
    const el = document.getElementById('ps-likes');
    // LOI #25: reaction words as ASCII so headless QA fonts show them
    if (el && cur) el.textContent = `+1 ${cur.likes.u}   <3 ${cur.likes.h}   :D ${cur.likes.f}`;
  }
  function addComment(c) {
    const box = document.getElementById('ps-cmts');
    if (!box) return;
    const d = document.createElement('div');
    d.style.cssText = 'margin:6px 0;padding:7px 10px;background:#17181d;border:1px solid #23252e;border-radius:10px;';
    d.innerHTML = `<b style="color:#4f8cff;">${esc(c.user)}</b> <span>${esc(c.text)}</span>`;
    box.appendChild(d);
  }

  // ---------------- input block (fuelsos-style, no pause) ----------------
  const MOVE_KEYS = ['f', 'b', 'left', 'right', 'run', 'brake', 'jump', 'enter', 'mouseDx', 'mouseDy'];
  function zeroInput() {
    const inp = ctx.input;
    if (!inp) return;
    for (const k of MOVE_KEYS) inp[k] = 0;
    try { if (document.exitPointerLock) document.exitPointerLock(); } catch { /* fine */ }
  }
  function onKey(e) {
    if (!cur) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;   // never steal typing
    e.preventDefault(); e.stopPropagation();                                // swallow: core + later addons stay blind
    if (e.repeat && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (cur.phase === 'choose') {
      if (n != null && n < cur.req.captions.length) { cur.sel = n; renderChoose(); blip(520 + n * 90, 0.05, 'sine', 0.05); }
      else if (e.code === 'ArrowDown') { cur.sel = (cur.sel + 1) % cur.req.captions.length; renderChoose(); blip(520, 0.04, 'sine', 0.04); }
      else if (e.code === 'ArrowUp') { cur.sel = (cur.sel + cur.req.captions.length - 1) % cur.req.captions.length; renderChoose(); blip(520, 0.04, 'sine', 0.04); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') doPost(cur.sel);
      else if (e.code === 'Escape') closeModal(false);                      // skip the mission post — onDone still fires
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape' || e.code === 'Space') {
      closeModal(true);
    }
  }

  function openModal(req) {
    buildDom();
    cur = {
      req, phase: 'choose', t: 0, shown: 0, sel: 0, posted: false,
      likes: { u: 0, h: 0, f: 0 }, tickT: 0, likeN: 0, capIdx: -1, cap: null, entry: null,
    };
    zeroInput();
    // con_lai #3: modal phủ kín màn hình mà thế giới vẫn chạy → Minh đứng giữa
    // đường bị xe tông, đồng hồ vẫn nhích. Tự pause như 51_mmenu; tick của modal
    // chuyển sang frame() (chạy cả khi pause) nên tim/bình vẫn nhảy bình thường.
    wasPaused = !!(ctx.state && ctx.state.paused);
    if (ctx.state) ctx.state.paused = true;
    renderChoose();
    root.style.display = 'flex';
    window.addEventListener('keydown', onKey, true);                        // capture phase — beats main.js bubble dispatch
    audioInit();
  }

  let seq = 0;
  function doPost(i) {
    if (!cur || cur.phase !== 'choose') return;
    const req = cur.req;
    i = Math.min(Math.max(0, i | 0), req.captions.length - 1);
    const cap = req.captions[i];
    const cmts = (Array.isArray(cap.comments) ? cap.comments : [])
      .filter((c) => c && typeof c.text === 'string')
      .map((c) => ({ user: String(c.user || 'netizen'), text: String(c.text).slice(0, 300) }));
    cur.phase = 'posted'; cur.t = 0; cur.shown = 0; cur.sel = i; cur.capIdx = i; cur.cap = cap; cur.cmts = cmts; cur.posted = true;
    cur.likes = { u: 3 + rnd(9), h: 1 + rnd(6), f: rnd(4) };
    cur.entry = {
      id: 'ps' + Date.now().toString(36) + (seq++).toString(36),
      title: typeof req.title === 'string' ? req.title : '',
      photo: validPhoto(req.photo) ? req.photo : null,
      capIdx: i, cap: cap.text, cmts, likes: cur.likes, t: Date.now(), who: reqWho(req),
    };
    wall.push(cur.entry);
    if (wall.length > CAP_WALL) wall.splice(0, wall.length - CAP_WALL);
    saveWall();
    renderPostedHead();
    sndPost();
    toast('Đã đăng bài lên Facebook 📱', 'Posted to Facebook 📱', '#4f8cff');
    if (ctx.feed && ctx.feed.post) { try { ctx.feed.post(cap.text, req.title || '', 'phay'); } catch { /* rate limit */ } }
  }

  function tickPosted(h) {
    if (!cur || cur.phase !== 'posted') return;
    cur.t += h;
    // like counter ticks up, cycling 👍 → ❤️ → 😆 (fuelsos pattern)
    cur.tickT += h;
    if (cur.tickT >= LIKE_TICK) {
      cur.tickT = 0;
      const k = cur.likeN % 3;
      if (k === 0) cur.likes.u++; else if (k === 1) cur.likes.h++; else cur.likes.f++;
      cur.likeN++;
      if (cur.likeN < 40) { renderLikes(); sndLike(); }
    }
    // comments pop one by one
    while (cur.shown < cur.cmts.length && cur.t >= POST_DELAY + cur.shown * COMMENT_GAP) {
      addComment(cur.cmts[cur.shown]);
      cur.shown++;
      sndReply();
    }
    // "Đóng" appears 0.3s after the last comment (or 0.3s after Đăng if none)
    const allIn = POST_DELAY + Math.max(0, cur.cmts.length - 1) * COMMENT_GAP + 0.3;
    const btn = document.getElementById('ps-done');
    if (btn && cur.shown >= cur.cmts.length && cur.t >= allIn) btn.style.display = 'inline-block';
  }

  function update(h) {
    // Register the phone app on sim ticks: index order puts phay(43) after grab/forecast/redlight,
    // so phay is always the LAST phone app and digit 1–9 assignments of the others never shift.
    if (!phoneApp && ctx.state && ctx.state.started) tryRegister();
    tickPosted(h);   // chỉ nhích khi KHÔNG pause — modal mở thì pause, frame() lo phần đó
  }

  function closeModal(posted) {
    if (!cur) return;
    window.removeEventListener('keydown', onKey, true);
    if (cur.entry) { cur.entry.likes = cur.likes; saveWall(); }             // wall shows the final ticked-up count
    const req = cur.req, entry = cur.entry;
    cur = null;
    if (ctx.state) ctx.state.paused = wasPaused;                             // con_lai #3: trả pause TRƯỚC onDone — finish() → openTalk tự pause lại đúng cách
    if (root) root.style.display = 'none';
    sndClose();
    if (req && typeof req.onDone === 'function') {
      try {
        req.onDone({ posted: !!posted, caption: entry ? entry.cap : null, id: entry ? entry.id : null, reqId: req.id || null });
      } catch (e) { console.warn('[phay] onDone', e); }
    }
    if (queue.length) openModal(queue.shift());                             // FIFO — each entry fires its own onDone
  }

  // ---------------- Phây phone app (registered lazily — phone may load later) ----------------
  // LOI_CHU_GAME_30 #30: the profile shows Minh's life — posts, badges, done
  // missions, friends. The ledger ("sổ anh Phong") is ONE small line at the
  // bottom, not a tab of violation counts any more.
  let page = null, phoneApp = null, regT = 0;
  function chip(n) {
    return `<span style="display:inline-block;margin:2px 4px 2px 0;padding:3px 8px;border:1px solid #2c2f3a;border-radius:999px;background:#1d1f27;font-size:11.5px;">${n}</span>`;
  }
  function badgesHtml(E) {
    try {
      const ach = (ctx.addons || []).find((a) => a && a.id === 'achieve');
      if (!ach || typeof ach.unlocked !== 'function') return '';
      const defs = Array.isArray(ach.defs) ? ach.defs : [];
      const un = ach.unlocked().filter((id) => defs.some((d) => d && d.id === id && !d.retired));
      const total = defs.filter((d) => d && !d.retired).length;
      const chips = un.slice(0, 10).map((id) => {
        const d = defs.find((x) => x && x.id === id);
        return chip(E(noEmoji((d && d.vi) || id)));
      }).join('');
      const more = un.length > 10 ? ` <span style="color:#8b8fa3;font-size:11px;">+${un.length - 10} nữa</span>` : '';
      return `<div class="ph-card"><b>Huy hiệu</b> — ${un.length}/${total}` +
        `<div style="margin-top:6px">${chips || '<span style="color:#8b8fa3">Chưa có huy hiệu nào. Ra đường chạy vài vòng đi!</span>'}${more}</div></div>`;
    } catch { return ''; }
  }
  function missionsHtml(E) {
    let sv = 0, titles = [];
    try {
      const st = ctx.story;
      if (st && st.debug && typeof st.debug.info === 'function') {
        const i = st.debug.info();
        if (i && Array.isArray(i.done)) {
          sv = i.done.length;
          titles = i.done.slice(-3).map((id) => { try { return st.titleOf(id) || id; } catch { return id; } });
        }
      }
    } catch { /* guard */ }
    let mm = 0;
    try { if (ctx.missions && Array.isArray(ctx.missions.doneIds)) mm = ctx.missions.doneIds.length; } catch { /* guard */ }
    const tl = titles.length ? `<div style="color:#8b8fa3;font-size:11.5px;margin-top:4px;">Gần đây: ${E(noEmoji(titles.join(' · ')))}</div>` : '';
    return `<div class="ph-card"><b>Nhiệm vụ đã xong</b> — cốt truyện ${sv} · việc thiện ${mm}${tl}</div>`;
  }
  function friendsHtml(E) {
    // "bạn bè" = people met on the wall (posters + commenters), Minh excluded
    const seen = [];
    for (let i = wall.length - 1; i >= 0 && seen.length < 14; i--) {
      const e = wall[i];
      const w = (e.who && e.who.name) || 'Minh';
      if (w !== 'Minh' && seen.indexOf(w) < 0) seen.push(w);
      if (Array.isArray(e.cmts)) for (const c of e.cmts) {
        const u = c && c.user;
        if (u && u !== 'Minh' && seen.indexOf(u) < 0) seen.push(u);
      }
    }
    const show = seen.slice(0, 10);
    const more = seen.length > 10 ? ` <span style="color:#8b8fa3;font-size:11px;">+${seen.length - 10} nữa</span>` : '';
    return `<div class="ph-card"><b>Bạn bè</b> — ${seen.length} người` +
      `<div style="margin-top:6px">${show.map((n) => chip(E(noEmoji(n)))).join('') || '<span style="color:#8b8fa3">Chưa có ai. Đăng một bài lên là có người vào ngay</span>'}${more}</div></div>`;
  }
  function postsHtml(api) {
    const E = api.esc || esc;
    let h = '';
    if (!wall.length) h += `<div class="ph-hint">Chưa có bài nào — chạy nghề đã, bài vở tự đăng</div>`;
    for (let i = wall.length - 1; i >= 0; i--) {                            // newest first
      const e = wall[i], w = e.who || { av: 'M', name: 'Minh', col: '#ffc857' };
      h += `<div class="ph-post" style="margin:8px 0;padding:10px 12px;background:#17181d;border:1px solid #23252e;border-radius:12px;">` +
        // old saved wall entries carry 🛵 avatars — strip at display time
        `<div class="who"><span class="av">${E(noEmoji(w.av))}</span> <b style="color:${E(w.col)};">${E(w.name)}</b>` +
        `<span class="when" style="color:#8b8fa3;font-size:11px;"> · ${ago(e.t)}</span></div>` +
        (e.title ? `<div style="font-weight:700;margin:4px 0 2px;">${E(e.title)}</div>` : '') +
        (validPhoto(e.photo) ? `<img src="${E(e.photo)}" alt="" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin:4px 0;">` : '') +
        `<div class="txt" style="margin:4px 0;">${E(e.cap)}</div>` +
        (Array.isArray(e.cmts) ? e.cmts.map((c) =>
          `<div style="margin:4px 0;padding:5px 8px;background:#131419;border-radius:8px;font-size:12px;">` +
          `<b style="color:#4f8cff;">${E(c.user)}</b> ${E(c.text)}</div>`).join('') : '') +
        `<div class="meta" style="color:#8b8fa3;font-size:11px;margin-top:4px;">+1 ${e.likes ? e.likes.u : 0} · &lt;3 ${e.likes ? e.likes.h : 0} · :D ${e.likes ? e.likes.f : 0}</div></div>`;
    }
    return h;
  }
  function profileHtml(api) {
    const E = api.esc || esc;
    let hn = null;
    try { if (ctx.hoso && typeof ctx.hoso.count === 'function') hn = ctx.hoso.count(); } catch { /* guard */ }
    // one small grey line at the bottom: the ledger, not a violations tab
    const hosoLine = hn == null ? '' :
      `<div style="text-align:center;color:#5a6078;font-size:11px;margin-top:10px;">Sổ anh Phong: ${hn} chuyện. Mày làm gì ngoài đường anh ghi lại hết</div>`;
    return `<div class="ph-card" style="display:flex;align-items:center;gap:10px;">` +
      `<span class="av" style="font-size:22px;">M</span><div><b style="font-size:15px;">Minh</b>` +
      `<div style="color:#8b8fa3;font-size:11px;">Chạy Grap ở Hà Nội. Nghèo nhưng vui tính</div></div></div>` +
      badgesHtml(E) + missionsHtml(E) + friendsHtml(E) + postsHtml(api) + hosoLine;
  }
  function buildPage() {
    page = {
      html(api) { return profileHtml(api); },
      sig() {
        const H = ctx.hoso;
        let hs = '-';
        try { if (H && H.count) { const l = H.list(); hs = H.count() + ':' + (l.length ? l[l.length - 1].t : 0); } } catch { hs = '?'; }
        let sv = 0, bd = 0;
        try { const st = ctx.story; if (st && st.debug) sv = (st.debug.info().done || []).length; } catch { /* guard */ }
        try { const ach = (ctx.addons || []).find((a) => a && a.id === 'achieve'); if (ach) bd = ach.unlocked().length; } catch { /* guard */ }
        return wall.length + '|' + hs + '|' + sv + '|' + bd;
      },
      act(name) { /* single page — no tabs (LOI #30) */ },
    };
  }
  function tryRegister() {
    if (phoneApp || !page) return;
    const ph = (ctx.addons || []).find((a) => a && a.id === 'phone');
    if (!ph || typeof ph.registerApp !== 'function') return;
    try {
      phoneApp = !!ph.registerApp({
        id: 'phay', icon: '🖼️', vi: 'Trang cá nhân của Minh', en: "Minh's Facebook profile",
        bg: 'linear-gradient(135deg,#ff5f6d,#7b2fd6)', open: () => page,
      });
    } catch (e) { console.warn('[phay] registerApp', e); phoneApp = false; }
  }

  // ---------------- public API (story.js calls post) ----------------
  function post(req) {
    if (!req || typeof req !== 'object') { console.warn('[phay] post: need a request object'); return false; }
    if (!Array.isArray(req.captions)) req.captions = [];
    req.captions = req.captions.filter((c) => c && typeof c.text === 'string' && c.text.length);
    if (!req.captions.length) { console.warn('[phay] post: need captions[] with text'); return false; }
    if (cur) { queue.push(req); return true; }                              // mid-modal: FIFO queue, fires when free
    openModal(req);
    return true;
  }
  function key(e) {
    if (!cur) return false;
    const t = e && e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return false;
    return true;                                                            // swallow (capture listener already did the real work)
  }
  function frame(dt) {
    regT += dt;
    if (regT > 0.5) { regT = 0; if (!page) buildPage(); }   // registration moved to update() — keep phay last
    // con_lai #3: modal tự pause nên update(h) đứng — tick tim/bình luận phải
    // nhích tiếp qua frame() (main.js gọi cả khi pause). Chỉ tick khi pause để
    // không tính đôi với update(h) lúc game chạy.
    if (cur && ctx.state && ctx.state.paused) tickPosted(Math.min(dt, 0.1));
  }

  const api = {
    id: 'phay',
    post,
    busy: () => !!cur || queue.length > 0,
    pending: () => queue.length,
    wall: () => wall.slice().reverse(),                                     // newest first, copy
    update, frame, key,
    helpTitle: '📱 FACEBOOK',
    help: [
      { key: 'App Facebook', vi: 'Mở điện thoại → app Facebook: trang cá nhân của Minh (bài, huy hiệu, bạn bè)', en: "Phone → Facebook app: Minh's profile — posts, badges, friends" },
      { key: '1 / 2 / 3', vi: 'Chọn câu để đăng bài nhiệm vụ', en: 'Pick a caption on mission post screens' },
      { key: 'Enter', vi: 'Đăng / đóng', en: 'Post / close' },
      { key: 'Esc', vi: 'Bỏ qua bài đăng (nhiệm vụ vẫn tính là xong)', en: 'Skip the post (mission continues anyway)' },
    ],
    debug: { info: () => ({ wall: wall.length, open: !!cur, queued: queue.length, phoneApp: !!phoneApp }) },
    dispose() {
      if (cur) {
        window.removeEventListener('keydown', onKey, true);
        const req = cur.req; cur = null;
        if (ctx.state) ctx.state.paused = wasPaused;                          // con_lai #3
        try { if (req && typeof req.onDone === 'function') req.onDone({ posted: false, caption: null, id: null, reqId: req.id || null }); } catch { /* gone */ }
      }
      if (root && root.parentNode) root.parentNode.removeChild(root);
      root = null; card = null;
      saveWall();
    },
  };
  ctx.phay = api;
  return {
    id: 'phay',
    key, frame,
    update(h) { update(h); },
    start() { if (!page) buildPage(); },
    helpTitle: api.helpTitle, help: api.help,
    dispose: api.dispose,
  };
}