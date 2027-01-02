// Mission 28 "Bom hàng" — climb the mini apartment, dodge what the bomber throws.
// Side-view cross-section, 6 floors. Rules are PURE (newGame/press/release/step are
// testable under node without three.js); scene/camera/sound live in init/tick.
// Pattern copied from tro_dzo.js + tro_dapchuot.js: end() leaves nothing behind.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeTag } from './waymark.js';

// ---------------------------------------------------------------- pure rules
export const FLOORS = 6, HALF = 6.5, FH = 2.7, Y0 = 0.15;
export const RUN = 3.5, ACC = 22, BRK = 20, JV = 5.9, GY = -15.5;  // wider air window: every roller is jumpable
export const CLIMB_T = 1.7, COYOTE = 0.1;               // late-jump grace after an edge; climb paces the run (~45-60s)
const Y = (i) => Y0 + i * FH;
const off = (i) => (i % 2 === 0 ? -0.35 : 0.35);       // slabs stagger left/right
const stairU = (i) => (i % 2 === 0 ? -5.2 : 5.2);      // stair between floor i and i+1
const lo = (i) => off(i) - HALF, hi = (i) => off(i) + HALF;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const KINDS = ['poi', 'lop', 'ga', 'mit'];             // nồi, lốp xe, bình ga, quả mít
export const SHOOTS = ['Tôi không có nhà!', 'Tôi đang ở Đà Nẵng!', 'Nhầm số rồi!'];

export function newGame(rnd) {
  return {
    rnd: rnd || Math.random, t: 0, ev: [], over: false,
    in: { l: false, r: false, u: false, d: false, j: 0, ub: 0, db: 0 },
    me: {
      f: 0, u: -4.9, y: Y(0), vy: 0, vu: 0, air: false, coy: 0, sit: 0, inv: 0,  // spawn inside the stair band: ↑ climbs at once, and the opening frame centers him
      climb: 0, cf: 0, ct: 0, face: 1, lf: 0, pend: false, win: 0,
    },
    throwT: 0.6, shoutI: -1, nThrow: 0,
    ...warm(),
  };
}
// the way down is a zigzag: left on the top floor, right on the next one, and so on.
// Each floor's ladder up is at the far end, so Minh always meets things head-on.
const way = (f) => (f % 2 ? -1 : 1);
const mk = (kind, f, u) => ({ kind, f, u, y: Y(f), st: 'roll', t: 0, thru: false, dir: way(f), m: null });
const warm = () => ({ items: [mk('lop', 1, 1.5), mk('mit', 2, -1), mk('ga', 3, 2), mk('poi', 4, -2)] });   // some are already on their way down
export function press(G, code) {
  if (code === 'ArrowLeft') G.in.l = true;
  else if (code === 'ArrowRight') G.in.r = true;
  else if (code === 'ArrowUp') { G.in.u = true; G.in.ub = 0.15; }
  else if (code === 'ArrowDown') { G.in.d = true; G.in.db = 0.15; }
  else if (code === 'Space') G.in.j = 0.16;               // consumed by step, !repeat only
}
export function release(G, code) {
  if (code === 'ArrowLeft') G.in.l = false;
  else if (code === 'ArrowRight') G.in.r = false;
  else if (code === 'ArrowUp') G.in.u = false;
  else if (code === 'ArrowDown') G.in.d = false;
}
// one physics tick; events land in G.ev as strings, drained by the caller
export function step(G, h) {
  const m = G.me, I = G.in, ev = G.ev;
  G.t += h;
  if (I.j > 0) I.j = Math.max(0, I.j - h);            // a jump pressed a touch early still counts, an old one does not
  I.ub = Math.max(0, I.ub - h); I.db = Math.max(0, I.db - h);   // so a tap shorter than one slow frame still climbs
  if (m.sit > 0) m.sit -= h;
  if (m.inv > 0) m.inv -= h;
  if (m.coy > 0) m.coy -= h;
  if (m.sit <= 0 && m.pend) {                          // get up: drop one floor, keep playing
    m.pend = false;
    if (m.f > 0) { m.f -= 1; m.u = clamp(m.u, lo(m.f) + 0.2, hi(m.f) - 0.2); }
    m.y = Y(m.f); m.inv = 1.4; m.vy = 0;
    ev.push('drop');
  }
  const canMove = m.sit <= 0 && m.climb === 0;
  const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
  if (dir !== 0) m.face = dir;
  if (m.climb !== 0) {
    m.u += (stairU(m.cf) - m.u) * Math.min(1, h * 8);  // shuffle onto the ladder
    m.ct += h;
    const p = Math.min(1, m.ct / CLIMB_T);
    m.y = Y(m.cf) + (Y(m.cf + m.climb) - Y(m.cf)) * p;
    if (p >= 1) { m.f += m.climb; m.climb = 0; m.y = Y(m.f); m.inv = Math.max(m.inv, 0.5); ev.push('land'); }
  } else if (m.sit <= 0) {
    const tv = dir * RUN;                              // accelerate / brake toward tv
    const k = (dir === 0 || (m.vu > 0 && tv < 0) || (m.vu < 0 && tv > 0)) ? BRK : ACC;
    if (m.vu < tv) m.vu = Math.min(tv, m.vu + k * h);
    else if (m.vu > tv) m.vu = Math.max(tv, m.vu - k * h);
    m.u += m.vu * h;
    if (I.j) {
      I.j = 0;
      if (!m.air || m.coy > 0) { m.vy = JV; m.air = true; m.lf = m.f; m.coy = 0; ev.push('jump'); }
    }
    if (m.air) {
      m.vy += GY * h;
      m.y += m.vy * h;
      if (m.y <= Y(m.lf) && m.vy <= 0) {               // landed on the floor we left from
        const fell = m.f - m.lf;
        m.f = m.lf; m.air = false; m.vy = 0; m.y = Y(m.f);
        m.u = clamp(m.u, lo(m.f) + 0.2, hi(m.f) - 0.2);
        ev.push(fell > 0 ? 'fall' : 'land');
      }
    } else {
      if (m.u < lo(m.f) || m.u > hi(m.f)) {            // ran off the slab edge
        m.air = true; m.vy = 0; m.lf = Math.max(0, m.f - 1); m.coy = COYOTE;
        ev.push('edge');
      } else if (canMove && (I.u || I.ub > 0) && m.f < FLOORS - 1 && Math.abs(m.u - stairU(m.f)) < 0.8) {
        m.climb = 1; m.cf = m.f; m.ct = 0; m.vu = 0; I.u = false; I.ub = 0; ev.push('climb');
      } else if (canMove && (I.d || I.db > 0) && m.f > 0 && Math.abs(m.u - stairU(m.f - 1)) < 0.8) {
        m.climb = -1; m.cf = m.f; m.ct = 0; m.vu = 0; I.d = false; I.db = 0; ev.push('climb');
      }
    }
  } else { m.vu = 0; }                                 // sitting: no input
  // ---- the customer throws something down (ramps up over ~55s)
  const ramp = clamp(G.t / 55, 0, 1);
  G.throwT -= h;
  if (G.throwT <= 0 && G.items.length < 11) {          // everything comes from her hands on the top floor
    G.throwT = (2.3 - 0.7 * ramp) * (0.85 + G.rnd() * 0.3);
    const tf = FLOORS - 1;
    G.items.push({ kind: KINDS[Math.floor(G.rnd() * KINDS.length)], f: tf, u: 4.2, y: Y(tf) + 1.5, st: 'drop', t: 0, thru: G.rnd() < 0.3, dir: way(tf), m: null });
    ev.push('throw');
    if (G.nThrow++ % 2 === 0) { G.shoutI = (G.shoutI + 1) % SHOOTS.length; ev.push('shout'); }
  }
  // ---- thrown things: fall, roll toward Minh, drop floors at edges/stairs
  for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i];
    it.t += h;
    if (it.t > 40) { G.items.splice(i, 1); ev.push('gone'); continue; }
    if (it.st === 'drop') {
      it.y -= 9 * h;
      if (it.y <= Y(it.f)) { it.y = Y(it.f); it.st = 'roll'; ev.push('thud'); }
      continue;
    }
    const speed = 2.7 + ramp * 0.7;                    // a jump clears it standing or running
    const pu = it.u;
    it.u += it.dir * speed * h;
    const su = stairU(it.f - 1);                       // the ladder hole that leads down
    if (it.f > 0 && it.thru && (pu - su) * (it.u - su) < 0) {  // rolled into the stair hole
      it.f -= 1; it.st = 'drop'; it.dir = way(it.f); it.thru = false; ev.push('stair'); continue;
    }
    if (it.f > 0 && (it.u < lo(it.f) || it.u > hi(it.f))) {   // rolled off the slab
      it.f -= 1; it.u = clamp(it.u, lo(it.f) + 0.3, hi(it.f) - 0.3); it.st = 'drop'; it.dir = way(it.f);
      ev.push('edgefall'); continue;
    }
    // hit check BEFORE the floor-0 removal: things that rattle down to the ground
    // floor can still catch Minh standing there (otherwise floor 1 is a safe zone)
    if (it.st === 'roll' && it.f === m.f && Math.abs(it.u - m.u) < 0.55
      && (m.y - Y(m.f)) < 0.5 && m.sit <= 0 && m.inv <= 0 && m.climb === 0) {
      m.sit = 0.85; m.pend = true; m.vu = 0; m.air = false; m.vy = 0;
      G.items.splice(i, 1); ev.push('hit'); continue;
    }
    // floor 0: things roll across the whole slab (they CAN hit Minh standing there),
    // then leave the scene past the slab edge — not deleted on landing
    if (it.f === 0 && (it.u < lo(0) - 0.25 || it.u > hi(0) + 0.25)) { G.items.splice(i, 1); ev.push('gone'); continue; }
  }
  // ---- reach the top floor and the win is his
  if (m.f >= FLOORS - 1 && !m.air && m.climb === 0 && m.sit <= 0 && m.u >= 3.0) {
    m.win += h;
    if (m.win > 0.35) { G.over = true; ev.push('win'); }
  } else m.win = 0;
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- shared geometry (module cache, survives replays)
let SG = null;
function sg(K) {
  if (!SG) {
    const T = K.THREE;
    SG = {
      box: new T.BoxGeometry(1, 1, 1),
      sph: new T.SphereGeometry(0.5, 10, 8),
      cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14),
      tor: new T.TorusGeometry(0.32, 0.045, 6, 18),
      mats: {},
    };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
const bones = (g) => ({ ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'), h: g && g.getObjectByName('HandR'), hd: g && g.getObjectByName('Head') });

// ---------------------------------------------------------------- street around the block (scenery only)
const STX = {};
function stTex(K, key, w, h, draw) {
  if (STX[key]) return STX[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(cv); t.colorSpace = K.THREE.SRGBColorSpace;
  STX[key] = t; return t;
}
const HOUSE = ['#e7c27d', '#d98d6b', '#c9d6b4', '#e9d8b4'];   // ochre, terracotta, sage, cream
// tube-house front: colour map + emissive map (lit windows only)
function houseMaps(K, v) {
  const key = 'h' + v;
  if (!STX[key + 'a']) {
    const mk = () => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; return cv; };
    const a = mk(), b = mk();
    houseDraw(a.getContext('2d'), v, b.getContext('2d'));
    for (const [k, cv] of [['a', a], ['b', b]]) {
      const t = new K.THREE.CanvasTexture(cv); t.colorSpace = K.THREE.SRGBColorSpace; STX[key + k] = t;
    }
  }
  return { map: STX[key + 'a'], emi: STX[key + 'b'] };
}
function houseDraw(c, v, e) {   // c: colour canvas, e: emissive canvas (lit windows only)
  let s = 91 + v * 37;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = HOUSE[v]; c.fillRect(0, 0, 256, 512);
  c.fillStyle = 'rgba(80,60,40,0.18)';
  for (let i = 0; i < 30; i++) c.fillRect(r() * 256, r() * 512, 3, 40 + r() * 90);
  c.fillStyle = '#7a4a34'; c.fillRect(0, 0, 256, 12);
  e.fillStyle = '#000'; e.fillRect(0, 0, 256, 512);
  c.fillStyle = '#3e2a1c'; c.fillRect(40, 422, 176, 90);           // shop front, warm inside
  c.fillStyle = '#f0b060'; c.fillRect(48, 430, 160, 82);
  e.fillStyle = '#ffb45a'; e.fillRect(48, 430, 160, 82);
  for (let fl = 1; fl < 4; fl++) {
    const base = 512 - fl * 128;
    for (const x of [26, 107, 188]) {
      const y = base - 92, ww = 42, wh = 60, lit = r() < 0.7;
      c.fillStyle = '#4a3a2c'; c.fillRect(x - 4, y - 4, ww + 8, wh + 8);
      c.fillStyle = lit ? '#ffd27a' : '#3b4a58'; c.fillRect(x, y, ww, wh);
      c.fillStyle = 'rgba(58,60,66,0.95)';                           // iron cage
      for (let k = 1; k < 3; k++) c.fillRect(x + k * ww / 3 - 1, y, 2, wh);
      c.fillRect(x, y + wh / 2 - 1, ww, 2);
      if (lit) { e.fillStyle = '#ffb35c'; e.fillRect(x, y, ww, wh); }
      if (r() < 0.45) {                                              // balcony rail + laundry
        c.fillStyle = '#34373c'; c.fillRect(x - 8, y + wh + 2, ww + 16, 4);
        c.fillStyle = ['#d95f43', '#4f83c2', '#f2efe4', '#e8d9a0'][(r() * 4) | 0];
        c.fillRect(x + 6, y + wh + 6, 16, 20);
      }
    }
  }
}
// the street behind the block: wall, walk, road, tube houses, trees and lamps.
// Everything sits in the group's local space (x = u, z = depth, y = up).
function streetScenery(K, g, disp) {
  const T = K.THREE, S = sg(K);
  const mat = (col, extra) => { const m = new T.MeshLambertMaterial(Object.assign({ color: col }, extra || {})); disp.push(m); return m; };
  const add = (m) => { g.add(m); disp.push(m.geometry); return m; };
  // warm-lit back wall of the block: scenery behind the walkway reads against the figures
  const bwM = mat(0xd9a441, { emissive: 0x6a4514 });
  const bw = new T.Mesh(S.box, bwM); bw.scale.set(16.4, 17.2, 0.35); bw.position.set(0, 8.6, -1.62); g.add(bw);
  // low cream wall with coping, asphalt road, walk
  const wall = add(new T.Mesh(new T.BoxGeometry(90, 2.0, 0.35), mat(0xd8c9a2, { emissive: 0x2a2010 })));
  wall.position.set(0, 1.0, -4.6);
  const cop = add(new T.Mesh(new T.BoxGeometry(90, 0.18, 0.5), mat(0x8a4a3a)));
  cop.position.set(0, 2.08, -4.6);
  const walk = add(new T.Mesh(new T.PlaneGeometry(90, 1.6), mat(0x6f6a62)));
  walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.05, -5.3);
  const road = add(new T.Mesh(new T.PlaneGeometry(90, 6), mat(0x35373c)));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.03, -8.5);
  // tube houses, front at z = -11.6, five metres wide, 9-13 m tall, warm windows
  for (let i = 0; i < 12; i++) {
    const u = -27.5 + i * 5, v = i % 4, h = 9 + ((i * 7) % 5);
    const { map, emi } = houseMaps(K, v);
    const bm = mat(HOUSE[v]);
    const body = add(new T.Mesh(new T.BoxGeometry(4.9, h, 5), bm));
    body.position.set(u, h / 2, -14.1);
    const fm = new T.MeshLambertMaterial({ map, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 0.9 }); disp.push(fm);
    const face = add(new T.Mesh(new T.PlaneGeometry(4.9, h), fm));
    face.position.set(u, h / 2, -11.58);
  }
  // trees on the walk side and lamps with sprite glow
  const poles = [];
  const trunk = (u, z, h) => { const t = new T.CylinderGeometry(0.07, 0.09, h, 6); t.translate(u, h / 2, z); poles.push(t); };
  for (const u of [-21, 21]) {
    trunk(u, -5.9, 2.2);
    const crown = add(new T.Mesh(new T.SphereGeometry(1.7, 9, 7), mat(0x2f5a34, { emissive: 0x1f4a26 })));
    crown.position.set(u, 3.6, -5.9);
  }
  for (const u of [-14, -28, 14, 28]) trunk(u, -6.3, 4.6);
  const lampPts = [-14, -28, 14, 28];
  const pole = add(new T.Mesh(mergeGeometries(poles, false), mat(0x3a3d42)));
  for (const t of poles) t.dispose();
  for (const u of lampPts) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: stTex(K, 'glow', 128, 128, (c, w, h) => {
      const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(0.35, 'rgba(255,170,80,0.45)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }), color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sp.scale.set(5.5, 5.5, 1); sp.position.set(u, 4.7, -6.3); g.add(sp); disp.push(sp.material);
  }
}

// ---------------------------------------------------------------- scene
export function init(st, def, spot, K) {
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.mine = []; st.drops = []; st.npcs = []; st.itemMs = [];
  st.G = newGame(); st.time = 0; st.shake = 0; st.armT = 0; st.won = 0; st.camY = 0; st.camU = 0;
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  // the building stands on open ground by the lake, same plot as the whack-a-rat yard
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  st.p0 = p0;
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  st.at = at;
  // root group: local +X = corridor (u), +Z = toward the camera (c)
  const g = new T.Group();
  g.position.set(p0.x, y, p0.z);
  g.rotation.y = Math.PI / 2 - 0.25;
  K.ctx.scene.add(g); st.g = g; st.mine.push(g);
  const put = (mesh, u, c, h) => { mesh.position.set(u, h, c); g.add(mesh); return mesh; };
  const box = (col, w, hh, d, u, c, h) => { const m = new T.Mesh(sg(K).box, sm(K, col)); m.scale.set(w, hh, d); return put(m, u, c, h); };
  // tiled yard + low side walls (no front wall — it would block the camera)
  box(0xa85838, 21, 0.5, 11, 0, 1.6, -0.25);
  box(0xb98d52, 0.35, 0.6, 7, -10.3, 2.5, 0.3); box(0xb98d52, 0.35, 0.6, 7, 10.3, 2.5, 0.3);
  // back wall + roof with a water tank and an antenna
  streetScenery(K, g, st.scen0 = []);
  box(0x9c3b2a, 16, 0.3, 3, 0, -0.2, 16.6);
  const tank = new T.Mesh(sg(K).cyl, sm(K, 0x3f6f8f)); tank.scale.set(0.9, 1.1, 0.9); put(tank, -4, -0.4, 17.3);
  box(0x596070, 0.06, 2.2, 0.06, 4.5, -0.4, 17.8); box(0x596070, 1.2, 0.05, 0.05, 4.5, -0.4, 18.4);
  // six staggered corridor slabs
  for (let i = 0; i < FLOORS; i++) box(0xb9b2a4, 13.6, 0.24, 1.95, off(i), -0.425, Y(i) - 0.12)   /* shallow, or the slab hides feet on the upper floors */;
  // five iron ladders, alternating sides — the "two-legged elevator"
  for (let i = 0; i < FLOORS - 1; i++) {
    const S = stairU(i), y0 = Y(i);
    for (const du of [-0.36, 0.36]) {
      const rail = new T.Mesh(sg(K).cyl, sm(K, 0x596070));
      rail.scale.set(0.07, FH, 0.07); put(rail, S + du, 0.5, y0 + FH / 2);
    }
    for (let k = 0; k < 4; k++) box(0x596070, 0.72, 0.06, 0.09, S, 0.5, y0 + 0.45 + k * 0.6);
  }
  // doors, dép, AC units, bikes, laundry — lived-in mini apartment
  const DC = [0x7a4a2f, 0x3f5f8f, 0x6b7a4f];
  for (let i = 0; i < FLOORS; i++) {
    for (const u of [-3.0, 2.6]) {
      box(DC[i % 3], 0.95, 1.95, 0.1, u, -1.42, Y(i) + 0.975);
      box(0x3a6ea5, 0.3, 0.06, 0.24, u + 0.35, -1.15, Y(i) + 0.03);   // a dép left at the door
    }
  }
  for (const i of [0, 2, 4]) {
    box(0xe8e4d8, 0.7, 0.5, 0.3, 5.6, -1.15, Y(i) + 1.5);
    const fan = new T.Mesh(sg(K).cyl, sm(K, 0x3c414d)); fan.scale.set(0.3, 0.06, 0.3);
    fan.rotation.x = Math.PI / 2; put(fan, 5.6, -0.98, Y(i) + 1.5);
  }
  for (const i of [1, 3]) {
    for (const du of [-0.35, 0.35]) {
      const wh = new T.Mesh(sg(K).tor, sm(K, 0x23262a)); put(wh, -5.4 + du, -0.9, Y(i) + 0.32);
    }
    box(0x8a2f2f, 0.75, 0.06, 0.06, -5.4, -0.9, Y(i) + 0.52);
    box(0x8a2f2f, 0.06, 0.4, 0.06, -5.15, -0.9, Y(i) + 0.6);
  }
  const SHIRTS = [0xf2f2f2, 0x6fb7e8, 0xf5e04a, 0xe87f7f];
  for (const i of [1, 3]) {
    const line = new T.Mesh(sg(K).cyl, sm(K, 0xd8d2c2)); line.scale.set(0.02, 5, 0.02);
    line.rotation.z = Math.PI / 2; put(line, 0.5, 0.55, Y(i) + 2.05);
    for (let k = 0; k < 4; k++) box(SHIRTS[(i + k) % 4], 0.34, 0.42, 0.05, -1.2 + k * 1.1, 0.55, Y(i) + 1.8);
  }
  // neighbours at their doors — cast.tick makes them turn to watch Minh pass
  const NB = [[1, -4.6, 'Cô hàng xóm'], [3, 3.4, 'Bà'], [4, -4.0, 'Chú bảo vệ']];
  for (const [i, u, who] of NB) {
    const w = at(u, -0.6);
    const p = (K.realPerson && K.realPerson(0xcf5a2e, who)) || new T.Group();
    p.position.set(w.x, y + Y(i), w.z);
    p.rotation.y = Math.atan2(cx, cz);
    K.ctx.scene.add(p); st.npcs.push(p);
  }
  // the customer who bombs orders: top floor, right end, hurling things down
  const cw = at(5.0, 0.15);
  const cust = (K.realPerson && K.realPerson(0xc94f9b, 'Khách bom hàng')) || new T.Group();
  cust.position.set(cw.x, y + Y(FLOORS - 1), cw.z);
  cust.rotation.y = Math.atan2(-cz, cx);             // face -u, toward the arriving Minh
  K.ctx.scene.add(cust); st.npcs.push(cust); st.custG = cust; st.cb = bones(cust);
  // no real lights here: adding one makes every material in the city recompile (a freeze on weak machines)
  const glow = new T.MeshBasicMaterial({ color: 0xffe6bd });
  for (const i of [0, 1, 2, 3, 4, 5]) { const l = new T.Mesh(sg(K).box, glow); l.scale.set(1.1, 0.08, 0.16); put(l, 0, -1.3, Y(i) + 2.3); }
  // fixed side camera that rides up with Minh
  // straight on and far enough back to see nearly the whole building
  st.camY = camH(0);
  const cp = at(CAMU, CAMD), cl = at(CAMU, 0);
  st.cam = { p: [cp.x, y + st.camY, cp.z], l: [cl.x, y + st.camY, cl.z], chungcu: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}

// ---------------------------------------------------------------- thrown things
const IR = { poi: 0.17, lop: 0.31, ga: 0.3, mit: 0.3 };   // rest radius per kind
function makeItem(K, kind) {
  const T = K.THREE, S = sg(K);
  const root = new T.Group(), roll = new T.Group();
  root.add(roll);
  if (kind === 'poi') {                       // cái nồi: lying on its side, axis to camera
    const b = new T.Mesh(S.cyl, sm(K, 0x6a6f75)); b.scale.set(0.44, 0.34, 0.44); b.rotation.x = Math.PI / 2; roll.add(b);
    const hd = new T.Mesh(S.box, sm(K, 0x2f333a)); hd.scale.set(0.3, 0.05, 0.05); hd.position.set(0.32, 0.1, 0); roll.add(hd);
  } else if (kind === 'lop') {                // lốp xe: a real wheel
    roll.add(new T.Mesh(S.tor, sm(K, 0x23262a)));
  } else if (kind === 'ga') {                 // bình ga mini rỗng
    const b = new T.Mesh(S.cyl, sm(K, 0xc9d3d9)); b.scale.set(0.6, 0.8, 0.6); b.rotation.x = Math.PI / 2; roll.add(b);
    const cap = new T.Mesh(S.cyl, sm(K, 0xc94f2f)); cap.scale.set(0.24, 0.12, 0.24);
    cap.rotation.x = Math.PI / 2; cap.position.set(0, 0, 0.45); roll.add(cap);
  } else {                                    // quả mít
    const b = new T.Mesh(S.sph, sm(K, 0xa8b83c)); b.scale.set(0.55, 0.7, 0.55); roll.add(b);
  }
  return { root, roll };
}
function syncItems(st, K) {
  const G = st.G;
  for (const it of G.items) {
    if (!it.m) { it.m = makeItem(K, it.kind); st.g.add(it.m.root); st.itemMs.push(it); }
  }
  for (let i = st.itemMs.length - 1; i >= 0; i--) {
    const it = st.itemMs[i];
    if (G.items.indexOf(it) < 0) {
      if (it.m && it.m.root.parent) it.m.root.parent.remove(it.m.root);
      st.itemMs.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- Minh placement
// story.update runs AFTER player.update, so we write state AND group directly.
function place(st, K) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s) return;
  const m = st.G.me, f = st.f;
  const wx = st.p0.x + f.ux * m.u, wz = st.p0.z + f.uz * m.u;
  const hv = Math.abs(m.vu) * 1.13;           // compensate core damping so the walk cycle keeps up
  const dx = f.ux * m.face, dz = f.uz * m.face;
  s.vx = dx * hv; s.vz = dz * hv;
  s.x = wx; s.z = wz; s.y = f.y + m.y;
  s.onGround = !m.air;
  s.heading = Math.atan2(dx, dz);
  s.speed = m.climb !== 0 ? (FH / CLIMB_T) * 1.5 : Math.hypot(s.vx, s.vz);  // anim speed matches the real climb rate
  s.stamina = 100;                            // never the "hết hơi" toast mid-climb
  const g = pl.group;
  if (g) {
    g.position.set(wx, s.y + (m.sit > 0 ? -0.25 : 0), wz);
    g.rotation.order = 'YXZ';
    g.rotation.set(m.sit > 0 ? -1.0 : 0, s.heading, m.climb !== 0 ? 0.1 * m.face : 0);
  }
}

// ---------------------------------------------------------------- per-frame fx + camera
function pose(st, K, h) {
  const G = st.G, f = st.f;
  for (const it of G.items) {
    if (!it.m) continue;
    it.m.root.position.set(it.u, it.y + IR[it.kind], 0.25);
    it.m.roll.rotation.z -= it.dir * h * 3.0;
  }
  if (st.custG) {                             // hurl animation: group tilt + hop (cast.tick won't fight it)
    const baseY = f.y + Y(FLOORS - 1);
    if (st.armT > 0) {
      st.armT = Math.max(0, st.armT - h);
      const s2 = Math.sin(Math.PI * (1 - st.armT / 0.45));
      st.custG.rotation.z = 0.4 * s2;
      st.custG.position.y = baseY + 0.15 * s2;
    } else if (st.custG.rotation.z !== 0) {
      st.custG.rotation.z = 0; st.custG.position.y = baseY;
    }
  }
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const d = st.drops[i], v = d.userData.v;
    if (!d.userData.stay) v[1] -= 6 * h; d.userData.t -= h;
    d.position.x += v[0] * h; d.position.y += v[1] * h; d.position.z += v[2] * h;
    if (d.userData.t <= 0) { if (d.parent) d.parent.remove(d); st.drops.splice(i, 1); }
  }
  st.shake = Math.max(0, st.shake - 2.2 * h);
}
const CAMU = -0.6, CAMD = 13, camH = (f) => clamp(Y(f) + 2.6, 5.6, 10.2);
function cam(st, K, h) {
  st.camY += (camH(st.G.me.f) - st.camY) * Math.min(1, h * 3);
  const j = (Math.random() - 0.5) * st.shake;
  st.cam.p[1] = st.cam.l[1] = st.f.y + st.camY + j;
}
function onEv(e, st, K) {
  const G = st.G, m = G.me, f = st.f;
  if (e === 'throw') { st.armT = 0.45; snd(K, 700, 180, 0.14, 0.12, 'sine'); }
  else if (e === 'shout') {
    const w = st.at(3.6, 1.0);
    const tag = makeTag(K.THREE, SHOOTS[G.shoutI], true);
    if (tag) {
      tag.position.set(w.x, f.y + Y(FLOORS - 1) + 2.35, w.z);
      tag.scale.multiplyScalar(2.0);
      tag.userData.v = [0, 0, 0]; tag.userData.stay = true; tag.userData.t = 1.6;
      K.ctx.scene.add(tag); st.drops.push(tag);
    }
  }
  else if (e === 'thud') snd(K, 150, 60, 0.1, 0.18, 'square');
  else if (e === 'stair') snd(K, 190, 70, 0.1, 0.14, 'square');
  else if (e === 'edgefall') snd(K, 220, 60, 0.16, 0.12, 'square');
  else if (e === 'jump') snd(K, 320, 520, 0.12, 0.1, 'sine');
  else if (e === 'land') snd(K, 120, 55, 0.08, 0.12, 'sine');
  else if (e === 'edge') snd(K, 500, 120, 0.22, 0.1, 'sine');
  else if (e === 'drop') snd(K, 100, 50, 0.12, 0.14, 'sine');
  else if (e === 'fall') { snd(K, 110, 45, 0.25, 0.22, 'square'); st.shake = Math.max(st.shake, 0.25); }
  else if (e === 'hit') {
    snd(K, 220, 40, 0.3, 0.28, 'square'); snd(K, 90, 30, 0.35, 0.2, 'sawtooth');
    st.shake = 0.5;
    const w = st.at(m.u, 1.0);   // in front of the slabs
    const tag = makeTag(K.THREE, 'TRÚNG!', true);
    if (tag) {
      tag.position.set(w.x, f.y + m.y + 2.0, w.z);
      tag.scale.multiplyScalar(2.0);
      tag.userData.v = [0, 2.6, 0]; tag.userData.t = 0.7;
      K.ctx.scene.add(tag); st.drops.push(tag);
    }
  }
  else if (e === 'win') {
    snd(K, 392, 784, 0.35, 0.18, 'sine'); snd(K, 523, 1046, 0.45, 0.14, 'triangle');
    st.won = 0.01; K.cue('TỚI TẦNG SÁU!', 'SIXTH FLOOR!', '#7dff9a', 1.2, 0.8);
  }
}

// ---------------------------------------------------------------- mission API
export function tick(h, st, def, K) {
  if (st.over || (K.ctx.state && K.ctx.state.paused) || K.dead()) return;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  st.time += h;
  const G = st.G;
  if (st.won) { st.won += h; G.in.l = G.in.r = false; if (st.won > 1.4) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; } }
  else step(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  syncItems(st, K);
  place(st, K); pose(st, K, h); cam(st, K, h);
}
export function hud(st, def, en) {
  const m = (st.G || newGame()).me;
  return { prog: 'Tầng ' + (m.f + 1) + '/6', bar: m.f / 5 };
}
const CODES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (st.over || (K.ctx.state && K.ctx.state.paused) || CODES.indexOf(e.code) < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) press(st.G, e.code);
  };
  const ku = (e) => {                          // always released, even mid-talk, so keys never stick
    if (CODES.indexOf(e.code) < 0) return;
    e.preventDefault(); e.stopPropagation();
    release(st.G, e.code);
  };
  window.addEventListener('keydown', kd, true);
  window.addEventListener('keyup', ku, true);
  const bl = () => { Object.assign(st.G.in, { l: false, r: false, u: false, d: false }); };
  window.addEventListener('blur', bl);
  return () => { window.removeEventListener('blur', bl); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
}
export function end(st, def, K) {
  st.over = true;
  if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.chungcu) K.ctx.freeCam = null;
  const rm = (o) => { if (o && o.parent) o.parent.remove(o); };
  rm(st.g);
  for (const o of st.scen0 || []) { if (o.dispose) o.dispose(); } st.scen0 = null;
  for (const d of st.drops || []) rm(d);
  for (const p of st.npcs || []) rm(p);       // cast.tick disposes them 30s later on its own
  st.drops = []; st.npcs = []; st.itemMs = []; st.custG = null;
  const ps = K.ctx.player && K.ctx.player.state;
  if (st.back && ps && !ps.dead) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  const pl = K.ctx.player;
  if (pl && pl.group) { pl.group.rotation.x = 0; pl.group.rotation.z = 0; }
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troChungcu = { init, tick, hud, key: () => false, end };