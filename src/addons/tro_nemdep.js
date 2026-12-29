// src/addons/tro_nemdep.js — minigame "NÉM DÉP" cho nhiệm vụ ch8m39 (VIEC code164).
// Dân làng chặn cổng làng bằng một cái sạp và ném dép; Minh nhặt dép ném lại.
// PHẦN THUẦN: newGame / stepGame / press / release / solveThrow / drainEvents
//   — không phụ thuộc THREE hay DOM, test trực tiếp bằng node (data-URL) được.
// MOUNT (phần trình duyệt): dựng đấu trường, camera nhìn ngang, listener phím capture,
//   visuals (lá bay, chấm mờ, dép), freeCam; dispose() trả nguyên phím/camera/xe.
// Quy ước CHUNG_TRO: không import.meta, không vay tên/hình/sound game khác,
//   ≤25 draw call thêm, không tạo object mới mỗi frame, people dùng K.realPerson.
//
// Toạ độ cục bộ: s = mét tính từ SẠP về phía trong làng (+s), y = độ cao.
// VÒNG 2 (VIEC): đấu trường nén lại ~13.4 m để nhân vật to trên màn hình:
// Minh + xe ở s=-7 (sau chồng rơm s=-4.5), sạp s=0, trưởng làng + mâm đồng s=-1.6,
// 4 dân làng s=1.6/3.2/4.8/6.4 — khoảng cách hai bên 8.6..13.4 m.

// ------------------------------------------------------------------ lõi thuần
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3 loại dép luân phiên: tổ ong (thẳng nhất trong 3 loại), dép lào (vòng cung),
// guốc (nặng, rơi nhanh, đập sập cả sạp + mâm). Vòng 2: đấu trường nén ~13 m nên
// tổ ong phải chậm/lùi hơn trước (g 4→7, v 16..26→7.5..12.5), nếu không không
// vòng qua được mâm đồng 2.15 m khi cách dân làng chỉ 8.6..13.4 m.
export const SANDALS = [
  { id: 'ong', vi: 'tổ ong', en: 'woven honeycomb slipper', g: 7, v0: 7.5, v1: 5 },
  { id: 'lao', vi: 'dép lào', en: 'rubber flip-flop', g: 12, v0: 9, v1: 9 },
  { id: 'guoc', vi: 'guốc', en: 'wooden clog', g: 26, v0: 14, v1: 12 },
];

export const GEO = {
  minhS: -7, throwY: 1.1, dogS: -5.2, dogP: 2.4,
  hayS: -4.5,
  stallS: 0, stallTop: 1.15,
  trayS: -1.6, trayTop: 2.15,
  villS: [1.6, 3.2, 4.8, 6.4],
  gap: 13.4,
  DUCK_S: -6.4,               // mặt phẳng dép tới chỗ Minh (né = bấm ↓ trước lúc này)
};
export const ANGLE_MIN = 5 * Math.PI / 180;
export const ANGLE_MAX = 78 * Math.PI / 180;
export const AIM_TIME = 6;          // mỗi lượt ném ≤ 6 s
export const DUCK_WIN = 0.7;        // cửa sổ bấm ↓ né dép
export const WINDUP = 1.0;          // dân làng lấy thế ném
export const CHARGE_RATE = 1 / 1.1; // lực 0→1 trong ~1.1 s
export const VILL_G = 9.8;
export const MAX_HIT = 3;           // dính 3 phát = thua lượt chơi, ném lại

export function sandalOf(G) { return SANDALS[G.round % SANDALS.length]; }

export function newGame(seed) {
  const G = {
    seed: seed | 0, rnd: mulberry32(seed | 0), replays: 0,
    phase: 'intro', t: 0, timer: 1.0,
    round: 0, turn: 0,
    vill: GEO.villS.map((s, i) => ({ i, s, down: false, hat: i % 2 === 0 })),
    down: 0, hits: 0,
    angle: 40 * Math.PI / 180, power: 0, charging: false, upH: false, dnH: false,
    throwsLeft: 1, twist: false, trayUp: false, stallDown: false,
    wind: 0, duckT: 0, duckWin: false, ducked: false,
    proj: null, evq: [], over: false, won: false,
    thrower: 0, feint: 0,
  };
  newWind(G);
  return G;
}
function newWind(G) {
  // sau twist gió nhẹ lại để luôn có vòng cung vượt mâm đồng
  const m = G.twist ? 1.5 : 2.5;
  G.wind = (G.rnd() * 2 - 1) * m;
}
function emit(G, ev) { G.evq.push(ev); }
export function drainEvents(G) { const q = G.evq; G.evq = []; return q; }

// véc-tơ ném của Minh theo loại dép + lực + góc (+gió là gia tốc theo +s)
export function throwVel(type, power, angle) {
  const v = type.v0 + type.v1 * power;
  return { vs: v * Math.cos(angle), vy: v * Math.sin(angle) };
}
function stepProj(p, g, wind, dt) {
  p.vs += wind * dt; p.s += p.vs * dt;
  p.vy -= g * dt; p.y += p.vy * dt;
}
// Mô phỏng 1 cú ném (Euler, giống stepProj). Trả {hit, broke}:
// hit = vòng cung cắt qua dân làng còn đứng trong cửa cao [lo,hi];
// broke = guốc đập mâm/sạp (bay tiếp như khi va chạm thật).
function simFlight(G, type, ang, p, dt, lo, hi) {
  const isGuoc = type.id === 'guoc';
  const v = throwVel(type, p, ang);
  let s = GEO.minhS, y = GEO.throwY, vs = v.vs, vy = v.vy, t = 0;
  let trayUp = G.trayUp, stallDown = G.stallDown, broke = false;
  while (t < 5 && y > -0.5) {
    const ps = s, py = y;
    vs += G.wind * dt; s += vs * dt; vy -= type.g * dt; y += vy * dt; t += dt;
    // mặt che (gần Minh trước): mâm đồng rồi tới sạp
    if (trayUp && ps < GEO.trayS && s >= GEO.trayS) {
      const yc = py + (y - py) * ((GEO.trayS - ps) / (s - ps || 1e-9));
      if (yc < GEO.trayTop) {
        if (isGuoc) { trayUp = false; stallDown = true; broke = true; continue; }
        return { hit: false, broke: false };
      }
    }
    if (!stallDown && ps < GEO.stallS && s >= GEO.stallS) {
      const yc = py + (y - py) * ((GEO.stallS - ps) / (s - ps || 1e-9));
      if (yc < GEO.stallTop) {
        if (isGuoc) { stallDown = true; broke = true; continue; }
        return { hit: false, broke: false };
      }
    }
    for (const vl of G.vill) {
      if (vl.down || ps >= vl.s || s < vl.s) continue;
      const yc = py + (y - py) * ((vl.s - ps) / (s - ps || 1e-9));
      if (yc >= lo && yc <= hi) return { hit: true, broke };
    }
  }
  return { hit: false, broke };
}
// Bot + test: tìm (góc, lực) ROBUST — mô phỏng dt=1/60 (khớp stepGame), biên cao
// [0.3,1.6] và phải còn trúng khi lệch góc ±0.025 rad / lực ±0.03 (thấy trên
// nd_robust: nghiệm mỏng khiến bot ném 69.4° thay 70° trượt ~100%).
// Guốc không cần vòng cung — đập luôn mâm/sạp. Trả {angle, power, smash} hoặc null.
export function solveThrow(G, sTarget) {
  const type = sandalOf(G);
  const isGuoc = type.id === 'guoc';
  const dt = 1 / 60;
  const DEV = [[0.025, 0.03], [-0.025, -0.03], [0.025, -0.03], [-0.025, 0.03]];
  let smash = null;
  for (let a = 70; a >= 6; a -= 2) {
    for (let p = 1; p >= 0.25; p -= 0.025) {
      const ang = a * Math.PI / 180;
      if (simFlight(G, type, ang, p, dt, 0.3, 1.6).hit) {
        let ok = true;
        for (const [da, dp] of DEV) {
          const p2 = Math.min(1, Math.max(0.25, p + dp));
          if (!simFlight(G, type, ang + da, p2, dt, 0.25, 1.7).hit) { ok = false; break; }
        }
        if (ok) return { angle: ang, power: p, smash: false };
        continue; // trúng nhưng mỏng → tìm ứng viên chắc hơn
      }
      if (isGuoc) {
        const r = simFlight(G, type, ang, p, dt, 0.25, 1.75);
        if (!r.hit && r.broke && !smash) smash = { angle: ang, power: p, smash: true };
      }
    }
  }
  return smash;
}

// ------------------------------------------------------------------ nhịp game
function villThrower(G) {
  const alive = G.vill.filter((v) => !v.down);
  if (!alive.length) return null;
  return alive[Math.floor(G.rnd() * alive.length) % alive.length];
}
function startVillTurn(G) {
  G.phase = 'villWind'; G.timer = WINDUP;
  const v = villThrower(G);
  if (!v) { winGame(G); return; }
  G.thrower = v.i; G.ducked = false; G.duckWin = false;
  // độ chính xác tăng theo round: ném nhanh hơn, err tối thiểu 0.25 m
  // (arena nén ~13 m → bay chậm lại để còn cửa sổ né ~1.4 s)
  G.spd = Math.min(11, 6.0 + 0.6 * G.round);
  G.err = Math.max(0.25, 2.2 - 0.45 * G.round);
  emit(G, { t: 'windup', i: v.i });
}
// dân làng ném QUA sạp về phía Minh (s≈-7): err = sai số bắn ở điểm rơi
function launchVill(G) {
  const v = G.vill[G.thrower];
  const err = (G.rnd() * 2 - 1) * G.err;
  const landS = GEO.DUCK_S - 0.3 + err;
  const T = Math.max(0.8, (v.s - landS) / G.spd);
  G.proj = {
    from: 'vill', s: v.s, y: 1.35, vs: -(v.s - landS) / T,
    vy: (1.0 - 1.35 + 0.5 * VILL_G * T * T) / T, g: VILL_G, type: sandalOf(G).id,
  };
  G.phase = 'villFly';
  emit(G, { t: 'villThrow', i: v.i });
}
function launchMinh(G) {
  const type = sandalOf(G);
  const v = throwVel(type, G.power, G.angle);
  G.proj = { from: 'minh', s: GEO.minhS, y: GEO.throwY, vs: v.vs, vy: v.vy, g: type.g, type: type.id };
  G.charging = false; G.power = 0;
  G.phase = 'minhFly';
  emit(G, { t: 'minhThrow', type: type.id });
}
function winGame(G) {
  if (G.over) return;
  G.over = true; G.won = true; G.phase = 'won';
  emit(G, { t: 'win' });
}
function loseGame(G) {
  if (G.over) return;
  G.over = true; G.phase = 'lost';
  emit(G, { t: 'lose' });
}
function endMinhThrow(G) {
  G.proj = null;
  if (G.over) return;
  if (G.down >= 4) { winGame(G); return; }
  if (G.throwsLeft > 1) {
    // cún đã chở dép: còn lượt ném thứ hai trong cùng lượt chơi
    G.throwsLeft--;
    G.phase = 'minhPrep'; G.timer = 0.35;
    return;
  }
  // hết lượt Minh → sang lượt dân làng (round mới, gió mới, có thể được cún chở dép)
  startVillTurn(G);
}
function startMinhPrep(G) {
  G.phase = 'minhPrep'; G.timer = G.throwsLeft > 1 ? 0.9 : 0.25;
}
function startAim(G) {
  G.phase = 'minhAim'; G.aimLeft = AIM_TIME;
  G.charging = false; G.power = 0;
}
function hitVill(G, i, yc) {
  const v = G.vill[i];
  if (v.down) return;
  v.down = true; G.down++;
  const type = sandalOf(G);
  emit(G, { t: 'hitVill', i, type: type.id, yc });
  if (G.down === 2 && !G.twist) {
    G.twist = true; G.trayUp = true;
    emit(G, { t: 'twist' });
  }
  if (G.down >= 4) winGame(G);
}

// dt đã clamp; trả về event kế tiếp (đúng một pha mỗi bước ngắn)
export function stepGame(G, dt) {
  if (G.over) return;
  G.t += dt;
  if (G.duckT > 0) G.duckT -= dt;
  if (G.phase === 'intro') {
    G.timer -= dt;
    if (G.timer <= 0) startVillTurn(G);
    return;
  }
  // góc: giữ ↑↓ chỉnh liên tục trong lúc aim
  if (G.phase === 'minhAim') {
    if (G.upH) G.angle = Math.min(ANGLE_MAX, G.angle + 0.7 * dt);
    if (G.dnH) G.angle = Math.max(ANGLE_MIN, G.angle - 0.7 * dt);
    if (G.charging) G.power = Math.min(1, G.power + CHARGE_RATE * dt);
    G.aimLeft -= dt;
    if (G.aimLeft <= 0) {
      if (G.charging || G.power > 0) launchMinh(G);
      else { G.power = 0.3; launchMinh(G); }   // hết giờ: ném yếu tại chỗ
    }
    return;
  }
  if (G.phase === 'villWind') {
    G.timer -= dt;
    if (G.timer <= 0) launchVill(G);
    return;
  }
  if (G.phase === 'villFly') {
    const p = G.proj;
    const ps = p.s, py = p.y;
    stepProj(p, p.g, 0, dt);
    // cửa sổ né: còn ≤ DUCK_WIN s là tới chỗ Minh (mặt phẳng GEO.DUCK_S)
    const tRem = (p.s - GEO.DUCK_S) / Math.max(0.001, -p.vs);
    if (!G.duckWin && tRem <= DUCK_WIN) { G.duckWin = true; emit(G, { t: 'duck', on: true }); }
    if (p.s <= GEO.DUCK_S) {
      if (G.duckT > 0) {
        G.duckWin = false;
        emit(G, { t: 'miss' });
      } else {
        G.hits++; G.duckWin = false;
        emit(G, { t: 'hitMinh', n: G.hits, type: p.type });
        if (G.hits >= MAX_HIT) { G.proj = null; loseGame(G); return; }
      }
      // dép bay tiếp ra sau xe, rơi đất rồi sang lượt Minh
      G.phase = 'villDone'; G.timer = 0.55;
    }
    return;
  }
  if (G.phase === 'villDone') {
    const p = G.proj;
    if (p) { stepProj(p, p.g, 0, dt); if (p.y < 0.05) { p.y = 0.05; p.vs = 0; } }
    G.timer -= dt;
    if (G.timer <= 0) {
      G.proj = null; G.duckWin = false;
      // lượt Minh mới: round++, gió mới; sau twist thỉnh thoảng cún chở dép → 2 lượt ném
      G.round++;
      newWind(G);
      G.throwsLeft = 1;
      if (G.twist && G.rnd() < 0.35) { G.throwsLeft = 2; emit(G, { t: 'fetch' }); }
      startMinhPrep(G);
    }
    return;
  }
  if (G.phase === 'minhPrep') {
    G.timer -= dt;
    if (G.timer <= 0) startAim(G);
    return;
  }
  if (G.phase === 'minhFly') {
    const p = G.proj;
    const ps = p.s, py = p.y;
    stepProj(p, p.g, G.wind, dt);
    // mâm đồng (trưởng làng giơ khi còn 2 dân làng)
    if (G.trayUp && ps < GEO.trayS && p.s >= GEO.trayS) {
      const yc = py + (p.y - py) * ((GEO.trayS - ps) / (p.s - ps || 1e-9));
      if (yc < GEO.trayTop) {
        if (p.type === 'guoc') { G.trayUp = false; G.stallDown = true; emit(G, { t: 'stallDown', why: 'tray' }); }
        else { p.vs *= 0.25; p.vy = -1.5; emit(G, { t: 'block', kind: 'tray' }); }
      }
    }
    // sạp hàng
    if (!G.stallDown && ps < GEO.stallS && p.s >= GEO.stallS) {
      const yc = py + (p.y - py) * ((GEO.stallS - ps) / (p.s - ps || 1e-9));
      if (yc < GEO.stallTop) {
        if (p.type === 'guoc') { G.stallDown = true; emit(G, { t: 'stallDown', why: 'stall' }); }
        else { p.vs *= 0.25; p.vy = -1.5; emit(G, { t: 'block', kind: 'stall' }); }
      }
    }
    // dân làng
    for (const v of G.vill) {
      if (v.down || ps >= v.s || p.s < v.s) continue;
      const yc = py + (p.y - py) * ((v.s - ps) / (p.s - ps || 1e-9));
      if (yc >= 0.2 && yc <= 1.75) hitVill(G, v.i, yc);
      else if (yc > 1.75) emit(G, { t: 'over', i: v.i });
    }
    // đất
    if (p.y <= 0.06) {
      p.y = 0.06;
      if (p.type === 'guoc' && !G.stallDown && p.s > -3 && p.s < 1.5) {
        G.stallDown = true; emit(G, { t: 'stallDown', why: 'land' });
      }
      emit(G, { t: 'land' });
      endMinhThrow(G);
    }
    return;
  }
}

// phím: mount gọi khi bắt keydown/keyup thật (capture, trước main.js)
export function press(G, code) {
  if (code === 'ArrowUp') G.upH = true;
  else if (code === 'ArrowDown') {
    G.dnH = true;
    if (G.phase === 'villFly' && G.duckWin && G.duckT <= 0) {
      G.duckT = 0.85; G.ducked = true;
      emit(G, { t: 'duckGo' });
    }
  } else if (code === 'Space') {
    if (G.phase === 'minhAim' && !G.charging && G.throwsLeft > 0) { G.charging = true; G.power = 0; }
  }
}
export function release(G, code) {
  if (code === 'ArrowUp') G.upH = false;
  else if (code === 'ArrowDown') G.dnH = false;
  else if (code === 'Space') {
    if (G.phase === 'minhAim' && G.charging) launchMinh(G);
    G.charging = false;
  }
}
// thua: ném lại ngay đoạn minigame (seed mới để mỗi lần chơi lại khác nhau)
export function replayGame(G) {
  G.replays++;
  return newGame((G.seed + 1013 * G.replays) | 0);
}

// ------------------------------------------------------------- mount trình duyệt
export const INSTR = {
  vi: 'Giữ Space lấy lực, thả ra là ném',
  en: 'Hold Space to charge, release to throw',
};
const VILL_LAT = [-1.0, 1.0, -1.0, 1.0];
const FALL_X = 1.35;                 // rotation.x khi dân làng ngã ngồi cười

export function mount(K, opts) {
  const T = K.THREE, ctx = K.ctx;
  const O = opts.O, ux = opts.u.x, uz = opts.u.z;
  const H = { G: opts.G || newGame((Math.random() * 1e9) | 0) };
  let rootY = 0;
  try { if (ctx.city && ctx.city.groundY) rootY = ctx.city.groundY(O.x, O.z) || 0; } catch (e) { /* headless */ }
  const gy = (x, z) => { try { return ctx.city && ctx.city.groundY ? (ctx.city.groundY(x, z) || 0) : rootY; } catch (e) { return rootY; } };
  // toạ độ cục bộ (lat, y, s) → thế giới
  const wl = (lat, y, s) => ({ x: O.x + ux * s + uz * lat, y: rootY + (y || 0), z: O.z + uz * s - ux * lat });
  const wlat = (lat, s) => ({ x: O.x + ux * s + uz * lat, z: O.z + uz * s - ux * lat });

  const root = new T.Group();
  root.position.set(O.x, rootY, O.z);
  root.rotation.y = Math.atan2(ux, uz);
  ctx.scene.add(root);

  // VÒNG 2: tắt toast đường cũ ("Tới làng ven đô...", "Cún lên xe rồi!...") khi chơi
  try { if (ctx.hud && ctx.hud.clearToasts) ctx.hud.clearToasts(); } catch (e) { /* ignore */ }
  // đèn thêm: không còn là bóng đen — hướng nắng ấm + hemisphere dịu
  const dl = new T.DirectionalLight(0xfff1d6, 0.85);
  dl.position.set(4, 9, 5); root.add(dl);
  const hl = new T.HemisphereLight(0xcfe4ff, 0x77683f, 0.5); root.add(hl);

  // overlay DOM: chỉ dẫn lượt + chữ gió (không tốn draw call, pointer-events none)
  const domSt = 'position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;' +
    'font:700 20px system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px #000,0 0 2px #000;' +
    'background:rgba(8,10,20,.62);border:1px solid rgba(255,255,255,.25);border-radius:10px;' +
    'padding:8px 18px;z-index:46;white-space:nowrap;display:none;';
  const elInstr = document.createElement('div');
  elInstr.style.cssText = domSt + 'bottom:16px;';
  elInstr.textContent = '↑ ↓ chỉnh góc · giữ Space lấy lực, thả ra là ném';
  const elWind = document.createElement('div');
  elWind.style.cssText = domSt + 'top:10px;';
  document.body.appendChild(elInstr);
  document.body.appendChild(elWind);

  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  const mesh = (geo, mat, x, y, z, parent) => {
    const m = new T.Mesh(track(geo), mat); m.position.set(x, y, z);
    (parent || root).add(m); return m;
  };

  // chồng rơm sau lưng Minh (s=-17.5)
  const straw = lam(0xd9b96b);
  // đống rơm tròn, lùi về phía xa để không che ai
  const hayGeo = (r, h) => new T.LatheGeometry([[r * 0.9, 0], [r, h * 0.2], [r * 0.93, h * 0.45], [r * 0.7, h * 0.7], [r * 0.36, h * 0.9], [0.03, h]]
    .map((q) => new T.Vector2(q[0], q[1])), 14);
  mesh(hayGeo(1.25, 2), straw, -2.6, 0, GEO.hayS);
  mesh(hayGeo(0.8, 1.2), straw, -2.9, 0, GEO.hayS - 1.9);

  // sạp hàng chặn cổng (s=0) — gộp trong stallG để anim sập/mở
  const stallG = new T.Group(); root.add(stallG);
  const wood = lam(0x8a6236), wood2 = lam(0x9a7248);
  mesh(new T.BoxGeometry(2.6, 0.12, 1.1), wood, 0, 1.05, 0, stallG);
  mesh(new T.BoxGeometry(2.5, 0.95, 0.9), wood2, 0, 0.5, 0, stallG);
  {
    const post = track(new T.CylinderGeometry(0.045, 0.045, 2.2, 6)), postM = lam(0x6b4a2a);
    for (const px of [-1.28, 1.28]) for (const pz of [-0.55, 0.55]) mesh(post, postM, px, 1.1, pz, stallG);
    // bạt sọc xanh trắng rủ ở đầu sạp, quay về phía máy quay
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const c = cv.getContext('2d');
    for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#f4efe2' : '#2f6fb0'; c.fillRect(k * 16, 0, 16, 64); }
    const bat = new T.MeshLambertMaterial({ map: track(new T.CanvasTexture(cv)), side: T.DoubleSide });
    const m = mesh(new T.PlaneGeometry(1.2, 0.62), track(bat), 1.33, 1.86, 0, stallG); m.rotation.y = Math.PI / 2;
  }
  const roof = mesh(new T.BoxGeometry(3.1, 0.1, 1.5), lam(0xb5453c), 0, 2.2, 0, stallG);
  roof.rotation.x = 0.12;
  mesh(new T.BoxGeometry(0.55, 0.28, 0.45), lam(0x3ad5a0), -0.55, 1.25, 0, stallG);
  mesh(new T.BoxGeometry(0.5, 0.22, 0.4), lam(0xc49a6c), 0.6, 1.22, 0, stallG);

  // mâm đồng lớn sáng của trưởng làng (s=-1.6), giơ lên khi còn 2 dân làng
  const trayCv = document.createElement('canvas'); trayCv.width = trayCv.height = 128;
  {
    const c = trayCv.getContext('2d'), gr = c.createRadialGradient(48, 44, 6, 64, 64, 64);
    gr.addColorStop(0, '#ffe9a0'); gr.addColorStop(0.55, '#d79a33'); gr.addColorStop(1, '#8a5a17');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(90,52,10,.75)'; c.lineWidth = 3;
    for (const q of [18, 40, 58]) { c.beginPath(); c.arc(64, 64, q, 0, 7); c.stroke(); }
  }
  const tray = new T.Group(); root.add(tray);
  tray.position.set(-0.75, 1.05, GEO.trayS - 0.35);
  {
    const disc = mesh(new T.CylinderGeometry(0.62, 0.55, 0.07, 28), track(new T.MeshLambertMaterial({ map: track(new T.CanvasTexture(trayCv)), emissive: 0x4a3208 })), 0, 0, 0, tray);
    disc.rotation.set(-Math.PI / 2, 0, -0.75);          // dựng đứng, mặt hướng về phía Minh và hơi quay ra máy quay
    disc.rotation.order = 'YXZ'; disc.rotation.set(-Math.PI / 2, -0.75, 0);
  }
  tray.visible = false;

  // 2 chiếc nón lá trên đầu dân làng (i%2===0); trúng thì nón bay lên rồi rơi
  const hatMat = lam(0xd8b070);
  const hats = [];
  for (let i = 0; i < 4; i += 2) {
    hats.push({ i, m: mesh(new T.CylinderGeometry(0.04, 0.36, 0.16, 10), hatMat, VILL_LAT[i], 1.62, GEO.villS[i]), drop: false, vy: 0 });
  }

  // cún của Minh (3 khối) — sà xuống khi né, chạy chở dép khi fetch
  const dogG = new T.Group(); dogG.position.set(GEO.dogP, 0, GEO.dogS); root.add(dogG);
  const fur = lam(0xa57130);
  mesh(new T.BoxGeometry(0.24, 0.24, 0.5), fur, 0, 0.3, 0, dogG);
  mesh(new T.BoxGeometry(0.2, 0.18, 0.2), fur, 0, 0.5, 0.3, dogG);
  mesh(new T.BoxGeometry(0.06, 0.06, 0.22), fur, 0, 0.42, -0.28, dogG);

  // dép bay VÒNG 2: to gấp ~2.5 lần, màu rõ (tổ ong vàng ngà có lỗ, lào xanh lơ,
  // guốc đỏ nâu) — texture vẽ bằng canvas, không tải asset ngoài
  const cvTex = (draw, w = 64, h = w) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'));
    const tx = new T.CanvasTexture(cv); return track(tx);
  };
  const ongTex = cvTex((c) => {
    c.fillStyle = '#ecd28f'; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#8a6a20';
    for (let yy = 8; yy < 64; yy += 16) for (let xx = 8; xx < 64; xx += 16) {
      c.beginPath(); c.arc(xx + ((yy / 16) % 2) * 8, yy, 4.5, 0, 7); c.fill();
    }
  });
  const vSand = mesh(new T.BoxGeometry(0.34, 0.09, 0.8), lam(0xff8c42), 0, -9, 0);
  const ongM = mesh(new T.CylinderGeometry(0.4, 0.4, 0.1, 12),
    track(new T.MeshLambertMaterial({ color: 0xffffff, map: ongTex })), 0, -9, 0);
  const laoM = mesh(new T.BoxGeometry(0.38, 0.08, 0.85), lam(0x2fa8c8), 0, -9, 0);
  const guocM = mesh(new T.BoxGeometry(0.3, 0.3, 0.75), lam(0x9c3a24), 0, -9, 0);
  const sandalMesh = { vill: vSand, ong: ongM, lao: laoM, guoc: guocM };
  const allSandals = [vSand, ongM, laoM, guocM];
  for (const m of allSandals) { m.visible = false; m.rotation.set(0, 0, 0); }
  // vệt mờ sau dép khi bay (1 khối mỏng kéo dài theo vận tốc)
  const trail = mesh(new T.BoxGeometry(0.18, 0.18, 1),
    track(new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.7, depthWrite: false })), 0, -9, 0);
  trail.visible = false;

  // lá bay theo gió (vùng nhìn mới s=-11..8) + chấm quỹ đạo trắng viền đen
  const NL = 26;
  const leafPos = new Float32Array(NL * 3);
  for (let i = 0; i < NL; i++) {
    leafPos[i * 3] = (Math.random() * 2 - 1) * 6;
    leafPos[i * 3 + 1] = 0.3 + Math.random() * 2.9;
    leafPos[i * 3 + 2] = -11 + Math.random() * 19;
  }
  const leafGeo = track(new T.BufferGeometry());
  leafGeo.setAttribute('position', new T.BufferAttribute(leafPos, 3));
  const leaves = new T.Points(leafGeo, track(new T.PointsMaterial({ color: 0xa8d47a, size: 0.16 })));
  root.add(leaves);
  // VÒNG 2: chấm quỹ đạo = InstancedMesh quả cầu (Points không hiện trong cảnh này),
  // lõi trắng + vỏ đen lớn hơn cùng vị trí thành chữ "trắng viền đen"; 2 draw call
  const ND = 14;
  const dotGeo = track(new T.SphereGeometry(0.09, 8, 6));
  // vỏ đen vẽ mặt trong (BackSide) để lộ lõi trắng ở giữa, chỉ thành viền quanh chữ
  const dotsO = new T.InstancedMesh(dotGeo,
    track(new T.MeshBasicMaterial({ color: 0x101010, side: T.BackSide })), ND);
  const dots = new T.InstancedMesh(dotGeo, track(new T.MeshBasicMaterial({ color: 0xffffff })), ND);
  dotsO.visible = false; dots.visible = false; root.add(dotsO); root.add(dots);
  const dM4 = new T.Matrix4(), dQ = new T.Quaternion(), dS = new T.Vector3(), dP = new T.Vector3();
  // sao nhỏ bắn tung tóe khi dép trúng dân làng
  const NS = 12;
  const starPos = new Float32Array(NS * 3), starVel = new Float32Array(NS * 3);
  const starGeo = track(new T.BufferGeometry());
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const stars = new T.Points(starGeo, track(new T.PointsMaterial({ color: 0xffe066, size: 0.24, transparent: true, opacity: 0.95, depthWrite: false })));
  stars.visible = false; root.add(stars);
  let starT = 0;
  const SIM = 64, simBuf = new Float32Array(SIM * 2);   // scratch quỹ đạo, không cấp phát mỗi frame

  // mũi tên gió (float giữa sân, nhìn thấy rõ)
  const arrow = mesh(new T.ConeGeometry(0.2, 0.66, 8), lam(0xeef2f6), -2.9, 2.5, -3.2);

  // phông nền làng (VÒNG 2): biển cổng "LÀNG VEN ĐÔ" trước cổng có sẵn ở s=+8,
  // khóm tre + hàng rào bằng InstancedMesh (mỗi thứ 1 draw call)
  const signTex = cvTex((c) => {
    c.fillStyle = '#5a2e14'; c.fillRect(0, 0, 512, 128);
    c.strokeStyle = '#e8c56a'; c.lineWidth = 8; c.strokeRect(6, 6, 500, 116);
    c.fillStyle = '#ffe9a8'; c.font = '700 62px system-ui,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('LÀNG VEN ĐÔ', 256, 68);
  }, 512, 128);   // VÒNG 2: canvas 64 px cũ cắt chữ ngay giữa "LÀ"
  // VÒNG 2: biển đặt s=1.6 cao 3.2 — s=6.2/7.7/3.0 đều ra rìa trái hoặc sau toast nhiệm vụ
  const sign = mesh(new T.PlaneGeometry(4.2, 1.05),
    track(new T.MeshBasicMaterial({ map: signTex })), 0, 3.1, 1.6);
  sign.rotation.y = Math.PI / 2;                   // VÒNG 2: mặt biển quay về +lat (phía camera), trước đây π = nhìn cạnh bên
  const bamboo = new T.InstancedMesh(
    track(new T.CylinderGeometry(0.05, 0.08, 3.6, 5)),
    track(new T.MeshLambertMaterial({ color: 0x7fae4a })), 22);
  const fence = new T.InstancedMesh(
    track(new T.BoxGeometry(0.1, 1.0, 0.1)),
    track(new T.MeshLambertMaterial({ color: 0x8a6236 })), 16);
  {
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1), pv = new T.Vector3();
    let bi = 0;
    // VÒNG 2: mọi khóm tre đẩy ra phía xa (lat âm) — khóm ở phía camera từng
    // chắn Minh + thanh lực + tim trên đầu khi máy chụp cạnh phải
    const clumps = [[-4.4, -8.5], [-3.6, 6.9], [-4.8, 3.0], [-4.0, -2.5], [-4.6, -6.5]];
    for (const [lat0, s0] of clumps) {
      for (let k = 0; k < 4 && bi < 22; k++, bi++) {
        pv.set(lat0 + (Math.random() * 2 - 1) * 0.7, 1.8, s0 + (Math.random() * 2 - 1) * 0.9);
        sc.set(1, 0.8 + Math.random() * 0.5, 1);
        m4.compose(pv, q, sc); bamboo.setMatrixAt(bi, m4);
      }
    }
    bamboo.instanceMatrix.needsUpdate = true; root.add(bamboo);
    for (let k = 0; k < 16; k++) {                 // hàng rào phía xa (lat âm)
      pv.set(-3.6, 0.5, -9 + k * 1.15);
      m4.compose(pv, q, sc.set(1, 1, 1)); fence.setMatrixAt(k, m4);
    }
    fence.instanceMatrix.needsUpdate = true; root.add(fence);
  }

  // thanh lực lớn cạnh Minh (nền tối + lõi đổi màu theo lực), hiện khi minhAim
  // VÒNG 2: thanh lực to hơn + đẩy ra phía camera (lat 2.2) cho khỏi bị chồng rơm/xe chắn
  const barG = new T.Group(); barG.position.set(2.2, 0, GEO.minhS + 0.5); root.add(barG);
  barG.visible = false;
  mesh(new T.BoxGeometry(0.34, 2.3, 0.34),
    track(new T.MeshBasicMaterial({ color: 0x14161f, transparent: true, opacity: 0.85 })), 0, 1.45, 0, barG);
  const barFillGeo = track(new T.BoxGeometry(0.24, 1, 0.24));
  barFillGeo.translate(0, 0.5, 0);                 // gốc ở đáy → scale.y = lực
  const barFillMat = track(new T.MeshBasicMaterial({ color: 0x53d769 }));
  const barFill = mesh(barFillGeo, barFillMat, 0, 0.32, 0, barG);
  barFill.scale.y = 0.02;
  // tim của Minh + số dân làng còn lại: một dòng rõ ngay dưới chữ gió
  const elHeart = document.createElement('div');
  elHeart.style.cssText = domSt + 'top:58px;';
  document.body.appendChild(elHeart);
  let heartKey = '';
  const drawHearts = (hearts, left) => {
    const key = hearts + ':' + left;
    if (key === heartKey) return;
    heartKey = key;
    elHeart.innerHTML = 'Minh <span style="color:#ff4d6d">' + '♥'.repeat(hearts) + '</span><span style="opacity:.3">' + '♥'.repeat(Math.max(0, 3 - hearts)) + '</span> · Dân làng còn ' + left;
  };
  drawHearts(3, 4);
  // dấu "!" trên đầu người sắp ném
  let bang = null;
  try { bang = K.tag ? K.tag('!') : null; } catch (e) { bang = null; }
  if (bang) { bang.position.set(VILL_LAT[0], 2.35, GEO.villS[0]); bang.visible = false; root.add(bang); }

  // dân làng: dựng lại quanh sạp (giữ group của story, KHÔNG dispose ở đây)
  const vills = (opts.villagers || []).filter(Boolean);
  const vHome = vills.map(() => ({ x: 0, y: 0, z: 0, ry: 0 }));
  const faceMinh = Math.atan2(-ux, -uz);
  vills.forEach((g, i) => {
    vHome[i].x = g.position.x; vHome[i].y = g.position.y; vHome[i].z = g.position.z; vHome[i].ry = g.rotation.y;
    const w = wlat(VILL_LAT[i % 4], GEO.villS[i % 4]);
    g.position.set(w.x, gy(w.x, w.z), w.z);
    g.rotation.order = 'YXZ'; g.rotation.set(0, faceMinh, 0);
  });
  // trưởng làng: người thật mới, thêm vào scene world; dispose → cast tự dọn
  let chief = null;
  try { if (K.realPerson) chief = K.realPerson(0x44506b, 'Trưởng làng'); } catch (e) { chief = null; }
  if (!chief) {
    // VÒNG 2: không có người thật → trưởng làng tạm (thân + đầu + nón lá) để mâm không trôi lơ lửng
    chief = new T.Group();
    chief.add(mesh(new T.CylinderGeometry(0.3, 0.42, 1.15, 8), lam(0x7d92c0), 0, 0.58, 0, chief));
    chief.add(mesh(new T.SphereGeometry(0.21, 10, 8), lam(0xe0b088), 0, 1.32, 0, chief));
    chief.add(mesh(new T.ConeGeometry(0.55, 0.28, 12), lam(0xd8c078), 0, 1.55, 0, chief));
  }
  {
    const w = wlat(-1.15, GEO.trayS);
    chief.position.set(w.x, gy(w.x, w.z), w.z);
    chief.rotation.order = 'YXZ'; chief.rotation.set(0, faceMinh, 0);
    ctx.scene.add(chief);
  }

  // VÒNG 2 camera: nhìn ngang tầm ngực (cao 1.5 m), cách 9.5 m về phía +lat;
  // Minh (~s=-7) hiện bên phải ~4/5 màn, dân làng (~s=1.6..6.4) bên trái ~1/5;
  // khi dép bay, điểm nhìn lia nhẹ theo dép (45%) để dép không ra khỏi khung.
  const CAM_LAT = 8.4, CAM_S = -1.2;
  let camS = CAM_S;
  const setCam = (s) => {
    const cp = wlat(CAM_LAT, s), cl = wlat(0, s);
    ctx.freeCam.p[0] = cp.x; ctx.freeCam.p[1] = rootY + 1.5; ctx.freeCam.p[2] = cp.z;
    ctx.freeCam.l[0] = cl.x; ctx.freeCam.l[1] = rootY + 1.25; ctx.freeCam.l[2] = cl.z;
  };
  const cp0 = wlat(CAM_LAT, CAM_S), cl0 = wlat(0, CAM_S);
  ctx.freeCam = {
    p: [cp0.x, rootY + 1.5, cp0.z], l: [cl0.x, rootY + 1.25, cl0.z], nemdep: true,
  };

  // ghim Minh + xe sau chồng rơm
  const anchor = wlat(0, GEO.minhS);
  const heading = Math.atan2(ux, uz);
  const freeze = () => {
    const ps = ctx.player && ctx.player.state;
    if (!ps || ps.health <= 0) return;
    const dx = ps.x - anchor.x, dz = ps.z - anchor.z;
    if (dx * dx + dz * dz > 4e-4 || Math.abs(ps.vx || 0) + Math.abs(ps.vz || 0) > 0.05 || ps.heading !== heading) {
      try { ctx.player.teleport(anchor.x, anchor.z, heading); } catch (e) { /* ignore */ }
    }
  };
  try { ctx.player.teleport(anchor.x, anchor.z, heading); } catch (e) { /* ignore */ }

  // phím: capture trước main.js, chỉ Arrow/Space, không bao giờ Eat Escape
  const held = { ArrowUp: false, ArrowDown: false, Space: false };
  const onKeyDown = (e) => {
    const c = e.code;
    if (c !== 'ArrowUp' && c !== 'ArrowDown' && c !== 'Space') {
      // trong lúc đang chơi: nuốt E để không xuống xe giữa lượt (Escape vẫn trả về main.js)
      if (c === 'KeyE' && !H.G.over) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.repeat || held[c]) return;
    e.preventDefault(); e.stopPropagation();
    held[c] = true;
    if (!H.G.over) press(H.G, c);
  };
  const onKeyUp = (e) => {
    const c = e.code;
    if (!held[c]) return;
    held[c] = false;
    release(H.G, c);
  };
  const onBlur = () => {
    held.ArrowUp = held.ArrowDown = held.Space = false;
    const G = H.G; G.upH = G.dnH = false; G.charging = false;   // blur: huỷ lấy lực, không ném
  };
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);

  // visuals: trạng thái one-shot theo dấu sự kiện, không cấp phát mỗi frame
  let prevPhase = '', fetchT = 0, stallAnim = 0, openT = 0;
  // tiếng "bộp" khi trúng: oscillator ngắn tự tạo (không vay sound game khác)
  let actx = null;
  const thup = () => {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(190, t0);
      o.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
      g.gain.setValueAtTime(0.28, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + 0.18);
    } catch (e) { /* headless / chặn audio: bỏ qua */ }
  };
  const burstStars = (lat, y, s) => {
    for (let i = 0; i < NS; i++) {
      starPos[i * 3] = lat; starPos[i * 3 + 1] = y; starPos[i * 3 + 2] = s;
      const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 1.8;
      starVel[i * 3] = Math.cos(a) * sp * 0.5;
      starVel[i * 3 + 1] = 1.2 + Math.random() * 2.2;
      starVel[i * 3 + 2] = Math.sin(a) * sp;
    }
    starGeo.attributes.position.needsUpdate = true;
    starT = 0.7; stars.visible = true;
  };
  const fxEvent = (ev) => {
    if (ev.t === 'fetch') fetchT = 1.8;
    else if (ev.t === 'hitVill') {
      const h = hats.find((h) => h.i === ev.i);
      if (h) { h.drop = true; h.vy = 3.4; }        // nón bay vọt lên rồi rơi
      burstStars(VILL_LAT[ev.i % 4], (ev.yc || 1.2) + 0.4, GEO.villS[ev.i % 4]);
      thup();
    } else if (ev.t === 'duck' && ev.on) {
      try { if (K.cue) K.cue('Bấm ↓ cúi!', 'Press ↓ to duck!', '#ff4d6d', 1.0, 1.15); } catch (e) { /* ignore */ }
    }
  };
  const resetVisuals = () => {
    prevPhase = ''; fetchT = 0; starT = 0; stars.visible = false; trail.visible = false;
    camS = CAM_S; setCam(camS);
    for (const h of hats) { h.drop = false; h.vy = 0; h.m.position.y = 1.62; h.m.rotation.set(0, 0, 0); }
    for (const m of allSandals) m.visible = false;
    dogG.scale.set(1.35, 1.35, 1.35); dogG.position.set(GEO.dogP, 0, GEO.dogS);
    stallG.rotation.set(0, 0, 0); stallG.position.y = 0;
    tray.visible = false; tray.position.y = 1.05;
    vills.forEach((g, i) => {
      const w = wlat(VILL_LAT[i % 4], GEO.villS[i % 4]);
      g.position.set(w.x, gy(w.x, w.z), w.z);
      g.rotation.set(0, faceMinh, 0);
    });
  };

  const visuals = (G, d) => {
    const ph = G.phase;
    // dép bay: di chuyển mesh theo toạ độ cục bộ (lat 0), quay tít + vệt mờ sau lưng
    if (G.proj) {
      const m = sandalMesh[G.proj.type] || vSand;
      if (ph === 'minhFly' || ph === 'villFly') {
        if (prevPhase !== ph || !m.visible) { m.visible = true; }
        m.position.set(0, G.proj.y, G.proj.s);
        m.rotation.x += 9 * d; m.rotation.z += 5.5 * d;
        const spd = Math.hypot(G.proj.vs, G.proj.vy);
        const len = Math.min(2.6, Math.max(0.5, spd * 0.13));
        trail.visible = true;
        trail.position.set(0, G.proj.y - (G.proj.vy / spd) * len * 0.55,
          G.proj.s - (G.proj.vs / spd) * len * 0.55);
        trail.rotation.x = -Math.atan2(G.proj.vy, G.proj.vs);
        trail.scale.z = len;
      }
    }
    // hết pha bay → dép ở lại nơi rơi (visible giữ nguyên), tắt vệt
    if (ph !== 'minhFly' && ph !== 'villFly') { prevPhase = ''; trail.visible = false; }
    else prevPhase = ph;
    // camera lia nhẹ theo dép khi bay (45%), mượt về giữa sân khi nghỉ
    {
      let tgt = CAM_S;
      if (G.proj && (ph === 'minhFly' || ph === 'villFly')) tgt = CAM_S + (G.proj.s - CAM_S) * 0.45;
      camS += (tgt - camS) * Math.min(1, 2.5 * d);
      setCam(camS);
    }
    // mũi tên gió + chữ "Gió ← 3" trên đỉnh màn
    arrow.rotation.x = G.wind >= 0 ? Math.PI / 2 : -Math.PI / 2;
    const sc = 0.5 + Math.min(1, Math.abs(G.wind) / 2.5);
    arrow.scale.set(sc, 1, 1);
    const aw = Math.abs(G.wind);
    const wtxt = aw < 0.35 ? 'Gió lặng' : (G.wind > 0 ? 'Gió → ' : 'Gió ← ') + Math.max(1, Math.round(aw));
    if (elWind.textContent !== wtxt) elWind.textContent = wtxt;
    elWind.style.display = G.over ? 'none' : 'block'; elHeart.style.display = elWind.style.display;
    // chỉ dẫn khi đến lượt Minh
    elInstr.style.display = (ph === 'minhAim' || ph === 'minhPrep') && !G.over ? 'block' : 'none';
    // lá bay
    const lp = leafGeo.attributes.position.array;
    const drift = (0.5 + G.wind * 0.35) * d;
    for (let i = 0; i < NL; i++) {
      lp[i * 3 + 2] += drift;
      lp[i * 3 + 1] += Math.sin(G.t * 2 + i) * 0.2 * d - 0.06 * d;
      if (lp[i * 3 + 2] > 8) lp[i * 3 + 2] = -11;
      else if (lp[i * 3 + 2] < -11) lp[i * 3 + 2] = 8;
      if (lp[i * 3 + 1] < 0.15) lp[i * 3 + 1] = 3.1;
    }
    leafGeo.attributes.position.needsUpdate = true;
    // chấm trắng viền đen: 1/3 quỹ đạo đầu, hiện cả lúc aim (lực.preview ≥ 0.3)
    const showDots = ph === 'minhAim' && !G.over;
    dots.visible = showDots; dotsO.visible = showDots;
    if (showDots) {
      const type = sandalOf(G), v = throwVel(type, Math.max(G.power, 0.45), G.angle);
      let s = GEO.minhS, y = GEO.throwY, vs = v.vs, vy = v.vy, n = SIM;
      const sdt = 1 / 40;
      for (let k = 0; k < SIM; k++) {
        vs += G.wind * sdt; s += vs * sdt; vy -= type.g * sdt; y += vy * sdt;
        simBuf[k * 2] = s; simBuf[k * 2 + 1] = y;
        if (y < 0.1) { n = k + 1; break; }
      }
      const third = Math.max(2, Math.floor(n / 3));
      // VÒNG 2: đẩy chấm về phía camera (lat 1.6) — quỹ đạo lat 0 nằm sau xe + chồng rơm
      for (let j = 0; j < ND; j++) {
        const k = Math.min(n - 1, Math.round(j * (third - 1) / (ND - 1)));
        dP.set(1.6, simBuf[k * 2 + 1], simBuf[k * 2]);
        dS.set(1.8, 1.8, 1.8); dM4.compose(dP, dQ, dS); dotsO.setMatrixAt(j, dM4);
        dS.set(1, 1, 1); dM4.compose(dP, dQ, dS); dots.setMatrixAt(j, dM4);
      }
      dotsO.instanceMatrix.needsUpdate = true; dots.instanceMatrix.needsUpdate = true;
    }
    // dân làng ngã ngồi cười / đứng dậy khi mở sạp
    vills.forEach((g, i) => {
      const v = G.vill[i % 4];
      const down = v && v.down && !openT;
      const tx = down ? FALL_X : 0;
      g.rotation.x += (tx - g.rotation.x) * Math.min(1, 6 * d);
      if (openT) {
        const w = wlat(VILL_LAT[i % 4] + (i % 2 ? 2.8 : -2.8), GEO.villS[i % 4] + 1.5);
        g.position.x += (w.x - g.position.x) * Math.min(1, 2.5 * d);
        g.position.z += (w.z - g.position.z) * Math.min(1, 2.5 * d);
      }
    });
    // nón: trúng thì bay vọt lên (vy) rồi rơi xuống đất, quay nghiêng
    for (const h of hats) {
      if (h.drop) {
        h.vy -= 9.8 * d;
        h.m.position.y += h.vy * d;
        h.m.rotation.x += 6 * d; h.m.rotation.z += 4 * d;
        if (h.m.position.y <= 0.08) { h.m.position.y = 0.08; h.vy = 0; }
      }
    }
    // sao nhỏ bắn tung khi trúng (0.7 s rồi tắt)
    if (starT > 0) {
      starT -= d;
      const sp = starGeo.attributes.position.array;
      for (let i = 0; i < NS; i++) {
        starVel[i * 3 + 1] -= 6 * d;
        sp[i * 3] += starVel[i * 3] * d;
        sp[i * 3 + 1] += starVel[i * 3 + 1] * d;
        sp[i * 3 + 2] += starVel[i * 3 + 2] * d;
      }
      starGeo.attributes.position.needsUpdate = true;
      if (starT <= 0) stars.visible = false;
    }
    // thanh lực cạnh Minh: hiện khi aim, lõi scale + đổi màu theo lực
    // VÒNG 2: dép treo lơ lửng giữa trời khi lượt bay kết thúc → ẩn; chỉ giữ dép đã rơi xuống đất
    if (ph !== 'minhFly' && ph !== 'villFly') {
      for (const m of allSandals) if (m.visible && m.position.y > 0.7) m.visible = false;
    }
    barG.visible = ph === 'minhAim' && !G.over;
    if (barG.visible) {
      const pw = Math.max(0.02, G.power);
      barFill.scale.y = pw * 2.06;
      barFillMat.color.setHSL(0.34 * (1 - pw), 1, 0.62);
    }
    // tim Minh + số dân làng còn lại trên đầu
    drawHearts(Math.max(0, MAX_HIT - G.hits), 4 - G.down);
    // sạp sập / mở
    const stallTarget = (G.stallDown || openT) ? 1.15 : 0;
    stallAnim += (stallTarget - stallAnim) * Math.min(1, 3.5 * d);
    stallG.rotation.z = stallAnim; stallG.position.y = -0.55 * stallAnim;
    // mâm đồng giơ lên sau twist
    const trayOn = G.trayUp && !openT;
    tray.visible = trayOn || tray.position.y > 1.1;
    const ty2 = trayOn ? 1.32 : 1.05;
    tray.position.y += (ty2 - tray.position.y) * Math.min(1, 4 * d);
    if (chief) {
      const cw = openT ? wlat(-4.2, GEO.trayS) : wlat(-1.15, GEO.trayS);
      chief.position.x += (cw.x - chief.position.x) * Math.min(1, 2.5 * d);
      chief.position.z += (cw.z - chief.position.z) * Math.min(1, 2.5 * d);
    }
    // cún: né (sà xuống) hoặc chạy chở dép
    if (fetchT > 0) {
      fetchT -= d;
      const u2 = 1 - Math.max(0, fetchT) / 1.8;
      const trip = u2 < 0.5 ? u2 * 2 : (1 - u2) * 2;
      dogG.position.z = GEO.dogS + (GEO.trayS + 0.6 - GEO.dogS) * trip;
      vSand.visible = u2 > 0.42 && u2 < 0.98;
      vSand.position.set(GEO.dogP, 0.42, dogG.position.z + 0.3);
      vSand.rotation.set(0, 0, 0);
    } else {
      const ducking = G.duckT > 0 || (G.phase === 'villFly' && G.duckWin);
      const sy = ducking ? 0.5 : 1;
      dogG.scale.y += (sy - dogG.scale.y) * Math.min(1, 10 * d);
    }
    // dấu "!" trên đầu người sắp ném
    if (bang) {
      bang.visible = ph === 'villWind';
      if (bang.visible) bang.position.set(VILL_LAT[G.thrower % 4], 2.35, GEO.villS[G.thrower % 4]);
    }
  };

  const addon = {
    id: 'nemdep',
    frame(dtIn) {
      const d = (typeof dtIn === 'number' && dtIn > 0) ? Math.min(dtIn, 1) : 0.016;
      const G = H.G;
      const ps = ctx.player && ctx.player.state;
      const dead = !ps || ps.health <= 0;
      if (!dead && !G.over) {
        let rem = d;
        while (rem > 1e-6) { const h = Math.min(rem, 1 / 60); stepGame(G, h); rem -= h; }
      }
      freeze();
      const evs = drainEvents(G);
      for (const ev of evs) {
        fxEvent(ev);
        if (!dead && opts.onEvent) opts.onEvent(ev, G);
      }
      if (openT > 0 && openT < 1e8) openT += d;
      visuals(G, d);
    },
  };
  // VÒNG 2: tắt toast đường cũ ("Nhấn ↑↓ để lái xe…") trong lúc minigame —
  // nó từng che nửa dưới khung hình ở lượt ném; trả nguyên bản khi dispose
  const hudToast = GH.hud.toast;
  GH.hud.toast = function (vi, en, c) {
    const t = String(vi == null ? '' : vi) + String(en == null ? '' : en);
    if (/lái xe|nitro|phanh|to drive/i.test(t)) return undefined;
    return hudToast.apply(this, arguments);
  };

  ctx.addons.push(addon);

  const handle = {
    get G() { return H.G; },
    addon, root,
    replay() {
      H.G = replayGame(H.G);   // getter G luôn đọc H.G mới, không gán lại (getter-only)
      resetVisuals();
      return H.G;
    },
    openStall() { openT = 1e-9; },   // thắng: sạp mở, dân làng tránh ra, xe chở cún ra cổng
    dispose() {
      GH.hud.toast = hudToast;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      const i = ctx.addons.indexOf(addon);
      if (i >= 0) ctx.addons.splice(i, 1);
      if (ctx.freeCam && ctx.freeCam.nemdep) ctx.freeCam = null;
      if (root.parent) root.parent.remove(root);
      try { elInstr.remove(); elWind.remove(); elHeart.remove(); } catch (e) { /* ignore */ }
      try { if (actx) actx.close(); } catch (e) { /* ignore */ }
      for (const o of disposables) {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); }
      }
      // dân làng: trả về vị trí cũ (story tự dispose); trưởng làng: rời scene → cast tự dọn
      vills.forEach((g, i) => {
        if (!g) return;
        g.position.set(vHome[i].x, vHome[i].y, vHome[i].z);
        g.rotation.set(0, vHome[i].ry, 0);
      });
      if (chief && chief.parent) chief.parent.remove(chief);
      try { ctx.player.camera.snap = true; } catch (e) { /* ignore */ }
    },
  };
  return handle;
}