// wheelie.js — BỐC ĐẦU: pop a wheelie on a scooter/motor with / (Slash). Balance
// minigame: W throttle lifts the nose, S/Space pushes it down, A/D correct;
// past ~60° you flip over (crash: -HP, speed halved, funny Phây post). Score
// by hold time + distance; crowd honks and cheers along the way, and if a
// cơ động cop spots the show it adds heat -> a chaser spawns. Best time/distance
// persist in localStorage 'hanoi36_wheelie'. Visuals are pure transform writes
// on the player's own vehicle (core resets them next step) — nothing to leak.
const SAVE_KEY = 'hanoi36_wheelie';
const CRASH_ANG = 1.05;                 // rad (~60°) — past this, you flip
const REST_TORQUE = 1.2, SELF_BIAS = -0.3;
const LIFT_T = 2.6, DOWN_T = 4.2, CORR_T = 1.0, DAMP = 1.7;
const MIN_SCORE_T = 2;                  // seconds needed to count a run

const POST_OK = [
  ['🏍️ Có cậu bốc đầu {t} giây, dài {d}m ngay giữa phố. Bình luận: "Mua xe hai bánh mà đi có một, phí lốp" / "Cơ động đang tới đấy cậu ơi" / "Có ai báo mẹ nó chưa?"',
    'A wheelie of {t}s over {d}m downtown. Comments: "certified street flyer" / "the traffic cops are on the way" / "did you call the whole family to watch?"'],
  ['Bốc đầu {t} giây, xa {d}m! Bình luận: "không có khiếu là úp xe đấy" / "bánh trước mua về để ngắm à?"',
    'A {t}s / {d}m wheelie! Netizens: "wheelies need talent, otherwise you flip" / "is that bike even registered?"'],
];
const POST_CRASH = [
  ['Bốc đầu quá {t} giây nên úp xe. Bình luận: "người ổn không? Xe thì không" / "10 điểm gan, 0 điểm kỹ thuật"',
    'Flipped over after a {t}s wheelie. Comments: "helmets exist, use them" / "u ok? the bike though" / "10/10 courage, 0/10 technique"'],
  ['Bốc đầu được {t} giây, tới giây thứ {t2} thì úp. Bình luận: "tham quá, xe bay trước người" / "hôm khác tập lại em nhé"',
    'Wheelied {t}s then flipped instantly. Netizens: "greed is a virtue until it is not" / "practice another day, champ"'],
];

const fmt = (n, d) => n.toFixed(d == null ? 1 : d);

export function create(ctx) {
  const { THREE } = ctx;
  const player = ctx.player;
  if (!player) return null;
  const ps = player.state;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  function feedPost(vi, en, tag) {
    if (ctx.feed && ctx.feed.post) { try { ctx.feed.post(vi, en, tag); } catch { /* rate limit */ } }
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];

  // ---------------- persistence ----------------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { saved = null; }
  const st = {
    bestT: (saved && +saved.bestT) || 0, bestD: (saved && +saved.bestD) || 0,
    runs: (saved && saved.runs) | 0, crashes: (saved && saved.crashes) | 0,
  };
  let dirty = false;
  function save() {
    dirty = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch { /* private */ }
  }
  window.addEventListener('visibilitychange', () => { if (ctx.state.started && dirty) save(); });
  window.addEventListener('pagehide', () => { if (dirty) save(); });

  // ---------------- run state ----------------
  let active = false, veh = null, body = null;
  let angle = 0, angVel = 0, wobT = 0, runT = 0, dist = 0, lifted = false;
  let policeNoticed = false, policeT = 0, crowdT = 0;

  const rideType = () => {
    const v = !ps.onFoot && ps.vehicle ? ps.vehicle : null;
    return v && (v.type === 'scooter' || v.type === 'motor') ? v : null;
  };

  function startRun() {
    const v = rideType();
    if (!v) {
      toast('Bốc đầu chỉ chơi với xe máy hoặc mô tô — ô tô mà bốc đầu thì... thôi bỏ đi 😅',
        'Wheelies are for scooters and motorbikes only — in a car, just... no', '#ff9d5c');
      return;
    }
    if (ps.dead || ctx.state.paused) return;
    active = true; veh = v;
    // body = the pitch node inside group (buildVehicle: group.add(body) first)
    body = v.group && v.group.children && v.group.children[0] ? v.group.children[0] : null;
    angle = 0; angVel = 0.3; wobT = 0; runT = 0; dist = 0; lifted = false;
    policeNoticed = false; policeT = 0; crowdT = 0;
    toast('🏍️ BỐC ĐẦU! Giữ ↑ nâng đầu xe · ↓/Space hạ xuống · ← → giữ thăng bằng — quá 60° là lật!',
      'WHEELIE! ↑ throttle up · ↓/Space down · ← → balance — past 60° you flip!', '#ffd166');
    meter(true);
  }

  function crash() {
    const stv = veh && veh.state ? veh.state : null;
    const dmg = ps.helmet ? 9 : 15;
    ps.health = Math.max(1, (ps.health == null ? 100 : ps.health) - dmg);
    if (stv) { stv.vx *= 0.35; stv.vz *= 0.35; stv.speed *= 0.35; }
    if (ctx.audio && ctx.audio.impact) ctx.audio.impact();
    toast('💥 Bốc đầu quá tay — úp xe ngay giữa đường! (đội mũ thì đau nhẹ hơn)',
      'Flipped it! Ouch (helmet helps)', '#ff5f5f');
    endRun('crash');
  }

  function endRun(kind) {
    if (!active) return;
    active = false;
    const t = runT, d = dist;
    st.runs++;
    if (kind === 'crash') st.crashes++;
    let good = false;
    if (t >= MIN_SCORE_T) {
      good = true;
      if (t > st.bestT) st.bestT = t;
      if (d > st.bestD) st.bestD = d;
      if (ach && ach.setCounter) ach.setCounter('wheelie5s', st.bestT);
    }
    dirty = true;
    meter(false);
    if (good) {
      const c = pick(POST_OK);
      toast(`🏍️ BỐC ĐẦU ${fmt(t)}s · ${Math.round(d)}m — kỷ lục ${fmt(st.bestT)}s / ${Math.round(st.bestD)}m`,
        `Wheelie ${fmt(t)}s over ${Math.round(d)}m — record ${fmt(st.bestT)}s / ${Math.round(st.bestD)}m`, '#8f8');
      feedPost(c[0].replace('{t}', fmt(t)).replace('{d}', String(Math.round(d))),
        c[1].replace('{t}', fmt(t)).replace('{d}', String(Math.round(d))), 'wheelie');
    } else if (kind === 'crash') {
      const c = pick(POST_CRASH);
      feedPost(c[0].replace('{t}', fmt(t)).replace('{t2}', fmt(Math.max(0.1, t))),
        c[1].replace('{t}', fmt(t)), 'wheelie');
    }
    if (dirty) save();
    veh = null; body = null; angle = 0; angVel = 0; lifted = false;
  }

  // ---------------- balance physics (fixed step, after core vehicle physics) ----------------
  function update(h) {
    if (!active) return;
    if (ps.dead || ps.onFoot || !veh || ps.vehicle !== veh) { endRun('off'); return; }
    runT += h; wobT += h;
    const inp = ctx.input || {};
    angVel += (angle * REST_TORQUE + SELF_BIAS) * h;      // inverted pendulum
    if (inp.f) angVel += LIFT_T * h;                       // throttle lifts
    if (inp.brake || inp.b) angVel -= DOWN_T * h;          // brake / S pushes down
    if (inp.left) angVel += CORR_T * h;                    // A/D lean corrections
    if (inp.right) angVel -= CORR_T * h;
    angVel -= angVel * DAMP * h;
    angle += angVel * h;
    if (angle > CRASH_ANG) { crash(); return; }
    if (angle < 0) { angle = 0; if (angVel < 0) angVel = 0; }
    const spd = Math.abs((veh.state && veh.state.speed) || 0);
    if (angle > 0.05) lifted = true;
    if (lifted) {
      dist += spd * h;
      if (angle <= 0.02 && angVel <= 0) { endRun('land'); return; }
      if (runT > 2 && spd < 0.8) { endRun('stopped'); return; }
      policeT += h;
      if (!policeNoticed && policeT > 3.5) {
        policeT = 0;
        if (Math.random() < 0.65 && ctx.police && ctx.police.addHeat) {
          ctx.police.addHeat(0.7);
          policeNoticed = true;
          toast('👮 Cơ động thấy cậu bốc đầu từ sáng — cả đội đuổi theo kìa!',
            'A traffic cop clocked your wheelie — chase incoming!', '#ff5f5f');
          if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('wheelie', 'Bốc đầu giữa phố — bị cơ động giao thông bắt gặp', 'Wheelie spotted by a traffic cop');
        }
      }
      crowdT += h;
      if (crowdT > 3) {
        crowdT = 0;
        if (ctx.traffic && ctx.traffic.honkAt) ctx.traffic.honkAt(ps.x, ps.z, 26);
      }
    }
    applyVisual();
  }

  // core rewrites body.rotation.x = st.pitch every step; subtract our angle
  // (nose-up = negative) and lift the body so the tail stays on the ground.
  // The rider mesh is NOT a child of the bike: 30_player.js:1751-1772 writes
  // its pose from the body's world matrix BEFORE this addon runs (addons go
  // after player.update, main.js:822/838). So after tilting the body we must
  // carry the rider along with the SAME rigid delta. The old code wrote
  // player.group.rotation.x here — while mounted the group is quaternion-
  // driven and its Euler is stale (sync suppressed), so the -= accumulated
  // every step and re-derived the quaternion from stale values -> the rider
  // spun round its own origin instead of riding the bike (user 2026-12-27).
  const _mOld = new THREE.Matrix4(), _mNew = new THREE.Matrix4(), _mDelta = new THREE.Matrix4();
  const _qBike = new THREE.Quaternion(), _qLean = new THREE.Quaternion();
  const _axX = new THREE.Vector3(1, 0, 0);
  function applyVisual() {
    if (!body || !veh) return;
    const a = angle + Math.sin(wobT * 9.7) * angle * 0.045;   // wobble is display-only
    _mOld.copy(body.matrixWorld);
    body.rotation.x -= a;
    const hz = (veh.dims && veh.dims.hz) || 0.9;
    body.position.y += Math.sin(a) * hz * 0.9;
    body.updateWorldMatrix(true, false);
    const g = player.group;
    if (!g) return;
    _mDelta.multiplyMatrices(_mNew.copy(body.matrixWorld), _mOld.invert());
    g.position.applyMatrix4(_mDelta);                          // seat rides the tilt+lift
    _qBike.setFromRotationMatrix(_mNew);
    g.quaternion.copy(_qBike);
    g.quaternion.multiply(_qLean.setFromAxisAngle(_axX, angle * 0.35));  // rider leans forward over the bars, stays upright
  }

  // ---------------- balance meter (DOM, 10Hz) ----------------
  let meterEl = null, mFill = null, mTxt = null, meterT = 0;
  function buildMeter() {
    const host = document.getElementById('ui') || document.body;
    meterEl = document.createElement('div');
    meterEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:132px;z-index:41;' +
      'pointer-events:none;width:250px;background:rgba(10,14,24,.82);border:1px solid #ffd16666;' +
      'border-radius:10px;padding:6px 10px;color:#ffe9c9;font:11px/1.4 system-ui,sans-serif;text-align:center;';
    mTxt = document.createElement('div');
    const bar = document.createElement('div');
    bar.style.cssText = 'height:7px;border-radius:4px;background:#2a3040;margin-top:4px;overflow:hidden;';
    mFill = document.createElement('div');
    mFill.style.cssText = 'height:100%;width:0%;background:#7dffa8;';
    bar.appendChild(mFill);
    meterEl.appendChild(mTxt); meterEl.appendChild(bar);
    host.appendChild(meterEl);
  }
  function refreshMeter() {
    if (!mTxt || !active) return;
    // LOI #25: custom meter DOM, no central stripper — plain text label
    mTxt.textContent = `BỐC ĐẦU ${fmt(runT)}s · ${Math.round(dist)}m · ${(angle * 57.2958).toFixed(0)}°`;
    const p = Math.min(100, (angle / CRASH_ANG) * 100);
    mFill.style.width = p.toFixed(0) + '%';
    mFill.style.background = p > 76 ? '#ff5f5f' : p > 48 ? '#ffd166' : '#7dffa8';
  }
  function meter(show) {
    if (show) { if (!meterEl) buildMeter(); meterEl.style.display = 'block'; refreshMeter(); }
    else if (meterEl) meterEl.style.display = 'none';
  }
  function frame(dt) {
    meterT += dt;
    if (meterT > 0.1) { meterT = 0; refreshMeter(); }
  }

  // ---------------- key + lifecycle ----------------
  let ach = null;
  function key(e) {
    if (!e || e.code !== 'Slash' || e.repeat) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if ((ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen)) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return false;
    if (active) endRun('key'); else startRun();
    return true;
  }
  function start() {
    ach = (ctx.addons || []).find((a) => a.id === 'achieve') || null;
    if (ach && ach.register) ach.register({
      id: 'wheelie5s', icon: '🏍️', vi: 'Bốc đầu vô tư', en: 'Carefree wheelier',
      hvi: 'Giữ một cú bốc đầu liên tục 5 giây', hen: 'Hold a single wheelie for 5 seconds',
      c: 'wheelieBest', goal: 5,
    });
  }

  // debug/test API
  ctx.wheelie = {
    get active() { return active; },
    get angle() { return angle; },
    get angVel() { return angVel; },
    get runT() { return runT; },
    get dist() { return dist; },
    get lifted() { return lifted; },
    get stats() { return { bestT: st.bestT, bestD: st.bestD, runs: st.runs, crashes: st.crashes }; },
    start() { startRun(); },
    cancel() { endRun('key'); },
    debugSetAngle(a) { if (active) { angle = a; angVel = 0; } },
    debugCrash() { if (active) crash(); },
  };

  return {
    id: 'wheelie',
    key, start, update, frame,
    helpTitle: '🏍️ BỐC ĐẦU (WHEELIE)',
    help: [
      { key: '/', vi: 'Bốc đầu / hạ xuống (cần xe máy hoặc mô tô)', en: 'Pop a wheelie / land it (scooter or motorbike)' },
      { key: '↑', vi: 'Ga — đầu xe ngóc lên cao dần', en: 'Throttle — the nose climbs higher' },
      { key: '↓ / Space', vi: 'Phanh — ép đầu xe xuống', en: 'Brake — push the nose back down' },
      { key: '← / →', vi: 'Nghiêng trái / phải để giữ thăng bằng, quá 60° là lật', en: 'Lean to balance before you flip at 60°' },
    ],
  };
}