// Chapter 6: first live stream (ch6_live), solo deliveries (ch6_ship), the parcel chase
// (ch6_chungcu), internet-café faker (ch6_timem) and the ride-home-before-mom run (ch6_trontme).
(() => {
const P = window.PILOT, pol = P.policy;
const riding = () => { const s = GH.player.state; return s.vehicle && !s.onFoot; };
const curSt = () => ((window.__cur() || {}).st) || {};

pol.ch6_live = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter the stream makes no progress at all
  // good play replies with poolNow[0] (+5 viewers); careless play replies with poolNow[2] (-8)
  window.O.pick = () => {
    const s = curSt(), opts = s.optsNow || [], pool = s.poolNow || [];
    const i = opts.indexOf(pool[o.bad ? 2 : 0]);
    return i >= 0 ? i : 0;
  };
};

pol.ch6_ship = (c, o) => {
  // careless: mount, then never deliver. The needBike clock gate (story.js curUpd:
  // the mission timer holds until the FIRST ride) means standing still on foot would
  // freeze waitT forever — so bad play must at least get on the bike, then idle:
  // after waitT 90s a customer cancels = reasoned fast fail.
  if (o.bad) { if (!riding()) P.mount(); return; }
  if (!riding()) { P.mount(); return; } // deliveries need the scooter
  const b = P.beacons()[0]; if (!b) return;
  const s = c.st;
  const pt = s.pts && s.pts.find((q) => !q.done);
  const kind = pt && pt.kind;
  // fragile parcel: roll into the zone under fragSpd (5) so it survives, then stop
  if (kind === 'mong') { P.drive(b, 3.5, 2); return; }
  // dog order: 13 keeps the throttle above dogSpd (7) so it never bites; the
  // haggle stop pauses the sim and the default pick completes the delivery
  P.drive(b, 13, 6);
};

// climb the flat: run to this floor's ladder, jump what rolls in, climb. BAD never jumps.
pol.ch6_chungcu = (c, o) => {
  const st = c.st, G = st && st.G;
  if (!G || st.over || st.won || (GH.state && GH.state.paused)) return;
  const m = G.me, last = m.f >= 5, goal = last ? 4.6 : (m.f % 2 === 0 ? -5.2 : 5.2), d = goal - m.u;
  P.hold('ArrowLeft', d < -0.2); P.hold('ArrowRight', d > 0.2);
  if (!last && Math.abs(d) < 0.6 && !m.climb && !m.air && m.sit <= 0) P.tap('ArrowUp');
  if (!o.bad && !m.air && !m.climb && G.items.some((i) => i.f === m.f && Math.abs(i.u - m.u) < 1.5 && Math.sign(i.dir) === Math.sign(m.u - i.u))) P.tap('Space');
};

// VIEC 2026-12-27 (thay LOI #18): the café is no longer 5 desks mid-road — buildNetCafe now
// stands a real open-fronted net café on the Hàng BỒ sidewalk: door (st.net) at the kerb,
// desks in a N-S row 5.15m west of the door, 2.7m apart, check radius 1.3m (2r < gap => never
// two desks at once), and the mission ignores desk checks while riding (dismount reminder).
// Geometry proof (straight walks, perpendicular distance to each non-target desk circle):
// door->desk4 and door->desk0 clear desk3/desk1 by 2.12m; door->desk1 clears desks 0/2 by
// 2.61m; door->desk2 clears desks 1/3 by 2.61m; door->desk3 symmetric. The door sits at the
// gap centre between desks 2 and 3 (1.35m from both > 1.3), so walking in on the door's own
// z-line touches nothing, and each final leg runs ALONG a desk's own z-line: neighbours stay
// 2.7m away. One committed on-foot leg to the target desk — no CW staging needed any more,
// and the old mount/dismount straddle livelock cannot recur: riding near the café (<=30m)
// only skips checks, the policy dismounts at the door (stop 3m) and walks.
pol.ch6_timem = (c, o) => {
  if (o.bad) return; // careless: don't move — mom arrives in 90s = fail
  const s = c.st, d = s.desks && s.desks[s.bro];
  if (!d) { o.leg = 0; P.relAll(); return; } // mission over (end clears desks): release held keys
  if (s.momT > 85) o.leg = 0;                // fresh attempt — init reset the 90s window
  const net = s.net || d, p = P.pos();
  const E = { x: net.x - 0.2, z: net.z };    // vỉa hè ngay trước cửa quán (door của st.net)
  const DE = Math.hypot(E.x - p.x, E.z - p.z);
  if (riding()) {
    if (DE > 3) { P.drive(E, 12, 3); return; } // leg 1: ride to the door, halt on the kerb
    o.leg = 1; P.tapE(); return;               // dismount — the desk check needs feet
  }
  if (!o.leg) { P.mount(); return; }           // on foot, not yet committed (mission start): ride
  // committed (o.leg) → ALWAYS walk the check, never re-mount (livelock lesson, LOI #18):
  // straight leg door->desk; every non-target desk stays >2.1m off the line (proof above).
  P.drive(d, 4, 0.5);
};

// ch6_trontme: mount → ride to the kid (stop <13m, <10 m/s so he boards) →
// veg stand (stop <9m for 1.5s) → shirt shop. The two STOPS are the danger:
// mom patrols mid-route and spots at 24m, so while mom is within 55m of the
// stop point the policy orbits it at r=55 until she moves away, then commits.
// Once rolling, 13 m/s beats her 9 m/s chase — straight-line runs get spotted
// but shake her off (chaseMax 12s / loseR 45m), which matches the medium bar.
pol.ch6_trontme = (c, o) => {
  if (o.bad) return; // careless: don't move — the 200s timer runs out = fail
  if (!riding()) { P.mount(); return; }
  const s = c.st;
  const b = P.beacons()[0]; if (!b) return;
  const p = P.pos(), m = s.mom;
  const md = m ? Math.hypot(m.x - p.x, m.z - p.z) : 999;
  const bd = Math.hypot(b.x - p.x, b.z - p.z);
  const needStop = (!s.aboard || !s.hasVeg) && bd < 20; // pickup or veg stand: must slow to a halt
  if (needStop && md < 55) {
    o.orb = (o.orb || 0) + 0.45;
    P.drive({ x: b.x + Math.cos(o.orb) * 55, z: b.z + Math.sin(o.orb) * 55 }, 12, 8);
    return;
  }
  o.orb = 0;
  P.drive(b, 13, 4);
};

// LOI #22: policy/ch9.js (loaded after this file on the QA base) wraps PILOT.uiTick as
// `(pick) => _uiTick(window.PICK || pick)`, and window.PICK answers 0 for any dialog whose
// choices lack .ok tags — ch6_live comments carry .vi only, so EVERY live question was
// forced to option 1 (R1-R5: 32/32 picks ">>1", viewers drifting down, live dying; the
// ch6_live pick above never even reached uiTick). Same defense as policy/ch8.js (LOI #17):
// wrap uiTick here, one layer below ch9's wrapper, so for ch6_live with an open choice
// dialog the original uiTick gets this policy's own o.pick (poolNow[0] = the good line,
// shuffle-proof). Other missions pass through untouched; with no ch9.js loaded this is a
// no-op (o.pick already reaches uiTick).
const _ui6 = P.uiTick;
P.uiTick = (pick) => {
  try {
    const c = window.__cur && window.__cur();
    const O = window.O;
    if (c && c.def && c.def.type === 'ch6_live' && O && typeof O.pick === 'function') {
      const u = P.ui();
      if (u && u.dlg && u.dlg.ch && u.dlg.ch.length) return _ui6.call(P, O.pick);
    }
  } catch (e) { /* fall through to the passed-in pick */ }
  return _ui6.call(P, pick);
};
})();