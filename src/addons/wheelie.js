// wheelie.js — BỐC ĐẦU: pop a wheelie on a scooter/motor with / (Slash). VIEC
// code137: / eases the nose straight into a 25°..45° BALANCE ZONE where the
// bike nearly holds itself (light wobble that grows after 15 s); ↑/↓ nudge,
// ←/→ still steer, speed keeps climbing. Past the zone the lift runs away —
// flip only if you over-do it, with a red-bar warning first; dropping under
// the zone leaves ~1 s of grace before a gentle landing. Score by hold time +
// distance; crowd honks along the way, and only a real cơ động cop with line
// of sight adds heat. Best time/distance persist in localStorage
// 'hanoi36_wheelie'. Visuals are pure transform writes on the player's own
// vehicle (core resets them next step) — nothing to leak.
const SAVE_KEY = 'hanoi36_wheelie';
const CRASH_ANG = 1.05;                 // rad (~60°) — past this, you flip
// VIEC code137: a real BALANCE ZONE 25°..45° (target 35°). Inside it the bike
// self-stabilises (spring to mid + damping, only a light wobble); below it the
// nose drops back gently; above it the lift runs away, so holding throttle
// forever flips you — with a red-bar warning before the flip. Wobble grows
// slowly after 15 s so there is still something to practise, never impossible.
const LO_ANG = 0.4363, HI_ANG = 0.7854, MID_ANG = 0.6109, WARN_ANG = 0.91;
const INERT = 0.55;                     // base instability torque per rad
const ZK = 3.0, ZD = 2.6;               // zone spring / damping
const FALL_T = 0.55;                    // nose-drop accel below the zone
const OVERK = 6.0;                      // runaway lift past the zone (per rad over)
const LIFT_T = 0.6, DOWN_T = 1.5, DAMP = 1.2;
const WOB = 0.5;                        // wobble torque amplitude (grows after 15 s)
const LOW_GRACE = 1.0;                  // s to pull back up after dropping under
const MIN_SCORE_T = 2;                  // seconds needed to count a run
// 5/10/20/30 s milestones: honk + one short fun line (VIEC code137 #4)
const MILES = [
  [5, '5 giây rồi, ổn đấy!', '5 s held — nice!'],
  [10, '10 giây — dân chơi thật!', '10 s — certified street rider!'],
  [20, '20 giây — xe như biết đi luôn!', '20 s — the bike walks by itself!'],
  [30, '30 giây — huyền thoại phố cổ!', '30 s — old quarter legend!'],
];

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
  let pop = 0, lowT = 0, warned = false, msIdx = 0;   // VIEC code137: pop-in, grace, warn, milestones
  let idleT = 0, spdPrev = null;                      // idle sink (no-input descent), speed hold
  let prevX = 0, prevZ = 0;                           // last vehicle pos (real-displacement dist)
  let wantedApi = null;                                // cached wanted addon (police-sees gate)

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
    const nailsApi = (ctx.addons || []).find((a) => a && a.id === 'nails');
    if (nailsApi && nailsApi.isFlat && nailsApi.isFlat()) {
      toast('Lốp đang dính đinh, bốc đầu là lật ngay. Vá bánh đã rồi tính!',
        'Flat tyre, no wheelie. Patch it first!', '#ff8f8f');
      return;
    }
    if (ps.dead || ctx.state.paused) return;
    active = true; veh = v;
    // body = the pitch node inside group (buildVehicle: group.add(body) first)
    body = v.group && v.group.children && v.group.children[0] ? v.group.children[0] : null;
    angle = 0; angVel = 0; wobT = 0; runT = 0; dist = 0; lifted = false;
    policeNoticed = false; policeT = 0; crowdT = 0;
    // VIEC code137 #2: one key = smooth pop straight into the balance zone
    pop = 0.7; lowT = 0; warned = false; msIdx = 0; idleT = 0; spdPrev = null;
    prevX = (v.state && v.state.x) || 0; prevZ = (v.state && v.state.z) || 0;
    wantedApi = (ctx.addons || []).find((a) => a.id === 'wanted') || null;
    toast('🏍️ BỐC ĐẦU! Giữ kim trong vùng xanh: ↑ nâng lên, ↓ hạ xuống. Quá tay là lật đấy!',
      'WHEELIE! Pops into the 25–45° zone · ↑ lift · ↓ lower · past 60° you flip!', '#ffd166');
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
    pop = 0; lowT = 0; warned = false; msIdx = 0; idleT = 0; spdPrev = null;
  }

  // ---------------- balance physics (fixed step, after core vehicle physics) ----------------
  function update(h) {
    if (!active) return;
    if (ps.dead || ps.onFoot || !veh || ps.vehicle !== veh) { endRun('off'); return; }
    runT += h; wobT += h;
    const inp = ctx.input || {};
    if (inp.f || inp.brake || inp.b) idleT = 0; else idleT += h;
    if (pop > 0) {                             // one-key smooth ease into the zone
      pop -= h;
      angle += (MID_ANG - angle) * Math.min(1, 6 * h);
      angVel = 0;
    } else {
      let t = angle * INERT;                   // base instability
      if (angle >= LO_ANG && angle <= HI_ANG) {
        // balance zone: spring to mid + damping, bike nearly holds itself
        t += (MID_ANG - angle) * ZK - angVel * ZD;
        const w = Math.min(1, Math.max(0, (runT - 15) / 30));   // harder after 15 s
        t += (Math.sin(wobT * 6.3) + 0.6 * Math.sin(wobT * 11.7 + 2)) * WOB * (0.25 + w);
        // VIEC code137: touch nothing -> after 3 s the nose sinks slowly and
        // the run ends in a gentle landing (untouched runs last ~9-11 s)
        t -= Math.min(1.2, Math.max(0, idleT - 3) * 0.15);
      } else if (angle < LO_ANG) t -= FALL_T;  // below: nose drops back gently
      else t += (angle - HI_ANG) * OVERK;      // above: runaway lift -> flip
      if (inp.f) t += LIFT_T;                  // throttle nudges up (light taps)
      if (inp.brake || inp.b) t -= DOWN_T;     // brake / S pushes down
      angVel += t * h;
      angVel -= angVel * DAMP * h;
      angle += angVel * h;
    }
    if (angle > CRASH_ANG) { crash(); return; }
    if (angle > WARN_ANG && !warned) {         // red-bar warning before the flip
      warned = true;
      toast('⚠️ Sắp lật! Hạ ga ngay!', 'About to flip! Ease off now!', '#ff5f5f');
    }
    if (angle < WARN_ANG - 0.1) warned = false;
    if (angle < 0) { angle = 0; if (angVel < 0) angVel = 0; }
    // VIEC code151 #1: the core recomputes speed from vx/vz every step, so
    // only compensate the tiny rolling-drag loss by rescaling BOTH vx and vz;
    // a real drop (wall/car hit) is accepted and re-marked next step
    const stv = veh.state;
    if (stv) {
      if (inp.brake || inp.b) {
        spdPrev = null;                            // braking: real speed wins
      } else if (spdPrev == null) {
        spdPrev = stv.speed;
      } else {
        const drop = spdPrev - stv.speed;
        const allow = stv.speed * 0.25 * h + 0.05; // rolling drag is ~0.18/s
        if (drop > allow) {
          spdPrev = null;                          // hard loss: accept it
          if (drop > 2.5) { endRun('hit'); return; }
        } else if (drop > 0.001 && stv.speed > 0.01) {
          const k = spdPrev / stv.speed;           // drag only: rescale vx AND vz
          stv.vx *= k; stv.vz *= k; stv.speed = spdPrev;
        } else {
          spdPrev = stv.speed;                     // throttling up: move the mark
        }
      }
    }
    const spd = Math.abs((stv && stv.speed) || 0);
    if (angle > 0.05) lifted = true;
    if (lifted) {
      if (stv) dist += Math.hypot(stv.x - prevX, stv.z - prevZ);
    }
    if (stv) { prevX = stv.x; prevZ = stv.z; }
    if (lifted) {
      while (msIdx < MILES.length && runT >= MILES[msIdx][0]) {
        const m = MILES[msIdx++];
        if (ctx.audio && ctx.audio.honk) ctx.audio.honk();
        toast(m[1], m[2], '#8f8');
      }
      // VIEC code137 #2: under the zone there is ~1 s of grace to pull back up
      if (angle < LO_ANG && pop <= 0) {
        lowT += h;
        if (lowT > LOW_GRACE) { endRun('land'); return; }
      } else lowT = 0;
      if (angle <= 0.02 && angVel <= 0) { endRun('land'); return; }
      if (runT > 2 && spd < 0.5) { endRun('stopped'); return; }
      policeT += h;
      if (!policeNoticed && policeT > 3.5) {
        policeT = 0;
        // VIEC code137 #6: only a REAL chaser cop with line of sight counts —
        // the old 65% coin flip raised heat even with nobody around
        if (wantedApi && wantedApi.policeSees && wantedApi.policeSees(ps.x, ps.z) &&
            ctx.police && ctx.police.addHeat) {
          ctx.police.addHeat(0.7);
          policeNoticed = true;
          toast('👮 Công an thấy cậu bốc đầu rồi, đang đuổi theo kìa!',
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
  // VIEC code137 #4: same meter, but readable at a glance — big seconds, a
  // green band for the 25°..45° zone, a white needle, and a red alert state
  // when about to flip.
  let meterEl = null, mFill = null, mNeedle = null, mBig = null, mInfo = null, meterT = 0;
  function buildMeter() {
    const host = document.getElementById('ui') || document.body;
    meterEl = document.createElement('div');
    meterEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:132px;z-index:41;' +
      'pointer-events:none;width:300px;background:rgba(10,14,24,.85);border:1px solid #ffd16666;' +
      'border-radius:10px;padding:6px 10px;color:#ffe9c9;font:11px/1.4 system-ui,sans-serif;text-align:center;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:baseline;justify-content:center;gap:8px;';
    mBig = document.createElement('span');
    mBig.style.cssText = 'font:700 22px/1 system-ui,sans-serif;color:#fff;';
    mInfo = document.createElement('span');
    mInfo.style.cssText = 'color:#cfd6e4;';
    row.appendChild(mBig); row.appendChild(mInfo);
    meterEl.appendChild(row);
    const bar = document.createElement('div');
    bar.style.cssText = 'position:relative;height:12px;border-radius:6px;background:#2a3040;margin-top:4px;overflow:hidden;';
    const zone = document.createElement('div');   // green balance band 25°..45°
    zone.style.cssText = 'position:absolute;top:0;bottom:0;left:' + (LO_ANG / CRASH_ANG * 100).toFixed(1) +
      '%;width:' + ((HI_ANG - LO_ANG) / CRASH_ANG * 100).toFixed(1) + '%;background:#2e8b57;opacity:.75;';
    mFill = document.createElement('div');        // soft fill up to the needle
    mFill.style.cssText = 'position:absolute;top:0;bottom:0;left:0;width:0%;background:#7dffa8;opacity:.3;';
    mNeedle = document.createElement('div');      // the needle
    mNeedle.style.cssText = 'position:absolute;top:0;bottom:0;left:0;width:3px;background:#fff;';
    bar.appendChild(zone); bar.appendChild(mFill); bar.appendChild(mNeedle);
    meterEl.appendChild(bar);
    host.appendChild(meterEl);
  }
  function refreshMeter() {
    if (!mBig || !active) return;
    // LOI #25: custom meter DOM, no central stripper — plain text label
    mBig.textContent = fmt(runT) + 's';
    mInfo.textContent = (angle * 57.2958).toFixed(0) + '° · ' + Math.round(dist) + 'm';
    const p = Math.max(0, Math.min(100, (angle / CRASH_ANG) * 100));
    mFill.style.width = p.toFixed(1) + '%';
    mNeedle.style.left = 'calc(' + p.toFixed(1) + '% - 1px)';
    const danger = angle > WARN_ANG;
    const inZone = angle >= LO_ANG && angle <= HI_ANG;
    mFill.style.background = danger ? '#ff5f5f' : inZone ? '#7dffa8' : '#ffd166';
    meterEl.style.borderColor = danger ? '#ff5f5f' : '#ffd16666';
    meterEl.style.background = danger ? 'rgba(70,12,12,.9)' : 'rgba(10,14,24,.85)';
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
      { key: '/', vi: 'Bốc đầu — tự lên vùng thăng bằng 25–45°', en: 'Pop a wheelie — eases into the 25–45° balance zone' },
      { key: '↑', vi: 'Nâng nhẹ đầu xe (giữ mãi là lật đấy!)', en: 'Nudge the nose up (hold it too long and you flip!)' },
      { key: '↓ / Space', vi: 'Hạ đầu xe xuống', en: 'Push the nose back down' },
      { key: '← / →', vi: 'Vẫn lái được bình thường khi đang bốc đầu', en: 'Steering still works mid-wheelie' },
    ],
  };
}