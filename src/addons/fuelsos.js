// fuelsos.js — ĐĂNG PHÂY XIN CỨU HỘ: out of fuel, post a Phây SOS and a
// netizen knight rides a scooter over to top you up — free, no bill, no debt.
// - fuel.js cuts the throttle on an empty tank and runs its paid roadside
//   rescue after 8 s stopped; while a Phây SOS session is live (busy()) that
//   paid rescue holds off and stays the fallback when the player does nothing.
// - Key 9 (X belongs to nails): dry + stopped shows the
//   prompt "Hết xăng! [9] Đăng Phây cầu cứu". 9 opens a small phone-style
//   panel (bottom-right, ~300x420, Phây look) where the player picks 1 of 3
//   funny captions (keys 1/2/3). The post is written BY the protagonist
//   Minh (name + avatar colour), first person, self-
//   mocking, with the area name, a comic selfie line and "Vừa xong"; likes
//   tick up and netizens reply TO the character by name; then "Em đang tới,
//   3 phút!" and a real
//   rescuer scooter spawns ~150 m away on the road graph, drives over (minimap
//   dot + live "Hiệp sĩ cách N m" in the panel), plays a "tiếp xăng" moment,
//   gives ~1/4 tank free, posts the thanks to Phây (tag 'fuelsos' →
//   achievement 'Được cả mạng xã hội cứu') and rides off, then disposes.
// - Esc closes the panel: before the knight spawns it cancels the session
//   (the paid 8 s rescue then works as fallback); while riding it only hides
//   the panel (9 brings it back).
// - Stats persist in localStorage 'hanoi36_fuelsos'. Low preset: no shadows,
//   no extra lights on the knight.
import { edgeMark } from './streetpolicy.js';
const SAVE_KEY = 'hanoi36_fuelsos';
const KEY = 'Digit9';
const SPEED = 11;                    // knight m/s (~40 km/h, "3 phút" is a joke)
const RING_MIN = 110, RING_MAX = 160;   // spawn ring around the player (code57 VIEC #1: within 40–160 m)
const ARRIVE = 6;                    // stop distance to the player
const POUR_T = 2.6;                  // "tiếp xăng" moment, s
const COMMENT_T = [1.0, 2.2, 3.4, 4.6];  // when each comment pops in
const REPLY_T = 6.0;                 // reply appears -> knight spawns
const LEAVE_DELAY = 0.9;             // pause before riding away
const DESPAWN_D = 78;                // ride-away distance before disposal

const USERS = [   // fictional netizens (panel comments)
  ['Gần Đâu Bác Ơi', '🛵', '#6fd3ff'], ['Hội Quên Đổ Xăng', '😏', '#ff9d5c'],
  ['Hiệp Sĩ Đường Phố', '💪', '#ff5f5f'], ['Bà Láng Xế', '👵', '#c59cff'],
  ['Shipper 5 Sao', '📦', '#ffc857'], ['Thánh Soi Camera', '📸', '#ffd54a'],
];
// the post is written BY the protagonist (Minh), first person,
// self-mocking; the player picks 1 of 3 captions with keys 1/2/3
const CAPTIONS = [
  ['Ai cứu em với, xe em hết xăng {area}, em hứa không quên đổ xăng nữa 😭',
    'Someone save me, dry {area} — I promise never to skip a refuel again 😭'],
  ['Đang {area} · cảm thấy cạn kiệt (cả xăng lẫn tiền) 🙃',
    'Check-in: {area} · feeling drained (fuel AND wallet) 🙃'],
  ['Tuyển gấp 1 hiệp sĩ có 1 lít xăng, lương: 1 cái ôm 🤗',
    'Hiring urgently: 1 knight with 1 litre of fuel, pay: 1 hug 🤗'],
];
const SELFFIE = {
  minh: ['[ảnh: Minh ngồi bệt cạnh xe, mặt đau khổ]', '[photo: Minh slumped beside the bike, face of despair]'],
};
// comment thread: [userIdx, text] — netizens reply TO the protagonist by name
const THREAD = [
  [0, '{name} ơi lại thế à 😏'],
  [4, 'Xe bay không cần xăng đâu {name} ơi 😆'],
  [1, '{name} đứng yên đó, chị qua ngay 🛵'],
  [2, 'Hiệp sĩ đường phố đây! {name} để đó em lo 💪'],
];
const THANKS = [
  ['Cảm ơn hiệp sĩ trên mạng vừa tiếp xăng cho mình {area} — miễn phí, còn hỏi mình ăn cơm chưa! Trên mạng cũng có người tốt 🥹🛵',
    'Shoutout to the social-media knight who topped me up {area} — free, no bill! Social media, what can I say 🥹🛵'],
  ['Hết xăng {area}, đăng Facebook có mấy phút là hiệp sĩ tới liền: cho hẳn 1/4 bình, không lấy tiền, chỉ xin một tim ❤️',
    'Dry {area}: my Facebook SOS got a knight here in minutes — a quarter tank, no money, no debt, just one heart ❤️'],
  ['Hứa với cả Facebook: lần này đổ xăng thật. Cảm ơn hiệp sĩ đã cứu mình {area} 😂🙌',
    'Promising Facebook I will refuel from now on. But first — thanks knight for saving me {area} 😂🙌'],
];

export function create(ctx) {
  const { THREE } = ctx;
  const player = ctx.player, ps = player.state, city = ctx.city, R = city && city.roads;
  if (!R || !R.nodes || !R.nodes.length) return null;
  // item 18 (story quiet): story missions get the HUD to themselves — no new
  // fuel-SOS sessions, no prompt, and any running session goes silent (no toasts).
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const toast = (vi, en, col) => { if (storyOn()) return; if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (a) => a[rnd(a.length)];

  // road graph adjacency (built once) + node index lookup
  const nodeIdx = new Map();
  const adj = R.nodes.map((n, i) => { nodeIdx.set(n, i); return []; });
  for (const e of R.edges) { if (adj[e.a] && adj[e.b]) { adj[e.a].push(e.b); adj[e.b].push(e.a); } }
  function bfsPath(from, to) {
    if (from == null || to == null || from === to) return from === to ? [to] : null;
    const n = R.nodes.length;
    const prev = new Int32Array(n).fill(-1);
    const q = new Int32Array(n);
    let qh = 0, qt = 0;
    q[qt++] = from; prev[from] = from;
    while (qh < qt) {
      const u = q[qh++];
      if (u === to) break;
      const list = adj[u];
      for (let k = 0; k < list.length; k++) {
        const v = list[k];
        if (prev[v] < 0) { prev[v] = u; q[qt++] = v; }
      }
    }
    if (prev[to] < 0) return null;
    const path = [];
    for (let u = to; ; u = prev[u]) { path.push(u); if (u === from) break; }
    path.reverse();
    return path;
  }
  const nearestIdx = (x, z) => {
    const nr = R.nearest ? R.nearest(x, z) : null;
    return nr && nr.node ? (nodeIdx.get(nr.node) ?? null) : null;
  };

  // fuel addon handle (looked up lazily — addons load in order, fuel first)
  let F = null;
  const fuelApi = () => (F && F.setFuel) ? F : (F = (ctx.addons || []).find((a) => a && a.id === 'fuel' && a.setFuel) || null);

  // area name — same zones as feed.js so posts read like the rest of Phây
  function areaVi(x, z) {
    if (x > 900 && x < 1420 && Math.abs(z + 160) < 40) return ['trên cầu Long Biên', 'on Long Bien bridge'];
    if (x > 320 && x < 878 && z > -618 && z < -60) return ['ở phố cổ', 'in the Old Quarter'];
    if ((x / 300) ** 2 + (z / 260) ** 2 < 1) return ['quanh hồ Gươm', 'around Hoan Kiem lake'];
    if (Math.hypot(x + 560, z + 620) < 520) return ['bên hồ Tây', 'by West Lake'];
    if (x > 1320) return ['bên kia sông Hồng', 'across the Red River'];
    return ['trong phố', 'in town'];
  }

  // ---------------- persistence ----------------
  let stats = { posts: 0, saves: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') { stats.posts = s.posts | 0; stats.saves = s.saves | 0; }
  } catch { /* fresh */ }
  let dirty = false, saveT = 0;
  function save() {
    dirty = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ }
  }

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
  const sndPour = () => { for (let i = 0; i < 5; i++) blip(180 + rnd(120), 0.09, 'sawtooth', 0.045, i * 0.42); };
  const sndChime = () => { blip(659, 0.12, 'sine', 0.09, 0); blip(880, 0.12, 'sine', 0.09, 0.12); blip(1175, 0.2, 'sine', 0.09, 0.24); };
  const sndVroom = () => { blip(90, 0.35, 'sawtooth', 0.06, 0); blip(120, 0.3, 'sawtooth', 0.05, 0.15); };

  // ---------------- session state ----------------
  const S = {
    phase: 'idle',        // idle | panel | driving | pouring | leaving
    t: 0,                 // phase clock
    shown: 0,             // comments revealed so far
    likes: { u: 0, h: 0, f: 0 },
    tickT: 0, likeN: 0,
    user: null, postVi: '', postEn: '', area: ['', ''],
    resc: null,           // { group, can, path, wp, x, z, h, speed, delay, recalcT, graceT }
    dist: 0,
    panelVis: false,
    home: null,           // vehicle the post was written from
    pourStep: 0,
  };

  // ---------------- DOM: prompt chip + Phây-style panel ----------------
  let root = null, panel = null, elLikes = null, elLikesWrap = null, elCmts = null, elReply = null,
    elStatus = null, elAv = null, elName = null, elBody = null, elEn = null, elSelf = null,
    elLoc = null, elPost = null, elChoose = null, elStyle = null, prompt = null;
  function buildDom() {
    if (root) return;
    root = document.getElementById('sh-root') || document.getElementById('ui') || document.body;
    const st = document.createElement('style');
    elStyle = st;
    st.textContent =
      '#fs-prompt{position:absolute;left:50%;bottom:120px;transform:translateX(-50%);display:none;' +
      'padding:8px 16px;border-radius:20px;background:rgba(20,22,28,.92);border:1px solid #ff5544;' +
      'color:#fff;font:700 14px system-ui;box-shadow:0 4px 18px rgba(0,0,0,.5);z-index:42;' +
      'animation:fs-blink 1.1s steps(2,start) infinite;white-space:nowrap}' +
      '@keyframes fs-blink{to{opacity:.55}}' +
      '#fs-root{position:absolute;right:16px;bottom:16px;width:300px;max-height:420px;display:none;' +
      'flex-direction:column;border-radius:18px;background:linear-gradient(180deg,#17181d,#101116);' +
      'border:1px solid #2c2f3a;box-shadow:0 10px 34px rgba(0,0,0,.6);color:#e8e9ee;' +
      'font:13px/1.45 system-ui;z-index:43;overflow:hidden}' +
      '#fs-root .fs-head{display:flex;gap:10px;align-items:center;padding:10px 12px 6px}' +
      '#fs-root .fs-av{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;' +
      'justify-content:center;font-size:20px;flex:none}' +
      '#fs-root .fs-nm{font-weight:800;font-size:13px}' +
      '#fs-root .fs-ts{color:#8b8f9c;font-size:11px}' +
      '#fs-root .fs-body{padding:2px 12px 6px;font-size:13.5px}' +
      '#fs-root .fs-en{color:#8b8f9c;font-size:11px;margin-top:3px}' +
      '#fs-root .fs-self{color:#8b8f9c;font-size:11.5px;font-style:italic;margin-top:3px}' +
      '#fs-root .fs-choose{display:none;padding:2px 12px 6px}' +
      '#fs-root .fs-ch{padding:6px 8px;margin:5px 0;border-radius:10px;background:#1c1e26;' +
      'border:1px solid #2c2f3a;font-size:12.5px}' +
      '#fs-root .fs-ch b{color:#ffd54a;margin-right:4px}' +
      '#fs-root .fs-ch span{color:#c8cad2}' +
      '#fs-root .fs-loc{padding:0 12px 8px;color:#5cc8ff;font-size:12px;font-weight:700}' +
      '#fs-root .fs-likes{display:flex;gap:14px;padding:7px 12px;border-top:1px solid #23252e;' +
      'border-bottom:1px solid #23252e;color:#c8cad2;font-size:12.5px}' +
      '#fs-root .fs-cmts{flex:1;overflow:hidden;padding:6px 12px;display:flex;flex-direction:column;gap:7px}' +
      '#fs-root .fs-c{display:flex;gap:8px;align-items:flex-start}' +
      '#fs-root .fs-c .fs-av{width:24px;height:24px;font-size:13px}' +
      '#fs-root .fs-c b{font-size:12px;color:#dfe1e8}' +
      '#fs-root .fs-c span{font-size:12.5px;color:#b9bcc7}' +
      '#fs-root .fs-reply{margin:6px 10px 10px;padding:8px 10px;border-radius:12px;display:none;' +
      'background:rgba(79,140,255,.14);border:1px solid #33507f}' +
      '#fs-root .fs-reply b{color:#8fc1ff}' +
      '#fs-root .fs-reply .fs-st{margin-top:4px;color:#ffd54a;font-weight:700;font-size:12.5px}';
    document.head.appendChild(st);
    prompt = document.createElement('div');
    prompt.id = 'fs-prompt';
    prompt.textContent = 'Hết xăng! [9] Đăng Facebook cầu cứu';
    root.appendChild(prompt);
    panel = document.createElement('div');
    panel.id = 'fs-root';
    panel.innerHTML =
      '<div class="fs-head"><div class="fs-av" id="fs-av">M</div><div><div class="fs-nm" id="fs-nm">…</div>' +
      '<div class="fs-ts">Facebook · Vừa xong</div></div></div>' +
      '<div class="fs-post" id="fs-po"><div class="fs-body"><span id="fs-bd"></span>' +
      '<div class="fs-en" id="fs-en"></div><div class="fs-self" id="fs-sf"></div></div>' +
      '<div class="fs-loc" id="fs-loc"></div></div>' +
      '<div class="fs-choose" id="fs-ch"></div>' +
      '<div class="fs-likes" id="fs-lk"><span id="fs-lu">+1 0</span><span id="fs-lh">&lt;3 0</span><span id="fs-lf">:D 0</span></div>' +
      '<div class="fs-cmts" id="fs-cmts"></div>' +
      '<div class="fs-reply" id="fs-rp"><b>Em đang tới, 3 phút!</b><div class="fs-st" id="fs-st"></div></div>';
    root.appendChild(panel);
    elAv = panel.querySelector('#fs-av'); elName = panel.querySelector('#fs-nm');
    elBody = panel.querySelector('#fs-bd'); elEn = panel.querySelector('#fs-en');
    elSelf = panel.querySelector('#fs-sf'); elLoc = panel.querySelector('#fs-loc');
    elPost = panel.querySelector('#fs-po'); elChoose = panel.querySelector('#fs-ch');
    elLikesWrap = panel.querySelector('#fs-lk');
    elLikes = [panel.querySelector('#fs-lu'), panel.querySelector('#fs-lh'), panel.querySelector('#fs-lf')];
    elCmts = panel.querySelector('#fs-cmts');
    elReply = panel.querySelector('#fs-rp'); elStatus = panel.querySelector('#fs-st');
  }
  function renderLikes() {
    if (!elLikes) return;
    elLikes[0].textContent = '+1 ' + S.likes.u;
    elLikes[1].textContent = '<3 ' + S.likes.h;
    elLikes[2].textContent = ':D ' + S.likes.f;
  }
  function renderComment(i) {
    if (!elCmts) return;
    const th = THREAD[i % THREAD.length];
    const u = USERS[th[0] % USERS.length];
    const d = document.createElement('div');
    d.className = 'fs-c';
    const av = document.createElement('div');
    av.className = 'fs-av'; av.textContent = u[1]; av.style.background = u[2] + '33';
    const tx = document.createElement('div');
    const b = document.createElement('b'); b.textContent = u[0] + ' ';
    const s = document.createElement('span');
    s.textContent = th[1].replace(/\{name\}/g, (S.hero && S.hero.name) || 'bạn');
    tx.appendChild(b); tx.appendChild(s);
    d.appendChild(av); d.appendChild(tx);
    elCmts.appendChild(d);
    sndLike();
  }
  function showPanel(v) {
    S.panelVis = v;
    if (panel) panel.style.display = v ? 'flex' : 'none';
  }

  // ---------------- rescuer: boxy red scooter + helmeted knight ----------------
  // local frame matches the traffic cars: +z forward, group.rotation.y = heading,
  // heading = atan2(dx, dz). No charLib dependency — full control, cheap dispose.
  function buildRescuer() {
    const g = new THREE.Group();
    g.name = 'fuelsos-knight';
    const geos = [], mats = [];
    const box = new THREE.BoxGeometry(1, 1, 1); geos.push(box);
    const cyl = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10); geos.push(cyl);
    const M = (col, rgh) => { const m = new THREE.MeshStandardMaterial({ color: col, roughness: rgh == null ? 0.7 : rgh }); mats.push(m); return m; };
    const red = M(0xd8362a, 0.45), dark = M(0x1c1d22, 0.8), white = M(0xf2f3f7, 0.6),
      skin = M(0xe8b98a, 0.9), vest = M(0x2f8f4f, 0.85), helm = M(0x27447a, 0.4), can = M(0xff8a2a, 0.6), steel = M(0x9aa0ad, 0.35);
    const put = (mat, sx, sy, sz, x, y, z, rx) => {
      const m = new THREE.Mesh(sx === 'wheel' ? cyl : box, mat);
      if (sx === 'wheel') m.rotation.z = Math.PI / 2;
      else m.scale.set(sx, sy, sz);
      m.position.set(x, y, z); if (rx) m.rotation.x = rx;
      g.add(m); return m;
    };
    put('wheel', 0, 0, 0, 0, 0.32, 0.72);          // front wheel (cyl r .32)
    put('wheel', 0, 0, 0, 0, 0.32, -0.66);         // rear wheel
    put(red, 0.34, 0.16, 1.42, 0, 0.44, 0);        // deck
    put(red, 0.3, 0.6, 0.16, 0, 0.78, 0.56);       // front shield
    put(dark, 0.6, 0.06, 0.06, 0, 1.02, 0.56);     // handlebar
    put(dark, 0.34, 0.1, 0.5, 0, 0.6, -0.38);      // seat
    put(white, 0.5, 0.44, 0.4, 0, 0.86, -0.9);     // delivery box
    put(red, 0.52, 0.1, 0.42, 0, 1.02, -0.9);      // box lid stripe
    // rear sign: canvas "⛽ CỨU HỘ" facing backwards
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const c2 = cv.getContext('2d');
    c2.fillStyle = '#123a8f'; c2.fillRect(0, 0, 128, 64);
    c2.fillStyle = '#ffd54a'; c2.font = 'bold 30px system-ui'; c2.textAlign = 'center';
    c2.fillText('CỨU HỘ', 64, 30); c2.font = '22px system-ui'; c2.fillText('⛽ 0đ', 64, 55);
    const tex = new THREE.CanvasTexture(cv);
    const signM = new THREE.MeshBasicMaterial({ map: tex }); mats.push(signM);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), signM); geos.push(sign.geometry);
    sign.position.set(0, 0.86, -1.11); sign.rotation.y = Math.PI; g.add(sign);
    // knight rider (boxy, seated)
    put(vest, 0.38, 0.5, 0.26, 0, 1.16, -0.3);     // torso
    put(white, 0.4, 0.09, 0.28, 0, 1.3, -0.3);     // vest stripe
    put(skin, 0.24, 0.24, 0.24, 0, 1.55, -0.26);   // head
    put(helm, 0.28, 0.14, 0.28, 0, 1.68, -0.26);   // helmet
    put(vest, 0.1, 0.34, 0.1, -0.2, 1.1, -0.02, -0.7);  // arm L -> bars
    put(vest, 0.1, 0.34, 0.1, 0.2, 1.1, -0.02, -0.7);   // arm R
    put(dark, 0.12, 0.42, 0.12, -0.16, 0.72, -0.05);    // leg L
    put(dark, 0.12, 0.42, 0.12, 0.16, 0.72, -0.05);     // leg R
    const canM = put(can, 0.2, 0.3, 0.14, 0.3, 0.95, -0.62);  // fuel can (tilts when pouring)
    return { g, canM, geos, mats, tex };
  }
  function disposeRescuer() {
    const r = S.resc;
    if (!r) return;
    if (r.g.parent) r.g.parent.remove(r.g);
    for (const m of r.mats) { try { m.dispose(); } catch { /* gone */ } }
    for (const geo of r.geos) { try { geo.dispose(); } catch { /* gone */ } }
    try { r.tex.dispose(); } catch { /* gone */ }
    S.resc = null; S.dist = 0;
  }
  function spawnRescuer() {
    const F2 = fuelApi();
    const px = ps.x, pz = ps.z;
    const to = nearestIdx(px, pz);
    if (!F2 || to == null) return false;
    const cands = [];
    for (let pass = 0; pass < 2 && !cands.length; pass++) {
      const lo = pass === 0 ? RING_MIN : 70, hi = pass === 0 ? RING_MAX : 340;
      for (let i = 0; i < R.nodes.length; i++) {
        const n = R.nodes[i];
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d >= lo && d <= hi && !city.waterAt(n.x, n.z)) cands.push(i);
      }
    }
    if (!cands.length) return false;
    // probe a few random ring nodes, keep the SHORTEST path — taking the first
    // success can land across a barrier and send the knight on a huge detour
    let from = -1, path = null;
    const seen = new Set();
    for (let k = 0; k < 14 && seen.size < cands.length; k++) {
      const c = cands[rnd(cands.length)];
      if (seen.has(c)) continue;
      seen.add(c);
      const p = bfsPath(c, to);
      if (p && (!path || p.length < path.length)) { path = p; from = c; }
    }
    if (!path) return false;
    const b = buildRescuer();
    const n0 = R.nodes[path[0]];
    const n1 = R.nodes[path[1] != null ? path[1] : path[0]];
    const h0 = Math.atan2(n1.x - n0.x, n1.z - n0.z);
    b.g.position.set(n0.x, city.groundY ? city.groundY(n0.x, n0.z) : 0, n0.z);
    b.g.rotation.y = h0;
    ctx.scene.add(b.g);
    S.resc = { g: b.g, canM: b.canM, geos: b.geos, mats: b.mats, tex: b.tex,
      path, wp: 1, x: n0.x, z: n0.z, h: h0, speed: 0, delay: 0, recalcT: 0, graceT: 0 };
    S.phase = 'driving'; S.t = 0; S.dist = Math.hypot(n0.x - px, n0.z - pz);
    sndVroom();
    return true;
  }
  // ---------------- session flow ----------------
  let stT = 0;
  function dryStopped() {
    if (!ctx.state.started || ctx.state.paused || ps.dead) return false;
    const F2 = fuelApi();
    if (!F2 || ps.onFoot || !ps.vehicle) return false;
    const tank = F2.tankOf(ps.vehicle);
    return !!tank && F2.fuelOf(ps.vehicle) <= 0 && Math.abs(ps.vehicle.state.speed || 0) < 0.5;
  }
  // the protagonist — Minh, the only playable character (LOI #31 removed duo.js)
  function hero() { return { k: 'minh', name: 'Minh', av: 'M', col: '#ffc857' }; }
  function renderChoose() {
    if (!elChoose) return;
    elChoose.textContent = '';
    for (let i = 0; i < CAPTIONS.length; i++) {
      const d = document.createElement('div');
      d.className = 'fs-ch';
      const b = document.createElement('b'); b.textContent = (i + 1) + ' ·';
      const s = document.createElement('span');
      s.textContent = CAPTIONS[i][0].replace(/\{area\}/g, S.area[0]);
      d.appendChild(b); d.appendChild(s);
      elChoose.appendChild(d);
    }
  }
  function setPhaseUI() {
    const ch = S.phase === 'choose';
    if (elChoose) elChoose.style.display = ch ? 'block' : 'none';
    if (elPost) elPost.style.display = ch ? 'none' : 'block';
    if (elLikesWrap) elLikesWrap.style.display = ch ? 'none' : 'flex';
  }
  function openChoose() {
    const F2 = fuelApi();
    if (!F2 || S.phase !== 'idle' || !dryStopped()) return false;
    buildDom();
    S.home = ps.vehicle;
    S.area = areaVi(ps.x, ps.z);
    S.hero = hero();
    renderChoose();
    elAv.textContent = S.hero.av; elAv.style.background = S.hero.col + '33';
    elName.textContent = S.hero.name;
    S.phase = 'choose';   // before setPhaseUI: it shows the 3 captions only in this phase
    setPhaseUI();
    showPanel(true);
    sndPost();
    return true;
  }
  function chooseCaption(i) {
    if (S.phase !== 'choose' || i < 0 || i >= CAPTIONS.length) return false;
    const tpl = CAPTIONS[i];
    S.likes = { u: 3 + rnd(9), h: 1 + rnd(6), f: rnd(4) };
    S.shown = 0; S.tickT = 0; S.likeN = 0;
    S.t = 0; S.pourStep = 0; stT = 0;
    elBody.textContent = tpl[0].replace(/\{area\}/g, S.area[0]);
    elEn.textContent = tpl[1].replace(/\{area\}/g, S.area[1]);
    elSelf.textContent = SELFFIE[S.hero.k][0];
    elLoc.textContent = S.area[0];
    elCmts.textContent = '';
    elReply.style.display = 'none';
    elStatus.textContent = '';
    renderLikes();
    S.phase = 'panel';
    setPhaseUI();
    showPanel(false);   // VIEC lỗi 5: board disappears the moment the post is out
    toast('Đã đăng bài lên Facebook 📱', 'Posted to Facebook 📱', '#4f8cff');
    return true;
  }
  function statusText() {
    if (!elStatus) return;
    if (S.phase === 'driving' && S.resc) {
      elStatus.textContent = 'Hiệp sĩ cách ' + Math.max(1, Math.round(S.dist)) + ' m';
    } else if (S.phase === 'pouring') elStatus.textContent = 'Đang tiếp xăng…';
    else if (S.phase === 'leaving') elStatus.textContent = 'Xăng đầy rồi, hiệp sĩ đi đây!';
  }
  function showReply() {
    if (!elReply) return;
    elReply.style.display = 'block';
    sndReply();
  }
  function stepRescuer(h) {
    const r = S.resc;
    if (!r) return;
    const px = ps.x, pz = ps.z;
    const pdist = Math.hypot(r.x - px, r.z - pz);
    S.dist = pdist;
    r.recalcT -= h;
    const last = r.wp >= r.path.length;
    let tx, tz;
    if (S.phase === 'driving') {
      if (last || pdist < 30) { tx = px; tz = pz; }
      else {
        const w = R.nodes[r.path[r.wp]];
        tx = w.x; tz = w.z;
        if (Math.hypot(tx - r.x, tz - r.z) < 2.6) r.wp++;
        if (pdist > 55 && r.recalcT <= 0 && !ps.onFoot) {   // player moved far -> re-path
          r.recalcT = 2;
          const from = nearestIdx(r.x, r.z), to = nearestIdx(px, pz);
          if (from != null && to != null) {
            const np = bfsPath(from, to);
            if (np && np.length > 1) { r.path = np; r.wp = 1; }
          }
        }
      }
    } else {   // leaving
      if (last) { tx = r.exit.x; tz = r.exit.z; }
      else {
        const w = R.nodes[r.path[r.wp]];
        tx = w.x; tz = w.z;
        if (Math.hypot(tx - r.x, tz - r.z) < 2.6) r.wp++;
      }
    }
    const dx = tx - r.x, dz = tz - r.z;
    const want = Math.atan2(dx, dz);
    let dh = want - r.h;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    r.h += Math.max(-3.4 * h, Math.min(3.4 * h, dh));
    r.speed = Math.min(SPEED, r.speed + 8 * h);
    r.x += Math.sin(r.h) * r.speed * h;
    r.z += Math.cos(r.h) * r.speed * h;
    r.g.position.set(r.x, city.groundY ? city.groundY(r.x, r.z) : 0, r.z);
    r.g.rotation.y = r.h;
  }
  function arrive() {
    S.phase = 'pouring'; S.t = 0; S.pourStep = 0;
    const r = S.resc;
    if (r) { r.speed = 0; r.g.rotation.y = r.h; }
    sndReply();
    statusText();
  }
  function giveFuel() {
    const F2 = fuelApi();
    const v = (ps.vehicle && !ps.onFoot && F2 && F2.tankOf(ps.vehicle)) ? ps.vehicle : S.home;
    if (F2 && v && F2.tankOf(v)) {
      const L = Math.max(1, F2.tankOf(v) * 0.25);
      F2.setFuel(v, F2.fuelOf(v) + L);
      toast('Hiệp sĩ Facebook tiếp xăng: +' + L.toFixed(1) + ' L — miễn phí, không lấy tiền ❤️',
        'Facebook knight topped you up: +' + L.toFixed(1) + ' L — free, no payment ❤️', '#7dff9a');
    }
    stats.posts++; stats.saves++; dirty = true;
    sndChime();
    if (ctx.feed && ctx.feed.post) {
      const t = pick(THANKS);
      ctx.feed.post(t[0].replace('{area}', S.area[0]), t[1].replace('{area}', S.area[1]), 'fuelsos');
    }
  }
  function rideAway() {
    S.phase = 'leaving'; S.t = 0;
    const r = S.resc;
    if (!r) { finish(); return; }
    r.speed = 0; r.delay = LEAVE_DELAY;
    const a = Math.atan2(r.x - ps.x, r.z - ps.z) + (Math.random() - 0.5);
    r.exit = { x: r.x + Math.sin(a) * 95, z: r.z + Math.cos(a) * 95 };
    const from = nearestIdx(r.x, r.z);
    let path = null;
    if (from != null) {
      const far = [];
      for (let i = 0; i < R.nodes.length; i += 3) {
        const n = R.nodes[i];
        const d = Math.hypot(n.x - ps.x, n.z - ps.z);
        if (d > 100 && d < 320 && !city.waterAt(n.x, n.z)) far.push(i);
      }
      for (let k = 0; k < 6 && !path && far.length; k++) path = bfsPath(from, far[rnd(far.length)]);
    }
    r.path = path || (from != null ? [from] : []);
    r.wp = from != null ? 1 : 0;
    statusText();
  }
  function finish() {
    S.phase = 'idle'; S.t = 0; S.home = null;
    showPanel(false);
  }
  function cancel(reason) {
    if (S.phase === 'idle') return;
    const ph = S.phase;
    if (ph === 'panel' || ph === 'choose') {
      S.phase = 'idle'; showPanel(false);
      if (reason === 'esc') toast('Đã đóng bảng. Đứng yên 8 giây thì cứu hộ vẫn tới, nhưng mất tiền 😏',
        'Panel closed. Stay dry 8 s and the paid rescue still rolls in 😏', '#ffd54a');
      return;
    }
    disposeRescuer(); finish();
    const msgs = {
      changed: ['Hiệp sĩ dừng lại: "Ơ, xe hết xăng đâu rồi bạn ơi?" 🤷', 'Knight stops: you are off the scooter? 🤷'],
      nofuel: ['Xe có xăng rồi, hiệp sĩ quay về ngủ tiếp 🛵', 'Tank refilled, knight heads home 🛵'],
      spawnfail: ['Hiệp sĩ bị lạc đường rồi, bạn đành chờ cứu hộ mất tiền vậy 😅', 'Knight could not find a route — paid rescue on standby 😅'],
      dead: ['', ''],
    };
    const m = msgs[reason] || ['', ''];
    if (m[0]) toast(m[0], m[1], '#9ab8ff');
  }
  // ---------------- per-frame hooks ----------------
  function update(h) {
    if (!ctx.state.started) return;
    saveT += h;
    if (dirty && saveT > 3) { saveT = 0; save(); }
    if (S.phase === 'idle') return;
    if (ps.dead) { cancel('dead'); return; }
    // VIEC lỗi 5: a story mission starting closes the board silently
    if (storyOn() && (S.phase === 'choose' || S.phase === 'panel')) {
      S.phase = 'idle'; showPanel(false); return;
    }
    // tank filled some other way, or the rider walked off: the board must not linger
    if (S.phase === 'choose' || S.phase === 'panel') {
      const F2 = fuelApi();
      if (ps.onFoot || ps.vehicle !== S.home || (F2 && F2.fuelOf(ps.vehicle) > 0)) { S.phase = 'idle'; showPanel(false); return; }
    }
    S.t += h;
    if (S.phase === 'panel') {
      S.tickT += h;
      if (S.tickT >= 0.45 && S.t < REPLY_T) {
        S.tickT = 0; S.likeN++;
        const k = S.likeN % 3;
        if (k === 0) S.likes.u += 1 + rnd(3);
        else if (k === 1) S.likes.h += 1 + rnd(2);
        else S.likes.f += 1 + rnd(2);
        renderLikes();
        if (S.likeN % 2 === 0) sndLike();
      }
      while (S.shown < COMMENT_T.length && S.t >= COMMENT_T[S.shown]) { renderComment(S.shown); S.shown++; }
      if (S.t >= REPLY_T) {
        showReply();
        if (spawnRescuer()) {
          statusText();
          toast('Hiệp sĩ Facebook đang trên đường tới! 🛵', 'The Facebook knight is on the way! 🛵', '#6fd3ff');
        } else cancel('spawnfail');
      }
    } else if (S.phase === 'driving') {
      if (ps.onFoot || ps.vehicle !== S.home) { cancel('changed'); return; }
      const F2 = fuelApi();
      if (F2 && ps.vehicle && F2.tankOf(ps.vehicle) && F2.fuelOf(ps.vehicle) > 0) { cancel('nofuel'); return; }
      stepRescuer(h);
      stT += h;
      if (stT > 0.25) { stT = 0; statusText(); }
      if (S.resc && S.dist < ARRIVE) arrive();
    } else if (S.phase === 'pouring') {
      const r = S.resc;
      if (!r) { finish(); return; }
      r.canM.rotation.x = -Math.min(1, S.t / 0.7);
      if (S.pourStep === 0 && S.t > 0.3) { S.pourStep = 1; sndPour(); }
      if (S.t >= POUR_T) {
        r.canM.rotation.x = 0;
        giveFuel();
        rideAway();
      }
    } else if (S.phase === 'leaving') {
      const r = S.resc;
      if (!r) { finish(); return; }
      if (r.delay > 0) r.delay -= h;
      else stepRescuer(h);
      stT += h;
      if (stT > 0.25) { stT = 0; statusText(); }
      if (S.dist > DESPAWN_D || S.t > 18) { disposeRescuer(); finish(); }
    }
  }
  let fT = 0;
  function frame(dt) {
    fT += dt || 0;
    if (fT < 0.2) return;
    fT = 0;
    if (!prompt) return;
    prompt.style.display = S.phase === 'idle' && !storyOn() && dryStopped() ? 'block' : 'none';
  }
  function key(e) {
    if (S.phase === 'idle') {
      if (e.code !== KEY || e.repeat) return false;
      if (storyOn()) return dryStopped();   // item 18: no new fuel-SOS session during a story mission
      if (!dryStopped()) return false;
      audioInit();
      return openChoose();
    }
    if (e.code === KEY && !e.repeat) {
      if (S.phase === 'driving' && !S.panelVis) { showPanel(true); statusText(); }
      return true;   // session live: swallow 9 so nothing else grabs it
    }
    if (S.phase === 'choose' && !e.repeat) {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (n != null) { audioInit(); return chooseCaption(n); }
      if (e.code === 'Escape') { cancel('esc'); return true; }
      return /^(Digit|Numpad)\d$/.test(e.code);   // picking a caption: swallow the number keys only
    }
    if (e.code === 'Escape' && !e.repeat && S.panelVis) {
      if (S.phase === 'panel') { audioInit(); cancel('esc'); return true; }
      if (S.phase === 'driving') {
        showPanel(false);
        toast('Đã đóng bảng — hiệp sĩ vẫn đang tới (bấm 9 để mở lại)', 'Panel hidden — knight still coming (9 reopens)', '#ffd54a');
        return true;
      }
    }
    return false;
  }
  // rescuer dot on the minimap (fuel.js-style canvas layer)
  if (ctx.hud && ctx.hud.addMapLayer) {
    ctx.hud.addMapLayer((g, W2M, MS, big) => {
      if (!S.resc || (S.phase !== 'driving' && S.phase !== 'leaving')) return;
      const p = W2M(S.resc.x, S.resc.z);
      if (!p) return;
      const k = MS / 360;
      // VIEC #1: edge-clamped dot + arrow + metres when it leaves the small map
      const em = edgeMark(g, MS, p[0], p[1], '#4f8cff', k,
        Math.round(Math.hypot(S.resc.x - ctx.player.state.x, S.resc.z - ctx.player.state.z)));
      const r = (big ? 6 : 4.5) * k;
      g.beginPath();
      g.arc(em.x, em.y, r, 0, Math.PI * 2);
      g.fillStyle = '#4f8cff'; g.fill();
      g.lineWidth = Math.max(1, r * 0.3); g.strokeStyle = '#fff'; g.stroke();
    });
  }

  // build the (hidden) chip + panel DOM eagerly at create() time — the chip must
  // be visible the moment the player goes dry, before any key was ever pressed
  buildDom();

  const api = {
    id: 'fuelsos',
    update, frame, key,
    helpTitle: ['Cầu cứu Facebook 🆘', 'Facebook SOS when dry'],
    help: [
      'Xe hết xăng và đã dừng? Nhấn 9 để soạn bài cầu cứu lên Facebook (chọn 1/2/3 để đăng).',
      'Dry and stopped? Press 9 to draft a Facebook SOS (pick 1/2/3 to post).',
      'Hiệp sĩ trên mạng chạy xe máy tới tiếp cho 1/4 bình xăng — miễn phí, không nợ.',
      'A netizen knight rides over with a free quarter tank — no bill, no debt.',
      'Esc để đóng bảng. Đứng yên 8 giây thì cứu hộ vẫn tới, nhưng mất tiền.',
      'Esc closes the panel before the knight spawns; the paid 8 s rescue stays as fallback.',
    ],
    busy: () => S.phase !== 'idle',
    debug: {
      dry: dryStopped,
      post: () => openChoose(),
      pick: (i) => chooseCaption(i),
      skip: () => {
        if (S.phase === 'choose') return false;
        if (S.phase !== 'panel') return false;
        while (S.shown < COMMENT_T.length) { renderComment(S.shown); S.shown++; }
        S.likes = { u: 42 + rnd(9), h: 31 + rnd(9), f: 17 + rnd(9) };
        renderLikes();
        showReply();
        if (spawnRescuer()) { statusText(); return true; }
        cancel('spawnfail');
        return false;
      },
      warp: (d) => {
        const r = S.resc;
        if (!r || S.phase !== 'driving') return false;
        const want = d || 15, px = ps.x, pz = ps.z;
        // place the knight at the CLOSEST dry node of the first band that has
        // one — no BFS needed: a 1-node path means "last" in stepRescuer, so
        // the knight just drives straight in (deterministic, never detours)
        const bands = [[want - 6, want + 10], [4, 60], [0, 1e9]];
        for (const band of bands) {
          let best = -1, bd = 1e9;
          for (let i = 0; i < R.nodes.length; i++) {
            const n = R.nodes[i];
            const dd = Math.hypot(n.x - px, n.z - pz);
            if (dd >= band[0] && dd <= band[1] && dd < bd && !city.waterAt(n.x, n.z)) { bd = dd; best = i; }
          }
          if (best >= 0) {
            const n0 = R.nodes[best];
            r.path = [best]; r.wp = 1; r.x = n0.x; r.z = n0.z; r.speed = 4; r.recalcT = 1e9;
            r.g.position.set(r.x, city.groundY ? city.groundY(r.x, r.z) : 0, r.z);
            return true;
          }
        }
        return false;
      },
      info: () => ({
        phase: S.phase, vis: S.panelVis, dist: Math.round(S.dist), resc: !!S.resc,
        likes: { u: S.likes.u, h: S.likes.h, f: S.likes.f }, shown: S.shown,
        stats: { posts: stats.posts, saves: stats.saves },
        prompt: prompt ? prompt.style.display : 'none',
      }),
    },
    save,
    dispose() {
      disposeRescuer();
      S.phase = 'idle'; S.home = null;
      try { if (panel && panel.parentNode) panel.parentNode.removeChild(panel); } catch { /* gone */ }
      try { if (prompt && prompt.parentNode) prompt.parentNode.removeChild(prompt); } catch { /* gone */ }
      try { if (elStyle && elStyle.parentNode) elStyle.parentNode.removeChild(elStyle); } catch { /* gone */ }
      root = null; panel = null; prompt = null;
      if (dirty) save();
    },
  };
  ctx.fuelSos = api;
  return api;
}