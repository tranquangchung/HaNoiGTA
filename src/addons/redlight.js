// redlight.js — "Vượt đèn đỏ": Hanoi-style countdown boards (each board's number
// matches the colour of the lamps lit on that head), red-run counting, and a
// cheeky challenge "vượt 5 đèn đỏ không bị bắt". No cameras, no phạt nguội
// fines (LOI 30 #9/#10/#26): only the police fine on an actual bust.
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
// Phây tags: 'redrun5' (challenge won), 'redrunfail'.
// Saves in localStorage 'hanoi36_redlight'.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAVE_KEY = 'hanoi36_redlight';
const DUR = [10, 3, 13];             // green, amber, red (must match 25_traffic LIGHT_CYCLE)
const ST = { green: 0, amber: 1, red: 2 };
const STOP_R = 12;                   // stop-line radius around the JUNCTION CENTRE: crossing it = entering the junction
const MID_R = 6;                     // mid-junction (centre-relative): a red-crossing only counts once reached
const SPD_MIN = 8 / 3.6;             // m/s — slower than 8 km/h is not a "run"
const SEEN_R2 = 60 * 60;             // a patrol this close watched the red run
const NEAR_R2 = 220 * 220;           // poles we track phases for
const BOARD_R2 = 110 * 110;          // nearest light this close shows its countdown board
// VIEC code48 #6c: 70.000 -> 30.000, one payout per game day (state.dayN)
const CH_GOAL = 5, CH_TIME = 180, CH_REWARD = 30000;
const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '₫';
const pick = (a) => a[(Math.random() * a.length) | 0];
// feed.post() silently drops anything over 220 chars, which would eat the whole
// Phây payoff, so clamp before building the string
const clip = (s) => (s.length > 214 ? s.slice(0, 213) + '…' : s);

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
  const S = { runs: 0, wins: 0, ach: false, achAt: 0, warned: false, payDay: -999 };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s === 'object') Object.assign(S, s); } catch { /* private */ }
  // LOI 30 #9/#10: phạt nguội is gone — old saves' queued fines are dropped, never delivered
  S.pending = [];
  delete S.fines; delete S.paid;
  if (typeof S.payDay !== 'number') S.payDay = -999;
  // VIEC code48 #6c: game-day counter (state.dayN ticks when dayT wraps at 06:00)
  const gday = () => (ctx.state && ctx.state.dayN) || 0;
  let dirty = false;
  let feedPostAt = 0;   // LOI #57: Phây post cooldown for red-run clips
  function save() { dirty = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private */ } }

  // ---- poles (same source as traffic) ----
  let N = 0, PX = null, PZ = null, CX = null, CZ = null, cur = null, t0 = null, lastRun = null;
  let near = null, nNear = 0, SIG = [];   // SIG[i] = where the heads of light i stand
  // LOI 30 #21/#25 red-run crossing state per pole: prev distance, crossing
  // heading (dirX,dirZ) and whether the crossing happened on red (pend)
  let prevD = null, dirX = null, dirZ = null, pend = null;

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
    // LOI 30 #25: the crossing scan measures from the JUNCTION CENTRE (node),
    // not the corner pole — a signal pole stands on the pavement 6-10 m out,
    // so a car running straight through the middle never came within MID_R of it
    CX = new Float32Array(N); CZ = new Float32Array(N);
    cur = new Int8Array(N).fill(-1); t0 = new Float64Array(N).fill(NaN);
    lastRun = new Float64Array(N).fill(-1e9); near = new Int32Array(N);
    prevD = new Float64Array(N).fill(NaN);
    dirX = new Float32Array(N); dirZ = new Float32Array(N);
    pend = new Uint8Array(N);
    SIG = keep.map((p) => p.sig || [{ x: p.x, z: p.z, ry: 0 }]);
    for (let i = 0; i < N; i++) {
      PX[i] = keep[i].x; PZ[i] = keep[i].z;
      CX[i] = keep[i].cx === undefined ? keep[i].x : keep[i].cx;
      CZ[i] = keep[i].cz === undefined ? keep[i].z : keep[i].cz;
    }
  }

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
    // item 5 single source: cycle lengths come from 25_traffic.js; local DUR is
    // only the no-traffic-module fallback
    const c = tr && tr.GREEN ? [tr.GREEN, tr.AMBER, tr.LIGHT_CYCLE - tr.GREEN - tr.AMBER] : DUR;
    const r = c[cur[i]] - (tr.time - t0[i]);
    return r < 0 ? 0 : r;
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

  function onRedRun(i) {
    const p = ps();
    if (ctx.police && ctx.police.heatCap === 0) {    // first job (story.js): a word of warning, no fine
      // code32 LOI: warn ONCE per save (persisted), then the story-period rule
      // (red runs are simply overlooked) — the toast no longer repeats forever.
      if (!S.warned) {
        S.warned = true; dirty = true;
        toast('Đèn đỏ kìa! Công an mà nhìn thấy là bị phạt đấy.', 'Red light! If the police see that, you get fined.', '#ffca28');
      }
      return;
    }
    S.runs++; dirty = true;
    { const c = (ctx.addons || []).find((a) => a && a.id === 'csgt'); if (c && c.redRun) c.redRun(); }   // a signposted camera, if there is one
    // a patrol car close by watched it: extra heat on top of the core's own
    // red-light bump (34_police.js already adds +0.9 for ANY red run; this is
    // the "and a cop was right there" part, through the addHeat hook).
    const cs = (ctx.addons || []).find((a) => a && a.id === 'csgt');
    const seen = copNear(p.x, p.z, SEEN_R2) || !!(cs && cs.sees(p.x, p.z));
    if (seen && ctx.police && ctx.police.addHeat) {
      ctx.police.addHeat(0.6);
      // the single judge (this addon) also feeds the police violation counter
      // so the ticket line "Vượt đèn đỏ ×N" still works — 34_police.js no
      // longer runs its own red-light judge (item 5: one source only).
      if (ctx.police.noteRed) ctx.police.noteRed();
      toast('🚓 Công an đứng ngay đấy, thấy mày vượt đèn đỏ rồi!', 'A patrol car right next to you saw the red run!', '#ff5252');
    }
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

  // LOI 30 #21/#25: a red run counts ONLY when the player's own vehicle crosses
  // the stop line (STOP_R around the junction CENTRE, pole.cx/cz) while its heading
  // sees red, above 8 km/h, not reversing — and only once it actually reaches
  // mid-junction going straight OR LEFT (a RIGHT turn, crs clearly negative, is
  // allowed on red: no count). Waiting at the line, being already inside when the
  // light turns red, walking or pushing the bike never count; NPC vehicles are
  // never scanned.
  function redRunScan(p) {
    if (p.dead || p.onFoot || !p.vehicle) {
      for (let k = 0; k < nNear; k++) { prevD[near[k]] = NaN; pend[near[k]] = 0; }
      return;
    }
    const v = p.vehicle.state;
    const spd = Math.hypot(v.vx, v.vz);
    const hx = Math.sin(v.heading), hz = Math.cos(v.heading);
    const rev = spd > 0.5 && (v.vx * hx + v.vz * hz) / spd < -0.3;   // rolling backwards
    const moving = spd > SPD_MIN && !rev;
    for (let k = 0; k < nNear; k++) {
      const i = near[k];
      // LOI 30 #25: measure from the junction CENTRE, not the corner pole
      const dx = CX[i] - p.x, dz = CZ[i] - p.z;
      const d = Math.hypot(dx, dz);
      const pd = prevD[i];
      prevD[i] = d;
      if (!(pd === pd)) { pend[i] = 0; continue; }        // first sighting: no crossing event
      // teleport/respawn cut: the distance jumped further in one frame than any
      // vehicle could travel — never a crossing event
      if (Math.abs(pd - d) > 25) { pend[i] = 0; prevD[i] = d; continue; }
      if (pd > STOP_R && d <= STOP_R) {
        // crossed the stop line this frame
        if (moving) {
          const ux = v.vx / spd, uz = v.vz / spd;
          dirX[i] = ux; dirZ[i] = uz;
          pend[i] = ctx.traffic.lightsAt(PX[i], PZ[i], 0.6, ux, uz) === 'red' ? 1 : 0;
        } else pend[i] = 0;
        continue;
      }
      if (pend[i] && d < STOP_R) {
        const ux = v.vx / spd, uz = v.vz / spd;
        const dot = ux * dirX[i] + uz * dirZ[i];
        // crs > 0 = turned LEFT since the line, crs < 0 = turned RIGHT (item 3:
        // a right turn on red is allowed, straight AND left count as violations)
        const crs = dirX[i] * uz - dirZ[i] * ux;
        // still going the way it crossed: mid-junction, red was seen — count it.
        // Straight: only once it reaches the middle (d < MID_R) — creeping over
        // the line and stopping never counts. A car clearly TURNING LEFT (crs >
        // 0.3) inside the junction counts right away: a left-turn arc can stay
        // farther than MID_R from the centre the whole way through.
        if (moving && dot > -0.2 && crs >= -0.2 && (d < MID_R || crs > 0.3)) {
          pend[i] = 0;
          if (gt - lastRun[i] >= 10) { lastRun[i] = gt; onRedRun(i); }
        }
      } else if (pend[i] && d > STOP_R + 6) pend[i] = 0;  // crossed but backed out / never reached
    }
  }

  function step(h) {
    const p = ps();
    if (!p || !N) return;
    gt += h;
    pollT -= h;
    if (pollT <= 0) { pollT = 0.1; poll(); }
    redRunScan(p);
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
    for (const q of ctx.addons || []) if (q && q.id === 'metro' && q.ride) return setHud('', '');   // on the train: no street-light chip
    if (ch.on) {
      const s = Math.max(0, Math.ceil(ch.t)), mm = (s / 60) | 0, ss = s % 60;
      const tm = mm + ':' + (ss < 10 ? '0' : '') + ss;
      // LOI #19b: no 🚦//🚓 prefix — same tofu problem as the light glyph
      return setHud(ch.phase === 'run'
        ? 'Vượt đèn đỏ ' + ch.n + '/' + CH_GOAL + ' · ' + tm
        : 'Cắt đuôi CSGT! · ' + tm, '#ff5252');
    }
    // no light colour on the screen: the player reads the real signal, as on a real street
    return setHud('', '');
  }

  // ---- countdown boards: one box under every head of the nearest junction ----
  // Each side of a box counts for the road it faces, in the colour of the lamps above
  // it: opposite sides agree, neighbouring sides show the other road's colour and number.
  // One merged mesh (1 draw); the atlas has two cells, one per road of the junction.
  const CELL_W = 64, CELL_H = 48;
  let bAt = -1, bCnt = 0;
  let board = null, bCv = null, bTex = null, bKey = '';
  function buildBoard(hs, pair) {
    const geos = [];
    for (const h of hs) {
      const ry = h.ry || 0, ax = pair.axisOf(Math.sin(ry), Math.cos(ry));
      const g = new THREE.BoxGeometry(0.54, 0.4, 0.54), uv = g.attributes.uv, nm = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) {
        if (Math.abs(nm.getY(i)) > 0.5) { uv.setXY(i, 0.01, 0.01); continue; }     // top and bottom stay dark
        uv.setXY(i, ((Math.abs(nm.getX(i)) > 0.5 ? 1 - ax : ax) + uv.getX(i)) / 2, uv.getY(i));
      }
      const gy = ctx.city && ctx.city.groundY ? ctx.city.groundY(h.x, h.z) || 0 : 0;
      g.rotateY(ry);
      g.translate(h.x, 3.78 + gy   /* above the eye line of the camera */, h.z);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (board) { ctx.scene.remove(board); board.geometry.dispose(); }
    board = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: bTex }));
    board.frustumCulled = false;
    board.name = 'light-countdown';
    ctx.scene.add(board);
  }
  const lampCol = (s) => (s === 'red' ? '#ff4a3d' : s === 'amber' ? '#ffc21f' : '#3dff86');
  function boardTick() {
    const p = ps();
    let best = -1, bd = BOARD_R2;
    if (p) for (let k = 0; k < nNear; k++) {
      const i = near[k], hs = SIG[i];
      // choose by the nearest HEAD, not the pole — standing between two
      // junctions the post behind you can be closer than the one you face
      let hd = bd;
      for (let q = 0; q < hs.length; q++) {
        const dx = hs[q].x - p.x, dz = hs[q].z - p.z, d2 = dx * dx + dz * dz;
        if (d2 < hd) hd = d2;
      }
      if (hd < bd) { bd = hd; best = i; }
    }
    const pair = best >= 0 ? ctx.traffic.lightPair(PX[best], PZ[best], 30) : null;
    if (!pair) { if (board) board.visible = false; bAt = -1; return; }
    const hs = SIG[best];
    if (best !== bAt || hs.length !== bCnt) {
      if (!bCv) {
        bCv = document.createElement('canvas'); bCv.width = CELL_W * 2; bCv.height = CELL_H;
        bTex = new THREE.CanvasTexture(bCv); bTex.colorSpace = THREE.SRGBColorSpace;
      }
      bAt = best; bCnt = hs.length; bKey = '';
      buildBoard(hs, pair);
    }
    board.visible = true;
    // one cell per road: its colour and its seconds left
    const cells = [];
    let key = '';
    for (let ax = 0; ax < 2; ax++) {
      const st = pair.st[ax] || 'red';
      const txt = String(Math.max(0, Math.ceil(pair.left[ax]))).padStart(2, '0');
      cells.push([txt, st]);
      key += txt + st;
    }
    if (key === bKey) return;
    bKey = key;
    const g = bCv.getContext('2d');
    g.font = 'bold 36px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < cells.length; k++) {
      const x0 = k * CELL_W, y0 = 0;
      g.fillStyle = '#0b0c0e'; g.fillRect(x0, y0, CELL_W, CELL_H);
      g.fillStyle = lampCol(cells[k][1]);
      g.fillText(cells[k][0], x0 + CELL_W / 2, y0 + CELL_H / 2 + 2);
    }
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

  // LOI 30 #9/#10/#26: the camera map marks are gone with the cameras.

  let started = false;
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  const api = {
    id: 'redlight',
    helpTitle: ['Vượt đèn đỏ', 'Red lights'],
    help: [
      { key: '📱', vi: 'Thử thách vượt đèn đỏ: mở app 🚦 "Vượt đèn" trên điện thoại (hoặc bấm Y)', en: 'Red-light challenge: open the 🚦 app on your phone (or press Y)' },
      { key: '—', vi: 'Đồng hồ đếm ngược trên đèn luôn cùng màu với đèn đang sáng: đỏ, vàng, xanh', en: 'The countdown always matches the lit colour: red, amber, green' },
      { key: '🏅', vi: 'Thành tựu "Đèn đỏ chỉ là gợi ý": thắng thử thách vượt đèn đỏ', en: 'Achievement "Red is just a suggestion": win the red-light challenge' },
      { key: '🚦', vi: 'Nhìn đèn quay về phía mình: đỏ thì dừng trước vạch — được rẽ phải khi đỏ; đi thẳng hay rẽ trái khi đỏ là vượt đèn đỏ', en: 'Watch the light facing you: red means stop before the line — a RIGHT turn on red is allowed; going straight or turning LEFT on red is a red-light run' },
    ],
    get achievement() { return { id: 'redrun5', vi: 'Đèn đỏ chỉ là gợi ý', en: 'Red is just a suggestion', unlocked: !!S.ach, at: S.achAt || 0 }; },
    get stats() { return { runs: S.runs, wins: S.wins, ach: S.ach, poles: N }; },
    get challenge() { return { on: ch.on, n: ch.n, t: ch.t, phase: ch.phase }; },
    get hudText() { return hudText; },
    // test/debug: learned state of light i: [pole x, pole z, state 0..2, seconds
    // left or -1, 0, junction-centre x, junction-centre z]
    light(i) { return i >= 0 && i < N ? [PX[i], PZ[i], cur[i], remaining(i), 0, CX[i], CZ[i]] : null; },
    // test-only: simulate "ran the red at pole i" without waiting for the
    // real 26 s light cycle. Normal play never calls this.
    debugRed(i) {
      if (!(i >= 0 && i < N)) return false;
      cur[i] = 2; t0[i] = (ctx.traffic && ctx.traffic.time || 0) - 5;
      onRedRun(i);
      return true;
    },
    nearList() { const a = []; for (let k = 0; k < nNear; k++) a.push(near[k]); return a; },
    // test-only: crossing-scan internals for pole i (LOI 30 #25 verification)
    dbg(i) {
      if (!(i >= 0 && i < N)) return null;
      const p = ps();
      const v = p && p.vehicle ? p.vehicle.state : null;
      return p ? { d: Math.hypot(CX[i] - p.x, CZ[i] - p.z), pd: prevD[i], pend: pend[i],
        gt: gt, lastRun: lastRun[i], cur: cur[i], nNear: nNear, spd: v ? Math.hypot(v.vx, v.vz) : -1,
        red: ctx.traffic && v && Math.hypot(v.vx, v.vz) > 0.01
          ? ctx.traffic.lightsAt(PX[i], PZ[i], 0.6, v.vx / Math.hypot(v.vx, v.vz), v.vz / Math.hypot(v.vx, v.vz)) : null }
        : null;
    },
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
      if (board) { ctx.scene.remove(board); board.geometry.dispose(); board.material.dispose(); board = null; }
      if (bTex) { bTex.dispose(); bCv = bTex = null; }
      bKey = ''; bAt = -1; bCnt = 0;
      if (hud) { hud.remove(); hud = null; }
      if (tbObs) { tbObs.disconnect(); tbObs = null; }
      window.removeEventListener('beforeunload', save);
      N = 0; nNear = 0;
    },
  };
  return api;
}
