// danfolk_dacau.js — Đá cầu on the sidewalk around Hồ Gươm: a circle of
// 3-4 kids keeps a shuttlecock up; the player joins the circle.
//   • the shuttle comes down left, right or straight ahead: step to the ring
//     with ArrowLeft/Right, then press Space as it drops to foot level
//   • GOAL keeps in a row = one of the gang
//   • every kick really swings the player's leg (bone animation)
//   • streak of keeps is counted; the best record is remembered (localStorage)
//   • a miss drops the shuttle; the kids pick it up and serve again
// Keys: ArrowLeft/Right = step, Space = kick, B/Esc = quit the circle. No WASD, no map marker.
// Scene builds when the player is <120 m away, tears down beyond; the kids
// play 6:00-21:00 and rest in the rain.
// Save: localStorage 'hanoi36_danfolk_dacau'. Debug: ctx.danfolkDacau.
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_danfolk_dacau';
const SHORE_A = 4.65;        // angle on the lake ring — north shore sidewalk
const SHORE_M = 1.12;        // radius factor: sidewalk ring, clear of story spots
const BUILD_R = 120;         // m — build the scene when the player is closer
const SPEC_R = 6.5;          // m — "B: đá cầu" hint radius
const CIRCLE_R = 2.3;        // m — NPC circle radius around the spot
const GOAL = 10;             // keeps in a row
const STEP_MAX = 1.5, STEP_V = 3.4, REACH = 0.6;   // m, m/s, m: how far Minh steps and how near he must stand
const KICK_D = 0.4;          // s — leg-swing animation length
const WIN_LO = 0.3, WIN_HI = 1.55, WIN_D = 1.7;   // kick window: shuttle y & dist

export function create(ctx) {
  const { THREE } = ctx;
  const st = () => ctx.player.state;

  // ---------------------------------------------------------------- state
  const S = {
    phase: 'idle',           // idle | fly | npchold | drop | rest
    active: false,
    streak: 0, prevBest: 0,
    built: false, spot: null,
    npcs: [],                // {group, char, hopT, base:[x,z]}
    fly: null,               // {p0,p1,t,T,h,onEnd,npc}
    pos: new THREE.Vector3(),
    dropT: 0, restT: 0, npcT: 0,
    kickT: 0, lastNpc: -1,
    foot: new THREE.Vector3(),        // where the shuttle will come down
    home: null, side: null, off: 0, aim: 0, won: false, lock: 0,
    tipDone: false,
  };
  const stats = { best: 0, rounds: 0, keeps: 0 };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && typeof d === 'object') for (const k in stats) if (Number.isFinite(d[k])) stats[k] = d[k];
  } catch { /* fresh */ }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ } }

  // ---------------------------------------------------------------- audio
  let ac = null, bus = null;
  function audioInit() {
    const A = ctx.audio;
    if (!A || !A.context || !A.master) return false;
    ac = A.context;
    bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(A.master);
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
  function sndKick() { blip(340, 160, 0.09, 'square', 0.16); }               // da!
  function sndPop() { blip(900, 500, 0.06, 'triangle', 0.12); }               // NPC receive
  function sndThud() { blip(160, 90, 0.12, 'sine', 0.14); }                   // drop
  function sndNope() { blip(240, 150, 0.14, 'sawtooth', 0.09); }
  function sndStreak() { const t = now(); blip(700, 700, 0.09, 'triangle', 0.15, t); blip(1050, 1050, 0.12, 'triangle', 0.15, t + 0.09); }
  function sndRecord() { const t = now(); [660, 880, 1100, 1320].forEach((f, i) => blip(f, f, 0.12, 'triangle', 0.15, t + i * 0.1)); }
  function sndBye() { blip(500, 300, 0.15, 'triangle', 0.1); }

  function toast(vi, en, col) {
    if (ctx.hud && ctx.hud.toast) { try { ctx.hud.toast(vi, en, col || '#ffd54a'); } catch { /* hud off */ } }
  }

  // ---------------------------------------------------------------- ground/spot
  function groundOK(x, z) {
    const c = ctx.city;
    if (!c) return false;
    if (c.waterAt && c.waterAt(x, z, 0)) return false;
    if (c.groundY && Math.abs(c.groundY(x, z) || 0) > 0.6) return false;   // no bridge decks
    return true;
  }
  function findSpot() {
    const L = (ctx.city && ctx.city.pois && ctx.city.pois.lake) || { x: 0, z: 0, rx: 250, rz: 210 };
    for (let k = 0; k < 30; k++) {
      const a = SHORE_A + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.12 : 0);
      const x = L.x + Math.cos(a) * L.rx * SHORE_M;
      const z = L.z + Math.sin(a) * L.rz * SHORE_M;
      if (groundOK(x, z)) return { x, z };
    }
    return null;
  }
  S.spot = findSpot();
  const hour = () => (6 + ((ctx.state && ctx.state.dayT) || 0) * 24) % 24;
  const openNow = () => hour() >= 6 && hour() < 21;
  const raining = () => !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
  function chased() {
    const p = st();
    if (!p || (p.heat || 0) <= 0) return false;
    const ch = ctx.police && ctx.police._chasers;
    for (const c of ch || []) {
      if (c.mode === 'out') continue;
      if (Math.hypot((c.x || 0) - (p.x || 0), (c.z || 0) - (p.z || 0)) < 35) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- chars
  function makeFigure() {           // box-kid fallback if the char lib is down
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.55, 0.22), new THREE.MeshLambertMaterial({ color: 0x4a6fa5 }));
    body.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a066 }));
    head.position.y = 1.05;
    g.add(body, head);
    return { group: g, char: null };
  }
  function spawnKid(pose, x, z, faceTo) {
    const lib = getLib && getLib();
    let np = null;
    if (lib && lib.spawn) {
      try {
        const c = lib.spawn(Math.floor(Math.random() * lib.count), {
          pose, hat: null, palette: lib.randomColors(Math.random, {}),
          scale: 0.72,                                  // kids ~1.2 m, not adults
        });
        np = { group: c.group, char: c };
      } catch { /* fall through */ }
    }
    if (!np) np = makeFigure();
    np.group.position.set(x, 0, z);
    np.group.rotation.y = Math.atan2(faceTo.x - x, faceTo.z - z);
    root.add(np.group);
    const rec = { group: np.group, char: np.char, hopT: 0, base: [x, z] };
    S.npcs.push(rec);
    return rec;
  }
  function disposeKid(np) {
    if (!np) return;
    try { root.remove(np.group); } catch { /* gone */ }
    try { if (np.char && np.char.dispose) np.char.dispose(); } catch { /* lib */ }
    np.group.traverse((o) => { if (o.isMesh && o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); });
  }

  // ---------------------------------------------------------------- scene
  const root = new THREE.Group();
  root.name = 'dan-folk-dacau';
  root.visible = false;
  ctx.scene.add(root);

  const SHARED = new Set();
  function sh(g) { SHARED.add(g); return g; }
  const gCork = sh(new THREE.SphereGeometry(0.035, 8, 6));
  const gSkirt = sh(new THREE.ConeGeometry(0.055, 0.13, 8, 1, true));
  const gCircle = sh(new THREE.RingGeometry(CIRCLE_R - 0.06, CIRCLE_R, 48));
  const gTarget = sh(new THREE.RingGeometry(0.42, 0.52, 24));
  const gTiming = sh(new THREE.RingGeometry(0.36, 0.44, 28));   // compact at the feet
  const gBrick = sh(new THREE.BoxGeometry(0.42, 0.18, 0.28));
  const gGround = sh(new THREE.PlaneGeometry(7.2, 7.2));

  const matSkirt = new THREE.MeshLambertMaterial({ color: 0xf2efe4, side: THREE.DoubleSide });
  const matCork = new THREE.MeshLambertMaterial({ color: 0xfff8e8 });
  const matCircle = new THREE.MeshBasicMaterial({ color: 0xf0ead8, transparent: true, opacity: 0.75, depthWrite: false });
  const matTargetOff = new THREE.MeshBasicMaterial({ color: 0x9aa0a6, transparent: true, opacity: 0.55, depthWrite: false });
  const matTargetOn = new THREE.MeshBasicMaterial({ color: 0x66e07a, transparent: true, opacity: 0.9, depthWrite: false });
  const matTiming = new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const matBrick = new THREE.MeshLambertMaterial({ color: 0xb35a3c });
  // brick pavement under the circle (VIEC: chỗ chơi trên nền gạch)
  let groundTex = null, groundMesh = null;
  function brickTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = '#8d8578'; g.fillRect(0, 0, 512, 512);           // grout
    const BW = 64, BH = 32;
    for (let r = 0; r < 16; r++) {
      const off = (r % 2) * (BW / 2);
      for (let c = -1; c < 9; c++) {
        const t = 0.85 + ((r * 31 + c * 17) % 5) * 0.05;
        g.fillStyle = `rgb(${Math.round(179 * t)},${Math.round(96 * t)},${Math.round(64 * t)})`;
        g.fillRect(c * BW + off + 2, r * BH + 2, BW - 4, BH - 4);
      }
    }
    const tx = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return tx;
  }
  const matGround = new THREE.MeshLambertMaterial({ map: brickTex() });
  groundTex = matGround.map;

  // shuttlecock: cork at origin, feather skirt below (hangs like a real one)
  const shuttle = new THREE.Group();
  shuttle.name = 'shuttle';
  const corkM = new THREE.Mesh(gCork, matCork);
  const skirtM = new THREE.Mesh(gSkirt, matSkirt);
  skirtM.rotation.x = Math.PI;                 // apex down — feathers trail
  skirtM.position.y = -0.085;
  shuttle.add(corkM, skirtM);
  shuttle.visible = false;
  root.add(shuttle);

  const circleMesh = new THREE.Mesh(gCircle, matCircle);
  circleMesh.rotation.x = -Math.PI / 2;
  circleMesh.position.y = 0.02;
  root.add(circleMesh);

  const targetRing = new THREE.Mesh(gTarget, matTargetOff);
  targetRing.rotation.x = -Math.PI / 2;
  const timingRing = new THREE.Mesh(gTiming, matTiming);
  timingRing.rotation.x = -Math.PI / 2;
  targetRing.visible = timingRing.visible = false;
  root.add(targetRing, timingRing);

  function build() {
    if (S.built || !S.spot) return;
    const sp = S.spot;
    root.position.set(sp.x, 0, sp.z);
    const L = (ctx.city && ctx.city.pois && ctx.city.pois.lake) || { x: 0, z: 0 };
    const u = Math.atan2(sp.x - L.x, sp.z - L.z);     // away from lake = player side
    circleMesh.position.set(0, 0.02, 0);
    if (!groundMesh) {
      groundMesh = new THREE.Mesh(gGround, matGround);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = 0.012;
      root.add(groundMesh);
    }
    // three kids around the far arc; two sit on bricks, one stands
    const offs = [-0.78, 0, 0.78];
    const poses = ['stand', 'stand', 'stand'];   // the sit and crouch clips keep the hips up: without a seat they float
    for (let i = 0; i < 3; i++) {
      const a = u + Math.PI + offs[i];
      const x = Math.sin(a) * CIRCLE_R, z = Math.cos(a) * CIRCLE_R;
      const np = spawnKid(poses[i], x, z, { x: 0, z: 0 });
      if (poses[i] === 'sit') {
        const b = new THREE.Mesh(gBrick, matBrick);
        b.position.set(x, 0.09, z);
        b.rotation.y = a;
        root.add(b);
      }
    }
    root.visible = true;
    S.built = true;
  }
  function teardown() {
    if (!S.built) return;
    for (const np of S.npcs) disposeKid(np);
    S.npcs.length = 0;
    root.visible = false;
    shuttle.visible = false;
    targetRing.visible = timingRing.visible = false;
    S.built = false;
  }

  // ---------------------------------------------------------------- HUD: Tâng / Kỷ lục
  let hudEl = null;
  function ensureHud() {
    if (hudEl) return hudEl;
    try {
      hudEl = document.createElement('div');
      hudEl.id = 'dan-dq-hud';
      hudEl.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);background:rgba(20,24,20,0.62);color:#f6f3e7;font:600 15px/1.4 sans-serif;padding:6px 16px;border-radius:10px;text-align:center;pointer-events:none;display:none;z-index:40';
      document.body.appendChild(hudEl);
    } catch { hudEl = null; }
    return hudEl;
  }
  function updateHUD() {
    if (!S.active) { if (hudEl) hudEl.style.display = 'none'; return; }
    ensureHud();
    if (!hudEl) return;
    hudEl.style.display = 'block';
    hudEl.textContent = `🪶 Tâng ${S.streak}/${GOAL} · kỷ lục ${stats.best} · ← → bước tới vòng tròn, Space đá · B ra`;
  }

  // ---------------------------------------------------------------- flight
  // arc between two points: lerp + a parabolic apex bump; orient along velocity
  function launch(p0, p1, T, h, onEnd, npc) {
    S.fly = { p0, p1, t: 0, T, h, onEnd, npc };
    shuttle.visible = true;
  }
  const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
  function flyAt(f, t, out) {
    const p = Math.min(1, t / f.T);
    out.set(
      f.p0[0] + (f.p1[0] - f.p0[0]) * p,
      f.p0[1] + (f.p1[1] - f.p0[1]) * p + 4 * f.h * p * (1 - p),
      f.p0[2] + (f.p1[2] - f.p0[2]) * p,
    );
    return p;
  }
  function advanceFly(dt) {
    const f = S.fly;
    if (!f) return;
    f.t += dt;
    const p = flyAt(f, f.t, S.pos);
    shuttle.position.copy(S.pos);
    // velocity for orientation: derivative of the arc
    _v.set(
      (f.p1[0] - f.p0[0]) / f.T,
      ((f.p1[1] - f.p0[1]) / f.T + 4 * f.h * (1 - 2 * p) / f.T),
      (f.p1[2] - f.p0[2]) / f.T,
    );
    if (_v.lengthSq() > 1e-6) {
      _v.normalize().negate();
      _q.setFromUnitVectors(_up, _v);      // skirt trails behind the flight
      shuttle.quaternion.copy(_q);
    }
    if (f.t >= f.T) {
      const end = f.onEnd;
      S.fly = null;
      if (end === 'land') onShuttleLand();
      else if (end === 'npcget') onNpcGet(f.npc);
    }
  }

  // ---------------------------------------------------------------- rally logic
  function npcPos(i) {
    const np = S.npcs[i];
    return np ? [np.base[0], 1.0, np.base[1]] : [0, 1.0, 0];
  }
  function pickNpc() {                 // never the same kid twice in a row
    let i = Math.floor(Math.random() * S.npcs.length);
    if (S.npcs.length > 1 && i === S.lastNpc) i = (i + 1) % S.npcs.length;
    S.lastNpc = i;
    return i;
  }
  function serveFrom(i) {              // NPC kicks it toward the player's feet
    const T = Math.max(1.05, 1.75 - S.streak * 0.04);
    // further to the side as the streak grows, never further than one can step in time
    const far = Math.min(STEP_MAX, 0.5 + S.streak * 0.12);
    S.aim = S.streak < 1 ? 0 : (Math.random() < 0.2 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.45) * far);
    S.foot.set(S.home.x + S.side.x * S.aim, 0, S.home.z + S.side.z * S.aim);
    targetRing.position.set(S.foot.x - root.position.x, 0.03, S.foot.z - root.position.z);
    timingRing.position.copy(targetRing.position);
    launch(npcPos(i), [S.foot.x - root.position.x, 0.05, S.foot.z - root.position.z], T, 1.5, 'land');
    S.phase = 'fly';
    sndKick();
  }
  function startGame() {
    if (S.active || !S.built || !S.spot) return;
    ensureAudio();
    const sp = S.spot, pl = st();
    const L = (ctx.city && ctx.city.pois && ctx.city.pois.lake) || { x: 0, z: 0 };
    const u = Math.atan2(sp.x - L.x, sp.z - L.z);     // outward from the lake
    // seat the player on the outward side of the circle, facing the middle
    const px = sp.x + Math.sin(u) * (CIRCLE_R - 0.2);
    const pz = sp.z + Math.cos(u) * (CIRCLE_R - 0.2);
    try { ctx.player.teleport(px, pz, u + Math.PI); } catch { /* core */ }
    const dirX = -Math.sin(u), dirZ = -Math.cos(u);   // toward circle center
    S.foot.set(px + dirX * 0.45, 0, pz + dirZ * 0.45);
    S.home = { x: S.foot.x, z: S.foot.z }; S.base = { x: px, z: pz };
    S.side = { x: -dirZ, z: dirX };                   // the player's right hand
    S.off = 0; S.aim = 0; S.won = false; S.lock = 0; held.clear();
    // rings sit in root space
    targetRing.position.set(S.foot.x - sp.x, 0.03, S.foot.z - sp.z);
    timingRing.position.copy(targetRing.position);
    targetRing.visible = timingRing.visible = true;
    S.active = true;
    S.streak = 0;
    S.kickT = 0;
    stats.rounds++;
    save();
    toast(`Đá cầu: ← → bước tới vòng tròn, cầu rơi ngang chân thì bấm Space. Tâng ${GOAL} quả liền là vào hội!`,
      `Shuttlecock: ← → step to the ring, Space as it drops to foot level. ${GOAL} in a row and you are in!`);
    S.phase = 'rest';
    S.restT = 0.9;                                // short beat, then serve
    updateHUD();
  }
  function onNpcGet(i) {
    const np = S.npcs[i];
    if (np) np.hopT = 0.35;
    sndPop();
    S.phase = 'npchold';
    S.npcT = Math.max(0.25, 0.6 + Math.random() * 0.8 - S.streak * 0.04);  // pace picks up
    S.pendingServe = i;
  }
  function onShuttleLand() {                     // player missed — shuttle drops
    shuttle.quaternion.identity();
    S.phase = 'drop';
    S.dropT = 0;
    sndThud();
    S.streak = 0;
    updateHUD();
    toast('Rơi mất rồi! Bấm Space đá lại.', 'Dropped! Press Space to kick it back up!', '#cfd8dc');
  }
  function doServe() {
    S.phase = 'rest';
    S.restT = 0;
    serveFrom(pickNpc());
  }
  function tryKick() {
    if (S.lock > 0) return;                       // the leg is still coming down after a miss
    const p = S.pos;
    const dy = p.y;
    const dx = (p.x + root.position.x) - S.foot.x;
    const dz = (p.z + root.position.z) - S.foot.z;
    const dist = Math.hypot(dx, dz);
    swingLeg();                                   // the leg always swings
    const near = Math.abs(S.off - S.aim) < REACH;
    if (near && dy >= WIN_LO && dy <= WIN_HI && dist < WIN_D) {
      S.streak++;
      stats.keeps++;
      sndKick();
      updateHUD();
      if (S.streak === 3 || (S.streak > 3 && S.streak % 5 === 0)) {
        sndStreak();
        toast(`Đẹp! ${S.streak} lần giữ cầu`, `Nice! ${S.streak} keeps in a row`, '#8be28b');
      }
      if (S.streak >= GOAL && !S.won) {
        S.won = true; sndRecord();
        toast(`🏆 ${GOAL} quả liền! Bọn trẻ: "Từ mai anh vào đội bọn em nhé, khỏi thi tuyển!"`, `🏆 ${GOAL} in a row! The kids: "You are on our team now!"`, '#ffd54a');
      }
      if (S.streak > stats.best) {
        const first = stats.best === 0;
        stats.best = S.streak;
        save();
        updateHUD();
        if (!first && S.streak >= 2) {
          sndRecord();
          toast(`Kỷ lục mới: ${S.streak} quả!`, `New record: ${S.streak} keeps!`, '#ffd54a');
        }
      }
      // send it to a kid; they hold it a beat, then send it back — faster each keep
      const i = pickNpc();
      const np = S.npcs[i];
      const T = Math.max(0.7, 1.15 - S.streak * 0.03);
      launch([p.x, Math.max(p.y, 0.3), p.z], [np.base[0], 1.0, np.base[1]], T, 0.9, 'npcget', i);
      S.phase = 'fly';
    } else {
      S.lock = 0.9;
      sndNope();                                  // early press — it keeps falling
      if (!near) toast('Cầu rơi chỗ khác mà! Bước tới vòng tròn đã.', 'It lands over there! Step to the ring first.', '#ffab91');
      else toast('Đá sớm quá, cầu còn trên trời!', 'Too early — the shuttle is still up in the sky!', '#ffab91');
    }
  }
  function exitRound(byQuit) {
    if (!S.active) return;
    S.active = false;
    ctx.freeCam = null;
    S.phase = 'idle';
    S.fly = null;
    shuttle.visible = false;
    targetRing.visible = timingRing.visible = false;
    if (hudEl) hudEl.style.display = 'none';
    S.kickT = 0;
    if (byQuit) {
      sndBye();
      toast('Thoát rồi — chơi lại lúc nào muốn nhé', 'Stepped out — come back anytime', '#cfd8dc');
    }
  }

  // ---------------------------------------------------------------- leg swing
  let bones = null;
  function kickBones() {
    if (bones !== null) return bones;
    const pl = ctx.player;
    const g = pl && pl.pchar && pl.pchar.group;
    if (g) {
      const up = g.getObjectByName('UpperLegR');
      const lo = g.getObjectByName('LowerLegR');
      if (up && lo) { bones = { up, lo, skin: true }; return bones; }
    }
    bones = false;
    return false;
  }
  const _e = new THREE.Euler();
  function setHip(bone, val) {
    // keep whatever y/z the character mixer wrote this frame
    _e.setFromQuaternion(bone.quaternion);
    _e.x = val;
    bone.quaternion.setFromEuler(_e);
  }
  function swingLeg() { S.kickT = KICK_D; }
  function animLeg(dt) {
    if (S.kickT <= 0) return;
    S.kickT -= dt;
    const b = kickBones();
    if (!b) return;
    const p = 1 - Math.max(0, S.kickT) / KICK_D;         // 0..1 through the swing
    const s = Math.sin(Math.PI * p);
    if (b.skin) {
      setHip(b.up, -1.25 * s);
      setHip(b.lo, 0.55 * (1 - s) + 0.08);
    }
  }
  function ensureAudio() {
    if (!ac) { try { audioInit(); } catch { ac = null; } }
  }

  // ---------------------------------------------------------------- keys
  const held = new Set();
  window.addEventListener('keydown', (e) => { if (S.active && /^Arrow(Left|Right)$/.test(e.code)) held.add(e.code); });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  function key(e) {
    if (!S.active) return false;
    ensureAudio();
    const c = e.code;
    if (c === 'KeyB' || c === 'Escape') { exitRound(true); return true; }
    if (c === 'Space' || c === 'NumpadEnter' || c === 'Enter') {
      if (S.phase === 'drop') { doServe(); updateHUD(); return true; }   // Space restarts
      if (S.phase === 'fly') tryKick();
      else swingLeg();
      return true;
    }
    if (c.startsWith('Arrow') || /^Digit[1-9]$/.test(c) || /^Numpad[1-9]$/.test(c)) return true;  // stay put in the circle
    return false;
  }

  // ---------------------------------------------------------------- update / frame
  function update(h) {
    const p = st();
    if (!p || !S.spot) return;
    const d = Math.hypot(p.x - S.spot.x, p.z - S.spot.z);
    // build / tear down by distance, hours and rain
    const want = openNow() && !raining();
    if (!S.built && want && d < BUILD_R) build();
    if (S.built && (!want || d >= BUILD_R)) {
      if (S.active) {
        exitRound(false);
        if (!want) toast(raining() ? 'Mưa rồi, bọn trẻ chạy về hết.' : 'Giờ này bọn trẻ về ăn cơm rồi.',
          raining() ? 'Rain — the kids all ran home!' : 'The kids are home for dinner at this hour!', '#cfd8dc');
      }
      teardown();
    }
    // one-line reminder on the very first approach ever
    if (S.built && !S.active && d < 45 && !S.tipDone) {
      S.tipDone = true;
      try {
        if (ctx.nearby && ctx.nearby.firstTip && ctx.nearby.firstTip('danfolk_dacau')) {
          toast('Vòng đá cầu có bọn trẻ đang chơi kìa — bấm B chơi cùng!',
            'The kids are playing over there — press B to join!', '#ffd54a');
        }
      } catch { /* nearby missing */ }
    }
    // mixer chay ca khi khong con vong dau tranh: khong co update() thi
    // skeleton dung o bind pose (T-pose) — loi da tong trong anh chup
    for (const np of S.npcs) {
      if (np.char && np.char.update) { try { np.char.update(h); } catch { /* lib */ } }
    }
    if (!S.active) return;
    // exits: mission, vehicle, chase — each with its own line
    if ((ctx.story && ctx.story.isActive && ctx.story.isActive()) || !p.onFoot || p.vehicle) {
      exitRound(false);
      if (!p.onFoot || p.vehicle) toast('Xuống xe đã rồi chơi.', 'Get off the bike first!', '#cfd8dc');
      else toast('Đang dở nhiệm vụ, xong việc rồi chơi.', 'Mid-mission — finish up first!', '#cfd8dc');
      return;
    }
    if (chased()) {
      exitRound(false);
      toast('Công an đang đuổi, chơi bời gì giờ này!', 'Cops are chasing — no playing around now!', '#ff8a80');
      return;
    }
    // side steps inside the circle, always facing the kids
    const go = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
    if (S.lock > 0) S.lock -= h;
    S.off = Math.max(-STEP_MAX, Math.min(STEP_MAX, S.off + go * STEP_V * h));
    p.x = S.base.x + S.side.x * S.off; p.z = S.base.z + S.side.z * S.off;
    if (S.phase === 'npchold') {
      S.npcT -= h;
      if (S.npcT <= 0) {
        const i = S.pendingServe != null ? S.pendingServe : pickNpc();
        S.pendingServe = null;
        // kids pass it among themselves now and then before sending it back
        if (S.npcs.length > 1 && Math.random() < 0.45) {
          let j = Math.floor(Math.random() * S.npcs.length);
          if (j === i) j = (j + 1) % S.npcs.length;
          const np = S.npcs[i];
          if (np) np.hopT = 0.3;
          sndKick();
          launch(npcPos(i), npcPos(j), Math.max(0.7, 1.1 - S.streak * 0.03), 0.9, 'npcget', j);
          S.phase = 'fly';
        } else {
          serveFrom(i);
        }
      }
    } else if (S.phase === 'drop') {
      S.dropT += h;
      if (S.dropT > 2.5) doServe();               // auto-serve if player idles
    } else if (S.phase === 'rest') {
      S.restT -= h;
      if (S.restT <= 0) doServe();
    }
  }
  function frame(dt) {
    if (!S.active) return;
    // from behind Minh: the kids, the ring and the shuttle all in the picture
    const fx = S.side.z, fz = -S.side.x;       // forward = side turned a quarter
    const cy = (st().y || 0);
    ctx.freeCam = { p: [S.base.x - fx * 3.6 + S.side.x * 0.9, cy + 2.5, S.base.z - fz * 3.6 + S.side.z * 0.9],
      l: [S.base.x + fx * 2.2, cy + 0.95, S.base.z + fz * 2.2] };
    if (S.fly) advanceFly(dt);
    // rings only while the shuttle is dropping TO the player; compact at the feet
    const incoming = S.phase === 'fly' && S.fly && S.fly.onEnd === 'land';
    if (incoming) {
      const t = Math.min(1, S.fly.t / S.fly.T);
      const p = S.pos;
      const dist = Math.hypot(p.x + root.position.x - S.foot.x, p.z + root.position.z - S.foot.z);
      const inWin = p.y >= WIN_LO && p.y <= WIN_HI && dist < WIN_D;
      targetRing.material = inWin ? matTargetOn : matTargetOff;
      targetRing.visible = true;
      timingRing.visible = !inWin;                  // fold away once hittable
      if (!inWin) {
        timingRing.position.copy(targetRing.position);
        timingRing.scale.setScalar(1.5 - 0.75 * t);
      }
    } else {
      targetRing.visible = false;
      timingRing.visible = false;
    }
    // drop bounce
    if (S.phase === 'drop') {
      const t = S.dropT;
      shuttle.position.y = 0.05 + 0.2 * Math.abs(Math.sin(Math.PI * t / 0.3)) * Math.exp(-3 * t);
    }
    // NPC happy hop when they catch it
    for (const np of S.npcs) {
      if (np.hopT > 0) {
        np.hopT -= dt;
        const q = 1 - Math.max(0, np.hopT) / 0.35;
        np.group.position.y = 0.28 * Math.sin(Math.PI * q);
      } else if (np.group.position.y !== 0) np.group.position.y = 0;
    }
    animLeg(dt);
  }

  // ---------------------------------------------------------------- registration
  function start() {
    if (!S.spot || !ctx.nearby || !ctx.nearby.register) return;
    ctx.nearby.register({
      id: 'danfolk_dacau',
      key: 'KeyB',
      r: SPEC_R,
      greet: {
        name: 'Bọn trẻ',
        lines: [
          'Anh ơi, đá cầu với bọn em cho đủ vòng!',
        ],
      },
      pos() { return (S.active || !S.built) ? null : { x: S.spot.x, z: S.spot.z }; },
      text() { return 'B: chơi đá cầu cùng bọn trẻ'; },
      act() {
        if (!S.built || S.active) return false;
        startGame();
        return true;
      },
      usable() {
        const p = st();
        return S.built && !S.active && p && p.onFoot && !p.vehicle && openNow() && !raining()
          && !(ctx.story && ctx.story.isActive && ctx.story.isActive()) && !chased();
      },
      why() {
        if (!S.built) return 'Chưa tới chỗ bọn trẻ đá cầu';
        if (S.active) return '';
        if (!st() || !st().onFoot) return 'Xuống xe đã rồi chơi.';
        if (raining()) return 'Mưa rồi, bọn trẻ chạy về hết.';
        if (!openNow()) return 'Giờ này bọn trẻ về ăn cơm rồi.';
        if (ctx.story && ctx.story.isActive && ctx.story.isActive()) return 'Đang dở nhiệm vụ, xong việc rồi chơi.';
        if (chased()) return 'Công an đang đuổi, chơi bời gì giờ này!';
        return '';
      },
    });
  }
  function dispose() {
    exitRound(false);
    teardown();
    try { ctx.scene.remove(root); } catch { /* gone */ }
    for (const g of SHARED) { try { g.dispose(); } catch { /* shared */ } }
    for (const m of [matSkirt, matCork, matCircle, matTargetOff, matTargetOn, matTiming, matBrick, matGround]) {
      try { m.dispose(); } catch { /* shared */ }
    }
    try { if (groundTex) groundTex.dispose(); } catch { /* shared */ }
    delete ctx.danfolkDacau;
  }

  const api = {
    get thu() { return { active: S.active, phase: S.phase, land: !!(S.fly && S.fly.onEnd === 'land'), y: S.pos.y, off: S.off, aim: S.aim, streak: S.streak, won: S.won }; },   // tests
    id: 'danfolk_dacau',
    key, start, update, frame, dispose,
    debug: {
      state: () => ({ active: S.active, phase: S.phase, streak: S.streak, best: stats.best, built: S.built }),
      spot: () => (S.spot ? { x: S.spot.x, z: S.spot.z } : null),
      play: () => { if (!S.built || S.active) return false; startGame(); return S.active; },
      quit: () => exitRound(true),
      kickNow: () => { if (S.active && S.phase === 'fly') { tryKick(); return true; } return false; },
      info: () => ({ phase: S.phase, y: S.pos.y, flyT: S.fly ? S.fly.t : 0, flyT0: S.fly ? S.fly.T : 0, kickT: S.kickT, leg: !!kickBones() }),
      autoplay: (maxSteps) => {
        let n = 0;
        while (S.active && n < (maxSteps || 400)) {
          n++;
          if (S.phase === 'fly' && S.fly) {
            const t = S.fly.t / S.fly.T;
            if (t >= 0.82) tryKick();                 // kick right at the window
          }
          update(0.05);
          if (S.fly) { S.fly.t = S.fly.T; }            // force-land this flight
          frame(0);
        }
        return { steps: n, streak: S.streak, best: stats.best };
      },
    },
  };
  ctx.danfolkDacau = api;
  return api;
}