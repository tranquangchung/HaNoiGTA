// Chapter 5: rhythm chug (ch5_dzo) / puff (ch5_lao), the victory-ride convoy (ch5_dibao),
// the flag-following crossing (ch5_dendo, no fail branch) and getting home safe (ch5_home).
(() => {
const P = window.PILOT, pol = P.policy;
const riding = () => { const s = GH.player.state; return s.vehicle && !s.onFoot; };
const dTo = (pt) => { const p = P.pos(); return Math.hypot(pt.x - p.x, pt.z - p.z); };
const curSt = () => ((window.__cur() || {}).st) || {};

const rhythm = (c, o) => {
  if (riding()) { P.tapE(); return; } // on the scooter Space is the brake — dismount first
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // careless: mash Space — every early press adds drunk, fail at 100%
  if (s.round === 'open') { P.tap('Space'); return; } // tap exactly on the "DZO!"/"RIT!" cue
  const b = P.beacons()[0];
  if (b && dTo(b) > 3) P.drive(b, 3.2, 2); // walk to the table (taps count from anywhere, but play it straight)
};
// ch5_dzo: hold Space until nearly out of breath, let go, repeat; arrows keep the glass at the mouth. bad = never lets go
let breathe = false;
pol.ch5_dzo = (c, o) => {
  const G = c.st.G; if (!G) return;
  if (G.phase !== 'uong') { P.hold('Space', !!o.bad); P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0); breathe = false; return; }
  if (G.breath > 0.82) breathe = true; else if (G.breath < 0.12) breathe = false;
  P.hold('Space', o.bad ? 1 : !breathe);
  P.hold('ArrowLeft', !o.bad && G.drift > 0.2); P.hold('ArrowRight', !o.bad && G.drift < -0.2);
};

// ch5_lao: same puff rhythm, plus the new wobble round — hold the arrow that
// counters the lean (bal>0 drifts right, ArrowLeft pushes it back) and Space is inert.
const lao = (c, o) => {
  if (riding()) { P.tapE(); return; }
  const s = c.st;
  if (o.bad) { P.tap('Space'); return; } // mash Space: drunk from early taps / tip-overs, fails
  if (s.round === 'can') {
    P.hold('ArrowLeft', s.bal > 0.05);
    P.hold('ArrowRight', s.bal < -0.05);
    return;
  }
  P.hold('ArrowLeft', 0); P.hold('ArrowRight', 0);
  if (s.round === 'open') { P.tap('Space'); return; }
  const b = P.beacons()[0];
  if (b && dTo(b) > 3) P.drive(b, 3.2, 2);
};
pol.ch5_lao = lao;

// ch5_dendo: hold Up on green, release on red (0.5s grace after the flag snaps up).
// bad = never releases — every red sends Minh back to the line, mission can never end.
pol.ch5_dendo = (c, o) => {
  const s = c.st; if (!s || !s.G) return;
  if (o.bad) { P.hold('ArrowUp', 1); return; }
  P.hold('ArrowUp', s.G.light === 'green' ? 1 : 0);
};

// ch5_dibao: pick up fan groups with Space (PICK_R=16m, the mission swallows it there),
// 20 bikes then ride back to the Old Quarter corner. No fail state — careless just empties
// the convoy (speed >60km/h / crashes drop bikes) and you re-collect on the spot.
let dBibChk = 0, dBibRef = null, dBibTurn = 0, dBibRev = 0, dBibTgt = 0;
let dBibBestD = 1e9, dBibProgT = 0;   // chase watchdog: closest-ever distance + seconds without progress
const dBibBan = {};   // groupId -> in-game second until we stop chasing it (walled-off spot)
const dBibTry = {};   // groupId -> stall count: 2nd stall bans it for good (10 min)
pol.ch5_dibao = (c, o) => {
  const s = c.st;
  if (s.over || s.winning) return;
  if (!riding()) {
    // debug: why are we on foot? record scooter distance, health, water-respawn count
    const sv = window.GH.startVehicle, p0 = P.pos(), stt = window.GH.player.state;
    window.__dbib = { onfoot: 1, sv: !!sv, svD: sv ? Math.round(Math.hypot(sv.state.x - p0.x, sv.state.z - p0.z)) : -1, hp: stt.health | 0, wr: (window.GH.state && window.GH.state.waterRespawns) | 0, dead: !!stt.dead };
    P.mount(); dBibChk = 0; return;
  }
  if (o.bad) { // careless: flat out (~80km/h) at the nearest group — the tail keeps dropping, still playable
    P.hold('ShiftLeft', 1);
    const pos0 = P.pos();
    let bg = null, bd0 = 1e9;
    for (const g of s.groups) { if (!g.wait) continue; const d0 = Math.hypot(g.x - pos0.x, g.z - pos0.z); if (d0 < bd0) { bd0 = d0; bg = g; } }
    if (bg && bd0 > 14) P.drive({ x: bg.x, z: bg.z }, 22, 5);
    else if (bg) P.tap('Space');
    return;
  }
  // unstick 2-step: back up 1s (drive()'s own reverse dies near targets), then spin right
  if (dBibRev > 0) { dBibRev -= 1 / 60; P.hold('ArrowUp', 0); P.hold('ArrowDown', 1); P.hold('ArrowLeft', 1); P.hold('ArrowRight', 0); P.hold('Space', 0); return; }
  if (dBibTurn > 0) { dBibTurn -= 1 / 60; P.hold('ArrowRight', 1); P.hold('Space', 0); return; }
  const pos = P.pos();
  if (++dBibChk >= 120) {   // 2s window: slow cornering (3-4 m/s) must not look stuck
    dBibChk = 0;
    if (dBibRef && Math.hypot(pos.x - dBibRef.x, pos.z - dBibRef.z) < 2.5 && Math.abs(pos.s || 0) < 2) {
      dBibRev = 1.0; dBibTurn = 0.8;
      if (dBibTgt) {   // that spot is unreachable — try another group; 2nd stall bans it for good
        dBibTry[dBibTgt] = (dBibTry[dBibTgt] || 0) + 1;
        dBibBan[dBibTgt] = s.time + (dBibTry[dBibTgt] >= 2 ? 600 : 12);
      }
    }
    dBibRef = { x: pos.x, z: pos.z };
    // chase watchdog: 20s without closing 10m on the target = unreachable (wall between) → ban 60s, pick another
    if (dBibTgt) {
      const gt = s.groups.find((g) => g.id === dBibTgt && g.wait);
      if (!gt) { dBibTgt = 0; dBibBestD = 1e9; dBibProgT = 0; }   // joined or gone: reset
      else {
        const dN = Math.hypot(gt.x - pos.x, gt.z - pos.z);
        if (dN < dBibBestD - 10) { dBibBestD = dN; dBibProgT = 0; }
        else if ((dBibProgT += 2) >= 20) {
          dBibBan[dBibTgt] = s.time + 60;
          dBibTgt = 0; dBibBestD = 1e9; dBibProgT = 0;
        }
      }
    }
  }
  if (s.G.convoy >= 20) { // all aboard: home beacon says where the party ends (slow: crashes drop the tail)
    const b = P.beacons()[0];
    if (b && dTo(b) > 6) P.drive(b, 10, 6);
    return;
  }
  let best = null, bd = 1e9;
  for (const g of s.groups) {
    if (!g.wait) continue;
    if (dBibBan[g.id] && s.time < dBibBan[g.id]) continue;
    const d = Math.hypot(g.x - pos.x, g.z - pos.z);
    if (d < bd) { bd = d; best = g; }
  }
  if (!best) { for (const k in dBibBan) delete dBibBan[k]; return; }   // everything banned: retry all
  if (best.id !== dBibTgt) { dBibTgt = best.id; dBibBestD = 1e9; dBibProgT = 0; }
  window.__dbib = { tgt: dBibTgt, d: Math.round(bd), bans: Object.keys(dBibBan).length, rev: dBibRev > 0, turn: dBibTurn > 0 };
  if (bd < 15) { P.tap('Space'); return; } // honk them in; Space is still the brake elsewhere
  // creep the last 45m: ramming the waving fans at speed = crash = the tail drops
  if (bd < 45) { P.drive({ x: best.x, z: best.z }, 7, 8); return; }
  P.drive({ x: best.x, z: best.z }, 13, 6);   // 47km/h: under the 60km/h stretch limit, ~30% faster than before
};

pol.ch5_home = (c, o) => {
  window.O.pick = () => {
    const s = curSt(), opts = s.optsNow || [];
    const i = opts.findIndex((x) => x && x.route === (o.bad ? 'walk' : 'om'));
    return i >= 0 ? i : 0;
  };
  // careless: pick the walk route and never take a step — the 360s walk timer runs out = fail.
  // (NOT 'om': the driver spawns within boarding range of the start, so stalling there wins by accident.)
  if (o.bad) return;
  const s = c.st;
  if (s.phase === 'om') { // walk to the xe-om driver (boards within 7m), then the ride is automatic
    const b = P.beacons()[0];
    if (b && dTo(b) > 2) P.drive(b, 3.2, 2);
  }
  // ride: driver takes 9s and drops you home; home: arrival dialogs advance themselves
};

// LOI #23: policy/ch9.js (loaded after this file on the QA base) wraps PILOT.uiTick as
// `(pick) => _uiTick(window.PICK || pick)`, and window.PICK answers 0 for any dialog whose
// choices lack .ok tags — ch5_home routes carry .route only, so EVERY "get home" question
// was forced to optsNow[0]: flaky (R3 FAILED on 'Tu lai ve', R4 won only because the
// shuffle put 'Goi xe om' first). Same defense as policy/ch8.js (LOI #17): wrap uiTick
// here, one layer below ch9's wrapper, so ch5_home dialogs get this policy's own o.pick
// (route === 'om', shuffle-proof). Other missions pass through untouched; with no ch9.js
// loaded this is a no-op (o.pick already reaches uiTick).
const _ui5 = P.uiTick;
P.uiTick = (pick) => {
  try {
    const c = window.__cur && window.__cur();
    const O = window.O;
    if (c && c.def && c.def.type === 'ch5_home' && O && typeof O.pick === 'function') {
      const u = P.ui();
      if (u && u.dlg && u.dlg.ch && u.dlg.ch.length) return _ui5.call(P, O.pick);
    }
  } catch (e) { /* fall through to the passed-in pick */ }
  return _ui5.call(P, pick);
};
})();