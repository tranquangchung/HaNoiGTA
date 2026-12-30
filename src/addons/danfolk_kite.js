// danfolk_kite.js — Thả diều: kids fly kites on the riverside grass by Long Bien bridge.
// The player joins in and has to read the wind: a gust strains the string (let it
// out with ArrowDown or it snaps), a lull drops the kite (tug with ArrowUp),
// ArrowLeft/Right hold it against the side wind. Pass the three kids' kites, then
// reach GOAL metres. Best altitude in localStorage.
// Spot (975,-180). NPCs built <120 m, torn down >150 m. Play 6:00-21:00, rest in rain.
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_danfolk';
const SPOT = { x: 975, z: -180 };
const GOAL = 80;                    // m
const RIVALS = [['Tí', 25], ['Bống', 42], ['Cu Bin', 60]];   // the kids' kites, m
const DIR = { x: 0.8, z: -0.6 };    // downwind: over the river
const R_INVITE = 14, R_BUILD = 120, R_TEARDOWN = 150;

export function create(ctx) {
  const { THREE } = ctx;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };

  // ---- saved records (shared by the three folk games)
  const store = { kiteBest: 0, hopBest: 0, tugWins: 0 };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && typeof d === 'object') for (const k in store) if (Number.isFinite(d[k])) store[k] = d[k];
  } catch { /* fresh */ }
  // merge-save: re-read the freshest JSON first — the three folk games share
  // one key, so writing the whole in-memory store would clobber the other
  // games' records with values loaded at page boot
  function save() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || {};
      d.kiteBest = store.kiteBest;
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
    } catch { /* private */ }
  }

  // ---- tiny WebAudio kit (same shape as biahoi.js)
  let ac = null, bus = null;
  function audioInit() {
    const A = ctx.audio;
    if (!A || !A.context || !A.master) return false;
    ac = A.context; bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(A.master);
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
  const sndLift = () => blip(300, 640, 0.16, 'triangle', 0.1);
  const sndCrash = () => { const t = now(); blip(170, 60, 0.32, 'square', 0.12, t); blip(95, 45, 0.28, 'sawtooth', 0.09, t + 0.07); };
  const sndYay = () => { const t = now(); blip(523, 523, 0.1, 'triangle', 0.15, t); blip(784, 784, 0.16, 'triangle', 0.15, t + 0.1); };

  // ---- gates: hours, rain, story, chase, on foot
  const hour = () => (6 + ctx.state.dayT * 24) % 24;
  const raining = () => !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
  const openNow = () => hour() >= 6 && hour() < 21 && !raining();
  const storyOn = () => !!(ctx.story && ((ctx.story.isActive && ctx.story.isActive()) || (ctx.story.busy && ctx.story.busy())));
  const chased = () => !!(ctx.police && ctx.police.heat > 0.001);
  const ps = () => ctx.player.state;
  function blockedWhy() {
    if (storyOn()) return 'Đang có chuyện kể — cầm dây diều chơi sau nhé';
    if (chased()) return '👮 Công an đang đuổi, cất diều chạy đã!';
    const p = ps();
    if (p && !p.onFoot) return 'Ngồi trên xe thì khó cầm dây diều lắm — xuống xe đi';
    if (raining()) return 'Mưa rồi — bọn trẻ về hết, tạnh rồi chơi tiếp nhé';
    if (hour() < 6 || hour() >= 21) return 'Giờ này diều đi ngủ rồi — 6:00 đến 21:00 mới thả được';
    return null;
  }
  const canPlay = () => !blockedWhy();

  // ---- held-key tracking: real DOM keydown/keyup (works with or without main's
  // feedHeld synthetic repeats) plus lastSeen fallback for the repeat feed
  const lastSeen = {};
  const phys = new Set();
  const ARROWS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  const onKD = (e) => { if (ARROWS[e.code]) phys.add(e.code); };
  const onKU = (e) => { phys.delete(e.code); };
  const onBlur = () => phys.clear();
  window.addEventListener('keydown', onKD);
  window.addEventListener('keyup', onKU);
  window.addEventListener('blur', onBlur);
  const heldOf = (code) => phys.has(code) || (performance.now() - (lastSeen[code] || -1e9)) < 300;

  // ---- people (char lib with box-figure fallback, as events.js / biahoi.js)
  const charLib = getLib ? getLib() : null;
  function makeFigure(shirt) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.25), new THREE.MeshLambertMaterial({ color: shirt || 0x4a6fa5 }));
    body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a066 }));
    head.position.y = 1.45;
    g.add(body, head);
    return g;
  }
  function spawnPerson(pose, x, z, heading, shirt) {
    if (charLib && charLib.spawn) {
      try {
        const c = charLib.spawn(Math.floor(Math.random() * charLib.count), {
          pose, hat: null, palette: charLib.randomColors(Math.random, { shirt }),
        });
        c.group.position.set(x, 0, z);
        c.group.rotation.y = heading;
        return { group: c.group, char: c };
      } catch { /* fall through */ }
    }
    const g = makeFigure(shirt);
    g.position.set(x, 0, z); g.rotation.y = heading;
    return { group: g, char: null };
  }
  function disposePerson(p) {
    if (!p) return;
    if (p.group && p.group.parent) p.group.parent.remove(p.group);
    if (p.char && p.char.dispose) { try { p.char.dispose(); } catch { /* ok */ } }
  }

  // ---- kite mesh: a flat paper diamond on two bamboo sticks, with a ribbon tail
  function diamond(size, c1, c2) {
    const g = new THREE.Group(), w = size * 0.8, u = size, d = -size * 1.35;
    const half = (x, c) => {
      const o = new THREE.BufferGeometry();
      o.setAttribute('position', new THREE.Float32BufferAttribute([0, u, 0, x, u * 0.25, 0, 0, d, 0], 3));
      o.computeVertexNormals();
      return new THREE.Mesh(o, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    };
    const wood = new THREE.MeshBasicMaterial({ color: 0x6b4a2a });
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.05, u - d, 0.05), wood), b = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.05, 0.05), wood);
    a.position.y = (u + d) / 2; b.position.y = u * 0.25;
    g.add(half(-w, c1), half(w, c2), a, b);
    const N_T = 12, rib = new THREE.PlaneGeometry(0.28, 1, 1, N_T);
    const tl = new THREE.Mesh(rib, new THREE.MeshBasicMaterial({ color: c1, side: THREE.DoubleSide }));
    tl.position.y = d; g.add(tl);
    g.userData.wave = (t, side) => {
      const P = rib.attributes.position;
      for (let i = 0; i <= N_T; i++) {
        const f = i / N_T, x = Math.sin(t * 5 - f * 7) * 0.35 * f * size + side * f * f * size;
        P.setXYZ(i * 2, x - 0.12, -f * size * 3.2, Math.cos(t * 4 - f * 6) * 0.2 * f); P.setXYZ(i * 2 + 1, x + 0.12, -f * size * 3.2, Math.cos(t * 4 - f * 6) * 0.2 * f);
      }
      P.needsUpdate = true;
    };
    return g;
  }
  function makeString(parent) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xf4f4f4 }));
    l.frustumCulled = false; parent.add(l);
    return l;
  }
  function hang(l, x0, y0, z0, x1, y1, z1, sag) {      // a string droops when it is slack
    const a = l.geometry.attributes.position;
    for (let i = 0; i < 13; i++) { const f = i / 12; a.setXYZ(i, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - sag * 4 * f * (1 - f), z0 + (z1 - z0) * f); }
    a.needsUpdate = true;
  }
  // where a kite of that height and string stands in the picture
  const _k = new THREE.Vector3();
  const spotOf = (x, z, alt, line, lat) => { const d = 16 + line * 0.5; return _k.set(x + DIR.x * d - DIR.z * lat, 1.5 + alt * 0.5, z + DIR.z * d + DIR.x * lat); };
  const yawIn = Math.atan2(-DIR.x, -DIR.z);
  let kite = null, string = null;
  function buildKite() {
    kite = diamond(2.1, 0xe74c3c, 0xffc928);
    ctx.scene.add(kite);
    string = makeString(ctx.scene);
  }
  function dropObj(o) { if (o) { o.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }); if (o.parent) o.parent.remove(o); } }
  function killKite() { dropObj(kite); dropObj(string); kite = string = null; }

  // ---- NPC kids + their own mini kites
  let root = null; const kids = [];
  function build() {
    if (root) return;
    root = new THREE.Group(); ctx.scene.add(root);
    const face = Math.atan2(DIR.x, DIR.z), spots = [[-3.5, -5, face], [3, 4.5, face], [-1, 9, face]];
    const poses = ['stand', 'stand', 'stand'];   // the sit and crouch clips keep the hips up: without a seat they float
    const shirts = [0xe74c3c, 0x2ecc71, 0xf39c12];
    spots.forEach((s, i) => {
      const p = spawnPerson(poses[i], SPOT.x + s[0], SPOT.z + s[1], s[2], shirts[i]);
      root.add(p.group);
      const mk = diamond(1.3, [0x9b59b6, 0x2ecc71, 0x2f8fe0][i], [0xf5a3d0, 0xf4f4f4, 0xffc928][i]);
      root.add(mk);
      const ln = makeString(root);
      kids.push({ p, mini: mk, ln, x: SPOT.x + s[0], z: SPOT.z + s[1], alt: RIVALS[i][1], ph: i * 2.1 });
    });
  }
  function teardown() {
    if (!root) return;
    for (const k of kids) { disposePerson(k.p); dropObj(k.mini); dropObj(k.ln); }
    kids.length = 0;
    ctx.scene.remove(root); root = null;
  }

  // ---- play state
  let active = false;
  const K = { t: 0, alt: 0, line: 0, lift: 0, lat: 0, latV: 0, wind: 0, gust: 0, side: 0, strain: 0, snap: 0, down: 0, passed: 0, won: 0, next: 0, wait: 0, cheer: 0 };
  function relaunch() {
    Object.assign(K, { alt: 9, line: 14, lift: 0.65, lat: 0, latV: 0, wind: 0.8, gust: 0.8, side: 0, strain: 0, snap: 0, down: 0, passed: 0, won: 0, next: K.t + 5, wait: 0, cheer: 0 });
    sndLift();
  }
  function startPlay() {
    if (active || !canPlay()) return;
    if (!ac) audioInit();
    active = true;
    K.t = 0; relaunch();
    try { ctx.player.teleport(SPOT.x, SPOT.z, Math.atan2(DIR.x, DIR.z)); } catch { /* core */ }
    buildKite();
    meter(true);
    toast('🪁 Gió mạnh: giữ ↓ thả dây kẻo đứt. Gió yếu: giữ ↑ giật dây kẻo rơi. ← → giữ diều khỏi tạt.',
      '🪁 Gust: hold ↓ to let string out or it snaps. Lull: hold ↑ to tug. ← → hold it straight.', '#f1c40f');
  }
  function endPlay(why) {
    if (!active) return;
    active = false;
    killKite();
    ctx.freeCam = null;
    meter(false);
    if (K.alt > store.kiteBest) { store.kiteBest = K.alt; save(); }
    if (why === 'exit') toast('🪁 Cất diều thôi — hôm khác thả tiếp!',
      '🪁 Kite put away — the wind stays, come back soon!');
    else if (why === 'interrupt') {
      const w = blockedWhy();
      toast(w || 'Thôi chơi thôi — hẹn lần sau', 'Interrupted — see you next time');
    }
  }

  // ---- physics (fixed step)
  function update(h) {
    if (!active) return;
    const why = blockedWhy();
    if (why) { endPlay('interrupt'); return; }
    K.t += h;
    if (K.wait) return;
    if (K.down > 0) {                                  // lying in the grass or gone with the wind
      K.down -= h;
      if (K.snap >= 1) { K.alt += 9 * h; K.line += 26 * h; } else K.alt = Math.max(0, K.alt - 22 * h);
      if (K.down <= 0) { K.down = 0; K.wait = 1; }     // the next kite goes up when the player says so
      return;
    }
    if (K.t > K.next) {                                // the wind changes its mind every few seconds
      const strong = K.gust < 0.9 ? Math.random() < 0.65 : Math.random() < 0.25;
      K.gust = strong ? 1.15 + Math.random() * 0.3 : 0.35 + Math.random() * 0.4;
      K.side = (Math.random() * 2 - 1) * (strong ? 1 : 0.5);
      K.next = K.t + 3.5 + Math.random() * 3;
      if (strong) sndGust();
    }
    K.wind += (K.gust - K.wind) * Math.min(1, h * 1.1);
    const L = heldOf('ArrowLeft') ? 1 : 0, Rt = heldOf('ArrowRight') ? 1 : 0;
    const Up = heldOf('ArrowUp') ? 1 : 0, Dn = heldOf('ArrowDown') ? 1 : 0;
    K.latV += ((Rt - L) * 11 + K.side * K.wind * 6 - K.lat * 0.35) * h;
    K.latV -= K.latV * 1.6 * h;
    K.lat = Math.max(-16, Math.min(16, K.lat + K.latV * h));
    const lean = Math.abs(K.lat) / 16;
    K.line = Math.max(8, Math.min(110, K.line + (Dn ? 2 + 5 * Math.min(1, K.wind) : Up ? -3 : 0) * h));
    // lift: wind and a tug raise the kite, loose string and a hard lean lose it
    K.lift += (K.wind * 0.62 + Up * 0.36 - Dn * 0.24 - lean * 0.35 - 0.46) * 0.55 * h;
    K.lift = Math.max(0, Math.min(0.86, K.lift));
    K.alt = K.line * K.lift;
    K.strain = K.wind * (Dn ? 0.55 : Up ? 1.25 : 0.88) + lean * 0.1;
    K.snap = Math.max(0, Math.min(1, K.snap + (K.strain > 1 ? (K.strain - 0.75) * 1.1 : -0.7) * h));
    if ((Up && !prevUp) || (Dn && !prevDn)) sndTickSoft();
    prevUp = !!Up; prevDn = !!Dn;
    if (K.snap >= 1) {
      K.down = 3; sndCrash();
      toast('Phựt! Đứt dây rồi, diều bay sang Gia Lâm. Gió mạnh thì phải thả dây ra chứ!',
        'Snap! The string broke and the kite is off to Gia Lam. Let string out in a gust!', '#ff9d5c');
    } else if (K.alt < 3) {
      K.down = 1.8; sndCrash();
      toast('Diều cắm đầu xuống bãi cỏ! Gió yếu thì giữ ↑ mà giật dây.',
        'The kite nose-dived! In a lull hold ↑ and tug.', '#ff9d5c');
    }
    if (K.passed < RIVALS.length && K.alt > RIVALS[K.passed][1]) {
      const [who, m] = RIVALS[K.passed++];
      sndLift();
      toast(`Vượt diều của ${who} (${m} m) rồi! ${K.passed < RIVALS.length ? 'Tiếp theo là diều của ' + RIVALS[K.passed][0] + '.' : 'Giờ lên tới ' + GOAL + ' m là nhất bãi!'}`,
        `Passed ${who}'s kite (${m} m)!`, '#8be28b');
    }
    if (!K.won && K.alt >= GOAL) {
      K.won = 1; K.cheer = K.t + 8; sndLift();
      toast(`🏆 ${GOAL} m! Diều cao nhất bãi sông Hồng. Ba đứa trẻ gọi Minh là "đại ca diều". Thả tiếp phá kỷ lục, hoặc bấm B cất diều.`, `🏆 ${GOAL} m! The highest kite on the Red River. Fly on for a record, or press B to stop.`, '#f1c40f');
    }
    if (K.alt > store.kiteBest) { store.kiteBest = K.alt; saveT -= h; if (saveT <= 0) { saveT = 2; save(); } }
  }
  let saveT = 0;
  const sndGust = () => blip(180, 420, 0.7, 'sine', 0.12);
  let prevUp = false, prevDn = false;
  const sndTickSoft = () => blip(700, 900, 0.06, 'sine', 0.06);

  // ---- per-frame: kite placement, tail curl, kids, build/teardown, meter
  let meterT = 0, kt = 0;
  function frame(dt) {
    // step the kids' idle clips — raw charLib spawns are not auto-updated
    kids.forEach((k, i) => {
      if (!k.p) return;
      if (k.p.char && k.p.char.update) k.p.char.update(dt);
      k.p.group.position.y = active && K.t < K.cheer ? Math.abs(Math.sin(K.t * 6 + i)) * 0.3 : 0;
    });
    const p = ps();
    if (p) {
      const d = Math.hypot(p.x - SPOT.x, p.z - SPOT.z);
      const want = openNow() && (d < R_BUILD || active);
      if (want && !root) build();
      if (ctx.nearby && ctx.nearby.firstTip && !active && d < R_INVITE * 1.6 &&
          ctx.nearby.firstTip('danfolk_kite')) {
        toast('Góc sông này có bọn trẻ thả diều — đứng gần rồi bấm B để chơi cùng',
          'Kids fly kites by this river spot — stand close and press B to join');
      }
      if (!want && root && d > R_TEARDOWN) teardown();
      if (root) {
        for (const k of kids) {
          kt += dt / kids.length;
          const a = k.alt + Math.sin(kt * 0.5 + k.ph) * 1.5, m = spotOf(k.x, k.z, a, a * 1.35, Math.sin(kt * 0.35 + k.ph) * 3);
          k.mini.position.copy(m); k.mini.rotation.set(0.35, yawIn, Math.sin(kt * 0.9 + k.ph) * 0.2, 'YXZ'); k.mini.userData.wave(kt + k.ph, 0.4);
          hang(k.ln, k.x + DIR.x * 0.35, 1.15, k.z + DIR.z * 0.35, m.x, m.y, m.z, 1);
        }
      }
      if (active && kite && p) {
        const m = spotOf(p.x, p.z, K.alt, K.line, K.lat);
        kite.position.copy(m);
        kite.rotation.set(K.down > 0 && K.snap < 1 ? 1.3 : 0.35, yawIn, K.latV * 0.09 + Math.sin(K.t * 2.3) * 0.05 * K.wind, 'YXZ');
        kite.userData.wave(K.t * (0.6 + K.wind * 0.6), -K.latV * 0.12);
        const g0 = p.y + 1.2;
        hang(string, p.x + DIR.x * 0.35, g0, p.z + DIR.z * 0.35, K.snap >= 1 ? p.x + DIR.x * 9 : m.x, K.snap >= 1 ? 0.2 : m.y, K.snap >= 1 ? p.z + DIR.z * 9 : m.z, K.snap >= 1 ? 0 : Math.max(0, 1 - K.strain) * 4);
        string.material.color.setHex(K.strain > 1 ? 0xff5a3c : 0xf4f4f4);
        ctx.freeCam = { p: [p.x - DIR.x * 5.2 - DIR.z * 1.6, p.y + 1.5, p.z - DIR.z * 5.2 + DIR.x * 1.6],
          l: [p.x + DIR.x * 16, p.y + 5.6 + Math.min(K.alt, GOAL) * 0.075, p.z + DIR.z * 16] };
      }
    }
    meterT += dt;
    if (meterT > 0.15 && active) { meterT = 0; refreshMeter(); }
  }

  // ---- HUD meter (DOM, like wheelie.js)
  let meterEl = null, mTxt = null;
  function meter(on) {
    if (on && !meterEl) {
      meterEl = document.createElement('div');
      meterEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:132px;z-index:41;' +
        'background:rgba(10,10,14,.72);color:#fff;font:600 14px/1.4 system-ui;padding:6px 14px;border-radius:10px;' +
        'border:1px solid rgba(255,255,255,.25);text-align:center;pointer-events:none;';
      mTxt = document.createElement('div');
      meterEl.appendChild(mTxt);
      document.body.appendChild(meterEl);
    }
    if (meterEl) meterEl.style.display = on ? '' : 'none';
    const jb = document.getElementById('st-panel'); if (jb) jb.style.visibility = on ? 'hidden' : '';   // the job box would lie over this line in a small window
    if (on) refreshMeter();
  }
  function refreshMeter() {
    if (!mTxt) return;
    if (K.wait) { mTxt.textContent = `🪁 ${K.snap >= 1 ? 'Diều bay mất rồi' : 'Diều rơi rồi'} · J thả diều mới · B nghỉ · kỷ lục ${Math.round(store.kiteBest)} m`; meterEl.style.borderColor = 'rgba(255,255,255,.25)'; return; }
    const w = K.wind > 1.02 ? 'MẠNH, thả ↓' : K.wind < 0.72 ? 'yếu, giật ↑' : 'vừa', n = Math.round(K.snap * 6);
    const to = K.passed < RIVALS.length ? 'vượt diều ' + RIVALS[K.passed][0] + ' ' + RIVALS[K.passed][1] + ' m' : K.won ? 'phá kỷ lục ' + Math.round(store.kiteBest) + ' m' : 'lên ' + GOAL + ' m';
    mTxt.textContent = `🪁 Cao ${Math.round(K.alt)} m · đích: ${to} · gió ${w} · dây căng ${'▮'.repeat(n)}${'▯'.repeat(6 - n)} · B ra`;
    meterEl.style.borderColor = K.strain > 1 ? '#ff5a3c' : 'rgba(255,255,255,.25)';
  }

  // ---- keys while flying
  function key(e) {
    if (!e || !e.code) return false;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if (!active) return false;
    lastSeen[e.code] = performance.now();
    if (e.code === 'Escape' || e.code === 'KeyB') { endPlay('exit'); return true; }
    if (e.auto || e.repeat) return true;                    // held feed: consumed, no tap action
    if ((e.code === 'KeyJ' || e.code === 'Space') && (K.wait || K.down > 0)) { if (K.wait) relaunch(); return true; }
    return /^(Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(e.code);
  }

  // ---- nearby invite
  // registered from start(): while the addons are being created the B-key
  // table (nearby.js) does not exist yet, and the game could never be started
  function start() {
    if (ctx.nearby && ctx.nearby.register) {
      ctx.nearby.register({
        id: 'danfolk_kite',
        key: 'KeyB',
        r: R_INVITE,
        pos: () => ({ x: SPOT.x, z: SPOT.z }),
        // no hint while the game runs — the generic B line must not cover game text
        text: () => (active ? null : 'Thả diều cùng bọn trẻ — B để chơi'),
        usable: () => openNow(),
        why: () => blockedWhy() || 'Giờ này bọn trẻ nghỉ thả diều rồi',
        greet: { name: 'Bọn nhóc thả diều', lines: ['Anh ơi, thả diều với bọn em đi!', 'Gió đông bắc đang lên, đẹp trời thả diều!'] },
        act: () => {
          if (active) { endPlay('exit'); return true; }
          if (!canPlay()) { const w = blockedWhy(); if (w) toast(w, 'Not now'); return false; }
          startPlay();
          return true;
        },
      });
    }
  }

  ctx.danfolk = ctx.danfolk || {};
  ctx.danfolk.kite = {
    spot: SPOT,
    start: () => { if (canPlay()) startPlay(); },
    state: () => ({ active, alt: K.alt, line: K.line, lat: K.lat, down: K.down > 0, wait: !!K.wait, snap: K.snap, wind: K.wind, strain: K.strain, passed: K.passed, won: !!K.won, best: store.kiteBest }),
  };

  return {
    id: 'danfolk_kite',
    key, start, update, frame,
    helpTitle: '🪁 THẢ DIỀU (KITE)',
    help: [
      { key: 'B', vi: 'Chơi / dừng thả diều ở bãi sông gần cầu Long Biên', en: 'Play / stop kite flying at the riverside spot by Long Bien' },
      { key: '← / →', vi: 'Giữ diều khỏi bị gió tạt', en: 'Steer the kite left / right' },
      { key: '↑ / ↓', vi: 'Giật dây khi gió yếu / thả dây khi gió mạnh (thả thì diều bay cao thêm)', en: 'Tug in a lull / let string out in a gust (more string = higher)' },
      { key: 'J', vi: 'Thả diều mới khi diều rơi hoặc đứt dây (không phạt)', en: 'Relaunch after a crash (no penalty)' },
      { key: 'Esc / B', vi: 'Ra khỏi trò chơi', en: 'Exit the game' },
    ],
  };
}