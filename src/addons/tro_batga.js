// tro_batga.js — ch1m3 "Gà sổng chuồng": three chickens escape ông Tài's coop
// in the Bát Tràng pottery village yard (VIEC battrang #2). Minh chases ON FOOT
// between the drying racks and the glazed jars; close in and press Space to
// lunge FORWARD (arms reach, body lunges): hit = caught and stood up at once,
// miss = belly-down for ~0.5 s then push up with hands while the chicken jumps
// aside. A lunging/chasing chicken that knocks a glazed jar shatters it (fun only).
// Catch all 3 -> ông Tài counts -> the neighbour rushes out shouting "Trộm gà!" -> win.
import { shadowUnder, chickenProp as henProp } from './hinh_m03.js';
import { createMuon } from './muon_xe.js';
import { cam, tha } from './cam_do.js';
export const chickenProp = henProp;
const N = 3, ROAM_R = 16;                  // roam radius around ông Tài (village yard)
const POUNCE_R = 2.4, PECK_R = 3.4;        // lunge reach (wider while the chicken pecks)
const PANIC_R = 7, CALM_R = 15, PANIC_MAX = 3.6;
const FALL_T = 0.5, DIVE_T = 0.4;          // belly-down time (owner: ~0.5 s) / lunge time
const CRUISE = [1.7, 2.0, 2.3];            // under walk speed 2.4; each chicken a bit faster
const PANIC_V = [3.2, 3.6, 4.0];           // under run speed 5.0 but still hard to catch
const PECK_P = [0.22, 0.18, 0.15];         // chance per second to stop and peck

const CH_COLS = [[0xf6f1e6, 0xb08a3e], [0xc98a4b, 0x5a3a1e], [0xa8432c, 0x2e5a4a]];

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const stateOf = (K) => K.ctx && K.ctx.player && K.ctx.player.state;

// ---------------------------------------------------------------- free ground
// The road-node graph is far too sparse around Hàng Mã (the spot sits mid-block),
// so build a small occupancy grid from city colliders: chickens only ever move
// onto free cells — roads, pavements and alley gaps, never through houses.
const CELL = 1, HALF = 30;
function makeGrid(st, K) {
  const n = HALF * 2 + 1, blocked = new Uint8Array(n * n);
  const coll = K.ctx.city && K.ctx.city.colliders && K.ctx.city.colliders.query
    ? K.ctx.city.colliders.query(st.cx, st.cz, HALF + 6) : null;
  if (coll) for (const b of coll) {
    if (!b || b.maxy < 0.6) continue;                       // flat paint/curbs don't block
    const x0 = b.minx - 0.45, x1 = b.maxx + 0.45, z0 = b.minz - 0.45, z1 = b.maxz + 0.45;
    for (let iz = 0; iz < n; iz++) {
      const z = st.cz + (iz - HALF) * CELL; if (z < z0 || z > z1) continue;
      for (let ix = 0; ix < n; ix++) {
        const x = st.cx + (ix - HALF) * CELL;
        if (x >= x0 && x <= x1) blocked[iz * n + ix] = 1;
      }
    }
  }
  return { blocked, n };
}
function freeAt(st, x, z) {
  const g = st.grid; if (!g) return true;
  const ix = Math.round((x - st.cx) / CELL) + HALF, iz = Math.round((z - st.cz) / CELL) + HALF;
  if (ix < 0 || iz < 0 || ix >= g.n || iz >= g.n) return false;
  return !g.blocked[iz * g.n + ix];
}
function freeSpotNear(st, x, z, r) {                        // nearest free cell within r metres
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * 6.28, d = (0.2 + Math.random() * 0.8) * r;
    const nx = x + Math.sin(a) * d, nz = z + Math.cos(a) * d;
    if (freeAt(st, nx, nz)) return { x: nx, z: nz };
  }
  return { x, z };
}
function roamTarget(st) {                                   // random wander point near Tài
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * 6.28, r = 3 + Math.random() * 9;
    const x = st.cx + Math.sin(a) * r, z = st.cz + Math.cos(a) * r;
    if (freeAt(st, x, z)) return { x, z };
  }
  return freeSpotNear(st, st.cx, st.cz, 4);
}
// chickens are kho models (KHO.md): ga is a rigged chicken, clone as-is (bake
// would destroy the rig); hand-made chickenProp only as a last-resort fallback
let muon = null;
function spawnChickens(st, K) {
  st.chickens = [];
  if (!muon) muon = createMuon(K.ctx);
  for (let i = 0; i < N; i++) {
    const c = { i, col: CH_COLS[i][0], caught: false, stt: 'roam', t: 0, v: 0, h: Math.random() * 6.28, dartCd: 0, ph2: Math.random() * 6, hopT: 0, jolt: 0, newT: true, g: null };
    const a = Math.random() * 6.28, r = 4 + Math.random() * 7;
    const sp = freeSpotNear(st, st.cx + Math.sin(a) * r, st.cz + Math.cos(a) * r, 3);
    c.x = sp.x; c.z = sp.z;
    const tg = roamTarget(st); c.tx = tg.x; c.tz = tg.z;
    const place = (g) => { c.g = g; g.position.set(c.x, 0, c.z); g.rotation.y = c.h; K.addProp(g, c.x, c.z); };
    muon.get('kho/ga', (m) => {
      if (m) {
        const cl = muon.clips('kho/ga'), pick = (n) => cl.find((a) => a.name.endsWith('|' + n));
        if (cl.length) {
          c.mix = new K.THREE.AnimationMixer(m); c.act = {};
          for (const n of ['idle', 'pecking', 'walking']) { const a = pick(n); if (a) c.act[n] = c.mix.clipAction(a); }
        }
        // the model looks down -Z and stands off its own origin: turn it to +Z (the way the
        // game walks) and put its feet on the spot, measured on the posed mesh
        const w = new K.THREE.Group(); m.rotation.y += Math.PI; w.add(m);
        if (c.act && c.act.idle) { c.act.idle.play(); c.cur = c.act.idle; c.mix.update(0); }
        w.updateMatrixWorld(true);
        const bx = new K.THREE.Box3().setFromObject(m, true), mid = bx.getCenter(new K.THREE.Vector3());
        m.position.x -= mid.x; m.position.z -= mid.z; m.position.y -= bx.min.y;
        place(w); return;
      }
      const p = chickenProp(K, CH_COLS[i][0], CH_COLS[i][1]);   // fallback: old hand-made prop
      c.legs = p.legs; c.wings = p.wings; c.head = p.head; c.body = p.body; c.shadow = p.shadow;
      place(p.g);
    });
    st.chickens.push(c);
  }
}

// ---------------------------------------------------------------- run / anim
function doPanic(c, st, K) {
  if (c.stt === 'panic' || c.caught) return;
  c.stt = 'panic'; c.t = 0;
  c.jolt = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4);  // sharp change of course
  c.hopT = 0.35;
  if (st.quacCd <= 0) { st.quacCd = 0.8; quac(K); }
}
function stepChicken(c, h, st, K) {
  if (c.caught) { holdStep(c, h, st, K); return; }
  const s = stateOf(K);
  const dp = s ? Math.hypot(s.x - c.x, s.z - c.z) : 99;
  c.t += h; c.dartCd = Math.max(0, c.dartCd - h);
  if (c.stt === 'panic') {
    if (dp < 3.2 && c.dartCd <= 0) {                 // cornered: leap aside, jolt course
      c.dartCd = 1.3; c.hopT = 0.35;
      c.jolt = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.4);
    }
    if (dp > CALM_R || c.t > PANIC_MAX) { c.stt = 'roam'; c.t = 0; c.newT = true; }
    if (Math.random() < 0.8 * h) featherBurst(st, K, c.x, c.z, 2, c.col);  // flapping sheds a feather
  } else if (c.stt === 'roam') {
    if (dp < PANIC_R) doPanic(c, st, K);
    else if (Math.random() < PECK_P[c.i] * h) { c.stt = 'peck'; c.t = 0; c.peckDur = 1.6 + Math.random() * 1.9; }
  } else if (c.stt === 'peck') {
    if (dp < 2.6) doPanic(c, st, K);
    else if (c.t > c.peckDur) { c.stt = 'roam'; c.t = 0; c.newT = true; }
  }
  const want = c.stt === 'panic' ? PANIC_V[c.i] : c.stt === 'peck' ? 0 : CRUISE[c.i];
  c.v += (want - c.v) * Math.min(1, 5 * h);
  if (c.v > 0.05) {
    let th;
    if (c.stt === 'panic' && s) {
      c.jolt *= 1 - Math.min(1, 1.5 * h);
      th = Math.atan2(c.x - s.x, c.z - s.z) + c.jolt;
    } else {
      if (c.newT || Math.hypot(c.tx - c.x, c.tz - c.z) < 1.2 || c.t > 6) {
        c.newT = false; c.t = 0;
        const tg = roamTarget(st); c.tx = tg.x; c.tz = tg.z;
      }
      th = Math.atan2(c.tx - c.x, c.tz - c.z);
    }
    if (Math.hypot(c.x - st.cx, c.z - st.cz) > ROAM_R - 1.5) th = Math.atan2(st.cx - c.x, st.cz - c.z);
    const probe = c.v * h + 0.55;
    let dir = null;
    for (const off of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4, Math.PI]) {   // slide around obstacles
      const a = th + off;
      if (freeAt(st, c.x + Math.sin(a) * probe, c.z + Math.cos(a) * probe)) { dir = a; break; }
    }
    if (dir !== null) {
      c.h += wrap(dir - c.h) * Math.min(1, (c.stt === 'panic' ? 12 : 8) * h);
      c.x += Math.sin(c.h) * c.v * h; c.z += Math.cos(c.h) * c.v * h;
    } else c.newT = true;
  }
  animChicken(c, h, st);
}
function chickenClip(c, name, speed, h) {                      // rigged hen: play one of her own clips
  if (!c.mix) return;
  const a = c.act[name];
  if (a && c.cur !== a) { a.reset().play(); if (c.cur) a.crossFadeFrom(c.cur, 0.15, false); c.cur = a; }
  if (a) a.timeScale = speed;
  c.mix.update(h);
}
function animChicken(c, h, st) {
  if (!c.g) return;
  c.ph2 += h * (c.stt === 'panic' ? 22 : c.v > 2.5 ? 16 : c.v > 0.4 ? 10 : 3);
  if (c.legs) {                                               // hand-made fallback prop
    const amp = Math.min(0.95, c.v * 0.35 + 0.12);
    c.legs[0].rotation.x = Math.sin(c.ph2) * amp;
    c.legs[1].rotation.x = -Math.sin(c.ph2) * amp;
    c.body.position.y = 0.3 + Math.abs(Math.cos(c.ph2)) * 0.035 * Math.min(1, c.v);
    if (c.stt === 'panic') {
      const sw = Math.abs(Math.sin(c.t * 22));
      c.wings[0].rotation.z = 0.35 + sw * 0.75; c.wings[1].rotation.z = -0.35 - sw * 0.75;
    } else { c.wings[0].rotation.z *= 0.8; c.wings[1].rotation.z *= 0.8; }
    c.head.rotation.x = c.stt === 'peck' ? 0.5 + Math.sin(c.t * 9) * 0.45 : 0;
  } else {
    const moving = c.v > 0.3;
    chickenClip(c, moving ? 'walking' : c.stt === 'peck' ? 'pecking' : 'idle', moving ? Math.min(3.2, 0.6 + c.v * 0.7) : 1, h);
    if (!c.mix) c.g.rotation.x = c.stt === 'peck' ? 0.45 + Math.sin(c.t * 9) * 0.35 : Math.sin(c.ph2 * 0.5) * 0.06;
    c.g.rotation.z = c.stt === 'panic' ? Math.sin(c.ph2 * 1.6) * 0.28 : c.g.rotation.z * 0.8;
  }
  let y = 0;
  if (c.hopT > 0) { c.hopT -= h; y = Math.sin(Math.max(0, c.hopT) / 0.35 * Math.PI) * 0.35; }
  if (c.stt === 'panic') y = Math.max(y, Math.abs(Math.sin(c.ph2 * 0.5)) * 0.12);   // flutter-hop
  c.g.position.set(c.x, y, c.z);
  c.g.rotation.y = c.h;
  if (c.shadow) { c.shadow.visible = true; c.shadow.position.y = 0.02 - y; }   // blob stays glued to the ground
}
function holdStep(c, h, st, K) {
  if (!c.g) return;                                          // kho ga still loading: nothing to animate
  const s = stateOf(K); if (!s) return;
  if (!c.held) {                           // cam_do drives the fist while attached
    const tx = s.x + Math.sin(s.heading) * 0.55, tz = s.z + Math.cos(s.heading) * 0.55;
    const k = Math.min(1, 10 * h);
    c.g.position.x += (tx - c.g.position.x) * k;
    c.g.position.z += (tz - c.g.position.z) * k;
    c.g.position.y += (0.85 - c.g.position.y) * k;
    c.g.rotation.set(0.3, s.heading + Math.PI, 0);
  }
  c.ph2 += h * 7;
  chickenClip(c, 'idle', 1.6, h);                           // looks around while carried
  const sw = Math.abs(Math.sin(c.ph2 * 0.7));
  if (c.legs) {
    c.legs[0].rotation.x = 0.5 + Math.sin(c.ph2) * 0.25;
    c.legs[1].rotation.x = 0.5 - Math.sin(c.ph2) * 0.25;
    c.wings[0].rotation.z = 0.3 + sw * 0.4; c.wings[1].rotation.z = -0.3 - sw * 0.4;
  }
  if (c.shadow) c.shadow.visible = false;                   // it's in the air now
}

// ---------------------------------------------------------------- lunge
function pounce(st, K) {
  if (st.phase !== 'duoi' || st.talking || st.over || st.fallT > 0 || st.diveT > 0) return;
  const s = stateOf(K); if (!s || !s.onFoot) return;      // on a bike Space is the brake
  st.diveT = DIVE_T;
  s.attackT = 0.3; s.attackKind = 'punch';
  // VIEC: Space = lao về phía trước mặt; chặn nếu va colliders (nhà, hàng rào)
  const h = s.heading || 0, L = 1.8;
  const nx = s.x + Math.sin(h) * L, nz = s.z + Math.cos(h) * L;
  const C = K.ctx.city && K.ctx.city.colliders;
  let blocked = false;
  if (C && C.query) for (const b of (C.query(nx, nz, 1.0) || [])) {
    if (b && b.maxy >= 0.6) { blocked = true; break; }
  }
  if (!blocked) {
    const pl2 = K.ctx.player;
    if (pl2.teleport) pl2.teleport(nx, nz, h); else { s.x = nx; s.z = nz; }
  }
  let best = null, bd = 1e9;
  for (const c of st.chickens) {
    if (c.caught) continue;
    const d = Math.hypot(c.x - s.x, c.z - s.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) s.heading = Math.atan2(best.x - s.x, best.z - s.z);   // face the chicken before lunging
  const reach = best && best.stt === 'peck' ? PECK_R : POUNCE_R;
  if (best && bd <= reach) catchOne(best, st, K);
  else fallDown(st, K);
}
function catchOne(c, st, K) {
  c.caught = true; c.stt = 'held'; st.caught++;
  c.held = !!cam(K.ctx.player, c.g, { tay: 'hai', diemP: [0.17, 0.36, 0], diemT: [-0.17, 0.36, 0], y0: 0.84, f0: 0.30 });  // hug: both hands on the two wing edges
  quac(K, 1.4); featherBurst(st, K, c.x, c.z);
  K.cue('Bắt được ' + st.caught + '/3!', 'Caught ' + st.caught + '/' + N + '!', '#8aff6a', 1, 1.1);
  if (st.caught >= N) demStart(st, K);
}
function fallDown(st, K) {
  const s = stateOf(K);
  st.fallT = FALL_T; st.fx = s.x; st.fz = s.z; st.fh = s.heading; st.falls++;
  K.cue('Trượt rồi!', 'Missed!', '#ff4d6d', 0.9, 1);
  thup(K);
  featherBurst(st, K, s.x, s.z, 8, 0xb9a98c);               // dust kick on the face-plant
  for (const j of st.jars)                                  // belly-flop next to a pot = smash
    if (j.live && Math.hypot(j.x - s.x, j.z - s.z) < 1.9) breakJar(j, st, K);
  for (const c of st.chickens) {                          // nearest chicken jumps aside
    if (c.caught) continue;
    if (Math.hypot(c.x - s.x, c.z - s.z) < 6) {
      doPanic(c, st, K);
      const a = Math.atan2(c.x - s.x, c.z - s.z) + Math.PI / 2;
      const nx = c.x + Math.sin(a) * 1.2, nz = c.z + Math.cos(a) * 1.2;
      if (freeAt(st, nx, nz)) { c.x = nx; c.z = nz; }
      break;
    }
  }
}
function tiltStep(st, h, K) {
  const pl = K.ctx && K.ctx.player, pc = pl && pl.pchar && pl.pchar.group;
  if (!pc) return;
  // POSITIVE rotation.x = tilt toward the facing direction: the lunge goes FORWARD
  // (arms reach ahead), belly-down hold, then push up with the hands (owner bug fix)
  let tilt = 0;
  if (st.fallT > 0) {
    const u = 1 - st.fallT / FALL_T;                        // 0 at the leap, 1 at push-up end
    tilt = u < 0.3 ? 1.3 * (u / 0.3) : u < 0.72 ? 1.3 : 1.3 * (1 - (u - 0.72) / 0.28);
  } else if (st.diveT > 0) tilt = Math.sin((1 - st.diveT / DIVE_T) * Math.PI) * 0.55;
  pc.rotation.x += (tilt - pc.rotation.x) * Math.min(1, 18 * h);
}

// ---------------------------------------------------------------- feathers + sound
const FN = 18;
function makeFeathers(st, K) {
  const T = K.THREE, pos = new Float32Array(FN * 3);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ color: 0xfff3dc, size: 0.1, transparent: true, opacity: 1 });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.visible = false;
  K.ctx.scene.add(pts);
  st.fth = { pts, geo, mat, pos, vel: new Array(FN).fill(0).map(() => [0, 0, 0]), life: 0 };
}
function featherBurst(st, K, x, z, n, col) {
  const f = st.fth; if (!f) return;
  n = Math.min(FN, n || FN);
  for (let i = 0; i < FN; i++) {
    f.pos[i * 3] = x + (Math.random() - 0.5) * 0.4;
    f.pos[i * 3 + 1] = 0.4 + Math.random() * 0.4;
    f.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
    const a = Math.random() * 6.28, r = 0.6 + Math.random() * 1.6;
    f.vel[i] = [Math.sin(a) * r, 1.4 + Math.random() * 1.6, Math.cos(a) * r];
  }
  f.life = 1; f.pts.visible = true; f.mat.opacity = 1;
  f.geo.setDrawRange(0, n);                                 // small puffs reuse the same Points
  f.mat.color.setHex(col || 0xfff3dc);
  f.geo.attributes.position.needsUpdate = true;
}
function featherStep(st, h) {
  const f = st.fth; if (!f || f.life <= 0) return;
  f.life -= h;
  if (f.life <= 0) { f.pts.visible = false; return; }
  for (let i = 0; i < FN; i++) {
    const v = f.vel[i];
    v[1] -= 4.5 * h; v[0] *= 0.985; v[2] *= 0.985;
    f.pos[i * 3] += v[0] * h; f.pos[i * 3 + 1] = Math.max(0.02, f.pos[i * 3 + 1] + v[1] * h); f.pos[i * 3 + 2] += v[2] * h;
  }
  f.mat.opacity = Math.min(1, f.life * 1.6);
  f.geo.attributes.position.needsUpdate = true;
}
let actx = null;
function ac() {
  if (actx === null) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = false; } }
  return actx || null;
}
function blip(a, type, f0, f1, t0, dur, g0) {
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function quac(K, v) { const a = ac(); if (!a) return; try { blip(a, 'sawtooth', 680, 240, 0, 0.07, 0.14 * (v || 1)); blip(a, 'sawtooth', 560, 240, 0.09, 0.09, 0.12 * (v || 1)); } catch (e) { /* no audio */ } }
function thup(K) { const a = ac(); if (!a) return; try { blip(a, 'sine', 190, 55, 0, 0.2, 0.22); } catch (e) { /* no audio */ } }
function crash(K) { const a = ac(); if (!a) return; try {   // clay shatter: low crack + shard ring
  blip(a, 'square', 180, 50, 0, 0.22, 0.3); blip(a, 'sawtooth', 1200, 400, 0.02, 0.14, 0.12);
  blip(a, 'square', 90, 40, 0.06, 0.18, 0.2); } catch (e) { /* no audio */ } }

// ------------------------------------------- smashable pots (fun only, VIEC #2)
function makeJars(st, K) {
  st.jars = [];
  if (!muon) muon = createMuon(K.ctx);
  for (const [jx, jz] of [[st.cx + 2.6, st.cz - 2.2], [st.cx - 2.4, st.cz + 2.8]]) {
    muon.get('kho/chum_cu', (m) => {
      if (!m) return;
      m.position.set(jx, 0, jz); m.rotation.y = Math.random() * 3;
      K.addProp(m, jx, jz);
      st.jars.push({ g: m, x: jx, z: jz, live: true, rt: 0 });
    });
  }
}
function breakJar(j, st, K) {
  if (!j.live) return;
  j.live = false; j.rt = 7; j.g.visible = false;
  featherBurst(st, K, j.x, j.z, 14, 0xb0763f);              // clay shards in the pot's colour
  crash(K);
}
function jarStep(st, h, K) {
  for (const j of st.jars) {
    if (!j.live) { j.rt -= h; if (j.rt <= 0) { j.live = true; j.g.visible = true; } continue; }
    for (const c of st.chickens) {                          // a fleeing chicken knees the pot
      if (c.caught || c.stt !== 'panic' || c.v < 2.5) continue;
      if (Math.hypot(c.x - j.x, c.z - j.z) < 1.2) { breakJar(j, st, K); break; }
    }
  }
}

// ---------------------------------------------------------------- ending: count + neighbour
function demStart(st, K) {
  st.phase = 'dem'; st.demT = 0; st.t1 = false; st.t2 = false;
  K.setBeacon([]);
  const s = stateOf(K);
  // init parks Tai on clearSpot ground, which can be metres from the asked spot:
  // everything at the ending anchors on where he ACTUALLY stands
  const ax = st.ta && st.ta.position ? st.ta.position.x : st.sx;
  const az = st.ta && st.ta.position ? st.ta.position.z : st.sz;
  st.tax = ax; st.tz = az;
  // the ending is a confession at Tai's feet: pull Minh back beside him
  // instead of leaving him where the third chicken ran off to (up to 25 m)
  if (s && K.ctx) {
    const mx0 = ax - 1.3, mz0 = az + 1.5;
    K.ctx.player.teleport(mx0, mz0, Math.atan2(ax - mx0, az - mz0));
  }
  if (s) { st.fpx = s.x; st.fpz = s.z; }
  const tx = ax + Math.sin(st.dirT + 0.9) * 13, tz = az + Math.cos(st.dirT + 0.9) * 13;
  st.nb = K.addProp((K.realPerson && K.realPerson(0xcf5a2e, 'Cô hàng xóm')) || new K.THREE.Group(), tx, tz);
  st.nbx = tx; st.nbz = tz;
  shadowUnder(K, st.nb, 0.5);
  // frame the trio: Tai, Minh back beside him, and the neighbour's running-in spot
  const mx = (ax + (s ? s.x : ax) + ax + 1.6) / 3;
  const mz = (az + (s ? s.z : az) + az + 1.2) / 3;
  // crane pulled back: the trio spans ~3 m, so 4 m in and heads get clipped
  if (K.ctx) K.ctx.freeCam = { p: [mx + 4.2, 4.6, mz + 4.2], l: [mx, 0.8, mz], batga: true };
}
function demStep(st, h, K) {
  st.demT += h;
  const s = stateOf(K), u = Math.min(1, st.demT / 2.8);
  for (const c of st.chickens) stepChicken(c, h, st, K);
  featherStep(st, h);
  if (st.nb) {                                            // the neighbour runs in
    const nx = st.nbx + (st.tax + 1.6 - st.nbx) * u, nz = st.nbz + (st.tz + 1.2 - st.nbz) * u;
    st.nb.position.set(nx, 0, nz);
    st.nb.rotation.y = Math.atan2(st.tax + 1.6 - nx, st.tz + 1.2 - nz);
  }
  if (st.ta && s) st.ta.rotation.y = Math.atan2(s.x - st.tax, s.z - st.tz);
  if (s && s.onFoot && st.fpx !== undefined) {           // freeze the player at the spot
    const dx = s.x - st.fpx, dz = s.z - st.fpz;
    if (dx * dx + dz * dz > 1e-4 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05) K.ctx.player.teleport(st.fpx, st.fpz, s.heading);
  }
  if (u > 0.3 && !st.t1) {
    st.t1 = true; st.talking = true;
    K.talk([{ sp: 'Ông Tài', vi: 'Một, hai, ba... Ơ, bác nuôi có hai con thôi mà?' }],
      { after: () => { st.talking = false; } });
  }
  if (u >= 1 && st.t1 && !st.t2 && !st.talking) {
    st.t2 = true; st.talking = true;
    K.talk([
      { sp: 'Cô hàng xóm', vi: 'Trộm gà! Bắt lấy nó!' },
      { sp: 'Minh', vi: 'Bác Tài ơi, cứu cháu!' },
    ], { after: () => { st.talking = false; win(st, K); } });
  }
}
function win(st, K) { st.over = true; freeCam(K); K.succeed([]); }
function freeCam(K) { if (K.ctx && K.ctx.freeCam && K.ctx.freeCam.batga) K.ctx.freeCam = null; }

// ---------------------------------------------------------------- khung nhiệm vụ
function init(st, def, spot, K) {
  st.K = K;
  st.over = false; st.talking = false; st.phase = 'duoi'; st.caught = 0;
  st.fallT = 0; st.diveT = 0; st.quacCd = 0; st.t1 = false; st.t2 = false; st.falls = 0;
  st.sx = spot.x; st.sz = spot.z;
  const pl = K.ctx.player, s = stateOf(K);
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }  // bike stays where it was
  // VIEC: Ông Tài đứng cạnh chuong_ga (sân đông làng), gà roam quanh chuồng;
  // điểm nhiệm vụ (spot) là sân đông, cách chuồng ~6 m
  const coop = { x: 1454, z: -116 };                        // world pos of chuong_ga
  st.ta = K.addProp((K.realPerson && K.realPerson(0x6b7a8f, 'Ông Tài')) || new K.THREE.Group(), coop.x + 1.1, coop.z + 0.6);
  st.ta.rotation.y = Math.atan2(spot.x - st.ta.position.x, spot.z - st.ta.position.z);
  st.cx = coop.x; st.cz = coop.z;                           // roam/grid anchor = the coop
  st.dirT = Math.atan2(s ? s.x - spot.x : 0, s ? s.z - spot.z : 1);
  st.grid = makeGrid(st, K);
  st.set = null;                                            // scenery = the village itself (lang_battrang)
  makeJars(st, K);                                          // smashable pots for the gag
  if (st.ta) shadowUnder(K, st.ta, 0.5);
  spawnChickens(st, K);
  makeFeathers(st, K);
  let held = false;                                      // Space: capture phase, chase only
  const kd = (e) => {
    if (e.code !== 'Space') return;
    if (held) return;
    const s2 = stateOf(K);
    if (st.phase !== 'duoi' || st.talking || st.over || !s2 || !s2.onFoot) return;
    held = true;
    e.preventDefault(); e.stopPropagation();
    pounce(st, K);
  };
  const ku = (e) => { if (e.code === 'Space') held = false; };
  const bl = () => { held = false; };
  window.addEventListener('keydown', kd, true);
  window.addEventListener('keyup', ku, true);
  window.addEventListener('blur', bl);
  st.unmount = () => {
    window.removeEventListener('keydown', kd, true);
    window.removeEventListener('keyup', ku, true);
    window.removeEventListener('blur', bl);
  };
}
function tick(h, st, def, K) {
  if (st.over) return;
  if (st.set) st.set.tick(h);                               // flags sway, smoke rises
  if (st.phase === 'dem') { demStep(st, h, K); return; }
  if (st.talking) return;
  if (st.ta && st.ta.position) {                           // idle: Tài slowly turns to watch the nearest free chicken
    let bd = 1e9, bx = 0, bz = 0;
    for (const c of st.chickens) {
      if (c.caught) continue;
      const d = (c.x - st.ta.position.x) ** 2 + (c.z - st.ta.position.z) ** 2;
      if (d < bd) { bd = d; bx = c.x; bz = c.z; }
    }
    if (bd < 1e8) {
      let dy = Math.atan2(bx - st.ta.position.x, bz - st.ta.position.z) - st.ta.rotation.y;
      while (dy > Math.PI) dy -= 6.2832;
      while (dy < -Math.PI) dy += 6.2832;
      st.ta.rotation.y += dy * Math.min(1, h * 2.5);
    }
  }
  st.quacCd = Math.max(0, st.quacCd - h);
  st.diveT = Math.max(0, st.diveT - h);
  if (st.fallT > 0) {                                    // face-plant: pin in place
    st.fallT -= h;
    const s = stateOf(K), pl = K.ctx.player;
    if (s && s.onFoot && pl) {
      const dx = s.x - st.fx, dz = s.z - st.fz;
      if (dx * dx + dz * dz > 1e-4 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05) pl.teleport(st.fx, st.fz, st.fh);
    }
  }
  for (const c of st.chickens) stepChicken(c, h, st, K);
  jarStep(st, h, K);
  tiltStep(st, h, K);
  featherStep(st, h);
}
function hud(st, def, en) {
  const obj = en ? 'Chase the three chickens — get close and press Space to lunge.'
    : 'Đuổi theo ba con gà, tới gần bấm Space để nhào ra chụp.';
  if (st.phase === 'dem') return { obj, prog: en ? 'All three caught!' : 'Đủ ba con gà rồi!', bar: 1 };
  return { obj, prog: (en ? 'Caught ' : 'Bắt được ') + st.caught + '/3', bar: st.caught / N };
}
function end(st, def, K) {
  st.over = true; st.talking = false;
  for (const c of (st.chickens || [])) if (c.held) { c.held = false; tha(c.g); c.g.position.y = 0; }
  if (st.unmount) st.unmount();
  if (st.set) { st.set.dispose(); st.set = null; }
  if (K) freeCam(K);
  const pc = K && K.ctx && K.ctx.player && K.ctx.player.pchar && K.ctx.player.pchar.group;
  if (pc) pc.rotation.x = 0;                               // clear any dive/fall tilt
  if (st.fth && K && K.ctx && st.fth.pts.parent) {
    K.ctx.scene.remove(st.fth.pts);
    st.fth.geo.dispose(); st.fth.mat.dispose();
  }
}

export const troBatGa = { init, tick, hud, key: () => false, end };