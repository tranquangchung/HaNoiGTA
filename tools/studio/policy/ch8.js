// Q2 real-play policies — ch8: m36 kho báu (key minigame), m37 đi giải quyết (stern ride),
// m38 nhận việc Đại ca (talk only), m39 trai phố về làng (sandal fight),
// m40 đinh tặc (chase the nail scatterer).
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

  // KHO BÁU HỒ TÂY (m36): real-key minigame bot. Rules live in tro_khobau.js and are
  // exposed on st.api (plan/press/KINDS). plan(G) scans the next ~2.6 s of swings and
  // returns {dt,k,pts} for the best catch; the bot presses real Space exactly on the
  // frame where dt===0 and the haul is worth it (same strategy the node test proved:
  // 1050 pts in ~17 s). o.bad = clumsy: mashes Space at random → misses, round times
  // out and replays in place (mission itself never K.fails on time-out).
  pol.ch8_khobau = (c, o) => {
    const s = c.st, G = s && s.G, api = s && s.api;
    const u = P.ui && P.ui();
    if (!G || !api || s.over || (u && u.dlg)) { P.relAll(); return; }
    if (G.phase !== 'swing') return;
    if (o.bad) { if (Math.random() < 0.006) P.tap('Space'); return; }   // clumsy: random drops
    const at = api.aim(G, G.th), val = (q) => api.KINDS[q.k].pts * Math.min(1, 1.2 * api.KINDS[q.k].v / 3 + 0.3);
    if (!at) return;
    let best = 0;                                                        // the best thing this swing can reach
    for (let a = -api.AMP; a <= api.AMP; a += 0.03) { const q = api.aim(G, a); if (q) best = Math.max(best, val(q)); }
    if (val(at) >= best * 0.95) P.tap('Space');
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

  pol.ch8_lang = (c, o) => {
    const s = c.st;
    if (s.phase === 'nemdep') { nemdepBot(c, o, s); return; }
    ndActive = false;
    if (s.phase !== 'go' || !mounted()) return;   // talks: uiTick presses Enter
    const b = P.beacons();
    if (b.length) P.drive(b[0], 16, -1);
  };

  pol.ch8_dinhtac = (c, o) => {
    // ride to the shop, then follow the thief; swerve off any nail strip right ahead
    const s = c.st;
    if (!mounted()) return;
    if (s.phase === 'go') { const b = P.beacons(); if (b.length) P.drive(b[0], 16, -1); return; }
    if (s.phase !== 'duoi' || !s.th) { P.relAll(); return; }
    if (o.bad) { P.relAll(); return; }                 // stands still: he gets away
    const v = GH.player.state.vehicle.state, h = v.heading;
    let tx = s.th.x + Math.sin(s.th.h) * 2, tz = s.th.z + Math.cos(s.th.h) * 2;
    for (const n of s.nails) {
      if (!n.live) continue;
      const dx = n.x - v.x, dz = n.z - v.z, f = Math.sin(h) * dx + Math.cos(h) * dz, l = Math.cos(h) * dx - Math.sin(h) * dz;
      if (f > 0 && f < 11 && Math.abs(l) < 1.6) { const k = l > 0 ? -2 : 2; tx = n.x + Math.cos(h) * k; tz = n.z - Math.sin(h) * k; break; }
    }
    let e = Math.atan2(tx - v.x, tz - v.z) - h; e = Math.atan2(Math.sin(e), Math.cos(e));
    if (s.gap > 40 || Math.abs(e) > 1.3) { P.drive({ x: tx, z: tz }, 17, -1); return; }
    const sp = Math.abs(v.speed), max = Math.abs(e) > 0.5 ? 6 : 17;      // close in: steer straight at him
    P.hold('ArrowUp', sp < max); P.hold('ArrowDown', false); P.hold('Space', sp > max + 3);
    P.hold('ArrowLeft', e > 0.05); P.hold('ArrowRight', e < -0.05);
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