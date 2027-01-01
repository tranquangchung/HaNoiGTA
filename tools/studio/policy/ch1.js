// How a competent player rides the chapter 1 missions. Return without driving = wait.
(() => {
const P = window.PILOT, pol = P.policy;
const mounted = () => { const s = GH.player.state; if (s.vehicle && !s.onFoot) return true; P.mount(); return false; };
pol.taxi_map = (c) => { if (!mounted()) return; const s = c.st; P.drive(s.pickPhase ? s.pick : (!s.final && s.waypoint) || s.dest, 11, 2); };
pol.taxi_chain5 = (c, o) => {
  if (!mounted()) return; const s = c.st, q = (c.def.quirks[s.idx] || {}).key, p = c.def.params, b = P.beacons()[0]; if (!b) return;
  const riding = s.stage !== 'pickup';
  const v = o.bad || !riding ? 13 : q === 'sick' ? p.slowCap - 1.5 : q === 'chatty' ? (p.steadyMin + p.steadyMax) / 2 : 15;
  P.drive(b, v, 2);
};
pol.ch3_flood = (c, o) => { if (!mounted()) return; P.drive(c.st.end, o.bad ? 14 : 5, 2); };
// ch1m4 kéo co: one rule — alternate ←→, faster = stronger. good ~5/s wins;
// o.bad ~1.3/s loses (see balance table in tools/keoco_core_test.mjs).
let kcT = 0, kcNext = 0, kcKey = 'L';
// ch1m3 batga: chase on foot, sprint only while stamina allows; Space to lunge.
// o.bad: one deliberate whiff from ~4 m out before playing it properly.
let batgaMissed = false;
pol.ch1_batga = (c, o) => {
  const s = c.st; if (!s || !s.chickens) return;
  const ps = GH.player.state;
  if (ps.vehicle && !ps.onFoot) { P.relAll(); P.tapE(); return; }
  let t = null, bd = 1e9;
  for (const k of s.chickens) {
    if (k.caught) continue;
    const d = Math.hypot(k.x - ps.x, k.z - ps.z);
    if (d < bd) { bd = d; t = k; }
  }
  if (!t) return;
  if (o.bad && !batgaMissed && bd < 4.6) { batgaMissed = true; P.relAll(); P.tap('Space'); return; }
  // direct steer (PILOT.drive routes over the road graph, useless in this mid-block spot)
  GH.player.camera.yaw = Math.atan2(t.x - ps.x, t.z - ps.z) + (P.st.yawFix || 0);
  P.hold('ArrowUp', true);
  P.hold('ShiftLeft', ps.stamina > 15 && bd > 2.4);
  if (bd < (t.stt === 'peck' ? 3.0 : 2.1)) { P.relAll(); P.tap('Space'); }
};
pol.ch1_keoco = (c, o) => {
  const kc = c.st && c.st.kc, G = kc && kc.G; if (!G) return;
  // 'tut': bot phải bấm đủ 6 lần để vào đếm 3-2-1-KÉO (đứng im = chờ vô hạn)
  if (G.phase !== 'pull' && G.phase !== 'tut') { kcT = 0; kcNext = 0; kcKey = 'L'; P.relAll(); return; }
  const rate = o.bad ? 1.3 : 5;
  kcT += 1 / 60;
  if (kcT >= kcNext) {
    kcT = 0; kcKey = kcKey === 'L' ? 'R' : 'L';
    P.tap(kcKey === 'L' ? 'ArrowLeft' : 'ArrowRight');
    kcNext = 1 / rate;
  }
};
})();
