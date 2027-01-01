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
// Phím theo MÀN HÌNH (VIEC vòng 2): ↑↓ = xa/lại gần máy quay, →← = phải/trái;
// máy quay luôn ở phía lat > 0 nên ↑ ⇒ lat giảm, → ⇒ s giảm.

import { HINH07 } from './hinh_m07.js';
import { createMuon } from './muon_xe.js';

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
// Độ khó cân bằng bằng bot người thật (phản xạ 0.3 s — tools/cg200.mjs):
// vòng 1 gần như chắc chắn thắng, cả ván 4 vòng ~50–65%. Cụ già luôn nhanh
// nhất hội nhưng không nhanh hơn Minh quá xa (Minh 4.5 m/s + nhào Space).
export const ROUNDS = [
  { p: 5, c: 4, react: [0.55, 0.9], cuReact: 0.5, dash: 2.9, cuDash: 3.2, run: 2.3 },
  { p: 4, c: 3, react: [0.6, 0.9], cuReact: 0.55, dash: 2.8, cuDash: 3.2, run: 2.5 },
  { p: 3, c: 2, react: [0.65, 0.95], cuReact: 0.6, dash: 2.6, cuDash: 2.8, run: 2.7 },
  { p: 2, c: 1, react: [0.7, 0.7], cuReact: 0.7, dash: 2.8, cuDash: 2.8, run: 2.9 },
];

export const RING_R = 3.0;          // bán kính vòng chạy / vòng ghế
export const MIN_R = RING_R - 1.5, MAX_R = RING_R + 1.5;
export const M_VMAX = 4.5;          // tốc độ chạy mọi hướng của Minh (m/s) — nhanh hơn đối thủ
export const M_RAMP = 0.15;         // giây để đạt/hết tốc độ — không trôi khi thả phím
export const SIT_REACH = 1.6;       // cách ghế ≤ 1.6 m + Space = auto lao vào ngồi (VIEC 3)
export const SPACE_BUF = 0.35;      // Space bấm sớm hơn tối đa 0.35 s vẫn được nhớ
export const LUNGE_T = 0.2;         // nhào tới ghế: 0.2 s kéo vào tâm ghế
export const SEP_D = 0.55;          // người này cách người kia ≥ 0.55 m (kể cả lúc chạy vòng)
export const CHAIR_R = 0.45;        // bán kính va chạm ghế — trượt qua chứ không kẹt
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
    upH: false, dnH: false, lfH: false, rtH: false, spaceBuf: 0,
    evq: [], over: false, won: false,
  };
  startRound(G);
  return G;
}

function emit(G, ev) { G.evq.push(ev); }
export function drainEvents(G) { const q = G.evq; G.evq = []; return q; }

function pPos(p) {
  if (p.slip) return p.slip;                       // đã trượt ngã: nằm cố định tại chỗ ngã
  return { lat: p.rad * Math.sin(p.ang), s: p.rad * Math.cos(p.ang) };
}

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
  const mkP = (o) => Object.assign({
    va: 0, vr: 0, vlat: 0, vs: 0, stun: 0, state: 'run',
    chair: -1, target: -1, reactT: 0, dir: 1, spd: 0,
    stallT: 0, idleT: 0, slip: null, lunge: null, radT: RING_R,
  }, o);
  G.players.push(mkP({ i: 0, minh: true, ang: moff, rad: RING_R }));
  for (let k = 0; k < R.p - 1; k++) {
    const a = moff + ((k + 1) * Math.PI * 2) / R.p + (G.rnd() * 2 - 1) * 0.3;
    const cu = k === 0;
    G.players.push(mkP({
      i: k + 1, ang: a, rad: RING_R,
      reactT: cu ? R.cuReact : R.react[0] + G.rnd() * (R.react[1] - R.react[0]),
      dir: G.rnd() < 0.5 ? 1 : -1,
      spd: cu ? R.cuDash : R.dash + G.rnd() * 0.4,
      cu,
    }));
  }
  G.outList = [];
  G.cuT = 2 + G.rnd() * 3; G.cuN = 0; G.pushCd = 0; G.sitT = 0; G.outT = 0;
  G.spaceBuf = 0;
  emit(G, { t: 'round', round: G.round });
}

// di chuyển theo (dlat, ds) rồi lưu lại thành cực (ang, rad) — dùng chung
// cho cả điều khiển, va chạm và đẩy tách nhau
function movePolar(p, dlat, ds) {
  const nl = p.rad * Math.sin(p.ang) + dlat, ns = p.rad * Math.cos(p.ang) + ds;
  p.ang = Math.atan2(nl, ns);
  p.rad = clamp(Math.hypot(nl, ns), MIN_R, MAX_R);
}
const approach = (v, t, step) => (v < t ? Math.min(v + step, t) : Math.max(v - step, t));

// điều khiển Minh theo MÀN HÌNH: ↑ xa máy quay, ↓ lại gần, → phải, ← trái;
// tổ hợp 2 phím = đi chéo. Ramp 0.15 s, thả phím là dừng hẳn (không trôi).
// Máy quay ở phía lat > 0 nhìn vào tâm nên: ↑ ⇒ vlat < 0, → ⇒ vs < 0.
function stepMinh(G, p, dt) {
  if (p.state !== 'run') { p.vlat = 0; p.vs = 0; p.va = 0; p.vr = 0; return; }
  const a = (G.upH ? 1 : 0) - (G.dnH ? 1 : 0);
  const b = (G.rtH ? 1 : 0) - (G.lfH ? 1 : 0);
  let tl = -a, ts = -b;
  const mag = Math.hypot(tl, ts);
  if (mag > 0) { tl /= mag; ts /= mag; } else { tl = 0; ts = 0; }
  const acc = (M_VMAX / M_RAMP) * dt;
  if (p.stun > 0) {
    p.stun -= dt;
    const f = Math.max(0, 1 - 4 * dt);
    p.vlat *= f; p.vs *= f;
  } else {
    p.vlat = approach(p.vlat, tl * M_VMAX, acc);
    p.vs = approach(p.vs, ts * M_VMAX, acc);
  }
  movePolar(p, p.vlat * dt, p.vs * dt);
  // vận tốc cực giữ để mount đọc tốc độ đổi pose (chạy/đi/đứng)
  const sl = Math.sin(p.ang), cs = Math.cos(p.ang);
  p.vr = p.vlat * sl + p.vs * cs;
  p.va = p.vlat * cs - p.vs * sl;
}

// va chạm ghế: bị chặn thì TrƯỢT QUA chứ không kẹt (chỉ khi còn đứng/chạy)
function slideChairs(G, p) {
  if (p.state !== 'run' && p.state !== 'stall') return;
  const pos = pPos(p);
  let hit = false;
  for (const c of G.chairs) {
    const dx = pos.lat - c.lat, ds = pos.s - c.s;
    const d = Math.hypot(dx, ds);
    if (d < CHAIR_R && d > 1e-4) {
      const k = (CHAIR_R - d) / d;
      pos.lat += dx * k; pos.s += ds * k; hit = true;
    }
  }
  if (hit) { p.ang = Math.atan2(pos.lat, pos.s); p.rad = clamp(Math.hypot(pos.lat, pos.s), MIN_R, MAX_R); }
}

// mọi cặp người không ngồi ghế cách nhau ≥ SEP_D; người ngồi ghế / đang trượt
// ngã là vật cứng — người còn lại bị đẩy hẳn ra, không ép cả hai
function separate(G) {
  const mov = (p) => p.state === 'run' || p.state === 'dash' || p.state === 'stall' || p.state === 'stood';
  const ps = G.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const ma = mov(a), mb = mov(b);
      if (!ma && !mb) continue;
      const pa = pPos(a), pb = pPos(b);
      let dx = pb.lat - pa.lat, ds = pb.s - pa.s;
      let d = Math.hypot(dx, ds);
      if (d >= SEP_D) continue;
      if (d < 1e-4) { dx = Math.sin(a.ang + 1); ds = Math.cos(a.ang + 1); d = 1; }
      const over = (SEP_D - d) / d;
      if (ma && mb) { movePolar(a, -dx * over * 0.5, -ds * over * 0.5); movePolar(b, dx * over * 0.5, ds * over * 0.5); }
      else if (ma) movePolar(a, -dx * over, -ds * over);
      else movePolar(b, dx * over, ds * over);
    }
  }
}

// người bị loại (stood) không được đứng đè/sát ghế có người ngồi: dịch tức
// thời ra cách ghế ≥ 0.9 m theo hướng xa ghế nhất (nhảy nhỏ 1 khung hình, khỏi va ghế)
function pushOffChairs(G, p) {
  if (p.state !== 'stood') return;
  for (const c of G.chairs) {
    if (c.sitter < 0) continue;
    const pp = pPos(p);
    const dl = pp.lat - c.lat, ds = pp.s - c.s;
    const d = Math.hypot(dl, ds);
    if (d >= 0.9 || d < 1e-4) continue;
    const need = 0.9 - d;
    const nl = pp.lat + (dl / d) * need, ns = pp.s + (ds / d) * need;
    p.ang = Math.atan2(nl, ns);
    p.rad = clamp(Math.hypot(nl, ns), MIN_R, MAX_R);
  }
}

// chỗ trượt ngã: ngoài ghế ≥ 0.9 m theo hướng ra ngoài vòng, xoay quanh ghế
// tìm góc trống không đè ai (VIEC 1)
function slipSpot(G, c, self) {
  const nl = Math.hypot(c.lat, c.s) || 1;
  const ol = c.lat / nl, os = c.s / nl;
  for (let k = 0; k < 10; k++) {
    const a = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
    const ca = Math.cos(a), sa = Math.sin(a);
    const dl = ol * ca - os * sa, ds = ol * sa + os * ca;
    const lat = c.lat + dl * 1.0, s = c.s + ds * 1.0;
    let ok = true;
    for (const q of G.players) {
      if (q === self) continue;
      const st = q.state;
      if (st === 'run' || st === 'dash' || st === 'stall') continue;   // người đang chạy sẽ bị đẩy tách
      const pp = pPos(q);
      if (Math.hypot(pp.lat - lat, pp.s - s) < 0.75) { ok = false; break; }
    }
    if (ok) return { lat, s };
  }
  return { lat: c.lat + ol, s: c.s + os };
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
  for (const i of out) pushOffChairs(G, G.players[i]);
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
    // Space nhớ tối đa SPACE_BUF giây (bấm sớm trước khi nhạc tắt vẫn tính)
    if (G.spaceBuf > 0) G.spaceBuf = Math.max(0, G.spaceBuf - dt);
    // Space lúc nhạc chưa tắt mà vào sát ghế → bà Tư la + bị đẩy lùi ra
    if (G.spaceBuf > 0 && G.pushCd <= 0 && m.state === 'run') {
      const near = nearestFreeChair(G, pPos(m), PUSH_REACH, false);
      if (near >= 0) {
        emit(G, { t: 'push' });
        const pp = pPos(m);
        const nl = Math.hypot(pp.lat, pp.s) || 1;
        movePolar(m, (pp.lat / nl) * 1.0, (pp.s / nl) * 1.0);
        m.va = 0; m.vr = 0; m.vlat = 0; m.vs = 0; m.stun = 0.55;
        G.pushCd = 1.2;
        G.spaceBuf = 0;
      }
    }
    // NPC chạy quanh vòng theo hướng riêng, rad dao động nhẹ cho đỡ cứng —
    // nhưng bị slideChairs/separate đẩy được, không ép cứng vào toạ độ cũ
    for (let i = 1; i < G.players.length; i++) {
      const p = G.players[i];
      p.ang += (p.dir * ROUNDS[clamp(G.round, 0, 3)].run / Math.max(p.rad, 0.6)) * dt;
      p.radT = RING_R + 0.25 * Math.sin(G.t * 1.3 + i * 2.1);
      p.rad += (p.radT - p.rad) * Math.min(1, dt * 1.5);
    }
    for (const p of G.players) slideChairs(G, p);
    // tách cặp lặp 3 vòng: sửa cặp này có thể đẩy cặp kia lại gần — lặp cho
    // hội tụ, cả sân không còn ai sát nhau < SEP_D
    for (let it = 0; it < 3; it++) separate(G);
    // đứng ì quá 1.5 s khi nhạc còn bật → nhắc "Chạy đi chứ!" (không phạt),
    // nhắc lại mỗi 3 s
    const mspd = Math.hypot(m.vlat || 0, m.vs || 0);
    if (m.state === 'run' && mspd < 0.35) m.idleT += dt; else m.idleT = 0;
    if (m.idleT > 1.5) { emit(G, { t: 'idle' }); m.idleT = -1.5; }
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
    if (m.state === 'lunge') {
      // nhào thẳng vào ghế: LUNGE_T giây kéo từ vị trí hiện tại tới tâm ghế;
      // nếu giữa chừng có người ngồi trước → hủy nhào ngay, không đè vào người
      const lg = m.lunge;
      lg.t += dt;
      const c = G.chairs[lg.ci];
      const k = Math.min(1, lg.t / LUNGE_T);
      const done = k >= 1;
      if (done || c.sitter >= 0) {
        const lat = lg.fl + (lg.tl - lg.fl) * k, s = lg.fs + (lg.ts - lg.fs) * k;
        m.ang = Math.atan2(lat, s);
        m.rad = clamp(Math.hypot(lat, s), MIN_R, MAX_R);
        m.lunge = null;
        if (done && c.sitter < 0) {
          c.sitter = 0;
          m.chair = lg.ci; m.state = 'seated';
          m.vlat = m.vs = m.va = m.vr = 0;
          emit(G, { t: 'sit', who: 0 });
        } else {
          // ghế bị cướp: đứng cách ghế 0.5 m theo hướng xa ghế (không đè
          // người ngồi), khựng 1 s rồi chạy tìm ghế khác
          let ox = lat - c.lat, os = s - c.s;
          const od = Math.hypot(ox, os);
          if (od < 1e-3) { const nl = Math.hypot(c.lat, c.s) || 1; ox = c.lat / nl; os = c.s / nl; }
          else { ox /= od; os /= od; }
          const sl2 = c.lat + ox * 0.5, ss2 = c.s + os * 0.5;
          m.ang = Math.atan2(sl2, ss2);
          m.rad = clamp(Math.hypot(sl2, ss2), MIN_R, MAX_R);
          m.state = 'stall'; m.stallT = 1.0;
          m.vlat = m.vs = 0;
        }
      }
    } else {
      stepMinh(G, m, dt);
      // Space (kể cả bấm sớm được nhớ): ghế trống gần nhất ≤ SIT_REACH → nhào
      if (G.spaceBuf > 0 && m.state === 'run') {
        const near = nearestFreeChair(G, pPos(m), SIT_REACH, false);
        if (near >= 0) {
          const pp = pPos(m);
          const c = G.chairs[near];
          m.state = 'lunge';
          m.lunge = { ci: near, t: 0, fl: pp.lat, fs: pp.s, tl: c.lat, ts: c.s };
          G.spaceBuf = 0;
          if (c.claim < 0) c.claim = 0;
        }
      } else if (m.state === 'stall') {
        // ghế bị cướp khi đang nhào: đứng khựng 1 s rồi đứng dậy chạy tiếp,
        // còn ghế trống nào thì Space lần sau nhào lại (không kẹt tới hết vòng)
        m.stallT -= dt;
        if (m.stallT <= 0) m.state = 'run';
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
        if (pick < 0) { p.state = 'stood'; p.target = -1; pushOffChairs(G, p); }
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
            // tới nơi mà ghế bị cướp: DỪNG LẠI cách ghế 0.5 m (không đè người
            // ngồi), chờ một nhịp rồi tìm ghế khác — hết đường thì mới ngã
            let ox = pp.lat - c.lat, os = pp.s - c.s;
            const od = Math.hypot(ox, os);
            if (od < 1e-3) { const nl = Math.hypot(pp.lat, pp.s) || 1; ox = pp.lat / nl; os = pp.s / nl; }
            else { ox /= od; os /= od; }
            const sl2 = c.lat + ox * 0.5, ss2 = c.s + os * 0.5;
            p.ang = Math.atan2(sl2, ss2);
            p.rad = clamp(Math.hypot(sl2, ss2), MIN_R, MAX_R);
            if (c.claim === p.i) c.claim = -1;
            p.state = 'stall'; p.stallT = 1.6;
          }
        } else {
          const k = (p.spd * dt) / dist;
          const nl = pp.lat + dx * k, ns = pp.s + ds * k;
          p.rad = clamp(Math.hypot(nl, ns), MIN_R, MAX_R);
          p.ang = Math.atan2(nl, ns);
        }
      } else if (p.state === 'stall') {
        p.stallT -= dt;
        if (p.stallT <= 0) {
          const pp = pPos(p);
          let best = -1, bd = 1e9;
          for (let k = 0; k < G.chairs.length; k++) {
            const c = G.chairs[k];
            if (c.sitter >= 0 || (c.claim >= 0 && c.claim !== p.i)) continue;
            const d = Math.hypot(c.lat - pp.lat, c.s - pp.s);
            if (d < bd) { bd = d; best = k; }
          }
          if (best >= 0) {
            p.target = best;
            if (G.chairs[best].claim < 0) G.chairs[best].claim = p.i;
            p.state = 'dash';
          } else {
            // không còn ghế: trượt ngã xuống đất NGOÀI ghế (≥ 0.9 m, không đè ai)
            let ci2 = 0, cd = 1e9;
            for (let k = 0; k < G.chairs.length; k++) {
              const c = G.chairs[k];
              const d = Math.hypot(c.lat - pp.lat, c.s - pp.s);
              if (d < cd) { cd = d; ci2 = k; }
            }
            p.state = 'slipped';
            p.slip = slipSpot(G, G.chairs[ci2], p);
            emit(G, { t: 'slip', who: p.i });
          }
        }
      }
    }
    for (const p of G.players) slideChairs(G, p);
    for (let it = 0; it < 3; it++) separate(G);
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
      pushOffChairs(G, p);   // đi ra không sượt qua ghế có người ngồi
    }
    separate(G);
    if (G.outT <= 0) { G.round++; startRound(G); }
  }
}

export function press(G, code) {
  if (code === 'ArrowUp') G.upH = true;
  else if (code === 'ArrowDown') G.dnH = true;
  else if (code === 'ArrowLeft') G.lfH = true;
  else if (code === 'ArrowRight') G.rtH = true;
  else if (code === 'Space') G.spaceBuf = SPACE_BUF;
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
  vi: 'Nhạc bật thì chạy quanh ghế. Nhạc tắt thì bấm ← ↑ ↓ → tới ghế sáng, bấm Space để ngồi.',
  en: 'Music on: run around the chairs. Music off: steer ← ↑ ↓ → to the glowing chair, press Space to sit.',
};
const SEAT_TOP = 0.45;      // mặt ngồi ghế nhựa kho ghe_tua (đo từ model: ~0.44)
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

  // KHÔNG tạo đèn thật (DEP): nắng + trời đã có từ world/26_weather.js

  // overlay DOM: trạng thái nhạc + chỉ dẫn phím (không tốn draw call)
  const domSt = 'position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;' +
    'font:700 14px system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000,0 0 2px #000;' +
    'background:rgba(8,10,20,.45);border:1px solid rgba(255,255,255,.18);border-radius:8px;' +
    'padding:4px 12px;z-index:46;white-space:nowrap;display:none;';
  const elTop = document.createElement('div');
  // VÒNG 2 fix 3: chữ trạng thái từng ở top:8px giữa màn — đè cụm nút
  // "VI / ❚❚ / ? Hướng dẫn" (top:12, phải:206). Hạ xuống DƯỚI CÙNG: khoảng trống
  // duy nhất không bảng nào đụng (điện thoại trái, tốc độ phải, vòng ghế ở giữa).
  elTop.style.cssText = domSt + 'bottom:12px;';
  const elInstr = document.createElement('div');
  elInstr.style.cssText = domSt + 'bottom:10px;font-weight:600;font-size:13px;';
  elInstr.textContent = INSTR.vi;
  document.body.appendChild(elTop);
  document.body.appendChild(elInstr);

  // VÒNG 2 fix 2: bảng nhiệm vụ #st-panel (story.js) ở 900x560 bị dockStoryPanel
  // (50_hud.js) đẩy sang phải chỗ dock điện thoại và nới maxWidth ~480px → rộng
  // nửa màn, đè vòng ghế. Không được sửa file dùng chung, nên khi addon sống
  // chèn CSS !important (thắng inline style của dock) thu bảng về góc TRÁI TRÊN
  // gọn như các bài khác; dispose() gỡ bỏ.
  const stCss = document.createElement('style');
  stCss.id = 'cg-stcss';
  stCss.textContent =
    // Vòng 4: đo ảnh cg_r8 (900x420) — dock điện thoại chiếm x14-196 y265-400,
    // bản trước top:268 width:200 nên bị phone che hết, chỉ lộ sọc phải x196-232
    // ("sliver"). Khev hở giữa cụm chỉ số (dừng y~210) và mép phone (y265):
    // top:212, rộng 168 (không chạm cung trái vòng ghế ~x180), ẩn dòng obj.
    '#st-panel{left:10px!important;top:212px!important;bottom:auto!important;' +
    '  width:168px!important;max-width:168px!important;min-width:0!important;' +
    '  padding:5px 8px 6px!important;opacity:1!important;visibility:visible!important;' +
    '  display:block!important}' +
    '#st-p-title{font-size:11px!important;letter-spacing:.2px!important}' +
    '#st-p-obj{display:none!important}' +
    '#st-p-prog{font-size:9px!important;margin-top:2px!important}' +
    '#st-p-bar{margin-top:2px!important}';
  document.head.appendChild(stCss);

  // VÒNG 2 fix 1: thẻ radio (radio.js: fixed top:214 phải:14, z45) đè cung PHẢI
  // của vòng ghế. Không được sửa file dùng chung → tạm ẩn khi minigame còn sống,
  // dispose() bật lại. Không sửa DOM của radio, chỉ đặt display rồi trả nguyên.
  const findRadioCard = () => {
    for (const el of document.body.children) {
      const st = el && el.style;
      if (st && st.position === 'fixed' && st.zIndex === '45') return el;
    }
    return null;
  };
  H.cgRadio = findRadioCard();
  if (H.cgRadio) H.cgRadio.style.display = 'none';

  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  // GHẾ (VIEC 2 + KHO): ghế nhựa đỏ có TỰA LƯNG như ghế quán lề đường — dùng
  // model kho ghe_tua (Monobloc 0.62×0.85×0.61 m, đo từ GLB: mặt ngồi ~0.45,
  // tựa lưng nằm phía -z ⇒ mặt ngồi hướng +z). Mỗi ghế = 1 group trong chairGs;
  // quay rotation.y = c.ang để mặt ngồi hướng RA NGOÀI vòng (lưng vào tâm).
  // Nạp model bất đồng bộ qua muon; nếu kho không có / lỗi mạng thì FALLBACK
  // ghế box thủ công đơn giản — không báo lỗi, không chặn game (KHO cho phép).
  const chairGs = [];
  for (let k = 0; k < 4; k++) {
    const cg = new T.Group();
    cg.visible = false;
    root.add(cg);
    chairGs.push(cg);
  }
  const fbM = track(lam(0xd23b2f));
  const fbSeatG = track(new T.BoxGeometry(0.62, 0.06, 0.6));
  const fbBackG = track(new T.BoxGeometry(0.62, 0.48, 0.05));
  const fbLegG = track(new T.CylinderGeometry(0.024, 0.03, 0.45, 6));
  for (const cg of chairGs) {
    const seat = new T.Mesh(fbSeatG, fbM); seat.position.y = 0.45; cg.add(seat);
    const back = new T.Mesh(fbBackG, fbM);
    back.position.set(0, 0.7, -0.27); back.rotation.x = -0.12; cg.add(back);
    for (const lx of [-0.26, 0.26]) for (const lz of [-0.24, 0.24]) {
      const leg = new T.Mesh(fbLegG, fbM); leg.position.set(lx, 0.225, lz); cg.add(leg);
    }
  }
  let mDisposed = false;
  const muon = createMuon(ctx);
  muon.get('kho/ghe_tua', (src) => {
    if (!src || mDisposed) return;
    for (const cg of chairGs) {
      for (let j = cg.children.length - 1; j >= 0; j--) cg.remove(cg.children[j]);
      const c2 = src.clone(true);
      c2.traverse((n) => {
        if (!n.isMesh || !n.material) return;
        const ms = Array.isArray(n.material) ? n.material : [n.material];
        const cl = ms.map((m0) => { const m1 = track(m0.clone()); m1.color = new T.Color(0xd23b2f); return m1; });
        n.material = Array.isArray(n.material) ? cl : cl[0];
      });
      const bb = new T.Box3().setFromObject(c2);          // hạ đáy ghế xuống sàn
      c2.position.y = -bb.min.y;
      cg.add(c2);
    }
  });
  // chốt vị trí + hướng ghế theo vòng hiện tại (rung khi bị xô: tilt trục z)
  const syncChairs = (G, shakeIdx, shakeK) => {
    const Rc = ROUNDS[clamp(G.round, 0, 3)].c;
    for (let k = 0; k < chairGs.length; k++) {
      const c = G.chairs[k], cg = chairGs[k];
      const on = !!c && k < G.chairs.length && k < Rc;
      cg.visible = on;
      if (!c) continue;
      cg.position.set(c.lat, 0, c.s);
      cg.rotation.set(0, c.ang, on && k === shakeIdx && shakeK > 0 ? Math.sin(G.t * 46) * 0.1 * shakeK : 0);
    }
  };

  // vòng sáng vàng dưới ghế Minh ngồi được khi nhạc tắt (1 draw, additive)
  const glowTex = track((() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g2 = cv.getContext('2d');
    const gr = g2.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,130,0.95)');
    gr.addColorStop(0.55, 'rgba(255,190,90,0.45)');
    gr.addColorStop(1, 'rgba(255,180,80,0)');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 128, 128);
    const tx = new T.CanvasTexture(cv);
    tx.colorSpace = T.SRGBColorSpace;
    return tx;
  })());
  const glowM = track(new T.MeshBasicMaterial({
    map: glowTex, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, color: 0xffd27a,
  }));
  const glow = new T.Mesh(track(new T.CircleGeometry(0.85, 24)), glowM);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.04;
  glow.visible = false;
  root.add(glow);

  // Minh dễ nhận (VIEC 2): vòng sáng xanh mờ dưới chân + áo xanh (dressPlayer)
  const markTex = track((() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g2 = cv.getContext('2d');
    const gr = g2.createRadialGradient(64, 64, 20, 64, 64, 64);
    gr.addColorStop(0, 'rgba(90,170,255,0.55)');
    gr.addColorStop(0.7, 'rgba(70,150,255,0.3)');
    gr.addColorStop(1, 'rgba(60,140,255,0)');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 128, 128);
    const tx = new T.CanvasTexture(cv);
    tx.colorSpace = T.SRGBColorSpace;
    return tx;
  })());
  const markM = track(new T.MeshBasicMaterial({
    map: markTex, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, color: 0x6ab7ff,
  }));
  const minhMark = new T.Mesh(track(new T.CircleGeometry(0.62, 24)), markM);
  minhMark.rotation.x = -Math.PI / 2;
  minhMark.position.y = 0.03;
  root.add(minhMark);
  let undressM = null;
  try { undressM = K.dressPlayer(0x2e7de8); } catch (e) { /* headless / thiếu K */ }

  // Góc trà đá của Béo (KHO): xe hàng đêm kho xe_day_quan — mui + bóng dây
  // phát sáng sẵn trong model (emissive, không cần đèn thật). Hướng về tâm
  // vòng; fail thì fallback bàn gỗ đơn giản.
  const tbl = new T.Group(); root.add(tbl);
  tbl.position.set(BEO_LAT + 0.5, 0, BEO_S);
  tbl.rotation.y = Math.atan2(-tbl.position.x, -tbl.position.z);
  {
    const fb = new T.Mesh(track(new T.BoxGeometry(0.7, 0.75, 1.1)), track(lam(0x8a6236)));
    fb.position.y = 0.375; tbl.add(fb);          // fallback: khối bàn gỗ
    muon.get('kho/xe_day_quan', (src) => {
      if (!src || mDisposed) return;
      for (let j = tbl.children.length - 1; j >= 0; j--) tbl.remove(tbl.children[j]);
      const c2 = src.clone(true);
      const bb = new T.Box3().setFromObject(c2);   // hạ đáy xe xuống sàn
      c2.position.y = -bb.min.y;
      tbl.add(c2);
    });
  }

  // người: group của story tạo bằng K.realPerson — mount chỉ định vị + pose,
  // KHÔNG dispose ở đây (story dropProp khi nhiệm vụ kết thúc)
  const npcs = (opts.npcs || []).filter(Boolean);
  const beo = opts.beo || null;
  const nHome = npcs.map((g) => ({ x: g.position.x, y: g.position.y, z: g.position.z, ry: g.rotation.y }));
  const beoHome = beo ? { x: beo.position.x, y: beo.position.y, z: beo.position.z, ry: beo.rotation.y } : null;

  // khung quán nước bà Tư + TV bóng đá + dây đèn + khách (file riêng hinh_m07.js)
  let hv = null;
  try {
    hv = HINH07.build(K, { root, O, ux, uz, rootY, gy, wl, wlat, beo });
  } catch (e) { hv = null; }
  const charOf = (g) => {
    const c0 = g && g.children && g.children[0];
    return (c0 && c0.userData && c0.userData.char) || null;
  };

  // máy quay (VÒNG 2 fix 1): lat 4.5 / cao 3.7 → khoảng cách tới tâm vòng
  // ~5.8 m, vòng ghế RING_R=3 (kể cả ghế ~6.7 m ngang) chiếm ~55-65% chiều ngang
  // màn hình (đo thực tế 900x560), nhìn xuống ~40° thấy rõ mặt ghế + người ngồi;
  // tia nhìn tới tâm vòng qua ghế gần nhất (lat 3.35, cao 0.9) ở cao ~2.7 m nên
  // không ghế nào che tâm; các bảng chữ (cụm trái trên, điện thoại, bản đồ) đều
  // nằm ngoài cung trái/phải của vòng sau khi bảng #st-panel được thu về góc.
  const CAM_LAT = 4.5;
  const cp0 = wlat(CAM_LAT, 0), cl0 = wlat(0, 0);
  // VÒNG 2 fix 1: đo thực tế vòng ghế chỉ chiếm ~45% bề ngang ở fov mặc định →
  // zoom fov /1.27 (→ ~57%, nằm trong hạn 55-65%); hạ lookAt 0.9→0.6 để vòng
  // nổi cao hơn một chút, mép dưới không chen bảng chữ. fov trả lại ở dispose().
  H.cgFov0 = 0;
  try {
    const c = ctx.camera;
    if (c && c.isPerspectiveCamera && Number.isFinite(c.fov) && c.fov > 30) {
      H.cgFov0 = c.fov;
      c.fov = Math.max(40, Math.round((2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) / 1.0) * 180) / Math.PI));
      c.updateProjectionMatrix();
    }
  } catch (e) { /* headless */ }
  ctx.freeCam = {
    p: [cp0.x, rootY + 3.7, cp0.z], l: [cl0.x, rootY + 0.6, cl0.z], cuopghe: true,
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
    const G = H.G; G.upH = G.dnH = G.lfH = G.rtH = false; G.spaceBuf = 0;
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
  // pose đi bộ cho NPC vừa hồi phục xong bước ra khỏi sân (không đổi y)
  const setNpcWalk = (i) => {
    const g = npcs[i]; if (!g) return;
    const ch = charOf(g);
    const v = vis[i];
    if (ch && ch.setPose && !v.ov) {
      v.orig = ch.setPose; v.ov = true;
      ch.setPose = function (p, f) { return v.orig ? v.orig.call(this, v.want, f) : p; };
    }
    v.want = 'walk'; v.applied = 'walk';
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

  // hồi phục sau trượt ngã (VIEC 1): nằm (0-0.8 s) → chống tay ngồi bật
  // (0.8-1.3) → xoa mông (1.3-1.9) → đứng lên (1.9-2.4) → bước ra ngoài (2.4+)
  const rec = npcs.map(() => null);

  // đặt lại visuals khi vào vòng mới (sự kiện 'round' hoặc replay)
  const resetVisuals = () => {
    const G = H.G;
    const R = ROUNDS[clamp(G.round, 0, 3)];
    fakeFlash = 0; musOn = true; noteI = 0; noteT = 0;
    win.on = false; win.t = 0; beoSeated = false;
    glow.visible = false;
    for (let k = 0; k < rec.length; k++) rec[k] = null;
    syncChairs(G, -1, 0);
    for (let i = 0; i < npcs.length; i++) {
      restoreNpc(i);
      const g = npcs[i];
      g.visible = i < R.p - 1;
      if (!g.visible) continue;
      g.rotation.order = 'YXZ';
      g.rotation.x = (i === 0) ? 0.16 : 0;   // cụ già đứng lom khom
      g.rotation.z = 0;
    }
    if (beo && beoHome) {
      beo.position.set(beoHome.x, beoHome.y, beoHome.z);
      beo.rotation.set(0, beoHome.ry, 0);
    }
    elTop.style.display = 'block';
  };

  let fakeFlash = 0;
  // ghế rung khi bị xô — tìm ghế gần Minh nhất trong bán kính với tay
  let shakeI = -1, shakeK = 0;
  const shakeChair = (G) => {
    const p = G.players && G.players[0];
    if (!p) return;
    const pos = pPos(p);
    let bi = -1, bd = 2.4;
    for (let k = 0; k < 4; k++) {
      const c = G.chairs[k];
      if (!c) continue;
      const dd = Math.hypot(c.lat - pos.lat, c.s - pos.s);
      if (dd < bd) { bd = dd; bi = k; }
    }
    if (bi >= 0) { shakeI = bi; shakeK = 1; }
  };

  const fxEvent = (ev, G) => {
    if (ev.t === 'round') { resetVisuals(); shakeI = -1; shakeK = 0; return; }
    if (ev.t === 'fake') { fakeFlash = 0.9; tone(330, 140, 0.18, 0.12, 'sawtooth'); }
    else if (ev.t === 'musicOff') { musOn = false; tone(620, 90, 0.3, 0.16, 'sawtooth'); }
    else if (ev.t === 'sit') thup();
    else if (ev.t === 'push') { tone(120, 70, 0.22, 0.22, 'square'); shakeChair(G); }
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
        // VIEC 1: người ngồi phải nằm ĐÚNG TÂM GHẾ — ghim vào tâm ghế, mặt
        // hướng ra ngoài vòng (ngồi quay lưng vào tâm, như ghế thật)
        const c = G.chairs[p.chair] || G.chairs[0];
        if (c) {
          w = wlat(c.lat, c.s);
          const ol = Math.sin(c.ang), os = Math.cos(c.ang);
          const wx = ux * os + uz * ol, wz = uz * os - ux * ol;   // hướng ra ngoài
          hd = Math.atan2(wx, wz);
        } else hd = Math.atan2(O.x - w.x, O.z - w.z);
        pcWant = 'sit';
        yOff = SEAT_TOP - SIT_DROP;
      } else {
        if (p.state === 'lunge' && p.lunge) {
          const c = G.chairs[p.lunge.ci];
          if (c) hd = Math.atan2(c.lat - pos.lat, c.s - pos.s);
          else hd = ps.heading || 0;
        } else {
          const dx = lastMx === null ? 0 : w.x - lastMx;
          const dz = lastMz === null ? 0 : w.z - lastMz;
          hd = (dx * dx + dz * dz > 1e-5) ? Math.atan2(dx, dz) : (ps.heading || 0);
        }
        const spd = p.state === 'lunge' ? 3 : Math.hypot(p.va * Math.max(p.rad, 0.6), p.vr);
        pcWant = p.state === 'lunge' ? 'run' : (p.stun > 0 ? 'stand' : (spd > 2.2 ? 'run' : (spd > 0.4 ? 'walk' : 'stand')));
      }
    }
    lastMx = w.x; lastMz = w.z;
    try { ctx.player.teleport(w.x, w.z, hd); } catch (e) { /* ignore */ }
    if (pc) {
      ensurePC();
      if (pc.group && Math.abs(pc.group.position.y - yOff) > 1e-3) pc.group.position.y = yOff;
    }
    // vòng xanh dưới chân Minh (toạ độ cục bộ lat/s)
    const mp = p.state === 'seated' && G.chairs[p.chair] ? G.chairs[p.chair] : pPos(p);
    minhMark.position.set(mp.lat, 0.03, mp.s);
    minhMark.visible = p.state !== 'seated';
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
      if (stt === 'seated') {
        // VIEC 1: mỗi ghế tối đa MỘT người — người ngồi ghim đúng tâm ghế,
        // mông ngồi đúng mặt ghế (SEAT_TOP), mặt hướng ra ngoài vòng
        if (vis[i - 1].applied !== 'seated') {
          const ci = (p.chair >= 0) ? p.chair : p.target;
          const c = G.chairs[ci] || G.chairs[0];
          const w = wlat(c.lat, c.s);
          g.position.x = w.x; g.position.z = w.z;
          g.rotation.y = Math.atan2(O.x - w.x, O.z - w.z);
          g.rotation.x = 0; g.rotation.z = 0;
          applySitNpc(i - 1, false);
        }
        continue;
      }
      if (stt === 'slipped') {
        // VIEC 1: tới sau → trượt ngã NGOÀI ghế (p.slip, ≥ 0.9 m, không đè ai)
        // rồi hồi phục: nằm (0–0.8 s) → chống tay ngồi bật (0.8–1.3) →
        // xoa mông (1.3–1.9) → đứng lên (1.9–2.4) → bước ra ngoài (2.4+)
        const sp = p.slip || { lat: 0, s: RING_R + 1 };
        const w0 = wlat(sp.lat, sp.s);
        if (!rec[i - 1]) rec[i - 1] = { t: 0, walk: 0 };
        const r = rec[i - 1];
        r.t += d;
        const nl = Math.hypot(sp.lat, sp.s) || 1;
        const ol = sp.lat / nl, os = sp.s / nl;          // hướng ra ngoài vòng
        if (r.t < 2.4) {
          g.position.x = w0.x; g.position.z = w0.z;
          g.position.y = gy(w0.x, w0.z);
          g.rotation.y = Math.atan2(O.x - w0.x, O.z - w0.z);   // mặt hướng tâm
          if (r.t < 0.8) {
            // nằm chổng vó: ngửa ra sau, hai chân chổng lên trời
            if (vis[i - 1].applied) restoreNpc(i - 1);
            g.rotation.x = -1.3; g.rotation.z = 0.14;
            g.position.y += 0.1;
          } else if (r.t < 1.3) {
            // chống tay ngồi bật dậy ngay tại chỗ ngã
            const k = (r.t - 0.8) / 0.5;
            applySitNpc(i - 1, true);
            g.rotation.x = -1.3 * (1 - k);
            g.rotation.z = 0.14 * (1 - k);
          } else if (r.t < 1.9) {
            // ngồi xoa mông: lay nhẹ sang hai bên
            applySitNpc(i - 1, true);
            g.rotation.x = 0;
            g.rotation.z = Math.sin(r.t * 15) * 0.09;
          } else {
            // đứng lên: trả pose chuẩn, thẳng người tại chỗ
            if (vis[i - 1].applied) restoreNpc(i - 1);
            g.rotation.x = 0.1; g.rotation.z = 0;
            g.position.y = gy(w0.x, w0.z);
          }
        } else {
          // bước ra khỏi sân: đi thẳng hướng ra ngoài vòng, pose đi bộ
          if (r.walk === 0 && vis[i - 1].applied) restoreNpc(i - 1);
          r.walk += d;
          const dist = 1.1 * r.walk;
          const w = wlat(sp.lat + ol * dist, sp.s + os * dist);
          g.position.x = w.x; g.position.z = w.z;
          g.position.y = gy(w.x, w.z);
          g.rotation.y = Math.atan2(w.x - w0.x, w.z - w0.z);
          g.rotation.x = (i === 1) ? 0.16 : 0; g.rotation.z = 0;
          setNpcWalk(i - 1);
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
      // đứng/dash bình thường: trả pose ngã chổng vó về thẳng (cụ già lom khom)
      g.rotation.x = (i === 1) ? 0.16 : 0;
      g.rotation.z = 0;
    }

    // chốt ghế theo vòng mỗi khung hình (kẻo sự kiện round bị lỡ thì vòng
    // mới không ghế nào hiện); lúc thắng để nguyên để Béo đi tới ghế mà ngồi.
    // Ghế vừa bị xô: rung nhẹ rồi tắt dần (trong syncChairs)
    if (shakeK > 0) shakeK = Math.max(0, shakeK - 2.4 * d);
    if (!win.on) syncChairs(G, shakeI, shakeK);

    // VIEC 2/3: nhạc tắt thì ghế trống gần nhất trong tầm với của Minh phát
    // sáng vòng vàng (1 draw additive); hết nhạc tắt thì ẩn đi
    {
      const p0 = G.players && G.players[0];
      let on = false;
      if (p0 && !win.on && G.phase === 'sit' && p0.state === 'run') {
        const pos = pPos(p0);
        let bd = SIT_REACH;
        for (const c of G.chairs) {
          if (c.sitter >= 0) continue;
          const dd = Math.hypot(c.lat - pos.lat, c.s - pos.s);
          if (dd < bd) { bd = dd; glow.position.set(c.lat, 0.04, c.s); on = true; }
        }
      }
      glow.visible = on;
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
        fxEvent(ev, G);
        if (hv) { try { hv.event(ev, G); } catch (e) { /* ignore */ } }
        if (!dead && opts.onEvent) opts.onEvent(ev, G);
      }
      scheduleMusic();
      visuals(G, d);
      if (hv) { try { hv.update(d, G); } catch (e) { /* ignore */ } }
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
      mDisposed = true;               // callback muon về chậm thì bỏ, không thêm vào scene đã gỡ
      GH.hud.toast = hudToast;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      const i = ctx.addons.indexOf(addon);
      if (i >= 0) ctx.addons.splice(i, 1);
      if (ctx.freeCam && ctx.freeCam.cuopghe) ctx.freeCam = null;
      if (root.parent) root.parent.remove(root);
      if (hv) { try { hv.dispose(); } catch (e) { /* ignore */ } }
      try { elTop.remove(); elInstr.remove(); } catch (e) { /* ignore */ }
      try { stCss.remove(); } catch (e) { /* ignore */ }
      // trả fov + thẻ radio nguyên trạng cho thế giới bên ngoài minigame
      try {
        if (H.cgFov0 && ctx.camera && ctx.camera.isPerspectiveCamera) {
          ctx.camera.fov = H.cgFov0;
          ctx.camera.updateProjectionMatrix();
        }
      } catch (e) { /* ignore */ }
      try { if (H.cgRadio && H.cgRadio.isConnected) H.cgRadio.style.display = ''; } catch (e) { /* ignore */ }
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