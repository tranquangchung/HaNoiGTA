// tro_khobau.js — ch8m36 "Kho báu Hồ Tây": the classic gold miner on a wooden boat.
// The view is a slice through the lake: boat on top, junk and treasure below. The hook
// swings; Space sends it straight out along the rope. Heavy things come up slowly.
// 1,200 points and at least one safe in 60 seconds wins. Play always runs to the buzzer,
// without any message when the points are reached (owner's wish). Art lives in hinh_m36.js.
// Units are metres: x across the screen, y up from the lake bed.
import { buildLake, buildBoat, makeHook, buildItems, hatOn, makeClock, makeRings, makePop } from './hinh_m36.js';
export const GOAL = 1200, ROUND = 60;
const SURF = 8.2, PIV = { x: 0, y: SURF + 1.0 }, REST = 1.3;      // water level, where the rope hangs from, rope at rest
const AMP = 1.22, PERIOD = 3.0, OUT = 6.5, BACK = 4, EDGE = 7.8, BED = 0.55, HOOK = 0.14;
export const KINDS = {
  dep: { pts: 10, r: 0.42, v: 8, drift: true, vi: 'Dép! +10', en: 'Sandal! +10', col: '#ffb347' },
  lot: { pts: 20, r: 0.6, v: 3.2, vi: 'Lốp xe! +20', en: 'Tire! +20', col: '#ffb347' },
  xd: { pts: 100, r: 0.8, v: 2.9, vi: 'Xe đạp! +100', en: 'Bicycle! +100', col: '#8ad2ff' },
  dt: { pts: 150, r: 0.4, v: 5, drift: true, vi: 'Điện thoại! Vẫn đổ chuông! +150', en: 'Phone! Still ringing! +150', col: '#8ad2ff' },
  vang: { pts: 200, r: 0.55, v: 2.2, vi: 'Vàng! +200', en: 'Gold! +200', col: '#ffe14a' },
  ket: { pts: 400, r: 0.8, v: 1.6, vi: 'KÉT SẮT! +400', en: 'SAFE! +400', col: '#ffe14a' },
};
// what lies in the lake: [kind, how many, lowest y, highest y, max |x|] — the safe and
// the gold sank into the deep middle basin (narrow x band: the hook lingers at the swing
// edges, so centre stuff resists random mashing but rewards a steady aim), spare tyres
// half-cover them (added in layout)
const STOCK = [['ket', 2, 0.8, 1.3, 3.0], ['vang', 3, 0.8, 2.2, 3.0], ['xd', 3, 2.2, 4.6, 4.5], ['dt', 3, 2.0, 4.8, 6.7], ['lot', 4, 2.6, 5.8, 6.7], ['dep', 3, 3.6, 6.2, 6.7]];

// ---------------------------------------------------------------- rules (no three.js, testable)
function layout(rnd) {
  const it = [];
  const add = (k, x, y) => { const r = KINDS[k].r; it.push({ k, x, y, r, got: false, bx: x, ph: rnd() * 6.28, drift: !!KINDS[k].drift }); };
  for (const [k, n, lo, hi, xr] of STOCK) for (let c = 0; c < n; c++) {
    for (let t = 0; t < 200; t++) {
      const x = (rnd() * 2 - 1) * xr, y = lo + rnd() * (hi - lo), r = KINDS[k].r;
      if (Math.atan2(Math.abs(x), PIV.y - y) > AMP - 0.06) continue;                      // the hook must be able to point at it
      if (x < -5 && y > 3.6) continue;                                                      // that corner is behind the mission panel
      if (it.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.2)) continue;
      add(k, x, y);
      if ((k === 'ket' || k === 'vang') && c === 0) {
        const cx = x + 0.75, cy = Math.max(0.6, y - 0.3);                                  // a spare tyre half-covers the treasure
        if (Math.atan2(Math.abs(cx), PIV.y - cy) <= AMP - 0.06) add('lot', cx, cy);
      }
      break;
    }
  }
  return it;
}
export function newGame(rnd) {
  const G = { rnd: rnd || Math.random, over: '', ev: [] }; resetRound(G); return G;
}
export function resetRound(G) { Object.assign(G, { score: 0, safes: 0, left: ROUND, t: 0, d: 0, th: 0, len: REST, phase: 'swing', hold: null, items: layout(G.rnd), goalHit: false, floatCd: 1.0, chapX: 0, landX: 0 }); }
export const enough = (G) => G.score >= GOAL && G.safes > 0;      // points alone do not open anything: a safe is needed
export const hookAt = (G) => ({ x: PIV.x + Math.sin(G.th) * G.len, y: PIV.y - Math.cos(G.th) * G.len });
export function press(G) { if (!G.over && G.phase === 'swing') { G.phase = 'out'; G.ev.push('tho'); } }
const FLOAT_KINDS = ['dep', 'dep', 'lot', 'lot'];            // floaters stay cheap: they keep the lake alive, not the score
export function step(G, h) {
  if (G.over) return;
  G.left = Math.max(0, G.left - h);
  G.d += h;                                             // drift clock, always runs
  // light stuff drifts back and forth; floaters swim in from the sides so the lake
  // never empties while you play past the goal
  for (const o of G.items) {
    if (o.got || o === G.hold) continue;
    if (o.fx) {
      o.x += o.fx * h;
      if (Math.abs(o.x) > 10) { o.got = true; o.gone = true; G.ev.push('gone'); continue; }
      if (Math.abs(o.x) < 6.6) { o.fx = 0; o.bx = o.x; }
    }
    if (o.drift && !o.fx) o.x = o.bx + Math.sin(G.d * 0.35 + o.ph) * 0.65;
  }
  G.items = G.items.filter((o) => !o.gone);
  G.floatCd -= h;
  if (G.floatCd <= 0 && G.items.filter((o) => !o.got).length < 5 && G.items.length < 32) {
    G.floatCd = 3.6;
    for (const s of [-1, 1]) {
      const k = FLOAT_KINDS[Math.floor(G.rnd() * FLOAT_KINDS.length)];
      G.items.push({ k, x: s * 9.2, y: 1.2 + G.rnd() * 3.6, r: KINDS[k].r, got: false, bx: s * 9.2, ph: G.rnd() * 6.28, drift: !!KINDS[k].drift, fx: -s * (0.7 + G.rnd() * 0.5) });
      G.ev.push('float');
    }
  }
  if (G.phase === 'swing') {
    if (G.left <= 0) {                                        // buzzer: finish decided by the score
      if (enough(G)) { G.over = 'win'; G.ev.push('win'); } else G.ev.push(G.score >= GOAL ? 'thieuket' : 'het');
      return;
    }
    G.t += h; G.th = AMP * Math.sin(2 * Math.PI * G.t / PERIOD); return;
  }
  if (G.phase === 'out') {
    G.len += OUT * h; const p = hookAt(G);
    const hit = G.items.find((o) => !o.got && Math.hypot(o.x - p.x, o.y - p.y) < o.r + HOOK);
    if (hit) { G.hold = hit; G.phase = 'back'; G.chapX = p.x; G.ev.push(['chap', hit.k]); }
    else if (p.y < BED || Math.abs(p.x) > EDGE) { G.phase = 'back'; G.ev.push('hut'); }
    return;
  }
  G.len -= (G.hold ? KINDS[G.hold.k].v : BACK) * h;
  if (G.hold) { const p = hookAt(G); G.hold.x = p.x + Math.sin(G.th) * G.hold.r * 0.8; G.hold.y = p.y - Math.cos(G.th) * G.hold.r * 0.8; }
  if (G.len <= REST) {
    G.len = REST; G.phase = 'swing';
    if (G.hold) {
      const k = G.hold.k; G.hold.got = true; G.hold = null; G.score += KINDS[k].pts; if (k === 'ket') G.safes++; G.landX = hookAt(G).x; G.ev.push(['len', k]);
      if (enough(G) && !G.goalHit) { G.goalHit = true; G.ev.push('du'); }   // only turns the bar gold, play goes on
      if (G.left <= 0) {                                                            // a pull started before the buzzer still counts
        if (enough(G)) { G.over = 'win'; G.ev.push('win'); } else G.ev.push(G.score >= GOAL ? 'thieuket' : 'het');
      }
    }
  }
}
// what the hook would meet if fired at angle th
export function aim(G, th) {
  const s = Math.sin(th), c = Math.cos(th); let best = null, bl = 1e9;
  for (const o of G.items) {
    if (o.got) continue;
    const dx = o.x - PIV.x, dy = PIV.y - o.y, along = dx * s + dy * c, off = Math.abs(dx * c - dy * s);
    if (off < o.r + HOOK * 0.8 && along > REST && along < bl) { bl = along; best = o; }
  }
  return best;
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type, at) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + (at || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- scene
// the score bar turns gold once the goal is hit (plain DOM, story.js owns the element)
function setBar(gold) {
  if (typeof document === 'undefined' || !document.getElementById) return;
  const el = document.getElementById('st-p-fill');
  if (el) el.style.background = gold ? 'linear-gradient(90deg,#ffd700,#ffae00)' : '';
}
const fmt = (n, en) => n.toLocaleString(en ? 'en-US' : 'de-DE');
export function init(st, def, spot, K) {
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  st.G = newGame(); st.time = 0; st.hop = 0; st.tilt = 0; st.shake = 0; st.drops = []; st.over = false;
  st.won = false; st.sumT = 0; st.lastS = 99; st.prevLen = REST; st.m4 = new T.Matrix4();
  setBar(false);
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const L = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 }, cx = Math.cos(0.25), cz = Math.sin(0.25);
  const p0 = { x: L.x + cx * 318, z: L.z + cz * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  st.p0 = p0; st.y = y; st.ry = Math.atan2(cx, cz);
  const root = st.root = new T.Group(); root.position.set(p0.x, y, p0.z); root.rotation.y = st.ry; K.ctx.scene.add(root);
  // all the lake art lives in hinh_m36.js: backdrop, water, bed, boat, items, props
  st.L = buildLake(T, K, root, SURF);
  st.B = buildBoat(T, K, root, SURF, PIV);
  st.boat = st.B.boat;
  const hk = makeHook(T, root); st.rope = hk.rope; st.hook = hk.hook;
  st.F = buildItems(T, root);
  st.rings = makeRings(T, root, SURF);
  st.P = makePop(T, root, SURF);
  st.clock = makeClock(T, root, SURF);
  const qx = st.qx = (K.realPerson && K.realPerson(0x3ad5a0, 'Phế Lu')) || new T.Group();
  qx.position.set(1.15, SURF + 0.6, 0.1); qx.scale.setScalar(1.12); root.add(qx);
  st.qa = qx.getObjectByName && qx.getObjectByName('UpperArmR');
  hatOn(T, qx);                                                                    // Phế Lu's nón lá
  // closer eye than the first cut: the boat crew reads at ~1/5 of the frame height
  const eye = 10.4, at = (d) => [p0.x + cx * d, p0.z + cz * d], a = at(eye), b = at(0);
  st.cam = { p: [a[0], y + 5.8, a[1]], l: [b[0], y + 5.4, b[1]], khobau: true }; st.camY = y + 5.8;
  K.ctx.freeCam = st.cam; K.setBeacon([]);
  st.api = { press, aim, KINDS, AMP, PERIOD };
  st.off = keys(st, K); stand(st, K);
}
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (st.over || (K.ctx.state && K.ctx.state.paused) || !/^(Space|Arrow(Up|Down|Left|Right))$/.test(e.code)) return;
    e.preventDefault(); e.stopPropagation(); if (e.code === 'Space' && !e.repeat) press(st.G);
  };
  window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
}
// Minh is on the boat: his body is lifted to the deck, the player itself waits on the ground behind the slice
function stand(st, K) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s) return;
  const rx = Math.cos(st.ry), rz = -Math.sin(st.ry), x = st.p0.x - rx * 1.05, z = st.p0.z - rz * 1.05;
  if (Math.hypot(s.x - x, s.z - z) > 0.05 || s.heading !== st.ry) { try { pl.teleport(x, z, st.ry); } catch (e) { /* headless */ } }
  if (pl.group) { pl.group.position.y = st.y + SURF + 0.6 + st.boat.position.y - SURF; pl.group.rotation.y = st.ry; }
}
function onEv(st, K, e) {
  if (e === 'tho') snd(K, 700, 260, 0.2, 0.1, 'triangle');
  else if (e === 'hut') snd(K, 170, 80, 0.2, 0.14, 'sine');
  else if (e === 'float') { snd(K, 420, 620, 0.14, 0.05, 'sine'); if (st.rings) st.rings.at((Math.random() - 0.5) * 14); }
  else if (e === 'het' || e === 'thieuket') {
    if (e === 'het') K.toast('Phế Lu: Hết giờ thuê thuyền rồi! Làm lại, lần này em ngắm cho kỹ vào.', 'Phe Lu: Boat time is up! Again, and aim properly this time.', '#ff9d5c');
    else K.toast('Phế Lu: Đủ điểm rồi mà không có két thì mở cái gì? Làm lại, vớt cho anh cái két!', 'Phe Lu: Enough points, but no safe to open! Again, and get me a safe!', '#ff9d5c');
    snd(K, 300, 110, 0.5, 0.16, 'triangle'); setBar(false); resetRound(st.G); st.lastS = 99;
  } else if (e === 'du') {                                     // enough to win: gold bar, no words
    setBar(true);
    snd(K, 660, 660, 0.12, 0.12, 'triangle'); snd(K, 830, 830, 0.12, 0.12, 'triangle', 0.12); snd(K, 990, 990, 0.2, 0.13, 'triangle', 0.24);
  } else if (e === 'win') {
    // two-second result card, then the success dialogue; the best haul is remembered
    st.won = true; st.sumT = 2.0; if (st.off) st.off(); st.off = null;
    const sc = st.G.score;
    const best = (K.save && K.save.kbBest) || 0;
    st.rec = sc > best;
    if (st.rec) { K.save.kbBest = sc; if (K.persist) K.persist(); }
    const vi = 'VỚT ĐƯỢC ' + fmt(sc) + ' ĐIỂM' + (st.rec ? '<br>KỶ LỤC MỚI!' : '');
    const en = 'YOU NETTED ' + fmt(sc, true) + ' POINTS' + (st.rec ? '<br>NEW RECORD!' : '');
    K.cue(vi, en, st.rec ? '#ffd700' : '#ffe14a', 2.0, 0.62);
    snd(K, 520, 1040, 0.5, 0.14, 'triangle'); if (st.rec) { snd(K, 1040, 1560, 0.4, 0.12, 'triangle', 0.3); snd(K, 1560, 2080, 0.5, 0.1, 'triangle', 0.55); }
  }
  else if (e[0] === 'chap') { snd(K, 260, 130, 0.12, 0.16, 'square'); st.tilt = KINDS[e[1]].v < 4 ? 0.16 : 0.07; }
  else if (e[0] === 'len') {
    const q = KINDS[e[1]]; st.P.show(q.vi + ' +' + q.pts, q.col); st.hop = 0.7;
    if (st.rings) st.rings.at(st.G.landX);
    snd(K, 620, 990, 0.28, 0.15, 'triangle'); if (q.pts >= 200) snd(K, 990, 1480, 0.35, 0.13, 'triangle', 0.15);
    if (e[1] === 'dt') for (let i = 0; i < 4; i++) snd(K, i % 2 ? 1320 : 1050, i % 2 ? 1310 : 1040, 0.12, 0.08, 'square', 0.3 + i * 0.13);
    if (e[1] === 'ket') { st.shake = 0.5; snd(K, 90, 40, 0.4, 0.2, 'sawtooth'); }
    const T = K.THREE;
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(st.dropG || (st.dropG = new T.SphereGeometry(0.09, 6, 5)), st.dropM || (st.dropM = new T.MeshBasicMaterial({ color: 0xd6f5ff })));
      m.position.set((Math.random() - 0.5) * 1.2, SURF, 0.6); st.root.add(m); st.drops.push({ m, v: [(Math.random() - 0.5) * 4, 2.5 + Math.random() * 3], t: 0.8 });
    }
  }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  if (st.won) {                                               // 2s result card, then the win dialogue
    st.sumT -= h;
    if (st.sumT <= 0) { st.won = false; st.over = true; K.succeed(); }
  }
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(st, K, e); if (st.over) return; }
  const heavy = G.hold && KINDS[G.hold.k].v < 4;
  st.tilt *= Math.max(0, 1 - 1.5 * h); st.hop = Math.max(0, st.hop - h); st.shake = Math.max(0, st.shake - h);
  st.boat.position.y = SURF + Math.sin(st.time * 1.6) * 0.06 - (heavy ? 0.14 : 0);
  st.boat.rotation.z = Math.sin(st.time * 1.1) * 0.02 - Math.sign(G.th) * (st.tilt + (heavy ? 0.05 + Math.sin(st.time * 24) * 0.012 : 0));
  const p = hookAt(G), mx = (p.x + PIV.x) / 2, my = (p.y + PIV.y) / 2;
  st.rope.position.set(mx, my, 0.35); st.rope.scale.y = G.len; st.rope.rotation.z = G.th;
  st.hook.position.set(p.x, p.y, 0.35); st.hook.rotation.z = G.th;
  // winch drum + crank spin with the rope, pennant flaps
  st.B.drum.rotation.x += (st.prevLen - G.len) * 3.2; st.prevLen = G.len;
  st.B.crank.rotation.x = st.B.drum.rotation.x;
  st.B.flag.rotation.y = Math.sin(st.time * 3.1) * 0.35; st.B.flag.scale.x = 0.85 + 0.15 * Math.sin(st.time * 5.3);
  st.F.set(G.items, st.time, G.hold);
  // living backdrop: scrolling water, sliding glints, fish, motes, duckweed bob
  st.L.wt.offset.x += h * 0.015;
  st.L.strips.forEach((s2, i) => { s2.position.x = ((st.time * (0.5 + i * 0.2) + i * 11) % 30) - 15; });
  st.L.stepFish(st.time, h);
  st.L.bei.position.y = Math.sin(st.time * 1.3) * 0.025;
  for (let i = 0; i < st.L.speckD.length; i++) {
    const d = st.L.speckD[i]; d.y += d.v * h; if (d.y > SURF - 0.5) d.y = 0.6;
    st.m4.makeTranslation(d.x + Math.sin(st.time * 0.6 + i) * 0.12, d.y, -0.55); st.L.speck.setMatrixAt(i, st.m4);
  }
  st.L.speck.instanceMatrix.needsUpdate = true;
  st.rings.update(h);
  st.P.step(h, G.landX || 0);
  st.clock.set(G.left, st.time);
  // ticking clock in the last 10 seconds
  const sec = Math.ceil(G.left);
  if (sec !== st.lastS) {
    st.lastS = sec;
    if (sec <= 10 && sec > 0 && !st.won) { snd(K, 1250, 950, 0.05, 0.08, 'square'); if (sec <= 3) snd(K, 1250, 950, 0.05, 0.08, 'square', 0.14); }
  }
  for (const d of st.drops) { d.t -= h; d.v[1] -= 9 * h; d.m.position.x += d.v[0] * h; d.m.position.y += d.v[1] * h; if (d.t <= 0) st.root.remove(d.m); }
  st.drops = st.drops.filter((d) => d.t > 0);
  // Phế Lu: perched on the boat, jittery (nervous), hat and all
  st.qx.position.y = st.boat.position.y + 0.6 + (st.hop > 0 ? Math.abs(Math.sin(st.time * 9)) * 0.35 : 0);
  st.qx.position.x = 1.15 + Math.sin(st.time * 0.7) * 0.02;
  st.qx.rotation.z = Math.sin(st.time * 5.5) * 0.012;
  if (st.qa) st.qa.rotation.x = st.hop > 0 ? -2.8 : heavy ? -1.4 + Math.sin(st.time * 12) * 0.2 : -0.2;
  st.cam.p[1] = st.camY + (st.shake > 0 ? (Math.random() - 0.5) * st.shake * 0.3 : 0);
  stand(st, K);
}
export function hud(st, def, en) {
  const G = st.G || { score: 0, safes: 0, left: ROUND }, n = fmt(G.score, en), g = fmt(GOAL, en);
  return { prog: en ? n + '/' + g + ' points · safe ' + Math.min(1, G.safes) + '/1 · ' + Math.ceil(G.left) + ' s' : n + '/' + g + ' điểm · két ' + Math.min(1, G.safes) + '/1 · ' + Math.ceil(G.left) + ' giây', bar: Math.min(1, G.score / GOAL) };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = null;
  if (K.ctx.freeCam && K.ctx.freeCam.khobau) K.ctx.freeCam = null;
  if (st.root && st.root.parent) st.root.parent.remove(st.root);
  const pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.dead && st.p0 && Math.hypot(s.x - st.p0.x, s.z - st.p0.z) < 6) { try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  if (pl && pl.camera) pl.camera.snap = true;
}
export const troKhobau = { init, tick, hud, key: () => false, end };
