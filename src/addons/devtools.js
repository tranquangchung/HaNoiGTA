// devtools.js — công cụ dev, CHỈ bật khi URL có ?dev=1 (người chơi thường không thấy).
// Phím (addon được main.js cho "first look", trả true = nuốt phím trước main):
//   F  bật/tắt bay tự do qua ctx.freeCam: WASD/mũi tên di chuyển, chuột xoay
//      (pointer lock), Space lên, C xuống, Shift x5, xuyên tường; tắt = teleport
//      người chơi xuống đất tại chỗ camera.
//   T  menu dịch chuyển nhanh: địa danh assets/osm/landmarks.json + ô tìm phố
//      (assets/osm/streets.json, không phân biệt dấu), Enter = teleport.
//   G  xe siêu tốc: nhân tốc độ tối đa của xe đang đi x3 (wrap v.update kiểu
//      garage.js, chỉ khi bật).
//   M  mở bản đồ lớn rồi click vào toạ độ đó để teleport (lấy phép Hoạ qua
//      ctx.hud.addMapLayer, không sửa file hud).
//   J  menu "Nhảy nhiệm vụ": (1) Cốt truyện — mọi nhiệm vụ trong story_data.js
//      (chương/số/tên); chọn = đánh dấu các nhiệm vụ trước là xong (GH.story.debug
//      .markDone) rồi start thẳng, bỏ qua intro/phòng giam (debug.start). (2) Việc
//      vặt — 15 nhiệm vụ cũ qua GH.missions.list/start, tự mở khóa chương (done
//      .size >= need) và chơi lại nhiệm vụ đã xong. Kèm nút "Thắng ngay"
//      (story debug.complete / missions.debugComplete) và "Hủy nhiệm vụ"
//      (story debug.fail / missions.cancel). Chạy được cả bản đồ thường lẫn
//      ?map=osm (story_data.js không chứa toạ độ).
//      LƯU Ý trùng phím: J = phím nhảy của main — chế độ dev nuốt có chủ ý
//      (như F/T/G); khi đang đi Grab/metro thì addon đó nuốt J trước (đi xe).
// Góc trái-dưới màn hình: FPS + toạ độ + tên phố hiện tại.
// Chế độ dev: F/T/G/J nuốt phím của main (T mở shop, F đấm, G đá, J nhảy) — chủ ý.
import { TUN } from '../core/00_const.js';

const FLY_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'Space', 'KeyC', 'ShiftLeft', 'ShiftRight'];
const FLY_V = 12, FLY_RUN = 5;

// bỏ dấu để tìm không phân biệt dấu ("phan" khớp "Phan", "dd" khớp "đ")
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function create(ctx) {
  if (typeof location === 'undefined' || !/[?&]dev=1\b/.test(location.search || '')) return null;

  const api = { fly: false, superOn: false, fps: 0, menuOpen: false, missOpen: false,
    lmsReady: false, stReady: false, missReady: false,
    goLandmark, goStreet, toggleFly, toggleSpeed, toggleMenu, streetAt,
    toggleMissMenu, jumpStory, jumpSide, winNow, cancelMission };
  ctx.devtools = api;

  let yaw = 0, pitch = 0, flyPos = { x: 0, y: 8, z: 0 };
  const held = {};
  let LMS = null, ST = null;          // landmarks.json, streets.json đã giải mã
  let MISS = null;                    // CHAPTERS từ story_data.js (data thuần, không toạ độ)
  let lastW2M = null;                 // phép Hoạ bản đồ lớn tại lần vẽ gần nhất
  let fpsE = 0, hudT = 0, hudEl = null;

  fetch('assets/osm/landmarks.json')
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => { LMS = j.items || {}; api.lmsReady = true; })
    .catch((e) => console.warn('[devtools] landmarks.json:', e.message));
  fetch('assets/osm/streets.json')
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(ingestStreets)
    .catch((e) => console.warn('[devtools] streets.json:', e.message));
  // data nhiệm vụ cốt truyện (chương/số/tên) — module thuần, chạy được mọi bản đồ
  import('./story_data.js')
    .then((m) => {
      MISS = m.CHAPTERS || [];
      api.missReady = true;
      if (api.missOpen) fillMissList();      // menu đã mở trước khi data về -> vẽ lại
    })
    .catch((e) => console.warn('[devtools] story_data.js:', e.message));

  // toạ độ dồn tích → tuyệt đối, giống osmmap.js dec()
  function dec(a) {
    const n = a.length / 2, p = new Float32Array(a.length);
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) {
      x += a[i * 2]; z += a[i * 2 + 1];
      p[i * 2] = x / 2; p[i * 2 + 1] = z / 2;
    }
    return p;
  }
  function ingestStreets(j) {
    const roads = [];
    for (const [c, n, e] of j.roads) {
      const p = dec(e);
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) {
        if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
        if (p[i + 1] < z0) z0 = p[i + 1]; if (p[i + 1] > z1) z1 = p[i + 1];
      }
      roads.push({ c, n, p, x0, z0, x1, z1 });
    }
    ST = { names: j.names || [], roads };
    api.stReady = true;
  }

  // phố gần nhất trong maxD m -> tên (hoặc ''); ưu tiên ctx.osmNames nếu sẵn
  function streetAt(x, z, maxD) {
    if (ctx.osmNames && ctx.osmNames.ready && ctx.osmNames.streetAt) {
      const nm = ctx.osmNames.streetAt(x, z, maxD || 15);   // trả về TÊN (hoặc null)
      return typeof nm === 'string' ? nm : '';
    }
    if (!ST) return '';
    let best = '', bd = (maxD || 25) * (maxD || 25);
    for (const r of ST.roads) {
      if (r.n < 0 || r.x0 - maxD > x || r.x1 + maxD < x || r.z0 - maxD > z || r.z1 + maxD < z) continue;
      const p = r.p;
      for (let s = 0; s + 3 < p.length; s += 2) {
        const ax = p[s], az = p[s + 1], dx = p[s + 2] - ax, dz = p[s + 3] - az;
        const l2 = dx * dx + dz * dz || 1e-6;
        let t = ((x - ax) * dx + (z - az) * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ax + dx * t - x, ez = az + dz * t - z;
        const d2 = ex * ex + ez * ez + (r.c >= 6 ? 16 : 0);
        if (d2 < bd) { bd = d2; best = ST.names[r.n] || ''; }
      }
    }
    return best;
  }

  // ---- bay tự do ----
  function toggleFly() {
    const p = ctx.player && ctx.player.state;
    if (!p) return;
    api.fly = !api.fly;
    if (api.fly) {
      yaw = p.heading; pitch = -0.12;
      flyPos = { x: p.x, y: 10, z: p.z };
      const cv = document.querySelector('canvas');
      if (cv && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* headless */ } }
    } else {
      ctx.freeCam = null;
      if (document.exitPointerLock) document.exitPointerLock();
      const c = ctx.player.camera;
      if (c) { c.yaw = yaw; c.snap = true; }   // camera đi bộ không tự theo heading
      ctx.player.teleport(flyPos.x, flyPos.z, yaw);
    }
  }
  window.addEventListener('mousemove', (e) => {
    if (!api.fly || !document.pointerLockElement) return;
    yaw += (e.movementX || 0) * 0.0025;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - (e.movementY || 0) * 0.0025));
  });
  window.addEventListener('keyup', (e) => { held[e.code] = 0; });

  function flyStep(dt) {
    const run = (held.ShiftLeft || held.ShiftRight) ? FLY_RUN : 1;
    const sp = FLY_V * run * dt;
    const cy = Math.cos(pitch);
    const fx = Math.sin(yaw) * cy, fz = Math.cos(yaw) * cy, fy = Math.sin(pitch);
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);   // phải màn hình = forward x up
    let ax = 0, az = 0, ay = 0;
    if (held.KeyW || held.ArrowUp) { ax += fx; az += fz; ay += fy; }
    if (held.KeyS || held.ArrowDown) { ax -= fx; az -= fz; ay -= fy; }
    if (held.KeyA || held.ArrowLeft) { ax -= rx; az -= rz; }
    if (held.KeyD || held.ArrowRight) { ax += rx; az += rz; }
    if (held.Space) ay += 1;
    if (held.KeyC) ay -= 1;
    const l = Math.hypot(ax, ay, az) || 1;
    flyPos.x += (ax / l) * sp; flyPos.z += (az / l) * sp; flyPos.y += (ay / l) * sp;
    flyPos.y = Math.max(1.2, Math.min(900, flyPos.y));
    ctx.freeCam = { p: [flyPos.x, flyPos.y, flyPos.z],
      l: [flyPos.x + fx * 10, flyPos.y + fy * 10, flyPos.z + fz * 10] };
  }

  // ---- xe siêu tốc x3 (wrap như garage.js, chỉ xe đang đi) ----
  function hookSpeed(v) {
    if (!v || v._dtW) return;
    v._dtW = true;
    const o = v.update;
    v.update = function (dt, cmd) {
      if (!api.superOn) return o(dt, cmd);
      const t = TUN.veh[v.type];
      if (!t) return o(dt, cmd);
      const s = t.v; t.v = s * 3;
      try { return o(dt, cmd); } finally { t.v = s; }
    };
  }
  function toggleSpeed() {
    api.superOn = !api.superOn;
    hookSpeed(ctx.player && ctx.player.state && ctx.player.state.vehicle);
  }

  // ---- click bản đồ lớn (M) -> teleport ----
  if (ctx.hud && ctx.hud.addMapLayer) {
    ctx.hud.addMapLayer((g, W2M, S, big) => { if (big) lastW2M = W2M; });
  }
  // capture: chạy TRƯỚC listener đóng-map của overlay (bubble) để bigMapOpen còn true
  document.addEventListener('click', (e) => {
    const cv = document.getElementById('sh-bigcanvas');
    if (!cv || e.target !== cv || !lastW2M || !ctx.hud || !ctx.hud.bigMapOpen) return;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mx = (e.clientX - r.left) * dpr, my = (e.clientY - r.top) * dpr;
    const a = lastW2M(0, 0), b = lastW2M(1, 0), b2 = lastW2M(0, 1);
    const sx = b[0] - a[0], sz = b2[1] - a[1];
    if (Math.abs(sx) < 1e-6 || Math.abs(sz) < 1e-6) return;
    ctx.player.teleport((mx - a[0]) / sx, (my - a[1]) / sz, ctx.player.state.heading);
  }, true);

  // ---- HUD FPS + toạ độ + tên phố ----
  function hudTick(dt) {
    fpsE = fpsE ? fpsE * 0.92 + (1 / Math.max(dt, 1e-4)) * 0.08 : 1 / Math.max(dt, 1e-4);
    api.fps = fpsE;
    hudT -= dt;
    if (hudT > 0) return;
    hudT = 0.3;
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.id = 'dt-hud';
      hudEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:40;pointer-events:none;'
        + 'font:12px/1.5 monospace;color:#dfe7f2;background:rgba(10,17,34,0.72);'
        + 'padding:4px 8px;border-radius:6px;';
      document.body.appendChild(hudEl);
    }
    const p = ctx.player && ctx.player.state;
    const st = p ? streetAt(p.x, p.z, 25) : '';
    hudEl.textContent = `FPS ${Math.round(fpsE)} · x ${p ? p.x.toFixed(0) : '-'} z ${p ? p.z.toFixed(0) : '-'}`
      + ` · ${st || '(không tên)'} · F bay T menu G tốc J nhiệm vụ · click bản đồ`;
  }

  // ---- menu T: địa danh + tìm phố ----
  let menuEl = null, menuList = null, menuInput = null;
  function toggleMenu() {
    api.menuOpen = !api.menuOpen;
    if (api.menuOpen) openMenu();
    else if (menuEl) { menuEl.remove(); menuEl = null; }
  }
  function openMenu() {
    if (!menuEl) {
      menuEl = document.createElement('div');
      menuEl.id = 'dt-menu';
      menuEl.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;'
        + 'justify-content:center;background:rgba(5,9,20,0.55);';
      const card = document.createElement('div');
      card.style.cssText = 'width:min(420px,92vw);max-height:76vh;display:flex;flex-direction:column;'
        + 'gap:8px;background:#101a30;border:1px solid #2c3c5c;border-radius:10px;padding:12px;'
        + 'color:#dfe7f2;font:13px/1.5 system-ui;';
      menuInput = document.createElement('input');
      menuInput.placeholder = 'tìm phố… rồi Enter';
      menuInput.style.cssText = 'padding:6px 8px;border-radius:6px;border:1px solid #2c3c5c;'
        + 'background:#0a1222;color:#dfe7f2;';
      menuList = document.createElement('div');
      menuList.style.cssText = 'overflow:auto;max-height:46vh;display:flex;flex-direction:column;gap:2px;';
      const hint = document.createElement('div');
      hint.textContent = 'Enter = teleport · Esc đóng';
      hint.style.cssText = 'color:#8fa3c4;font-size:12px;';
      card.append(menuInput, menuList, hint);
      menuEl.appendChild(card);
      document.body.appendChild(menuEl);
      menuEl.addEventListener('mousedown', (e) => { if (e.target === menuEl) toggleMenu(); });
      fillList();
      menuInput.focus();
    }
    if (!LMS) {
      fetch('assets/osm/landmarks.json')
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then((j) => { LMS = j.items || {}; api.lmsReady = true; fillList(); })
        .catch((e) => console.warn('[devtools] landmarks.json:', e.message));
    }
  }
  function fillList() {
    if (!menuList) return;
    menuList.textContent = '';
    for (const k of Object.keys(LMS || {})) {
      const b = document.createElement('button');
      b.textContent = LMS[k].name;
      b.style.cssText = 'text-align:left;padding:4px 8px;border-radius:6px;border:1px solid #22314e;'
        + 'background:#16223c;color:#dfe7f2;cursor:pointer;';
      b.addEventListener('click', () => goLandmark(k));
      menuList.appendChild(b);
    }
  }
  function goLandmark(k) {
    const it = (LMS || {})[k];
    if (!it || !it.ring || !it.ring.length) return;
    let x = 0, z = 0;
    for (const p of it.ring) { x += p[0]; z += p[1]; }
    ctx.player.teleport(x / it.ring.length, z / it.ring.length);   // giữ heading cũ
    if (api.menuOpen) toggleMenu();
  }
  // tìm phố không phân biệt dấu; teleport tới điểm gần người chơi nhất trên phố
  function goStreet(q) {
    const s = norm(q || '');
    if (!s || !ST) return;
    const p = ctx.player.state;
    let bx = null, bz = null, bh = 0, bd = Infinity;
    for (const r of ST.roads) {
      if (r.n < 0) continue;
      const nm = ST.names[r.n] || '';
      if (norm(nm).indexOf(s) < 0) continue;
      const pt = r.p;
      for (let i = 0; i + 3 < pt.length; i += 2) {
        const ax = pt[i], az = pt[i + 1], dx = pt[i + 2] - ax, dz = pt[i + 3] - az;
        const l2 = dx * dx + dz * dz || 1e-6;
        let t = ((p.x - ax) * dx + (p.z - az) * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ax + dx * t - p.x, ez = az + dz * t - p.z;
        const d2 = ex * ex + ez * ez;
        if (d2 < bd) { bd = d2; bx = ax + dx * t; bz = az + dz * t; bh = Math.atan2(dx, dz); }
      }
    }
    if (bx === null) return;
    ctx.player.teleport(bx, bz, bh);
    if (api.menuOpen) toggleMenu();
  }

  // gõ trong ô tìm phố: chặn propagation để game không nghe WASD/Enter;
  // Enter xử lý ngay ở đây (capture chạy trước listener của main trên window)
  window.addEventListener('keydown', (e) => {
    if (!api.menuOpen || !menuInput) return;
    if (e.code === 'Escape') { toggleMenu(); e.stopPropagation(); return; }
    if (e.target === menuInput) {
      e.stopPropagation();
      if (e.code === 'Enter') { e.preventDefault(); goStreet(menuInput.value); }
    }
  }, true);

  // ---- menu nhiệm vụ (J): cốt truyện + việc vặt, thắng/hủy ----
  let missEl = null, missList = null;
  const storyApi = () => (ctx.story && ctx.story.debug ? ctx.story : null);
  const misApi = () => (ctx.missions && ctx.missions.list ? ctx.missions : null);
  function toastMsg(txt) {
    let t = document.getElementById('dt-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'dt-toast';
      t.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:70;'
        + 'font:13px system-ui;color:#dfe7f2;background:rgba(10,17,34,0.92);padding:6px 12px;'
        + 'border-radius:8px;border:1px solid #2c3c5c;pointer-events:none;';
      document.body.appendChild(t);
    }
    t.textContent = txt;
    clearTimeout(toastMsg._t);
    toastMsg._t = setTimeout(() => { t.textContent = ''; }, 2600);
  }
  function flatMissions() {
    const out = [];
    for (const ch of MISS || []) for (const m of ch.missions || []) out.push({ ch, m });
    return out;
  }
  function toggleMissMenu() {
    api.missOpen = !api.missOpen;
    if (api.missOpen) openMissMenu();
    else if (missEl) { missEl.remove(); missEl = null; }
  }
  function openMissMenu() {
    if (missEl) { fillMissList(); return; }
    missEl = document.createElement('div');
    missEl.id = 'dt-mmenu';
    missEl.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;'
      + 'justify-content:center;background:rgba(5,9,20,0.55);';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(470px,94vw);max-height:82vh;display:flex;flex-direction:column;'
      + 'gap:6px;background:#101a30;border:1px solid #2c3c5c;border-radius:10px;padding:12px;'
      + 'color:#dfe7f2;font:13px/1.45 system-ui;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:6px;';
    const mk = (txt, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = 'flex:1;padding:6px;border-radius:6px;border:1px solid #2c3c5c;'
        + 'background:#1b2c4c;color:#dfe7f2;cursor:pointer;';
      b.addEventListener('click', fn);
      row.appendChild(b);
    };
    mk('Thắng ngay', winNow);
    mk('Hủy nhiệm vụ', cancelMission);
    missList = document.createElement('div');
    missList.style.cssText = 'overflow:auto;max-height:54vh;display:flex;flex-direction:column;gap:2px;';
    const hint = document.createElement('div');
    hint.textContent = 'click nhiệm vụ = bắt đầu ngay · Esc/J đóng';
    hint.style.cssText = 'color:#8fa3c4;font-size:12px;';
    card.append(row, missList, hint);
    missEl.appendChild(card);
    document.body.appendChild(missEl);
    missEl.addEventListener('mousedown', (e) => { if (e.target === missEl) toggleMissMenu(); });
    fillMissList();
  }
  function fillMissList() {
    if (!missList) return;
    missList.textContent = '';
    const sec = (txt) => {
      const d = document.createElement('div');
      d.textContent = txt;
      d.style.cssText = 'color:#8fa3c4;font-size:12px;margin-top:6px;';
      missList.appendChild(d);
    };
    const btn = (txt, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = 'text-align:left;padding:4px 8px;border-radius:6px;border:1px solid #22314e;'
        + 'background:#16223c;color:#dfe7f2;cursor:pointer;';
      b.addEventListener('click', fn);
      missList.appendChild(b);
    };
    // cốt truyện: chương · số · tên, đánh dấu ✓ đã xong / ▶ kế tiếp
    const st = storyApi();
    let doneSet = [], nextId = null;
    try { if (st) { const s = st.status(); doneSet = s.done || []; nextId = s.next; } } catch (e) { /* build cũ */ }
    sec('Cốt truyện' + (MISS ? '' : ' (đang tải…)'));
    for (const { ch, m } of flatMissions()) {
      const tag = doneSet.indexOf(m.id) >= 0 ? ' ✓' : m.id === nextId ? ' ▶' : '';
      btn(`Ch${ch.id} · ${m.num}. ${m.title}${tag}`, () => jumpStory(m.id));
    }
    // việc vặt: GH.missions.list() — 15 nhiệm vụ cũ theo chương + trạng thái
    const ms = misApi();
    sec('Việc vặt' + (ms ? '' : ' (không có GH.missions)'));
    if (ms) {
      for (const m of ms.list()) {
        const tag = m.status === 'done' ? ' ✓' : m.status === 'active' ? ' ▶'
          : m.status === 'locked' ? ' 🔒' : '';
        btn(`${m.id}. ${m.vi} (Ch${m.ch})${tag}`, () => jumpSide(m.id));
      }
    }
  }
  // nhảy cốt truyện: markDone các nhiệm vụ trước -> debug.start (bỏ qua
  // intro/phòng giam, đóng thoại, tự hủy việc vặt đang chạy)
  function jumpStory(id) {
    const st = storyApi();
    if (!st) { toastMsg('Addon story không hoạt động'); return false; }
    const flat = flatMissions();
    const i = flat.findIndex((x) => x.m.id === id);
    if (i < 0) { toastMsg('Không thấy nhiệm vụ: ' + id); return false; }
    for (let k = 0; k < i; k++) st.debug.markDone(flat[k].m.id);
    const title = flat[i].m.title;
    const ok = st.debug.start(id) === true;
    toastMsg(ok ? 'Đã bắt đầu: ' + title : 'Không start được: ' + title);
    if (api.missOpen) toggleMissMenu();
    return ok;
  }
  // nhảy việc vặt: chơi lại nhiệm vụ đã xong (gỡ khỏi save), tự mở khóa
  // chương (done.size >= need) rồi GH.missions.start(id)
  function jumpSide(id) {
    const ms = misApi();
    if (!ms) { toastMsg('Addon missions không hoạt động'); return false; }
    const st = storyApi();
    if (st && st.busy && st.busy()) { toastMsg('Đang có nhiệm vụ cốt truyện — thắng/hủy trước'); return false; }
    let t = ms.list().find((m) => m.id === id);
    if (!t) { toastMsg('Không thấy việc vặt: ' + id); return false; }
    if (t.done) {
      // replay: gỡ id khỏi hanoi36_save.done (SAVE_KEY của 40_missions.js) rồi load lại.
      // giữ money như save() — tiền trong player.state là nguồn thật.
      try {
        const raw = JSON.parse(localStorage.getItem('hanoi36_save') || '{}');
        const ps = ctx.player && ctx.player.state;
        if (ps && typeof ps.money === 'number') raw.money = ps.money;
        raw.done = (raw.done || []).filter((x) => +x !== id);
        localStorage.setItem('hanoi36_save', JSON.stringify(raw));
        ms.load();
      } catch (e) { toastMsg('Không reset được save: ' + e.message); return false; }
      t = ms.list().find((m) => m.id === id);
    }
    // mở khóa chương: hoàn các việc vặt rẻ hơn ở chương thấp (debugComplete
    // có trả thưởng — tiền dư là chủ ý, chỉ dùng trong ?dev=1)
    let guard = 0;
    while (t && t.status === 'locked' && guard++ < 40) {
      const all = ms.list();
      const fill = all.find((m) => !m.done && m.ch < t.ch) || all.find((m) => !m.done);
      if (!fill) break;
      ms.debugComplete(fill.id);
      t = ms.list().find((m) => m.id === id);
    }
    const ok = ms.start(id) === true;
    toastMsg(ok ? `Đã bắt đầu việc vặt ${id}: ${(t && t.vi) || ''}` : 'Không start được việc vặt ' + id);
    if (api.missOpen) toggleMissMenu();
    return ok;
  }
  // thắng ngay: nhiệm vụ đang chạy (cốt truyện ưu tiên, rồi việc vặt)
  function winNow() {
    const st = storyApi();
    if (st && st.busy && st.busy()) {
      const s = st.debug.state ? st.debug.state() : null;
      st.debug.complete();
      // redline5: complete() lần 1 đặt chuỗi xe CSGT chạm; gọi lần 2 để
      // bỏ qua chờ và succeed() ngay
      if (s && s.type === 'redline5') st.debug.complete();
      toastMsg('Đã thắng nhiệm vụ cốt truyện');
      if (api.missOpen) toggleMissMenu();
      return true;
    }
    const ms = misApi();
    if (ms && ms.active) {
      const id = ms.active.id;
      ms.debugComplete(id);
      toastMsg('Đã thắng việc vặt ' + id);
      if (api.missOpen) toggleMissMenu();
      return true;
    }
    toastMsg('Không có nhiệm vụ nào đang chạy');
    return false;
  }
  // hủy nhiệm vụ: cốt truyện -> debug.fail, việc vặt -> cancel()
  function cancelMission() {
    const st = storyApi();
    if (st && st.busy && st.busy()) {
      const ok = st.debug.fail() === true;
      toastMsg(ok ? 'Đã hủy nhiệm vụ cốt truyện' : 'Không hủy được (không có nhiệm vụ chạy)');
      if (api.missOpen) toggleMissMenu();
      return ok;
    }
    const ms = misApi();
    if (ms && ms.active) {
      ms.cancel();
      toastMsg('Đã hủy việc vặt');
      if (api.missOpen) toggleMissMenu();
      return true;
    }
    toastMsg('Không có nhiệm vụ nào đang chạy');
    return false;
  }

  function key(e) {
    if (api.menuOpen) return e.target === menuInput ? false : true;
    if (api.missOpen) {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyJ')) toggleMissMenu();
      return true;                                    // menu nuốt mọi phím
    }
    if (e.code === 'KeyF') { toggleFly(); return true; }
    if (e.code === 'KeyT') { toggleMenu(); return true; }
    if (e.code === 'KeyG') { toggleSpeed(); return true; }
    if (e.code === 'KeyJ') { if (!e.repeat) toggleMissMenu(); return true; }
    if (api.fly && FLY_KEYS.indexOf(e.code) >= 0) { held[e.code] = 1; return true; }
    return false;
  }
  function start() {}
  function frame(dt) { hudTick(dt); if (api.fly) flyStep(dt); }
  return { key, start, frame };
}