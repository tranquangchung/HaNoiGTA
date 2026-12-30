// 38_race.js — checkpoint racing mode: player + 3 AI scooter rivals, countdown
// 3-2-1-GO, 2 laps of the Hoan Kiem lake ring road, live rank/lap, prize money.
// createRace(ctx) -> race. ctx = {THREE, scene?, city, player, vehicleTypes, hud, audio}
// No top-level side effects; deterministic (seeded rng). Rivals are ghosts (no
// collisions). Circuit = the fleet's lake ellipse (37_scootfleet.js: AX = rx+28,
// AZ = rz+28); 10 checkpoints, cp[0] = start/finish line, race direction = fleet
// direction (angle increasing); cp[9] wraps back to cp[0] = one lap.
// VIEC code47 (free race at a REAL start line): the checkered line + poles +
// banner + cones + waiting racers are permanent world props at cp[0] (built once,
// never removed, no colliders — light bumps never fall you). pressR() owns ALL
// R-key logic: unlock gate (story ch7m31), guide route to the line, start-at-line
// (≤8 m shift, own two-wheeler kept), quit-with-confirm, re-race. Prizes capped
// at 60.000₫ and halved on a same-game-day re-race.

import { getLib } from '../world/35_chars.js';
import { buildScooter, upgradeScooter } from '../world/36_scooter.js';
import { LAYOUT, KIT, clamp, mulberry32 } from './00_const.js';

const N_CP = 10;            // checkpoints per lap
const CP_R = 14;            // trigger radius (m)
const LAPS = 2;
const TOTAL = 4;            // player + 3 rivals
const RIVAL_NAMES = ['Hùng', 'Lan', 'Tú'];
const RIVAL_COLORS = [0x1565c0, 0xf9a825, 0x6a1b9a];
// code108: cool bikes with separated wheels (assets/muon). r3's scan source
// has the rear wheel merged into the body mesh -> no spin, kept for fleet only.
// code119 VIEC#2: 'ninja' lite model failed close-up inspection (torn body,
// mismatched wheels) -> replaced by passing 'air'.
const RIVAL_KINDS = ['air', 'wave', 'dau'];
const RIVAL_SPEED = 13;     // base target m/s
const TURN_MAX = 2.4;       // max heading change rad/s
const PRIZES = [60000, 25000, 0, 0];   // VIEC code47: max 60.000₫, below a story mission
const DONE_HOLD = 15;       // s after finish before auto-cancel
const LINE_HALF = 8;        // m: "at the line" radius for R-to-start (VIEC code47)
const QUIT_WIN = 3;         // s: second R within this window quits the race
const UNLOCK_ID = 'ch7m31'; // free race unlocks after this story mission
const BEST_KEY = 'hanoi36_freerace_best';
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

export function createRace(ctx) {
  const THREE = ctx.THREE || null;
  const city = ctx.city || {};
  const rng = mulberry32(38038);

  function groundY(x, z) {
    try {
      return (city && typeof city.groundY === 'function') ? city.groundY(x, z) : 0;
    } catch (e) { return 0; }
  }
  const pState = () => (ctx.player && ctx.player.state) ? ctx.player.state : null;
  function toast(vi, en, color) {
    try { if (ctx.hud && typeof ctx.hud.toast === 'function') ctx.hud.toast(vi, en, color); } catch (e) { /* hud */ }
  }
  function sfx(name) {
    try { if (ctx.audio && typeof ctx.audio[name] === 'function') ctx.audio[name](); } catch (e) { /* audio */ }
  }

  // ---- circuit: ellipse hugging the lake ring road (same orbit as the fleet) ----
  const L = LAYOUT.lake;
  const AX = L.rx + 28, AZ = L.rz + 28;
  const A0 = Math.PI / 2;                       // start/finish: south point
  const cps = [];
  for (let k = 0; k < N_CP; k++) {
    const a = A0 + (k / N_CP) * Math.PI * 2;    // direction = angle increasing
    const x = AX * Math.cos(a), z = AZ * Math.sin(a);
    cps.push({ x, z, r: CP_R, y: groundY(x, z) });
  }

  // ---- state (public contract) ----
  const state = {
    phase: 'idle', countdown: 0, lap: 1, laps: LAPS,
    pos: TOTAL, total: TOTAL, time: 0,
    cps, rivals: [], results: null,
    // VIEC code47: start line + guide + unlock + records (read by 50_hud.js)
    line: { x: cps[0].x, z: cps[0].z },
    guide: false, guideD: 0, nearLine: false, nextCp: 0,
    unlocked: false, record: 0, newRecord: false, halfPrize: false,
  };
  let rivals = [];                              // live rival AI records
  let pProg = { x: cps[0].x, z: cps[0].z, cp: 0, lap: 1 };
  let cdLast = 4, doneT = 0;
  let quitArm = 0;                              // s left to confirm a quit with R
  let wasStoryLive = false;                     // bug153 #10: story-active edge tracker
  let best = 0;                                 // best 2-lap time (s), localStorage
  let lastPrizeDay = -1;                        // game day of the last payout
  // the day counter starts again at 0 on every page load: a prize won less than one game day (real clock) ago still counts as today's
  const PRIZE_KEY = 'hanoi36_race_prize';
  try { const ago = Date.now() - Number(localStorage.getItem(PRIZE_KEY) || 0); if (ago >= 0 && ago < 1200e3) lastPrizeDay = 0; } catch { /* storage blocked */ }
  try { best = parseFloat(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { /* storage */ }
  state.record = best;

  // VIEC code47: unlock = story mission ch7m31 done (Tùng Bốc Đầu knows you)
  function unlocked() {
    try {
      const st = ctx.story;
      if (st && st.debug && typeof st.debug.info === 'function')
        return st.debug.info().done.indexOf(UNLOCK_ID) >= 0;
    } catch (e) { /* story not up yet */ }
    return false;
  }
  state.unlocked = unlocked();

  // ---- rival visuals: fleet scooter + CC0 rider (37_scootfleet pattern) ----
  let rivalGroup = null;
  function ensureGroup() {
    if (!THREE || !THREE.Group) return null;
    if (!rivalGroup) rivalGroup = new THREE.Group();
    const host = ctx.scene || city.group || null;
    if (host && !rivalGroup.parent) host.add(rivalGroup);
    return rivalGroup;
  }

  // seat a rider on g's current seat/bars (code108: re-run after a GLB
  // shape swap moves seat/bars onto the new bike)
  function seatRival(g, c) {
    c.group.updateMatrixWorld(true);
    const hips = c.group.getObjectByName('Hips');
    const seat = g.userData.seat;
    const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : 0.9;
    // +0.24 forward + torso lean (fleet round-4: grips sit ~0.3 m past reach)
    c.group.position.set(0, seat.y - hipsY + 0.04, seat.z + 0.24);
    c.group.rotation.x = 0.15;
    c.group.updateMatrixWorld(true);
    aimArmsAtBars(g, c);
  }

  // seated char, hips level with the seat, hands toward the bars
  function addRider(g, tpl, hatColor) {
    const lib = getLib();
    if (!lib || !lib.count) return null;        // no charlib -> riderless rival
    const c = lib.spawn(tpl % lib.count, { pose: 'drive', hat: 'helmet', hatColor });
    g.add(c.group);
    c.group.userData.bikeRider = true;   // survives a code108 GLB shape swap
    seatRival(g, c);
    return c;
  }

  // Frozen 'drive' clip + two-bone IK onto the grips (copied from the fleet:
  // the mixer rewrites bone quaternions every frame, so a build-time pose edit
  // would be erased; freeze the action + solve once = no per-frame cost)
  function aimArmsAtBars(g, c) {
    const bars = g.userData.bars;
    if (!bars) return;
      // .duration lives on the clip, not the action
    if (c.action) { c.update(0.3 * c.action.getClip().duration); c.action.paused = true; }
    g.updateMatrixWorld(true);
    const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
    const rotWorld = (bone, from, to) => {
      bone.updateWorldMatrix(true, false);
      const Pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      const rd = new THREE.Quaternion().setFromUnitVectors(from, to);
      bone.quaternion.premultiply(Pw.clone().invert().multiply(rd).multiply(Pw));
      bone.updateWorldMatrix(true, false);
    };
    for (const s of ['L', 'R']) {
      const ua = c.group.getObjectByName('UpperArm' + s);
      const la = c.group.getObjectByName('LowerArm' + s);
      const hd = c.group.getObjectByName('Hand' + s);
      if (!ua || !la || !hd) continue;
      const S = wpos(ua), E0 = wpos(la), H0 = wpos(hd);
      // the rig faces +z, so its LEFT arm is at +x: take the side from the shoulder
      // itself (fixed signs sent each hand to the far grip = crossed arms)
      const side = g.worldToLocal(S.clone()).x >= 0 ? 1 : -1;
      const T = g.localToWorld(new THREE.Vector3(side * 0.16, bars.y, bars.z + 0.02));
      const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0);
      const d = Math.min(Math.max(S.distanceTo(T), Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3);
      const dir = T.clone().sub(S).normalize();
      const pole = g.localToWorld(new THREE.Vector3(side * 0.8, -0.25, -0.75))
        .sub(g.getWorldPosition(new THREE.Vector3())).normalize();
      const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
      if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
      perp.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
      const E = S.clone().addScaledVector(dir, a).addScaledVector(perp, h);
      rotWorld(ua, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
      rotWorld(la, wpos(hd).sub(wpos(la)).normalize(), T.clone().sub(wpos(la)).normalize());
    }
    c.group.updateMatrixWorld(true);
  }

  // cheap stand-in rival (box body + 2 wheels + rider blob): visible, ~6 draws
  function cheapScooter(col) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.9),
      new THREE.MeshLambertMaterial({ color: col }));
    body.position.y = 0.75;
    const wm = new THREE.MeshLambertMaterial({ color: 0x22242a });
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), wm);
    w1.rotation.z = Math.PI / 2; w1.position.set(0, 0.34, 0.75);
    const w2 = w1.clone(); w2.position.z = -0.75;
    const rider = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshLambertMaterial({ color: KIT.skin }));
    rider.position.set(0, 1.5, -0.15);
    g.add(body, w1, w2, rider);
    g.scale.setScalar(1.4);
    return g;
  }

  let buildWarned = false;
  function makeRival(i, x, z, heading) {
    const col = RIVAL_COLORS[i % RIVAL_COLORS.length];
    const r = {
      name: RIVAL_NAMES[i % RIVAL_NAMES.length],
      x, z, y: groundY(x, z), heading, speed: 0,
      skill: 0.96 + rng() * 0.08,               // deterministic pace jitter
      lap: 1, cp: 0, g: null, wheels: [], rider: null,
    };
    try {
      const g = buildScooter(THREE, { color: col });
      g.position.set(x, r.y, z);
      g.rotation.y = heading;
      r.wheels = g.children.filter((o) => o.isGroup);
      try { r.rider = addRider(g, i, col); } catch (e) { r.rider = null; }
      r.g = g;
      const grp = ensureGroup();
      if (grp) grp.add(g);
      else throw new Error('no scene host for rival group');
      // code108: swap in the cool bike shape once loaded (player LOD,
      // separated wheels spin via userData.wheels)
      upgradeScooter(THREE, g, RIVAL_KINDS[i % RIVAL_KINDS.length], {
        color: col,
        onSwap: (gg) => {
          r.wheels = gg.userData.wheels || [];
          if (r.rider) seatRival(gg, r.rider);
        },
      });
    } catch (e) {
      // FIX race bug: a failed build used to leave the rival logic-only — an
      // invisible ghost with no console trace whatsoever ("the player sees no
      // opponents"). Fall back to a cheap visible scooter, and say so once.
      if (!buildWarned) {
        buildWarned = true;
        console.warn('[race] rival scooter build failed, using fallback mesh:',
          (e && e.message) || e);
      }
      try {
        const g = cheapScooter(col);
        g.position.set(x, r.y, z);
        g.rotation.y = heading;
        r.g = g;
        const grp = ensureGroup();
        if (grp) grp.add(g);
      } catch (e2) { r.g = null; }
    }
    if (r.g) r.g.userData.raceRival = true;   // tag: lets the headless test find rivals
    return r;
  }

  // ---- VIEC code47: the permanent start line at cp[0] (0, ~238) ----
  // cp[0] sits on the ellipse apex: the road runs along x, the lake is at -z,
  // the promenade (sidewalk) at relative z ≈ -18. Local frame: +x along the
  // road, -z toward the lake. Everything here is visual only — nothing is
  // registered with city.colliders, so "light bumps don't fall you" (VIEC #4).
  let lineGroup = null;
  function buildLine() {
    if (lineGroup || !THREE || !THREE.Group) return;
    const host = ctx.scene || city.group || null;
    if (!host) return;                       // retry on a later update tick
    const s = cps[0];
    lineGroup = new THREE.Group();
    lineGroup.position.set(s.x, groundY(s.x, s.z), s.z);
    // 1. checkered strip across the road: road spans rel z -12..0 (center 232),
    //    strip 2.6 m deep (along x) × 13 m (across), 4 cm above the asphalt.
    //    Canvas u runs along x (4 cells), v along z (16 cells) so the squares
    //    come out ~0.65 × 0.81 m; Lambert so it lights like the road (no bloom).
    try {
      const cv = document.createElement('canvas'); cv.width = 32; cv.height = 128;
      const cg = cv.getContext('2d');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) {
        cg.fillStyle = (i + j) % 2 ? '#151515' : '#f2f2f2';
        cg.fillRect(i * 8, j * 8, 8, 8);
      }
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 13),
        new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.04, -6);
      lineGroup.add(strip);
    } catch (e) { /* no canvas: line invisible but race still works */ }
    // 2. two poles at the road edges (rel z -13.5 / +1.5, x = 0) + banner
    //    "XUẤT PHÁT" strung across at 3.6 m — poles are OUTSIDE the 6 m
    //    half-width road, so traffic passes between them
    const pm = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });
    for (const pz of [-13.5, 1.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.2, 8), pm);
      pole.position.set(0, 2.1, pz);
      lineGroup.add(pole);
    }
    try {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64;
      const cg = cv.getContext('2d');
      cg.fillStyle = '#b71c1c'; cg.fillRect(0, 0, 512, 64);
      cg.fillStyle = '#fff'; cg.font = '700 42px system-ui, sans-serif';
      cg.textAlign = 'center'; cg.textBaseline = 'middle';
      cg.fillText('XUẤT PHÁT', 256, 35);
      const bm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) });
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.15), bm);
      ban.rotation.y = Math.PI / 2;          // width runs along z; front faces +x
      ban.position.set(0.02, 3.55, -6);
      lineGroup.add(ban);
      const ban2 = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.15), bm);
      ban2.rotation.y = -Math.PI / 2;        // twin plane: back side reads too
      ban2.position.set(-0.02, 3.55, -6);
      lineGroup.add(ban2);
    } catch (e) { /* banner optional */ }
    // 3. traffic cones flanking the strip (visual only)
    const cm = new THREE.MeshLambertMaterial({ color: 0xff6d00 });
    for (const [cx, cz] of [[-5.5, -13], [5.5, -13], [-5.5, 1], [5.5, 1], [-9, -6], [9, -6]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 10), cm);
      cone.position.set(cx, 0.36, cz);
      lineGroup.add(cone);
    }
    // 4. three racers waiting on the promenade beside their parked scooters
    try {
      const lib = getLib();
      for (let i = 0; i < 3; i++) {
        const wx = (i - 1) * 3.2, wz = -17;
        if (lib && lib.count) {
          const c = lib.spawn(i % lib.count, { pose: 'stand', hat: 'helmet', hatColor: RIVAL_COLORS[i] });
          c.group.position.set(wx, 0, wz - 0.9);
          c.group.rotation.y = 0;            // forward = (sin h, cos h): face +z, toward the line
          if (c.update) c.update(0.2 + i * 0.7);   // one step into the pose: unstepped figures stand with their arms out
          lineGroup.add(c.group);
        }
        const g = buildScooter(THREE, { color: RIVAL_COLORS[i] });
        g.position.set(wx, 0, wz + 0.4);
        g.rotation.y = 0.35;                 // parked askew, nose toward the road
        lineGroup.add(g);
        upgradeScooter(THREE, g, RIVAL_KINDS[i % RIVAL_KINDS.length],
          { color: RIVAL_COLORS[i] });       // code108: cool bike shapes
      }
    } catch (e) { /* no charlib/scooter: line stays bare */ }
    host.add(lineGroup);
  }

  // ---- public: start the race (idle -> count) ----
  function start() {
    if (state.phase !== 'idle') return false;
    const ps = pState();
    if (!ps || ps.dead) return false;
    cancel();                                   // clear stale rivals (no-op idle)
    // start line cp[0], facing cp[1]; forward = (sin h, cos h) like 32_vehicles
    const s = cps[0], t1 = cps[1];
    const heading = Math.atan2(t1.x - s.x, t1.z - s.z);
    try {
      // VIEC code47: the player's OWN two-wheeler is kept and placed neatly on
      // the line — teleport() drags the ridden vehicle along (30_player.js:930),
      // and pressR() already gated the shift to ≤ LINE_HALF metres. The old
      // detach + fresh-scooter path stays as the fallback for a headless start.
      const v = ps.vehicle;
      const two = v && v.state && (v.state.type === 'scooter' || v.state.type === 'motor');
      if (two) {
        if (ctx.player.teleport) ctx.player.teleport(s.x, s.z, heading);
      } else {
        if (ps.vehicle && ctx.player.detachVehicle) ctx.player.detachVehicle();
        if (ctx.player.teleport) ctx.player.teleport(s.x, s.z, heading);
        if (ctx.vehicleTypes && typeof ctx.vehicleTypes.scooter === 'function' &&
            ctx.player.attachVehicle) {
          ctx.player.attachVehicle(ctx.vehicleTypes.scooter({ x: s.x, z: s.z, heading }));
        }
      }
    } catch (e) { /* mount failed: race from the line on foot */ }
    // the chase camera keeps the old yaw while idle: look down the road at the count
    if (ctx.player.camera) { ctx.player.camera.yaw = heading; ctx.player.camera.snap = true; }
    state.guide = false;                     // race on: the guide route is off
    // grid: 3 rivals ~4 m behind the line, lateral -1.5 / 0 / +1.5 m
    const fx = Math.sin(heading), fz = Math.cos(heading);   // forward
    const nx = -fz, nz = fx;                                // lateral
    rivals = [];
    for (let i = 0; i < 3; i++) {
      const lat = (i - 1) * 1.5;
      rivals.push(makeRival(i, s.x - fx * 4 + nx * lat, s.z - fz * 4 + nz * lat, heading));
    }
    state.rivals = rivals.map((r) => ({ x: r.x, z: r.z, name: r.name }));
    pProg = { x: s.x, z: s.z, cp: 0, lap: 1 };
    state.phase = 'count';
    state.countdown = 3;
    state.lap = 1; state.time = 0; state.results = null;
    cdLast = 4; doneT = 0;
    syncRank();
    toast('Đua xe hồ Hoàn Kiếm — 2 vòng!', 'Hoan Kiem race — 2 laps!', KIT.uiGold);
    return true;
  }

  // ---- public: cancel (any -> idle, rivals leave the scene) ----
  function cancel() {
    if (rivalGroup) {
      if (rivalGroup.parent) rivalGroup.parent.remove(rivalGroup);
      for (const c of rivalGroup.children.slice()) rivalGroup.remove(c);
    }
    rivals = [];
    pProg = { x: cps[0].x, z: cps[0].z, cp: 0, lap: 1 };
    state.phase = 'idle';
    state.rivals = [];
    state.results = null;
    state.countdown = 0;
    state.lap = 1;
    state.pos = TOTAL;
    state.time = 0;
    state.guide = false;
    cdLast = 4; doneT = 0; quitArm = 0;
  }

  // ---- progress helpers ----
  const distNext = (x, z, cp) => {
    const t = cps[(cp + 1) % N_CP];
    return Math.hypot(x - t.x, z - t.z);
  };
  // advance cp when within r of the next one; true when the lap wrapped
  function hitCp(r) {
    const t = cps[(r.cp + 1) % N_CP];
    if (Math.hypot(r.x - t.x, r.z - t.z) < t.r) {
      r.cp = (r.cp + 1) % N_CP;
      return r.cp === 0;
    }
    return false;
  }

  function rankEntries() {
    const out = rivals.map((r) => ({ name: r.name, lap: r.lap, cp: r.cp, d: distNext(r.x, r.z, r.cp) }));
    out.push({ name: 'Bạn', lap: pProg.lap, cp: pProg.cp, d: distNext(pProg.x, pProg.z, pProg.cp), me: true });
    return out;
  }
  const byRank = (a, b) => (b.lap - a.lap) || (b.cp - a.cp) || (a.d - b.d);

  function syncRank() {
    const es = rankEntries().sort(byRank);
    const i = es.findIndex((e) => e.me);
    state.pos = i >= 0 ? i + 1 : TOTAL;
  }
  function syncRivals() {
    for (let i = 0; i < rivals.length && i < state.rivals.length; i++) {
      state.rivals[i].x = rivals[i].x;
      state.rivals[i].z = rivals[i].z;
    }
  }

  // ---- rival AI: chase the next cp, rubber-band vs the player ----
  function updateRivals(dt) {
    const pKey = pProg.lap * 1000 + pProg.cp;
    for (const r of rivals) {
      const t = cps[(r.cp + 1) % N_CP];
      const rKey = r.lap * 1000 + r.cp;
      const band = rKey < pKey ? 1.2 : rKey > pKey ? 0.85 : 1.0;
      const want = RIVAL_SPEED * band * r.skill;
      r.speed += clamp(want - r.speed, -9 * dt, 6 * dt);
      // lookahead steering: turn heading toward the target cp, max TURN_MAX
      const aim = Math.atan2(t.x - r.x, t.z - r.z);
      let dh = aim - r.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      r.heading += clamp(dh, -TURN_MAX * dt, TURN_MAX * dt);
      r.x += Math.sin(r.heading) * r.speed * dt;
      r.z += Math.cos(r.heading) * r.speed * dt;
      if (hitCp(r)) r.lap++;                     // ghosts: no collisions
      if (!r.g) continue;
      r.y = groundY(r.x, r.z);
      r.g.position.set(r.x, r.y, r.z);
      r.g.rotation.y = r.heading;
      const spin = (r.speed / ((r.g && r.g.userData.wheelR) || 0.33)) * dt;
      for (const w of r.wheels) {
        if (w.userData && w.userData.bikeWheel) w.rotation.x -= spin;   // GLB wheel node
        else { const hub = w.children[0]; if (hub) hub.rotation.z -= spin; }
      }
      if (r.rider && r.rider.update) r.rider.update(dt);
    }
  }

  // ---- player lap/finish logic ----
  function updatePlayerProgress() {
    const ps = pState();
    if (!ps) return;
    pProg.x = ps.x; pProg.z = ps.z;
    state.nextCp = (pProg.cp + 1) % N_CP;     // HUD draws the route to this cp
    if (hitCp(pProg)) {                  // wrapped past start/finish
      pProg.lap++;
      if (pProg.lap > LAPS) { finish(); return; }
      state.lap = pProg.lap;
      toast('Vòng ' + pProg.lap + '/' + LAPS + '!', 'Lap ' + pProg.lap + '/' + LAPS + '!', KIT.uiGold);
    }
  }

  // ---- finish: standings, prize money, toast ----
  // VIEC code47: no "+"/"−" signs in the payout text; a re-race on the SAME
  // game day pays half (free race must not out-earn Grab); best time recorded.
  function finish() {
    state.phase = 'done';
    doneT = 0;
    const es = rankEntries().sort(byRank);
    const myPos = Math.max(1, es.findIndex((e) => e.me) + 1);
    state.pos = myPos;
    const dayN = (ctx.state && ctx.state.dayN) || 0;
    state.halfPrize = lastPrizeDay === dayN;
    lastPrizeDay = dayN;
    try { localStorage.setItem(PRIZE_KEY, String(Date.now())); } catch { /* storage blocked */ }
    const pay = (i) => {
      let m = PRIZES[i] || 0;
      if (m > 0 && state.halfPrize) m = Math.floor(m / 2);
      return m;
    };
    state.results = es.map((e, i) => ({ name: e.name, pos: i + 1, money: pay(i) }));
    const prize = pay(myPos - 1);
    const ps = pState();
    if (ps && typeof ps.money === 'number') ps.money += prize;
    // record: best 2-lap time across sessions
    state.newRecord = false;
    if (state.time > 30 && (!best || state.time < best)) {
      best = state.time; state.record = best; state.newRecord = true;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* storage */ }
    }
    const half = state.halfPrize ? ' (đua lại cùng ngày: nửa thưởng)' : '';
    const M = [
      ['VỀ NHẤT! ' + fmtVND(pay(0)) + half, 'You win! ' + fmtVND(pay(0)), KIT.uiGold],
      ['VỀ NHÌ! ' + fmtVND(pay(1)) + half, 'Second place! ' + fmtVND(pay(1)), KIT.uiGreen],
      ['VỀ BA! ' + (pay(2) > 0 ? fmtVND(pay(2)) : 'không tiền thưởng') + half, 'Third place', KIT.uiGreen],
      ['VỀ CUỐI — không tiền thưởng', 'Last place — no prize', KIT.uiRed],
    ];
    toast(M[myPos - 1][0], M[myPos - 1][1], M[myPos - 1][2]);
    if (state.newRecord) toast('Kỷ lục mới: ' + state.time.toFixed(1) + ' s', 'New record!', KIT.uiGold);
  }

  // ---- public: per-substep update ----
  function update(dt) {
    if (!(dt > 0)) return;
    if (!lineGroup) buildLine();               // permanent props, retry till hosted
    state.unlocked = unlocked();
    if (quitArm > 0) quitArm = Math.max(0, quitArm - dt);
    if (state.phase === 'idle') {
      // VIEC code47: guide mode — distance to the line for the HUD row/minimap
      const ps = pState();
      if (ps) {
        state.guideD = Math.hypot(ps.x - cps[0].x, ps.z - cps[0].z);
        state.nearLine = state.guideD <= LINE_HALF;
      }
      return;
    }
    const pd = pState();
    if (pd && pd.dead && state.phase !== 'done') {   // fainted mid-race: the race must not wait forever
      cancel();
      toast('Đã bỏ cuộc đua', 'Race quit', '#ff9d5c');
      return;
    }
    // bug153 #10: a story mission starting mid-race stops the free race
    let storyNow = false;
    try { storyNow = !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { storyNow = false; }
    if (storyNow && !wasStoryLive) {
      cancel();
      toast('Nhiệm vụ cốt truyện bắt đầu — đua tự do đã dừng', 'Story mission started — free race stopped', '#ff9d5c');
    }
    wasStoryLive = storyNow;
    if (state.phase === 'count') {
      state.countdown = Math.max(0, state.countdown - dt);
      const w = Math.ceil(state.countdown + 1e-9);
      if (w < cdLast) { cdLast = w; if (w >= 1) sfx('honk'); }
      if (state.countdown <= 0) {
        state.phase = 'race';
        state.time = 0;
        sfx('bell');
        toast('XUẤT PHÁT!', 'GO!', KIT.uiGreen);
      }
    } else if (state.phase === 'race') {
      state.time += dt;
    }
    if (state.phase === 'race' || state.phase === 'done') updateRivals(dt);
    if (state.phase === 'race') {
      updatePlayerProgress();
      if (state.phase === 'race') syncRank();   // finish() may have ended it
    }
    syncRivals();
    if (state.phase === 'done') {
      doneT += dt;
      if (doneT >= DONE_HOLD) cancel();
    }
  }

  // ---- public: ALL R-key logic lives here (main.js just calls pressR) ----
  // idle: locked toast | guide toggle | correct busy reason | at line → start
  // race/count: first R arms the quit, second R within QUIT_WIN s cancels
  // done: re-race from the line
  // VIEC code70 (owner): leaving a live Grap customer to race loses the order,
  // no pay — same cancel path as pressing N; a pending offer just drifts away.
  function gigLeftForRace() {
    if (ctx.gig && ctx.gig.cancel) ctx.gig.cancel('Bỏ khách đi đua — mất đơn Grap, không có tiền.',
      'You left for a race — Grap order lost, no pay.');
  }
  function pressR() {
    const ph = state.phase;
    if (ph === 'done') { cancel(); if (start()) gigLeftForRace(); return; }
    if (ph === 'race' || ph === 'count') {
      if (quitArm > 0) {
        quitArm = 0;
        cancel();
        toast('Đã bỏ cuộc đua', 'Race quit', '#ff9d5c');
      } else {
        quitArm = QUIT_WIN;
        toast('Nhấn R lần nữa để bỏ cuộc (' + QUIT_WIN + ' s)', 'Press R again to quit', '#ff9d5c');
      }
      return;
    }
    // ---- idle ----
    if (!unlocked()) {
      toast('Đua tự do mở sau nhiệm vụ 31. Tùng Bốc Đầu còn chưa biết mày là ai.',
        'Free race unlocks after mission 31', '#ff9d5c');
      return;
    }
    const ps = pState();
    if (!ps || ps.dead) return;
    if (state.guide && !state.nearLine) { state.guide = false; return; }  // R lần nữa để thôi
    // correct reason first (VIEC #3): wanted > mid-mission > Grab > no two-wheeler
    const stars = (ctx.police && ctx.police.stars) || 0;
    if (stars > 0) {
      toast('Đang bị cảnh sát truy nã thì chưa đua được — lẩn cảnh sát đã!',
        'Shake the police before racing!', '#ff9d5c');
      return;
    }
    if (ctx.story && ctx.story.isActive && ctx.story.isActive()) {
      toast('Đang giữa nhiệm vụ — đua tự do để hôm khác nhé', 'Mid-mission — no free race', '#ff9d5c');
      return;
    }
    if (ctx.missions && ctx.missions.active) {
      toast('Đang có việc của Phây — hoàn thành đã rồi hẵng đua', 'Finish the odd job first', '#ff9d5c');
      return;
    }
    if (ctx.grab && ctx.grab.state && ctx.grab.state.phase && ctx.grab.state.phase !== 'idle') {
      toast('Đang chạy khách Grab — đưa khách tới điểm đến đã rồi hãy đua', 'Finish the Grab fare first', '#ff9d5c');
      return;
    }
    const v = ps.vehicle;
    const two = v && v.state && (v.state.type === 'scooter' || v.state.type === 'motor');
    if (!two) {
      toast('Phải có xe mới đua được chứ!', 'You need a two-wheeler to race!', '#ff9d5c');
      return;
    }
    if (!state.nearLine) {
      state.guide = true;                      // far: route to the line, no teleport
      toast('Đua tự do ở vạch xuất phát hồ Gươm — xem bản đồ nhỏ để biết đường',
        'Follow the route to the start line', '#ffd54a');
      return;
    }
    if (start()) gigLeftForRace();
  }

  return { state, start, cancel, update, pressR };
}