// In-page autopilot: presses real key events, steps the real sim, no teleport while a mission runs.
(() => {
const K = (code, type) => window.dispatchEvent(new KeyboardEvent(type || 'keydown', { code, key: code, bubbles: true, cancelable: true }));
const tap = (c) => { K(c); K(c, 'keyup'); };
const held = {}; let quiet = false; const hold = (c, on) => { if (quiet && on) return; if (!!held[c] !== !!on) { held[c] = !!on; K(c, on ? 'keydown' : 'keyup'); } };
const relAll = () => { for (const c in held) hold(c, false); };
const G = () => window.GH, ps = () => G().player.state, veh = () => ps().vehicle && !ps().onFoot ? ps().vehicle : null;
const pos = () => { const v = veh(); return v ? { x: v.state.x, z: v.state.z, h: v.state.heading, s: v.state.speed || 0 } : { x: ps().x, z: ps().z, h: ps().heading || 0, s: 0 }; };
let adj = null;
function route(a, b) {
  const R = G().city.roads, N = R.nodes;
  if (!adj) { adj = N.map(() => []); for (const e of R.edges) { const L = Math.hypot(N[e.a].x - N[e.b].x, N[e.a].z - N[e.b].z); adj[e.a].push([e.b, L]); adj[e.b].push([e.a, L]); } }
  const ne = (p) => { let o = null, bd = 1e9; for (const e of R.edges) { const A = N[e.a], B = N[e.b], dx = B.x - A.x, dz = B.z - A.z, t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1))), q = { x: A.x + dx * t, z: A.z + dz * t }, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; o = { e, q, d }; } } return o; };
  const sa = ne(a), sb = ne(b), D = N.map(() => 1e9), P = N.map(() => -1), Q = new Set(), len = (u, q) => Math.hypot(N[u].x - q.x, N[u].z - q.z);
  if (sa.e === sb.e) return [sa.q, sb.q, { x: b.x, z: b.z }];
  for (const u of [sa.e.a, sa.e.b]) { D[u] = len(u, sa.q); Q.add(u); }
  while (Q.size) { let u = -1; for (const q of Q) if (u < 0 || D[q] < D[u]) u = q; Q.delete(u); for (const [v, w] of adj[u]) if (D[u] + w < D[v]) { D[v] = D[u] + w; P[v] = u; Q.add(v); } }
  const t = D[sb.e.a] + len(sb.e.a, sb.q) < D[sb.e.b] + len(sb.e.b, sb.q) ? sb.e.a : sb.e.b;
  let r = []; for (let u = t; u >= 0; u = P[u]) r.unshift({ x: N[u].x, z: N[u].z });
  if (sa.d > 2) r.unshift(sa.q); r.push(sb.q);
  r.push({ x: b.x, z: b.z }); return r;
}
// VIEC round 2: read the LOGIC destination list (story beaconInfo via debug.beacons())
// instead of scanning the scene for beam shapes — markers are flags/paint now, they
// carry no userData.pulse. Fallback to the old scan keeps other harnesses working.
const beacons = () => { try { const b = G().story.debug.beacons(); if (b && b.length) return b; } catch (e) { /* no story addon */ } const o = []; G().scene.traverse((n) => { if (n.userData && n.userData.pulse) o.push(n); }); return o.map((n) => ({ x: n.position.x, z: n.position.z })); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const st = { tgt: null, path: null, stuck: 0, rev: 0, crashes: 0, acc: 0 };
function drive(t, max, stopR) {
  const p = pos(); if (!st.tgt || Math.hypot(st.tgt.x - t.x, st.tgt.z - t.z) > 2) { st.tgt = t; st.path = route(p, t); }
  const D = Math.hypot(t.x - p.x, t.z - p.z);
  // pure pursuit: project on the polyline, aim a look-ahead distance further along it
  if (!st.poly || st.polyFor !== st.path) { st.poly = [{ x: p.x, z: p.z }].concat(st.path); st.polyFor = st.path; st.seg = 0; }
  const Y = st.poly; let bi = st.seg, bt = 0, bd = 1e9;
  for (let i = st.seg; i < Math.min(Y.length - 1, st.seg + 3); i++) { const dx = Y[i + 1].x - Y[i].x, dz = Y[i + 1].z - Y[i].z, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((p.x - Y[i].x) * dx + (p.z - Y[i].z) * dz) / L2)); const d = Math.hypot(Y[i].x + dx * t - p.x, Y[i].z + dz * t - p.z); if (d < bd) { bd = d; bi = i; bt = t; } }
  st.seg = bi; if (bd > 25) st.tgt = null;
  const ahead = (L) => { let i = bi, x = Y[i].x + (Y[i + 1].x - Y[i].x) * bt, z = Y[i].z + (Y[i + 1].z - Y[i].z) * bt; while (i < Y.length - 1) { const d = Math.hypot(Y[i + 1].x - x, Y[i + 1].z - z); if (d >= L) return { x: x + (Y[i + 1].x - x) * L / d, z: z + (Y[i + 1].z - z) * L / d }; L -= d; x = Y[i + 1].x; z = Y[i + 1].z; i++; } return { x, z }; };
  const w = ahead(4 + p.s * 0.55), a = wrap(Math.atan2(w.x - p.x, w.z - p.z) - p.h);
  let v = max; const f1 = ahead(8 + p.s * 1.1), a1 = Math.abs(wrap(Math.atan2(f1.x - p.x, f1.z - p.z) - p.h)); if (Math.abs(a) > 0.9) v = 3; else if (a1 > 0.3) v = Math.min(v, Math.max(5, 15 - a1 * 12));
  if (D < 25) v = Math.min(v, 2 + D * 0.3); if (D < (stopR || 3)) v = 0;
  if (!veh()) { if (st.yawFix == null) calibrateFoot(); // on foot: camera-relative; aim the camera at the target
    const cam = G().player.camera; cam.yaw = st.yawFix != null ? Math.atan2(w.x - p.x, w.z - p.z) + st.yawFix : cam.yaw; hold('ArrowUp', D > (stopR || 1.5)); hold('ArrowLeft', 0); hold('ArrowRight', 0); hold('ShiftLeft', max > 3); return D; }
  if (st.rev > 0) { st.rev -= 1 / 60; hold('ArrowUp', 0); hold('ArrowDown', 1); hold('ArrowLeft', st.revS); hold('ArrowRight', !st.revS); if (st.rev <= 0) { st.tgt = null; st.dod = 1.6; } return D; }
  // after backing off a tree or pole: pass it on one side instead of hitting it again
  if (st.dod > 0) { st.dod -= 1 / 60; hold('ArrowDown', 0); hold('Space', 0); hold('ArrowUp', p.s < 5); hold('ArrowLeft', st.dod > 0.8 && !st.revS); hold('ArrowRight', st.dod > 0.8 && st.revS); return D; }
  hold('ArrowDown', p.s > v + 1.5); hold('ArrowUp', p.s < v); hold('ArrowLeft', a > 0.05); hold('ArrowRight', a < -0.05); hold('Space', p.s > v + 4);
  if (v > 1 && Math.abs(p.s) < 0.6) { st.stuck += 1 / 60; if (st.stuck > 1.5) { st.stuck = 0; st.rev = 1.2; st.revS = Math.random() < 0.5; st.crashes++; Pl.trace.push('  STUCK at ' + p.x.toFixed(1) + ',' + p.z.toFixed(1) + ' by ' + (G().city.colliders.query(p.x, p.z, 1.5) || []).slice(0, 3).map((c) => JSON.stringify(c).slice(0, 170)).join(' ')); } } else st.stuck = 0;
  return D;
}
function calibrateFoot() { // find yaw offset: hold W, see where we go
  const c = G().player.camera, a = pos(), y0 = c.yaw; K('ArrowUp'); for (let i = 0; i < 40; i++) window.__step(1 / 60); K('ArrowUp', 'keyup'); const b = pos();
  if (Math.hypot(b.x - a.x, b.z - a.z) > 0.3) st.yawFix = y0 - Math.atan2(b.x - a.x, b.z - a.z); }
const Pl = window.PILOT = { st, tap, hold, relAll, pos, drive, beacons, route, log: [], trace: [], calibrateFoot,
  ui() { const vis = (id) => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none' ? e : null; };
    const d = vis('st-dlg'); const c = d && vis('st-d-ch');
    return { dlg: d ? { sp: document.getElementById('st-d-sp').textContent, tx: document.getElementById('st-d-tx').textContent, ch: c ? [...c.children].map((o) => o.textContent) : null } : null, phay: !!(G().phay && G().phay.busy()) }; },
  frames(dt) { for (const a of G().addons) if (a.frame) a.frame(dt); },
  tapE() { relAll(); K('KeyE'); window.__step(1 / 60); window.__step(1 / 60); K('KeyE', 'keyup'); window.__step(1 / 60); },
  mount() { const v = G().startVehicle; if (!v || veh()) return; const p = pos(); if (Math.hypot(v.state.x - p.x, v.state.z - p.z) < 1.9) Pl.tapE(); else { const w = v.state, c = G().player.camera; if (st.yawFix == null) calibrateFoot(); c.yaw = Math.atan2(w.x - p.x, w.z - p.z) + (st.yawFix || 0); hold('ArrowUp', 1); hold('ArrowLeft', 0); hold('ArrowRight', 0); hold('ArrowDown', 0); } },
  // one tick: UI if open, else policy; returns sim seconds advanced
  uiTick(pick) { const u = Pl.ui();
    if (u.phay) { Pl.frames(0.5); window.__phn = (window.__phn || 0) + 1; for (const a of G().addons) if (a.id === 'phay' && a.update) a.update(0.5); tap('Enter'); return true; }
    if (u.dlg) { Pl.frames(0.5); const u2 = Pl.ui(); if (u2.dlg && u2.dlg.ch && u2.dlg.ch.length) { const i = pick(u2.dlg); Pl.log.push('CH ' + u2.dlg.sp + ': ' + u2.dlg.tx.slice(0, 90) + ' || ' + u2.dlg.ch.map((c, j) => (j === i ? '>>' : '') + c).join(' | ')); tap('Digit' + (i + 1)); } else tap('Enter'); return true; }
    return false; },
  play(o) { // o: {id, prev, T, wallMs, pick, policy, max}
    const D = G().story.debug, t0 = performance.now(); o = o || {};
    let sim = o.sim || 0; let n = 0;
    while (performance.now() - t0 < (o.wallMs || 20000)) {
      // frame mode (fmode.js): frame() already runs addons.frame every fake
      // frame — the 30-tick Pl.frames(0.5) top-up would double-advance them
      if (++n % 30 === 0 && !(window.__step && window.__step.__fm)) Pl.frames(0.5);
      const f = D.info();
      if (f.done.indexOf(o.id) >= 0 && f.phase === 'idle') return { r: 'WON', sim };
      if (o.seen && f.phase === 'idle' && !f.cur) return { r: 'FAILED', sim };
      // dialogs opened by init() are visible before the policy's first frame:
      // let the policy register o.pick on this frame so picks are never random
      if (o.pick == null && Pl.ui().dlg) { const c = window.__cur(); quiet = true; try { if (c) (Pl.policy[c.def.type] || Pl.policy._)(c, o); } finally { quiet = false; } }   // left arrow = previous line
      if (Pl.uiTick(o.pick || (() => Math.floor(Math.random() * 3)))) { relAll(); if (n > 200000) return { r: 'UILOOP', sim }; continue; }
      if (f.phase === 'intro') { Pl.frames(0.5); tap('Enter'); continue; }
      if (f.phase === 'card') { tap('Enter'); continue; }
      if (ps().dead) { relAll(); st.tgt = null; }
      if (f.phase === 'active') { o.seen = true; const c = window.__cur(); (Pl.policy[c.def.type] || Pl.policy._)(c, o); }
      else if (f.phase === 'idle' && f.giverPos) { const p = pos(), d = Math.hypot(p.x - f.giverPos.x, p.z - f.giverPos.z); if (f.nearGiver) { relAll(); tap('KeyQ'); } else if (veh() && d < 9) { hold('ArrowUp', 0); hold('ArrowLeft', 0); hold('ArrowRight', 0); hold('Space', 1); if (p.s < 0.8) { hold('Space', 0); Pl.tapE(); } } else { hold('Space', 0); if (!veh() && d > 25) Pl.mount(); else drive(f.giverPos, 9, 2); } }
      if (!Pl.hooked) { Pl.hooked = true; const h = G().hud, t0 = h.toast; h.toast = function (vi, en, c) { Pl.trace.push('  [' + (Pl.simT || 0).toFixed(0) + 's] TOAST ' + vi); return t0.apply(this, arguments); }; }
      window.__step(1 / 60); sim += 1 / 60; o.sim = Pl.simT = sim;
      // chunk knob (studio): hand control back mid-mission so the harness can
      // snapshot short missions that would otherwise finish inside one call
      if (o.chunk && sim >= o.chunk) return { r: 'MORE', sim };
      if (f.phase === 'active' && sim >= (Pl.nextT || 0)) { Pl.nextT = sim + 3; const p = pos(), b = beacons(), e = document.getElementById('st-panel'), s = D.state() || {}; delete s.type; Pl.trace.push(sim.toFixed(0) + 's (' + p.x.toFixed(0) + ',' + p.z.toFixed(0) + ') v' + p.s.toFixed(1) + (veh() ? '' : ' foot') + ' tgt ' + (b.length ? Math.min(...b.map((q) => Math.hypot(q.x - p.x, q.z - p.z))).toFixed(0) + 'm/' + b.length : '-') + ' ' + JSON.stringify(s, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v).slice(0, 260)); }
      if (sim > (o.T || 600)) return { r: 'TIMEOUT', sim };
    }
    return { r: 'MORE', sim };
  },
  policy: { _(c, o) { const p = pos(), b = beacons(); if (!b.length) { relAll(); return; } if (!veh() && !o.foot) { Pl.mount(); return; } b.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z)); drive(st.lock && b.find((q) => Math.hypot(q.x - st.lock.x, q.z - st.lock.z) < 1) || (st.lock = b[0]), o.max || 11, 2); },
    // ch3_wave (Sóng xanh): a full stop >1s after rolling = fail (stopHold 1.0, decays
    // 1.5x while moving), crossing on red = fail, dismount = fail. No route graph here —
    // the mission is one straight row: pure pursuit along the centerline. Green (or amber
    // with time to clear): straight-line pursuit, capped at 7 m/s inside 40m of the gate
    // so a phase flip never finds us fast AND close. Red / non-committable amber:
    // see-saw hover around an anchor 10m before the line — bleed speed, then alternate
    // forward (W ~1.15) and reverse (S ~0.9) bursts: |v| dips under 0.5 only for ~0.15s
    // transitions (stopT sawtooth stays ~0.2, far below 1.0) and drift is bounded ±0.5m
    // around the anchor, so the line is never reached whatever speed the flip happened at.
    ch3_wave(c, o) {
      const S = c.st || {}, p = pos(), v = Math.abs(p.s || 0);
      if (!veh()) { relAll(); if (!S.moved) Pl.mount(); return; }
      const b = beacons(); if (!b.length) { relAll(); return; }
      b.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z));
      const gates = S.gates || [], g = gates[S.gate || 0];
      const rowZ = S.rowZ != null ? S.rowZ : (g && g.z != null ? g.z : p.z);
      if (g && g.x > p.x + 0.5) {
        let s = 'green';
        try { s = G().traffic.lightsAt(g.x, g.pz != null ? g.pz : g.z, 8) || 'green'; } catch (e) {}
        const dx = g.x - p.x, cap = dx < 40 ? 7 : (o.max || 13);
        if (s === 'red' || (s === 'amber' && dx > Math.min(v, cap) * 2.0)) {
          const err = p.x - (g.x - 10);
          const a = wrap(Math.atan2(Math.max(dx, 1), rowZ - p.z) - p.h);
          hold('ArrowLeft', a > 0.06); hold('ArrowRight', a < -0.06);
          if (v > 1.6) { hold('ArrowUp', 0); hold('ArrowDown', 1); }            // bleed entry speed
          else if (err < 0) { hold('ArrowUp', v < 1.2); hold('ArrowDown', 0); } // forward toward anchor
          else { hold('ArrowUp', 0); hold('ArrowDown', v < 0.9); }              // brake/reverse back
          return;
        }
        hold('ArrowUp', v < cap); hold('ArrowDown', 0);
        const la = Math.min(b[0].x, p.x + 5 + v * 0.5);
        const a = wrap(Math.atan2(la - p.x, rowZ - p.z) - p.h);
        hold('ArrowLeft', a > 0.06); hold('ArrowRight', a < -0.06);
        return;
      }
      relAll();
    },
    // ch1m5 (taxi_chain5): passenger quirks only bite while riding. The 476s
    // stall (/tmp/q5_1m5_b1): policy _ cruised the 247m leg at 13 m/s, the sick
    // passenger (slowCap 9) broke the chain ~45m in, forever. Cap cruise at
    // slowCap-2 for the whole leg. Zone gates all need s<9; drive()'s D<25 rule
    // already bleeds below 9 by ~23m, so approach needs no extra cap — and the
    // gate fires at D<10 before the 2..3 m/s chatty band can accumulate.
    taxi_chain5(c, o) {
      const S = c.st || {}, p = pos(), b = beacons();
      if (!b.length) { relAll(); return; }
      if (!veh() && !o.foot) { Pl.mount(); return; }
      const P = (c.def && c.def.params) || {};
      const q = ((c.def && c.def.quirks) || [])[S.idx] || {};
      let max = o.max || 11;
      if ((S.stage === 'drop' || S.stage === 'tea') && q.key === 'sick')
        max = Math.min(max, (P.slowCap != null ? P.slowCap : 9) - 2);
      b.sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.z, n.z - p.z));
      drive(b[0], max, 2);
    } },
};
// Per-mission skill lives in policy/*.js: PILOT.policy['<type>'] = (cur, o) => {...}; cur = {def, st}, o.bad = play carelessly.
})();
