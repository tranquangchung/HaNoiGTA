// tro_keoco.js — minigame "Kéo co với công an phường" (nhiệm vụ ch1m4).
// 1 file, 0 import: lõi kéo co thuần (giữ được replays) + mount 3D + glue story.
//
// Luật (theo KỊCH_BAN ch1m4):
//  - Kéo co 4 đấu 4: đội ta (Minh, Béo, Còi, chú bảo vệ) gặp anh Phong + 3 CSGT.
//  - Bấm ← hoặc → LUÂN PHIÊN theo nhịp trống "dô ta!": mỗi nhịp đổi một bên.
//    Bấm đúng phím trong cửa sổ quanh nhịp => kéo mạnh; bấm sai phím hoặc bấm
//    loạn (2 lần press < 0.18s) => trượt chân.
//  - Thỉnh thoảng đội bạn hô "Hò dô!" kéo dồn 1–2s: giữ ↓ để trụ lại.
//  - Thắng 2/3 hiệp. Hết giờ hiệp thì bên đang thắng điểm (x lớn hơn) thắng hiệp.
//  - Thua trận => chơi lại từ đầu (glue), không fail nhiệm vụ.
//
// Giao ước CHUNG_TRO: không vay hình/sound addon khác; trống tự tạo bằng
// AudioContext (như tro_nemdep); người chơi dùng K.realPerson (story_cast).
// Toạ độ cục bộ: s = dọc dây (ta ở s<0, bạn ở s>0), lat = ngang (camera ở lat+).
// Lõi không chạm DOM/THREE — chỉ số, chạy được cả trong node (smoke test).

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// thông số theo hiệp: hiệp 1 dễ, hiệp quyết định khó (nhịp nhanh, đối thủ khỏe).
// Cân bằng: người chơi chuẩn vẫn thắng nhưng mỗi hiệp ~5–8s; người chơi thường
// (bấm đúng ~70%) điểm quần áo quanh 0 => hiệp chạy hết giờ 12–20s như kịch bản.
const ROUND_P = {
  1: { limit: 16, tempo: 0.66, winW: 0.30, oppF: 0.22 },
  2: { limit: 14, tempo: 0.58, winW: 0.24, oppF: 0.30 },
  3: { limit: 12, tempo: 0.52, winW: 0.20, oppF: 0.38 },
};
const WIN_X = 1.0;        // lệch điểm đủ xa => hết hiệp
const SLIP_GAP = 0.18;    // 2 lần press sát nhau => bấm loạn, trượt chân
const SLIP_STUN = 0.55;   // giây trượt
const SLIP_X = 0.22;      // mất điểm vì trượt

export function newGame(seed) {
  const G = {
    seed: seed | 0, replays: 0, rnd: null,
    round: 1, myW: 0, opW: 0,
    phase: 'ready',      // ready | pull | end | matchEnd
    t: 0, beatT: 0, beatN: 0, want: 'L',
    x: 0, combo: 0, stun: 0,
    lastPress: -9, lastKey: null,
    dn: false,           // giữ ↓ (trụ khi bị dồn)
    shout: { on: false, t: 0, dur: 0, next: 0 },
    limit: 20, tempo: 0.62, winW: 0.26, oppF: 0.30,
    winBy: null,         // kết quả trận: 'us' | 'them'
    events: [],
  };
  G.rnd = mulberry32(G.seed);
  applyRound(G);
  return G;
}

function applyRound(G) {
  const p = ROUND_P[clamp(G.round, 1, 3)];
  G.limit = p.limit; G.tempo = p.tempo; G.winW = p.winW; G.oppF = p.oppF;
  G.phase = 'pull'; G.t = 0; G.beatT = p.tempo; G.beatN = 0;
  G.want = G.rnd() < 0.5 ? 'L' : 'R';
  G.x = 0; G.combo = 0; G.stun = 0; G.hitN = 0; G.lastPress = -9; G.lastKey = null;
  G.dn = false; G.shout = { on: false, t: 0, dur: 0, next: 2.5 + G.rnd() * 2 };
  G.events.push({ k: 'round', r: G.round });
}

export function press(G, key) {
  if (G.phase !== 'pull' || key !== 'L' && key !== 'R') return;
  const late = G.t - G.beatT + G.tempo;              // seconds since the drum just heard
  if (G.beatN > 0 && key !== G.want && late < G.winW * 0.7) {
    if (G.hitN === G.beatN || G.stun > 0) return;    // that beat is already counted
    G.hitN = G.beatN; G.lastPress = G.t; G.lastKey = key;
    return good(G, 1 - late / G.winW);
  }
  const d = Math.abs(G.t - G.beatT); // beatT là thời điểm nhịp kế tiếp
  const inWin = d <= G.winW;
  // mỗi nhịp chỉ tính một lần bấm: bấm thêm trong cùng cửa sổ => bỏ qua,
  // không coi là loạn (tránh phạt gấp đôi khi người chơi giữ phím nhanh)
  if (inWin && G.lastKey === key && G.lastPress >= G.beatT - G.winW) return;
  // bấm loạn: 2 lần press sát nhau ngoài cửa sổ => trượt chân
  if (G.t - G.lastPress < SLIP_GAP) return slip(G, 'loạn');
  G.lastPress = G.t; G.lastKey = key;
  if (G.stun > 0) return; // đang trượt, bấm vô ích
  if (key !== G.want) return slip(G, 'sai phím');
  if (inWin) {
    G.hitN = G.beatN + 1;
    return good(G, 1 - d / G.winW); // đúng giữa nhịp => mạnh nhất
  } else {
    // đúng phím nhưng lệch nhịp: kéo yếu, không tính combo
    G.x += 0.05;
    G.events.push({ k: 'weak' });
  }
  G.x = clamp(G.x, -1.6, 1.6);
  checkRound(G);
}

function good(G, q) {
  G.combo++;
  G.x = clamp(G.x + (0.12 + 0.12 * q) * (1 + Math.min(G.combo, 6) * 0.05), -1.6, 1.6);
  G.events.push({ k: 'good', q });
  checkRound(G);
}

export function slip(G, why) {
  if (G.phase !== 'pull' || G.stun > 0) return;
  G.stun = SLIP_STUN; G.combo = 0;
  G.x = clamp(G.x - SLIP_X, -1.6, 1.6);
  G.events.push({ k: 'slip', why });
  checkRound(G);
}

export function release(G, key) { if (key === 'D') G.dn = false; }
export function hold(G, key, on) { if (key === 'D') G.dn = !!on; }

function shoutNow(G) {
  G.shout.on = true; G.shout.dur = 1 + G.rnd(); G.shout.t = 0;
  G.events.push({ k: 'shout' });
}

function checkRound(G) {
  if (G.phase !== 'pull') return;
  if (Math.abs(G.x) >= WIN_X) endRound(G, G.x > 0 ? 'us' : 'them');
}

function endRound(G, by) {
  G.phase = 'end'; G.t = 0;
  G.shout.on = false;   // hiệp kết giữa lúc đang "Hò dô!" thì đừng để chữ còn dính
  if (by === 'us') G.myW++; else G.opW++;
  G.winBy = by;
  G.events.push({ k: 'roundEnd', by, myW: G.myW, opW: G.opW });
  if (G.myW >= 2 || G.opW >= 2 || G.round >= 3) {
    // thắng 2/3 hiệp; hòa điểm sau 3 hiệp => so số hiệp thắng
    const us = G.myW > G.opW;
    G.phase = 'matchEnd'; G.winBy = us ? 'us' : 'them';
    G.events.push({ k: 'matchEnd', us });
  }
}

export function replayGame(G) {
  G.replays++;
  G.round = 1; G.myW = 0; G.opW = 0; G.winBy = null;
  G.rnd = mulberry32(G.seed + G.replays * 7919);
  applyRound(G);
  return G;
}

// dt固定; trả về mảng events của bước này (glue tự đọc và xoá)
export function stepGame(G, dt) {
  G.events.length = 0;
  if (G.phase === 'end') { // nghỉ giữa các hiệp ~1.6s rồi tự vào hiệp sau
    G.t += dt;
    if (G.t > 1.6) { G.round++; applyRound(G); }
    return G.events;
  }
  if (G.phase !== 'pull') return G.events;
  G.t += dt;
  if (G.stun > 0) G.stun -= dt;
  // nhịp trống: đến beatT thì đổi bên
  if (G.t >= G.beatT) {
    G.beatN++; G.beatT += G.tempo;
    G.want = G.want === 'L' ? 'R' : 'L';
    G.events.push({ k: 'beat', n: G.beatN });
  }
  // đội bạn hô "Hò dô!": kéo dồn; giữ ↓ thì còn trụ được
  const sh = G.shout;
  if (sh.on) {
    sh.t += dt;
    if (sh.t >= sh.dur) sh.on = false;
  } else if (G.t >= sh.next) {
    shoutNow(G); sh.next = G.t + 4 + G.rnd() * 4;
  }
  // kéo: ta có combo, bạn có oppF + hô dồn; trượt thì không kéo được
  const pull = G.stun > 0 ? 0 : 1;
  const myF = pull * (0.10 + Math.min(G.combo, 10) * 0.015);
  const opF = G.oppF * (sh.on ? (G.dn ? 1.5 : 2.3) : 1);
  G.x = clamp(G.x + (myF - opF) * dt, -1.6, 1.6);
  // hết giờ: bên đang thắng điểm thắng hiệp (hòa => bạn thắng, khó nhưng công bằng)
  if (G.t >= G.limit) endRound(G, G.x >= 0 ? 'us' : 'them');
  else checkRound(G);
  return G.events;
}

export function drainEvents(G) { const e = G.events.slice(); G.events.length = 0; return e; }

// state cho HUD/test: chuỗi ngắn ổn định
export function kcLog(G) {
  return G.phase + '|' + G.round + '|' + G.myW + '-' + G.opW +
    '|x' + G.x.toFixed(2) + '|' + G.want + (G.shout.on ? '|SHOUT' : '');
}

// ====================== MOUNT 3D (chỉ chạy trong trình duyệt) ======================
// Toạ độ cục bộ: s = dọc dây (ta s<0, bạn s>0), lat = ngang về phía máy quay.
//_slot[0] phía ta là Minh (người chơi thật, mount teleport vào); còn lại opts.ours.
export const OUR_SLOTS = [-1.0, -1.9, -2.8, -3.7];
export const OPP_SLOTS = [1.0, 1.9, 2.8, 3.7];

export function mount(K, opts) {
  const T = K.THREE, ctx = K.ctx;
  const O = opts.O, ux = opts.u.x, uz = opts.u.z;
  const k = opts.scale || 1;                       // sân co lại khi chỗ trống hẹp
  const H = { G: opts.G || newGame((Math.random() * 1e9) | 0) };
  let rootY = 0;
  try { if (ctx.city && ctx.city.groundY) rootY = ctx.city.groundY(O.x, O.z) || 0; } catch (e) { /* headless */ }
  const gy = (x, z) => { try { return ctx.city && ctx.city.groundY ? (ctx.city.groundY(x, z) || 0) : rootY; } catch (e) { return rootY; } };
  const wl = (lat, y, s) => ({ x: O.x + ux * s + uz * lat, y: rootY + (y || 0), z: O.z + uz * s - ux * lat });
  const wlat = (lat, s) => ({ x: O.x + ux * s + uz * lat, z: O.z + uz * s - ux * lat });
  const faceUs = Math.atan2(ux, uz);               // người ta quay mặt về phía bạn
  const faceThem = Math.atan2(-ux, -uz);

  const root = new T.Group();
  root.position.set(O.x, rootY, O.z);
  root.rotation.y = Math.atan2(ux, uz);
  ctx.scene.add(root);

  const dl = new T.DirectionalLight(0xfff1d6, 0.85);
  dl.position.set(4, 9, 5); root.add(dl);
  const hl = new T.HemisphereLight(0xcfe4ff, 0x77683f, 0.5); root.add(hl);

  // overlay DOM: chỉ dẫn + tỉ số (pointer-events none, không tốn draw call)
  const domSt = 'position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;' +
    'font:700 18px system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px #000;' +
    'background:rgba(8,10,20,.62);border:1px solid rgba(255,255,255,.25);border-radius:10px;' +
    'padding:6px 16px;z-index:46;white-space:nowrap;display:none;';
  const elInstr = document.createElement('div');
  elInstr.style.cssText = domSt + 'bottom:18px;padding:10px 20px;text-align:center;';
  const elScore = document.createElement('div'), keysEl = document.createElement('div'), caps = {};
  keysEl.style.cssText = 'display:flex;gap:22px;justify-content:center;margin-top:8px';
  for (const [n, t] of [['L', '←'], ['D', '↓'], ['R', '→']]) {
    const c = caps[n] = document.createElement('div'); c.textContent = t;
    c.style.cssText = 'width:62px;height:62px;line-height:58px;font-size:34px;border-radius:12px;border:3px solid #8fa0c8;background:#1c2646;box-sizing:border-box;';
    keysEl.append(c);
  }
  elInstr.append(elScore, keysEl);
  document.body.appendChild(elInstr);

  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  const mesh = (geo, mat, x, y, z, parent) => {
    const m = new T.Mesh(track(geo), mat); m.position.set(x, y, z);
    (parent || root).add(m); return m;
  };

  // dải sân + vạch sơn hai bên + vạch giữa
  mesh(new T.BoxGeometry(3.4, 0.05, 9.4 * k), lam(0x565c64), 0, 0.025, 0);
  const lineM = lam(0xf0efe8);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.16), lineM, 0, 0.03, -4.3 * k);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.16), lineM, 0, 0.03, 4.3 * k);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.1), lam(0xffd166), 0, 0.03, 0);
  // dây thừng + nơ đỏ (nơ dịch theo lực kéo x)
  const rope = mesh(new T.CylinderGeometry(0.035, 0.035, 8.6 * k, 8), lam(0xcdb891), 0, 0.85, 0);
  rope.rotation.x = Math.PI / 2;
  const knotG = new T.Group(); root.add(knotG);
  const knotM = lam(0xe0304e);
  mesh(new T.SphereGeometry(0.09, 8, 6), knotM, 0, 0.85, -0.07, knotG);
  mesh(new T.SphereGeometry(0.09, 8, 6), knotM, 0, 0.85, 0.07, knotG);
  mesh(new T.BoxGeometry(0.05, 0.22, 0.05), knotM, 0, 0.72, 0, knotG);

  // người: đặt vào slot (group do story spawn, mount chỉ đặt vị trí — dispose để story lo)
  // dir: +1 phía ta, -1 phía bạn — dùng cho hướng trượt chân/ngã khi ngả ra sau
  const put = (g, s, ry, dir) => {
    if (!g) return null;
    const w = wlat(0, s);
    g.position.set(w.x, gy(w.x, w.z), w.z);
    g.rotation.order = 'YXZ'; g.rotation.set(0, ry, 0);
    return { g, arms: ['UpperArmL', 'UpperArmR'].map((n) => g.getObjectByName(n)).filter(Boolean), s, ry, dir, slide: 0, fall: 0 };
  };
  const ours = (opts.ours || []).map((g, i) => put(g, OUR_SLOTS[i + 1] * k, faceUs, 1));
  const opps = (opts.opps || []).map((g, i) => put(g, OPP_SLOTS[i] * k, faceThem, -1));

  // ghim Minh vào đầu đội ta, quay mặt về phía bạn
  const anchor = wlat(0, OUR_SLOTS[0] * k);
  const freeze = () => {
    const ps = ctx.player && ctx.player.state;
    if (!ps || ps.health <= 0) return;
    const dx = ps.x - anchor.x, dz = ps.z - anchor.z;
    if (dx * dx + dz * dz > 4e-4 || Math.abs(ps.vx || 0) + Math.abs(ps.vz || 0) > 0.05 || ps.heading !== faceUs) {
      try { ctx.player.teleport(anchor.x, anchor.z, faceUs); } catch (e) { /* ignore */ }
    }
  };
  try { ctx.player.teleport(anchor.x, anchor.z, faceUs); } catch (e) { /* ignore */ }

  // máy quay ngang qua freeCam: nhìn cả hai đội + nơ đỏ giữa dây
  const CAM_LAT = 5.4 * Math.max(k, 0.8);
  const cp0 = wlat(CAM_LAT, 0.7 * k), cl0 = wlat(0, 0.7 * k);
  ctx.freeCam = { p: [cp0.x, rootY + 1.75, cp0.z], l: [cl0.x, rootY + 1.0, cl0.z], keoco: true };

  // phím: capture trước main.js; chỉ ← → ↓ (+ nuốt E khi đang chơi)
  const held = { ArrowLeft: false, ArrowRight: false, ArrowDown: false };
  const onKeyDown = (e) => {
    const c = e.code;
    if (c !== 'ArrowLeft' && c !== 'ArrowRight' && c !== 'ArrowDown') {
      if (c === 'KeyE') { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.repeat || held[c]) return;
    e.preventDefault(); e.stopPropagation();
    held[c] = true;
    const G = H.G;
    if (c === 'ArrowLeft') press(G, 'L');
    else if (c === 'ArrowRight') press(G, 'R');
    else hold(G, 'D', true);
  };
  const onKeyUp = (e) => {
    const c = e.code;
    if (!held[c]) return;
    held[c] = false;
    const G = H.G;
    if (c === 'ArrowDown') hold(G, 'D', false);
  };
  const onBlur = () => {
    held.ArrowLeft = held.ArrowRight = held.ArrowDown = false;
    hold(H.G, 'D', false);
  };
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);

  // trống "dô ta" tự tạo bằng AudioContext (không vay sound addon khác)
  let actx = null;
  const drum = (hi, f2) => {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hi ? 260 : 150, t0);
      o.frequency.exponentialRampToValueAtTime(f2 || (hi ? 120 : 65), t0 + 0.1);
      g.gain.setValueAtTime(0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + 0.17);
    } catch (e) { /* headless / chặn audio */ }
  };
  let fallT = -1, fallSide = null;                 // ngã ngồi bệt khi hết trận
  const fxEvent = (ev) => {
    if (ev.k === 'beat') drum(ev.n % 2 === 0);
    else if (ev.k === 'slip') drum(false, 40);
    else if (ev.k === 'matchEnd') { fallT = 0; fallSide = ev.us ? 'opp' : 'our'; }
  };
  const resetVisuals = () => {
    fallT = -1; fallSide = null;
    knotG.position.z = 0;
    for (const p of ours.concat(opps)) {
      p.slide = 0; p.fall = 0;
      if (!p.g) continue;
      const w = wlat(0, p.s);
      p.g.position.set(w.x, gy(w.x, w.z), w.z);
      p.g.rotation.set(0, p.ry, 0);
    }
  };

  const leanOf = (p, base, slideT, d, tGlob) => {
    // ngả ra sau khi kéo + chân trượt + ngã ngồi bệt khi hết trận (fallDir theo phía)
    const falling = p.fall > 0;
    const target = falling ? -1.25 : base + 0.05 * Math.sin(tGlob * 9 + p.s * 3);
    p.slide += (slideT * p.dir - p.slide) * Math.min(1, 6 * d);
    p.g.rotation.x += (target - p.g.rotation.x) * Math.min(1, 8 * d);
    for (const a of p.arms) { a.rotation.x = falling ? -0.4 : -1.45; a.rotation.z = 0; }     // hands on the rope
    const w = wlat(0, p.s + p.slide + H.G.x * -0.5 * k);
    p.g.position.x += (w.x - p.g.position.x) * Math.min(1, 8 * d);
    p.g.position.z += (w.z - p.g.position.z) * Math.min(1, 8 * d);
    const sink = falling ? -0.45 : 0;
    p.g.position.y += (gy(w.x, w.z) + sink - p.g.position.y) * Math.min(1, 5 * d);
  };

  const visuals = (G, d) => {
    knotG.position.z = -G.x * 1.15 * k;   // towards the side that is winning
    const tG = performance.now() / 1000;
    const pulling = G.phase === 'pull' && G.stun <= 0;
    const ourStun = G.stun > 0;
    // ta ngả ra sau = rotation.x âm (ngửa về -s); bạn ngả về +s = dương
    const beat = pulling ? 0.1 * Math.max(0, 1 - (G.t - G.beatT + G.tempo) / 0.25) : 0;      // everybody heaves on the drum
    const ourLean = ourStun ? 0.25 : pulling ? -(0.24 + 0.22 * clamp(G.combo / 6, 0, 1)) - beat : 0;
    const oppLean = G.shout.on ? -0.55 : pulling ? -0.26 - beat : -0.06;
    const ourFall = fallT >= 0 && fallSide === 'our';
    const oppFall = fallT >= 0 && fallSide === 'opp';
    for (const p of ours) {
      if (!p.g) continue;
      p.fall = ourFall ? 1 : 0;
      leanOf(p, ourLean, (ourStun ? 0.35 : 0) + (ourFall ? 0.5 : 0), d, tG);
    }
    for (const p of opps) {
      if (!p.g) continue;
      p.fall = oppFall ? 1 : 0;
      leanOf(p, oppLean, oppFall ? 0.4 : 0, d, tG);
    }
    // Minh (người chơi) cũng ngả theo — chỉ xoay rotation.x, game tự giữ heading
    const pg = ctx.player && ctx.player.group;
    if (pg) {
      const tl = G.phase === 'matchEnd' ? (fallSide === 'our' ? -1.2 : 0)
        : ourLean;
      pg.rotation.order = 'YXZ';
      if (!pg.userData.kcArms) pg.userData.kcArms = ['UpperArmL', 'UpperArmR'].map((n) => pg.getObjectByName(n)).filter(Boolean);
      for (const a of pg.userData.kcArms) { a.rotation.x = -1.45; a.rotation.z = 0; }
      pg.rotation.x += (tl - pg.rotation.x) * Math.min(1, 8 * d);
    }
    elScore.textContent = 'Hiệp ' + G.round + ' · Ta ' + G.myW + ' — ' + G.opW + ' Công an';
    elInstr.style.display = G.phase === 'matchEnd' ? 'none' : 'block';
    // the key to press grows until the drum; green = now
    const left = G.beatT - G.t, sinceB = G.tempo - left, lateOk = G.beatN > 0 && G.hitN !== G.beatN && sinceB < G.winW * 0.7;
    const now = lateOk ? (G.want === 'L' ? 'R' : 'L') : G.want, hot = pulling && (lateOk || (left < G.winW && G.hitN !== G.beatN + 1));
    for (const n of ['L', 'R']) {
      const on = pulling && n === now && !G.shout.on, c = caps[n].style;
      c.transform = 'scale(' + (on ? (hot ? 1.22 : 1.02) : 0.86) + ')'; c.opacity = on ? 1 : 0.4;
      c.background = on && hot ? '#1fae54' : '#1c2646'; c.borderColor = on && hot ? '#d6ffe4' : '#8fa0c8';
    }
    caps.D.style.opacity = G.shout.on ? 1 : 0.25; caps.D.style.background = G.shout.on ? (G.dn ? '#1fae54' : '#d8283f') : '#1c2646'; caps.D.style.transform = 'scale(' + (G.shout.on ? 1.22 : 0.86) + ')';
  };

  const addon = {
    id: 'keoco',
    frame(dtIn) {
      const d = (typeof dtIn === 'number' && dtIn > 0) ? Math.min(dtIn, 1) : 0.016;
      const G = H.G;
      const ps = ctx.player && ctx.player.state;
      const dead = !ps || ps.health <= 0, evs = [];
      if (!dead && G.phase !== 'matchEnd') {
        let rem = d;
        while (rem > 1e-6) { const h = Math.min(rem, 1 / 60); evs.push(...drainEvents(G)); stepGame(G, h); evs.push(...drainEvents(G)); rem -= h; }
      }
      freeze();
      evs.push(...drainEvents(G));
      for (const ev of evs) {
        fxEvent(ev);
        if (!dead && opts.onEvent) opts.onEvent(ev, G);
      }
      visuals(G, d);
    },
  };
  ctx.addons.push(addon);

  const handle = {
    get G() { return H.G; },
    addon, root,
    replay() {
      H.G = replayGame(H.G);
      resetVisuals();
      return H.G;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      const i = ctx.addons.indexOf(addon);
      if (i >= 0) ctx.addons.splice(i, 1);
      if (ctx.freeCam && ctx.freeCam.keoco) ctx.freeCam = null;
      if (root.parent) root.parent.remove(root);
      try { elInstr.remove(); elScore.remove(); } catch (e) { /* ignore */ }
      try { if (actx) actx.close(); } catch (e) { /* ignore */ }
      for (const o of disposables) {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); }
      }
      try { ctx.player.camera.snap = true; } catch (e) { /* ignore */ }
    },
  };
  return handle;
}

// ====================== GLUE STORY — type ch1_keoco ======================
// Minh gặp anh Phong lần đầu tại trạm Hàng Da: xe đỗ đè vạch trắng,
// thắng kéo co 4v4 thì được tha xe (thua => đấu lại, không fail nhiệm vụ).
function kcPerson(K, shirt, who) {
  return (K.realPerson && K.realPerson(shirt, who)) || new K.THREE.Group();
}
function kcAt(st, lat, s) {
  return { x: st.ox + st.ux * s + st.uz * lat, z: st.oz + st.uz * s - st.ux * lat };
}
const KC_OURS = [
  { shirt: 0xffb84d, who: 'Béo' },
  { shirt: 0x7fd8ff, who: 'Còi' },
  { shirt: 0x3f6fb0, who: 'Chú bảo vệ' },
];

function kcGetOff(st, K) {
  const pl = K.ctx && K.ctx.player, ps = pl && pl.state;
  if (!ps) return;
  const v = !ps.onFoot && ps.vehicle;
  if (v && pl.detachVehicle) {
    pl.detachVehicle();
    if (v.group && v.state) {
      const b = kcAt(st, -1.3, -(4.3 * st.kk + 1.8));   // dựng xe ra sau đội mình
      v.state.x = b.x; v.state.z = b.z; v.state.heading = Math.atan2(st.ux, st.uz);
      v.group.position.x = b.x; v.group.position.z = b.z;
      v.group.rotation.y = v.state.heading;
    }
  }
}

function initKeoco(st, def, spot, K) {
  st.phase = 'kc'; st.talking = false; st.over = false; st.kc = null;
  // tìm dải trống gần điểm hẹn: bán kính to trước, không đứng giữa làn xe
  let pt = null, rad = 2.2;
  for (const r of [3.4, 2.8, 2.2]) {
    for (const md of [30, 70]) {
      try { pt = K.clearSpot(spot.x, spot.z, r, md); } catch (e) { pt = null; }
      if (pt) { rad = r; break; }
    }
    if (pt) break;
  }
  if (!pt) pt = { x: spot.x, z: spot.z, fx: 1, fz: 0 };
  st.ox = pt.x; st.oz = pt.z; st.ux = pt.fx || 1; st.uz = pt.fz || 0;
  st.kk = clamp((rad + 1.1) / 4.3, 0.55, 1);            // sân co khi chỗ hẹp
  kcGetOff(st, K);
  // người: 3 đội mình (Minh là người chơi) + 4 công an, anh Phong đứng đầu
  const ours = [];
  for (let i = 0; i < KC_OURS.length; i++) {
    const a = kcAt(st, 0, OUR_SLOTS[i + 1] * st.kk);
    const g = K.addProp(kcPerson(K, KC_OURS[i].shirt, KC_OURS[i].who), a.x, a.z);
    if (g && g.rotation) g.rotation.y = Math.atan2(st.ux, st.uz);
    ours.push(g);
  }
  const opps = [];
  for (let i = 0; i < 4; i++) {
    const a = kcAt(st, 0, OPP_SLOTS[i] * st.kk);
    const g = K.addProp(kcPerson(K, K.KIT.copCloth, i === 0 ? 'anh Phong' : ''), a.x, a.z);
    if (g && g.rotation) g.rotation.y = Math.atan2(-st.ux, -st.uz);
    opps.push(g);
  }
  const G = newGame((Math.random() * 1e9) | 0);
  st.kc = { G, handle: null, winT: 0, done: false };
  if (K.ctx && K.ctx.scene && typeof document !== 'undefined') {
    st.kc.handle = mount(K, {
      O: { x: st.ox, z: st.oz }, u: { x: st.ux, z: st.uz }, G,
      ours, opps, scale: st.kk,
      onEvent: (ev, g) => kcEvent(st, def, K, ev, g),
    });
    st.kc.G = st.kc.handle.G;
  }
  K.setBeacon([]);
  K.toast('Kéo co! Bấm ← → theo nhịp trống.', 'Tug of war! Tap the arrow keys on the drum beat.', '#ffd166');
}

function kcEvent(st, def, K, ev, G) {
  const kc = st.kc;
  if (!kc) return;
  if (ev.k === 'shout') {
    // chữ to che hình là trò chủ game ghét: cue vừa phải, dòng dưới vẫn nhắc lại
    try { K.cue('HÒ DÔ!', 'HOLD ↓', '#ff4d6d', 1.0, 0.7); } catch (e) { /* ignore */ }
  } else if (ev.k === 'roundEnd') {
    if (ev.by === 'us') K.toast('Hiệp ' + G.round + ': TA THẮNG! ' + ev.myW + '–' + ev.opW, 'Round won! ' + ev.myW + '-' + ev.opW, '#8aff6a');
    else K.toast('Hiệp ' + G.round + ': thua ' + ev.myW + '–' + ev.opW + '.', 'Round lost.', '#ff4d6d');
  } else if (ev.k === 'matchEnd') {
    if (ev.us) {
      kc.winT = 2.2;                                    // cho công an ngã ngồi bệt rồi mới thắng
    } else {
      K.toast('Thua rồi! Đấu lại từ đầu.', 'You lost the match. Rematch from the start.', '#ff4d6d');
      const ng = kc.handle ? kc.handle.replay() : replayGame(G);
      if (ng) kc.G = ng;
    }
  }
}

function tickKeoco(h, st, def, K) {
  const kc = st.kc;
  if (!kc) return;
  const G = kc.G;
  if (kc.winT > 0) {
    kc.winT -= h;
    if (kc.winT <= 0 && !kc.done) { kc.done = true; K.succeed('keoco'); return; }
  }
  if (!kc.handle) {                                     // headless (node smoke): tự chạy lõi
    let rem = h;
    while (rem > 1e-6) { const s = Math.min(rem, 1 / 30); stepGame(G, s); rem -= s; }
    for (const ev of drainEvents(G)) kcEvent(st, def, K, ev, G);
  }
}

function hudKeoco(st, def) {
  const kc = st && st.kc;
  if (!kc) return {};
  const G = kc.G;
  return {
    prog: 'Hiệp ' + G.round + ' · Thắng ' + G.myW + '/2 hiệp',
    bar: clamp((G.x + 1.6) / 3.2, 0.02, 0.98),
  };
}

function endKeoco(st, def, K) {
  const kc = st.kc;
  st.kc = null;
  if (kc && kc.handle) { try { kc.handle.dispose(); } catch (e) { /* ignore */ } }
}

export const TYPES = {
  ch1_keoco: { init: initKeoco, tick: tickKeoco, hud: hudKeoco, key: () => false, end: endKeoco },
};