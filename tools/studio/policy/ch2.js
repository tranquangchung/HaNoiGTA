// Chapter 2: holding plastic chairs (ch2_ghenhe) and the GOAT debate (ch2_goat).
// Both are dialog-pick missions: the policy only sets which choice index the pilot taps.
// Good play picks the option flagged ok on st; careless play picks the worst one.
(() => {
const pol = window.PILOT.policy;
const curSt = () => ((window.__cur() || {}).st) || {};
const pickIdx = (field, fallback) => () => {
  const s = curSt();
  return s[field] != null ? s[field] : fallback;
};
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; window.PILOT.mount(); return false; };
// code163: m9 — qua 5 lượt cà khịa thì mở đá luân lưu trong ngõ (tro_luanluu.js).
// Bot đá bằng phím THẬT (hold/tap → KeyboardEvent thật, keyup thật → LU.release):
//  · chờ bà Tư nghiêng người (L.lean ≠ 0) và mèo (quả 4–5) đi hết khung thành;
//  · giữ ←/→ dời tâm ngắm NGƯỢC hướng nghiêng tới |aim| ≥ 0.9 (chổi bà reach 0.45);
//  · giữ Space tới khi lực vào khoảng giữa (power 0.45–0.58) rồi THẢ (keyup).
// o.bad: cố ý đá hỏng — không đọc nghiêng (đá cùng phía bà bay tới → bị cản), thả sớm
// (lực yếu), không chờ mèo → thua, đi qua đường "đá lại ngay" của mini-game.
// o.clumsy: người mới vụng — vẫn đá khéo 60% số quả, còn lại hỏng như bad.
// ch2m6 (Hai bong pho): two bowls slide on the tray with real acceleration
// (story_ch2 tick -> tro_khaypho.step), so policy smoothness = win rate:
//  - good  (default): delegate to policy._ -- pure pursuit, corner slowdowns;
//  - clumsy (first-timer): cruise ~11, brake LATE (only when the bend is right
//    on top), plus a random novice error every 7-13 s (stomp the brake or saw
//    the bars 0.4-0.6 s) -- some runs lose a bowl, some both, some cool down;
//  - bad (reckless): full throttle, no corner slowdown at all.
pol.ch2_phobo = (c, o) => {
  const P = window.PILOT;
  if (!mounted()) return;
  if (!o.bad && !o.clumsy) {
    // người lái êm: thấy xe trước mặt thì thu ga — mỗi cú tông là đổ bát phở
    const p = P.pos();
    let lim = o.max || 11, blockV = null, blockD = 1e9;
    const T = GH.traffic;
    if (T) {
      const sh = Math.sin(p.h), ch = Math.cos(p.h);
      const lists = [T.cars, T.buses, T.scooters, T.cyclos];
      for (let li = 0; li < lists.length; li++) {
        const arr = lists[li];
        for (let i = 0; arr && i < arr.length; i++) {
          const v = arr[i];
          const dx = v.x - p.x, dz = v.z - p.z, d = Math.hypot(dx, dz);
          if (d > 15 || d < 0.5) continue;
          const fw = (dx * sh + dz * ch) / d;
          if (fw < 0.82) continue;                        // ngoài nón trước mặt
          if (Math.abs(dx * ch - dz * sh) > 1.8) continue; // lệch ngang: không cùng làn
          lim = Math.min(lim, Math.max(3.5, (v.cur || 0) + (d - 3) * 1.5));
          if (d < blockD) { blockD = d; blockV = v; }
        }
      }
    }
    const o2 = {}; for (const kk in o) o2[kk] = o[kk]; o2.max = lim;
    P.policy._(c, o2);
    if (blockV && blockD < 8) {                 // sát xe trước: nhả ga / phanh nhẹ
      const vv = blockV.cur || 0;
      P.hold('ArrowUp', p.s < vv); P.hold('ArrowDown', p.s > vv + 1);
    }
    return;
  }
  const p = P.pos();
  const bs = P.beacons();
  if (!bs.length) { P.relAll(); return; }
  bs.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z));
  const t = bs[0];
  let S = window.__ph;
  if (!S) S = window.__ph = { tgt: null, path: null, ri: 0, n: 0, rev: 0, revS: false, j: 5, jk: 0, jtype: 0, jdir: 1 };
  if (!S.path || !S.tgt || Math.hypot(S.tgt.x - t.x, S.tgt.z - t.z) > 2) {
    S.tgt = t; S.path = P.route(p, t); S.ri = 0; S.n = 0;
  }
  if (S.rev > 0) {                       // backing out of a wall
    S.rev -= 1 / 60;
    P.hold('ArrowDown', 0); P.hold('ArrowUp', 1);
    P.hold('ArrowLeft', S.revS); P.hold('ArrowRight', !S.revS);
    return;
  }
  const pts = S.path;
  while (S.ri < pts.length - 1 && Math.hypot(pts[S.ri].x - p.x, pts[S.ri].z - p.z) < 3.5) S.ri++;
  const w = pts[Math.min(S.ri, pts.length - 1)];
  let a = Math.atan2(w.x - p.x, w.z - p.z) - p.h;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  P.hold('ArrowDown', 0); P.hold('Space', 0);
  if (o.clumsy && !o.bad) {
    // novice error state machine: countdown to next jerk, then 0.4-0.6 s of it
    if (S.jk > 0) {
      S.jk -= 1 / 60;
      if (S.jtype === 0) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); }   // stomp brake
      else { P.hold('ArrowUp', 1); P.hold('ArrowDown', 0);
        P.hold('ArrowLeft', S.jdir > 0); P.hold('ArrowRight', S.jdir < 0); } // saw the bars
      return;
    }
    S.j -= 1 / 60;
    if (S.j <= 0) { S.j = 7 + Math.random() * 6; S.jk = 0.4 + Math.random() * 0.2;
      S.jtype = Math.random() < 0.5 ? 0 : 1; S.jdir = Math.random() < 0.5 ? 1 : -1; }
    let v = 11;                                   // brake LATE: only near the bend
    if (Math.abs(a) > 0.55) v = 4.5; else if (Math.abs(a) > 0.25) v = 8;
    P.hold('ArrowUp', p.s < v); P.hold('ArrowDown', p.s > v + 1.5);
    P.hold('ArrowLeft', a > 0.05); P.hold('ArrowRight', a < -0.05);
  } else {
    P.hold('ArrowUp', 1);                  // full throttle, no corner slowdown
    P.hold('ArrowLeft', a > 0.05); P.hold('ArrowRight', a < -0.05);
  }
  if (p.s < 0.8) {                       // pinned against something -> reverse 0.8s
    S.n++;
    if (S.n > 90) { S.n = 0; S.rev = 0.8; S.revS = Math.random() < 0.5; }
  } else S.n = 0;
};
pol.ch2_cuopghe = (c, o) => {
  const P = window.PILOT;
  const s = c.st || {};
  if (!s.cg || !s.cg.G) {                       // walk phase: on foot to the ring
    const b = P.beacons();
    if (b.length) P.drive(b[0], 6, 2); else P.relAll();
    return;
  }
  const cg = s.cg, G = cg.handle ? cg.handle.G : cg.G;
  if (!G || G.over) { P.relAll(); return; }     // over: story replays or wins scene
  const m = G.players[0];
  if (o.bad || m.state !== 'run') { P.relAll(); return; }
  if (G.phase !== 'run' && G.phase !== 'sit') { P.relAll(); return; }   // 'out': people walk off
  // nearest free chair (run: guard it early; sit: dash for it)
  const lat = m.rad * Math.sin(m.ang), sp = m.rad * Math.cos(m.ang);
  let best = null, bd = 1e9;
  for (const ch of G.chairs) {
    if (ch.sitter >= 0) continue;
    const d = Math.hypot(ch.lat - lat, ch.s - sp);
    if (d < bd) { bd = d; best = ch; }
  }
  if (!best) { P.relAll(); return; }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const da = wrap(Math.atan2(best.lat, best.s) - m.ang);
  const dr = 3.0 - m.rad;                        // chairs sit on RING_R = 3.0
  // during 'run' hover ~1.2 m short of the chair (still inside SIT_REACH once
  // the music stops → first Space tap sits before any NPC reactT expires)
  const gap = G.phase === 'run' ? 1.2 : 0.06;
  P.hold('ArrowUp', da > gap); P.hold('ArrowDown', da < -gap);
  P.hold('ArrowRight', dr > 0.15); P.hold('ArrowLeft', dr < -0.15);
  if (G.phase === 'sit' && bd < 1.05) P.tap('Space');
};
let W10 = 0;
pol.ch2_goat = (c, o) => {
  const P = window.PILOT;
  const s = c.st || {};
  if (!s.llOn) { window.O.pick = o.bad ? pickIdx('worstIdx', 1) : pickIdx('okIdx', 0); return; }
  const L = s.ll;
  if (!L || L.done) { P.relAll(); return; }
  // quyết định "vụng" MỘT LẦN MỖI CÚ ĐÁ (policy chạy mỗi frame — random lại
  // mỗi frame sẽ đảo hướng đá giữa chừng); memo theo set:kick
  const rate = o.bad ? 1 : (o.clumsyRate != null ? o.clumsyRate : (o.clumsy ? 0.4 : 0));
  const mk = L.set + ':' + L.kick;
  if (!window.__llSl || window.__llSl.k !== mk) window.__llSl = { k: mk, v: Math.random() < rate };
  const sloppy = window.__llSl.v;
  if (L.phase === 'aim') {
    const catBusy = !!(L.cat && !L.cat.done && !sloppy);   // vụng: không chờ mèo
    if (catBusy || L.lean === 0) { P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); P.hold('Space', 0); return; }
    const tgt = sloppy ? Math.sign(L.lean) : -Math.sign(L.lean);  // vụng đá cùng phía → bà cản
    const need = sloppy ? 0.35 : 0.9;
    const left = tgt < 0 && L.aim > -need, right = tgt > 0 && L.aim < need;
    P.hold('ArrowLeft', left); P.hold('ArrowRight', right);
    if (left || right) P.hold('Space', 0);
    else { P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); P.hold('Space', 1); }
    return;
  }
  if (L.phase === 'power') {
    P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
    const lo = sloppy ? 0.06 : 0.45, hi = sloppy ? 0.24 : 0.58;   // vụng: thả sớm → lực yếu
    if (L.power >= lo && L.power <= hi) P.hold('Space', 0);        // keyup → LU.release
    return;
  }
  P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); P.hold('Space', 0);
};
// code133: m10 cãi nhau trên xe — ride to the shop beacon (default policy) and
// pick the peacemaker line (ok) or, on purpose, the worst one (bad)
// code133: m8 — good play rides the default policy (stops at each row, hold ticks);
// bad play never moves: the 90s timer runs out = fail with the mission's own reason.
pol.ch2_tratttu = (c, o) => {
  const P = window.PILOT;
  if (!mounted()) return;
  if (o.bad) { P.relAll(); return; }
  P.policy._(c, o);
};
})();