// tro_rongran.js — "Rồng rắn lên mây" (mission 38). Snake game: Minh is the head,
// caught kids grab the shirt behind him. Pure rules below, scene on top.
export const KIDS = 14; // kids in the class
const HL = 8.3; // inner fence limit
const Y = HL + 1.2; // yard half
const SP = 0.92; // spacing between kids in the chain
const CATCH_R = 1.35;
const OBST = [ // stone benches
  { x: -4.4, z: -4.2, r: 1.15 }, { x: 4.4, z: -4.2, r: 1.15 },
  { x: -4.4, z: 4.2, r: 1.15 }, { x: 4.4, z: 4.2, r: 1.15 },
];
const KSHIRT = [0xff5d5d, 0x4fa3e8, 0xffd23f, 0x66c26a, 0xc77dff, 0xff9f45, 0x5fd0c5,
  0xf78fb3, 0x3ad5a0, 0x8a6fd1, 0xf2a65a, 0x4fb3bf, 0xe0567a, 0x7fd8ff];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function speedOf(G) { return 3.7 + 1.7 * Math.min(1, G.line.length / KIDS); }

function spawnKid(G) {
  for (let tries = 0; tries < 24; tries++) {
    const x = (G.rnd() * 2 - 1) * (HL - 1.2), z = (G.rnd() * 2 - 1) * (HL - 1.2);
    if (Math.hypot(x - G.head.x, z - G.head.z) < 4) continue;
    if (OBST.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.9)) continue;
    const k = { id: G.nid++, x, z, h: G.rnd() * 6.28, spd: 1.1 + G.rnd() * 0.75,
      t: 0, reT: 0, pause: 0, tx: x, tz: z, flee: 0,
      butterfly: G.rnd() < 0.34, col: KSHIRT[G.kids.length % KSHIRT.length] };
    G.kids.push(k); return k;
  }
  return spawnKid(G);
}

function spawnBeo(G) {
  const edge = Math.floor(G.rnd() * 4); // shuffle in from a fence edge
  const p = [[-7, -7], [7, -7], [-7, 7], [7, 7]][edge];
  const b = { id: G.nid++, x: p[0], z: p[1], h: Math.atan2(-p[0], -p[1]), spd: 0.75,
    t: 0, reT: 0, pause: 0, tx: 0, tz: 0, flee: 0, beo: true, col: 0xffb84d };
  b.tx = (G.rnd() * 2 - 1) * 5; b.tz = (G.rnd() * 2 - 1) * 5;
  G.kids.push(b); return b;
}

export function newGame(rnd) {
  const G = { rnd: rnd || Math.random, t: 0, phase: 'play', oaT: 0, inv: 1.2, shake: 0,
    head: { x: 0, z: 6.5 }, dir: { x: 0, z: -1 }, path: [], line: [], kids: [], nid: 1,
    ev: [], over: '', beoIn: false, spawnT: 0.9, obst: OBST, hl: HL, tail: [] };
  for (let i = 0; i < 3; i++) spawnKid(G);
  return G;
}

export function turn(G, dx, dz) {
  if (G.over || G.phase !== 'play') return;
  if (dx === -G.dir.x && dz === -G.dir.z) return; // no 180 reversal
  G.dir = { x: dx, z: dz };
}

// sample the tail at arc distances i*SP behind the head, along Minh's exact path
export function tailPts(G) {
  const pts = [], path = G.path;
  if (!G.line.length || path.length < 2) return pts;
  let px = G.head.x, pz = G.head.z, acc = 0, target = SP, pi = path.length - 1;
  while (pi >= 0 && target <= G.line.length * SP + 1e-6) {
    const q = path[pi], seg = Math.hypot(q.x - px, q.z - pz);
    if (acc + seg >= target) {
      const k = seg > 1e-6 ? (target - acc) / seg : 0;
      pts.push({ x: px + (q.x - px) * k, z: pz + (q.z - pz) * k });
      target += SP;
    } else { acc += seg; px = q.x; pz = q.z; pi--; }
  }
  while (pts.length < G.line.length) pts.push({ x: px, z: pz });
  return pts;
}

function trimPath(G) {
  const need = G.line.length * SP + 2.0;
  let len = 0, cut = 0;
  for (let i = G.path.length - 1; i > 0; i--) {
    len += Math.hypot(G.path[i].x - G.path[i - 1].x, G.path[i].z - G.path[i - 1].z);
    if (len >= need) { cut = i - 1; break; }
  }
  if (cut > 0) G.path.splice(0, cut);
}

function crash(G, why) {
  if (G.inv > 0 || G.phase !== 'play' || G.over) return;
  G.phase = 'oa'; G.oaT = 1.2;
  G.head.x = clamp(G.head.x, -(HL - 0.5), HL - 0.5);
  G.head.z = clamp(G.head.z, -(HL - 0.5), HL - 0.5);
  G.ev.push(['oa', G.head.x, G.head.z, why]);
}

function stepKid(G, k, h) {
  k.t += h;
  if (k.flee > 0) k.flee -= h;
  // panic: Minh close by, the kid sprints straight away (predictable = catchable)
  const pd = Math.hypot(G.head.x - k.x, G.head.z - k.z);
  if (!k.beo && k.flee <= 0 && pd < 2.6) {
    const want = Math.atan2(k.x - G.head.x, k.z - G.head.z);
    let da = want - k.h; da = Math.atan2(Math.sin(da), Math.cos(da));
    k.h += clamp(da, -5 * h, 5 * h);
    const v = k.spd * 1.35;
    k.x += Math.sin(k.h) * v * h;
    k.z += Math.cos(k.h) * v * h;
    if (Math.abs(k.x) > HL - 0.7) { k.x = clamp(k.x, -(HL - 0.7), HL - 0.7); k.h += 2.2 * h * Math.sign(k.x || 1); }
    if (Math.abs(k.z) > HL - 0.7) { k.z = clamp(k.z, -(HL - 0.7), HL - 0.7); k.h += 2.2 * h * Math.sign(k.z || 1); }
    for (const o of OBST) {
      const d = Math.hypot(k.x - o.x, k.z - o.z);
      if (d < o.r + 0.55) {
        const nx = (k.x - o.x) / (d || 1), nz = (k.z - o.z) / (d || 1);
        k.x = o.x + nx * (o.r + 0.55); k.z = o.z + nz * (o.r + 0.55);
        k.h = Math.atan2(nx, nz);
      }
    }
    return;
  }
  if (k.pause > 0) { k.pause -= h; return; }
  if (Math.hypot(k.tx - k.x, k.tz - k.z) < 0.7 || k.t > k.reT) {
    const sp = k.beo ? 3 : 6 + G.rnd() * 6, a = G.rnd() * 6.28;
    k.tx = clamp(k.x + Math.cos(a) * sp, -(HL - 1), HL - 1);
    k.tz = clamp(k.z + Math.sin(a) * sp, -(HL - 1), HL - 1);
    k.reT = k.t + (k.beo ? 5 + G.rnd() * 4 : 1.5 + G.rnd() * 3);
    if (!k.beo && G.rnd() < 0.28) k.pause = 0.3 + G.rnd() * 0.9; // hide behind a bench
  }
  const want = Math.atan2(k.tx - k.x, k.tz - k.z);
  let da = want - k.h; da = Math.atan2(Math.sin(da), Math.cos(da));
  const tr = (k.flee > 0 ? 5 : 2.6) * h;
  k.h += clamp(da, -tr, tr);
  const v = k.spd * (k.flee > 0 ? 1.5 : 1) * (k.butterfly ? 1.15 + 0.35 * Math.sin(k.t * 5 + k.id) : 1);
  k.x += Math.sin(k.h) * v * h;
  k.z += Math.cos(k.h) * v * h;
  if (Math.abs(k.x) > HL - 0.7) { k.x = clamp(k.x, -(HL - 0.7), HL - 0.7); k.tx = -k.tx; }
  if (Math.abs(k.z) > HL - 0.7) { k.z = clamp(k.z, -(HL - 0.7), HL - 0.7); k.tz = -k.tz; }
  for (const o of OBST) { // slide around benches and pots
    const d = Math.hypot(k.x - o.x, k.z - o.z);
    if (d < o.r + 0.55) {
      const nx = (k.x - o.x) / (d || 1), nz = (k.z - o.z) / (d || 1);
      k.x = o.x + nx * (o.r + 0.55); k.z = o.z + nz * (o.r + 0.55);
      k.h = Math.atan2(nx, nz);
    }
  }
}

export function step(G, h) {
  if (G.over) return;
  G.t += h;
  if (G.inv > 0) G.inv -= h;
  if (G.shake > 0) G.shake -= h;
  if (G.phase === 'oa') {
    G.oaT -= h;
    if (G.oaT <= 0) { // the line falls, last 5 kids scatter, recatch from here
      const pts = tailPts(G), rel = Math.min(5, G.line.length), scat = [];
      for (let i = 0; i < rel; i++) {
        const k = G.line.pop(), p = pts[pts.length - 1 - i] || G.head;
        scat.push(p);
        k.x = p.x; k.z = p.z; k.spd = Math.max(k.spd, 1.3); k.flee = 1.0; k.pause = 0;
        k.tx = k.x; k.tz = k.z; k.reT = k.t + 2;
        G.kids.push(k);
      }
      G.ev.push(['scat', scat.length]);
      // Béo only joins a full class: the line broke, so he slips away until all 14 are back
      if (G.beoIn) { const b = G.kids.findIndex((k) => k.beo); if (b >= 0) G.ev.push(['beodi', G.kids.splice(b, 1)[0].id]); G.beoIn = false; }
      G.phase = 'play'; G.inv = 1.5;
      // face back into the yard so the snake does not grind the fence again at once
      G.dir = Math.abs(G.head.x) > Math.abs(G.head.z)
        ? { x: -Math.sign(G.head.x), z: 0 } : { x: 0, z: -Math.sign(G.head.z) };
    }
  } else {
    const v = speedOf(G);
    G.head.x += G.dir.x * v * h;
    G.head.z += G.dir.z * v * h;
    const last = G.path[G.path.length - 1];
    if (!last || Math.hypot(G.head.x - last.x, G.head.z - last.z) >= 0.18)
      G.path.push({ x: G.head.x, z: G.head.z });
    trimPath(G);
    G.tail = tailPts(G);
    if (Math.abs(G.head.x) > HL || Math.abs(G.head.z) > HL) crash(G, 'rao');
    else for (const o of OBST)
      if (Math.hypot(G.head.x - o.x, G.head.z - o.z) < o.r + 0.3) { crash(G, 'vat'); break; }
    if (G.phase === 'play' && G.inv <= 0 && G.line.length > 3)
      for (let i = 2; i < G.tail.length; i++) // skip the two kids right behind
        if (Math.hypot(G.head.x - G.tail[i].x, G.head.z - G.tail[i].z) < 0.62) { crash(G, 'duoi'); break; }
    if (G.phase === 'play')
      for (let i = 0; i < G.kids.length; i++) {
        const k = G.kids[i];
        if (Math.hypot(G.head.x - k.x, G.head.z - k.z) < (k.beo ? 1.3 : CATCH_R)) {
          G.kids.splice(i, 1);
          G.ev.push(['bat', k.x, k.z, k.beo ? 1 : 0]);
          if (k.beo) { G.line.push(k); G.tail = tailPts(G); G.over = 'win'; G.ev.push('win'); }
          else {
            G.line.push(k);
            if (G.line.length >= KIDS && !G.beoIn) { G.beoIn = true; spawnBeo(G); G.ev.push('beo'); }
          }
          break;
        }
      }
  }
  for (const k of G.kids) stepKid(G, k, h);
  if (G.phase === 'play' && !G.over) { // always keep 3 kids on the field
    const uncaught = KIDS - G.line.length;
    let roam = 0;
    for (const k of G.kids) if (!k.beo) roam++;
    if (roam < Math.min(3, uncaught)) {
      G.spawnT -= h;
      if (G.spawnT <= 0) { spawnKid(G); G.spawnT = 0.9; }
    }
  }
}

// --- tiny beeps, same guard style as tro_dapchuot.js ---
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- shared geometry (module cache, survives replays)
let SG = null;
function sg(K) {
  if (!SG) {
    const T = K.THREE;
    SG = { sph: new T.SphereGeometry(0.5, 10, 8), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12), mats: {} };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}

// ---------------------------------------------------------------- scene
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const FLOWERS = [0xff6b81, 0xffd23f, 0xf5f0e6, 0xc77dff];

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newGame(); st.time = 0; st.won = 0; st.over = false; st.bounce = 0;
  st.vis = {}; st.bfly = {}; st.bal = [];
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  // open ground by the lake, same anchor as tro_dapchuot: brick yard + low hedge fence
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  st.at = at;
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const faceC = (u, c) => { const p = at(u, c); return Math.atan2(p0.x - p.x, p0.z - p.z); };
  const face = Math.atan2(cx, cz);
  const box = (w, h, d, col, u, c, yy, ry) => add(new T.Mesh(new T.BoxGeometry(w, h, d), sm(K, col)), u, c, ry == null ? face : ry, yy);
  // brick ground with tile lines so movement reads clearly
  box(Y * 2, 0.1, Y * 2, 0xb0714c, 0, 0, 0);
  box(Y * 2 - 1, 0.02, Y * 2 - 1, 0xc07d55, 0, 0, 0.055);
  for (let i = -3; i <= 3; i++) { box(0.06, 0.012, Y * 2 - 1, 0xa96a48, i * 2.6, 0, 0.07); box(Y * 2 - 1, 0.012, 0.06, 0xa96a48, 0, i * 2.6, 0.07); }
  // low flower hedge fence on all four sides
  for (const sgn of [-1, 1]) {
    box(Y * 2 + 0.6, 0.62, 0.5, 0x3f7d3e, 0, sgn * Y, 0.31);
    box(0.5, 0.62, Y * 2 + 0.6, 0x3f7d3e, sgn * Y, 0, 0.31);
    for (let i = 0; i < 7; i++) {
      const u = -7.8 + i * 2.6;
      const f1 = new T.Mesh(sg(K).sph, sm(K, FLOWERS[i % 4])); f1.scale.setScalar(0.34); add(f1, u, sgn * Y, 0, 0.72);
      const f2 = new T.Mesh(sg(K).sph, sm(K, FLOWERS[(i + 2) % 4])); f2.scale.setScalar(0.34); add(f2, sgn * Y, u, 0, 0.72);
    }
  }
  // stone benches at the four bench obstacles, flower pots at the pot obstacles
  for (const o of OBST) {
    if (o.r > 1) {
      const b = new T.Group();
      const seat = new T.Mesh(new T.BoxGeometry(2.0, 0.12, 0.55), sm(K, 0x8d929c)); seat.position.y = 0.44; b.add(seat);
      const bk = new T.Mesh(new T.BoxGeometry(2.0, 0.46, 0.1), sm(K, 0x8d929c)); bk.position.set(0, 0.72, -0.24); b.add(bk);
      for (const lx of [-0.8, 0.8]) { const lg = new T.Mesh(new T.BoxGeometry(0.14, 0.44, 0.5), sm(K, 0x6f747d)); lg.position.set(lx, 0.22, 0); b.add(lg); }
      add(b, o.x, o.z, faceC(o.x, o.z));
    } else {
      const pot = new T.Mesh(sg(K).cyl, sm(K, 0xb5651d)); pot.scale.set(1.05, 0.5, 1.05); add(pot, o.x, o.z, 0, 0.25);
      for (let i = 0; i < 2; i++) {
        const fl = new T.Mesh(sg(K).sph, sm(K, FLOWERS[(i + 1) % 4])); fl.scale.setScalar(0.4);
        add(fl, o.x + (i ? 0.22 : -0.2), o.z + (i ? -0.15 : 0.18), 0, 0.62);
      }
    }
  }
  // corner slide + balloons, pure decoration tucked against the fence
  const slide = new T.Group();
  for (const lx of [-0.4, 0.4]) { const rail = new T.Mesh(new T.BoxGeometry(0.09, 1.5, 0.09), sm(K, 0xd8483c)); rail.position.set(lx, 0.75, -0.7); slide.add(rail); }
  const plat = new T.Mesh(new T.BoxGeometry(1.0, 0.1, 0.8), sm(K, 0x4fa3e8)); plat.position.y = 1.45; slide.add(plat);
  const chute = new T.Mesh(new T.BoxGeometry(0.72, 0.08, 2.3), sm(K, 0xffd23f)); chute.position.set(0, 0.8, 0.55); chute.rotation.x = 0.62; slide.add(chute);
  add(slide, -Y - 1.8, -5, faceC(-Y - 1.8, -5) + Math.PI);
  for (let i = 0; i < 3; i++) {
    const bl = new T.Mesh(sg(K).sph, sm(K, [0xff5d5d, 0x4fa3e8, 0xffd23f][i])); bl.scale.set(0.55, 0.65, 0.55);
    const u = Y + 1.3 + i * 0.7, c = -6, hgt = 1.7 + i * 0.25;
    add(bl, u, c, 0, hgt);
    const str = new T.Mesh(sg(K).cyl, sm(K, 0xdddddd)); str.scale.set(0.02, hgt - 0.2, 0.02); add(str, u, c, 0, (hgt - 0.2) / 2 + 0.1);
    st.bal.push({ m: bl, h: hgt, o: i * 2.1 });
  }
  // the teacher watches from the fence edge; the class runs around her yard
  st.co = add((K.realPerson && K.realPerson(0x6fa8dc, 'Cô giáo')) || new T.Group(), Y + 1.5, 3.2, faceC(Y + 1.5, 3.2));
  // fixed camera: the whole 26x26 yard fills the screen, Minh is the head of the snake
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 11.4), look = at(0, 0.9);
  st.camY = y + 14.2;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y, look.z], rongran: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  placeMinh(st, K);
}

// ---------------------------------------------------------------- keys (only the four arrows are swallowed)
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const d = DIRS[e.code];
    if (st.over || (K.ctx.state && K.ctx.state.paused) || !d) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) turn(st.G, d[0], d[1]);
  };
  window.addEventListener('keydown', kd, true);
  return () => window.removeEventListener('keydown', kd, true);
}

// Minh walks for her: he never stops, the arrows only steer
function placeMinh(st, K) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s || !st.f) return;
  const G = st.G, f = st.f;
  const wx = f.x + f.ux * G.head.x + f.cx * G.head.z;
  const wz = f.z + f.uz * G.head.x + f.cz * G.head.z;
  const dx = f.ux * G.dir.x + f.cx * G.dir.z, dz = f.uz * G.dir.x + f.cz * G.dir.z;
  const hd = Math.atan2(dx, dz), v = speedOf(G);
  s.x = wx; s.z = wz; s.heading = hd; s.vx = dx * v; s.vz = dz * v; s.speed = v;
  try { pl.group.position.x = wx; pl.group.position.z = wz; } catch (e) { /* headless */ }
  pl.group.rotation.y = hd;
}

// ---------------------------------------------------------------- fx
function word(st, K, text, p, h, sc) {
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x, st.f.y + h, p.z); m.scale.multiplyScalar(sc || 1.5);
  m.userData.v = [0, 3.0, 0]; m.userData.t = 0.7;
  K.ctx.scene.add(m); st.drops.push(m);
}
// head/hand bones carry scale 100 and the wrapper 0.01 cancels it, so everything
// added under them is in metres (same rule as story_cast piece())
function addHat(K, g, seed) {
  const head = g.getObjectByName('Head'); if (!head) return;
  const hold = new K.THREE.Group(); hold.scale.setScalar(0.01);
  const cap = new K.THREE.Mesh(sg(K).sph, sm(K, KSHIRT[(seed * 5 + 3) % KSHIRT.length]));
  cap.scale.set(0.34, 0.3, 0.34); cap.position.y = 0.17; hold.add(cap);
  head.add(hold);
}
function beoGear(K, g) {   // rabbit-ear hat + milk carton, local to this mission only
  const T = K.THREE, head = g.getObjectByName('Head'), hand = g.getObjectByName('HandR');
  if (head) for (const s of [-1, 1]) {
    const hold = new T.Group(); hold.scale.setScalar(0.01);
    const ear = new T.Mesh(sg(K).sph, sm(K, 0xf6f2ea));
    ear.scale.set(0.1, 0.34, 0.1); ear.position.set(s * 0.055, 0.3, -0.01); ear.rotation.z = s * 0.22; hold.add(ear);
    head.add(hold);
  }
  if (hand) {
    const hold = new T.Group(); hold.scale.setScalar(0.01);
    const box = new T.Mesh(new T.BoxGeometry(0.08, 0.12, 0.06), sm(K, 0xf5f2ea)); hold.add(box);
    const cap = new T.Mesh(sg(K).sph, sm(K, 0x4fa3e8)); cap.scale.setScalar(0.06); cap.position.y = 0.07; hold.add(cap);
    hand.add(hold);
  }
}
function kidGroup(st, K, k) {
  let g = st.vis[k.id];
  if (!g) {
    const T = K.THREE;
    g = (K.realPerson && K.realPerson(k.col, k.beo ? 'Béo' : '')) || new T.Group();
    g.scale.setScalar(k.beo ? 1.05 : 0.88);
    const hd = g.getObjectByName && g.getObjectByName('Head'); if (hd) hd.scale.multiplyScalar(k.beo ? 1.25 : 1.55);   // big heads read as children
    K.ctx.scene.add(g); st.mine.push(g); st.vis[k.id] = g;
    if (k.beo) beoGear(K, g); else addHat(K, g, k.id);
  }
  return g;
}
function onEv(e, st, K) {
  if (e === 'win') {
    st.won = 0.01; K.cue('ĐỦ CẢ LỚP!', 'THE WHOLE CLASS!', '#7dff9a', 1.4, 0.8);
    snd(K, 520, 780, 0.14, 0.08, 'triangle');
    setTimeout(() => snd(K, 660, 990, 0.16, 0.08, 'triangle'), 140);
    setTimeout(() => snd(K, 880, 1320, 0.3, 0.09, 'triangle'), 300);
    return;
  }
  if (typeof e === 'string') {
    if (e === 'beo') {
      snd(K, 300, 520, 0.3, 0.06, 'triangle');
      K.cue('CÒN MỘT CHÁU NỮA!', 'ONE MORE KID!', '#ffe14a', 1.4, 0.7);
    }
    return;
  }
  if (e[0] === 'beodi') { const g = st.vis[e[1]]; if (g) g.visible = false; return; }
  if (e[0] === 'bat') {
    word(st, K, 'Hi hi', st.at(e[1], e[2]), 1.9, 1.7);
    snd(K, 900, 1300, 0.07, 0.05, 'sine');
    setTimeout(() => snd(K, 1200, 1600, 0.07, 0.045, 'sine'), 80);
    if (e[3]) snd(K, 400, 800, 0.25, 0.07, 'triangle');
  } else if (e[0] === 'oa') {
    K.cue('OÀ!', 'OOPS!', '#ff9d5c', 0.9, 1.0);
    st.G.shake = 0.45; st.bounce = 0.2;
    snd(K, 420, 70, 0.5, 0.11, 'sawtooth');
  }
}

// ---------------------------------------------------------------- pose
function pose(st, K, h) {
  const G = st.G, f = st.f, T = K.THREE, at = st.at;
  st.time += h;
  for (const k of G.kids) {   // roamers: running, hiding, chasing butterflies
    const g = kidGroup(st, K, k), p = at(k.x, k.z);
    g.position.set(p.x, f.y, p.z); if (g.rotation.x) g.rotation.x = 0;   // back on their feet after a fall
    if (k.butterfly) {
      let b = st.bfly[k.id];
      if (!b) { b = new T.Mesh(sg(K).sph, sm(K, 0xfff2a8)); b.scale.set(0.17, 0.1, 0.13); K.ctx.scene.add(b); st.mine.push(b); st.bfly[k.id] = b; }
      b.visible = true; const a = st.time * 6 + k.id;
      b.position.set(p.x + Math.cos(a) * 0.5, f.y + 1.05 + Math.sin(a * 1.7) * 0.15, p.z + Math.sin(a) * 0.5);
    }
  }
  const pts = G.tail.length ? G.tail : tailPts(G);
  for (let i = 0; i < G.line.length; i++) {   // the chain: one kid per tail point, bouncing in rhythm
    const k = G.line[i], g = kidGroup(st, K, k), p = pts[i] || G.head, wp = at(p.x, p.z);
    if (st.bfly[k.id]) st.bfly[k.id].visible = false;
    let yy = f.y;
    if (G.phase === 'oa') {   // the whole line falls over
      const q = Math.min(1, (1.2 - G.oaT) / 0.3);
      g.rotation.x = (i % 2 ? 1 : -1) * 1.45 * q;
      yy = f.y + 0.1;
    } else if (g.rotation.x !== 0) {
      g.rotation.x = Math.max(0, g.rotation.x - h * 4);
    } else {
      yy = f.y + Math.abs(Math.sin(st.time * 9 - i * 0.65)) * 0.055;
    }
    g.position.set(wp.x, yy, wp.z);
  }
  for (const b of st.bal) b.m.position.y = f.y + b.h + Math.sin(st.time * 2 + b.o) * 0.09;
  st.cam.p[1] = st.camY + st.bounce + (G.shake > 0 ? (Math.random() - 0.5) * 0.5 * G.shake : 0);
  st.bounce = Math.max(0, st.bounce - h * 0.9);
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0 || m.position.y < f.y) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
}

export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; if (!G) return;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  if (st.won) { st.won += h; if (st.won > 2) { st.over = true; if (st.off) st.off(); st.off = null; K.succeed(); return; } }
  placeMinh(st, K); pose(st, K, h);
}
export function hud(st, def, en) {
  const G = (st && st.G) || { line: [] };
  return {
    prog: en ? 'Class ' + G.line.length + '/' + KIDS : 'Cả lớp ' + G.line.length + '/' + KIDS,
    bar: G.line.length / KIDS,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) { st.off(); st.off = () => {}; }
  if (K.ctx.freeCam && K.ctx.freeCam.rongran) K.ctx.freeCam = null;
  for (const id in st.vis || {}) { const g = st.vis[id]; if (g && g.parent) g.parent.remove(g); }
  st.vis = {}; st.bfly = {}; st.bal = [];
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m && m.parent) m.parent.remove(m);
  const pl = K.ctx.player, ps = pl && pl.state;   // home to the giver spot, unless he fainted
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 40) {
    try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ }
  }
  st.mine = []; st.drops = [];
  try { pl.camera.snap = true; } catch (e) { /* headless */ }
}
export const troRongRan = { init, tick, hud, key: () => false, end };