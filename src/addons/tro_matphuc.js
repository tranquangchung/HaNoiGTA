// tro_matphuc.js — ch4m20 "Mật phục trong chợ": classic minesweeper in the market yard.
// 8×9 chalk grid, ~1.7 m cells, 12 cops hiding under market covers (thúng, sọt rau, bao
// tải, chậu cá úp — every cell looks equally suspicious). Arrow keys hop Minh cell to
// cell; an opened cell paints its number on the floor (1 green, 2 yellow, 3 and up red), a 0
// floods its neighbours like minesweeper. Step on a cop: the lid pops, the cop says
// "Chào em!", Minh is startled and hops back to the FRONT gate — revealed numbers stay
// and that cop's cell is now visible. Reach the back gate (row 0) to win. No losing.
// The board is generated VERIFIED: the start cell is 0 and a no-guess path to the back
// gate always exists (the logic solver below proves it — rules are pure, node-testable).
export const COLS = 8, ROWS = 9, MINES = 12, CELL = 1.7;
export const START_R = ROWS - 1, START_C = 3;
const N8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const ID = (r, c) => r * COLS + c;
const ROW = (i) => (i / COLS) | 0;
const COL = (i) => i % COLS;
const inB = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;

// ---------------------------------------------------------------- rules (no three.js, testable)
function computeNums(mines) {
  const num = new Int8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = ID(r, c); if (mines[i]) continue;
    let n = 0;
    for (const [dr, dc] of N8) { const rr = r + dr, cc = c + dc; if (inB(rr, cc) && mines[ID(rr, cc)]) n++; }
    num[i] = n;
  }
  return num;
}
// open cell i and cascade through 0-cells (classic flood, 8 neighbours)
function flood(G, i) {
  const list = [], stack = [i];
  while (stack.length) {
    const j = stack.pop();
    if (G.opened[j] || G.seen[j] || G.mines[j]) continue;
    G.opened[j] = 1; list.push(j);
    if (G.num[j] === 0) for (const [dr, dc] of N8) {
      const r = ROW(j) + dr, c = COL(j) + dc;
      if (inB(r, c)) stack.push(ID(r, c));
    }
  }
  return list;
}
// Logic solver used to VERIFY every generated board: from the flooded start, iterate the
// two classic deduction rules (known-mines == number → all unknowns safe; number − known
// mines == unknowns → all unknowns are mines) to a fixpoint. Solvable when the 4-dir BFS
// from the start (arrow keys only hop sideways) reaches a row-0 back-gate cell that is
// deduced safe. No guessing needed, ever.
function solvable(mines) {
  const num = computeNums(mines);
  const opened = new Uint8Array(COLS * ROWS), km = new Uint8Array(COLS * ROWS);
  const open0 = (j) => {
    const st = [j];
    while (st.length) {
      const q = st.pop();
      if (opened[q] || km[q] || mines[q]) continue;
      opened[q] = 1;
      if (num[q] === 0) for (const [dr, dc] of N8) {
        const r = ROW(q) + dr, c = COL(q) + dc;
        if (inB(r, c)) { const k = ID(r, c); if (!opened[k] && !km[k] && !mines[k]) st.push(k); }
      }
    }
  };
  open0(ID(START_R, START_C));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < COLS * ROWS; i++) {
      if (!opened[i]) continue;
      let n = 0; const unk = [];
      for (const [dr, dc] of N8) {
        const r = ROW(i) + dr, c = COL(i) + dc;
        if (!inB(r, c)) continue;
        const k = ID(r, c);
        if (km[k]) n++; else if (!opened[k]) unk.push(k);
      }
      if (!unk.length) continue;
      if (num[i] === n) { for (const k of unk) { open0(k); changed = true; } }
      else if (num[i] - n === unk.length) { for (const k of unk) km[k] = 1; changed = true; }
    }
  }
  const seenB = new Uint8Array(COLS * ROWS), q = [ID(START_R, START_C)];
  seenB[q[0]] = 1;
  while (q.length) {
    const i = q.pop();
    if (ROW(i) === 0) return true;
    for (const [dr, dc] of N4) {
      const r = ROW(i) + dr, c = COL(i) + dc;
      if (!inB(r, c)) continue;
      const k = ID(r, c);
      if (opened[k] && !seenB[k]) { seenB[k] = 1; q.push(k); }
    }
  }
  return false;
}
// No free ride: a patch of empty cells may open at most SPAN rows at once, so the way to
// the back gate always has to be worked out from the numbers.
const SPAN = 4;
function tooOpen(mines) {
  const num = computeNums(mines), done = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < COLS * ROWS; i++) {
    if (mines[i] || num[i] || done[i]) continue;
    let lo = ROWS, hi = 0; const st = [i]; done[i] = 1;
    while (st.length) {
      const q = st.pop();
      for (const [dr, dc] of N8) {
        const rr = ROW(q) + dr, cc = COL(q) + dc; if (!inB(rr, cc)) continue;
        lo = Math.min(lo, rr); hi = Math.max(hi, rr);
        const k = ID(rr, cc); if (!num[k] && !mines[k] && !done[k]) { done[k] = 1; st.push(k); }
      }
    }
    if (hi - lo + 1 > SPAN) return true;
  }
  return false;
}
// Constructive generation: place mines one by one, keeping the board solvable after
// every placement. The start cell and its 8 neighbours stay mine-free (start = 0).
function genMines(rnd) {
  const banned = new Set([ID(START_R, START_C)]);
  for (const [dr, dc] of N8) { const r = START_R + dr, c = START_C + dc; if (inB(r, c)) banned.add(ID(r, c)); }
  const free = [];
  for (let i = 0; i < COLS * ROWS; i++) if (!banned.has(i)) free.push(i);
  for (let att = 0; att < 400; att++) {
    const mines = new Uint8Array(COLS * ROWS);
    const cand = free.slice();
    for (let i = cand.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    let placed = 0, ci = 0, ok = true;
    while (placed < MINES) {
      let got = false;
      while (ci < cand.length) {
        const c = cand[ci++];
        mines[c] = 1;
        if (solvable(mines)) { placed++; got = true; break; }
        mines[c] = 0;
      }
      if (!got) { ok = false; break; }
    }
    if (ok && !tooOpen(mines)) return mines;
  }
  return null; // practically unreachable — newGame retries
}
export function newGame(rnd) {
  rnd = rnd || Math.random;
  let mines = null, guard = 0;
  while (!mines && guard++ < 50) mines = genMines(rnd);
  if (!mines) mines = new Uint8Array(COLS * ROWS); // never in practice; board stays playable
  const G = {
    rnd, mines, num: computeNums(mines),
    opened: new Uint8Array(COLS * ROWS), seen: new Uint8Array(COLS * ROWS),
    pos: ID(START_R, START_C), hits: 0, ev: [], over: '', t: 0,
  };
  const list = flood(G, G.pos); // start cell is 0 by construction — it opens with its flood
  G.ev.push(['open', G.pos, list]);
  return G;
}
// One hop with the arrow keys. Walk on opened cells is free; a fresh cell opens (and
// floods when 0); a cop cell pops the lid and sends Minh back to the front gate —
// everything already revealed stays revealed. Row 0 = the back gate = win.
export function move(G, dr, dc) {
  if (G.over) return;
  const r = ROW(G.pos) + dr, c = COL(G.pos) + dc;
  if (!inB(r, c)) { G.ev.push(['bump']); return; }
  const t = ID(r, c);
  const land = () => { if (ROW(G.pos) === 0 && !G.over) { G.over = 'win'; G.ev.push(['win']); } };
  if (G.opened[t] || G.seen[t]) { G.pos = t; G.ev.push(['walk']); land(); return; }
  if (G.mines[t]) { G.seen[t] = 1; G.hits++; G.ev.push(['mine', t]); G.pos = ID(START_R, START_C); return; }
  G.pos = t;
  const list = flood(G, t);
  G.ev.push(['open', t, list]);
  land();   // a 0-flood can reveal row-0 cells too — arriving there by any means wins
}
// Play-time deduction on what the player has actually seen (opened numbers + revealed
// cop cells). Same two rules as the generator, so the fixpoint is always at least as
// strong as at generation time — a deduced path to the back gate never disappears.
export function deduce(G) {
  const safe = new Uint8Array(COLS * ROWS), km = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < COLS * ROWS; i++) { if (G.opened[i]) safe[i] = 1; if (G.seen[i]) km[i] = 1; }
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < COLS * ROWS; i++) {
      if (!safe[i]) continue;
      let n = 0; const unk = [];
      for (const [dr, dc] of N8) {
        const r = ROW(i) + dr, c = COL(i) + dc;
        if (!inB(r, c)) continue;
        const k = ID(r, c);
        if (km[k]) n++; else if (!safe[k]) unk.push(k);
      }
      if (!unk.length) continue;
      if (G.num[i] === n) { for (const k of unk) { safe[k] = 1; changed = true; } }
      else if (G.num[i] - n === unk.length) { for (const k of unk) { km[k] = 1; changed = true; } }
    }
  }
  return { safe, km };
}
// Next safe hop toward the back gate ({dr, dc}), or null when nothing is deducible yet.
export function hint(G) {
  if (G.over) return null;
  const { safe } = deduce(G);
  const from = new Int16Array(COLS * ROWS).fill(-1);
  const q = [G.pos]; from[G.pos] = -2;
  let hit = -1;
  while (q.length) {
    const i = q.shift();
    if (ROW(i) === 0 && i !== G.pos) { hit = i; break; }
    for (const [dr, dc] of N4) {
      const r = ROW(i) + dr, c = COL(i) + dc;
      if (!inB(r, c)) continue;
      const k = ID(r, c);
      if (safe[k] && from[k] === -1) { from[k] = i; q.push(k); }
    }
  }
  if (hit < 0) return null;
  let cur = hit;
  while (from[cur] !== G.pos) cur = from[cur];
  return { dr: ROW(cur) - ROW(G.pos), dc: COL(cur) - COL(G.pos) };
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
// ---------------------------------------------------------------- scene helpers
const NUMC = { 1: '#3ddc6a', 2: '#ffd23e', 3: '#ff5252' };
const NUMM = {};
function numMat(T, n) {                                   // big painted floor number, cached
  const k = String(n);
  if (NUMM[k]) return NUMM[k];
  if (typeof document === 'undefined' || !document.createElement) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g2 = cv.getContext('2d');
  g2.font = 'bold 108px system-ui, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.lineWidth = 14; g2.strokeStyle = '#1a1e26'; g2.strokeText(k, 64, 70);
  g2.fillStyle = NUMC[k] || '#ff5252'; g2.fillText(k, 64, 70);
  NUMM[k] = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false });
  return NUMM[k];
}
const SIGNS = {};
function signMat(T, text) {
  if (SIGNS[text]) return SIGNS[text];
  if (typeof document === 'undefined' || !document.createElement) return null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112;
  const g2 = cv.getContext('2d');
  g2.fillStyle = 'rgba(26,30,40,.92)'; g2.fillRect(0, 0, 512, 112);
  g2.strokeStyle = '#d8cfae'; g2.lineWidth = 8; g2.strokeRect(4, 4, 504, 104);
  g2.font = 'bold 62px system-ui, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillStyle = '#fff'; g2.fillText(text, 256, 60);
  SIGNS[text] = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true });
  return SIGNS[text];
}
const cellX = (st, c) => st.sx + (c - (COLS - 1) / 2) * CELL;
const cellZ = (st, r) => st.sz + (r - (ROWS - 1) / 2) * CELL;
export function init(st, def, spot, K) {
  st.mine = []; st.time = 0; st.anim = null; st.shake = 0; st.face = Math.PI; st.won = 0;
  st.G = newGame(); st.hint = () => hint(st.G);
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };        // open ground, no wires or lamp posts over the board
  spot = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(spot.x, spot.z) || 0; } catch (e) { y = 0; }
  st.y = y; st.sx = spot.x; st.sz = spot.z;
  const rnd = st.G.rnd, W = COLS * CELL, D = ROWS * CELL, add = (g) => { K.ctx.scene.add(g); st.mine.push(g); return g; };
  const yard = new T.Mesh(new T.BoxGeometry(27, 0.3, 28), new T.MeshLambertMaterial({ color: 0x8d8578 })); yard.position.set(spot.x, y - 0.13, spot.z); add(yard);
  // chalk grid: thin quads so the lines survive from the high camera
  const gw = 0.055, pos = [];
  const quad = (x1, z1, x2, z2) => {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz) || 1, nx = -dz / L * gw / 2, nz = dx / L * gw / 2;
    pos.push(x1 + nx, 0, z1 + nz, x2 + nx, 0, z2 + nz, x2 - nx, 0, z2 - nz, x1 + nx, 0, z1 + nz, x2 - nx, 0, z2 - nz, x1 - nx, 0, z1 - nz);
  };
  for (let c = 0; c <= COLS; c++) { const x = -W / 2 + c * CELL; quad(x, -D / 2, x, D / 2); }
  for (let r = 0; r <= ROWS; r++) { const z = -D / 2 + r * CELL; quad(-W / 2, z, W / 2, z); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const grid = new T.Mesh(gg, new T.MeshBasicMaterial({ color: 0xf2eee2, transparent: true, opacity: 0.85 }));
  grid.position.set(spot.x, y + 0.055, spot.z); add(grid);
  // covers: four market-object types on InstancedMesh, every cell equally suspicious
  const coverDefs = [
    [new T.CylinderGeometry(0.68, 0.55, 0.2, 14), 0xc09254, 0.10],  // thúng
    [new T.CylinderGeometry(0.5, 0.4, 0.55, 12), 0x7d9a58, 0.275],  // sọt rau
    [new T.BoxGeometry(0.78, 0.62, 0.56), 0xcbbfa2, 0.31],          // bao tải
    [new T.CylinderGeometry(0.6, 0.46, 0.34, 14), 0x607d8b, 0.17],  // chậu cá úp
  ];
  const counts = [0, 0, 0, 0], kinds = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < COLS * ROWS; i++) { kinds[i] = (rnd() * 4) | 0; counts[kinds[i]]++; }
  const M4 = new T.Matrix4(), QT = new T.Quaternion(), EU = new T.Euler(), VV = new T.Vector3(), SS = new T.Vector3();
  const setI = (mesh, slot, x, y2, z, ry, sc) => {
    EU.set(0, ry, 0); QT.setFromEuler(EU); VV.set(x, y2, z); SS.setScalar(sc);
    M4.compose(VV, QT, SS); mesh.setMatrixAt(slot, M4); mesh.instanceMatrix.needsUpdate = true;
  };
  st.setI = setI;
  const covMesh = coverDefs.map((d, t) => {
    const mesh = new T.InstancedMesh(d[0], new T.MeshLambertMaterial({ color: d[1] }), Math.max(1, counts[t]));
    mesh.position.set(spot.x, y, spot.z); add(mesh); mesh.userData.h = d[2]; return mesh;
  });
  const slotOf = [0, 0, 0, 0]; st.cov = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    const t = kinds[i], mesh = covMesh[t], sl = slotOf[t]++;
    const rx = cellX(st, COL(i)) - spot.x, rz = cellZ(st, ROW(i)) - spot.z;
    setI(mesh, sl, rx, mesh.userData.h, rz, rnd() * 6.28, 0.92 + rnd() * 0.16);
    st.cov.push({ m: mesh, s: sl });
  }
  // opened floor tiles (shown as cells open)
  const tileGeo = new T.PlaneGeometry(CELL - 0.1, CELL - 0.1); tileGeo.rotateX(-Math.PI / 2);
  st.tiles = new T.InstancedMesh(tileGeo, new T.MeshLambertMaterial({ color: 0x3a352c, transparent: true, opacity: 0.78, depthWrite: false }), COLS * ROWS);
  st.tiles.position.set(spot.x, y + 0.045, spot.z); add(st.tiles);
  for (let i = 0; i < COLS * ROWS; i++) setI(st.tiles, i, cellX(st, COL(i)) - spot.x, 0, cellZ(st, ROW(i)) - spot.z, 0, 0);
  st.decalG = new T.PlaneGeometry(1.15, 1.15); st.decalG.rotateX(-Math.PI / 2);
  // gates
  const gate = (z, text) => {
    for (const sx2 of [-1.5, 1.5]) {
      const p2 = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 1.7, 8), new T.MeshLambertMaterial({ color: 0x6b4a2a }));
      p2.position.set(spot.x + sx2, y + 0.85, spot.z + z); add(p2);
    }
    const sm = signMat(T, text);
    if (sm) { const sg = new T.Mesh(new T.PlaneGeometry(2.9, 0.62), sm); sg.position.set(spot.x, y + 1.75, spot.z + z); add(sg); }
  };
  gate(-D / 2 - 0.55, 'CỔNG SAU'); gate(D / 2 + 0.55, 'CỔNG TRƯỚC');
  // stalls ringing the yard + vendors watching
  const AWN = [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad, 0x16a085];
  const stall = (x, z, ci) => {
    const g = new T.Group();
    const base = new T.Mesh(new T.BoxGeometry(2.6, 0.85, 1.3), new T.MeshLambertMaterial({ color: 0x8a6238 }));
    base.position.y = 0.425; g.add(base);
    const aw = new T.Mesh(new T.BoxGeometry(2.9, 0.08, 1.75), new T.MeshLambertMaterial({ color: AWN[ci % 6] }));
    aw.position.y = 1.9; g.add(aw);
    g.position.set(x, y, z); g.rotation.y = Math.atan2(spot.x - x, spot.z - z); add(g);
  };
  for (let i = 0; i < 4; i++) { stall(spot.x - (W / 2 + 2.3), spot.z - 5.1 + i * 3.4, i); stall(spot.x + (W / 2 + 2.3), spot.z - 5.1 + i * 3.4, i + 2); }
  for (const dx2 of [-5.4, -1.8, 1.8, 5.4]) stall(spot.x + dx2, spot.z - (D / 2 + 2.3), dx2 > 0 ? 1 : 4);
  const VS = [0xb5523b, 0x4fa36b, 0x8a6fd1, 0xd8a13a, 0x3b8fd8, 0xc05a8a];
  const ven = [[-(W / 2 + 1.1), -3.4], [-(W / 2 + 1.1), 1.0], [W / 2 + 1.1, -3.4], [W / 2 + 1.1, 1.0], [-3.4, -(D / 2 + 1.1)], [3.4, -(D / 2 + 1.1)]];
  ven.forEach((v, i2) => {
    const g = (K.realPerson && K.realPerson(VS[i2], '')) || new T.Group();
    g.position.set(spot.x + v[0], y, spot.z + v[1]); g.rotation.y = Math.atan2(-v[0], -v[1]); add(g);
  });
  // the twelve: real policemen, sunk under their covers until somebody finds them
  st.cops = new Map();
  for (let i = 0; i < COLS * ROWS; i++) if (st.G.mines[i]) {
    const g = (K.realPerson && K.realPerson(0xc9a227, 'anh Phong')) || new T.Group();
    g.visible = false; g.position.set(cellX(st, COL(i)), y - 1.9, cellZ(st, ROW(i))); add(g); st.cops.set(i, { g, up: 0, on: false });
  }
  // the basket of fish on Minh's head
  const bk = st.basket = new T.Group(), bm = (geo, c, x, yy, z) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c })); m.position.set(x, yy, z); bk.add(m); return m; };
  bm(new T.CylinderGeometry(0.36, 0.27, 0.2, 14), 0xb9823f, 0, 0, 0);
  for (let i = 0; i < 4; i++) { const f = bm(new T.SphereGeometry(0.12, 8, 6), 0xaebfcc, (i - 1.5) * 0.14, 0.13, (i % 2) * 0.1 - 0.05); f.scale.set(0.6, 0.6, 2); f.rotation.y = i; }
  add(bk);
  // high oblique camera over the whole yard (front gate near, back gate far)
  st.camB = { p: [spot.x, y + 16, spot.z + 10.5], l: [spot.x, y, spot.z + 0.6] };
  st.cam = { p: st.camB.p.slice(), l: st.camB.l.slice(), matphuc: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  for (const e of st.G.ev.splice(0)) if (e[0] === 'open') for (const j of e[2]) showOpen(st, K, j);
  st.off = keys(st, K);
  place(st, K);
}
function showOpen(st, K, j) {
  const T = K.THREE, c = st.cov[j];
  if (c && c.m) st.setI(c.m, c.s, cellX(st, COL(j)) - st.sx, c.m.userData.h, cellZ(st, ROW(j)) - st.sz, 0, 0);
  if (st.tiles) st.setI(st.tiles, j, cellX(st, COL(j)) - st.sx, 0, cellZ(st, ROW(j)) - st.sz, 0, 1);
  const n = st.G.num[j];
  if (n > 0 && st.decalG) {
    const mat = numMat(T, n);
    if (mat) { const d = new T.Mesh(st.decalG, mat); d.position.set(cellX(st, COL(j)), st.y + 0.075, cellZ(st, ROW(j))); d.renderOrder = 3; K.ctx.scene.add(d); st.mine.push(d); }
  }
}
function place(st, K) {
  if (st.anim) return;
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.G) return;
  const G = st.G, x = cellX(st, COL(G.pos)), z = cellZ(st, ROW(G.pos));
  if (Math.hypot(s.x - x, s.z - z) > 0.03 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.face) {
    try { K.ctx.player.teleport(x, z, st.face); } catch (e) { /* headless */ }
  }
}
function startAnim(st, K, i, dur, delay) {
  const s = K.ctx.player && K.ctx.player.state;
  const tx = cellX(st, COL(i)), tz = cellZ(st, ROW(i));
  const fx = s ? s.x : tx, fz = s ? s.z : tz;
  st.face = Math.atan2(tx - fx, tz - fz);
  st.anim = { fx, fz, tx, tz, ry: st.face, t: delay || 0, dur };
}
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const AR = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const kd = (e) => {
    if (st.over || (K.ctx.state && K.ctx.state.paused) || !(AR[e.code] || e.code === 'Space')) return;
    e.preventDefault(); e.stopPropagation();
    const a = AR[e.code]; if (!a || e.repeat || st.won || (st.anim && st.anim.t < st.anim.dur * 0.6)) return;
    st.anim = null; move(st.G, a[0], a[1]);
  };
  window.addEventListener('keydown', kd, true);
  return () => window.removeEventListener('keydown', kd, true);
}

export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  const G = st.G;
  // player hop animation (also carries the startled hop back to the front gate)
  if (st.anim) {
    const a = st.anim; a.t += h;
    if (a.t >= 0) {
      const s2 = K.ctx.player && K.ctx.player.state;
      if (s2) {
        const k = Math.min(1, a.t / a.dur), e = k * k * (3 - 2 * k);
        s2.x = a.fx + (a.tx - a.fx) * e; s2.z = a.fz + (a.tz - a.fz) * e; s2.y = st.y;
        s2.vx = 0; s2.vz = 0; if (a.ry != null) s2.heading = a.ry;
      }
      if (a.t >= a.dur) st.anim = null;
    }
  }
  for (const c of st.cops.values()) if (c.on && c.up < 1) {              // a found policeman stands up and stays up
    c.up = Math.min(1, c.up + h / 0.2); c.g.visible = true; c.g.position.y = st.y + 0.05 - 1.95 * (1 - c.up) * (1 - c.up);
  }
  if (st.won) {                                                          // at the back gate all of them get up
    st.won += h; let k = 0;
    for (const [i, c] of st.cops) { k++; if (!c.on && st.won > 1.1 + k * 0.08) { c.on = true; showOpen(st, K, i); snd(K, 300 + k * 40, 200, 0.1, 0.08, 'square'); } }
    if (st.won > 3.6) { st.over = true; if (st.off) st.off(); st.off = null; K.succeed(); return; }
  }
  for (const e of G.ev.splice(0)) {
    if (e[0] === 'open') {
      for (const j of e[2]) showOpen(st, K, j);
      startAnim(st, K, e[1], 0.15);
      snd(K, 540, 720, 0.09, 0.09, 'triangle');
      if (e[2].length > 1) snd(K, 700, 950, 0.14, 0.07, 'sine');
    } else if (e[0] === 'walk') { startAnim(st, K, G.pos, 0.12); snd(K, 230, 170, 0.06, 0.05, 'triangle'); }
    else if (e[0] === 'bump') { st.shake = Math.max(st.shake, 0.25); snd(K, 150, 90, 0.1, 0.12, 'sawtooth'); }
    else if (e[0] === 'mine') {
      showOpen(st, K, e[1]); st.cops.get(e[1]).on = true;
      K.cue('Chào em!', 'Hey there!', '#ffd23e', 1.0, 0.95);
      snd(K, 200, 60, 0.28, 0.3, 'sawtooth'); snd(K, 880, 320, 0.32, 0.1, 'square');
      st.shake = 0.6;
      startAnim(st, K, ID(START_R, START_C), 0.5, -0.55);   // giật bắn, về cổng trước
    } else if (e[0] === 'win') {
      st.won = 0.01; K.cue('TỚI CỔNG SAU!', 'THE BACK GATE!', '#7dff9a', 0.9, 0.8);
      snd(K, 520, 1040, 0.3, 0.15, 'triangle');
    }
  }
  st.shake = Math.max(0, st.shake - h * 1.5);
  const sh = st.shake * 0.13;
  st.cam.p[0] = st.camB.p[0] + Math.sin(st.time * 47) * sh; st.cam.p[1] = st.camB.p[1] + Math.sin(st.time * 39) * sh * 0.6; st.cam.p[2] = st.camB.p[2];
  st.cam.l[0] = st.camB.l[0] + Math.sin(st.time * 53) * sh * 0.7; st.cam.l[1] = st.camB.l[1]; st.cam.l[2] = st.camB.l[2];
  place(st, K);
  const ps = K.ctx.player && K.ctx.player.state; if (ps) st.basket.position.set(ps.x, st.y + 1.92 + (st.anim ? 0.08 : 0), ps.z);
}
export function hud(st, def, en) {
  const G = st.G, r = G ? ROW(G.pos) : START_R;
  return { prog: en ? r + ' rows to the back gate · startled ' + (G ? G.hits : 0) + ' times' : 'Còn ' + r + ' hàng nữa tới cổng sau · Bị giật mình ' + (G ? G.hits : 0) + ' lần', bar: (START_R - r) / START_R };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.matphuc) K.ctx.freeCam = null;
  for (const m of [...(st.mine || [])]) if (m.parent) m.parent.remove(m);
  st.mine = []; st.anim = null; st.cops = new Map();
  const ps = K.ctx.player && K.ctx.player.state;
  if (ps && !ps.dead && st.back && Math.hypot(ps.x - st.sx, ps.z - st.sz) < 14) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troMatphuc = { init, tick, hud, key: () => false, end };