// redlight.js — "Vượt đèn đỏ": Hanoi-style countdown for the existing traffic
// lights (world/25_traffic.js), red-light cameras that mail a "phạt nguội" fine
// a little later, and a cheeky challenge "vượt 5 đèn đỏ không bị bắt".
//
// The core already owns the lights: poles + lamps, the green 10 s / amber 3 s /
// red 13 s cycle, NPC traffic stopping at red, and a base heat bump when the
// player runs a red. This addon only reads ctx.traffic.lightsAt / .time; the
// per-junction phase offset is private there, so it is learned by watching
// each nearby light change state once (countdown appears after that).
//
//   Y  start / cancel the challenge (also a phone app "Vượt đèn")
//      Y is free: core takes arrows/Shift/Space/E/F/G/H/J/K/L/M/N/P/R/T/V
//      + Esc/F1, achieve takes ` (Backquote), perf takes F3/F4. Z X C O F2 are
//      reserved for sibling panes, so nothing here touches them.
// Phây tags: 'redcam' (fine), 'redrun5' (challenge won), 'redrunfail'.
// Saves in localStorage 'hanoi36_redlight'.

const SAVE_KEY = 'hanoi36_redlight';
const DUR = [10, 3, 13];             // green, amber, red (must match 25_traffic LIGHT_CYCLE)
const ST = { green: 0, amber: 1, red: 2 };
const RUN_R2 = 9 * 9;                // player within 9 m of a red pole = ran it
const SEEN_R2 = 60 * 60;             // a patrol this close watched the red run
const NEAR_R2 = 220 * 220;           // poles we track phases for
const BOARD_R2 = 110 * 110;          // nearest light this close shows its countdown board
const CAM_EVERY = 3;                 // every 3rd light pole carries a camera
const FINE = 400000;
// VIEC code48 #6c: 70.000 -> 30.000, one payout per game day (state.dayN)
const CH_GOAL = 5, CH_TIME = 180, CH_REWARD = 30000;
const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '₫';
const pick = (a) => a[(Math.random() * a.length) | 0];
// feed.post() silently drops anything over 220 chars, which would eat the whole
// Phây payoff, so clamp before building the string
const clip = (s) => (s.length > 214 ? s.slice(0, 213) + '…' : s);

const CMTS = [
  ['"Ảnh nét hơn ảnh thẻ căn cước"', '"Sharper than my ID photo"'],
  ['"Đèn vàng mà, vàng đậm thôi 🤡"', '"It was amber, just very dark amber 🤡"'],
  ['"Tháng này ăn mì tôm rồi"', '"Instant noodles all month then"'],
  ['"Chạy nhanh thế mà không nhanh bằng camera"', '"Fast, but not faster than the camera"'],
  ['"Đóng phạt online cho nhanh bạn ơi"', '"Pay it online, mate"'],
  ['"Tưởng đèn đỏ là đèn trang trí Noel à?"', '"Thought red lights were Christmas decor?"'],
  ['"Có mấy giây thôi mà cũng không chờ được"', '"It was literally 3 more seconds"'],
];
const WIN_CMTS = [
  ['"Thế bằng lái để làm gì hả bạn?"', '"So what is the licence for?"'],
  ['"Đề nghị CSGT xem lại clip"', '"Traffic police, please review the clip"'],
  ['"Không dám khen, nhưng mà sợ thật"', '"Can\'t praise it, but wow"'],
  ['"Mẹ bạn có biết bạn chạy thế này không?"', '"Does your mum know?"'],
];
const FAIL_CMTS = [
  ['"Luật nhân quả đến nhanh ghê"', '"Karma has fast delivery"'],
  ['"Về phường uống trà đá đi bạn"', '"Enjoy the iced tea at the station"'],
  ['"Đèn đỏ 1 – Bạn 0"', '"Red light 1 – You 0"'],
];

function area(x, z) {
  if (x * x / 90000 + z * z / 67600 < 1) return ['quanh hồ Gươm', 'around Hoàn Kiếm lake'];
  if (x > 300 && x < 900 && z > -640 && z < -40) return ['ở phố cổ', 'in the Old Quarter'];
  if (x < -300 && z < -300) return ['gần hồ Tây', 'near West Lake'];
  if (x < -300) return ['khu Ba Đình', 'in Ba Đình'];
  if (x > 900) return ['gần cầu Long Biên', 'near Long Biên bridge'];
  return ['trong phố', 'in town'];
}

export function create(ctx) {
  const THREE = ctx.THREE;
  const S = { runs: 0, fines: 0, paid: 0, wins: 0, ach: false, achAt: 0, pending: [], warned: false, payDay: -999 };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s === 'object') Object.assign(S, s); } catch { /* private */ }
  if (!Array.isArray(S.pending)) S.pending = [];
  if (typeof S.payDay !== 'number') S.payDay = -999;
  // VIEC code48 #6c: game-day counter (state.dayN ticks when dayT wraps at 06:00)
  const gday = () => (ctx.state && ctx.state.dayN) || 0;
  let dirty = false;
  let feedPostAt = 0;   // LOI #57: Phây post cooldown for red-run clips
  function save() { dirty = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private */ } }

  // ---- poles (same source as traffic) ----
  let N = 0, PX = null, PZ = null, cur = null, t0 = null, lastRun = null, isCam = null, legal = null;
  let near = null, nNear = 0, SIG = [];   // SIG[i] = where the heads of light i stand
  let CAMX = null, CAMZ = null;           // VIEC code74 #6: world x/z of each camera pole
  let camMesh = null, lensMesh = null, camGeo = null, lensGeo = null, camMat = null, lensMat = null;

  function setupPoles() {
    const tr = ctx.traffic;
    if (!tr || typeof tr.lightsAt !== 'function') return;
    let src = ctx.city && ctx.city.lightsPoles;
    if (!src || !src.length) {
      // Mirror 25_traffic.js pole-for-pole, or the countdown would name poles
      // that were never built: city.roads when it has edges, else its 200 m grid.
      src = [];
      const cr = ctx.city && ctx.city.roads;
      let nodes = (cr && cr.edges && cr.edges.length) ? cr.nodes : null;
      if (!nodes) {
        nodes = [];
        for (let gx = -3; gx <= 4; gx++) for (let gz = -3; gz <= 3; gz++)
          nodes.push({ x: gx * 200, z: gz * 200, type: 'j' });
      }
      const js = [];
      for (let i = 0; i < nodes.length; i++) if (nodes[i].type === 'j') js.push(i);
      const stride = Math.max(1, Math.ceil(js.length / 48));
      for (let i = 0; i < js.length; i += stride) src.push({ x: nodes[js[i]].x, z: nodes[js[i]].z });
    }
    const keep = [];
    for (const p of src) if (p && isFinite(p.x) && isFinite(p.z) && tr.lightsAt(p.x, p.z, 0.6)) keep.push(p);
    N = keep.length;
    PX = new Float32Array(N); PZ = new Float32Array(N);
    cur = new Int8Array(N).fill(-1); t0 = new Float64Array(N).fill(NaN);
    lastRun = new Float64Array(N).fill(-1e9); isCam = new Uint8Array(N); legal = new Uint8Array(N); near = new Int32Array(N);
    let nc = 0;
    SIG = keep.map((p) => p.sig || [{ x: p.x, z: p.z, ry: 0 }]);
    // the camera sits on a pole that exists: the power pole, else the first signal post
    const camAt = keep.map((p) => (!p.wp && p.sig ? p.sig[0] : p));
    CAMX = new Float64Array(N); CAMZ = new Float64Array(N);
    for (let i = 0; i < N; i++) { CAMX[i] = camAt[i].x; CAMZ[i] = camAt[i].z; }
    for (let i = 0; i < N; i++) { PX[i] = keep[i].x; PZ[i] = keep[i].z; if (i % CAM_EVERY === 0) { isCam[i] = 1; nc++; } }
    if (!nc || !ctx.scene) return;
    // camera boxes on top of the poles: 1 draw call (+1 for the red lens unless Low)
    camGeo = new THREE.BoxGeometry(0.26, 0.22, 0.5);
    camMat = new THREE.MeshLambertMaterial({ color: 0x3a3f46 });
    camMesh = new THREE.InstancedMesh(camGeo, camMat, nc);
    lensGeo = new THREE.BoxGeometry(0.12, 0.08, 0.04);
    lensMat = new THREE.MeshBasicMaterial({ color: 0xff3030 });
    lensMesh = new THREE.InstancedMesh(lensGeo, lensMat, nc);
    const m = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < N; i++) {
      if (!isCam[i]) continue;
      const yaw = Math.atan2(-PX[i], -PZ[i]);          // roughly faces town centre: just variety
      m.makeRotationY(yaw); m.setPosition(camAt[i].x, 6.5, camAt[i].z);
      camMesh.setMatrixAt(k, m);
      const s = Math.sin(yaw), c = Math.cos(yaw);
      m.makeRotationY(yaw); m.setPosition(camAt[i].x + s * 0.26, 6.5, camAt[i].z + c * 0.26);
      lensMesh.setMatrixAt(k, m);
      k++;
    }
    camMesh.instanceMatrix.needsUpdate = true; lensMesh.instanceMatrix.needsUpdate = true;
    camMesh.matrixAutoUpdate = lensMesh.matrixAutoUpdate = false;
    // the instances carry world positions while the mesh itself stays at the
    // origin, so the shared bounding sphere would cull the whole batch as soon
    // as the camera moved away from (0,0,0) — same reason 25_traffic.js does it
    camMesh.frustumCulled = lensMesh.frustumCulled = false;
    ctx.scene.add(camMesh, lensMesh);
    applyQuality();
  }
  function low() { const p = (ctx.addons || []).find((a) => a.id === 'perf'); return !!((p && p.quality === 'low') || ctx.lowfx); }
  function applyQuality() { if (lensMesh) lensMesh.visible = !low(); }

  // ---- HUD chip (DOM, throttled) ----
  let hud = null, hudText = '', hudCol = '', hudT = 0;
  function setHud(txt, col) {
    if (!hud) return;
    if (txt === hudText && col === hudCol) return;
    hudText = txt; hudCol = col;
    hud.style.display = txt ? 'block' : 'none';
    if (txt) { hud.textContent = txt; hud.style.borderColor = col; hud.style.color = col; parkChip(); }
  }

  const ps = () => (ctx.player && ctx.player.state) || null;
  const toast = (vi, en, c) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c); };
  const post = (vi, en, tag) => (ctx.feed && ctx.feed.post ? ctx.feed.post(vi, en, tag) : null);

  // ---- phase learning ----
  let gt = 0, pollT = 0;
  function poll() {
    const p = ps(), tr = ctx.traffic;
    if (!p || !tr) return;
    const now = tr.time;
    nNear = 0;
    for (let i = 0; i < N; i++) {
      const dx = PX[i] - p.x, dz = PZ[i] - p.z;
      if (dx * dx + dz * dz > NEAR_R2) continue;
      near[nNear++] = i;
      const s = ST[tr.lightsAt(PX[i], PZ[i], 0.6)];
      if (s === undefined) continue;
      if (cur[i] >= 0 && s !== cur[i]) t0[i] = now;    // saw the switch: phase known from here
      cur[i] = s;
    }
  }
  function remaining(i) {
    if (ctx.traffic && ctx.traffic.lightLeft) return ctx.traffic.lightLeft(PX[i], PZ[i], 0.6);
    if (!(t0[i] === t0[i])) return -1;              // NaN: not learned yet
    const tr = ctx.traffic;
    const r = DUR[cur[i]] - (tr.time - t0[i]);
    return r < 0 ? 0 : r;
  }

  // ---- fines ----
  function queueFine(i) {
    const [vi, en] = area(PX[i], PZ[i]);
    const plate = '29H1-365.24';             // the player's own number: a new one each time read as somebody else's fine
    S.pending.push({ left: 20 + Math.random() * 20, amt: FINE, plate, vi, en });
    dirty = true;
  }
  function deliverFine(f) {
    const p = ps();
    const have = p ? (p.money || 0) : 0;
    const paid = Math.min(have, f.amt);
    if (p) p.money = have - paid;
    S.fines++; S.paid += paid; dirty = true;
    const c = pick(CMTS);
    toast('📱 Phạt nguội: lúc nãy xe của bạn (' + f.plate + ') vượt đèn đỏ ' + f.vi + '. Phạt ' + fmt(f.amt) + (paid < f.amt ? ' (nợ ' + fmt(f.amt - paid) + ')' : ''),
      'Traffic camera fine: ' + f.plate + ' ran a red ' + f.en + '. Fine ' + fmt(f.amt), '#ff5252');
    post(clip('📸 Phạt nguội: xe ' + f.plate + ' vượt đèn đỏ ' + f.vi + ', phạt ' + fmt(f.amt) + '. 💬 ' + c[0]),
      clip('📸 Camera fine: ' + f.plate + ' ran a red ' + f.en + ', ' + fmt(f.amt) + '. 💬 ' + c[1]), 'redcam');
    if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('redlight', 'Vượt đèn đỏ ' + f.vi + ' — bị phạt nguội ' + fmt(f.amt), 'Ran a red light ' + f.en + ' — camera fine ' + fmt(f.amt));
    if (ctx.audio && ctx.audio.blip) { try { ctx.audio.blip(); } catch { /* optional */ } }
  }

  // ---- challenge ----
  const ch = { on: false, n: 0, t: 0, busted0: 0, phase: 'run' };
  function startChallenge() {
    const p = ps();
    if (!p || p.dead) return false;
    if (ch.on) { ch.on = false; toast('🚦 Đã huỷ thử thách. Ngoan rồi đấy!', 'Challenge cancelled. Good citizen!', '#aaaaaa'); return true; }
    if (p.onFoot || !p.vehicle) { toast('🚦 Lên xe trước đã (E) rồi bấm Y', 'Get on a vehicle first (E), then press Y', '#ffb74d'); return true; }
    if (!N) { toast('🚦 Chưa thấy cột đèn nào, đi thêm một đoạn nữa nhé!', 'No traffic-light poles found yet — is the traffic module loaded?', '#ffb74d'); return true; }
    // VIEC code48 #6c: the ward pays once per game day, not once per run
    if (S.payDay === gday()) { toast('🚦 Hôm nay hưởng thưởng vượt đèn đỏ rồi, mai quay lại nhé!', 'Already paid out today — come back tomorrow!', '#ffb74d'); return true; }
    ch.on = true; ch.n = 0; ch.t = CH_TIME; ch.phase = 'run';
    ch.busted0 = (ctx.police && ctx.police.bustedCount) || 0;
    toast('🚦 THỬ THÁCH: vượt ' + CH_GOAL + ' đèn đỏ trong ' + CH_TIME / 60 + ' phút, không bị bắt! (Y để huỷ)',
      'CHALLENGE: run ' + CH_GOAL + ' red lights in ' + CH_TIME / 60 + ' min without getting busted! (Y cancels)', '#ff5252');
    return true;
  }
  function endChallenge(win, whyVi, whyEn) {
    ch.on = false;
    const p = ps();
    if (win) {
      S.wins++; dirty = true;
      // VIEC code48 #6c: ward bonus, halved, once per game day, plain sentence
      S.payDay = gday(); dirty = true;
      if (p) p.money = (p.money || 0) + CH_REWARD;
      toast('🏁 Xong ' + CH_GOAL + ' đèn đỏ mà không bị tóm! Phường thưởng ' + fmt(CH_REWARD) + ' (đừng bắt chước ngoài đời nhé)',
        'Ran ' + CH_GOAL + ' reds and got away! The ward pays ' + fmt(CH_REWARD) + ' (do not try this in real life)', '#66bb6a');
      const c = pick(WIN_CMTS);
      post(clip('Clip nóng: một con xe vượt liền ' + CH_GOAL + ' đèn đỏ ' + area(p ? p.x : 0, p ? p.z : 0)[0] + ' mà CSGT không đuổi kịp 😳 💬 ' + c[0]),
        clip('Hot clip: someone ran ' + CH_GOAL + ' red lights in a row and the police could not keep up 😳 💬 ' + c[1]), 'redrun5');
      if (!S.ach) {
        S.ach = true; S.achAt = Date.now(); dirty = true;
        toast('🏅 THÀNH TỰU MỞ KHOÁ: 🚦 Đèn đỏ chỉ là gợi ý — vượt ' + CH_GOAL + ' đèn đỏ mà không bị bắt',
          'ACHIEVEMENT UNLOCKED: Red is just a suggestion — ' + CH_GOAL + ' red lights and got away', '#ffd24a');
      }
    } else {
      toast('🚦 Thử thách thất bại: ' + whyVi, 'Challenge failed: ' + whyEn, '#ff7043');
      const c = pick(FAIL_CMTS);
      post(clip('Thanh niên định vượt ' + CH_GOAL + ' đèn đỏ nhưng ' + whyVi + '. 💬 ' + c[0]),
        clip('Someone tried to run ' + CH_GOAL + ' red lights but ' + whyEn + '. 💬 ' + c[1]), 'redrunfail');
    }
  }

  // Is a police chaser within r2? 34_police.js keeps `chasers` private, but
  // every chaser group is a direct child of ctx.police.group parked at
  // (x, 0, z); a scale below .9 means it is still spawning or already leaving.
  function copNear(x, z, r2) {
    const g = ctx.police && ctx.police.group;
    if (!g) return false;
    for (let i = 0; i < g.children.length; i++) {
      const c = g.children[i];
      if (!c || !c.position || c.scale.x < 0.9) continue;
      const dx = c.position.x - x, dz = c.position.z - z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  function redAhead(i, p) {
    const v = p.vehicle.state, l = Math.hypot(v.vx, v.vz);
    return l < 0.5 || ctx.traffic.lightsAt(PX[i], PZ[i], 0.6, v.vx / l, v.vz / l) === 'red';
  }
  function onRedRun(i) {
    const p = ps();
    if (ctx.police && ctx.police.heatCap === 0) {    // first job (story.js): a word of warning, no fine
      // code32 LOI: warn ONCE per save (persisted), then the story-period rule
      // (red runs are simply overlooked) — the toast no longer repeats forever.
      if (!S.warned) {
        S.warned = true; dirty = true;
        toast('Đèn đỏ kìa! Lần đầu nhắc thôi — sau nhiệm vụ 1 là bị phạt đấy.', 'Red light! Just a warning now — after mission 1 you get fined.', '#ffca28');
      }
      return;
    }
    S.runs++; dirty = true;
    // a patrol car close by watched it: extra heat on top of the core's own
    // red-light bump (34_police.js already adds +0.9 for ANY red run; this is
    // the "and a cop was right there" part, through the addHeat hook).
    const seen = copNear(p.x, p.z, SEEN_R2);
    if (seen && ctx.police && ctx.police.addHeat) {
      ctx.police.addHeat(0.6);
      toast('🚓 CSGT đứng kế bên thấy bạn vượt đèn đỏ!', 'A patrol car right next to you saw the red run!', '#ff5252');
    }
    if (isCam[i]) { queueFine(i); toast('📸 Tách! Camera đèn đỏ vừa chụp…', 'Click! The red-light camera got you…', '#ffca28'); }
    else if (!seen && !ch.on) toast('🚦 Vượt đèn đỏ! May mà không có camera…', 'Ran a red! Lucky there was no camera…', '#ffb74d');
    // LOI #57 (GOPY D): residents film red-runners and post about it on Phây.
    // 25 s cooldown keeps the board sane; feed.post is silent during story
    // missions (the feed addon gates it) and rate-limits the new-post toast.
    const fpn = Date.now();
    if (ctx.feed && ctx.feed.post && fpn - feedPostAt > 25000) {
      feedPostAt = fpn;
      try {
        ctx.feed.post('Vừa ghi hình được một pha vượt đèn đỏ giữa dòng xe — clip đang lan trên Facebook, dân tình bàn tán lắm!',
          'Caught a red-light run in traffic on camera — the clip is spreading on Facebook and everyone is talking!',
          'redrun');
      } catch { /* rate limit */ }
    }
    if (ch.on && ch.phase === 'run') {
      ch.n++;
      if (ch.n >= CH_GOAL) ch.phase = 'escape';
    }
  }

  function step(h) {
    const p = ps();
    if (!p || !N) return;
    gt += h;
    pollT -= h;
    if (pollT <= 0) { pollT = 0.1; poll(); }
    // red-run detection
    if (!p.dead && !p.onFoot && p.vehicle && (p.speed || 0) > 4) {
      for (let k = 0; k < nNear; k++) {
        const i = near[k], dx = PX[i] - p.x, dz = PZ[i] - p.z, inside = dx * dx + dz * dz < RUN_R2;
        // rode in on green or amber: a light that turns red behind you is no offence
        if (!inside) { legal[i] = 0; continue; }
        if (cur[i] !== 2) { legal[i] = 1; continue; }
        // red for less than a second, or green along the way they are heading: let it go
        if (!legal[i] && (ctx.traffic.time - t0[i] < 1 || !redAhead(i, p))) { legal[i] = 1; continue; }
        if (!legal[i] && gt - lastRun[i] >= 10) { lastRun[i] = gt; onRedRun(i); break; }
      }
    }
    // pending camera fines tick in game time
    for (let k = S.pending.length - 1; k >= 0; k--) {
      const f = S.pending[k];
      f.left -= h;
      if (f.left <= 0) { S.pending.splice(k, 1); deliverFine(f); }
    }
    // challenge
    if (ch.on) {
      ch.t -= h;
      const pol = ctx.police;
      if (pol && (pol.bustedCount || 0) > ch.busted0) endChallenge(false, 'bị CSGT tóm', 'got busted');
      else if (p.dead) endChallenge(false, 'ngã sấp mặt', 'crashed hard');
      else if (ch.phase === 'escape' && (!pol || pol.stars === 0)) endChallenge(true);
      else if (ch.t <= 0) endChallenge(false, 'hết giờ', 'ran out of time');
    }
  }

  function hudTick() {
    const p = ps();
    if (!p || !N) return setHud('', '');
    if (ch.on) {
      const s = Math.max(0, Math.ceil(ch.t)), mm = (s / 60) | 0, ss = s % 60;
      const tm = mm + ':' + (ss < 10 ? '0' : '') + ss;
      // LOI #19b: no 🚦//🚓 prefix — same tofu problem as the light glyph
      return setHud(ch.phase === 'run'
        ? 'Vượt đèn đỏ ' + ch.n + '/' + CH_GOAL + ' · ' + tm
        : 'Cắt đuôi CSGT! · ' + tm, '#ff5252');
    }
    // the light itself (lamps + countdown board on the pole) tells the state now;
    // the chip only carries the challenge progress
    setHud('', '');
  }

  // ---- countdown boards: one box under every head of the nearest junction ----
  const bM = new THREE.Matrix4();
  let bAt = -1;
  let board = null, bCv = null, bTex = null, bKey = '';
  // code60: every face prints the same single number (the player's own road),
  // so a diagonal view across the junction can no longer read two numbers
  function boardGeo() {
    return new THREE.BoxGeometry(0.54, 0.4, 0.54);
  }
  function boardTick() {
    const p = ps();
    let best = -1, bd = BOARD_R2;
    if (p) for (let k = 0; k < nNear; k++) {
      const i = near[k], hs = SIG[i];
      // code60: choose by the nearest HEAD, not the pole — standing between two
      // junctions the post behind you can be closer than the one you face, and
      // the countdown then hung on a head nobody was looking at
      let hd = bd;
      for (let q = 0; q < hs.length; q++) {
        const dx = hs[q].x - p.x, dz = hs[q].z - p.z, d2 = dx * dx + dz * dz;
        if (d2 < hd) hd = d2;
      }
      if (hd < bd) { bd = hd; best = i; }
    }
    if (best < 0 || cur[best] < 0) { if (board) board.visible = false; return; }
    if (!board) {
      bCv = document.createElement('canvas'); bCv.width = 128; bCv.height = 96;
      bTex = new THREE.CanvasTexture(bCv); bTex.colorSpace = THREE.SRGBColorSpace;
      board = new THREE.InstancedMesh(boardGeo(), new THREE.MeshBasicMaterial({ map: bTex }), 8);
      board.frustumCulled = false;
      board.name = 'light-countdown';
      ctx.scene.add(board);
    }
    board.visible = true;
    // code60: one state + one countdown, for the road the player is on
    const st = ctx.traffic.lightsAt(PX[best], PZ[best], 0.6);
    if (best !== bAt) {
      bAt = best;
      const hs = SIG[best];
      board.count = Math.min(8, hs.length);
      for (let k = 0; k < board.count; k++) {
        const gy = ctx.city && ctx.city.groundY ? ctx.city.groundY(hs[k].x, hs[k].z) || 0 : 0;
        const ry = hs[k].ry || 0;
        bM.makeRotationY(ry); bM.setPosition(hs[k].x, 3.78 + gy   /* above the eye line of the camera */, hs[k].z);
        board.setMatrixAt(k, bM);
      }
      board.instanceMatrix.needsUpdate = true;
    }
    const txt = String(Math.max(0, Math.ceil(ctx.traffic.lightLeft(PX[best], PZ[best], 0.6)))).padStart(2, '0');
    const key = txt + st;
    if (key === bKey) return;
    bKey = key;
    const g = bCv.getContext('2d');
    g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 128, 96);
    g.font = 'bold 72px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = st === 'red' ? '#ff4a3d' : st === 'amber' ? '#ffc21f' : '#3dff86';
    g.fillText(txt, 64, 52);
    bTex.needsUpdate = true;
  }

  // item 2 (LOI#7): the countdown chip must not paint over full-screen UI — title
  // screen, pause menu (self-pauses; story dialogs set state.paused too, story.js:452)
  // and the story intro/card (those deliberately do NOT pause). Before the fix the
  // chip sat on top of toasts and overlays (ảnh 39).
  function overlayShown() {
    if (!ctx.state || !ctx.state.started) return true;   // title screen
    if (ctx.state.paused) return true;                   // pause menu / hộp thoại
    const st = ctx.story;
    const ph = st && st.debug && st.debug.info ? st.debug.info().phase : null;
    return ph === 'intro' || ph === 'card' || ph === 'talk';
  }

  // LOI #19a: the centre toast stack (#sh-toasts) is anchored at the SAME
  // top:64px slot as this chip, and the chip lives on <body> above the #ui
  // stacking context — while a toast/banner is up the chip painted straight
  // over its text ("tìm biển ₫ trên bản đồ" → "tìm ▯11 trên bản đồ", R3
  // shots ch6m28_1/ch6m26_1). While the stack has toasts, park the chip
  // right below it; back in the 64px slot once the stack empties. (Hiding
  // the chip instead would flicker: hint toasts fire constantly.)
  // LOI #7 (reopen): parking only inside the 0.25s text throttle below left a
  // systematic overlap window — a toast inserted just after a tick (the
  // mission-end reminder lands exactly there) kept the stale top over the
  // fresh line until the next tick, and mission-end screenshots caught that
  // window (R23 smoke ch1m1: chip "ĐỎ 02" over "Giao bánh cho chú Bình — phố
  // Hàng Gai", 3756px² measured 30ms after insert). Park EVERY frame, and
  // also on a childList MutationObserver: the observer callback runs as a
  // microtask of the insertion task, so the correction lands before any
  // paint or screenshot can see the gap — the per-frame pass alone still
  // leaves a one-frame window, which a loaded machine stretches.
  let tbObs = null;
  function parkChip() {
    if (!hud || hud.style.display === 'none') return;   // hidden: no layout read per frame
    const tb = document.getElementById('sh-toasts');
    if (tb && !tbObs) {
      tbObs = new MutationObserver(parkChip);
      tbObs.observe(tb, { childList: true });
    }
    const top = (tb && tb.children.length) ? (64 + tb.offsetHeight + 8) : 64;
    if (hud.style.top !== top + 'px') hud.style.top = top + 'px';
  }

  // ---- VIEC code74 #6: map marks for the red-light cameras (there were none;
  // the 6 speed cameras of collect.js had the only marks). Tiny amber diamond
  // + white camera slit + red lens dot — a shape clearly distinct from their
  // red round badge, no text. Minimap: only poles within 60 m ("in view");
  // big map: all of them, smaller than the speed-cam badge (S/58).
  function rlMapLayer(g, w2m, S2, big) {
    if (!CAMX) return;
    const p = ctx.player && ctx.player.state;
    const r = big ? Math.max(5, S2 / 95) : Math.max(4.5, S2 / 45);
    for (let i = 0; i < N; i++) {
      if (!isCam[i]) continue;
      if (!big && p) {
        const dx = CAMX[i] - p.x, dz = CAMZ[i] - p.z;
        if (dx * dx + dz * dz > 60 * 60) continue;   // minimap: in view only
      }
      const xy = w2m(CAMX[i], CAMZ[i]);
      if (!xy) continue;
      const x = xy[0], y = xy[1];
      if (x < -r || y < -r || x > S2 + r || y > S2 + r) continue;
      g.beginPath();                                  // diamond
      g.moveTo(x, y - r); g.lineTo(x + r * 0.8, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.8, y);
      g.closePath();
      g.fillStyle = '#ffb300'; g.fill();
      g.lineWidth = Math.max(1, r * 0.22); g.strokeStyle = 'rgba(0,0,0,.9)'; g.stroke();
      g.fillStyle = '#fff'; g.fillRect(x - r * 0.42, y - r * 0.16, r * 0.84, r * 0.32);   // camera slit
      g.fillStyle = '#d50000'; g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill();        // lens dot
      if (big && g.keep) g.keep(x - r, y - r, x + r, y + r);
    }
  }
  // VIEC code97 l2 muc 2: red-light diamonds stay small (old size) but paint
  // UNDER every other badge — most numerous, least important kind.
  rlMapLayer.under = true;
  if (ctx.hud && ctx.hud.addMapLayer) ctx.hud.addMapLayer(rlMapLayer);

  let started = false;
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  const api = {
    id: 'redlight',
    helpTitle: ['Vượt đèn đỏ', 'Red lights'],
    help: [
      { key: '📱', vi: 'Thử thách vượt đèn đỏ: mở app 🚦 "Vượt đèn" trên điện thoại (hoặc bấm Y)', en: 'Red-light challenge: open the 🚦 app on your phone (or press Y)' },
      { key: '—', vi: 'Đèn có đồng hồ đếm ngược; cột có 📸 là camera phạt nguội (phạt gửi về điện thoại sau)', en: 'Lights show a countdown; 📸 poles are cameras (the fine arrives on your phone later)' },
      { key: '🏅', vi: 'Thành tựu "Đèn đỏ chỉ là gợi ý": thắng thử thách vượt đèn đỏ', en: 'Achievement "Red is just a suggestion": win the red-light challenge' },
    ],
    get achievement() { return { id: 'redrun5', vi: 'Đèn đỏ chỉ là gợi ý', en: 'Red is just a suggestion', unlocked: !!S.ach, at: S.achAt || 0 }; },
    get stats() { return { runs: S.runs, fines: S.fines, paid: S.paid, wins: S.wins, ach: S.ach, pending: S.pending.length, poles: N, cams: camMesh ? camMesh.count : 0 }; },
    get challenge() { return { on: ch.on, n: ch.n, t: ch.t, phase: ch.phase }; },
    get hudText() { return hudText; },
    // test/debug: learned state of light i: [x, z, state 0..2, seconds left or -1, camera]
    light(i) { return i >= 0 && i < N ? [PX[i], PZ[i], cur[i], remaining(i), isCam[i]] : null; },
    // VIEC code74 #6: world coords of the camera poles (map marks + tests)
    cams() { const a = []; for (let i = 0; i < N; i++) if (isCam[i]) a.push({ x: CAMX[i], z: CAMZ[i] }); return a; },
    // test-only (VIEC code74 #6): simulate "ran the red at pole i" so the
    // marked/unmarked fine decision can be checked without waiting for the
    // real 26 s light cycle. Normal play never calls this.
    debugRed(i) {
      if (!(i >= 0 && i < N)) return false;
      cur[i] = 2; t0[i] = (ctx.traffic && ctx.traffic.time || 0) - 5; legal[i] = 0;
      onRedRun(i);
      return true;
    },
    nearList() { const a = []; for (let k = 0; k < nNear; k++) a.push(near[k]); return a; },
    startChallenge,
    flush() { save(); },
    key(e) {
      if (e.code !== 'KeyY' || e.repeat) return false;
      if (!ctx.state.started || ctx.state.paused || typing()) return false;
      if ((ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen)) return false;
      return startChallenge();
    },
    start() {
      if (started) return;
      started = true;
      setupPoles();
      hud = document.createElement('div');
      hud.id = 'rl-chip';
      hud.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);display:none;padding:3px 10px;' +
        'font:bold 15px/1.3 system-ui,sans-serif;background:rgba(10,10,12,.72);border:2px solid #fff;border-radius:6px;' +
        'pointer-events:none;z-index:20;letter-spacing:.5px;font-variant-numeric:tabular-nums';
      document.body.appendChild(hud);
      const ph = (ctx.addons || []).find((a) => a.id === 'phone');
      if (ph && typeof ph.registerApp === 'function') {
        try { ph.registerApp({ id: 'redlight', icon: '🚦', vi: 'Vượt đèn', en: 'Red run', bg: 'linear-gradient(135deg,#c62828,#4e1010)', open: () => { startChallenge(); } }); } catch { /* optional */ }
      }
      window.addEventListener('beforeunload', save);
    },
    update(h) { if (ctx.state.started && !ctx.state.paused) step(h); },
    frame(dt) {
      if (hud) parkChip();   // LOI #7 reopen: track the toast stack every frame
      hudT -= dt;
      if (hudT > 0) return;
      hudT = 0.25;
      applyQuality();
      boardTick();
      if (!hud) return;
      // item 2 (LOI#7): hide the chip over title/pause/intro/card/dialog instead of
      // leaving the last countdown painted on top of them
      if (overlayShown()) return setHud('', '');
      hudTick();
      if (dirty) save();
    },
    dispose() {
      save();
      // Object3D.remove() takes ONE object — passing both silently keeps lensMesh
      // in the scene graph forever, which is exactly the leak the brief forbids
      if (camMesh) { ctx.scene.remove(camMesh); camMesh.dispose(); }
      if (lensMesh) { ctx.scene.remove(lensMesh); lensMesh.dispose(); }
      if (camGeo) { camGeo.dispose(); lensGeo.dispose(); camMat.dispose(); lensMat.dispose(); }
      camMesh = lensMesh = camGeo = lensGeo = camMat = lensMat = null;
      if (board) { ctx.scene.remove(board); board.geometry.dispose(); board.material.dispose(); bTex.dispose(); board = bCv = bTex = null; bKey = ''; }
      if (hud) { hud.remove(); hud = null; }
      if (tbObs) { tbObs.disconnect(); tbObs = null; }
      window.removeEventListener('beforeunload', save);
      N = 0; nNear = 0;
    },
  };
  return api;
}
