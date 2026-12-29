// Q2 real-play policies — ch8: m36 live (talk only), m37 đi giải quyết (stern ride),
// m38 nhận việc Đại ca (talk only), m39 mang chó đi chơi (dog flee),
// m40 một ngày làm anh Phong (tro_anhphong: quay ← → + thổi còi Space).
// All ch8 choice dialogs are SHUFFLED at runtime → picks match by keyword, never index,
// and every pick is clamped to dlg.ch.length-1 (a 2-choice dialog + index 2 = UILOOP).
// Good/Bad intent: good picks keep viewers up / tension down / outrun the villagers;
// bad picks drain viewers / spike tension / brake into the sandals → required fails.
(() => {
  const P = window.PILOT, pol = P.policy;
  const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
  const riding = () => { const s = GH.player.state; return !!(s.vehicle && !s.onFoot); };
  const pickIdx = (dlg, re) => { const ch = (dlg && dlg.ch) || []; let i = ch.findIndex((t) => re.test(t)); return Math.max(0, Math.min(i < 0 ? 0 : i, ch.length - 1)); };
  const firstPick = (dlg) => Math.min(0, ((dlg && dlg.ch) || []).length - 1);

  pol.ch8_live = (c, o) => {
    o.pick = (dlg) => o.bad
      ? pickIdx(dlg, /ít người quá|nước lã|chuyển tiền trước|hói từ bé|còn tùy hôm nay/)
      : pickIdx(dlg, /Live ngay bây giờ|mọc tóc phân tử|niềm tin|đối chứng|đếm xem tóc/);
    // no driving: viewers only drain while events fire on their own timer
  };

  pol.ch8_stern = (c, o) => {
    o.pick = (dlg) => o.bad
      ? pickIdx(dlg, /Cười toe toét|Rú ga phóng|Vượt luôn/)
      : pickIdx(dlg, /mặt lạnh như tiền|Đi đúng tốc độ|Giang hồ cũng phải/);
    if (!mounted()) return;
    const b = P.beacons();
    // good: under safeSpd 11 → tension decays; bad: 28 → tension hits 1 in ~8 s → fail
    if (b.length) P.drive(b[0], o.bad ? 28 : 10, -1);
  };

  pol.ch8_deal = (c, o) => {
    o.pick = (dlg) => o.bad ? pickIdx(dlg, /Từ chối/) : pickIdx(dlg, /Nhận việc/);
    // talk only; declining re-asks up to maxDecline then fails
  };

  // NÉM DÉP (code164): real-key minigame bot. G lives at st.nd.G; the mount
  // swallows ArrowUp/ArrowDown/Space in capture phase, so PILOT.hold drives it
  // directly. Aim: hold an arrow until G.angle matches the cached solveThrow
  // solution, then hold Space until G.power reaches the solution and release
  // (release = launch). Duck: tap ArrowDown inside the 0.7 s duck window.
  // o.bad = clumsy: never ducks, throws min-power at min angle → loses the
  // segment (story replays it; the mission itself already failed earlier in
  // flee mode at speed 6, so bad runs never reach here in practice).
  let ndActive = false;
  const nemdepBot = (c, o, s) => {
    const nd = s.nd, G = nd && nd.G, mod = nd && nd.mod;
    if (!ndActive) { ndActive = true; P.relAll(); }
    if (!mod || !G || G.over) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 0); P.hold('Space', 0); return; }
    const ph = G.phase;
    if (ph === 'villFly' && G.duckWin && G.duckT <= 0 && !o.bad) P.tap('ArrowDown');
    if (ph !== 'minhAim') { P.hold('ArrowUp', 0); P.hold('ArrowDown', 0); P.hold('Space', 0); return; }
    // cache the solution per aim (solveThrow is a brute-force search)
    const key = G.round + ':' + G.thrower + ':' + G.throwsLeft + ':' + G.down + ':' + (G.trayUp ? 1 : 0);
    if (G.solvedKey !== key) {
      let tgt = null;
      for (const v of G.vill) if (!v.down && (tgt === null || v.s < tgt)) tgt = v.s;
      const sol = tgt === null ? null : mod.solveThrow(G, tgt);
      G.solvedKey = key;
      G.sol = sol || { angle: 55 * Math.PI / 180, power: 1, smash: false };
    }
    const sol = o.bad ? { angle: 0.12, power: 0.25 } : G.sol;
    if (G.power > 0 || G.charging) {
      // charging: release once power reaches the solution
      P.hold('Space', G.power < sol.power - 1e-4);
      return;
    }
    // aiming: trim the angle first, then start charging
    const da = sol.angle - G.angle;
    P.hold('ArrowUp', da > 0.012); P.hold('ArrowDown', da < -0.012);
    if (Math.abs(da) <= 0.012) P.hold('Space', 1);
  };

  pol.ch8_dog = (c, o) => {
    o.pick = (dlg) => o.bad ? pickIdx(dlg, /Phanh lại giải thích/) : pickIdx(dlg, /Vít ga|Bấm còi/);
    const s = c.st;
    if (s.phase === 'meet') return; // choiceless talk — uiTick presses Enter
    if (s.phase === 'nemdep') { nemdepBot(c, o, s); return; }
    if (s.phase === 'nemtalk' || s.phase === 'nemwin') return; // talk — uiTick presses Enter
    ndActive = false;
    if (!mounted()) return;
    // LOI #67: while the pup is unseated in flee phase tickDog freezes the
    // chase (dGoal/villagers/completion) and its re-board gate needs the
    // rider within 13 m of the dog -- but the gate beacon points at the
    // village exit ~170 m away. The pup only boards at startFlee if the bike
    // stays within 7 m of the boarding point and under 4 m/s while it walks
    // up (1.5 m/s, 6 s budget); riding off makes it give up, walk home and
    // stick the mission (the beacon keeps pointing away from it). So chase
    // the pup itself and hold beside it until it climbs on, then ride for
    // the beacon. Headless: st.h is null (static prop dog) -> beacon branch.
    if (s.phase === 'flee' && s.h && !s.h.gone && s.h.st !== 'seat') {
      const d = s.h.grp.position;
      P.drive({ x: d.x, z: d.z }, 8, 2);
      return;
    }
    const b = P.beacons();
    // good: 16 outruns the villagers (7.7–9.2 m/s); bad: 6 gets caught every cycle → 3 misses → fail
    if (b.length) P.drive(b[0], o.bad ? 6 : 16, -1);
  };

  pol.tro_anhphong = (c, o) => {
    // m40 dream junction: real keys only — hold ← → to turn, tap Space to whistle.
    // good: aim at violators (b.viol) only → catches 10, wins.
    // bad: whistle only compliant riders + let violators slip → deterministic loss.
    o.pick = o.bad
      ? (dlg) => pickIdx(dlg, /Ờ|để anh xem đã/)
      : (dlg) => pickIdx(dlg, /Cất đi|Ký vào đây/);
    const s = c.st;
    if (!s || s.over || !s.j) return;
    if (s.stage !== 'play' && s.stage !== 'chase') { P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); return; }
    let tgt = null, bd = 1e9;
    for (const b of s.bikes || []) {
      const st8 = b.state === 'run' || (s.stage === 'chase' && b.state === 'cargo');
      if (!st8 || b.caught) continue;
      // clumsy bot whistles ONLY compliant riders (wrong-whistle penalty) and lets
      // every violator slip (slip penalty) → trust drains → deterministic loss
      if (o.bad) { if (b.viol || b.kind === 'cargo') continue; }
      else if (!b.viol && b.kind !== 'cargo') continue; // good bot ignores compliant riders
      const p = b.g && b.g.position;
      if (!p) continue;
      const d = Math.hypot(p.x - s.j.x, p.z - s.j.z);
      if (d < bd) { bd = d; tgt = b; }
    }
    if (!tgt) { P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); return; }
    const p = tgt.g.position;
    const want = Math.atan2(p.x - s.j.x, p.z - s.j.z);
    let da = want - s.yaw;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    P.hold('ArrowLeft', da > 0.04);
    P.hold('ArrowRight', da < -0.04);
    if (Math.abs(da) < 0.22 && bd < 44) {
      P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
      P.tap('Space');
    }
  };

  // LOI#17: policy/ch9.js is injected AFTER this file and wraps PILOT.uiTick as
  // `(pick) => _uiTick(window.PICK || pick)`, and window.PICK returns 0 for any
  // mission state without st.optsNow (a ch2/ch10-only field). Every ch8 dialog
  // pick was therefore forced to option 1 — ch8m36 live won only when the
  // shuffle happened to put the good line first (R2 FAILED 3/3; R3 flaky).
  // Defend by wrapping uiTick HERE, one layer below ch9's wrapper, so this still
  // sees every call: for ch8 missions with an open choice dialog, hand the
  // original uiTick the policy's own o.pick (keyword-matched, shuffle-proof)
  // instead of the hijacked argument. Non-ch8 missions pass through untouched;
  // with no ch9.js loaded this is a no-op (o.pick already reaches uiTick).
  const _ui8 = P.uiTick;
  P.uiTick = (pick) => {
    try {
      const c = window.__cur && window.__cur();
      const O = window.O;
      if (c && c.def && /^ch8_/.test(String(c.def.type || '')) && O && typeof O.pick === 'function') {
        const u = P.ui();
        if (u && u.dlg && u.dlg.ch && u.dlg.ch.length) return _ui8.call(P, O.pick);
      }
    } catch (e) { /* fall through to the passed-in pick */ }
    return _ui8.call(P, pick);
  };
})();