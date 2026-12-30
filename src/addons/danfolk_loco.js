// danfolk_loco.js — Nhảy lò cò: a chalk 10-cell grid on an Old Quarter sidewalk.
// J (the game's own jump key) = a real one-foot hop to the next cell; hold
// ArrowUp and press J = a long leap over a pebble cell (viên sỏi). Landing on a
// pebble, leaping when there is none, or standing too long on one foot = back
// to the start.
// Spot (726,-180), west stretch of the street -184 sidewalk, clear of the
// parked-motorbike rows and shop crates. NPCs built <120 m.
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_danfolk';
const SPOT = { x: 726, z: -180 };
const R_INVITE = 12, R_BUILD = 120, R_TEARDOWN = 150;
const N = 10;                       // cells
const BALANCE = 2.2;                // s Minh can stand on one foot between hops
const G = 16;                       // gravity of 30_player.js
const T_HOP = 0.42, T_LEAP = 0.6;   // s in the air: one cell / two cells
const ROUND = 60;                   // s per pass
const CELL = 1.4;                   // m between cell centres
const cellX = (i) => SPOT.x - 7 + (i + 1) * CELL;
const LAYOUT = [1, 1, 1, 1, 1, 2, 1, 1, 1, 2];   // 2 = double cell

export function create(ctx) {
  const { THREE } = ctx;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };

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
      d.hopBest = store.hopBest;
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
    } catch { /* private */ }
  }

  // ---- audio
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
  const sndTick = () => blip(880, 880, 0.04, 'square', 0.05);
  const sndHop = () => blip(420, 700, 0.09, 'sine', 0.12);
  const sndOop = () => blip(300, 140, 0.16, 'sawtooth', 0.1);
  const sndWin = () => { const t = now(); blip(523, 523, 0.1, 'triangle', 0.16, t); blip(659, 659, 0.1, 'triangle', 0.16, t + 0.1); blip(784, 784, 0.2, 'triangle', 0.18, t + 0.2); };

  // ---- gates
  const hour = () => (6 + ctx.state.dayT * 24) % 24;
  const raining = () => !!(ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
  const openNow = () => hour() >= 6 && hour() < 21 && !raining();
  const storyOn = () => !!(ctx.story && ((ctx.story.isActive && ctx.story.isActive()) || (ctx.story.busy && ctx.story.busy())));
  const chased = () => !!(ctx.police && ctx.police.heat > 0.001);
  const ps = () => ctx.player.state;
  function blockedWhy() {
    if (storyOn()) return 'Đang có chuyện kể — nhảy lò cò chơi sau nhé';
    if (chased()) return '👮 Công an đang đuổi, nhảy lò cò gì giờ này!';
    const p = ps();
    if (p && !p.onFoot) return 'Ngồi trên xe không nhảy lò cò được — xuống xe đi';
    if (raining()) return 'Mưa rồi — phấn lò cò tan hết, tạnh rồi vẽ lại nhé';
    if (hour() < 6 || hour() >= 21) return 'Giờ này đường vắng teo — 6:00 đến 21:00 mới nhảy';
    return null;
  }
  const canPlay = () => !blockedWhy();

  // ---- people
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

  // ---- chalk grid + pebbles
  let root = null; const kids = [];
  let gridCells = [], pebbles = [];
  function rollPebbles() {
    const pool = [];
    for (let i = 2; i <= 8; i++) if (LAYOUT[i] === 1) pool.push(i);
    pebbles = [];
    while (pebbles.length < 2 && pool.length) {
      const i = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (pebbles.every((p) => Math.abs(p - i) > 1)) pebbles.push(i);
    }
  }
  let gridG = null;
  function drawGrid() {
    // the last round's chalk and pebbles go first, or its pebbles lie there as decoys
    if (gridG) { gridG.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (gridG.parent) gridG.parent.remove(gridG); }
    gridG = new THREE.Group(); root.add(gridG);
    const mat = new THREE.LineBasicMaterial({ color: 0xf5f5f5 });
    for (let i = 0; i < N; i++) {
      const xs = cellX(i), half = 0.55, dz = LAYOUT[i] === 2 ? 0.5 : 0;
      for (const off of (dz ? [-dz, dz] : [0])) {
        const pts = [
          new THREE.Vector3(xs - half, 0.03, SPOT.z + off - half),
          new THREE.Vector3(xs + half, 0.03, SPOT.z + off - half),
          new THREE.Vector3(xs + half, 0.03, SPOT.z + off + half),
          new THREE.Vector3(xs - half, 0.03, SPOT.z + off + half),
        ];
        const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
        gridG.add(loop);
      }
    }
    const pm = new THREE.MeshLambertMaterial({ color: 0x8a8f98 });
    for (const i of pebbles) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), pm);
      s.position.set(cellX(i), 0.12, SPOT.z);
      gridG.add(s);
    }
  }
  function build() {
    if (root) return;
    root = new THREE.Group(); ctx.scene.add(root);
    rollPebbles();
    drawGrid();
    // 3 kids around the grid + 2 more queued behind the start line, waiting turn
    const spots = [[SPOT.x - 4, SPOT.z + 4.5, 1.6], [SPOT.x + 2, SPOT.z + 5, 2.8], [SPOT.x + 8, SPOT.z + 4, 3.6],
                   [SPOT.x - 8, SPOT.z + 1.3, 1.5708], [SPOT.x - 9.3, SPOT.z - 0.9, 1.5708]];
    const poses = ['stand', 'stand', 'stand', 'stand', 'stand'];   // the sit and crouch clips keep the hips up: without a seat they float
    const shirts = [0xe74c3c, 0x27ae60, 0x8e44ad, 0xf39c12, 0x16a085];
    spots.forEach((s, i) => {
      const p = spawnPerson(poses[i], s[0], s[1], s[2], shirts[i]);
      root.add(p.group);
      kids.push(p);
    });
  }
  function redrawGrid() {
    if (!root) return;
    rollPebbles();
    drawGrid();
  }
  function teardown() {
    if (!root) return;
    for (const k of kids) disposePerson(k);
    kids.length = 0;
    ctx.scene.remove(root); root = null; gridG = null;
  }

  // ---- play state
  let active = false;
  const H = { cell: 0, round: ROUND, bal: 0, air: 0, dur: 0, x0: 0, x1: 0, to: 0, slip: 0, slipMsg: null, won: 0, wonAt: 0, best: false };
  let upHeld = false;
  function startPlay() {
    if (active || !canPlay()) return;
    if (!ac) audioInit();
    if (!root) build();
    active = true; H.won = 0;
    H.cell = 0; H.round = ROUND; H.bal = 0; H.air = 0; H.slip = 0; upHeld = false;
    redrawGrid();
    placeAtCell();   // stand on the chalk row, not wherever walk-up left us
    meter(true);
    toast('🦩 Nhảy lò cò! J = nhảy sang ô kế · giữ ↑ rồi bấm J = nhảy xa qua ô sỏi · B/Esc ra',
      '🦩 Hopscotch! J = hop to the next cell · hold ↑ and press J = leap over a pebble · B/Esc to stop', '#2ecc71');
  }
  function endPlay(why) {
    if (!active) return;
    active = false;
    ctx.freeCam = null;
    meter(false);
    if (why === 'exit') toast('🦩 Nhảy xong, lau mồ hôi — ô phấn còn đó, chơi lại bất cứ lúc nào',
      '🦩 Done hopping — the chalk stays, play again anytime');
    else if (why === 'interrupt') {
      const w = blockedWhy();
      toast(w || 'Thôi chơi thôi — hẹn lần sau', 'Interrupted — see you next time');
    }
  }
  // hop = step onto the next chalk cell: keep the player on the row
  function placeAtCell() {
    const p = ps();
    if (p) ctx.player.teleport(cellX(Math.min(H.cell, N - 1)), SPOT.z, 1.5708);
  }
  function resetPass(comic) {
    H.cell = 0; H.round = ROUND; H.bal = 0; H.air = 0; H.slip = 0;
    if (active) placeAtCell();
    if (comic) toast(comic[0], comic[1]);
  }
  // a mistake: the player sees where Minh came down, then goes back to the start
  function slip(vi, en) { sndOop(); H.slip = 0.7; H.slipMsg = [vi, en]; }
  function hop(far) {
    const p = ps();
    if (!p || H.air > 0 || H.slip > 0) return;
    H.to = Math.min(H.cell + (far ? 2 : 1), N - 1);
    H.dur = H.air = far ? T_LEAP : T_HOP;
    H.x0 = p.x; H.x1 = cellX(H.to);
    H.leapt = far ? H.cell + 1 : -1;
    p.vy = G * H.dur / 2; p.onGround = false;     // the player's own gravity flies the arc
    sndHop();
  }
  function land() {
    H.cell = H.to; H.bal = BALANCE;
    if (pebbles.includes(H.cell)) slip('Dẫm viên sỏi rồi! Trượt một cái, về đầu nhảy lại 😅', 'Stepped on the pebble! Slip, back to the start 😅');
    else if (H.leapt >= 0 && !pebbles.includes(H.leapt)) slip('Nhảy cóc rồi! Ô không có sỏi thì phải nhảy từng ô.', 'Skipped a cell! Only leap over the pebbles.');
    else if (H.cell >= N - 1) finish();
    else sndTick();
  }
  function finish() {
    const t = ROUND - H.round;
    sndWin();
    const best = !store.hopBest || t < store.hopBest;
    if (best) { store.hopBest = t; save(); }
    toast(`🏆 Vượt hết 10 ô trong ${t.toFixed(1)}s${best ? ' — KỶ LỤC MỚI!' : ''} Bấm J chơi ván nữa.`,
      `🏆 All 10 cells in ${t.toFixed(1)}s${best ? ' — NEW RECORD!' : ''} Press J for another go.`, '#f1c40f');
    if (kids[0]) toast('Nhóc lò cò: "Anh nhảy nhanh như thỏ ấy!"', 'Hopping kid: "You hop like a rabbit!"');
    H.won = t; H.wonAt = performance.now(); H.best = best;   // stay on the last cell and enjoy it: J starts the next go
  }

  // ---- fixed-step update
  function update(h) {
    if (!active) return;
    if (blockedWhy()) { endPlay('interrupt'); return; }
    const p = ps();
    if (H.won) { p.x = cellX(N - 1); p.z = SPOT.z; return; }
    H.round -= h;
    if (H.air > 0) {
      H.air = Math.max(0, H.air - h);
      p.x = H.x0 + (H.x1 - H.x0) * (1 - H.air / H.dur); p.z = SPOT.z; p.heading = Math.PI / 2;
      if (H.air === 0) land();
    } else if (H.slip > 0) {
      H.slip -= h;
      if (H.slip <= 0) { resetPass(H.slipMsg); return; }
    } else if (H.cell > 0) {
      p.x = cellX(H.cell); p.z = SPOT.z;
      H.bal -= h;
      if (H.bal <= 0) slip('Đứng lâu quá, chống chân xuống rồi! Về đầu nhảy lại.', 'Stood too long and put a foot down! Back to the start.');
    }
    if (H.round <= 0) { resetPass(['Hết giờ một hiệp — vẽ lại ô mới, hít một hơi rồi nhảy tiếp', 'Time up — fresh grid, one deep breath and hop on']); }
  }

  // ---- per-frame
  let meterT = 0;
  function frame(dt) {
    // step the kids' idle/sit clips — raw charLib spawns are not auto-updated
    kids.forEach((k, i) => { if (k.char && k.char.update) k.char.update(dt); k.group.position.y = H.won && active ? Math.abs(Math.sin(performance.now() / 170 + i)) * 0.28 : 0; });
    const p = ps();
    if (p) {
      const d = Math.hypot(p.x - SPOT.x, p.z - SPOT.z);
      const want = openNow() && (d < R_BUILD || active);
      if (want && !root) build();
      if (!want && root && d > R_TEARDOWN) teardown();
      if (active) {
        // along the row from behind, so the next cells and the pebbles are in view
        ctx.freeCam = { p: [p.x - 3.8, (p.y > 1 ? 1 : 0) + 2.6, SPOT.z - 1.7], l: [p.x + 2.6, 0.5, SPOT.z] };
        if (H.won) ctx.freeCam = { p: [p.x + 4.4, 1.9, SPOT.z - 1.2], l: [p.x - 1, 1.15, SPOT.z + 0.4] };   // round to the front for the cheering
        // one foot up; the free leg swings and the arms balance as time runs out
        const pc = ctx.player.pchar, gb = (n) => pc && pc.group.getObjectByName(n);
        const ul = gb('UpperLegR'), ll = gb('LowerLegR'), al = gb('UpperArmL'), ar = gb('UpperArmR');
        const down = H.won || H.slip > 0 || (H.cell === 0 && !H.air), sway = down || H.air ? 0 : (1 - H.bal / BALANCE) * Math.sin(performance.now() / 70) * 0.35;
        if (H.won && al && ar) { al.rotation.z += 2.5; ar.rotation.z -= 2.5; }   // both arms up
        if (ul && ll && !down) { ul.rotation.x = -0.75; ll.rotation.x = 1.5; }
        if (al && ar && !down && !ctx.state.paused) { al.rotation.z += 0.7 + sway; ar.rotation.z -= 0.7 - sway; }
      }
      if (ctx.nearby && ctx.nearby.firstTip && !active && d < R_INVITE * 1.6 &&
          ctx.nearby.firstTip('danfolk_loco')) {
        toast('Vỉa hè phố cổ có ô lò cò phấn vẽ — đứng gần bấm B để nhảy cùng bọn trẻ',
          'Chalk hopscotch grid on this Old Quarter sidewalk — stand close and press B');
      }
    }
    meterT += dt;
    if (meterT > 0.15 && active) { meterT = 0; refreshMeter(); }
  }

  // ---- meter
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
    if (H.won) { mTxt.textContent = `🏆 Xong 10 ô trong ${H.won.toFixed(1)}s${H.best ? ', kỷ lục mới!' : `, kỷ lục ${store.hopBest.toFixed(1)}s`} · J chơi ván nữa · B nghỉ`; return; }
    const next = H.cell + 1, k = Math.max(0, Math.ceil(H.bal / BALANCE * 5));
    const tip = pebbles.includes(next) ? 'Ô trước có SỎI: giữ ↑ rồi bấm J' : 'Bấm J để nhảy';
    mTxt.textContent = `🦩 Ô ${Math.min(next, N)}/${N} · ${tip} · thăng bằng ${H.cell ? '▮'.repeat(k) + '▯'.repeat(5 - k) : '▮▮▮▮▮'} · còn ${Math.max(0, H.round).toFixed(0)}s · B/Esc ra`;
  }

  // ---- keys
  const lastSeen = {};
  function key(e) {
    if (!e || !e.code) return false;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if (!active) return false;
    lastSeen[e.code] = performance.now();
    if (e.code === 'Escape' || e.code === 'KeyB') { endPlay('exit'); return true; }
    if (e.auto || e.repeat) return true;
    if (e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'Space') {
      if (H.won) { if (performance.now() - H.wonAt > 700) { H.won = 0; redrawGrid(); resetPass(); } }   // a late extra tap does not skip the cheering
      else hop(upHeld);
      return true;
    }
    if (e.code === 'ArrowUp') { upHeld = true; return true; }
    return /^(Arrow(Left|Right|Down)|Enter)$/.test(e.code);
  }

  // registered from start(): while the addons are being created the B-key
  // table (nearby.js) does not exist yet, and the game could never be started
  function start() {
    window.addEventListener('keyup', (e) => { if (e.code === 'ArrowUp') upHeld = false; });
    window.addEventListener('blur', () => { upHeld = false; });
    if (ctx.nearby && ctx.nearby.register) {
      ctx.nearby.register({
        id: 'danfolk_loco',
        key: 'KeyB',
        r: R_INVITE,
        pos: () => ({ x: SPOT.x, z: SPOT.z }),
        // no hint while the game runs — the generic B line must not cover game text
        text: () => (active ? null : 'Nhảy lò cò với bọn trẻ — B để chơi'),
        usable: () => openNow(),
        why: () => blockedWhy() || 'Giờ này chưa nhảy lò cò được',
        greet: { name: 'Bọn nhóc nhảy lò cò', lines: ['Ô phấn vừa vẽ xong, anh nhảy cùng bọn em đi!', 'Cẩn thận ô sỏi, dẫm là trượt đấy!'] },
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
  ctx.danfolk.loco = {
    spot: SPOT,
    start: () => { if (canPlay()) startPlay(); },
    state: () => ({ active, cell: H.cell, won: H.won, pebbles: pebbles.slice(), best: store.hopBest, air: H.air, slip: H.slip, bal: H.bal }),
    press: () => hop(false), jump: () => hop(true),
  };

  return {
    id: 'danfolk_loco',
    key, start, update, frame,
    helpTitle: '🦩 NHẢY LÒ CÒ (HOPSCOTCH)',
    help: [
      { key: 'B', vi: 'Chơi / dừng nhảy lò cò ở vỉa hè phố cổ', en: 'Play / stop hopscotch on the Old Quarter sidewalk' },
      { key: 'J', vi: 'Nhảy một chân sang ô kế, đừng đứng lâu quá', en: 'Hop on one foot to the next cell, do not stand too long' },
      { key: '↑ + J', vi: 'Giữ ↑ rồi bấm J: nhảy xa qua ô có viên sỏi', en: 'Hold ↑ and press J: leap over a cell with a pebble' },
      { key: 'Esc / B', vi: 'Ra khỏi trò chơi', en: 'Exit the game' },
    ],
  };
}