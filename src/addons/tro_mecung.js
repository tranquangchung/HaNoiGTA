// tro_mecung.js — ch9m44 "Mê cung trong ngõ": Pac-Man in an old Hanoi alley.
// Pure rules (node-testable) + three.js scene. Arrow keys steer; Minh keeps
// running, pre-turns land at the next junction. Papers = 60 sheets to
// collect; 4 bún đậu trays make the three goons flee for 6s; touching a
// fleeing goon knocks it out. Getting caught 3x reshuffles the papers and
// replays in place — the mission itself can never fail.
export const COLS = 15, ROWS = 13, CELL = 2, WRAP = 7, NPAPER = 60;
const DX = [0, 1, 0, -1], DR = [-1, 0, 1, 0]; // dir 0=N 1=E 2=S 3=W
const TRAYCELLS = [[1, 1], [13, 1], [1, 11], [13, 11]];
const START = [1, 7], MID = [7, 7];
const GOONHOME = [[9, 5], [11, 7], [9, 9]]; // odd-odd room cells: always open
export const PSPD = 3.8;

export function openAt(g, c, r) {
  if (c < 0 || c >= COLS) { if (r !== WRAP) return false; c = (c + COLS) % COLS; }
  if (r < 0 || r >= ROWS) return false;
  return !!g[r][c];
}

// 19x15 maze: rooms on odd coords (9x7), recursive backtracker, ~half of the
// dead ends braided open; row 7 wraps east-west so both alley ends connect.
export function newGrid(rnd) {
  rnd = rnd || Math.random;
  const g = [];
  for (let r = 0; r < ROWS; r++) g.push(new Array(COLS).fill(0));
  const RW = (COLS - 1) / 2, RH = (ROWS - 1) / 2;
  const seen = [];
  for (let r = 0; r < RH; r++) seen.push(new Array(RW).fill(0));
  const stack = [[0, 0]];
  seen[0][0] = 1; g[1][1] = 1;
  while (stack.length) {
    const top = stack[stack.length - 1], c = top[0], r = top[1];
    const opts = [];
    for (const d of [0, 1, 2, 3]) {
      const nc = c + DX[d], nr = r + DR[d];
      if (nc >= 0 && nc < RW && nr >= 0 && nr < RH && !seen[nr][nc]) opts.push(d);
    }
    if (!opts.length) { stack.pop(); continue; }
    const d = opts[(rnd() * opts.length) | 0];
    const nc = c + DX[d], nr = r + DR[d];
    seen[nr][nc] = 1;
    g[2 * nr + 1][2 * nc + 1] = 1;
    g[2 * r + 1 + DR[d]][2 * c + 1 + DX[d]] = 1;
    stack.push([nc, nr]);
  }
  // braid dead ends so goons can circle and paper is always reachable
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    if (!g[r][c]) continue;
    let n = 0;
    for (const d of [0, 1, 2, 3]) if (openAt(g, c + DX[d], r + DR[d])) n++;
    if (n > 1) continue;                                  // no dead ends at all: a dead end with a goon behind you is just unfair
    const opts = [];
    for (const d of [0, 1, 2, 3]) {
      const nc = c + DX[d], nr = r + DR[d];
      if (nc < 1 || nc > COLS - 2 || nr < 1 || nr > ROWS - 2) continue;
      if (!g[nr][nc] && openAt(g, nc + DX[d], nr + DR[d])) opts.push(d);
    }
    if (opts.length) {
      const d = opts[(rnd() * opts.length) | 0];
      g[r + DR[d]][c + DX[d]] = 1;
    }
  }
  g[WRAP][0] = 1; g[WRAP][COLS - 1] = 1; // both alley mouths open into each other
  return g;
}

export function newGame(rnd) {
  const G = { grid: newGrid(rnd), t: 0, power: 0, catches: 0, got: 0, total: 0, grace: 1.0, over: null, ev: [] };
  G.me = { c: START[0], r: START[1], dir: -1, want: -1, t: 0 };
  G.goons = [0, 1, 2].map((i) => ({
    c: GOONHOME[i][0], r: GOONHOME[i][1], dir: -1, t: 0, state: 'song', wake: 0,
    mode: i === 2 ? 'loc' : 'duoi', mT: i === 2 ? 2.5 : 0, spd: 1.9,
  }));
  G.tray = [1, 1, 1, 1];
  placePapers(G, rnd);
  return G;
}

function key(c, r) { return r * COLS + ((c % COLS) + COLS) % COLS; }

function placePapers(G, rnd) {
  rnd = rnd || Math.random;
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!G.grid[r][c]) continue;
    if (c === START[0] && r === START[1]) continue;
    if (TRAYCELLS.some((tc) => tc[0] === c && tc[1] === r)) continue;
    cells.push([c, r]);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp;
  }
  G.papers = new Set(cells.slice(0, NPAPER).map((p) => key(p[0], p[1])));
  G.total = G.papers.size; G.got = 0;
}

function wrapM(M) { if (M.c >= COLS) M.c = 0; else if (M.c < 0) M.c = COLS - 1; }
export function mpos(M) {
  return M.dir >= 0
    ? { x: M.c + DX[M.dir] * M.t, z: M.r + DR[M.dir] * M.t }
    : { x: M.c, z: M.r };
}
// advance a mover along open cells; pick(M) -> dir or -1; onArrive(c,r) per cell
function stepMover(g, M, h, spd, pick, onArrive) {
  let dist = spd * h, guard = 0;
  while (dist > 1e-9 && guard++ < 8) {
    if (M.dir < 0) {
      const d = pick(M);
      if (d < 0) return;
      M.dir = d; M.t = 0;
    }
    const left = 1 - M.t;
    if (dist < left) { M.t += dist; return; }
    dist -= left; M.t = 0;
    M.c += DX[M.dir]; M.r += DR[M.dir]; wrapM(M);
    if (onArrive) onArrive(M.c, M.r);
    const nd = pick(M);
    if (nd < 0) { M.dir = -1; return; }
    M.dir = nd;
  }
}

function greedy(g, M, tc, tr, noBack) {
  let best = -1, bs = 1e9;
  for (const d of [0, 1, 2, 3]) {
    if (noBack >= 0 && M.dir >= 0 && d === (noBack + 2) % 4) continue;
    const nc = M.c + DX[d], nr = M.r + DR[d];
    if (!openAt(g, nc, nr)) continue;
    let s = Math.hypot(nc - tc, nr - tr);
    if (d === M.dir) s -= 0.08;
    if (s < bs) { bs = s; best = d; }
  }
  return best;
}

export function press(G, dir) { if (!G.over) G.me.want = dir; }

export function stepG(G, h, rnd) {
  if (G.over) return;
  rnd = rnd || Math.random;
  G.t += h;
  if (G.grace > 0) { G.grace -= h; if (G.catches && G.grace > 0.8) return; }   // a breath after being caught
  if (G.power > 0) G.power = Math.max(0, G.power - h);
  const g = G.grid;
  const eat = (c, r) => {
    const k = key(c, r);
    if (G.papers.has(k)) { G.papers.delete(k); G.got++; G.ev.push(['soat']); }
    const ti = TRAYCELLS.findIndex((tc) => tc[0] === c && tc[1] === r);
    if (ti >= 0 && G.tray[ti]) { G.tray[ti] = 0; G.power = 6; G.ev.push(['bun', ti]); }
  };
  const me = G.me;                                     // turning straight back works at once, not at the next corner
  if (me.t > 0 && me.dir >= 0 && me.want === (me.dir + 2) % 4) { me.c += DX[me.dir]; me.r += DR[me.dir]; wrapM(me); me.dir = me.want; me.t = 1 - me.t; }
  stepMover(g, G.me, h, PSPD, (M) => {
    if (M.want >= 0 && openAt(g, M.c + DX[M.want], M.r + DR[M.want])) return M.want;
    if (M.dir >= 0 && openAt(g, M.c + DX[M.dir], M.r + DR[M.dir])) return M.dir;
    return -1;
  }, eat);
  if (G.me.t === 0 && G.me.dir >= 0) eat(G.me.c, G.me.r);
  const pp = mpos(G.me);
  for (let i = 0; i < G.goons.length; i++) {
    const go = G.goons[i];
    if (go.state === 'ngat') {
      go.wake -= h;
      if (go.wake <= 0) {
        const gp = { x: go.c, z: go.r };
        if (Math.hypot(gp.x - pp.x, gp.z - pp.z) > 1.5) {
          go.state = 'song'; go.c = MID[0]; go.r = MID[1]; go.dir = -1; go.t = 0;
        } else go.wake = 0.5;
      }
      continue;
    }
    go.spd = G.power > 0 ? 1.7 : Math.min(2.8, 2.15 + G.t * 0.01) - i * 0.12;   // holding their noses they can hardly run
    let pick;
    if (G.power > 0) {
      // power up: run away, maximize distance from Minh
      pick = (M) => {
        let best = -1, bs = -1e9;
        for (const d of [0, 1, 2, 3]) {
          const nc = M.c + DX[d], nr = M.r + DR[d];
          if (!openAt(g, nc, nr)) continue;
          const s = Math.hypot(nc - pp.x, nr - pp.z) + rnd() * 0.05 + (d === M.dir ? 0.3 : 0);
          if (s > bs) { bs = s; best = d; }
        }
        return best;
      };
    } else if (i === 0) {
      pick = (M) => greedy(g, M, pp.x, pp.z, go.dir); // red: chase straight
    } else if (i === 1) {
      const pd = G.me.dir >= 0 ? G.me.dir : 1; // blue: cut off ahead
      pick = (M) => greedy(g, M, pp.x + DX[pd] * 3, pp.z + DR[pd] * 3, go.dir);
    } else {
      // yellow: chases for a while, then wanders lost, then chases again
      go.mT -= h;
      if (go.mT <= 0) {
        go.mode = go.mode === 'loc' ? 'duoi' : 'loc';
        go.mT = go.mode === 'loc' ? 2 + rnd() * 2.5 : 3.5 + rnd() * 2;
      }
      if (go.mode === 'loc') {
        pick = (M) => {
          const opts = [];
          for (const d of [0, 1, 2, 3]) {
            if (d === (M.dir + 2) % 4) continue;
            if (openAt(g, M.c + DX[d], M.r + DR[d])) opts.push(d);
          }
          return opts.length ? opts[(rnd() * opts.length) | 0] : (M.dir >= 0 ? M.dir : -1);
        };
      } else pick = (M) => greedy(g, M, pp.x, pp.z, go.dir);
    }
    stepMover(g, go, h, go.spd, pick, null);
  }
  if (G.grace <= 0 && !G.over) {
    for (let i = 0; i < G.goons.length; i++) {
      const go = G.goons[i];
      if (go.state !== 'song') continue;
      const gp = mpos(go);
      const d = Math.hypot(gp.x - pp.x, gp.z - pp.z);
      if (G.power > 0) {
        if (d < 0.7) { go.state = 'ngat'; go.wake = 4; G.ev.push(['ngat', i]); }
      } else if (d < 0.5) {
        G.catches++;
        G.ev.push(G.catches >= 3 ? ['lai'] : ['tom']);
        if (G.catches >= 3) { G.catches = 0; G.tray = [1, 1, 1, 1]; placePapers(G, rnd); G.t = 0; }
        G.power = 0;
        G.me.c = START[0]; G.me.r = START[1]; G.me.dir = -1; G.me.t = 0; G.me.want = -1;
        G.grace = 1.6;
        G.goons.forEach((o, i) => { o.c = GOONHOME[i][0]; o.r = GOONHOME[i][1]; o.dir = -1; o.t = 0; o.state = 'song'; });
        break;
      }
    }
  }
  if (G.got >= G.total && !G.over) { G.over = 'win'; G.ev.push('win'); }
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
      sph: new T.SphereGeometry(0.5, 10, 8),
      cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10),
      box: new T.BoxGeometry(1, 1, 1),
      plane: new T.PlaneGeometry(0.72, 0.52),
      torus: new T.TorusGeometry(0.42, 0.05, 6, 20),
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

// ---------------------------------------------------------------- keys
const ARROW = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const d = ARROW[e.code];
    if (st.over || (K.ctx.state && K.ctx.state.paused) || d === undefined) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) press(st.G, d);
  };
  window.addEventListener('keydown', kd, true);
  return () => window.removeEventListener('keydown', kd, true);
}

// ---------------------------------------------------------------- scene
// The maze stands on open ground by the lake (same lot as tro_dapchuot): the
// camera looks from +c, so screen-up = -c = row 0 and screen-right = +u = col+1.
// Walls stay ~1.6 m so the steep tilted camera still sees most corridors.
const BIG = 1.9;                                       // seen from high up, people have to be a size bigger
const WALLPAL = [0xa89463, 0xb09c6b, 0x9c8a5c, 0xa89463, 0xb4a070, 0x96855a];

export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.smoke = []; st.G = newGame(); st.time = 0; st.shake = 0; st.lastRy = 0; st.won = 0;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
  const p0 = { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  const cx = Math.cos(0.25), cz = Math.sin(0.25);
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, v) => ({ x: p0.x + st.f.ux * u + cx * v, z: p0.z + st.f.uz * u + cz * v });
  st.cellW = (c, r) => at((c - (COLS - 1) / 2) * CELL, (r - (ROWS - 1) / 2) * CELL);
  st.dirVec = (d) => ({ x: st.f.ux * DX[d] + cx * DR[d], z: st.f.uz * DX[d] + cz * DR[d] });
  const face = Math.atan2(cx, cz);
  const add = (g, u, v, ry, h) => { const p = at(u, v); g.position.set(p.x, y + (h || 0), p.z); g.rotation.y = ry || 0; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const G = st.G;
  // open lot like tro_dapchuot: brick-paved apron, low wall round the edge,
  // dark dirt under the maze itself so ochre walls and white papers stand out
  const ground = new T.Mesh(sg(K).box, sm(K, 0x8a5a44)); ground.scale.set(COLS * CELL + 4, 0.1, ROWS * CELL + 4);
  add(ground, 0, 0, face, 0.02);
  const dirt = new T.Mesh(sg(K).box, sm(K, 0x77736c)); dirt.scale.set(COLS * CELL, 0.1, ROWS * CELL);
  add(dirt, 0, 0, face, 0.06);
  for (const w of [[0, -(ROWS * CELL / 2 + 2.4), COLS * CELL + 5.4, 0.3], [0, ROWS * CELL / 2 + 2.4, COLS * CELL + 5.4, 0.3],
    [-(COLS * CELL / 2 + 2.4), 0, 0.3, ROWS * CELL + 4.8], [COLS * CELL / 2 + 2.4, 0, 0.3, ROWS * CELL + 4.8]]) {
    const lw = new T.Mesh(sg(K).box, sm(K, 0xc7a24a)); lw.scale.set(w[2], 1.0, w[3]);
    const p = at(w[0], w[1]); lw.position.set(p.x, y + 0.5, p.z); lw.rotation.y = face;
    K.ctx.scene.add(lw); st.mine.push(lw);
  }
  // walls: one InstancedMesh of ochre old-plaster blocks, uniform height
  const closed = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!G.grid[r][c]) closed.push([c, r]);
  const dummy = new T.Object3D(), col = new T.Color();
  const wm = new T.InstancedMesh(sg(K).box, new T.MeshLambertMaterial({ color: 0xffffff }), closed.length);
  closed.forEach((w, i) => {
    const p = st.cellW(w[0], w[1]), h = 1.15;
    dummy.position.set(p.x, y + h / 2, p.z); dummy.rotation.set(0, face, 0); dummy.scale.set(CELL, h, CELL);
    dummy.updateMatrix(); wm.setMatrixAt(i, dummy.matrix);
    wm.setColorAt(i, col.setHex(WALLPAL[(w[0] * 5 + w[1] * 3) % WALLPAL.length]));
  });
  wm.instanceMatrix.needsUpdate = true; if (wm.instanceColor) wm.instanceColor.needsUpdate = true;
  K.ctx.scene.add(wm); st.mine.push(wm);
  // the papers: one InstancedMesh, matrices refreshed every frame from G.papers
  const pm = new T.InstancedMesh(sg(K).plane, new T.MeshLambertMaterial({ color: 0xf3efe2, side: T.DoubleSide }), NPAPER);
  pm.frustumCulled = false;
  K.ctx.scene.add(pm); st.mine.push(pm); st.papers = pm;
  // four bun dau trays in the corners: stool, plate, du cubes, rau, mam tom bowl
  st.trays = TRAYCELLS.map((tc) => {
    const g = new T.Group();
    const leg = new T.Mesh(sg(K).cyl, sm(K, 0x6b4a2f)); leg.scale.set(0.16, 0.34, 0.16); leg.position.y = 0.17; g.add(leg);
    const plate = new T.Mesh(sg(K).cyl, sm(K, 0xc9b458)); plate.scale.set(1.15, 0.07, 1.15); plate.position.y = 0.37; g.add(plate);
    for (let k = 0; k < 4; k++) {
      const d = new T.Mesh(sg(K).box, sm(K, 0x9a6b32)); d.scale.set(0.22, 0.15, 0.22);
      d.position.set(-0.26 + (k % 2) * 0.3, 0.48, -0.26 + ((k / 2) | 0) * 0.3); g.add(d);
    }
    const rau = new T.Mesh(sg(K).sph, sm(K, 0x4f7a3a)); rau.scale.set(0.34, 0.13, 0.34); rau.position.set(0.28, 0.45, 0.28); g.add(rau);
    const mam = new T.Mesh(sg(K).cyl, sm(K, 0xd8b23c)); mam.scale.set(0.2, 0.12, 0.2); mam.position.set(0.28, 0.46, -0.3); g.add(mam);
    const p = st.cellW(tc[0], tc[1]); g.position.set(p.x, y, p.z); g.rotation.y = face;
    K.ctx.scene.add(g); st.mine.push(g); return g;
  });
  // iron doors set into the boundary walls, facing into the alleys
  for (const dc of [[3, 0, 2], [7, 0, 2], [11, 0, 2], [0, 4, 1]]) {
    const p = st.cellW(dc[0], dc[1]), v = st.dirVec(dc[2]);
    const g = new T.Group();
    const fr = new T.Mesh(sg(K).box, sm(K, 0x4a4038)); fr.scale.set(1.35, 1.75, 0.14); fr.position.y = 0.87; g.add(fr);
    const leaf = new T.Mesh(sg(K).box, sm(K, 0x2e333a)); leaf.scale.set(1.05, 1.55, 0.18); leaf.position.set(0, 0.78, 0.03); g.add(leaf);
    g.position.set(p.x + v.x * 1.02, y, p.z + v.z * 1.02); g.rotation.y = Math.atan2(v.x, v.z);
    K.ctx.scene.add(g); st.mine.push(g);
  }
  // washing lines strung across two alleys: wire + three cloths above head height
  const ryU = Math.atan2(st.f.ux, st.f.uz);
  const busy = (c, r) => (c === START[0] && r === START[1]) || TRAYCELLS.some((t) => t[0] === c && t[1] === r);
  let lines = 0;
  for (let r = 2; r < ROWS - 2 && lines < 2; r += 4) {
    for (let c = 2; c < COLS - 2 && lines < 2; c += 5) {
      if (!G.grid[r][c] || G.grid[r][c - 1] || G.grid[r][c + 1] || busy(c, r)) continue;
      const p = st.cellW(c, r);
      const g = new T.Group(); g.position.set(p.x, y + 2.3, p.z); g.rotation.y = ryU;
      const wire = new T.Mesh(sg(K).cyl, sm(K, 0x3a3a3a)); wire.scale.set(0.03, 2.2, 0.03); wire.rotation.z = Math.PI / 2; g.add(wire);
      const CLOTH = [0xd8688a, 0x6fa8d8, 0xf2e6c8];
      for (let k = 0; k < 3; k++) {
        const cl = new T.Mesh(sg(K).box, sm(K, CLOTH[k])); cl.scale.set(0.36, 0.52, 0.05);
        cl.position.set(-0.62 + k * 0.62, -0.32, 0.02); g.add(cl);
      }
      K.ctx.scene.add(g); st.mine.push(g); lines++;
    }
  }
  // motorbikes leaned against walls inside the alleys
  let bikes = 0;
  for (let r = 1; r < ROWS - 1 && bikes < 3; r += 2) {
    for (let c = 1; c < COLS - 2 && bikes < 3; c += 3) {
      if (!G.grid[r][c] || G.grid[r][c + 1] || busy(c, r)) continue;
      const p = st.cellW(c + 0.38, r), dv = st.dirVec(0);
      const g = new T.Group(); g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(dv.x, dv.z);
      const body = new T.Mesh(sg(K).box, sm(K, [0x8a2f2f, 0x2f4a8a, 0x3a3a3a][bikes])); body.scale.set(0.42, 0.4, 1.45); body.position.y = 0.45; g.add(body);
      for (const sgn of [-1, 1]) {
        const wh = new T.Mesh(sg(K).cyl, sm(K, 0x1c1c1c)); wh.scale.set(0.5, 0.08, 0.5);
        wh.rotation.z = Math.PI / 2; wh.position.set(0, 0.25, sgn * 0.55); g.add(wh);
      }
      const bar = new T.Mesh(sg(K).box, sm(K, 0x9aa2ad)); bar.scale.set(0.6, 0.05, 0.05); bar.position.set(0, 0.85, 0.55); g.add(bar);
      K.ctx.scene.add(g); st.mine.push(g); bikes++;
    }
  }
  // yellow lamps on the four wall corners; two warm point lights over the maze
  const bulbMat = new T.MeshLambertMaterial({ color: 0xffe3a0, emissive: 0xd89b3a });
  for (const lc of [[0, 0], [COLS - 1, 0], [0, ROWS - 1], [COLS - 1, ROWS - 1]]) {
    const p = st.cellW(lc[0], lc[1]);
    const pole = new T.Mesh(sg(K).cyl, sm(K, 0x2c2c30)); pole.scale.set(0.09, 3.4, 0.09); pole.position.set(p.x, y + 1.7, p.z);
    const bulb = new T.Mesh(sg(K).sph, bulbMat); bulb.scale.setScalar(0.3); bulb.position.set(p.x, y + 3.5, p.z);
    K.ctx.scene.add(pole); st.mine.push(pole); K.ctx.scene.add(bulb); st.mine.push(bulb);
  }
  // the three goons: real people, black suits, red/blue/yellow ties
  const WHO = ['Đàn em đỏ', 'Đàn em xanh', 'Đàn em vàng'];
  st.discs = [];
  st.goons = G.goons.map((go, i) => {
    const g = (K.realPerson && K.realPerson(0x17171b, WHO[i])) || new T.Group();
    const p = st.cellW(go.c, go.r); g.position.set(p.x, y, p.z);
    // glowing tie-colored disc under the feet: the eye finds each goon at a glance
    const DISC = [0xff3d3d, 0x3d8bff, 0xffc928];
    const disc = new T.Mesh(sg(K).cyl, new T.MeshBasicMaterial({ color: DISC[i] }));
    disc.scale.set(1.75, 0.04, 1.75); K.ctx.scene.add(disc); st.mine.push(disc); st.discs.push(disc); g.scale.setScalar(BIG);
    K.ctx.scene.add(g); st.mine.push(g); return g;
  });
  // gold ring under Minh so the eye finds him in the blizzard of papers
  st.ring = new T.Mesh(sg(K).torus, new T.MeshBasicMaterial({ color: 0x7fe3ff }));
  st.ring.rotation.x = -Math.PI / 2; st.ring.scale.setScalar(1.7);
  K.ctx.scene.add(st.ring); st.mine.push(st.ring);
  // green smoke swirls around Minh while the mam tom works
  const smokeMat = new T.MeshLambertMaterial({ color: 0x79b851, transparent: true, opacity: 0.4 });
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(sg(K).sph, smokeMat); m.userData.o = i / 5; m.visible = false;
    K.ctx.scene.add(m); st.mine.push(m); st.smoke.push(m);
  }
  // camera: steep tilt from the south (~70 deg) so the grid reads over the walls
  const cam = at(-1.5, 11), look = at(-1.5, 0.9);
  st.camY = y + 28.5;
  st.cam = { p: [cam.x, st.camY, cam.z], l: [look.x, y + 0.5, look.z], mecung: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  // Minh takes off on his own within the first second — the alley never waits
  for (const d of [1, 0, 2, 3]) if (openAt(G.grid, START[0] + DX[d], START[1] + DR[d])) { G.me.want = d; break; }
  pose(st, K, 0.016);
}

// ---------------------------------------------------------------- events & fx
function onEv(e, st, K) {
  if (Array.isArray(e)) {
    if (e[0] === 'soat') snd(K, 1600, 700, 0.07, 0.05, 'triangle'); // paper rustle
    else if (e[0] === 'bun') {
      K.cue('MẮM TÔM!', 'SHRIMP PASTE!', '#9acd5a', 0.7, 0.7);
      K.toast('Đàn em: "Eo ôi! Mùi gì thế!"', 'Goons: "What on earth is that smell!"', '#b8e986');
      st.shake = 0.2; snd(K, 320, 70, 0.3, 0.2, 'sawtooth');
    } else if (e[0] === 'tom' || e[0] === 'lai') {
      st.shake = 0.4; snd(K, 150, 45, 0.3, 0.25, 'sawtooth');
      if (e[0] === 'lai') K.cue('TÓM 3 LẦN!', 'START OVER', '#ff7a5c', 1.3, 0.8); else K.cue('BỊ TÓM!', 'CAUGHT!', '#ff7a5c', 0.8, 0.7);
      K.toast('Đàn em: "Đưa giấy đây!"', 'Goons: "Hand over the papers!"', '#ff8a8a');
    } else if (e[0] === 'ngat') {
      const g = st.goons[e[1]];
      if (g && K.tag) {
        const m = K.tag('Ngất');
        if (m) { m.position.set(g.position.x, st.f.y + 1.7, g.position.z); m.userData.v = [0, 1.1, 0]; m.userData.t = 0.9; K.ctx.scene.add(m); st.drops.push(m); }
      }
      snd(K, 520, 180, 0.25, 0.12, 'triangle');
    }
    return;
  }
  if (e === 'win') { st.won = 0.01; snd(K, 520, 1040, 0.28, 0.15, 'triangle'); K.cue('NHẶT HẾT RỒI!', 'GOT THEM ALL!', '#7dff9a', 1.3, 0.8); }
}

function pose(st, K, h) {
  const T = K.THREE, G = st.G, y = st.f.y;
  // papers flutter where they lie; the instance count follows what is left
  const d = st.dummy || (st.dummy = new T.Object3D());
  let i = 0;
  for (const k of G.papers) {
    const r = (k / COLS) | 0, c = k % COLS;
    const p = st.cellW(c, r);
    d.position.set(p.x, y + 0.13 + 0.05 * Math.sin(st.time * 3 + k), p.z);
    d.rotation.set(-Math.PI / 2 + 0.3 * Math.sin(st.time * 2.2 + k * 1.7), 0, k * 0.7);
    d.scale.setScalar(1); d.updateMatrix();
    st.papers.setMatrixAt(i++, d.matrix);
  }
  st.papers.count = i;
  st.papers.instanceMatrix.needsUpdate = true;
  // Minh: drive his state directly so the walk cycle animates while the grid moves him
  const pl = K.ctx.player, s = pl && pl.state;
  if (s) {
    const mp = mpos(G.me), p = st.cellW(mp.x, mp.z), mv = G.me.dir >= 0;
    if (mv) { const v = st.dirVec(G.me.dir); st.lastRy = Math.atan2(v.x, v.z); }
    const sp = mv ? PSPD : 0;
    s.x = p.x; s.z = p.z; s.y = y; s.onGround = true; s.heading = st.lastRy;
    s.speed = sp; s.vx = mv ? Math.sin(st.lastRy) * sp : 0; s.vz = mv ? Math.cos(st.lastRy) * sp : 0;
    if (pl.group) { pl.group.position.set(p.x, y, p.z); pl.group.rotation.y = st.lastRy; pl.group.scale.setScalar(BIG); st.big = pl.group; }
    st.ring.position.set(p.x, y + 0.07, p.z);
  }
  // goons: run, panic-lean while the paste works, fall flat when knocked out
  for (let gi = 0; gi < st.goons.length; gi++) {
    const g = st.goons[gi], go = G.goons[gi];
    const gp = mpos(go), p = st.cellW(gp.x, gp.z);
    g.position.set(p.x, y + (go.state === 'ngat' ? 0.3 : 0), p.z); st.discs[gi].position.set(p.x, y + 0.13, p.z);
    if (go.dir >= 0) { const v = st.dirVec(go.dir); g.rotation.y = Math.atan2(v.x, v.z); }
    const lean = go.state === 'ngat' ? -1.45 : G.power > 0 ? -0.28 : 0;
    g.rotation.x += (lean - g.rotation.x) * Math.min(1, 7 * h);
  }
  // eaten trays vanish; the reset brings them back
  for (let ti = 0; ti < 4; ti++) st.trays[ti].visible = !!G.tray[ti];
  // green smoke swirls around Minh while power lasts
  const pw = G.power > 0;
  for (const m of st.smoke) {
    m.visible = pw && !!s;
    if (!m.visible) continue;
    const kk = (st.time * 0.45 + m.userData.o) % 1, a = m.userData.o * 6.28 + st.time * 2.2;
    m.position.set(s.x + Math.cos(a) * 0.6, y + 0.25 + kk * 1.6, s.z + Math.sin(a) * 0.6);
    m.scale.setScalar(0.22 + kk * 0.45);
  }
  // camera shake on every catch, then still again
  if (st.shake > 0) { st.shake = Math.max(0, st.shake - h); st.cam.p[1] = st.camY + (Math.random() - 0.5) * st.shake * 1.6; }
  else st.cam.p[1] = st.camY;
  // knock-out tags float and fade
  for (let di = st.drops.length - 1; di >= 0; di--) {
    const m = st.drops[di], v = m.userData.v; v[1] -= 4 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0) { K.ctx.scene.remove(m); st.drops.splice(di, 1); }
  }
}

// ---------------------------------------------------------------- contract
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  stepG(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  if (st.won) { st.won += h; if (st.won > 1.4) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); return; } }
  pose(st, K, h);
}
export function hud(st, def, en) {
  const G = st.G || { got: 0, total: NPAPER, catches: 0 };
  return {
    prog: en ? 'Papers left ' + (G.total - G.got) + ' · Caught ' + G.catches + '/3' : 'Giấy còn ' + (G.total - G.got) + ' · Bị tóm ' + G.catches + '/3',
    bar: G.total ? G.got / G.total : 0,
  };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.mecung) K.ctx.freeCam = null;
  if (st.big) st.big.scale.setScalar(1);
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  st.mine = []; st.drops = []; st.smoke = []; st.goons = []; st.trays = []; st.papers = null; st.ring = null;
  const ps = K.ctx.player && K.ctx.player.state;   // the alley always ends mid-maze: home to the old spot
  if (st.back && ps && !ps.dead) { try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troMecung = { init, tick, hud, key: () => false, end };