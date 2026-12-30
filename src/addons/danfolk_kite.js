// danfolk_kite.js — Thả diều: kids fly kites on the riverside grass by Long Bien bridge.
// The player joins in: ← → steer the kite, ↑ ↓ reel in / let out string; wind drifts gently.
// A crash just means relaunch (Space or auto), no penalty. Best altitude in localStorage.
// Spot (975,-180). NPCs built <120 m, torn down >150 m. Play 6:00-21:00, rest in rain.
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_danfolk';
const SPOT = { x: 975, z: -180 };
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

  // ---- kite mesh: diamond + curling tail + string
  function diamond(size, c1, c2) {
    const g = new THREE.Group();
    const m1 = new THREE.MeshLambertMaterial({ color: c1 });
    const m2 = new THREE.MeshLambertMaterial({ color: c2 });
    const a = new THREE.Mesh(new THREE.ConeGeometry(size, size * 1.3, 4), m1);
    const b = new THREE.Mesh(new THREE.ConeGeometry(size, size * 1.3, 4), m2);
    a.rotation.x = Math.PI; a.position.y = -size * 0.65;   // points down
    b.position.y = size * 0.65;                              // points up
    g.add(a, b);
    return g;
  }
  let kite = null, tail = [], string = null, stringGeo = null;
  function buildKite() {
    kite = new THREE.Group(); kite.scale.setScalar(1.7);
    kite.add(diamond(1.2, 0xe74c3c, 0xf1c40f));
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.5),
        new THREE.MeshLambertMaterial({ color: i % 2 ? 0x3498db : 0xe67e22 }));
      tail.push(s); kite.add(s);
    }
    ctx.scene.add(kite);
    stringGeo = new THREE.BufferGeometry();
    stringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xdddddd }));
    ctx.scene.add(string);
  }
  function killKite() {
    if (kite) { ctx.scene.remove(kite); kite = null; }
    if (string) { ctx.scene.remove(string); string = null; }
    if (stringGeo) { stringGeo.dispose(); stringGeo = null; }
    tail = [];
  }

  // ---- NPC kids + their own mini kites
  let root = null; const kids = [];
  function build() {
    if (root) return;
    root = new THREE.Group(); ctx.scene.add(root);
    const spots = [[-5, 4, 0.5], [4, 6, 2.2], [-2, -7, 4.1]];
    const poses = ['stand', 'stand', 'stand'];   // the sit and crouch clips keep the hips up: without a seat they float
    const shirts = [0xe74c3c, 0x2ecc71, 0xf39c12];
    spots.forEach((s, i) => {
      const p = spawnPerson(poses[i], SPOT.x + s[0], SPOT.z + s[1], s[2], shirts[i]);
      root.add(p.group);
      const mk = diamond(0.55, 0x9b59b6, 0x1abc9c);
      mk.position.set(SPOT.x + s[0] + 5, 12 + i * 6, SPOT.z + s[1] + 8);
      root.add(mk);
      kids.push({ p, mini: mk, ph: i * 2.1 });
    });
  }
  function teardown() {
    if (!root) return;
    for (const k of kids) { disposePerson(k.p); if (k.mini.parent) k.mini.parent.remove(k.mini); }
    kids.length = 0;
    ctx.scene.remove(root); root = null;
  }

  // ---- play state
  let active = false;
  const K = { t: 0, alt: 30, line: 40, lat: 0, latV: 0, wind: 0, crashed: 0, best0: 0 };
  function startPlay() {
    if (active || !canPlay()) return;
    if (!ac) audioInit();
    active = true;
    K.t = 0; K.alt = 30; K.line = 40; K.lat = 0; K.latV = 0; K.crashed = 0; K.best0 = store.kiteBest;
    buildKite();
    meter(true);
    sndLift();
    toast('🪁 Thả diều! ← → nghiêng diều · ↑ ↓ kéo/thả dây · Space thả lại khi rơi · B/Esc ra',
      '🪁 Kite up! ← → steer · ↑ ↓ reel in/let out · Space relaunch · B/Esc to stop', '#f1c40f');
    if (kids[0]) toast('Thằng bé: "Anh giữ dây cho chắc nhé, gió đang lên kìa!"',
      'Kid: "Hold the string tight — the wind is picking up!"');
  }
  function relaunch() {
    K.alt = 28; K.line = 38; K.lat = 0; K.latV = 0; K.crashed = 0;
    sndLift();
  }
  function endPlay(why) {
    if (!active) return;
    active = false;
    killKite();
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
    K.wind = Math.sin(K.t * 0.10) * 0.55 + Math.sin(K.t * 0.037 + 2.1) * 0.35;
    const L = heldOf('ArrowLeft') ? 1 : 0, Rt = heldOf('ArrowRight') ? 1 : 0;
    const Up = heldOf('ArrowUp') ? 1 : 0, Dn = heldOf('ArrowDown') ? 1 : 0;
    if (K.crashed > 0) {
      K.crashed -= h;
      K.alt = Math.max(0.6, K.alt - 26 * h);
      if (K.crashed <= 0) { relaunch(); toast('Bọn trẻ: "Diều lên lại rồi kìa!"', 'Kids: "Up it goes again!"'); }
      return;
    }
    K.latV += ((Rt - L) * 7 + K.wind * 2.4 - K.lat * 0.5) * h;
    K.latV -= K.latV * 1.5 * h;
    K.lat += K.latV * h;
    K.lat = Math.max(-24, Math.min(24, K.lat));
    const prev = K.line;
    K.line += (Dn - Up) * 7 * h;
    K.line = Math.max(10, Math.min(90, K.line));
    if ((Up && !prevUp) || (Dn && !prevDn)) sndTickSoft();
    prevUp = !!Up; prevDn = !!Dn;
    K.alt = K.line * (0.85 + 0.35 * Math.max(0, K.wind)) - Math.abs(K.lat) * 0.12;
    if (K.alt < 5 || (K.line < 12 && Math.abs(K.lat) > 8)) {
      K.crashed = 1.5;
      sndCrash();
      toast('💥 Diều cắm đầu xuống cỏ — nhặt lên thả lại thôi, không sao!',
        '💥 The kite nose-dived into the grass — relaunch, no big deal!');
    }
    if (K.alt > store.kiteBest) { store.kiteBest = K.alt; save(); }
  }
  let prevUp = false, prevDn = false;
  const _dir = new THREE.Vector3();
  const sndTickSoft = () => blip(700, 900, 0.06, 'sine', 0.06);

  // ---- per-frame: kite placement, tail curl, kids, build/teardown, meter
  let meterT = 0;
  function frame(dt) {
    // step the kids' idle clips — raw charLib spawns are not auto-updated
    for (const k of kids) if (k.p && k.p.char && k.p.char.update) k.p.char.update(dt);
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
          k.mini.position.x += Math.sin(K.t * 0.7 + k.ph) * 0.01;
          k.mini.position.y = 12 + Math.sin(K.t * 0.5 + k.ph) * 2 + k.ph;
          k.mini.rotation.z = Math.sin(K.t * 0.9 + k.ph) * 0.25;
        }
      }
      if (active && kite && p) {
        // straight ahead of the lens and low enough to stay in the picture (it used
        // to fly off to the east, outside the view)
        const cd = ctx.camera.getWorldDirection(_dir), cl = Math.hypot(cd.x, cd.z) || 1, fx = cd.x / cl, fz = cd.z / cl;
        const kx = p.x + fx * 30 - fz * K.lat * 0.7, ky = Math.max(1, 1 + Math.min(K.alt, 60) * 0.13), kz = p.z + fz * 30 + fx * K.lat * 0.7;
        kite.position.set(kx, ky, kz);
        kite.rotation.z = -K.latV * 0.06;
        kite.rotation.y = Math.atan2(p.x - kx, p.z - kz);
        for (let i = 0; i < tail.length; i++) {
          const s = tail[i];
          const f = (i + 1) / tail.length;
          s.position.set(-f * 3.2, -f * 2.2 + Math.sin(K.t * 3 + i * 0.8) * 0.35 * f, Math.sin(K.t * 2.2 + i) * 0.5 * f);
          s.rotation.z = Math.sin(K.t * 3 + i) * 0.5;
        }
        const a = stringGeo.attributes.position;
        a.setXYZ(0, p.x, p.y + 1.3, p.z);
        a.setXYZ(1, kx, ky - 0.8, kz);
        a.needsUpdate = true;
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
    if (on) refreshMeter();
  }
  function refreshMeter() {
    if (!mTxt) return;
    mTxt.textContent = '🪁 Cao ' + Math.round(K.alt) + ' m · Kỷ lục ' + Math.round(store.kiteBest) + ' m · B/Esc ra';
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
    if (e.code === 'Space' && K.crashed > 0) { relaunch(); return true; }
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
    state: () => ({ active, alt: K.alt, line: K.line, lat: K.lat, crashed: K.crashed > 0, best: store.kiteBest }),
  };

  return {
    id: 'danfolk_kite',
    key, start, update, frame,
    helpTitle: '🪁 THẢ DIỀU (KITE)',
    help: [
      { key: 'B', vi: 'Chơi / dừng thả diều ở bãi sông gần cầu Long Biên', en: 'Play / stop kite flying at the riverside spot by Long Bien' },
      { key: '← / →', vi: 'Nghiêng diều sang trái / phải', en: 'Steer the kite left / right' },
      { key: '↑ / ↓', vi: 'Kéo dây cho diều lên cao / thả dây cho xuống', en: 'Reel in to climb / let out to drop' },
      { key: 'Space', vi: 'Thả lại khi diều rơi (không phạt)', en: 'Relaunch after a crash (no penalty)' },
      { key: 'Esc / B', vi: 'Ra khỏi trò chơi', en: 'Exit the game' },
    ],
  };
}