// Chapter 6: first live stream (ch6_live), solo deliveries (ch6_ship), the parcel chase
// (ch6_bom), internet-café faker (ch6_faker) and carrying the team (ch6_team).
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
  if (o.bad) return; // careless: don't move — the 480s delivery timer runs out = fail
  if (!riding()) { P.mount(); return; } // deliveries need the scooter
  const b = P.beacons()[0]; if (!b) return;
  P.drive(b, 13, 6); // drop radius is 12m — ride through it; the beacon re-routes itself once per stop
};

pol.ch6_bom = (c, o) => {
  if (o.bad) return; // careless: don't move — the 300s timer runs out = fail
  if (!riding()) { P.mount(); return; } // asking witnesses and picking clues works from the scooter too
  const b = P.beacons()[0]; if (!b) return;
  const s = c.st;
  if (s.phase === 'duoi') P.drive(b, 13, 4); // catch her within 7m while riding (she moves 2.4 m/s)
  else P.drive(b, 6, 3); // ask within 6m of a witness, clue within 10m
};

// LOI #18 (R8 reopen): the desks sit ON the road grid and the café spot snaps to road node 63,
// the crossing of the N-S road x=506 with the row road z=-432 that runs through the MIDDLE desk.
// PILOT.drive routes on roads, so every approach rode along the desk row and tickFaker checks
// each unchecked desk within 4.5m in traversal order — straight rides collected 0-2 "Sai bàn!"
// penalties (-20s each against the 90s window) depending on which roll the rider hit, plus
// travel-time variance: flaky gate (R8: 2 wrongs + slow ride -> momT ~22s; earlier turns FAILED).
// Fix (probe-verified on the real deterministic city — seed 20261208, geometry identical to the
// game): stage via a waypoint CW 12m north of the row on an N-S grid road, so Dijkstra must
// cross the row at a desk-free x. Mid desks (i1-i3): CW=(net.x, net.z-12) forces the crossing
// at the target desk itself (0 wrongs for i2 — the direct shop->i2 route was a 248/248 tie that
// could break either way; i1/i3 pay the proven 1-wrong road minimum crossing i2). End desks
// (i0/i4, 20m out): CW=(net.x±62, net.z-12) — the far grid road whose row crossing sits 42m
// clear of every desk — then ride the row inward; the first desk reached is the target (0 wrongs).
// Resulting wrongs per roll: i0:0 i1:1 i2:0 i3:1 i4:0, worst-case momT left ≈ 70 - travel.
pol.ch6_faker = (c, o) => {
  if (o.bad) return; // careless: don't move — mom arrives in 90s = fail
  const s = c.st, d = s.desks && s.desks[s.bro];
  if (!d) { o.leg = 0; P.relAll(); return; } // mission over (endFaker clears desks): release held keys
  if (s.momT > 85) o.leg = 0;                // fresh attempt — initFaker reset the 90s window
  const net = s.net || d, p = P.pos();
  const D = Math.hypot(d.x - p.x, d.z - p.z);
  const mid = Math.abs(d.x - net.x) <= 15; // i1/i2/i3; i0/i4 sit 20m west/east of net
  const CW = { x: net.x + (mid ? 0 : (d.x < net.x ? -62 : 62)), z: net.z - 12 };
  if (riding()) {
    const DCW = Math.hypot(CW.x - p.x, CW.z - p.z);
    if (!o.leg && DCW > 8) { P.drive(CW, 13, 6); return; } // leg 1: stage north of the desk row
    o.leg = 1; // COMMITTED to leg 2 — the stateless two-target version livelocked: driving to
               // the desk moves away from CW, flipping the target back every tick (run-1 trace:
               // orbit around CW at radius 4.5-10.4m straddling the 8m boundary, 70s, wrong:0)
    if (D > 8) { P.drive(d, 13, 6); return; } // leg 2: cross the row, ride to the desk
    P.tapE(); // parked at the desk: dismount, finish the check on foot
    return;
  }
  if (!o.leg && D > 8) { P.mount(); return; } // on foot, not yet committed, far (mission start): ride
  // committed (o.leg) → ALWAYS walk the check, never re-mount: the dismount offset can put the
  // player 1m further from the desk, straddling the 8m mount gate → mount/dismount toggle
  // livelock (run3/5: bro=3, ride stopped at D=7.81 riding → dismount lands D=8.60 on foot →
  // mount → repeat, v0.0 for 24 game-s, momT out). The check is proximity-based — no vehicle needed.
  P.drive(d, 4, 3); // walk the desk check (4.5m radius)
};

pol.ch6_team = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter Space is the brake — dismount first
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // careless: mash Space — every round counts as "too early", zero kills
  if (s.phase === 'open') P.tap('Space'); // tap exactly on the "GANK!" cue (0.32s window = 19 sim steps)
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