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
pol.ch2_ghenhe = (c, o) => { window.O.pick = o.bad ? pickIdx('badIdx', 1) : pickIdx('okIdx', 0); };
// code163: m9 — qua 5 lượt cà khịa thì mở đá luân lưu trong ngõ (tro_luanluu.js).
// Bot đá bằng phím THẬT (hold/tap → KeyboardEvent thật, keyup thật → LU.release):
//  · chờ bà Tư nghiêng người (L.lean ≠ 0) và mèo (quả 4–5) đi hết khung thành;
//  · giữ ←/→ dời tâm ngắm NGƯỢC hướng nghiêng tới |aim| ≥ 0.9 (chổi bà reach 0.45);
//  · giữ Space tới khi lực vào khoảng giữa (power 0.45–0.58) rồi THẢ (keyup).
// o.bad: cố ý đá hỏng — không đọc nghiêng (đá cùng phía bà bay tới → bị cản), thả sớm
// (lực yếu), không chờ mèo → thua, đi qua đường "đá lại ngay" của mini-game.
// o.clumsy: người mới vụng — vẫn đá khéo 60% số quả, còn lại hỏng như bad.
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
pol.ch2_hoplop = (c, o) => {
  window.O.pick = o.bad ? pickIdx('worstIdx', 1) : pickIdx('okIdx', 0);
  window.PILOT.policy._(c, o);
};
// code133: m8 — good play rides the default policy (stops at each row, hold ticks);
// bad play never moves: the 90s timer runs out = fail with the mission's own reason.
pol.ch2_tratttu = (c, o) => {
  const P = window.PILOT;
  if (!mounted()) return;
  if (o.bad) { P.relAll(); return; }
  P.policy._(c, o);
};
})();