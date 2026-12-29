// tips.js — onboarding (Q1B mục 2): 60 giây đầu dạy 4 phím nền tảng, mỗi lần
// một gợi ý: W A S D đi lại · E lên/xuống xe · Q nói chuyện · M bản đồ.
// Gợi ý biến mất khi người chơi bấm đúng phím (dismiss-on-do); nếu không bấm
// thì tự tắt sau HOLD_S — đã thấy là không hiện lại (localStorage, có guard
// cho private mode). Hết cửa sổ 60 giây mà chưa hiện tới đâu thì bỏ luôn,
// không hiện lại. Không đè UI nhiệm vụ: khi story (intro/card/dlg/prompt/cue),
// pause menu, help, bản đồ lớn hay shop đang mở thì gợi ý bị ẩn và đồng hồ
// tạm dừng (playT chỉ chạy khi không có UI nào che).
// help.js trước đây bắn 4 toast mẹo theo đồng hồ — đã bỏ; hệ gợi ý duy nhất
// là module này để đúng luật "mỗi lần một gợi ý".
const STORE = 'hanoi36_tips';
const WINDOW_S = 60;   // cửa sổ onboarding: 60 giây chơi đầu
const HOLD_S = 10;     // không bấm phím thì tự tắt sau 10s (vẫn tính là đã thấy)
const GAP_S = 3;       // nghỉ giữa 2 gợi ý liên tiếp

const HINTS = [
  // GOPY (Q5) mục 2: đang ngồi trên xe thì bản "đi bộ" vô nghĩa — kèm bản lái
  // xe, update() tự đổi chữ khi trạng thái lên/xuống xe đổi (cùng bộ phím).
  { id: 'move', at: 4,
    codes: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    vi: 'Nhấn ↑ ↓ ← → để đi bộ · Shift chạy nhanh.',
    en: 'Press ↑ ↓ ← → to walk — Shift to run.',
    viR: 'Nhấn ↑ ↓ ← → để lái xe · Shift nitro · Space phanh.',
    enR: 'Press ↑ ↓ ← → to drive — Shift nitro, Space to brake.' },
  { id: 'ride', at: 16, codes: ['KeyE'],
    vi: 'Đứng gần xe thì nhấn E để lên — nhấn E nữa để xuống.',
    en: 'Stand near a vehicle and press E to ride — press E again to get off.' },
  { id: 'talk', at: 28, codes: ['KeyQ'],
    vi: 'Nhấn Q để nói chuyện với người giao nhiệm vụ.',
    en: 'Press Q to talk to a story mission giver.' },
  { id: 'map', at: 40, codes: ['KeyM'],
    vi: 'Nhấn M để mở bản đồ lớn.',
    en: 'Press M to open the big map.' },
  // VIEC code47: free-race tip — only once ch7m31 has unlocked it (need()),
  // so the onboarding flow for new players never mentions a locked feature.
  { id: 'race', at: 50, codes: ['KeyR'],
    need: (ctx) => {
      try {
        const s = ctx.story && ctx.story.debug && ctx.story.debug.info();
        return !!(s && s.done && s.done.indexOf('ch7m31') >= 0);
      } catch { return false; }
    },
    vi: 'Đua tự do: bấm R khi đang lái xe 2 bánh — 2 vòng hồ Gươm, thưởng tới 60.000₫.',
    en: 'Free race: press R while riding a two-wheeler — 2 laps of Hoan Kiem lake, up to ₫60,000.' },
];

// UI đang mở = không được đè lên (đó là UI nhiệm vụ/menu, xem story.js :272-317
// và 50_hud.js, 51_mmenu.js, help.js). che() = getComputedStyle vẫn chạy cho
// phần tử absolute/fixed, khác offsetParent (null với position:fixed).
// GOPY (Q5) mục 1: thêm màn BỊ BẮT (sh-bust) — dòng "Enter để qua" của nó
// đè lên ô gợi ý, nên khi màn này hiện thì ẩn gợi ý + pause đồng hồ như menu.
const BUSY = ['st-intro', 'st-card', 'st-dlg', 'st-prompt', 'st-cue',
  'mm-root', 'hp-ov', 'sh-bigmap', 'sh-bust'];

const CSS = `#tp-tip{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:25;display:none;pointer-events:none;
background:rgba(10,16,32,.88);border:1px solid rgba(154,208,255,.55);border-radius:10px;padding:8px 14px;
color:#eaf4ff;font:600 14px system-ui;max-width:min(440px,92vw);text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.45)}
#tp-tip .en{opacity:.6;font-size:12px;margin-top:3px}
/* narrow windows: the feed board and speedometer reach the centre, so sit above them */
@media (max-width:1180px){#tp-tip{bottom:210px;left:41%;right:24%;transform:none;max-width:none}}
@media (pointer:coarse){#tp-tip{bottom:330px}}`;

export function create(ctx) {
  let done = {};
  let rides = 0;   // code32: mount/dismount count — after 3 the E hint is retired for good
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || '{}') || {};
    if (raw && raw.done && typeof raw.done === 'object') done = raw.done;
    if (raw && typeof raw.rides === 'number') rides = raw.rides;
  } catch { done = {}; }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ v: 1, done, rides })); } catch { /* private mode */ } };
  const allDone = () => HINTS.every((h) => done[h.id]);

  let el = null;
  // idx bỏ qua các hint đã done từ phiên trước (save một phần: không hiện lại)
  let idx = 0; while (idx < HINTS.length && done[HINTS[idx].id]) idx++;
  let playT = 0, showT = 0, busyT = 0, nextAt = idx < HINTS.length ? HINTS[idx].at : Infinity;
  let calls = 0, retBusy = 0, retBlocked = 0, busyWhy = '';   // VIEC code61 diag counters
  let cur = null;          // gợi ý đang chờ bấm phím (ẩn khi UI che, vẫn giữ cur)
  let busy = false;        // cache kiểm tra UI, làm mới mỗi 0.2s
  const riding = () => !!(ctx.player && ctx.player.state && ctx.player.state.vehicle);
  // LOI code52 #5: the Q-talk hint only makes sense next to a mission giver —
  // gate it on giver distance <= 6 m (was shown from 155-209 m away).
  const giverNear = () => {
    try {
      const s = ctx.story && ctx.story.debug && ctx.story.debug.info();
      const gp = s && s.giverPos;
      if (!gp || !ctx.player || !ctx.player.state) return false;
      const p = ctx.player.state;
      const dx = gp.x - p.x, dz = gp.z - p.z;
      return dx * dx + dz * dz <= 36;
    } catch { return false; }
  };
  let lastRide = riding();
  let curRide = false;     // GOPY (Q5) mục 2: hint move đang hiện dạng đi bộ hay lái xe

  function ensureEl() {
    if (el) return el;
    const st = document.createElement('style'); st.textContent = CSS;
    document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'tp-tip';
    (document.getElementById('ui') || document.body).appendChild(el);
    return el;
  }
  function uiBusy() {
    const v = ctx.player && ctx.player.state && ctx.player.state.vehicle;
    if (v && v.isBoat) { busyWhy = 'boat'; return true; }   // the boat has its own key line on the same spot
    if (ctx.state.paused) { busyWhy = 'paused'; return true; }
    if (!ctx.state.started) { busyWhy = 'notstarted'; return true; }
    for (const id of BUSY) {
      const n = document.getElementById(id);
      if (n && getComputedStyle(n).display !== 'none') { busyWhy = id; return true; }
    }
    busyWhy = '';
    return false;
  }
  function renderTip() {                 // GOPY (Q5) mục 2: chữ theo dạng đi bộ/lái xe
    if (!el || !cur) return;
    const en = ctx.hud && ctx.hud.lang === 'en';
    const ride = curRide && !!cur.viR;
    const fly = ride && cur.id === 'move' && ctx.player.state.vehicle && ctx.player.state.vehicle.type === 'heli';
    let nobrake = false;                 // nhiệm vụ 34: phanh rơi rồi thì đừng chỉ "Space phanh"
    if (ride && !fly && cur.id === 'move') {
      const q = ctx.story && ctx.story.debug && ctx.story.debug.info();
      nobrake = !!(q && q.cur === 'ch7m34' && q.phase === 'active');
    }
    const vi = fly ? 'Nhấn ↑ ↓ ← → để bay · Space lên cao · Shift hạ xuống.' : nobrake ? 'Nhấn ← → để lái.' : ride ? cur.viR : cur.vi;
    const en2 = fly ? 'Press ↑ ↓ ← → to fly — Space climbs, Shift descends.' : nobrake ? 'Press ← → to steer.' : ride ? (cur.enR || cur.viR) : (cur.en || cur.vi);
    el.textContent = '';
    const a = document.createElement('div'); a.className = 'vi';
    a.textContent = en ? en2 : vi;
    const b = document.createElement('div'); b.className = 'en';
    b.textContent = en ? vi : en2;
    el.appendChild(a); el.appendChild(b);
  }
  function showTip(h) {
    cur = h; showT = 0;
    curRide = riding() && !!h.viR;
    ensureEl();
    renderTip();
    el.style.display = 'block';
  }
  function finish() {                    // đã thấy (bấm đúng phím hoặc hết giờ giữ)
    if (!cur) return;
    done[cur.id] = 1; save();
    cur = null; showT = 0;
    if (el) el.style.display = 'none';
    // con trỏ = số hint đã complete liên tiếp từ đầu (bấm lộn thứ tự cũng tự nhảy)
    let i = 0; while (i < HINTS.length && done[HINTS[i].id]) i++;
    idx = i;
    nextAt = playT + GAP_S;
    if (allDone()) for (const h of HINTS) done[h.id] = 1;   // dọn key thừa
  }
  function expire() {                    // hết cửa sổ 60s: phần chưa hiện bỏ luôn
    for (const h of HINTS) done[h.id] = 1;
    save();
    if (el) el.style.display = 'none';
    cur = null;
  }
  // VIEC code61: hint never sits on another visible frame — bubble, gig offer/
  // tracker, race card, toasts. Rect-intersects any of them -> yield (hide +
  // pause clocks, same pattern as the busy branch below).
  function blocked() {
    if (!el) return false;
    // probe rect kể cả khi đang ẩn (visibility:hidden giữ layout box) — nếu đọc
    // rect khi display:none thì width=0 -> luôn "không bị chặn" -> hiện lại rồi
    // bị chặn, nhấp nháy qua lại quanh khung khác
    const hid = el.style.display === 'none';
    if (hid) { el.style.visibility = 'hidden'; el.style.display = 'block'; }
    const r = el.getBoundingClientRect();
    if (hid) { el.style.display = 'none'; el.style.visibility = ''; }   // never left "shown": nearby.js reads display
    if (r.width < 2) return false;
    const hit = (q) => r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom;
    for (const id of ['grapOffer', 'grapTrack', 'grapBubble', 'sh-rcard']) {
      const b = document.getElementById(id);
      if (!b || b.style.display === 'none' || !b.innerHTML) continue;
      if (hit(b.getBoundingClientRect())) return true;
    }
    for (const id of ['sh-toasts', 'sh-toasts-corner']) {
      const box = document.getElementById(id);
      if (!box || !box.children.length) continue;
      for (const c of box.children) if (hit(c.getBoundingClientRect())) return true;
    }
    return false;
  }

  return {
    id: 'tips',
    key(e) {
      // không bao giờ nuốt phím — dismiss-on-do chỉ là tác dụng phụ
      if (e.repeat || !cur || !ctx.state.started || ctx.state.paused) return false;
      if (cur.codes.indexOf(e.code) >= 0) finish();
      return false;
    },
    update(h) {
      calls++;   // VIEC code61 diag: step() gọi update thật không
      // code32 LOI: every mount/dismount counts (persisted). 3 actions ⇒ the
      // ride hint is done forever, even if the 60s onboarding clock never ran.
      const rr = riding();
      if (rr !== lastRide) {
        lastRide = rr; rides++;
        if (rides >= 3 && !done.ride) {
          done.ride = 1;
          while (idx < HINTS.length && done[HINTS[idx].id]) idx++;   // skip the retired hint
        }
        save();
      }
      if (!ctx.state.started || allDone()) return;
      busyT += h;
      if (busyT >= 0.2) { busyT = 0; busy = uiBusy(); }
      // GOPY (Q5) mục 2: trạng thái lên/xuống xe đổi thì đổi luôn chữ của hint move
      if (cur && cur.viR) {
        const r = riding();
        if (r !== curRide) { curRide = r; renderTip(); }
      }
      if (busy) {                        // UI nhiệm vụ/menu đang mở: ẩn + pause đồng hồ
        retBusy++;
        if (el && cur) el.style.display = 'none';
        return;
      }
      if (cur && blocked()) {                   // VIEC code61: khung khac dung chung -> nhuong cho
        retBlocked++;
        if (el && cur) el.style.display = 'none';
        return;
      }
      playT += h;
      if (playT >= WINDOW_S) { expire(); return; }
      if (cur) {
        // LOI code52 #5: hide the talk hint again if the giver walks out of 6 m
        if (el) el.style.display = (cur.id !== 'talk' || giverNear()) ? 'block' : 'none';
        showT += h;
        if (showT >= HOLD_S) finish();        // không bấm phím: tự tắt, không hiện lại
        return;
      }
      if (idx < HINTS.length && playT >= Math.max(nextAt, HINTS[idx].at)) {
        const h = HINTS[idx];
        // locked hints just wait; the talk hint waits for a giver within 6 m
        if ((!h.need || h.need(ctx)) && !(h.id === 'talk' && !giverNear())) showTip(h);
      }
    },
    debug: {
      get playT() { return playT; }, get cur() { return cur; },
      get done() { return done; }, HINTS, STORE,
      get calls() { return calls; }, get retBusy() { return retBusy; },   // VIEC code61 diag
      get retBlocked() { return retBlocked; }, get busyFlag() { return busy; },
      get busyWhy() { return busyWhy; },
    },
  };
}