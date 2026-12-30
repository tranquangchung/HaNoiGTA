// tro_dongnat.js — ch8m40 "Ba gác đồng nát": classic block-stacking on Cô đồng nát's
// upright cargo-cart bed. 10 across × 16 down, 7 household-object pieces, standard rules:
// 7-bag, wall kicks, next preview, ghost, DAS slide, 0.45s lock delay, 0.75s/row easing to
// 0.4s. Crush 10 full rows to win; stack to the top and she reloads. Rules are pure
// (node-testable); the scene contract follows tro_dapchuot.js (own camera, end() restores).
export const W = 10, H = 16, GOAL = 10, LOCK = 0.45, LOCK_RESETS = 12;
// The seven classic shapes, one recognizable object each: cells inside a 3x3 (or 4x4 for I)
// box, y down. One distinct colour per shape; cells drawn tight so nobody misreads them.
export const SHAPES = [
  { name: 'tủ lạnh', col: 0xe3e9ee, box: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },  // standing fridge — straight
  { name: 'tủ gỗ', col: 0x9a6a3a, box: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },    // wooden cabinet — square
  { name: 'giường gãy', col: 0x4a6fd0, box: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] }, // broken bed — J
  { name: 'xe đạp', col: 0xe08a2e, box: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },    // bicycle — L
  { name: 'máy khâu', col: 0x9a5fc0, box: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },  // sewing machine — T
  { name: 'quạt cây', col: 0x4aa860, box: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },  // standing fan — S
  { name: 'ghế sofa', col: 0xd05050, box: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },  // sofa — Z
];

// ---------------------------------------------------------------- rules (no three.js, testable)
export function cellsOf(t, r) {   // rotate the base cells r quarter-turns CW inside the box
  const S = SHAPES[t]; let cs = S.cells;
  for (let k = 0; k < ((r % 4) + 4) % 4; k++) cs = cs.map(([x, y]) => [S.box - 1 - y, x]);
  return cs;
}
export function hit(grid, t, r, x, y) {   // any cell out of the well, or resting on a stack
  for (const [cx, cy] of cellsOf(t, r)) {
    const gx = x + cx, gy = y + cy;
    if (gx < 0 || gx >= W || gy >= H) return true;
    if (gy >= 0 && grid[gy][gx]) return true;
  }
  return false;
}
const emptyGrid = () => Array.from({ length: H }, () => new Array(W).fill(0));
function draw(G) {   // 7-bag shuffle
  if (!G.bag.length) {
    G.bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = 6; i > 0; i--) { const j = (G.rnd() * (i + 1)) | 0; [G.bag[i], G.bag[j]] = [G.bag[j], G.bag[i]]; }
  }
  return G.bag.pop();
}
export function newGame(rnd) {
  const G = {
    rnd: rnd || Math.random, grid: emptyGrid(), bag: [], cur: null, nextT: 0,
    soft: false, fallT: 0, lockT: 0, resets: 0, rows: 0, placed: 0, spawnN: 0, over: '', ev: [],
  };
  G.cells = cellsOf;
  G.hit = (t, r, x, y) => hit(G.grid, t, r, x, y);
  G.grav = () => Math.max(0.4, 0.75 - G.rows * 0.035);   // 0.75s/row, speeding up to 0.4s
  G.nextT = draw(G);
  return G;
}
function spawn(G) {
  G.cur = { t: G.nextT, r: 0, x: G.cur ? 3 : 3, y: 0 };
  G.nextT = draw(G); G.fallT = 0; G.lockT = 0; G.resets = 0; G.spawnN++; G.soft = false;   // the next thing never inherits the fast drop
  G.ev.push(['spawn', G.cur.t]);
  if (hit(G.grid, G.cur.t, 0, G.cur.x, 0)) { G.over = 'lose'; G.ev.push('lose'); }   // đầy tới nóc
}
export function move(G, dx) {
  if (G.over || !G.cur) return;
  const c = G.cur;
  if (!hit(G.grid, c.t, c.r, c.x + dx, c.y)) {
    c.x += dx; G.ev.push('move');
    if (G.resets < LOCK_RESETS && hit(G.grid, c.t, c.r, c.x, c.y + 1)) { G.lockT = 0; G.resets++; }
  }
}
export function rotate(G) {   // CW with wall kicks: nudge off walls and floor first
  if (G.over || !G.cur) return;
  const c = G.cur, r2 = (c.r + 1) % 4;
  for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1]]) {
    if (!hit(G.grid, c.t, r2, c.x + kx, c.y + ky)) {
      c.r = r2; c.x += kx; c.y += ky; G.ev.push('rot');
      if (G.resets < LOCK_RESETS && hit(G.grid, c.t, c.r, c.x, c.y + 1)) { G.lockT = 0; G.resets++; }
      return;
    }
  }
}
export function nudgeDown(G) {   // one crisp row per ArrowDown press; holding = G.soft
  if (G.over || !G.cur) return;
  const c = G.cur;
  if (!hit(G.grid, c.t, c.r, c.x, c.y + 1)) { c.y++; G.fallT = 0; }
}
function lock(G) {
  const c = G.cur;
  for (const [cx, cy] of cellsOf(c.t, c.r)) {
    const gx = c.x + cx, gy = c.y + cy;
    if (gy < 0) { G.over = 'lose'; G.ev.push('lose'); return; }
    G.grid[gy][gx] = c.t + 1;
  }
  G.ev.push(['lock', c.t]);
  const full = [];
  for (let y = 0; y < H; y++) if (G.grid[y].every((v) => v)) full.push(y);
  if (full.length) {
    for (const y of full) { G.grid.splice(y, 1); G.grid.unshift(new Array(W).fill(0)); }
    G.rows += full.length; G.ev.push(['ep', full.length, full]);
    if (G.rows >= GOAL) { G.over = 'win'; G.ev.push('win'); return; }
  }
  G.cur = null; G.placed++;
  spawn(G);
}
export function step(G, h) {
  if (G.over) return;
  if (!G.cur) { spawn(G); return; }
  const c = G.cur, iv = G.soft ? Math.min(0.045, G.grav()) : G.grav();
  G.fallT += h;
  while (G.fallT >= iv && G.cur) {
    G.fallT -= iv;
    if (!hit(G.grid, c.t, c.r, c.x, c.y + 1)) c.y++;
    else break;
  }
  if (!G.cur) return;
  if (hit(G.grid, c.t, c.r, c.x, c.y + 1)) {   // resting on the stack: 0.45s to slide
    G.lockT += h;
    if (G.lockT >= LOCK) lock(G);
  } else G.lockT = 0;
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
const bell = (K) => { snd(K, 1568, 1560, 0.35, 0.07, 'sine'); snd(K, 2093, 2080, 0.4, 0.05, 'sine', 0.13); };

// ---------------------------------------------------------------- shared geometry (module cache, survives replays)
let SG = null;
function sg(K) {
  if (!SG) {
    const T = K.THREE;
    SG = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14), mats: {}, gmats: {} };
  }
  return SG;
}
function sm(K, color) {
  const S = sg(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
function gm(K, color) {   // ghost material: the same colour, see-through
  const S = sg(K);
  if (!S.gmats[color]) S.gmats[color] = new K.THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.28 });
  return S.gmats[color];
}

// ---------------------------------------------------------------- scene
// The cart bed stands upright like a frame, seen head-on. u = screen right, c = toward
// the camera; the board plane sits at c = 0 so screen-left/right match the arrow keys.
const CS = 0.34, BW = W * CS, BH = H * CS;   // cell size, board width/height in metres

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.pool = []; st.G = newGame(); st.time = 0; st.shake = 0; st.clap = 0; st.won = 0; st.wait = 0;
  st.held = {};
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  // open ground by the lake, same clearing as tro_dapchuot: no house walls, no parked bikes
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const RY = Math.atan2(cx, cz);   // yaw putting local +X on u (screen right) and +Z on c (toward camera)
  // tiled yard + low walls (same recipe as the dapchuot clearing)
  const tile = new T.Mesh(sg(K).box, sm(K, 0xa39a88)); tile.scale.set(14, 0.08, 12); add(tile, 0, 0.5, RY, 0);
  for (let i = -3; i <= 3; i++) {
    const gx = new T.Mesh(sg(K).box, sm(K, 0x857d6e)); gx.scale.set(0.05, 0.012, 12); add(gx, i * 2.1, 0.5, RY, 0.045);
    const gz = new T.Mesh(sg(K).box, sm(K, 0x857d6e)); gz.scale.set(14, 0.012, 0.05); add(gz, 0, i * 1.8 + 0.5, RY, 0.045);
  }
  for (const [w, d, u, c] of [[14, 0.25, 0, -5.6], [0.25, 12, -6.9, 0], [0.25, 12, 6.9, 0]]) {
    const wl = new T.Mesh(sg(K).box, sm(K, 0xd2a544)); wl.scale.set(w, 1.05, d); add(wl, u, c, RY, 0.55);
  }
  // the upright cart bed: rusty frame around a dark back panel, wheels + prop at the base
  const y0 = 0.62;   // board bottom above the ground
  st.y0 = y + y0;
  const back = new T.Mesh(sg(K).box, sm(K, 0x23262c)); back.scale.set(BW + 0.34, BH + 0.34, 0.12); add(back, 0, -0.12, RY, y0 + BH / 2);
  const rail = (w, h, u, yy) => { const r = new T.Mesh(sg(K).box, sm(K, 0x9c3b2a)); r.scale.set(w, h, 0.34); add(r, u, 0.02, RY, yy); };
  rail(0.17, BH + 0.34, -(BW / 2 + 0.085), y0 + BH / 2); rail(0.17, BH + 0.34, BW / 2 + 0.085, y0 + BH / 2);
  rail(BW + 0.34, 0.17, 0, y0 + BH + 0.085); rail(BW + 0.34, 0.17, 0, y0 - 0.085);
  for (const su of [-1, 1]) {   // cart wheels at the base corners, one prop strut behind
    const wh = new T.Mesh(sg(K).cyl, sm(K, 0x2b2e33)); wh.scale.set(0.62, 0.1, 0.62); wh.rotation.x = Math.PI / 2; add(wh, su * (BW / 2 - 0.2), -0.1, RY, 0.31);
  }
  const prop = new T.Mesh(sg(K).box, sm(K, 0x6e6a5e)); prop.scale.set(0.1, 1.5, 0.1); const pp = at(0, -0.7); prop.position.set(pp.x, y + 0.7, pp.z); prop.rotation.order = 'YXZ'; prop.rotation.set(0.5, RY, 0); K.ctx.scene.add(prop); st.mine.push(prop);
  // next-piece panel: a small dark tray hung to the right of the frame
  const tray = new T.Mesh(sg(K).box, sm(K, 0x23262c)); tray.scale.set(1.5, 1.5, 0.1); add(tray, BW / 2 + 1.15, 0, RY, y0 + BH - 0.9);
  const trim = new T.Mesh(sg(K).box, sm(K, 0x9c3b2a)); trim.scale.set(1.62, 0.12, 0.16); add(trim, BW / 2 + 1.15, 0.02, RY, y0 + BH - 0.9 + 0.78);
  st.tray = { u: BW / 2 + 1.15, yy: y0 + BH - 0.9 };
  // a pile of scrap waiting its turn: fridge, tyre, fan head, two crates
  const scrap = (g, u, c, ry) => add(g, u, c, ry, 0);
  const fridge = new T.Group();
  const fb = new T.Mesh(sg(K).box, sm(K, 0xdfe4e8)); fb.scale.set(0.7, 1.5, 0.6); fb.position.y = 0.75; fridge.add(fb);
  const fh = new T.Mesh(sg(K).box, sm(K, 0x8d929c)); fh.scale.set(0.06, 0.3, 0.06); fh.position.set(0.22, 0.95, 0.32); fridge.add(fh);
  scrap(fridge, -(BW / 2 + 2.3), -1.5, RY + 0.4);
  const tyre = new T.Mesh(sg(K).cyl, sm(K, 0x26282c)); tyre.scale.set(0.8, 0.22, 0.8); scrap(tyre, BW / 2 + 1.9, -1.6, RY).position.y = y + 0.11;
  const fan = new T.Group();
  const fc = new T.Mesh(sg(K).cyl, sm(K, 0x4aa860)); fc.scale.set(0.66, 0.3, 0.66); fc.rotation.x = Math.PI / 2; fc.position.y = 0.7; fan.add(fc);
  const fp = new T.Mesh(sg(K).cyl, sm(K, 0x8d929c)); fp.scale.set(0.09, 0.7, 0.09); fp.position.y = 0.35; fan.add(fp);
  scrap(fan, BW / 2 + 3.6, -1.3, RY - 0.5);
  for (const [u, c, col, h2] of [[-(BW / 2 + 1.2), -2.6, 0x9a6a3a, 0.5], [-(BW / 2 + 1.9), -2.2, 0x7a5230, 0.35]]) {
    const cr = new T.Mesh(sg(K).box, sm(K, col)); cr.scale.set(0.8, h2, 0.6); scrap(cr, u, c, RY + 0.3).position.y = y + h2 / 2;
  }
  // Cô đồng nát stands beside the frame, clapping and ringing her bell
  st.co = add((K.realPerson && K.realPerson(0x7a6a4f, 'Cô đồng nát')) || new T.Group(), -(BW / 2 + 1.05), 0.55, RY);
  // fixed camera: the upright frame fills the middle of the screen
  const sp = at(BW / 2 + 2.4, 0.8); st.stand = { x: sp.x, z: sp.z };   // Minh waits right of the frame, in shot but out of the board
  st.ry = Math.atan2(cx, cz);
  const cam = at(-0.38, 7.3), look = at(-0.38, 0);
  st.camY = y + 3.45;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 3.45, look.z], dongnat: true };
  st.camBase = [cam.x, st.camY, cam.z];
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ry) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ry); } catch (e) { /* headless */ } }
}

// ---------------------------------------------------------------- keys
// Only the four arrows are swallowed. Score lives on the mission board (hud).
const DAS = 0.16, ARR = 0.07;   // first auto-slide delay, then repeat rate
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const code = e.code;
    if (code !== 'ArrowLeft' && code !== 'ArrowRight' && code !== 'ArrowUp' && code !== 'ArrowDown') return;
    if (st.over || (K.ctx.state && K.ctx.state.paused)) return;
    if (st.won || st.wait > 0) { e.preventDefault(); e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    st.held[code] = { t: 0, rep: 0 };
    const G = st.G;
    if (code === 'ArrowLeft') move(G, -1);
    else if (code === 'ArrowRight') move(G, 1);
    else if (code === 'ArrowUp') { rotate(G); snd(K, 480, 700, 0.05, 0.05, 'triangle'); }
    else { G.soft = true; nudgeDown(G); }
  };
  const ku = (e) => { if (e.code in st.held) delete st.held[e.code]; if (e.code === 'ArrowDown' && st.G) st.G.soft = false; };
  window.addEventListener('keydown', kd, true);
  window.addEventListener('keyup', ku, true);
  const bl = () => { st.held = {}; if (st.G) st.G.soft = false; };
  window.addEventListener('blur', bl);
  return () => { window.removeEventListener('blur', bl); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
}
function das(st, K, h) {   // held keys slide smoothly; soft-drop stays on while held
  for (const code in st.held) {
    const k = st.held[code]; k.t += h;
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const dx = code === 'ArrowLeft' ? -1 : 1;
      if (k.t >= DAS) { k.rep += h; while (k.rep >= ARR) { k.rep -= ARR; move(st.G, dx); } }
    }
  }
}

// ---------------------------------------------------------------- events & fx
const cellPos = (st, col, row) => {   // world position of a board cell's centre
  const p = st.f, u = (col - (W - 1) / 2) * CS, yy = st.y0 + (H - 1 - row) * CS + CS / 2;
  return { x: p.x + p.ux * u, y: yy, z: p.z + p.uz * u };
};
function sheets(st, K, row) {   // the crushed row flattens into scrap sheets flying sideways
  const T = K.THREE, f = st.f, cols = [0xb9c0c8, 0x8f979f, 0xc8a24a, 0xa8b0b8];
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(sg(K).box, sm(K, cols[i % 4]));
    m.scale.set(0.62, 0.05, 0.3);
    const p = cellPos(st, (Math.random() * W) | 0, row);
    m.position.set(p.x, p.y, p.z);
    const side = i % 2 ? 1 : -1;
    m.userData.v = [f.ux * side * (2.5 + Math.random() * 2), 1.2 + Math.random() * 1.6, f.uz * side * (2.5 + Math.random() * 2)];
    m.userData.w = [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9];
    m.userData.t = 1.1;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function word(st, K, text, p, up, sc) {   // pops at the world spot p, lifted `up` metres
  const m = K.tag && K.tag(text); if (!m) return;
  m.position.set(p.x + st.f.cx * 0.5, p.y + (up || 0), p.z + st.f.cz * 0.5); m.scale.multiplyScalar(sc || 1.5);
  m.userData.v = [0, 1.5, 0]; m.userData.t = 0.8;
  K.ctx.scene.add(m); st.drops.push(m);
}
function onEv(e, st, K) {
  if (Array.isArray(e)) {
    if (e[0] === 'lock') snd(K, 150, 55, 0.09, 0.16, 'square');
    else if (e[0] === 'ep') {
      const n = e[1];
      st.shake = 0.22 + 0.14 * n; st.clap = 1.1;   // multi-row: "ÉP! ÉP!" and a harder shake
      for (const row of e[2]) sheets(st, K, row);
      const mid = e[2][0], top = e[2][e[2].length - 1];
      word(st, K, 'ÉP', cellPos(st, (W - 1) / 2, mid), 0.4, n > 1 ? 2.4 : 1.9);
      if (n > 1) word(st, K, 'ÉP', cellPos(st, (W - 1) / 2, top), CS + 0.4, 2.4);
      snd(K, 95, 38, 0.3, 0.26, 'sawtooth'); snd(K, 1300, 260, 0.18, 0.1, 'square'); bell(K);
    }
    return;
  }
  if (e === 'win') { st.won = 0.01; bell(K); snd(K, 523, 523, 0.14, 0.12, 'triangle'); snd(K, 659, 659, 0.14, 0.12, 'triangle', 0.15); snd(K, 784, 784, 0.3, 0.14, 'triangle', 0.3); K.cue('XẾP XONG!', 'ALL LOADED!', '#7dff9a', 1.3, 0.8); }
  else if (e === 'lose') {
    st.wait = 2.2; snd(K, 300, 70, 0.5, 0.2, 'sawtooth'); K.cue('ĐẦY TỚI NÓC!', 'FULL TO THE TOP!', '#ff7a5c', 1.4, 0.8);
    K.toast('Cô đồng nát: Đầy tới nóc rồi! Dỡ xuống, xếp lại nào!', 'Scrap lady: Full to the top! Unload it, we stack again!', '#ff9d5c');
  }
}

// ---------------------------------------------------------------- drawing (pooled cell meshes, shared geometry)
function drawCell(st, K, i, col, row, color, ghost, sz) {
  let m = st.pool[i];
  if (!m) { m = new K.THREE.Mesh(sg(K).box); m.rotation.order = 'YXZ'; m.rotation.y = st.ry; K.ctx.scene.add(m); st.pool[i] = m; st.mine.push(m); }
  m.visible = true;
  m.material = ghost ? gm(K, color) : sm(K, color);
  const p = cellPos(st, col, row), s = (sz || CS) * (ghost ? 0.9 : 0.94);
  m.position.set(p.x + st.f.cx * 0.03, p.y, p.z + st.f.cz * 0.03);
  m.scale.set(s, s, ghost ? 0.1 : CS * 0.92);
}
function pose(st, K, h) {
  const G = st.G; let i = 0;
  for (let row = 0; row < H; row++) for (let col = 0; col < W; col++) {
    const v = G.grid[row][col];
    if (v) drawCell(st, K, i++, col, row, SHAPES[v - 1].col, false);
  }
  if (G.cur && !G.over) {   // the falling piece + its ghost at the landing spot
    const c = G.cur, cs = cellsOf(c.t, c.r);
    let gy = c.y; while (!hit(G.grid, c.t, c.r, c.x, gy + 1)) gy++;
    if (gy > c.y) for (const [cx2, cy2] of cs) drawCell(st, K, i++, c.x + cx2, gy + cy2, SHAPES[c.t].col, true);
    for (const [cx2, cy2] of cs) drawCell(st, K, i++, c.x + cx2, c.y + cy2, SHAPES[c.t].col, false);
  }
  // next-piece preview: cells laid out around the little tray's centre
  {
    const cs = cellsOf(G.nextT, 0), NS = 0.3;
    let minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (const [x, y] of cs) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const cu = (minX + maxX) / 2, cv = (minY + maxY) / 2;
    for (const [x, y] of cs) {
      const u = st.tray.u + (x - cu) * NS, yy = st.tray.yy - (y - cv) * NS;
      let m = st.pool[i];
      if (!m) { m = new K.THREE.Mesh(sg(K).box); m.rotation.order = 'YXZ'; m.rotation.y = st.ry; K.ctx.scene.add(m); st.pool[i] = m; st.mine.push(m); }
      m.visible = true; m.material = sm(K, SHAPES[G.nextT].col);
      const p = { x: st.f.x + st.f.ux * u, z: st.f.z + st.f.uz * u };
      m.position.set(p.x + st.f.cx * 0.14, st.f.y + yy, p.z + st.f.cz * 0.14);
      m.scale.set(NS * 0.94, NS * 0.94, 0.24);
      i++;
    }
  }
  for (; i < st.pool.length; i++) st.pool[i].visible = false;
  // Cô đồng nát claps: a happy two-foot bounce, arms in (the cast model has no clap bones)
  if (st.co && st.co.children && st.co.children.length) {
    st.clap = Math.max(0, st.clap - h);
    const j = st.clap > 0 ? Math.abs(Math.sin(st.time * 13)) * 0.14 : Math.abs(Math.sin(st.time * 2.2)) * 0.02;
    st.co.position.y = st.f.y + 0.03 + j;
    st.co.rotation.z = st.clap > 0 ? Math.sin(st.time * 13) * 0.06 : 0;
  }
  // camera: fixed, with a shake that decays after every ÉP
  st.shake = Math.max(0, st.shake - h);
  const b = st.camBase;
  st.cam.p[0] = b[0] + (st.shake > 0 ? (Math.random() - 0.5) * st.shake * 0.5 : 0);
  st.cam.p[1] = b[1] + (st.shake > 0 ? (Math.random() - 0.5) * st.shake * 0.5 : 0);
  st.cam.p[2] = b[2];
  for (let k = st.drops.length - 1; k >= 0; k--) {
    const m = st.drops[k], v = m.userData.v; v[1] -= 7 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.w) { m.rotation.x += m.userData.w[0] * h; m.rotation.z += m.userData.w[2] * h; }
    if (m.userData.t <= 0 || m.position.y < st.f.y) { K.ctx.scene.remove(m); st.drops.splice(k, 1); }
  }
}

export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  if (st.won) { st.won += h; if (st.won > 1.5) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; } }
  else if (st.wait > 0) { st.wait -= h; if (st.wait <= 0) { st.G = newGame(); st.held = {}; } }   // she unloads the cart, again on the spot
  else { das(st, K, h); step(G, h); }
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  place(st, K); pose(st, K, h);
}
export function hud(st, def, en) {
  const G = st.G || { rows: 0 };
  return {
    prog: en ? 'Crushed ' + G.rows + '/' + GOAL + ' rows' : 'Đã ép ' + G.rows + '/' + GOAL + ' hàng',
    bar: G.rows / GOAL,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.dongnat) K.ctx.freeCam = null;
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;      // home to the corner, unless he fainted or left already
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  st.mine = []; st.drops = []; st.pool = []; st.held = {};
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDongNat = { init, tick, hud, key: () => false, end };