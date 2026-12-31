// src/addons/tro_cuopghe.js — minigame "CƯỚP GHẾ XEM BÓNG" cho nhiệm vụ ch2m7.
// Nhạc bật: mọi người chạy quanh vòng ghế nhựa đỏ; nhạc tắt: lao vào ghế trống,
// bấm Space là ngồi. Mỗi vòng bớt 1 ghế — ai đứng là ra khỏi sân. Vòng cuối:
// Minh đối đầu cụ già, 1 ghế duy nhất.
// PHẦN THUẦN: newGame / startRound / stepGame / press / release / drainEvents
//   — không phụ thuộc THREE hay DOM, test trực tiếp bằng node (data-URL) được.
// MOUNT (phần trình duyệt): dựng vòng ghế, người (K.realPerson), máy quay cao,
//   listener phím capture, nhạc WebAudio tự tạo (tắt theo nút âm lượng),
//   freeCam; dispose() trả nguyên phím/camera/dáng nhân vật.
// Quy ước CHUNG_TRO: không vay tên/hình/sound game khác, ≤25 draw call thêm,
//   không tạo object mới mỗi frame, people dùng K.realPerson.
//
// Toạ độ cục bộ: tâm vòng ghế là O; (lat, s) mét toạ độ vòng, y = độ cao.
// Người chạy theo cực (ang, rad): lat = rad·sin(ang), s = rad·cos(ang).

// ------------------------------------------------------------------ lõi thuần
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// 4 vòng: 5 người 4 ghế → 4/3 → 3/2 → Minh vs cụ già, 1 ghế.
// react = độ trễ phản ứng khi nhạc tắt (giây); cụ già (index 0) nhanh nhất.
export const ROUNDS = [
  { p: 5, c: 4, react: [0.5, 0.8], cuReact: 0.45, dash: 3.0, cuDash: 3.4, run: 2.3 },
  { p: 4, c: 3, react: [0.35, 0.55], cuReact: 0.3, dash: 3.6, cuDash: 4.0, run: 2.5 },
  { p: 3, c: 2, react: [0.25, 0.4], cuReact: 0.2, dash: 4.2, cuDash: 4.6, run: 2.7 },
  { p: 2, c: 1, react: [0.28, 0.28], cuReact: 0.28, dash: 4.4, cuDash: 4.4, run: 2.9 },
];

export const RING_R = 3.0;          // bán kính vòng chạy / vòng ghế
export const MIN_R = RING_R - 1.5, MAX_R = RING_R + 1.5;
export const M_VMAX = 4.3;          // tốc độ chạy tiếp tuyến của Minh (m/s)
export const M_VR = 2.2;            // tốc độ radial (vào/ra)
export const M_ACC = 10, M_RACC = 12;
export const SIT_REACH = 1.3;       // cách ghế ≤ 1.3 m + Space = ngồi phịch
export const PUSH_REACH = 1.6;      // vào sát ghế khi nhạc CHƯA tắt → bị la
export const OUT_SPD = 1.7;         // người bị loại đi ra khỏi sân (m/s)
export const OUT_T = 2.2;           // thời gian pha "ra sân"
// danh sách đối thủ theo thứ tự vòng — index 0 luôn là Cụ già (nhanh nhất hội)
export const NPC_ROSTER = [
  { who: 'Cụ già', shirt: 0x8a7a5c },
  { who: 'Anh shipper', shirt: 0x2fa866 },
  { who: 'Anh khách', shirt: 0x3a4454 },
  { who: 'Thợ bánh', shirt: 0xf4f1ea },
];

export function newGame(seed, round) {
  const G = {
    seed: seed | 0, rnd: mulberry32(seed | 0), replays: 0,
    round: round | 0, phase: 'run', t: 0,
    musicT: 0, musicDur: 0, fakes: [], fakeI: 0,
    chairs: [], players: [], outList: [],
    cuT: 0, cuN: 0, pushCd: 0, sitT: 0, outT: 0,
    upH: false, dnH: false, lfH: false, rtH: false, spaceQ: false,
    evq: [], over: false, won: false,
  };
  startRound(G);
  return G;
}

function emit(G, ev) { G.evq.push(ev); }
export function drainEvents(G) { const q = G.evq; G.evq = []; return q; }

function pPos(p) { return { lat: p.rad * Math.sin(p.ang), s: p.rad * Math.cos(p.ang) }; }

// dựng lại vòng hiện tại từ seed (startRound gọi khi newGame + khi qua vòng)
export function startRound(G) {
  const R = ROUNDS[clamp(G.round, 0, ROUNDS.length - 1)];
  G.phase = 'run'; G.t = 0;
  G.musicDur = 4 + G.rnd() * 5;                 // nhạc bật 4–9 giây, ngẫu nhiên
  G.musicT = G.musicDur;
  G.fakes = [];
  const nf = G.rnd() < 0.5 ? 1 : 2;             // giật cục giả vờ tắt 1–2 lần
  for (let k = 0; k < nf; k++) G.fakes.push(G.musicDur * (0.3 + G.rnd() * 0.5));
  G.fakes.sort((a, b) => a - b); G.fakeI = 0;
  // ghế đặt đều trên vòng, lệch góc ngẫu nhiên
  G.chairs = [];
  const off = G.rnd() * Math.PI * 2;
  for (let k = 0; k < R.c; k++) {
    const a = off + (k * Math.PI * 2) / R.c;
    G.chairs.push({ ang: a, lat: RING_R * Math.sin(a), s: RING_R * Math.cos(a), sitter: -1, claim: -1 });
  }
  // người đứng đều quanh vòng; Minh bắt đầu phía xa máy quay (ang ≈ π)
  G.players = [];
  const moff = Math.PI + (G.rnd() * 2 - 1) * 0.5;
  G.players.push({ i: 0, minh: true, ang: moff, rad: RING_R, va: 0, vr: 0, stun: 0, state: 'run', chair: -1, target: -1, reactT: 0, dir: 1, spd: 0 });
  for (let k = 0; k < R.p - 1; k++) {
    const a = moff + ((k + 1) * Math.PI * 2) / R.p + (G.rnd() * 2 - 1) * 0.3;
    const cu = k === 0;
    G.players.push({
      i: k + 1, ang: a, rad: RING_R, va: 0, vr: 0, stun: 0, state: 'run',
      chair: -1, target: -1,
      reactT: cu ? R.cuReact : R.react[0] + G.rnd() * (R.react[1] - R.react[0]),
      dir: G.rnd() < 0.5 ? 1 : -1,
      spd: cu ? R.cuDash : R.dash + G.rnd() * 0.4,
      cu,
    });
  }
  G.outList = [];
  G.cuT = 2 + G.rnd() * 3; G.cuN = 0; G.pushCd = 0; G.sitT = 0; G.outT = 0;
  G.spaceQ = false;
  emit(G, { t: 'round', round: G.round });
}

// điều khiển Minh: ↑↓ chạy tiếp tuyến, →← dzồng ra/vào; stun thì mất input
function stepMinh(G, p, dt) {
  if (p.state !== 'run') { p.va = 0; p.vr = 0; return; }
  const tang = (G.upH ? 1 : 0) - (G.dnH ? 1 : 0);
  const radl = (G.rtH ? 1 : 0) - (G.lfH ? 1 : 0);
  if (p.stun > 0) {
    p.stun -= dt;
    p.va *= Math.max(0, 1 - 4 * dt);
  } else {
    p.va += tang * M_ACC * dt;
    if (!tang) p.va *= Math.max(0, 1 - 8 * dt);
    p.va = clamp(p.va, -M_VMAX, M_VMAX);
    p.vr += radl * M_RACC * dt;
    if (!radl) p.vr *= Math.max(0, 1 - 10 * dt);
    p.vr = clamp(p.vr, -M_VR, M_VR);
  }
  p.ang += (p.va / Math.max(p.rad, 0.6)) * dt;
  p.rad = clamp(p.rad + p.vr * dt, MIN_R, MAX_R);
}

// ghế trống gần nhất trong bán kính reach (sitter < 0), không thì -1
function nearestFreeChair(G, pos, reach, onlyUnclaimed) {
  let best = -1, bd = reach;
  for (let k = 0; k < G.chairs.length; k++) {
    const c = G.chairs[k];
    if (c.sitter >= 0) continue;
    if (onlyUnclaimed && c.claim >= 0) continue;
    const d = Math.hypot(c.lat - pos.lat, c.s - pos.s);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

function resolveRound(G) {
  const m = G.players[0];
  const out = [];
  for (let i = 1; i < G.players.length; i++) {
    if (G.players[i].state !== 'seated') out.push(i);
  }
  G.outList = out;
  G.phase = 'out'; G.outT = OUT_T;
  if (m.state === 'seated') {
    if (G.round >= ROUNDS.length - 1) {
      emit(G, { t: 'win', out });
      G.over = true; G.won = true;
    } else {
      emit(G, { t: 'roundWin', round: G.round, out });
    }
  } else {
    emit(G, { t: 'roundLose', round: G.round });
    G.over = true;                    // story gọi replay() ngay — đúng vòng đó
  }
}

export function stepGame(G, dt) {
  if (G.over) return;
  G.t += dt;
  if (G.phase === 'run') {
    G.musicT -= dt;
    G.pushCd = Math.max(0, G.pushCd - dt);
    while (G.fakeI < G.fakes.length && G.musicT <= G.musicDur - G.fakes[G.fakeI]) {
      G.fakeI++; emit(G, { t: 'fake' });
    }
    const m = G.players[0];
    stepMinh(G, m, dt);
    // Space lúc nhạc chưa tắt mà vào sát ghế → bà Tư la + bị đẩy lùi ra
    if (G.spaceQ) {
      G.spaceQ = false;
      if (G.pushCd <= 0 && m.state === 'run') {
        const near = nearestFreeChair(G, pPos(m), PUSH_REACH, false);
        if (near >= 0) {
          emit(G, { t: 'push' });
          m.rad = Math.min(MAX_R, m.rad + 1.0);
          m.va = 0; m.vr = 0.8; m.stun = 0.55;
          G.pushCd = 1.2;
        }
      }
    }
    // NPC chạy quanh vòng theo hướng riêng, rad dao động nhẹ cho đỡ cứng
    for (let i = 1; i < G.players.length; i++) {
      const p = G.players[i];
      p.ang += (p.dir * ROUNDS[clamp(G.round, 0, 3)].run / p.rad) * dt;
      p.rad = RING_R + 0.25 * Math.sin(G.t * 1.3 + i * 2.1);
    }
    // cụ già đứng lom khom thì luôn có câu than mỏi chân (tối đa 2 lần/vòng)
    G.cuT -= dt;
    if (G.cuT <= 0) {
      if (G.cuN < 2) { G.cuN++; emit(G, { t: 'cuTalk' }); }
      G.cuT = 4 + G.rnd() * 4;
    }
    if (G.musicT <= 0) { G.phase = 'sit'; G.sitT = 0; emit(G, { t: 'musicOff' }); }
  } else if (G.phase === 'sit') {
    G.sitT += dt;
    const m = G.players[0];
    stepMinh(G, m, dt);
    if (G.spaceQ) {
      G.spaceQ = false;
      if (m.state === 'run') {
        const near = nearestFreeChair(G, pPos(m), SIT_REACH, false);
        if (near >= 0) {
          G.chairs[near].sitter = 0;
          m.chair = near; m.state = 'seated'; m.va = m.vr = 0;
          emit(G, { t: 'sit', who: 0 });
        }
      }
    }
    for (let i = 1; i < G.players.length; i++) {
      const p = G.players[i];
      if (p.state === 'seated' || p.state === 'slipped' || p.state === 'stood') continue;
      if (p.state === 'run') {
        p.reactT -= dt;
        if (p.reactT > 0) continue;
        // nhạc tắt: chọn ghế trống gần nhất chưa bị ai chiếm (fallback: ghế
        // đang bị chiếm — tới sau thì trượt ngã ngồi bệt, cho buồn cười)
        const pp = pPos(p);
        let best = -1, bd = 1e9, alt = -1, ad = 1e9;
        for (let k = 0; k < G.chairs.length; k++) {
          const c = G.chairs[k];
          if (c.sitter >= 0) continue;
          const d = Math.hypot(c.lat - pp.lat, c.s - pp.s);
          if (c.claim < 0) { if (d < bd) { bd = d; best = k; } }
          else if (d < ad) { ad = d; alt = k; }
        }
        const pick = best >= 0 ? best : alt;
        if (pick < 0) { p.state = 'stood'; p.target = -1; }
        else {
          p.target = pick;
          if (G.chairs[pick].claim < 0) G.chairs[pick].claim = p.i;
          p.state = 'dash';
        }
        continue;
      }
      if (p.state === 'dash') {
        const c = G.chairs[p.target];
        const pp = pPos(p);
        const dx = c.lat - pp.lat, ds = c.s - pp.s;
        const dist = Math.hypot(dx, ds);
        if (dist < 0.25) {
          if (c.sitter < 0) {
            c.sitter = p.i; p.chair = p.target; p.state = 'seated';
            emit(G, { t: 'sit', who: p.i });
          } else {
            p.state = 'slipped';              // tới sau: trượt, ngồi bệt xuống đất
            emit(G, { t: 'slip', who: p.i });
          }
        } else {
          const k = (p.spd * dt) / dist;
          const nl = pp.lat + dx * k, ns = pp.s + ds * k;
          p.rad = clamp(Math.hypot(nl, ns), MIN_R, MAX_R);
          p.ang = Math.atan2(nl, ns);
        }
      }
    }
    // hết ghế hoặc hết người cần xử lý → phân định ai đứng
    let seated = 0;
    for (const c of G.chairs) if (c.sitter >= 0) seated++;
    let allDone = true;
    for (let i = 1; i < G.players.length; i++) {
      const s2 = G.players[i].state;
      if (s2 !== 'seated' && s2 !== 'slipped' && s2 !== 'stood') { allDone = false; break; }
    }
    if ((allDone && (seated >= G.chairs.length || G.sitT > 4.5)) || G.sitT > 6) resolveRound(G);
  } else if (G.phase === 'out') {
    // người bị loại vừa đi vừa lắc đầu ra khỏi sân (core đẩy rad ra; slip thì
    // vẫn ngồi bệt tại chỗ cho buồn cười)
    G.outT -= dt;
    for (const i of G.outList) {
      const p = G.players[i];
      if (p.state === 'stood') p.rad = Math.min(MAX_R + 4, p.rad + OUT_SPD * dt);
    }
    if (G.outT <= 0) { G.round++; startRound(G); }
  }
}

export function press(G, code) {
  if (code === 'ArrowUp') G.upH = true;
  else if (code === 'ArrowDown') G.dnH = true;
  else if (code === 'ArrowLeft') G.lfH = true;
  else if (code === 'ArrowRight') G.rtH = true;
  else if (code === 'Space') G.spaceQ = true;
}
export function release(G, code) {
  if (code === 'ArrowUp') G.upH = false;
  else if (code === 'ArrowDown') G.dnH = false;
  else if (code === 'ArrowLeft') G.lfH = false;
  else if (code === 'ArrowRight') G.rtH = false;
}

// thua: chơi lại ĐÚNG vòng đó (seed mới, số vòng giữ nguyên)
export function replayGame(G) {
  G.replays++;
  return newGame((G.seed + 1013 * G.replays) | 0, G.round);
}

// ------------------------------------------------------------- mount trình duyệt
export const INSTR = {
  vi: '↑ ↓ chạy quanh vòng · → ra ← vào · Space ngồi khi nhạc tắt',
  en: 'Up/Down run the ring · Right out, Left in · Space to sit when music stops',
};
const SEAT_TOP = 0.45;      // mặt ngồi ghế nhựa (m)
const SIT_DROP = 0.83;      // pose 'sit' hạ gốc người xuống 0.83 m so với mặt ngồi
const BEO_LAT = 5.1, BEO_S = -1.4;   // góc trà đá: Béo đứng hóng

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

  const dl = new T.DirectionalLight(0xfff1d6, 0.85);
  dl.position.set(4, 9, 5); root.add(dl);
  const hl = new T.HemisphereLight(0xcfe4ff, 0x77683f, 0.5); root.add(hl);

  // overlay DOM: trạng thái nhạc + chỉ dẫn phím (không tốn draw call)
  const domSt = 'position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;' +
    'font:700 20px system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px #000,0 0 2px #000;' +
    'background:rgba(8,10,20,.62);border:1px solid rgba(255,255,255,.25);border-radius:10px;' +
    'padding:8px 18px;z-index:46;white-space:nowrap;display:none;';
  const elTop = document.createElement('div');
  elTop.style.cssText = domSt + 'top:10px;';
  const elInstr = document.createElement('div');
  elInstr.style.cssText = domSt + 'bottom:16px;';
  elInstr.textContent = INSTR.vi;
  document.body.appendChild(elTop);
  document.body.appendChild(elInstr);

  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  // vạch vòng chạy (vòng phấn kẻ trên vỉa hè)
  const ring = new T.Mesh(track(new T.TorusGeometry(RING_R, 0.035, 6, 48)), track(lam(0x9aa0ab)));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; root.add(ring);

  // ghế nhựa đỏ: mặt + lưng + chân trụ = 3 mesh/ghế × 4 ghế = 12 draw
  const redM = track(lam(0xd23b2f)), redD = track(lam(0xa82c22));
  const seatG = track(new T.BoxGeometry(0.46, 0.06, 0.44));
  const backG = track(new T.BoxGeometry(0.46, 0.44, 0.05));
  const legG = track(new T.CylinderGeometry(0.05, 0.17, 0.42, 8));
  const chairGs = [];
  for (let k = 0; k < 4; k++) {
    const cg = new T.Group(); root.add(cg);
    const seat = new T.Mesh(seatG, redM); seat.position.set(0, 0.42, 0); cg.add(seat);
    const back = new T.Mesh(backG, redM); back.position.set(0, 0.68, -0.2); back.rotation.x = -0.12; cg.add(back);
    const leg = new T.Mesh(legG, redD); leg.position.set(0, 0.21, 0); cg.add(leg);
    cg.visible = false;
    chairGs.push(cg);
  }

  // bộ trà đá của Béo: mặt bàn + chân + 2 cốc (4 draw)
  const tblM = track(lam(0x8a6236));
  const tbl = new T.Group(); root.add(tbl);
  tbl.position.set(BEO_LAT - 0.8, 0, BEO_S);
  {
    const top = new T.Mesh(track(new T.BoxGeometry(0.6, 0.05, 0.95)), tblM);
    top.position.y = 0.62; tbl.add(top);
    const leg = new T.Mesh(track(new T.CylinderGeometry(0.05, 0.07, 0.6, 8)), tblM);
    leg.position.y = 0.31; tbl.add(leg);
    const gl = track(lam(0xd8ecd0));
    for (const gz of [-0.22, 0.2]) {
      const c = new T.Mesh(track(new T.CylinderGeometry(0.035, 0.03, 0.1, 8)), gl);
      c.position.set(0.08, 0.7, gz); tbl.add(c);
    }
  }

  // người: group của story tạo bằng K.realPerson — mount chỉ định vị + pose,
  // KHÔNG dispose ở đây (story dropProp khi nhiệm vụ kết thúc)
  const npcs = (opts.npcs || []).filter(Boolean);
  const beo = opts.beo || null;
  const nHome = npcs.map((g) => ({ x: g.position.x, y: g.position.y, z: g.position.z, ry: g.rotation.y }));
  const beoHome = beo ? { x: beo.position.x, y: beo.position.y, z: beo.position.z, ry: beo.rotation.y } : null;
  const charOf = (g) => {
    const c0 = g && g.children && g.children[0];
    return (c0 && c0.userData && c0.userData.char) || null;
  };

  // máy quay: cao phía ngoài (8.6 m, cao 6.8 m) nhìn trọn vòng, không nhà che
  const CAM_LAT = 8.6;
  const cp0 = wlat(CAM_LAT, 0), cl0 = wlat(0, 0);
  ctx.freeCam = {
    p: [cp0.x, rootY + 6.8, cp0.z], l: [cl0.x, rootY + 0.9, cl0.z], cuopghe: true,
  };

  // phím: capture trước main.js, chỉ Arrow/Space; trong lúc chơi nuốt KeyE
  const CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  const held = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, Space: false };
  const onKeyDown = (e) => {
    const c = e.code;
    if (CODES.indexOf(c) < 0) {
      if (c === 'KeyE' && !H.G.over) { e.preventDefault(); e.stopPropagation(); }
      if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e2) { /* ignore */ } }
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
    for (const c of CODES) held[c] = false;
    const G = H.G; G.upH = G.dnH = G.lfH = G.rtH = false; G.spaceQ = false;
  };
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);

  // nhạc vui tự tạo (WebAudio) — tắt theo nút âm lượng của game
  let actx = null, musOn = false, noteT = 0, noteI = 0;
  const MELO = [523, 659, 784, 659, 880, 784, 659, 587, 523, 659, 784, 1047, 880, 784, 659, 587];
  const BASS = [131, 165, 196, 165];
  const STEP = 60 / 132 / 2;                       // nốt móc đơn, 132 BPM
  const isMuted = () => {
    try { return !!(ctx.state && ctx.state.muted) || !!(ctx.audio && ctx.audio.muted); } catch (e) { return false; }
  };
  const ensureActx = () => {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  const tone = (f0, f1, dur, vol, type, at) => {
    try {
      const a = ensureActx();
      const t0 = Math.max(at || a.currentTime, a.currentTime);
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(isMuted() ? 0.0001 : vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(a.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* headless / chặn audio: bỏ qua */ }
  };
  const thup = () => tone(190, 55, 0.16, 0.28, 'sine');
  const scheduleMusic = () => {
    if (!musOn || !actx) return;
    try {
      const now = actx.currentTime;
      if (noteT < now) noteT = now + 0.05;
      while (noteT < now + 0.3) {
        const f = MELO[noteI % MELO.length];
        tone(f, f, STEP * 0.9, 0.1, 'triangle', noteT);
        if (noteI % 4 === 0) {
          const b = BASS[(noteI >> 2) % BASS.length];
          tone(b, b, STEP * 1.6, 0.09, 'sine', noteT);
        }
        noteI++; noteT += STEP;
      }
    } catch (e) { /* ignore */ }
  };

  // ---- pose: override setPose để thắng cast.tick (cast chỉ ép pose khi đứng gần)
  const vis = npcs.map(() => ({ ov: false, orig: null, want: '', applied: '' }));
  let pcOrig = null, pcOv = false, pcWant = 'stand';
  const pchar = () => ctx.player && ctx.player.pchar;
  const pcForced = function (p, f) { return pcOrig ? pcOrig.call(this, pcWant, f) : p; };
  const ensurePC = () => {
    const pc = pchar();
    if (pc && pc.setPose && !pcOv) { pcOrig = pc.setPose; pcOv = true; pc.setPose = pcForced; }
  };
  const applySitNpc = (i, onGround) => {
    const g = npcs[i]; if (!g) return;
    const ch = charOf(g);
    const v = vis[i];
    if (ch && ch.setPose && !v.ov) {
      v.orig = ch.setPose; v.ov = true;
      ch.setPose = function (p, f) { return v.orig ? v.orig.call(this, v.want, f) : p; };
    }
    v.want = 'sit';
    if (v.applied !== 'sit') {
      const sy = (ch && ch.group && ch.group.scale) ? ch.group.scale.y : 1;
      g.position.y = gy(g.position.x, g.position.z) + (onGround ? 0.06 : SEAT_TOP) - SIT_DROP * sy;
      v.applied = 'sit';
    }
  };
  const restoreNpc = (i) => {
    const g = npcs[i]; if (!g) return;
    const ch = charOf(g);
    const v = vis[i];
    if (ch && v.ov) { ch.setPose = v.orig; v.ov = false; }
    v.want = ''; v.applied = '';
  };
  // Béo: đi lại ở góc trà đá, thắng thì ra ngồi ghế của Minh
  let beoOv = null, beoSeated = false;
  const setBeoWant = (w) => {
    const ch = charOf(beo);
    if (beo && ch && ch.setPose && !beoOv) {
      beoOv = { orig: ch.setPose, want: w || 'walk' };
      ch.setPose = function (p, f) { return beoOv.orig.call(this, beoOv.want, f); };
    } else if (beoOv) beoOv.want = w;
  };
  const applyBeoSit = () => {
    setBeoWant('sit');
    const ch = charOf(beo);
    const sy = (ch && ch.group && ch.group.scale) ? ch.group.scale.y : 1;
    beo.position.y = gy(beo.position.x, beo.position.z) + SEAT_TOP - SIT_DROP * sy;
  };

  // cảnh thắng: Minh đứng dậy nhường ghế, Béo đi tới ngồi phịch
  const win = { on: false, t: 0, chair: -1 };
  const winScene = () => {
    const G = H.G;
    const p0 = G.players && G.players[0];
    win.on = true; win.t = 0; beoSeated = false;
    win.chair = (p0 && p0.chair >= 0) ? p0.chair : 0;
    const pc = pchar();
    if (pc && pcOv) { pc.setPose = pcOrig; pcOv = false; }
    if (pc && pc.group) pc.group.position.y = 0;
    pcWant = 'stand';
    if (beo) { beoSeated = false; setBeoWant('walk'); }
  };

  // đặt lại visuals khi vào vòng mới (sự kiện 'round' hoặc replay)
  const resetVisuals = () => {
    const G = H.G;
    const R = ROUNDS[clamp(G.round, 0, 3)];
    fakeFlash = 0; musOn = true; noteI = 0; noteT = 0;
    win.on = false; win.t = 0; beoSeated = false;
    for (let k = 0; k < 4; k++) {
      const cg = chairGs[k], c = G.chairs[k];
      cg.visible = !!c && k < R.c;
      if (c) { cg.position.set(c.lat, 0, c.s); cg.rotation.set(0, c.ang + Math.PI, 0); }
    }
    for (let i = 0; i < npcs.length; i++) {
      restoreNpc(i);
      const g = npcs[i];
      g.visible = i < R.p - 1;
      if (!g.visible) continue;
      g.rotation.order = 'YXZ';
      g.rotation.x = (i === 0) ? 0.16 : 0;   // cụ già đứng lom khom
    }
    if (beo && beoHome) {
      beo.position.set(beoHome.x, beoHome.y, beoHome.z);
      beo.rotation.set(0, beoHome.ry, 0);
    }
    elTop.style.display = 'block';
  };

  let fakeFlash = 0;

  const fxEvent = (ev) => {
    if (ev.t === 'round') { resetVisuals(); return; }
    if (ev.t === 'fake') { fakeFlash = 0.9; tone(330, 140, 0.18, 0.12, 'sawtooth'); }
    else if (ev.t === 'musicOff') { musOn = false; tone(620, 90, 0.3, 0.16, 'sawtooth'); }
    else if (ev.t === 'sit') thup();
    else if (ev.t === 'push') tone(120, 70, 0.22, 0.22, 'square');
    else if (ev.t === 'slip') tone(240, 60, 0.25, 0.16, 'sine');
    else if (ev.t === 'roundWin' || ev.t === 'win') {
      try {
        const a = ensureActx();
        const seq = (ev.t === 'win') ? [523, 659, 784, 1047] : [523, 784];
        for (let k = 0; k < seq.length; k++) tone(seq[k], seq[k], 0.14, 0.13, 'triangle', a.currentTime + 0.02 + k * 0.13);
      } catch (e) { /* ignore */ }
    }
  };

  // ghim Minh vào toạ độ core, ép pose + độ cao (nhóm nhân vật do framework giữ)
  let lastMx = null, lastMz = null;
  const pinMinh = (G) => {
    const ps = ctx.player && ctx.player.state;
    if (!ps || ps.health <= 0) return;
    const p = G.players && G.players[0];
    if (!p) return;
    const pc = pchar();
    let w, hd, yOff = 0;
    if (win.on) {
      // Minh đứng cạnh ghế, nhìn xuống Béo ngồi
      const c = G.chairs[win.chair];
      const b = c || { lat: 0, s: RING_R };
      const nl = Math.hypot(b.lat, b.s) || 1;
      w = wlat(b.lat + (b.lat / nl) * 1.0, b.s + (b.s / nl) * 1.0);
      hd = Math.atan2(O.x - w.x, O.z - w.z);
      pcWant = 'stand';
    } else {
      const pos = pPos(p);
      w = wlat(pos.lat, pos.s);
      if (p.state === 'seated') {
        hd = Math.atan2(O.x - w.x, O.z - w.z);
        pcWant = 'sit';
        yOff = SEAT_TOP - SIT_DROP;
      } else {
        const dx = lastMx === null ? 0 : w.x - lastMx;
        const dz = lastMz === null ? 0 : w.z - lastMz;
        hd = (dx * dx + dz * dz > 1e-5) ? Math.atan2(dx, dz) : (ps.heading || 0);
        const spd = Math.hypot(p.va * Math.max(p.rad, 0.6), p.vr);
        pcWant = p.stun > 0 ? 'stand' : (spd > 2.2 ? 'run' : (spd > 0.4 ? 'walk' : 'stand'));
      }
    }
    lastMx = w.x; lastMz = w.z;
    try { ctx.player.teleport(w.x, w.z, hd); } catch (e) { /* ignore */ }
    if (pc) {
      ensurePC();
      if (pc.group && Math.abs(pc.group.position.y - yOff) > 1e-3) pc.group.position.y = yOff;
    }
  };

  const visuals = (G, d) => {
    // chữ trạng thái nhạc (DOM)
    let top = '';
    if (G.phase === 'run') top = fakeFlash > 0 ? '♪…♪… GIẬT! (giả đấy!)' : '♪ Nhạc bật — chạy quanh vòng!';
    else if (G.phase === 'sit') top = 'NHẠC TẮT — NGỒI!';
    else if (G.phase === 'out') top = 'Hết ghế — ai đứng thì ra!';
    else top = 'Hết rồi!';
    if (fakeFlash > 0) fakeFlash -= d;
    if (elTop.textContent !== top) elTop.textContent = top;
    const col = (G.phase === 'sit') ? '#8aff6a' : '#fff';
    if (elTop.style.color !== col) elTop.style.color = col;

    // NPC: chạy / lao vào ghế / ngồi / trượt / lắc đầu đi ra
    for (let i = 1; i < G.players.length; i++) {
      const p = G.players[i], g = npcs[i - 1];
      if (!g || !g.visible) continue;
      const stt = p.state;
      if (stt === 'seated' || stt === 'slipped') {
        if (vis[i - 1].applied !== stt) {
          const ci = (p.chair >= 0) ? p.chair : p.target;
          const c = G.chairs[ci] || G.chairs[0];
          const w = wlat(c.lat, c.s);
          g.position.x = w.x; g.position.z = w.z;
          g.rotation.y = Math.atan2(O.x - w.x, O.z - w.z);
          applySitNpc(i - 1, stt === 'slipped');
          if (stt === 'slipped') g.rotation.x = -0.15;
        }
        continue;
      }
      const pos = pPos(p);
      const w = wlat(pos.lat, pos.s);
      g.position.x = w.x; g.position.z = w.z;
      g.position.y = gy(w.x, w.z);
      let hd;
      if (stt === 'dash' && p.target >= 0 && G.chairs[p.target]) {
        const c = G.chairs[p.target];
        hd = Math.atan2(c.lat - pos.lat, c.s - pos.s);
      } else if (stt === 'stood') {
        // vừa đi ra khỏi sân vừa lắc đầu
        const base = Math.atan2(O.x - w.x, O.z - w.z);
        hd = (G.phase === 'out') ? base + Math.sin(G.t * 7 + i) * 0.35 : base;
      } else hd = p.ang + (p.dir >= 0 ? Math.PI / 2 : -Math.PI / 2);
      g.rotation.y = hd;
    }

    // Minh: ghim vị trí + pose
    pinMinh(G);

    // Béo: thắng thì đi tới ghế của Minh rồi ngồi phịch
    if (win.on && beo) {
      win.t += d;
      const c = G.chairs[win.chair];
      if (c) {
        const w = wlat(c.lat, c.s);
        const dx = w.x - beo.position.x, dz = w.z - beo.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.12) {
          const k = Math.min(dist, 2.4 * d) / dist;
          beo.position.x += dx * k; beo.position.z += dz * k;
          beo.position.y = gy(beo.position.x, beo.position.z);
          beo.rotation.y = Math.atan2(dx, dz);
          setBeoWant('walk');
        } else if (!beoSeated) {
          beoSeated = true;
          beo.rotation.y = Math.atan2(O.x - w.x, O.z - w.z);
          applyBeoSit();
        }
      }
    }
  };

  const addon = {
    minigame: true,   // stands still while the game is paused (main.js)
    id: 'cuopghe',
    frame(dtIn) {
      const d = (typeof dtIn === 'number' && dtIn > 0) ? Math.min(dtIn, 1) : 0.016;
      const G = H.G;
      const ps = ctx.player && ctx.player.state;
      const dead = !ps || ps.health <= 0;
      if (!dead && !G.over) {
        let rem = d;
        while (rem > 1e-6) { const h = Math.min(rem, 1 / 60); stepGame(G, h); rem -= h; }
      }
      const evs = drainEvents(G);
      for (const ev of evs) {
        fxEvent(ev);
        if (!dead && opts.onEvent) opts.onEvent(ev, G);
      }
      scheduleMusic();
      visuals(G, d);
    },
  };

  // lọc toast điều khiển xe trong lúc minigame (trả lại khi dispose)
  const hudToast = GH.hud.toast;
  GH.hud.toast = function (vi, en, c) {
    const t = String(vi == null ? '' : vi) + String(en == null ? '' : en);
    if (/lái xe|nitro|phanh|to drive|đi bộ|để lên/i.test(t)) return undefined;
    return hudToast.apply(this, arguments);
  };

  ctx.addons.push(addon);
  resetVisuals();

  const handle = {
    get G() { return H.G; },
    addon, root,
    // chơi lại đúng vòng đó, seed mới
    replay() {
      H.G = replayGame(H.G);
      resetVisuals();
      return H.G;
    },
    winScene,
    dispose() {
      GH.hud.toast = hudToast;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      const i = ctx.addons.indexOf(addon);
      if (i >= 0) ctx.addons.splice(i, 1);
      if (ctx.freeCam && ctx.freeCam.cuopghe) ctx.freeCam = null;
      if (root.parent) root.parent.remove(root);
      try { elTop.remove(); elInstr.remove(); } catch (e) { /* ignore */ }
      try { if (actx) actx.close(); } catch (e) { /* ignore */ }
      for (const o of disposables) {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); }
      }
      // người: trả pose + dáng cũ; vị trí gốc story tự lo khi dropProp
      for (let k = 0; k < npcs.length; k++) {
        restoreNpc(k);
        if (npcs[k]) {
          npcs[k].position.set(nHome[k].x, nHome[k].y, nHome[k].z);
          npcs[k].rotation.set(0, nHome[k].ry, 0);
        }
      }
      if (beo) {
        const ch = charOf(beo);
        if (ch && beoOv) ch.setPose = beoOv.orig;
        beoOv = null;
        if (beoHome) { beo.position.set(beoHome.x, beoHome.y, beoHome.z); beo.rotation.set(0, beoHome.ry, 0); }
      }
      const pc = pchar();
      if (pc && pcOv) { pc.setPose = pcOrig; pcOv = false; }
      if (pc && pc.group) { pc.group.position.y = 0; try { pc.setPose('stand', 0.2); } catch (e) { /* ignore */ } }
      try { ctx.player.camera.snap = true; } catch (e) { /* ignore */ }
    },
  };
  return handle;
}