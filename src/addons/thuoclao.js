// thuoclao.js — "Thuốc lào": rít điếu cày anywhere on the street (not a mission).
// Press O to light the pipe and take a hit:
//   • +60 s of bottomless stamina (sprint forever — "năng lượng thuốc lào")
//   • ~20 s of "say thuốc lào": screen sway + drunk-ish steering wobble
//   • rhythm minigame: press O again ON the beat — "rít đúng nhịp" for a bonus,
//     miss it and the player coughs (khụ khụ)
//   • 4 hits within 45 s → comic collapse (lăn đùng ra): wakes up on the nearest
//     plastic stool with a funny line. No hospital, no money lost, no death flag.
// Phây posts: first hit (tag 'thuoclao' → achievement), perfect streak, cough,
// collapse. Save: localStorage 'hanoi36_thuoclao'. Debug: ctx.thuoclao.
import { cam, tha } from './cam_do.js';
const SAVE_KEY = 'hanoi36_thuoclao';
const HIT_WINDOW = 45;        // s — rolling window for the collapse check
const COLLAPSE_HITS = 4;      // hits inside the window that trigger a collapse
const BOOST_PER_HIT = 60;     // s of stamina boost per hit (capped)
const DIZZY_PER_HIT = 20;     // s of sway/wobble per hit (capped)
const DIZZY_CAP = 26;
const RHYTHM_WINDOW = 4.4;    // s the rhythm window stays open after a hit
const BEAT = 1.1;             // s per beat
const BEATS = 4;              // beats in the window
const GOOD = 0.22;            // beat phase window that counts as "đúng nhịp"
const PERFECT_BONUS = 8;      // extra boost s for a perfect hit
const RING = COLLAPSE_HITS + 4;

export function create(ctx) {
  const { THREE } = ctx;
  const P = () => ctx.player;
  const lowfx = () => !!ctx.lowfx;

  // ---------------------------------------------------------------- state
  const S = {
    phase: 'idle',            // idle | rhythm | collapse | wakeup
    clock: 0,                 // sim seconds (advances in update only)
    boostT: 0, dizzyT: 0, pipeT: 0,
    rhythmT: 0, rhythmClock: 0, beatN: -1,
    colT: 0, wakeT: 0,
    wobPhase: 0,
    perfectStreak: 0,
    sessionHits: 0, sessionPosted: false,
  };
  const hitT = new Float64Array(RING);   // ring buffer of recent hit timestamps
  let hitHead = 0, hitN = 0;
  function pushHit(t) { hitT[hitHead] = t; hitHead = (hitHead + 1) % RING; if (hitN < RING) hitN++; }
  function clearHits() { hitN = 0; hitHead = 0; }
  function hitsInWindow(t) {
    let n = 0;
    for (let i = 0; i < hitN; i++) if (t - hitT[i] <= HIT_WINDOW) n++;
    return n;
  }

  // lifetime stats (persisted)
  const stats = { hits: 0, perfect: 0, coughs: 0, collapses: 0 };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && typeof d === 'object') for (const k in stats) if (Number.isFinite(d[k])) stats[k] = d[k];
  } catch { /* fresh */ }
  let saveDue = false;
  function save() { saveDue = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ } }

  // ---------------------------------------------------------------- audio
  // one-shot voices on the game's shared AudioContext graph (respects N mute)
  let ac = null, bus = null;
  function audioInit() {
    const A = ctx.audio;
    if (!A || !A.context || !A.master) return false;
    ac = A.context;
    bus = ac.createGain(); bus.gain.value = 0.55; bus.connect(A.master);
    return true;
  }
  const now = () => (ac ? ac.currentTime : 0);
  function blip(f0, f1, dur, type, vol, when) {
    if (!ac) return;
    const t = when != null ? when : now();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol != null ? vol : 0.2, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function sndBubble() { blip(190, 95, 0.12, 'sine', 0.3); blip(150, 75, 0.14, 'sine', 0.26, now() + 0.13); blip(210, 105, 0.1, 'sine', 0.2, now() + 0.27); }
  function sndTick() { blip(1150, 1150, 0.045, 'square', 0.07); }
  function sndPerfect() { blip(660, 660, 0.09, 'triangle', 0.2); blip(990, 990, 0.13, 'triangle', 0.2, now() + 0.1); }
  function sndCough() { blip(320, 90, 0.11, 'sawtooth', 0.22); blip(270, 70, 0.15, 'sawtooth', 0.28, now() + 0.15); }
  function sndCollapse() { const t = now(); blip(520, 500, 0.12, 'triangle', 0.22, t); blip(400, 380, 0.12, 'triangle', 0.22, t + 0.13); blip(300, 120, 0.3, 'sawtooth', 0.18, t + 0.26); }

  // ---------------------------------------------------------------- props
  const root = new THREE.Group();
  root.name = 'thuoc-lao';
  ctx.scene.add(root);

  // the điếu cày: bamboo shaft + tobacco bowl + glowing ember, held in hand
  const shaftMat = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
  const bowlMat = new THREE.MeshLambertMaterial({ color: 0x5d4022 });
  const emberMat = new THREE.MeshLambertMaterial({ color: 0x331100, emissive: 0xff5a1f, emissiveIntensity: 1.4 });
  const shaftGeo = new THREE.CylinderGeometry(0.018, 0.026, 0.5, 6);
  const bowlGeo = new THREE.CylinderGeometry(0.04, 0.03, 0.07, 8);
  const emberGeo = new THREE.SphereGeometry(0.03, 8, 6);
  const pipeG = new THREE.Group();
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.rotation.x = Math.PI / 2.6;
  const bowl = new THREE.Mesh(bowlGeo, bowlMat);
  bowl.position.set(0, 0.24, -0.1);
  const ember = new THREE.Mesh(emberGeo, emberMat);
  ember.position.set(0, 0.28, -0.11);
  pipeG.add(shaft, bowl, ember);
  pipeG.position.set(0.26, 1.02, 0.24);
  pipeG.rotation.set(0.5, 0.3, 0.2);
  pipeG.visible = false;
  if (ctx.player && ctx.player.group) ctx.player.group.add(pipeG);
  let pipeHeld = false;                            // cam_do holds the pipe while smoking

  // smoke puffs: tiny rising spheres from a pre-allocated pool (no per-frame allocs)
  const SMOKE_N = lowfx() ? 3 : 6;
  const smokeGeo = new THREE.SphereGeometry(0.05, 6, 5);
  const smoke = [];
  for (let i = 0; i < SMOKE_N; i++) {
    const m = new THREE.MeshLambertMaterial({ color: 0xdddddd, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(smokeGeo, m);
    mesh.visible = false;
    root.add(mesh);
    smoke.push({ mesh, mat: m, t: 0, life: 0, dx: 0, dz: 0 });
  }
  let smokeHead = 0;
  function puffSmoke(x, z) {
    const n = lowfx() ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const p = smoke[smokeHead];
      smokeHead = (smokeHead + 1) % SMOKE_N;
      p.t = 0; p.life = 1.4 + Math.random() * 0.5;
      p.dx = (Math.random() - 0.5) * 0.25; p.dz = (Math.random() - 0.5) * 0.25;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.2, 1.35 + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.2);
      p.mesh.scale.setScalar(0.7 + Math.random() * 0.6);
      p.mesh.visible = true;
      p.mat.opacity = 0.5;
    }
  }

  // ---------------------------------------------------------------- phây posts
  function post(vi, en, tag) {
    if (ctx.feed && typeof ctx.feed.post === 'function') {
      try { ctx.feed.post(vi, en, tag); } catch { /* feed off */ }
    }
  }
  function toast(vi, en, col) {
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col || '#ffd54a');
  }

  // ---------------------------------------------------------------- hit logic
  function takeHit() {
    const st = P() && P().state;
    if (!st || st.dead) return false;
    stats.hits++; S.sessionHits++; saveDue = true;
    pushHit(S.clock);
    S.boostT = Math.min(BOOST_PER_HIT, S.boostT + BOOST_PER_HIT);
    S.dizzyT = Math.min(DIZZY_CAP, S.dizzyT + DIZZY_PER_HIT);
    S.pipeT = 2.6;
    pipeG.visible = true;
    puffSmoke(st.x, st.z);
    sndBubble();
    if (stats.hits === 1) {
      post('🪈 Vừa rít hơi thuốc lào đầu tiên ngoài phố — mắt lim dim, chân nhẹ bẫng, cả người nhẹ hều như bay lên mái nhà 💨',
        'First hit of the thuoc lao pipe on the street — eyes all dreamy, feet floating, light as a kite on the rooftops 💨', 'thuoclao');
    }
    if (hitsInWindow(S.clock) >= COLLAPSE_HITS) { startCollapse(); return true; }
    // open the rhythm window: press O on the beat
    S.phase = 'rhythm';
    S.rhythmT = RHYTHM_WINDOW; S.rhythmClock = 0; S.beatN = -1;
    toast('✳ Nhấn O theo nhịp — rít đúng nhịp nào!', 'Press O on the beat — hit it right!', '#9be7a5');
    return true;
  }

  function judgeRhythm() {
    const st = P() && P().state;
    const phase = (S.rhythmClock % BEAT) / BEAT;
    const on = Math.abs(phase - 0.5) <= GOOD;
    S.rhythmT = 0; S.phase = 'idle';
    if (on) {
      stats.perfect++; S.perfectStreak++; saveDue = true;
      S.boostT = Math.min(BOOST_PER_HIT, S.boostT + PERFECT_BONUS);
      sndPerfect();
      toast('✓ Rít đúng nhịp! Phê! Chạy không biết mệt thêm ' + PERFECT_BONUS + ' giây', 'On the beat! Sweet — +' + PERFECT_BONUS + 's stamina', '#9be7a5');
      if (S.perfectStreak === 3) {
        post('🎯 Anh này rít điếu cày đúng nhịp 3 hơi liên tiếp, cả quán bia hơi vỗ tay theo nhịp 🪈✨',
          'This guy hit the pipe exactly on the beat 3 times in a row — the whole beer stall clapped along 🪈✨', 'laoperfect');
      }
    } else {
      stats.coughs++; S.perfectStreak = 0; saveDue = true;
      if (st) st.stamina = Math.max(0, (st.stamina || 0) - 12);
      sndCough();
      toast('Khụ khụ khụ… rít sai nhịp, sặc thuốc lào rồi!', 'Cough cough… missed the beat, tobacco to the lungs!', '#ff9d6b');
      if (stats.coughs === 3) {
        post('😅 Rít thuốc lào sai nhịp, ho sặc sụa làm cả phố quay ra nhìn. Khó phết các bác ạ',
          'Missed the beat, coughed so hard the whole street turned to look. Rhythm is hard, folks', 'laocough');
      }
    }
    return true;
  }

  // nearest plastic stool (ghế nhựa) to wake up on — Hanoi sidewalk classic
  function nearestStool(x, z) {
    const spots = (ctx.city && ctx.city.pois && ctx.city.pois.stoolSpots) || [];
    let best = null, bd = Infinity;
    for (const s of spots) {
      const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function startCollapse() {
    const pl = P(), st = pl && pl.state;
    if (!st) return;
    S.phase = 'collapse'; S.colT = 3.0;
    S.rhythmT = 0; S.pipeT = 0; pipeG.visible = false;
    if (st.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch { /* already off */ } }
    st.speed = 0; st.vx = 0; st.vz = 0;
    sndCollapse();
    toast('🌀 Say thuốc lào quá… anh lăn đùng ra đường giữa dòng xe!', 'Too much thuoc lao… he rolls out right in the middle of traffic!', '#ff6b6b');
  }

  function wakeUp() {
    const pl = P(), st = pl && pl.state;
    S.phase = 'wakeup'; S.wakeT = 2.2;
    stats.collapses++; saveDue = true;
    clearHits();
    S.boostT = 0; S.dizzyT = 0; S.perfectStreak = 0;
    if (st) { st.speed = 0; st.vx = 0; st.vz = 0; st.stamina = Math.max(st.stamina || 0, 40); }
    if (st && pl.teleport) {
      const s = nearestStool(st.x, st.z);
      if (s) { try { pl.teleport(s.x + 0.4, s.z + 0.6, st.heading); } catch { /* keep place */ } }
    }
    toast('🪑 Tỉnh dậy trên chiếc ghế nhựa bên đường, chủ quán cười: "Điếu cày chứ có phải ống hút trà sữa đâu mà rít dữ thế bố?"',
      'Wakes up on a plastic stool by the road; the stall owner grins: "You smoke that pipe like it\'s a jet engine, dad?"', '#ffd54a');
    post('🌀 Có bạn rít 4 hơi thuốc lào liên tiếp rồi lăn đùng ra ghế nhựa ven đường, dậy rồi vẫn cười :))) Cả nhà ơi tuyệt đối đừng thử theo 🪈😂',
      'A guy hit the thuoc lao pipe 4 times, rolled out flat onto a sidewalk plastic stool, woke up still laughing :=))) Everybody, do NOT try this at home 🪈😂', 'laocollapse');
  }

  // ---------------------------------------------------------------- hooks
  let saveT = 0;

  function update(h) {
    if (!ctx.state.started) return;
    const pl = P(); if (!pl) return;
    const st = pl.state;
    S.clock += h;
    if (S.boostT > 0) {
      S.boostT -= h;
      // runs AFTER player.update in the step order → sprint never tires
      st.stamina = 100; st.staminaLock = false;
      if (S.boostT <= 0) { S.boostT = 0; toast('Hết "phê" thuốc lào rồi — chạy lại biết mệt như thường 🔁', 'Thuoc lao boost over — stamina back to normal', '#cfd8dc'); }
    }
    if (S.dizzyT > 0) {
      S.dizzyT -= h;
      S.wobPhase += h * 3.7;
      const k = Math.min(1, S.dizzyT / 6);
      const wob = Math.sin(S.wobPhase) * 0.85 * k * h;
      if (!st.dead) {
        st.heading += wob;
        if (st.vehicle && st.vehicle.state) st.vehicle.state.heading += wob * 0.8;
      }
      if (S.dizzyT <= 0) { S.dizzyT = 0; S.wobPhase = 0; }
    }
    if (S.pipeT > 0) {
      S.pipeT -= h;
      if (S.pipeT <= 0) { S.pipeT = 0; pipeG.visible = false; }
    }
    const pfoot = ctx.player && ctx.player.state && ctx.player.state.onFoot;
    if (pipeG.visible && pfoot && !pipeHeld) pipeHeld = !!cam(ctx.player, pipeG, { tay: 'P', diem: [0, 0, 0] });
    else if ((!pipeG.visible || !pfoot) && pipeHeld) { tha(pipeG); pipeHeld = false; }
    if (S.phase === 'rhythm') {
      S.rhythmT -= h; S.rhythmClock += h;
      const b = Math.floor(S.rhythmClock / BEAT);
      if (b !== S.beatN) { S.beatN = b; if (b < BEATS) sndTick(); }
      if (S.rhythmT <= 0) { S.rhythmT = 0; S.phase = 'idle'; S.perfectStreak = 0; }
    } else if (S.phase === 'collapse') {
      S.colT -= h;
      st.speed = 0; st.vx = 0; st.vz = 0;
      if (!st.dead) st.heading += 5 * h;      // comic roll-on-the-ground spin
      if (S.colT <= 0) wakeUp();
    } else if (S.phase === 'wakeup') {
      S.wakeT -= h;
      if (S.wakeT <= 0) S.phase = 'idle';
    }
    if (!S.sessionPosted && S.sessionHits >= 6) {
      S.sessionPosted = true;
      post('🪈 Rít liền 6 hơi thuốc lào, hàng xóm hỏi: "Nhà bác đốt rơm à?" — đến cái điếu cày cũng xin nghỉ phép',
        'Six-hit thuoc lao session: neighbours comment "Dad smuggled the premium stuff?" — the kids stay silent, the pipe takes a holiday', 'laosession');
    }
  }

  function frame(dt) {
    for (let i = 0; i < SMOKE_N; i++) {
      const p = smoke[i];
      if (!p.mesh.visible) continue;
      p.t += dt;
      if (p.t >= p.life) { p.mesh.visible = false; p.mat.opacity = 0; continue; }
      p.mesh.position.y += 0.55 * dt;
      p.mesh.position.x += p.dx * dt;
      p.mesh.position.z += p.dz * dt;
      p.mat.opacity = 0.5 * (1 - p.t / p.life);
      p.mesh.scale.multiplyScalar(1 + 0.4 * dt);
    }
    // screen sway while dizzy — camera.update already ran this frame, so this
    // offset applies to this render only and never accumulates
    if (S.dizzyT > 0 && ctx.camera) {
      const k = Math.min(1, S.dizzyT / 6) * (lowfx() ? 0.5 : 1);
      const c = ctx.camera;
      c.position.x += Math.sin(S.clock * 2.1) * 0.055 * k;
      c.position.y += Math.sin(S.clock * 3.3 + 1.7) * 0.035 * k;
      c.position.z += Math.cos(S.clock * 1.7) * 0.045 * k;
    }
    if (pipeG.visible) {
      emberMat.emissiveIntensity = S.phase === 'rhythm'
        ? 1.6 + Math.sin((S.rhythmClock / BEAT) * Math.PI * 2) * 0.8
        : 1.2 + Math.sin(S.clock * 6) * 0.3;
      ember.scale.setScalar(S.phase === 'rhythm' ? 1.3 : 1);
    }
    if (saveDue) { saveT += dt; if (saveT > 2) { saveT = 0; save(); } }
  }

  function key(e) {
    if (e.repeat || e.code !== 'KeyO') return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) return false;
    const st = P() && P().state;
    if (!st || st.dead) return false;
    if (S.phase === 'collapse' || S.phase === 'wakeup') return true;   // busy rolling / waking
    if (S.phase === 'rhythm' && S.rhythmT > 0) return judgeRhythm();
    if (S.phase === 'idle') return takeHit();
    return false;
  }

  // ---------------------------------------------------------------- api
  const api = {
    id: 'thuoclao',
    helpTitle: ['Thuốc lào 🪈', 'Thuoc lao pipe'],
    help: [
      { key: 'O', vi: 'Rít điếu cày: 60 giây chạy không mệt, nhưng 20 giây say — màn hình quay, lái xe loạng choạng', en: 'Hit the pipe: +60s bottomless stamina, 20s of sway and wobbly steering' },
      { key: 'SPACE', vi: 'Rít xong một hơi thì có hơn 4 giây để bấm SPACE cho đúng nhịp, sai nhịp là ho sặc sụa', en: 'Within 4.4s of a hit: press SPACE on the beat — miss it and you cough' },
      { key: '—', vi: 'Rít 4 hơi trong 45 giây: lăn đùng ra, tỉnh dậy trên ghế nhựa — không vào viện, không mất tiền', en: '4 hits in 45s: roll out, wake up on a plastic stool — no hospital, no money lost' },
    ],
    start() { audioInit(); },
    key, update, frame,
    get phase() { return S.phase; },
    get boostT() { return S.boostT; },
    get dizzyT() { return S.dizzyT; },
    stats() { return { hits: stats.hits, perfect: stats.perfect, coughs: stats.coughs, collapses: stats.collapses }; },
    debugHit() { return takeHit(); },
    debugCollapse() { startCollapse(); return true; },
    root,
  };
  ctx.thuoclao = api;
  return api;
}