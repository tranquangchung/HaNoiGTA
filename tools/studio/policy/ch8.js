// Q2 real-play policies — ch8: m36 kho báu (key minigame), m37 flycam dây điện (one-button drone),
// m38 rồng rắn lên mây (snake), m39 trai phố về làng (sandal fight),
// m40 ba gác đồng nát (block stacker).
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

  // FLYCAM DÂY ĐIỆN (m37): real-key one-button bot. G lives at st.G; rules proved in
  // tools/flycam_sim.mjs (hover bot wins 200/200 seeds in ~24 s, zero crashes).
  // Good: hover — tap Space when below the next gap's centre while already sinking.
  // Bad: random taps → crash, respawn at the last checkpoint (÷5), never stuck.
  pol.ch8_flycam = (c, o) => {
    const s = c.st, G = s && s.G;
    const u = P.ui && P.ui();
    if (!G || s.over || G.over || (u && u.dlg)) { P.relAll(); return; }
    if (G.crashT > 0) { P.relAll(); return; }
    if (o.bad) { if (Math.random() < 0.05) P.tap('Space'); return; }
    const g = G.gaps[Math.min(G.passed, G.gaps.length - 1)];
    if (G.wait || (G.y < g.y - 0.35 && G.vy < 0.3)) P.tap('Space');
  };

  // RỒNG RẮN (m38): arrow-key snake bot; same brain as tools/rongran_rules.mjs.
  // G lives at st.G; turns go through real key taps (mission swallows arrows in
  // capture). Good: chase the nearest kid (lead panicked runners, keep tail
  // clearance, commit when close). Bad: dive at the fence — crashes in place,
  // replays from there, never stuck (there is no fail state).
  const RR_DIRS = [[0, -1, 'ArrowUp'], [0, 1, 'ArrowDown'], [1, 0, 'ArrowRight'], [-1, 0, 'ArrowLeft']];
  const rrClear = (G, dx, dz) => {
    let last = 0;
    for (const d of [0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6, 6.4]) {
      const x = G.head.x + dx * d, z = G.head.z + dz * d;
      if (Math.abs(x) > G.hl - 0.35 || Math.abs(z) > G.hl - 0.35) return last;
      for (const o of G.obst) if (Math.hypot(x - o.x, z - o.z) < o.r + 0.28) return last;
      for (let i = 2; i < G.tail.length; i++) if (Math.hypot(x - G.tail[i].x, z - G.tail[i].z) < 0.85) return last;
      last = d;
    }
    return last;
  };
  pol.ch8_rongran = (c, o) => {
    const G = c.st && c.st.G;
    if (!G || G.over || G.phase !== 'play') return;
    let tx, tz, need;
    if (o.bad) { tx = Math.abs(G.head.x) > Math.abs(G.head.z) ? Math.sign(G.head.x) * 20 : G.head.x; tz = Math.abs(G.head.x) > Math.abs(G.head.z) ? G.head.z : Math.sign(G.head.z || 1) * 20; need = 0; }
    else {
      let tgt = null, best = 1e9;
      for (const k of G.kids) {
        const lead = k.beo ? 0.3 : 0.7;
        const px = k.x + Math.sin(k.h) * k.spd * lead, pz = k.z + Math.cos(k.h) * k.spd * lead;
        let near = 99;
        for (let i = 2; i < G.tail.length; i++) near = Math.min(near, Math.hypot(px - G.tail[i].x, pz - G.tail[i].z));
        const d = Math.hypot(px - G.head.x, pz - G.head.z) * (k.beo ? 0.25 : 1) + (near < 1.6 ? 6 : 0);
        if (d < best) { best = d; tgt = { x: px, z: pz }; }
      }
      if (!tgt) { P.relAll(); return; }
      tx = tgt.x; tz = tgt.z;
      need = Math.hypot(tx - G.head.x, tz - G.head.z) < 8 ? 1.6 : 4.8;
    }
    let pick = null, pb = 1e9;
    for (const [dx, dz] of RR_DIRS) {
      if (dx === -G.dir.x && dz === -G.dir.z) continue;
      if (rrClear(G, dx, dz) < need) continue;
      let d = Math.hypot(tx - (G.head.x + dx * 4.5), tz - (G.head.z + dz * 4.5));
      if (dx === G.dir.x && dz === G.dir.z) d -= 1.0;
      if (d < pb) { pb = d; pick = [dx, dz]; }
    }
    if (!pick && !o.bad) {
      for (const [dx, dz] of RR_DIRS) {
        if (dx === -G.dir.x && dz === -G.dir.z) continue;
        const cl = rrClear(G, dx, dz);
        const d = Math.hypot(tx - (G.head.x + dx * 4.5), tz - (G.head.z + dz * 4.5)) - cl * 2.5;
        if (d < pb) { pb = d; pick = [dx, dz]; }
      }
    }
    if (!pick) return;
    for (const [dx, dz, key] of RR_DIRS) if (dx === pick[0] && dz === pick[1] && (dx !== G.dir.x || dz !== G.dir.z)) P.tap(key);
  };

  // NÉM DÉP (code164): real-key minigame bot. G lives at st.nd.G; the mount
  // swallows ArrowUp/ArrowDown/Left/Right/Space in capture phase, so PILOT.hold
  // drives it directly. Aim: hold an arrow until G.angle matches the cached
  // solveThrow solution, then hold Space until G.power reaches the solution and
  // release (release = launch). Dodge: 0.25 s after a sandal starts flying,
  // hold ArrowRight (screen right = −s) and run; release once it lands.
  // o.bad = clumsy: never dodges, throws min-power at min angle → loses the
  // segment (story replays it; the mission itself already failed earlier in
  // flee mode at speed 6, so bad runs never reach here in practice).
  let ndActive = false, ndFly = 0;
  const nemdepBot = (c, o, s) => {
    const nd = s.nd, G = nd && nd.G, mod = nd && nd.mod;
    if (!ndActive) { ndActive = true; P.relAll(); }
    if (!mod || !G || G.over) { P.hold('ArrowUp', 0); P.hold('ArrowDown', 0); P.hold('ArrowRight', 0); P.hold('Space', 0); return; }
    const ph = G.phase;
    // chạy né: phản ứng 0.25 s (15 tick), giữ ArrowRight tới khi dép đáp
    if (ph === 'villFly') {
      ndFly += 1 / 60;
      if (!o.bad && ndFly >= 0.25) P.hold('ArrowRight', 1);
    } else {
      ndFly = 0;
      P.hold('ArrowRight', 0);
    }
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

  // BA GÁC ĐỒNG NÁT (m40): block stacker. G lives at st.G with cells/hit helpers
  // attached (same brain as tools/dn_sim.mjs: on each spawn score every
  // (rotation, column) landing — clears > holes > height > bumpiness — then
  // steer with real arrow taps; the mission swallows arrows in capture).
  // Closed loop: taps move 1 cell/frame (no DAS drift, the piece does not fall
  // mid-maneuver); a wall kick or an overhang derailing the plan triggers a
  // column replan at the current row, so a blocked slide never locks junk.
  // o.bad = clumsy: random column/rotation → tops out, mission replays in place.
  const dnW = 10, dnH = 16;
  let dG = null, dN = -1, dPhase = 0, dRot = 0, dTx = 3, dRotK = 0, dStall = 0, dLastX = 3;
  const dnScore = (g, rows) => {
    let holes = 0, agg = 0; const hs = [];
    for (let x = 0; x < dnW; x++) {
      let seen = false, h2 = 0;
      for (let y = 0; y < dnH; y++) { if (g[y][x]) { if (!seen) { seen = true; h2 = dnH - y; } } else if (seen) holes++; }
      agg += h2; hs.push(h2);
    }
    let bump = 0; for (let x = 0; x + 1 < dnW; x++) bump += Math.abs(hs[x] - hs[x + 1]);
    return rows * 9 - holes * 7.5 - agg * 0.45 - bump * 0.35;
  };
  const dnLand = (G, t, r, x, y0) => {   // drop (t,r,x) from row y0 → score of the landing
    let y = y0; while (!G.hit(t, r, x, y + 1)) y++;
    const g2 = G.grid.map((row) => row.slice());
    for (const [cx, cy] of G.cells(t, r)) {
      const gx = x + cx, gy = y + cy;
      if (gx >= 0 && gx < dnW && gy >= 0 && gy < dnH) g2[gy][gx] = 1;
    }
    return dnScore(g2, g2.filter((row) => row.every((v) => v)).length);
  };
  const dnReach = (G, t, r, x0, x1, y) => {   // can the piece slide x0→x1 along row y unblocked?
    const s = x1 > x0 ? 1 : -1;
    for (let x = x0; x !== x1; x += s) if (G.hit(t, r, x + s, y)) return false;
    return true;
  };
  // BA GÁC ĐỒNG NÁT (m40): REAL-physics stacking (tro_xepdo.js), not a block puzzle.
  // The bot reads the mission's WRITTEN slot list (st.api.nextSlot → st.api.SLOTS),
  // no landing computation: aim at the slot centre, rotation 0, drop. Steering uses
  // real keys (the mission swallows arrows in capture phase): ←→ HOLD slides the
  // hook at 0.5 m/s, ↑ taps one 90° quarter-turn (gated on rotT convergence),
  // Space drops once slide error ≤1.5 cm AND the hook angle has settled. During
  // settle/wincheck/clear/won all keys are released and the bot just waits.
  // o.bad = clumsy: random spot/rotation until the 4th hỏng forces the re-stack
  // (the mission's "lose" — it replays in place, never K.fails), then plays clean
  // and wins, so a BAD run still proves lose→retry→win.
  let xG = null, xN = -1, xPlan = null, xK = 0, xJ = 0, xResc = 0;
  pol.ch8_dongnat = (c, o) => {
    const st = c.st, G = st && st.G, api = st && st.api;
    if (!G || !api || st.over) { xG = null; P.relAll(); return; }
    if (G !== xG) { xG = G; xN = -1; xPlan = null; xResc = 0; P.relAll(); }
    if (st.endT > 0) { P.relAll(); P.tap('Enter'); return; }   // skip the 5 s ending
    if (G.phase === 'clear') xResc = 1;
    if (G.phase !== 'aim' || G.held < 0) { P.relAll(); return; }   // settle/wincheck/clear/won
    const TAU = Math.PI * 2, Q = Math.PI / 2;   // one ↑ tap = 90°, 4 taps = full circle
    if (G.spawnN !== xN) {   // new item: pick the plan (clumsy until the first re-stack)
      xN = G.spawnN; xJ = 0;
      if (o.bad && !xResc) {
        xPlan = { u: (Math.random() * 2 - 1) * api.HOOK_SPAN * 0.95, rot: (Math.random() * 4 | 0) * Q };
      } else {
        const s = api.nextSlot(G);   // written slot list — aim its centre, never rotate
        xPlan = s ? { u: (s.x0 + s.x1) / 2, rot: 0 } : { u: 0, rot: 0 };
      }
      xK = Math.round(((((xPlan.rot - G.hookRot) % TAU) + TAU) % TAU) / Q) % 4;
    }
    const du = xPlan.u - G.hookU;
    P.hold('ArrowLeft', du < -0.015); P.hold('ArrowRight', du > 0.015);
    if (xJ < xK && Math.abs(G.rotT - G.hookRot) < 1e-3) { P.tap('ArrowUp'); xJ++; }
    if (xJ >= xK && Math.abs(du) <= 0.015 && Math.abs(G.rotT - G.hookRot) < 1e-3) { P.relAll(); P.tap('Space'); }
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