// tro_rongran.js — "Rồng rắn lên mây" (mission 38). Snake game: Minh is the head,
// caught kids grab the shirt behind him. Pure rules below, scene on top.
import { yardScene, dragonHead, silk, vcMat, blobTex } from './hinh_m38.js';
import { cam, tha } from './cam_do.js';
export const KIDS = 14; // kids in the class
const HL = 8.3; // inner fence limit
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
let BSH = null;
function blobMat(K) {   // one soft round shadow shared by everybody, so feet touch the paint
  if (!BSH) BSH = new K.THREE.MeshBasicMaterial({ map: blobTex(K), transparent: true, depthWrite: false, opacity: 0.9 });
  return BSH;
}
function blobShadow(K, g, s) {
  const T = K.THREE;
  if (!sg(K).pln) sg(K).pln = new T.PlaneGeometry(1, 1);
  const m = new T.Mesh(sg(K).pln, blobMat(K));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.scale.setScalar(s || 1); m.renderOrder = 1;
  g.add(m); g.userData.sh = m; return m;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}

// ---------------------------------------------------------------- scene
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const FH = HL + 0.5; // decorative fence half — rules still crash at HL, kids stay inside HL-0.7

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newGame(); st.time = 0; st.won = 0; st.over = false; st.bounce = 0;
  st.vis = {}; st.bfly = {}; st.hin = null; st.silk = null; st.dhead = null;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  st.veh = (s && s.vehicle) || null;   // Minh's scooter parks out of shot for the game
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  if (st.veh && st.veh.group) st.veh.group.visible = false;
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
  const face = Math.atan2(cx, cz);
  // the kindergarten yard itself lives in hinh_m38.js: painted tile floor, pencil-colour
  // fence with the MẦM NON HOA SEN gate, classroom row, slide, seesaw, swing, đu quay,
  // cây bàng trees and a balloon bunch — one animated group, ~15 draw calls total
  st.hin = yardScene(K, FH, OBST);
  st.hin.g.position.set(p0.x, y, p0.z); st.hin.g.rotation.y = face;
  K.ctx.scene.add(st.hin.g); st.mine.push(st.hin.g);
  // the teacher bustles at the gate, waving the class in (she bounces in pose())
  st.co = add((K.realPerson && K.realPerson(0x6fa8dc, 'Cô giáo')) || new T.Group(), 2.6, -(FH - 0.9), face);
  blobShadow(K, st.co, 1.0);
  st.coTag = (K.tag && K.tag('!')) || null;
  if (st.coTag) { st.coTag.scale.multiplyScalar(0.9); K.ctx.scene.add(st.coTag); st.mine.push(st.coTag); }
  // fixed camera, pulled in as close as the whole yard allows: with the bigger kids
  // everyone reads ~1.5x larger than before, gate and classroom row still in frame
  st.stand = { x: p0.x, z: p0.z };
  const cam = at(0, 9.9), look = at(0, 2.0);
  st.camY = y + 9.2;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y, look.z], rongran: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  placeMinh(st, K);
  // Minh wears the paper dragon head; a silk tail flaps behind her (look only)
  try {
    const pg = pl.group, head = pg && pg.getObjectByName && pg.getObjectByName('Head');
    if (head) {
      const hold = new T.Group(); hold.scale.setScalar(0.01);
      let ws = 1; for (let n = head; n; n = n.parent) ws *= n.scale.y;   // world scale above the bone (armature carries 100)
      hold.position.y = 0.14 / (ws || 1);   // bone units: 0.14 m above the neck in world metres
      hold.add(new T.Mesh(dragonHead(K), vcMat(K)));
      head.add(hold); st.dhead = hold;
    }
    st.silk = silk(K);
    st.silk.mesh.position.set(0, 0.86, -0.08); st.silk.mesh.rotation.x = 0.16;
    pg.add(st.silk.mesh);
    blobShadow(K, pg, 1.05);
  } catch (e) { /* headless */ }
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
function addHat(K, g, seed) {   // cap + animal ears: bear / rabbit / cat / fox by seed
  const head = g.getObjectByName('Head'); if (!head) return;
  const T = K.THREE;
  const hold = new T.Group(); hold.scale.setScalar(0.01);
  const col = KSHIRT[(seed * 5 + 3) % KSHIRT.length];
  const cap = new T.Mesh(sg(K).sph, sm(K, col));
  cap.scale.set(0.21, 0.16, 0.21); cap.position.y = 0.2; hold.add(cap);   // small beanie, not a balloon
  const ear = (x, y, z, sc, rz, cone) => {
    const e = new T.Mesh(cone ? new T.CylinderGeometry(0, 0.09, 0.2, 6) : sg(K).sph, sm(K, col));
    e.scale.set(sc[0], sc[1], sc[2]); e.position.set(x, y, z); if (rz) e.rotation.z = rz; hold.add(e);
  };
  const kind = ((seed % 4) + 4) % 4;
  if (kind === 0) { ear(-0.13, 0.3, 0, [0.1, 0.1, 0.1]); ear(0.13, 0.3, 0, [0.1, 0.1, 0.1]); }   // bear
  else if (kind === 1) { ear(-0.08, 0.32, 0, [0.06, 0.22, 0.06], 0.24); ear(0.08, 0.32, 0, [0.06, 0.22, 0.06], -0.24); } // rabbit
  else if (kind === 2) { ear(-0.11, 0.33, 0, [1, 1, 1], 0.3, true); ear(0.11, 0.33, 0, [1, 1, 1], -0.3, true); }          // cat
  else { ear(-0.12, 0.31, 0, [0.07, 0.15, 0.05], 0.5); ear(0.12, 0.31, 0, [0.07, 0.15, 0.05], -0.5); }                    // fox
  head.add(hold);
}
function addPack(K, g, seed) {   // little backpack on the chest bone, like the 'bag' piece
  const chest = g.getObjectByName('Chest'); if (!chest) return;
  const T = K.THREE;
  const hold = new T.Group(); hold.scale.setScalar(0.01);
  const col = [0x4fa3e8, 0x66c26a, 0xf28c28, 0xc77dff][((seed % 4) + 4) % 4];
  const pack = new T.Mesh(new T.BoxGeometry(0.24, 0.28, 0.13), sm(K, col));
  pack.position.set(0, -0.02, -0.17); hold.add(pack);
  const flap = new T.Mesh(new T.BoxGeometry(0.25, 0.09, 0.14), sm(K, 0xf6ecd2));
  flap.position.set(0, 0.09, -0.17); hold.add(flap);
  chest.add(hold);
}
function chainArm(K, g, k) {   // sleeve reaching forward: the kid in front's shirt, held for real
  const T = K.THREE;
  const arm = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.8), sm(K, k.col));
  arm.position.set(0.13, 1.06, 0.44); arm.rotation.x = 0.5;   // thin sleeve sloping down to the next shirt
  arm.visible = false;         // pose() shows it only while the kid rides the chain
  g.add(arm); g.userData.arm = arm;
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
    const hold = new T.Group();
    const box = new T.Mesh(new T.BoxGeometry(0.08, 0.12, 0.06), sm(K, 0xf5f2ea)); hold.add(box);
    const cap = new T.Mesh(sg(K).sph, sm(K, 0x4fa3e8)); cap.scale.setScalar(0.06); cap.position.y = 0.07; hold.add(cap);
    g.userData.milk = hold;
    if (!cam(g, hold, { tay: 'P', diem: [0, 0.02, 0] })) {   // Béo grips the carton; headless fallback:
      hold.scale.setScalar(0.01); hand.add(hold);            // rigid on the wrist bone
    }
  }
}
function kidGroup(st, K, k) {
  let g = st.vis[k.id];
  if (!g) {
    const T = K.THREE;
    g = (K.realPerson && K.realPerson(k.col, k.beo ? 'Béo' : '')) || new T.Group();
    g.scale.setScalar(k.beo ? 1.06 : 0.58 + (k.id % 4) * 0.025);   // nursery children: a good bit over half of Minh's height
    const hd = g.getObjectByName && g.getObjectByName('Head'); if (hd) hd.scale.multiplyScalar(k.beo ? 1.2 : 1.35);   // big heads read as children
    K.ctx.scene.add(g); st.mine.push(g); st.vis[k.id] = g;
    if (k.beo) beoGear(K, g); else { addHat(K, g, k.id); addPack(K, g, k.id); chainArm(K, g, k); }
    blobShadow(K, g, k.beo ? 1.0 : 0.85);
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
    if (g.userData.arm) g.userData.arm.visible = false;                  // not holding anyone while roaming
    if (g.userData.sh) g.userData.sh.rotation.x = -Math.PI / 2 - g.rotation.x;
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
    if (g.userData.arm) g.userData.arm.visible = G.phase !== 'oa';   // shirts held for real
    if (g.userData.sh) g.userData.sh.rotation.x = -Math.PI / 2 - g.rotation.x;
  }
  if (st.hin) st.hin.update(st.time);   // seesaw rocking, đu quay spinning, swing, balloons
  if (st.co) {   // the teacher bustles at the gate: little bounce + wobble, '!' over her head
    st.co.position.y = f.y + Math.abs(Math.sin(st.time * 5)) * 0.05;
    st.co.rotation.z = Math.sin(st.time * 5) * 0.05;
    if (st.coTag) {
      st.coTag.position.set(st.co.position.x, f.y + 2.15 + Math.sin(st.time * 3) * 0.08, st.co.position.z);
      st.coTag.visible = !st.won;
    }
  }
  if (st.silk) st.silk.update(st.time, speedOf(G));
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
  const G = (st && st.G) || { line: [] }, n = G.line.length;
  return {
    prog: n > KIDS ? (en ? 'The whole class is here!' : 'Đủ cả lớp rồi!')
      : n === KIDS ? (en ? '14/14 · one more kid!' : 'Đủ 14/14 · còn một cháu nữa!')
      : (en ? 'Class ' + n + '/' + KIDS : 'Cả lớp ' + n + '/' + KIDS),
    bar: Math.min(1, n / KIDS),
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) { st.off(); st.off = () => {}; }
  if (K.ctx.freeCam && K.ctx.freeCam.rongran) K.ctx.freeCam = null;
  for (const id in st.vis || {}) { const g = st.vis[id]; if (!g) continue;   // milk carton off Béo's fist first
    if (g.userData.milk) { tha(g.userData.milk); g.userData.milk = null; }
    if (g.parent) g.parent.remove(g); }
  st.vis = {}; st.bfly = {};
  if (st.veh && st.veh.group) st.veh.group.visible = true;   // the scooter comes back
  if (st.silk) {
    try { if (st.silk.mesh.parent) st.silk.mesh.parent.remove(st.silk.mesh); st.silk.dispose(); } catch (e) { /* headless */ }
    st.silk = null;
  }
  if (st.dhead) {
    try { if (st.dhead.parent) st.dhead.parent.remove(st.dhead); } catch (e) { /* headless */ }
    st.dhead = null;
  }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m && m.parent) m.parent.remove(m);
  const pl = K.ctx.player, ps = pl && pl.state;   // home to the giver spot, unless he fainted
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 40) {
    try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ }
  }
  st.mine = []; st.drops = [];
  try { pl.camera.snap = true; } catch (e) { /* headless */ }
}
export const troRongRan = { init, tick, hud, key: () => false, end };