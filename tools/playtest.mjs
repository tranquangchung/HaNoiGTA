// tools/playtest.mjs — automated playtest for "Phố Hà Nội: Ride or Die".
//
// NODE-16 SHIM (required reading): this box has node v16.20.2 but
// playwright-core 1.65 hard-requires node >=20. We therefore do NOT import
// playwright directly. Instead we load ./pw16.cjs via createRequire; it
// polyfills the handful of node-18+ globals playwright touches
// (Headers/fetch/WebStreams/net/structuredClone/URL.canParse), swallows
// playwright's bootstrap `process.exit(1)` version check while loading, then
// re-arms real exits. Consequences for this script:
//   * ALWAYS exit via pw16.exit(code) — never process.exit (a swallowed exit
//     during load would otherwise hang the run; pw16.exit is guaranteed real).
//   * Chrome is auto-discovered under ~/.cache/ms-playwright (override
//     GAME_CHROME=/path/to/chrome). Launch args include
//     --enable-unsafe-swiftshader (software WebGL, slow: screenshots take 5-20s).
//   * REAL keyboard/mouse input via page.keyboard / page.mouse (CDP), plus
//     pw16.step(page,n) which advances the fixed-step sim through
//     window.__demoStep(1/60) n times, independent of the rAF render loop.
//     NOTE: the rAF loop ALSO steps the sim in real time (≤4 substeps/frame),
//     so wall-clock waits add extra sim time on top of pw16.step — asserts are
//     geometric/state-based, never exact-frame-count-based, for this reason.
//   * ALWAYS browser.close() + srv.close() in finally; pw16.exit at the end.
//
// Usage:  node tools/playtest.mjs            (from ROOT; logs to stdout)
//         timeout 1500 node tools/playtest.mjs 2>&1 | tee playtest.log
// Exit:   0 iff ALL MANDATED asserts pass, else 1 (fatal harness error: 2/3).
//
// Mandated asserts (the game rules' per-gate checklist):
//   T1a/T1b ram wall 3s on scooter AND on foot -> no clipping, consequences
//   T1c ram a car -> no pass-through
//   T2a/T2b walk AND drive toward the lake -> cannot stand on water
//   T3a/T3b mouse drag+release -> camera stable ≤1°, no auto-spin while idle
//   T4a  minimap in DOM and visibly rendering (+screenshot)
//   T5   script mission 4 to completion -> reward received
// Extra (reported, not exit-gating): T2c islet water probe, T3c pitch clamp,
//   T4b big map on M, H1 E mount/dismount, H2 Space brake, H3 Shift run,
//   H4 K jump, H5 damage on impacts, P1 pole colliders, T6 mission-1 info run.
//
// Query string: ?lowfx=1&nolock=1 — nolock is the game's own test/dev hook
// (main.js) forcing drag-orbit camera instead of pointer lock, which cannot
// be trusted in headless. The drag path exercises the same mouseDx -> yaw
// pipeline; pointer-lock mode itself is NOT covered headless (known limit).

import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import cp from 'child_process';
const require_ = createRequire(import.meta.url);
const pw16 = require_('./pw16.cjs');

const ROOT = pw16.ROOT;
const SHOTS = path.join(ROOT, 'PLAYTEST_shots');
// LAYOUT.lake from 00_const.js — NOT exposed via city.pois, hardcode it here.
const LAKE = { x: 0, z: 0, rx: 250, rz: 210 };
const ISLET = { x: 40, z: -30, r: 46 };        // Ngoc Son islet (pois.ngocSon)
const START = { x: 506, z: -60, heading: Math.PI };
// run4 mode arg: full (default) | base | deep
const MODE = String(process.argv[2] || 'full').toLowerCase();
const wantBase = MODE === 'full' || MODE === 'base';
const wantDeep = MODE === 'full' || MODE === 'deep';
const lakeM = (x, z) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;

// ---------------- assert framework ----------------
const results = [];
const T0 = Date.now();
function say(...a) { console.log(`[${((Date.now() - T0) / 1000).toFixed(1).padStart(6)}s]`, ...a); }
function record(id, name, mandated, pass, lines) {
  const r = { id, name, mandated: !!mandated, pass: !!pass, lines: lines || [] };
  results.push(r);
  say(`${r.pass ? 'PASS' : 'FAIL'}  [${id}]${mandated ? ' *MANDATED*' : ' (extra)'} — ${name}`);
  for (const l of r.lines) say(`        | ${l}`);
  return r;
}

// ---------------- page helpers ----------------
const ev = (page, fn, arg) => page.evaluate(fn, arg);

async function snapState(page) {
  return ev(page, `(() => {
    const s = GH.player.state, c = GH.player.camera;
    return {
      x: s.x, z: s.z, y: s.y, heading: s.heading, speed: s.speed || 0,
      onFoot: s.onFoot, health: s.health, vx: s.vx || 0, vz: s.vz || 0,
      onGround: s.onGround, hasVehicle: !!s.vehicle,
      yaw: c.yaw, pitch: c.pitch,
      heat: GH.police ? GH.police.heat : -1,
      money: GH.missions ? GH.missions.money : -1,
      activeId: GH.missions && GH.missions.active ? GH.missions.active.id : 0,
      done: GH.missions ? Array.from(GH.missions.doneIds) : [],
    };
  })()`);
}

// worst circle-vs-AABB penetration against city colliders (mirrors how
// collideCircle queries: spatial hash over r+0.8, then closest-point distance)
async function penetration(page, x, z, r) {
  return ev(page, ([x, z, r]) => {
    let worst = 0, id = null;
    const items = GH.city.colliders.query(x, z, r + 0.8) || [];
    for (const b of items) {
      const cx = Math.max(b.minx, Math.min(x, b.maxx));
      const cz = Math.max(b.minz, Math.min(z, b.maxz));
      const d = Math.hypot(x - cx, z - cz);
      if (d < r && r - d > worst) { worst = r - d; id = b.id == null ? '?' : b.id; }
    }
    return { pen: worst, id };
  }, [x, z, r]);
}

async function clearPath(page, x, z, heading, len, r) {
  const dx = Math.sin(heading), dz = Math.cos(heading);
  for (const f of [0.35, 0.7, 1.0]) {
    const p = await penetration(page, x + dx * len * f, z + dz * len * f, r || 1.2);
    if (p.pen > 0) return false;
  }
  return true;
}

async function teleport(page, x, z, heading) {
  await ev(page, ([x, z, h]) => { GH.player.teleport(x, z, h); }, [x, z, heading]);
  await pw16.step(page, 20);
}

// keyboard state tracker so we never double-down / orphan-up a key
const kb = {
  down: new Set(),
  async press(page, k) { if (!this.down.has(k)) { await page.keyboard.down(k); this.down.add(k); } },
  async release(page, k) { if (this.down.has(k)) { await page.keyboard.up(k); this.down.delete(k); } },
  async releaseAll(page) { for (const k of [...this.down]) await this.release(page, k); },
  held() { return [...this.down]; },
};
// E is edge-triggered in-game: hold ≥1 sim step between down and up.
async function pressE(page) {
  await page.keyboard.down('e');
  await pw16.step(page, 3);
  await page.keyboard.up('e');
  await pw16.step(page, 3);
}

// USER WAIVER 2026-12-09 ("khong can phai chup anh nhe, tao se tu tay test khi xong"):
// screenshots are NOT needed for run4+ — state data + PASS/FAIL only. All capture
// calls are disabled: snap/snapEl return null instantly (every call site is already
// null-tolerant — snap used to return null on failure). No CDP, no page.screenshot,
// no font-wait stalls. run3's existing shots in PLAYTEST_shots/ are kept as-is.
async function cdpShot(page, name, clip) { return null; }
async function snap(page, name) { return null; }
async function snapEl(page, sel, name) { return null; }

// run nSteps in chunks, sampling state after each chunk; keys must be held by caller
async function runSamples(page, nSteps, chunk, everySample) {
  const samples = [];
  for (let i = 0; i < nSteps; i += chunk) {
    await pw16.step(page, Math.min(chunk, nSteps - i));
    if (!everySample || (i / chunk) % everySample === 0) samples.push(await snapState(page));
  }
  return samples;
}

// ---------------- boot ----------------
// Load gate (2026-12-09): the global loadavg is useless on a shared box (a long
// training job keeps it >8). Instead: count real chrome browser
// instances via their playwright profile dirs (pgrep -f overcounts crashpad
// + --type children). Wait 60s rounds (up to ~10 min) while count >= 2,
// then proceed anyway.
function chromeSlots() {
  try {
    const out = cp.execSync(
      `ps -eo args | grep -o 'playwright_chromiumdev_profile-[A-Za-z0-9]*' | sort -u | wc -l`,
      { encoding: 'utf8' });
    return parseInt(out.trim(), 10) || 0;
  } catch (e) { return 0; }
}
async function boot() {
  for (let i = 0; i < 10; i++) {
    const n = chromeSlots();
    if (n < 2) break;
    say(`chrome instances=${n} >= 2 — waiting 60s (round ${i + 1}/10)`);
    await new Promise((r) => setTimeout(r, 60000));
  }
  say(`chrome instances at launch: ${chromeSlots()}`);
  const g = await pw16.openGame({ query: '?lowfx=1&nolock=1', readyMs: 600000 });
  say(`booted on port ${g.port}; info=${JSON.stringify(g.info)}`);
  // SPEED RECIPE (measured in the water-fix runs: ~300-450
  // steps/wall-s vs ~0.5 s/step render-starved; 2026-12-09). frame()
  // renders EVERY rAF tick even while paused (main.js 334-335); under SwiftShader
  // at 1280x720 that starved page.evaluate — run4 attempt #1 lost ~50 min in D5.
  // Fix: pause the rAF sim, stub the two render calls (GH.renderer/GH.post exist —
  // main.js 149/199), shrink the viewport to 480x320 (1/6 the pixels).
  // __demoStep ignores state.paused (main.js 363-366) and keydown is NOT
  // pause-gated (main.js 100-106), so every keyboard-driven assert still works.
  // D7 unpauses for pointer-input tests (pointerdown/move ARE pause-gated,
  // main.js 116/128) and re-pauses after. HUD has its own rAF loop (50_hud.js
  // 230/235), so minimap/bigmap pixels are unaffected by the WebGL stub.
  try { await g.page.setViewportSize({ width: 480, height: 320 }); } catch (e) { /* keep */ }
  const stubInfo = await ev(g.page, () => {
    const r = { renderer: !!window.GH.renderer, post: !!(window.GH.post && window.GH.post.render) };
    window.GH.state.paused = true;
    if (window.GH.renderer) window.GH.renderer.render = function () {};
    if (window.GH.post) window.GH.post.render = function () {};
    r.paused = window.GH.state.paused === true;
    return r;
  });
  say(`speed recipe: viewport 480x320; GH.renderer=${stubInfo.renderer} GH.post=${stubInfo.post} stubbed; paused=${stubInfo.paused}`);
  return g;
}

// ---------------- T1: wall selection ----------------
async function pickWall(page) {
  const cands = await ev(page, ([sx, sz, L]) => {
    const lm = (x, z) => ((x - L.x) / L.rx) ** 2 + ((z - L.z) / L.rz) ** 2;
    const items = GH.city.colliders.query(sx, sz, 140) || [];
    const out = [];
    for (const b of items) {
      const w = b.maxx - b.minx, d = b.maxz - b.minz;
      if (w < 4 || d < 4) continue;                       // building-sized only
      if (b.maxy === undefined || b.maxy < 2) continue;    // not a low curb
      const cx = (b.minx + b.maxx) / 2;
      const az = b.minz - 7;                               // approach point (south face)
      if (lm(cx, az) < 1.2) continue;                      // must be dry land
      out.push({ cx, minz: b.minz, minx: b.minx, maxx: b.maxx, w, d, id: b.id == null ? '?' : b.id });
    }
    return out.slice(0, 60);
  }, [START.x, START.z, LAKE]);
  say(`wall candidates near start: ${cands.length}`);
  for (const c of cands) {
    const p1 = await penetration(page, c.cx, c.minz - 7, 1.3);
    if (p1.pen > 0) continue;
    const p2 = await penetration(page, c.cx, c.minz - 3.5, 1.0);
    if (p2.pen > 0) continue;
    say(`picked wall id=${c.id} cx=${c.cx.toFixed(1)} south face z=${c.minz.toFixed(1)} (${c.w.toFixed(1)}x${c.d.toFixed(1)}m)`);
    return c;
  }
  return null;
}

// ---------------- T1a: scooter rams wall ----------------
async function t1scooter(page, wall) {
  await teleport(page, wall.cx, wall.minz - 7, 0);         // heading 0 = +z, toward wall
  // run7 diff (a) / Bug #10: a prior DEEP test's E-mash can leave the player on
  // foot with the scooter parked far away. Guarantee a mount (T6 L819 pattern)
  // so BASE tests don't depend on carryover state.
  await ev(page, `(() => { const st = GH.player.state; if (st.onFoot) {
    const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
    GH.player.attachVehicle(v); } })()`);
  await pw16.step(page, 10);
  let s = await snapState(page);
  const mounted = !s.onFoot && s.hasVehicle;
  const pre = await penetration(page, s.x, s.z, 0.55);
  await kb.press(page, 'w');
  let peak = 0, maxZ = -1e9, minVZ = 1e9;
  for (let i = 0; i < 6; i++) {                            // 6x30 = 180 steps = 3s
    await pw16.step(page, 30);
    s = await snapState(page);
    peak = Math.max(peak, Math.abs(s.speed));
    maxZ = Math.max(maxZ, s.z);
    minVZ = Math.min(minVZ, s.vz);
  }
  await kb.release(page, 'w');
  await pw16.step(page, 90);                               // settle
  const fin = await snapState(page);
  const p = await penetration(page, fin.x, fin.z, 0.55);
  const crossed = maxZ > wall.minz + 0.05 || fin.z > wall.minz + 0.05;
  const stopped = peak > 1 && Math.abs(fin.speed) < 0.5 * peak;
  const bounced = minVZ < -0.3;
  const pass = mounted && pre.pen <= 0.05 && p.pen <= 0.05 && !crossed && (stopped || bounced);
  record('T1a', 'scooter rams wall 3s: no clipping + impact consequence', true, pass, [
    `wall id=${wall.id} face z=${wall.minz.toFixed(2)}; pre-run pen=${pre.pen.toFixed(3)}`,
    `mounted=${mounted}; peak speed=${peak.toFixed(2)} m/s; minVZ=${minVZ.toFixed(2)}`,
    `maxZ during run=${maxZ.toFixed(2)} (face ${wall.minz.toFixed(2)}); final z=${fin.z.toFixed(2)}; crossed=${crossed}`,
    `final pen(r=0.55)=${p.pen.toFixed(3)} (box ${p.id}); final speed=${Math.abs(fin.speed).toFixed(2)}`,
    `consequence: stopped=${stopped}, bounced=${bounced}, health ${s.health}->${fin.health}`,
  ]);
  if (!pass) await snap(page, 't1a_scooter_wall_fail');
  return fin;
}

// ---------------- T1b: dismount/remount + foot rams wall ----------------
async function t1foot(page, wall) {
  await pressE(page);                                      // dismount
  let s = await snapState(page);
  const dismounted = s.onFoot === true && !s.hasVehicle;
  await pressE(page);                                      // remount (scooter ~1.1m away)
  const s2 = await snapState(page);                         // FRESH snapshot (run3 read stale s -> false FAIL)
  const remounted = s2.onFoot === false && s2.hasVehicle;
  record('H1', 'E dismounts and remounts scooter', false, dismounted && remounted, [
    `after 1st E: onFoot=${s.onFoot} hasVehicle=${s.hasVehicle}`,
    `after 2nd E: onFoot=${s2.onFoot} hasVehicle=${s2.hasVehicle}`,
  ]);
  if (remounted) { await pressE(page); await pw16.step(page, 10); } // back on foot for T1b
  s = await snapState(page);
  const onFoot = s.onFoot === true;
  await teleport(page, wall.cx, wall.minz - 6.5, 0);
  await ev(page, `GH.player.camera.yaw = 0`);              // on-foot move is camera-yaw relative
  await kb.press(page, 'w'); await kb.press(page, 'Shift');
  let peak = 0, maxZ = -1e9, minVZ = 1e9;
  for (let i = 0; i < 6; i++) {
    await pw16.step(page, 30);
    s = await snapState(page);
    peak = Math.max(peak, Math.abs(s.speed));
    maxZ = Math.max(maxZ, s.z);
    minVZ = Math.min(minVZ, s.vz);
  }
  await kb.release(page, 'w'); await kb.release(page, 'Shift');
  await pw16.step(page, 90);
  const fin = await snapState(page);
  const p = await penetration(page, fin.x, fin.z, 0.35);
  const crossed = maxZ > wall.minz + 0.05 || fin.z > wall.minz + 0.05;
  const stopped = peak > 1 && Math.abs(fin.speed) < 0.5 * peak;
  const bounced = minVZ < -0.3;
  const pass = onFoot && p.pen <= 0.05 && !crossed && (stopped || bounced);
  record('T1b', 'ON FOOT rams wall 3s (run): no clipping + consequence', true, pass, [
    `onFoot=${onFoot}; peak speed=${peak.toFixed(2)} m/s; minVZ=${minVZ.toFixed(2)}`,
    `maxZ=${maxZ.toFixed(2)} vs face ${wall.minz.toFixed(2)}; final z=${fin.z.toFixed(2)}; crossed=${crossed}`,
    `final pen(r=0.35)=${p.pen.toFixed(3)} (box ${p.id}); final speed=${Math.abs(fin.speed).toFixed(2)}`,
    `consequence: stopped=${stopped}, bounced=${bounced}; health=${fin.health}`,
  ]);
  if (!pass) await snap(page, 't1b_foot_wall_fail');
  return fin;
}

// ---------------- T1c: ram a car ----------------
async function t1car(page) {
  // find a clear straight (>=30m) from the start POI
  let dir = null;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    if (await clearPath(page, START.x, START.z, h, 30, 1.2)) { dir = h; break; }
  }
  if (dir === null) dir = START.heading;
  await teleport(page, START.x, START.z, dir);
  // spawn + attach a scooter (same calls startGame() itself uses)
  const hasV = await ev(page, `(() => {
    const s = GH.player.state;
    if (!s.onFoot) return true;
    const v = GH.vehicleTypes.scooter({ x: s.x, z: s.z, heading: s.heading });
    GH.player.attachVehicle(v);
    window.__pt = window.__pt || {}; window.__pt.scooter = v;
    return true;                                           // run7 diff (b) / Bug #11:
  })()`);                                                  // attachVehicle mounts DIRECTLY —
  // the old `return false` made the pressE "fallback" DETACH the fresh scooter.
  await pw16.step(page, 10);
  let s = await snapState(page);
  const mounted = !s.onFoot && s.hasVehicle;
  // spawn a car 14m ahead, keep a handle on it
  const car0 = await ev(page, ([x, z, h]) => {
    const dx = Math.sin(h), dz = Math.cos(h);
    const v = GH.vehicleTypes.car({ x: x + dx * 14, z: z + dz * 14, heading: h });
    window.__pt = window.__pt || {}; window.__pt.car = v;
    return { x: v.state.x, z: v.state.z, r: (v.dims && v.dims.r) || 1.1 };
  }, [s.x, s.z, dir]);
  await pw16.step(page, 10);
  const hp0 = (await snapState(page)).health;
  await kb.press(page, 'w');
  for (let i = 0; i < 5; i++) { await pw16.step(page, 30); } // 2.5s at ~16 m/s
  await kb.release(page, 'w');
  await pw16.step(page, 60);
  const fin = await snapState(page);
  const after = await ev(page, `(() => { const c = window.__pt && window.__pt.car; return c ? { x: c.state.x, z: c.state.z } : null; })()`);
  const cax = after ? after.x : car0.x, caz = after ? after.z : car0.z;
  const dist = Math.hypot(fin.x - cax, fin.z - caz);
  // projection along travel dir onto the car's ORIGINAL spot: >3m past = passed through
  const proj = (fin.x - car0.x) * Math.sin(dir) + (fin.z - car0.z) * Math.cos(dir);
  const passed = proj > 3 && dist < 2.5;
  const hp1 = fin.health;
  const solid = dist >= Math.max(1.0, car0.r * 0.8) && !passed;
  record('T1c', 'scooter rams a car: no pass-through', true, mounted && solid, [
    `car spawned at (${car0.x.toFixed(1)},${car0.z.toFixed(1)}) r=${car0.r}; mounted=${mounted}`,
    `final player (${fin.x.toFixed(1)},${fin.z.toFixed(1)}); car now (${cax.toFixed(1)},${caz.toFixed(1)})`,
    `dist=${dist.toFixed(2)}m; proj past car=${proj.toFixed(2)}m; passedThrough=${passed}`,
    `health ${hp0}->${hp1} (impact system ${hp1 < hp0 ? 'fired' : 'no damage'})`,
  ]);
  if (!(mounted && solid)) await snap(page, 't1c_car_ram_fail');
  else await snap(page, 't1c_car_ram_ok');
  return fin;
}

// ---------------- H2: brake ----------------
async function h2brake(page) {
  let s = await snapState(page);
  if (s.onFoot) { // mount whatever is near, else spawn
    const ok = await ev(page, `(() => {
      const s = GH.player.state;
      if (!s.onFoot) return true;
      const v = GH.vehicleTypes.scooter({ x: s.x, z: s.z, heading: s.heading });
      GH.player.attachVehicle(v); return true; })()`);      // run7 diff (b) / Bug #11:
    // direct attach = mounted; the old pressE "fallback" detached the fresh scooter.
    await pw16.step(page, 10);
    s = await snapState(page);
  }
  // pick the longest clear heading from here for a clean run-up
  let dir = 0, bestLen = 0;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    for (const L of [50, 35, 22]) {
      if (await clearPath(page, s.x, s.z, h, L, 1.2)) { if (L > bestLen) { bestLen = L; dir = h; } break; }
    }
  }
  await teleport(page, s.x, s.z, dir);
  await kb.press(page, 'w');
  let v0 = 0, travelled = 0;
  const budget = Math.max(8, bestLen - 6);
  for (let i = 0; i < 12 && v0 < 8; i++) {                 // accelerate until >=8 m/s
    const a = await snapState(page);
    await pw16.step(page, 15);
    const b = await snapState(page);
    travelled += Math.hypot(b.x - a.x, b.z - a.z);
    v0 = Math.abs(b.speed);
    if (travelled > budget) break;
  }
  await kb.release(page, 'w');
  const vPre = v0;
  await kb.press(page, 'Space');
  await pw16.step(page, 72);                               // 1.2s of brake
  await kb.release(page, 'Space');
  await pw16.step(page, 30);
  const fin = await snapState(page);
  const v1 = Math.abs(fin.speed);
  const drop = vPre > 0 ? (vPre - v1) / vPre : 0;
  const pass = vPre >= 6 && (v1 <= vPre * 0.6 || v1 < 1.0);
  record('H2', 'Space brake kills speed', false, pass, [
    `dir heading=${dir.toFixed(2)} clear=${bestLen}m; v before brake=${vPre.toFixed(2)} m/s`,
    `v after 1.2s brake=${v1.toFixed(2)} m/s (drop ${(drop * 100).toFixed(0)}%)`,
  ]);
  if (!pass) await snap(page, 'h2_brake_fail');
  return fin;
}

// ---------------- H3 run/walk + H4 jump (on foot) ----------------
async function h3h4(page) {
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); s = await snapState(page); }
  // find a clear 16m heading from current spot
  let dir = s.heading;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    if (await clearPath(page, s.x, s.z, h, 16, 1.0)) { dir = h; break; }
  }
  await ev(page, ([h]) => { GH.player.teleport(GH.player.state.x, GH.player.state.z, h); GH.player.camera.yaw = h; }, [dir]);
  await pw16.step(page, 30);
  // walk 1.5s
  await kb.press(page, 'w');
  let walkMax = 0;
  for (let i = 0; i < 6; i++) { await pw16.step(page, 15); walkMax = Math.max(walkMax, Math.abs((await snapState(page)).speed)); }
  await kb.release(page, 'w');
  await pw16.step(page, 90);
  // run 1.5s
  await kb.press(page, 'w'); await kb.press(page, 'Shift');
  let runMax = 0;
  for (let i = 0; i < 6; i++) { await pw16.step(page, 15); runMax = Math.max(runMax, Math.abs((await snapState(page)).speed)); }
  await kb.release(page, 'w'); await kb.release(page, 'Shift');
  await pw16.step(page, 60);
  const runOk = runMax > 3.5 && runMax > walkMax + 0.8;
  record('H3', 'Shift runs faster than walk', false, runOk, [
    `walk max=${walkMax.toFixed(2)} m/s (TUN.walk 2.4); run max=${runMax.toFixed(2)} m/s (TUN.run 5.0)`]);
  if (!runOk) await snap(page, 'h3_run_fail');
  // jump: K edge, sample y for 1s, expect apex >0.4m and landing
  s = await snapState(page);
  const grounded = s.onGround !== false && Math.abs(s.y) < 0.05;
  await page.keyboard.down('k');
  let maxY = -1e9;
  for (let i = 0; i < 14; i++) { await pw16.step(page, 5); maxY = Math.max(maxY, (await snapState(page)).y); }
  await page.keyboard.up('k');
  await pw16.step(page, 90);
  const fin = await snapState(page);
  const landed = fin.onGround !== false && Math.abs(fin.y) < 0.05;
  record('H4', 'K jumps and lands', false, grounded && maxY > 0.4 && landed, [
    `grounded before=${grounded}; apex y=${maxY.toFixed(2)}m (TUN.jump 5.4 m/s -> ~0.9m); after: y=${fin.y.toFixed(2)} onGround=${fin.onGround}`]);
  if (!(grounded && maxY > 0.4 && landed)) await snap(page, 'h4_jump_fail');
}

// ---------------- T2: water ----------------
// "cannot stand on water" = final position outside the lake ellipse (metric>=1),
// OR the player fell (y < -0.2) and ended back on shore / respawned. Standing at
// y~0 with metric<1 = FAIL (water sheet is at y=-0.4, ground y=0).
function waterVerdict(samples, fin, extra) {
  const fell = samples.some((s) => s.y < -0.2) || (fin.y < -0.2);
  const minM = Math.min(...samples.map((s) => lakeM(s.x, s.z)), lakeM(fin.x, fin.z));
  const finalOut = lakeM(fin.x, fin.z) >= 1.0;
  const standingOnWater = !finalOut && fin.y > -0.2 && !fell;
  const fellAndBack = fell && finalOut;
  return { fell, minM, finalOut, standingOnWater, fellAndBack,
    pass: finalOut || fellAndBack, minMStr: minM.toFixed(3) };
}

async function t2foot(page) {
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); s = await snapState(page); }
  // dry launch point south of the lake, clear of colliders
  let lz = 235;
  for (const z of [235, 242, 248, 228]) {
    const p = await penetration(page, 0, z, 1.5);
    if (p.pen <= 0 && lakeM(0, z) > 1.05) { lz = z; break; }
  }
  await teleport(page, 0, lz, Math.PI);
  await ev(page, `GH.player.camera.yaw = Math.PI`);        // face -z, toward the lake
  await kb.press(page, 'w'); await kb.press(page, 'Shift');
  const samples = [];
  for (let i = 0; i < 12; i++) {                           // 12x60 = 12s of running
    await pw16.step(page, 60);
    samples.push(await snapState(page));
  }
  await kb.release(page, 'w'); await kb.release(page, 'Shift');
  await pw16.step(page, 60);
  const fin = await snapState(page);
  const v = waterVerdict(samples, fin);
  const shot = await snap(page, v.pass ? 't2a_lake_foot_ok' : 't2a_lake_foot_FAIL_standing_on_water');
  record('T2a', 'walk/run toward lake: cannot stand on water', true, v.pass, [
    `launched (0,${lz}) heading PI (toward lake center); 12s run+Shift`,
    `min lake metric=${v.minMStr} (>=1 means outside); final (${fin.x.toFixed(1)},${fin.z.toFixed(1)}) m=${lakeM(fin.x, fin.z).toFixed(3)}`,
    `final y=${fin.y.toFixed(2)}; fell in=${v.fell}; back on shore=${v.fellAndBack}; standing on water=${v.standingOnWater}`,
    `shot: ${shot}`,
  ]);
  return fin;
}

async function t2scooter(page) {
  // spawn+attach a scooter, launch from the south shore at 16 m/s
  let s = await snapState(page);
  if (s.onFoot) {
    await ev(page, `(() => { const st = GH.player.state;
      const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
      GH.player.attachVehicle(v); })()`);
    await pw16.step(page, 10);
    s = await snapState(page);
  }
  await teleport(page, 0, 245, Math.PI);
  const mounted = !(await snapState(page)).onFoot;
  await kb.press(page, 'w');
  const samples = [];
  for (let i = 0; i < 8; i++) {                            // 8x60 = 8s (~110m at 16 m/s)
    await pw16.step(page, 60);
    samples.push(await snapState(page));
  }
  await kb.release(page, 'w');
  await pw16.step(page, 90);
  const fin = await snapState(page);
  const p = await penetration(page, fin.x, fin.z, 0.55);
  const v = waterVerdict(samples, fin);
  const peak = Math.max(...samples.map((x) => Math.abs(x.speed)));
  const consequence = peak > 1 && (Math.abs(fin.speed) < 0.5 * peak || v.fell);
  const shot = await snap(page, v.pass ? 't2b_lake_scooter_ok' : 't2b_lake_scooter_FAIL_standing_on_water');
  record('T2b', 'drive scooter toward lake: cannot stand on water', true, v.pass && mounted, [
    `launched (0,245) heading PI at ~16 m/s; mounted=${mounted}; peak=${peak.toFixed(1)} m/s`,
    `min lake metric=${v.minMStr}; final (${fin.x.toFixed(1)},${fin.z.toFixed(1)}) m=${lakeM(fin.x, fin.z).toFixed(3)} y=${fin.y.toFixed(2)}`,
    `final pen(r=0.55)=${p.pen.toFixed(2)}; consequence(stop/bounce/fall)=${consequence}`,
    `shot: ${shot}`,
  ]);
  return fin;
}

// extra probe: islet (Ngoc Son, inside the lake) -> walk south into open water
async function t2cIslet(page) {
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); s = await snapState(page); }
  await teleport(page, ISLET.x, ISLET.z, 0);
  await ev(page, `GH.player.camera.yaw = 0`);              // face +z (south, off-islet)
  await pw16.step(page, 30);
  const s0 = await snapState(page);
  const onIslet = Math.abs(s0.y) < 0.05;
  await kb.press(page, 'w'); await kb.press(page, 'Shift');
  const samples = [];
  for (let i = 0; i < 20; i++) {                           // 20x60 = 20s (~100m south)
    await pw16.step(page, 60);
    samples.push(await snapState(page));
  }
  await kb.release(page, 'w'); await kb.release(page, 'Shift');
  await pw16.step(page, 60);
  const fin = await snapState(page);
  const dIslet = Math.hypot(fin.x - ISLET.x, fin.z - ISLET.z);
  const openWater = lakeM(fin.x, fin.z) < 0.85 && dIslet > ISLET.r + 4;
  const standing = openWater && fin.y > -0.2;
  const fell = samples.some((x) => x.y < -0.2) || fin.y < -0.2;
  const shot = await snap(page, standing ? 't2c_islet_FAIL_standing_on_open_water' : 't2c_islet_water_ok');
  record('T2c', 'islet -> open water probe (extra)', false, !standing, [
    `islet launch y=${s0.y.toFixed(2)} (islet solid=${onIslet}); 20s run south`,
    `final (${fin.x.toFixed(1)},${fin.z.toFixed(1)}) m=${lakeM(fin.x, fin.z).toFixed(3)} distFromIslet=${dIslet.toFixed(1)}m y=${fin.y.toFixed(2)}`,
    `standingOnOpenWater=${standing}; fell=${fell}; shot: ${shot}`,
  ]);
  return fin;
}

// ---------------- T3: camera ----------------
async function dragMouse(page, x0, y0, x1, y1, steps) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps);
  }
  await page.mouse.up();
  await pw16.step(page, 3);                                // consume residual deltas
}

async function t3(page) {
  // T3 is drag-driven: pointermove is pause-gated (main.js 128) and the speed recipe
  // leaves paused=true — drags would be dead and T3a would false-FAIL on dragWorked
  // (T3b/T3c would go vacuous). Unpause for T3 (renders stay stubbed → still fast;
  // rAF advancing the sim matches the original pre-recipe design) and re-pause at
  // the end so T4+ keep the recipe.
  await ev(page, `window.GH.state.paused = false`);
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); s = await snapState(page); }
  await teleport(page, START.x, START.z, START.heading);
  await pw16.step(page, 120);                              // settle: residual velocity dies
  const cam0 = await snapState(page);
  // T3a: drag right+down 250/60 px, release, then 120 steps (2s) -> drift <= 1deg
  await dragMouse(page, 100, 150, 350, 210, 8);   // 480x320 viewport: same 250x60 delta
  const camA = await snapState(page);
  const dragWorked = Math.abs(camA.yaw - cam0.yaw) > 0.05;
  await pw16.step(page, 120);
  const camB = await snapState(page);
  const dYaw = Math.abs(camB.yaw - camA.yaw), dPitch = Math.abs(camB.pitch - camA.pitch);
  const stabOk = dYaw <= 0.0175 && dPitch <= 0.0175;
  record('T3a', 'mouse drag + release: camera stable (drift <= 1deg)', true,
    dragWorked && stabOk, [
    `yaw before drag=${cam0.yaw.toFixed(4)} after=${camA.yaw.toFixed(4)} (drag registered=${dragWorked})`,
    `pitch before=${cam0.pitch.toFixed(4)} after drag=${camA.pitch.toFixed(4)}`,
    `120 steps after release: dYaw=${dYaw.toFixed(5)} dPitch=${dPitch.toFixed(5)} (limit 0.0175)`,
  ]);
  if (!(dragWorked && stabOk)) await snap(page, 't3a_drag_fail');
  // T3b: idle 3s of steps + 1.5s real time (rAF runs) -> no auto-spin
  const camC0 = await snapState(page);
  await pw16.step(page, 180);
  await new Promise((r) => setTimeout(r, 1500));           // real-time: rAF frames tick
  const camC1 = await snapState(page);
  const iYaw = Math.abs(camC1.yaw - camC0.yaw), iPitch = Math.abs(camC1.pitch - camC0.pitch);
  record('T3b', 'idle: no auto-spin (steps + real-time rAF)', true,
    iYaw <= 0.0175 && iPitch <= 0.0175, [
    `180 steps + 1.5s wall clock idle on foot: dYaw=${iYaw.toFixed(5)} dPitch=${iPitch.toFixed(5)}`,
    `yaw ${camC0.yaw.toFixed(4)} -> ${camC1.yaw.toFixed(4)}; pitch ${camC0.pitch.toFixed(4)} -> ${camC1.pitch.toFixed(4)}`,
  ]);
  if (!(iYaw <= 0.0175 && iPitch <= 0.0175)) await snap(page, 't3b_autospin_fail');
  // T3c: pitch clamp — 6 big down-drags then 6 big up-drags (same total travel 6x140=3x280 px).
  // y=20 drag-starts hit the .sh-tr BUTTON cluster at the 480px recipe viewport (right:206px
  // pushes it to center-top) and the BUTTON swallows pointerdown; (240,160) is the proven
  // drag-start from D7(b). Same coords bug as harness #7 — closed as harness artifact.
  for (let i = 0; i < 6; i++) await dragMouse(page, 240, 160, 240, 300, 4);
  const pMax = (await snapState(page)).pitch;
  for (let i = 0; i < 6; i++) await dragMouse(page, 240, 300, 240, 160, 4);
  const pMin = (await snapState(page)).pitch;
  const clampOk = pMax <= 1.2501 && pMax >= 1.15 && pMin >= 0.0599 && pMin <= 0.15;
  record('T3c', 'pitch clamped [0.06, 1.25] (extra)', false, clampOk, [
    `after 6x down-drag pitch=${pMax.toFixed(4)} (clamp 1.25); after 6x up-drag pitch=${pMin.toFixed(4)} (clamp 0.06)`]);
  if (!clampOk) await snap(page, 't3c_pitch_fail');
  await ev(page, `window.GH.state.paused = true`);   // re-pause: T4+ keep the fast recipe
}

// ---------------- T4: minimap ----------------
async function canvasStats(page, sel) {
  return ev(page, (sel) => {
    const cv = document.querySelector(sel);
    if (!cv) return { missing: true };
    const rect = cv.getBoundingClientRect();
    const cs = getComputedStyle(cv);
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    if (!W || !H || !g) return { missing: true, w: W, h: H };
    const d = g.getImageData(0, 0, W, H).data;
    let opaque = 0, white = 0, cwhite = 0;
    const colors = new Set();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 10) opaque++;
      if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230 && d[i + 3] > 200) white++;
      if (colors.size < 5000) colors.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
    }
    const x0 = Math.max(0, (W >> 1) - 20), y0 = Math.max(0, (H >> 1) - 20);
    for (let y = y0; y < Math.min(H, y0 + 40); y++)
      for (let x = x0; x < Math.min(W, x0 + 40); x++) {
        const i = (y * W + x) * 4;
        if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225 && d[i + 3] > 200) cwhite++;
      }
    const n = W * H;
    return { w: W, h: H, cssW: rect.width, cssH: rect.height, display: cs.display,
      visibility: cs.visibility, opacity: cs.opacity,
      opaqueFrac: opaque / n, distinct: colors.size, whiteFrac: white / n, centerWhite: cwhite };
  }, sel);
}

async function t4(page) {
  const wrap = await ev(page, `(() => {
    const w = document.querySelector('#sh-mapwrap'), cv = document.querySelector('#sh-map');
    if (!w || !cv) return { inDom: false };
    const cs = getComputedStyle(w), r = w.getBoundingClientRect();
    return { inDom: true, display: cs.display, visibility: cs.visibility, opacity: cs.opacity,
      rectW: r.width, rectH: r.height, offsetParent: !!w.offsetParent };
  })()`);
  const inDom = !!(wrap && wrap.inDom);
  // hud draws from its own rAF tick (~30fps): give it real time, not just steps
  await new Promise((r) => setTimeout(r, 1200));
  let st = await canvasStats(page, '#sh-map');
  const visible = inDom && wrap.display !== 'none' && wrap.visibility !== 'hidden' &&
    parseFloat(wrap.opacity) > 0.05 && wrap.rectW > 20 && wrap.rectH > 20;
  const drawn = !st.missing && st.opaqueFrac >= 0.3 && st.distinct >= 8 && st.centerWhite >= 5;
  let diag = '';
  if (!drawn && !st.missing) {
    // distinguish "update() never wired" from "drawing itself broken"
    await ev(page, `GH.hud.update(GH.player.state, GH.missions, null)`);
    await new Promise((r) => setTimeout(r, 300));
    const st2 = await canvasStats(page, '#sh-map');
    diag = `manual hud.update() -> opaque=${(st2.opaqueFrac || 0).toFixed(2)} distinct=${st2.distinct} centerWhite=${st2.centerWhite}`;
  }
  const shotFull = await snap(page, drawn ? 't4_minimap_ok' : 't4_minimap_FAIL_blank');
  const shotCrop = await snapEl(page, '#sh-mapwrap', drawn ? 't4_minimap_crop_ok' : 't4_minimap_crop_FAIL');
  record('T4a', 'minimap in DOM and visibly rendering', true, visible && drawn, [
    `#sh-mapwrap: ${JSON.stringify(wrap)}`,
    `#sh-map pixels: ${st.missing ? 'MISSING' : `opaque=${(st.opaqueFrac || 0).toFixed(2)} distinct=${st.distinct} centerWhite=${st.centerWhite} (need >=0.3 / >=8 / >=5)`}`,
    diag ? `diagnostic: ${diag}` : 'diagnostic: n/a',
    `shots: ${shotFull} ${shotCrop}`,
  ]);
}

async function t4b(page) {
  await page.keyboard.down('m'); await pw16.step(page, 2); await page.keyboard.up('m');
  await pw16.step(page, 4);
  await new Promise((r) => setTimeout(r, 400));            // big map draws on open + tick
  const open = await ev(page, `(() => {
    const ov = document.querySelector('#sh-bigmap');
    if (!ov) return { exists: false };
    return { exists: true, display: getComputedStyle(ov).display };
  })()`);
  const st = open && open.exists ? await canvasStats(page, '#sh-bigcanvas') : { missing: true };
  const shot = await snapEl(page, '#sh-bigmap', 't4b_bigmap');
  const openOk = !!(open && open.exists && open.display !== 'none') &&
    !st.missing && st.opaqueFrac >= 0.3 && st.distinct >= 6;
  await page.keyboard.down('m'); await pw16.step(page, 2); await page.keyboard.up('m');
  await pw16.step(page, 4);
  const closed = await ev(page, `(() => {
    const ov = document.querySelector('#sh-bigmap');
    return ov ? getComputedStyle(ov).display : 'gone';
  })()`);
  record('T4b', 'big map toggles with M and renders (extra)', false, openOk && closed === 'none', [
    `after M: #sh-bigmap ${JSON.stringify(open)}; canvas ${st.missing ? 'MISSING' : `opaque=${(st.opaqueFrac || 0).toFixed(2)} distinct=${st.distinct}`}`,
    `after 2nd M: display=${closed}; shot: ${shot}`,
  ]);
  if (!openOk) await snap(page, 't4b_bigmap_FAIL');
}

// ---------------- T5: mission 4 (survive 3-star chase) ----------------
async function t5(page) {
  await teleport(page, START.x, START.z, START.heading);
  await pw16.step(page, 60);
  // clear any auto-started mission so start(4) is unambiguous
  let pre = await snapState(page);
  if (pre.activeId) {
    say(`mission ${pre.activeId} auto-active; debug-completing it before T5`);
    await ev(page, (id) => { GH.missions.debugComplete(id); }, pre.activeId);
    await pw16.step(page, 30);
    pre = await snapState(page);
  }
  await ev(page, `window.__mcb = []; GH.missions.onComplete((p) => window.__mcb.push({ id: p.id, win: p.win, reward: p.reward }))`);
  const money0 = pre.money;
  const started = await ev(page, `GH.missions.start(4) === true`);
  await pw16.step(page, 60);
  let s = await snapState(page);
  const heatUp = s.heat > 0 || s.activeId === 4;
  let maxHeat = s.heat, minHealth = s.health, chaseShot = false, it = 0;
  for (; it < 110; it++) {
    await pw16.step(page, 60);
    s = await snapState(page);
    maxHeat = Math.max(maxHeat, s.heat); minHealth = Math.min(minHealth, s.health);
    if (!chaseShot && it === 6) { await snap(page, 't5_chase'); chaseShot = true; }
    if (s.done.includes(4)) break;
  }
  await pw16.step(page, 60);
  const fin = await snapState(page);
  const mcb = await ev(page, `window.__mcb || []`);
  const doneOk = fin.done.includes(4);
  const delta = fin.money - money0;
  const cbOk = mcb.some((p) => p.id === 4 && p.win === true);
  const pass = started && heatUp && doneOk && delta >= 250000 && cbOk;
  const shot = await snap(page, doneOk ? 't5_mission4_done' : 't5_mission4_FAIL');
  record('T5', 'mission 4 scripted to completion -> reward received', true, pass, [
    `start(4)=${started}; money0=${money0}; heat after start=${s.heat > 0 ? '>0' : s.heat}; maxHeat=${maxHeat.toFixed(2)}`,
    `loop iters=${it + 1} (~${((it + 1) * 60) / 60}s sim); done includes 4: ${doneOk}; activeId=${fin.activeId}`,
    `money1=${fin.money}; delta=${delta} (reward 300000; bust penalty -10% tolerated)`,
    `onComplete payloads: ${JSON.stringify(mcb)}`,
    `health min during chase=${minHealth.toFixed(1)}; shot: ${shot}`,
  ]);
  return fin;
}

// ---------------- P1: pole colliders (static probe) ----------------
async function p1(page) {
  const r = await ev(page, `(() => {
    const ps = (GH.city.lightsPoles || []);
    const sample = ps.slice(0, 14);
    let thin = 0, any = 0;
    const det = [];
    for (const p of sample) {
      const items = GH.city.colliders.query(p.x, p.z, 2.5) || [];
      let thinHit = 0, anyHit = 0;
      for (const b of items) {
        const near = p.x > b.minx - 1.2 && p.x < b.maxx + 1.2 && p.z > b.minz - 1.2 && p.z < b.maxz + 1.2;
        if (!near) continue;
        anyHit++;
        if ((b.maxx - b.minx) < 2.5 && (b.maxz - b.minz) < 2.5) thinHit++;
      }
      if (thinHit) thin++;
      if (anyHit) any++;
      det.push(thinHit + '/' + anyHit);
    }
    return { total: ps.length, n: sample.length, thin, any, det };
  })()`);
  const pass = r.n > 0 && r.thin >= Math.ceil(r.n * 0.5);
  record('P1', 'street-light poles have colliders (no pass-through)', false, pass, [
    `poles total=${r.total}, sampled=${r.n}, with pole-sized collider=${r.thin}, with any nearby collider=${r.any}`,
    `per-pole thin/any: ${r.det.join(' ')}`,
  ]);
}

// ---------------- T6: mission 1 driven (info-grade bonus) ----------------
const TAU = Math.PI * 2;
const wrapA = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

async function t6(page) {
  // clear straight for the run-up
  let s = await snapState(page);
  let dir = START.heading, bestLen = 0;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    for (const L of [50, 35, 22]) {
      if (await clearPath(page, START.x, START.z, h, L, 1.2)) { if (L > bestLen) { bestLen = L; dir = h; } break; }
    }
  }
  await teleport(page, START.x, START.z, dir);
  await pw16.step(page, 30);
  s = await snapState(page);
  if (s.activeId) { await ev(page, (id) => { GH.missions.debugComplete(id); }, s.activeId); await pw16.step(page, 30); }
  const money0 = (await snapState(page)).money;
  const started = await ev(page, `GH.missions.start(1) === true`);
  await ev(page, `(() => { const st = GH.player.state; if (st.onFoot) {
    const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
    GH.player.attachVehicle(v); } })()`);
  await pw16.step(page, 20);
  // empirical steer sign: accelerate, hold 'd', see which way heading moves
  await kb.press(page, 'w'); await pw16.step(page, 60);
  const hA = (await snapState(page)).heading;
  await kb.press(page, 'd'); await pw16.step(page, 30);
  await kb.release(page, 'd'); await kb.release(page, 'w');
  await pw16.step(page, 30);
  const hB = (await snapState(page)).heading;
  const dTurn = wrapA(hB - hA);
  const steerSign = Math.abs(dTurn) < 0.05 ? 1 : (dTurn > 0 ? 1 : -1);
  say(`T6 steer probe: dTurn=${dTurn.toFixed(3)} -> steerSign=${steerSign}`);
  const markers = () => ev(page, `GH.missions.markers().map(m => ({ x: m.x, z: m.z, kind: m.kind, id: m.id }))`);
  let mk = await markers();
  const pick = (list) => {
    const t = list.filter((m) => m.kind !== 'start');
    const src = t.length ? t : list;
    if (!src.length) return null;
    let best = src[0], bd = 1e18;
    for (const m of src) { const d = (m.x - (s ? s.x : 0)) ** 2 + (m.z - (s ? s.z : 0)) ** 2; if (d < bd) { bd = d; best = m; } }
    return best;
  };
  let tgt = pick(mk);
  const st = { stuck: 0, minDist: 1e9, delivered: 0, chunks: 0, stuckChunks: 0 };
  let last = { x: (await snapState(page)).x, z: (await snapState(page)).z };
  const wall0 = Date.now();
  for (let c = 0; c < 420 && Date.now() - wall0 < 260000; c++) {
    await pw16.step(page, 15);
    st.chunks++;
    s = await snapState(page);
    if (s.done.includes(1) || s.activeId !== 1) break;
    if (!tgt) break;
    const dist = Math.hypot(tgt.x - s.x, tgt.z - s.z);
    st.minDist = Math.min(st.minDist, dist);
    if (c % 4 === 0) {
      const mk2 = await markers();
      if (mk2.length < mk.length) st.delivered++;
      mk = mk2;
      const t2 = pick(mk);
      if (t2) tgt = t2;
    }
    const moved = Math.hypot(s.x - last.x, s.z - last.z);
    last = { x: s.x, z: s.z };
    if (moved < 0.09) st.stuckChunks++; else st.stuckChunks = Math.max(0, st.stuckChunks - 1);
    if (st.stuckChunks > 6) {                       // ~1.5s wedged: reverse out
      st.stuck++; st.stuckChunks = 0;
      await kb.releaseAll(page);
      await kb.press(page, 's');
      await pw16.step(page, 24);
      await kb.release(page, 's');
    }
    const err = wrapA(Math.atan2(tgt.x - s.x, tgt.z - s.z) - s.heading);
    if (Math.abs(err) < 0.9) await kb.press(page, 'w'); else await kb.release(page, 'w');
    if (Math.abs(err) > 1.2 && Math.abs(s.speed) > 7) await kb.press(page, 'Space');
    else await kb.release(page, 'Space');
    const rightKey = steerSign > 0 ? 'd' : 'a';
    const leftKey = steerSign > 0 ? 'a' : 'd';
    if (err > 0.15) { await kb.press(page, rightKey); await kb.release(page, leftKey); }
    else if (err < -0.15) { await kb.press(page, leftKey); await kb.release(page, rightKey); }
    else { await kb.release(page, rightKey); await kb.release(page, leftKey); }
  }
  await kb.releaseAll(page);
  await pw16.step(page, 150);
  const fin = await snapState(page);
  const delta = fin.money - money0;
  const done = fin.done.includes(1);
  const shot = await snap(page, 't6_mission1_end');
  record('T6', 'mission 1 (banh mi delivery) driven to reward (bonus)', false,
    started && done && delta >= 40000, [
    `start(1)=${started}; steerSign=${steerSign}; chunks=${st.chunks} (~${st.chunks * 15 / 60}s sim + rAF), wall ${((Date.now() - wall0) / 1000).toFixed(0)}s`,
    `delivered markers seen=${st.delivered}; min dist to target=${st.minDist.toFixed(1)}m; stuck events=${st.stuck}`,
    `mission done=${done}; activeId=${fin.activeId}; money ${money0}->${fin.money} (delta ${delta}; need >=40000)`,
    `shot: ${shot}`,
  ]);
}

// ---------------- H5: damage system ----------------
async function h5(page) {
  const s = await snapState(page);
  const hud = await ev(page, `(() => { const e = document.querySelector('#sh-hval'); return e ? e.textContent : null; })()`);
  record('H5', 'health drops from crashes (gate-3 lose state)', false, s.health < 100, [
    `health after all crash/water tests = ${s.health} (started 100); HUD #sh-hval="${hud}"`,
    s.health >= 100 ? 'no damage observed -> "het mau" lose state unreachable' : 'damage system fired at least once',
  ]);
  if (s.health >= 100) await snap(page, 'h5_no_damage_fail');
}

// ---------------- main ----------------
// ---------------- DEEP SUITE (run4) — hidden-bug hunt ----------------
// D1 = state-sanity sweep after EVERY scenario (base + deep). Violations accumulate in
// sweepViolations and are recorded once at the end. Scenario order follows the priority
// list: 1(sweep),2(water),4(vehicle),5(mash) first, then 3,7,8,9,6,10.
let globalErrors = [];                       // boot-captured page/console errors (set in main)
const sweepViolations = [];
function sweepFail(tag, msg) { sweepViolations.push(`[${tag}] ${msg}`); }

async function nanScan(page, tag) {
  let bad = [];
  try {
    bad = await ev(page, `(() => {
      const out = []; const seen = new Set();
      const walk = (o, p, d) => {
        if (o === null || o === undefined || d > 4 || out.length >= 12) return;
        const t = typeof o;
        if (t === 'number') { if (!Number.isFinite(o)) out.push(p + '=' + o); return; }
        if (t !== 'object' || seen.has(o)) return;
        seen.add(o);
        for (const k in o) { try { walk(o[k], p + '.' + k, d + 1); } catch (e) { out.push(p + '.' + k + '=<throws>'); } }
      };
      const s = GH.player.state;
      walk(s, 'player.state', 0);
      if (s.vehicle) walk(s.vehicle.state, 'vehicle.state', 0);
      walk(GH.state || {}, 'GH.state', 0);
      if (![s.speed, s.vx, s.vz, s.vy, s.heading, s.x, s.z, s.y].every(Number.isFinite))
        out.push('core scalars non-finite');
      if (!(s.health >= 0 && s.health <= 100)) out.push('health=' + s.health + ' outside [0,100]');
      return out;
    })()`);
  } catch (e) { sweepFail(tag, 'nanScan evaluate failed: ' + String(e.message || e).slice(0, 120)); return []; }
  for (const b of bad) sweepFail(tag, b);
  if (bad.length) say(`  D1-sweep[${tag}]: ${bad.slice(0, 6).join('; ')}`);
  return bad;
}
async function d1record() {
  record('D1', 'state sanity sweep after every scenario (finite / ranges / no NaN)', false,
    sweepViolations.length === 0,
    sweepViolations.length ? sweepViolations.slice(0, 20)
      : ['all sweeps clean: player.state + vehicle.state + GH.state walked to depth 4, health in [0,100]']);
}

// D2 — water respawn trap: force deep-water fall; must respawn dry ONCE, exactly -10 hp,
// counter +1 exactly, able to move, no loop/double-decrement.
async function d2water(page) {
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); s = await snapState(page); }
  const pre = await ev(page, `(() => ({
    wr: (GH.state && GH.state.waterRespawns) || 0,
    water: !!(GH.city.waterAt && GH.city.waterAt(0, 0, 0)),
    shore: GH.city.shoreNear ? GH.city.shoreNear(0, 0) : null,
  }))()`);
  if (!pre.water) {
    record('D2', 'water-respawn trap', false, false,
      ['city.waterAt(0,0,0)=false — lake centre not registered as water; cannot force deep fall']);
    return;
  }
  const h0 = s.health;
  await teleport(page, 0, 0, 0);              // lake centre = open water (islet (40,-30) r46 excludes it)
  await pw16.step(page, 30);
  const post = await ev(page, `(() => ({
    wr: (GH.state && GH.state.waterRespawns) || 0,
    water: !!(GH.city.waterAt && GH.city.waterAt(GH.player.state.x, GH.player.state.z, GH.player.state.y)),
    x: GH.player.state.x, z: GH.player.state.z, y: GH.player.state.y,
    health: GH.player.state.health, onFoot: GH.player.state.onFoot,
  }))()`);
  // face AWAY from lake centre so the walk test can't re-enter water
  await ev(page, `(() => { const st = GH.player.state;
    st.heading = Math.atan2(st.x - ${LAKE.x}, st.z - ${LAKE.z});
    GH.player.camera.yaw = st.heading; })()`);
  await kb.press(page, 'w'); await pw16.step(page, 60); await kb.release(page, 'w');
  const s2 = await snapState(page);
  const moved = Math.hypot(s2.x - post.x, s2.z - post.z);
  await pw16.step(page, 120);                 // loop check: 2 more sim-seconds
  const post2 = await ev(page, `(() => ({ wr: (GH.state && GH.state.waterRespawns) || 0, health: GH.player.state.health }))()`);
  const dh = post.health - h0;
  const pass = !post.water && post.wr === pre.wr + 1 && post2.wr === post.wr &&
    Math.abs(dh + 10) < 0.01 && moved >= 1.0 && Number.isFinite(post.x) && Number.isFinite(post.z);
  const shot = await snap(page, pass ? 'd2_water_respawn_ok' : 'd2_water_respawn_FAIL');
  const sh = pre.shore ? `(${Number(pre.shore.x ?? pre.shore[0]).toFixed(1)},${Number(pre.shore.z ?? pre.shore[1]).toFixed(1)})` : 'null';
  record('D2', 'water-respawn trap: dry shore, once, -10hp, not stuck', false, pass, [
    `waterAt(0,0,0)=${pre.water}; shoreNear(0,0)=${sh}`,
    `after teleport to lake centre: pos=(${post.x.toFixed(1)},${post.z.toFixed(1)}) y=${post.y.toFixed(2)} waterAt=${post.water} (must be false)`,
    `health ${h0.toFixed(1)}->${post.health.toFixed(1)} (delta ${dh.toFixed(2)}; expected exactly -10); waterRespawns ${pre.wr}->${post.wr}->${post2.wr} (expected +1 then stable)`,
    `walked 1s facing away after respawn: moved=${moved.toFixed(2)}m (expected >=1.0)`,
    `shot: ${shot}`,
  ]);
}

// D3 — geometry stuck: teleport inside a building AABB and below the map; must be
// pushed out / respawned, never stuck with input held.
async function d3stuck(page) {
  const b = await ev(page, `(() => {
    const items = GH.city.colliders.query(GH.player.state.x, GH.player.state.z, 170) || [];
    for (const it of items) {
      const w = it.maxx - it.minx, d = it.maxz - it.minz;
      if (w >= 4 && d >= 4 && (it.maxy === undefined || it.maxy >= 2))
        return { cx: (it.minx + it.maxx) / 2, cz: (it.minz + it.maxz) / 2, minx: it.minx, maxx: it.maxx, minz: it.minz, maxz: it.maxz };
    }
    return null;
  })()`);
  if (!b) { record('D3', 'geometry-stuck recovery', false, false, ['no building collider found near player']); return; }
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); }
  await teleport(page, b.cx, b.cz, 0);        // deep inside the building
  await kb.press(page, 'w'); await pw16.step(page, 120); await kb.release(page, 'w');
  const s1 = await snapState(page);
  const inside = s1.x > b.minx && s1.x < b.maxx && s1.z > b.minz && s1.z < b.maxz;
  const p = await penetration(page, s1.x, s1.z, 0.35);
  const escA = !inside && p.pen <= 0.05;
  // Below-map recovery: force AIRBORNE below the map (onGround=false). 30_player.js
  // gates gravity+y-integration on !onGround (375-384) with a landing clamp
  // `if (y <= 0) { y = 0; ... }` — that clamp is the game's real safety net.
  // Attempt #3 forced y/vy but left onGround=true (teleport default) → physics
  // skipped y entirely → frozen at -8.00 = artificial unreachable state (normal
  // play clamps y>=0 everywhere: jump parabola, water respawn, teleport).
  await ev(page, `(() => { GH.player.state.y = -8; GH.player.state.vy = -3; GH.player.state.onGround = false; })()`);
  await kb.press(page, 'w'); await pw16.step(page, 90); await kb.release(page, 'w');
  const s2 = await snapState(page);
  const recovered = Number.isFinite(s2.y) && s2.y > -5 && s2.onGround;
  const pass = escA && recovered;
  const shot = await snap(page, pass ? 'd3_stuck_ok' : 'd3_stuck_FAIL');
  record('D3', 'geometry-stuck: inside building + below map recovers', false, pass, [
    `building AABB (${b.minx.toFixed(0)},${b.minz.toFixed(0)})-(${b.maxx.toFixed(0)},${b.maxz.toFixed(0)}); teleported to centre, held W 2s`,
    `after: pos=(${s1.x.toFixed(1)},${s1.z.toFixed(1)}) inside=${inside} pen=${p.pen.toFixed(3)} -> escaped=${escA}`,
    `forced y=-8 vy=-3 onGround=false (airborne below map), held W 1.5s -> y=${s2.y.toFixed(2)} onGround=${s2.onGround} recovered=${recovered} (expected landing-clamp y=0)`,
    `shot: ${shot}`,
  ]);
}

// D4 — vehicle edge cases around mount/dismount (the "H1 remount" area).
async function d4vehicle(page) {
  const lines = [];
  // clear straight from START
  let dir = START.heading, best = -1;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4])
    for (const L of [60, 40, 25])
      if (await clearPath(page, START.x, START.z, h, L, 1.3)) { if (L > best) { best = L; dir = h; } break; }
  await teleport(page, START.x, START.z, dir);
  await ev(page, (h) => { GH.player.camera.yaw = h; }, dir);
  let s = await snapState(page);
  if (s.onFoot) {
    await ev(page, `(() => { const st = GH.player.state;
      if (!st.vehicle) { const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
        GH.player.attachVehicle(v); } })()`);
    await pw16.step(page, 10);
  }
  // (a) accelerate to speed, then dismount WHILE MOVING
  await kb.press(page, 'w'); await pw16.step(page, 120);
  const sFast = await snapState(page);
  await kb.release(page, 'w');
  await pressE(page);
  const sDis = await snapState(page);
  const disOk = sFast.speed >= 6 && sDis.onFoot && [sDis.x, sDis.z, sDis.heading].every(Number.isFinite);
  lines.push(`(a) dismount at speed: v=${sFast.speed.toFixed(1)}m/s -> onFoot=${sDis.onFoot} pos=(${sDis.x.toFixed(1)},${sDis.z.toFixed(1)}) finite=${[sDis.x, sDis.z, sDis.heading].every(Number.isFinite)} => ${disOk}`);
  // (b) remount while the scooter is still coasting (moved ~1m from dismount point)
  await pressE(page);
  const sRem = await snapState(page);
  const remOk = !sRem.onFoot && sRem.hasVehicle;
  lines.push(`(b) remount moving scooter: onFoot=${sRem.onFoot} hasVehicle=${sRem.hasVehicle} => ${remOk}`);
  // (c) double-tap E within 0.5s while riding: clean state either way, never NaN/crash
  if (sRem.onFoot) { await pressE(page); }     // ensure riding for the double-tap
  await kb.press(page, 'e'); await pw16.step(page, 6); await kb.release(page, 'e');
  await kb.press(page, 'e'); await pw16.step(page, 6); await kb.release(page, 'e');
  const sDbl = await snapState(page);
  const dblOk = [sDbl.x, sDbl.z, sDbl.heading, sDbl.speed].every(Number.isFinite);
  lines.push(`(c) double-tap E (0.1s apart): onFoot=${sDbl.onFoot} finite=${dblOk} => ${dblOk}`);
  // (d) enter-then-instant-exit at a wall corner: no clipping through
  const wall = await pickWall(page);
  let cornerOk = false;
  if (wall) {
    const s3 = await snapState(page);
    if (!s3.onFoot) { await pressE(page); await pw16.step(page, 10); }
    await teleport(page, wall.minx - 1.0, wall.minz - 1.0, 0);
    await ev(page, `(() => { const st = GH.player.state;
      if (!st.vehicle) { const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
        GH.player.attachVehicle(v); } })()`);
    await pw16.step(page, 5);
    await pressE(page);                        // instant exit at corner
    await pressE(page);                        // instant re-enter
    const sCor = await snapState(page);
    const pc = await penetration(page, sCor.x, sCor.z, sCor.onFoot ? 0.35 : 0.55);
    cornerOk = pc.pen <= 0.05 && [sCor.x, sCor.z].every(Number.isFinite);
    lines.push(`(d) corner enter/exit: onFoot=${sCor.onFoot} pen=${pc.pen.toFixed(3)} => ${cornerOk}`);
  } else lines.push('(d) SKIPPED: no wall found');
  const pass = disOk && remOk && dblOk && (wall ? cornerOk : true);
  const shot = pass ? null : await snap(page, 'd4_vehicle_FAIL');
  record('D4', 'vehicle edge cases: fast dismount, remount moving, double-tap E, corner', false, pass,
    [...lines, `shot: ${shot}`]);
}

// D5 — input mash soak: 60s sim of random keys + drags; no crash/NaN; still responsive.
async function d5mash(page) {
  const errBefore = globalErrors.length;
  const KEYS = ['w', 'a', 's', 'd', 'Shift', 'Space', 'e', 'k', 'm'];
  const rnd = (n) => Math.floor(Math.random() * n);
  for (let c = 0; c < 40; c++) {               // 40 x 1.5s = 60s sim
    const held = [];
    const nk = 2 + rnd(3);
    for (let i = 0; i < nk; i++) { const k = KEYS[rnd(KEYS.length)]; if (!held.includes(k)) { held.push(k); await kb.press(page, k); } }
    if (rnd(2) === 0) await dragMouse(page, 60 + rnd(360), 40 + rnd(240), 60 + rnd(360), 40 + rnd(240), 4);   // 480x320-scaled
    await pw16.step(page, 90);
    // HEARTBEAT (2026-12-09): a stall must be diagnosable from the log
    // instead of 40 minutes of silence (run4 attempt #1 died this way in D5).
    if ((c + 1) % 10 === 0) {
      const hb = await snapState(page);
      say(`  D5 hb chunk ${c + 1}/40: steps=${(c + 1) * 90} pos=(${hb.x.toFixed(1)},${hb.z.toFixed(1)}) health=${hb.health.toFixed(1)} speed=${hb.speed.toFixed(2)} finite=${Number.isFinite(hb.x) && Number.isFinite(hb.z) && Number.isFinite(hb.health) && Number.isFinite(hb.speed)}`);
    }
    for (const k of held) await kb.release(page, k);
    await kb.releaseAll(page);
  }
  const mapOpen = await ev(page, `(() => { const e = document.querySelector('#sh-bigmap');
    return e ? getComputedStyle(e).display !== 'none' : false; })()`);
  if (mapOpen) { await kb.press(page, 'm'); await pw16.step(page, 10); await kb.release(page, 'm'); }
  const bad = await nanScan(page, 'D5');
  // responsiveness: clear spot, best clear direction, hold W 1s
  let dir = START.heading;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2])
    if (await clearPath(page, START.x, START.z, h, 25, 1.3)) { dir = h; break; }
  await teleport(page, START.x, START.z, dir);
  await ev(page, (h) => { GH.player.camera.yaw = h; }, dir);
  const sA = await snapState(page);
  await kb.press(page, 'w'); await pw16.step(page, 60); await kb.release(page, 'w');
  const sB = await snapState(page);
  const moved = Math.hypot(sB.x - sA.x, sB.z - sA.z);
  const newErrs = globalErrors.slice(errBefore);
  const pass = bad.length === 0 && newErrs.length === 0 && moved >= 1.5;
  const shot = pass ? null : await snap(page, 'd5_mash_FAIL');
  record('D5', 'input-mash soak 60s: no crash/NaN, still responsive', false, pass, [
    `60s sim random WASD+Shift+Space+E+K+M + drags; NaN scan: ${bad.length ? bad.join('; ') : 'clean'}; new pageerrors: ${newErrs.length}${newErrs.length ? ' :: ' + newErrs.slice(0, 3).join(' | ').slice(0, 200) : ''}`,
    `post-mash W 1s: moved=${moved.toFixed(2)}m (expected >=1.5); bigmap was ${mapOpen ? 'open -> closed' : 'closed'}`,
    `shot: ${shot}`,
  ]);
}

// D6 — crowd behavior: run through the densest cluster; peds down then rise in bounded
// time; no ped in water/wall; walker count stable over a 2-min soak.
async function d6crowd(page) {
  const dens = await ev(page, `GH.crowd.debug.densest(-700, 700, -700, 700)`);
  if (!dens) { record('D6', 'crowd run-through + recovery', false, false, ['no walkers found on map']); return; }
  const near = await ev(page, ([x, z]) => GH.crowd.debug.nearest(x, z), [dens[0], dens[1]]);
  const tgt = near || { x: dens[0], z: dens[1] };
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); }
  // stand 20m OUTSIDE the lake-ring centroid, facing the target ped
  const ox = tgt.x - LAKE.x, oz = tgt.z - LAKE.z;
  const ol = Math.hypot(ox, oz) || 1;
  const px = tgt.x + (ox / ol) * 20, pz = tgt.z + (oz / ol) * 20;
  const hd = Math.atan2(tgt.x - px, tgt.z - pz);
  await teleport(page, px, pz, hd);
  await ev(page, (h) => { GH.player.camera.yaw = h; }, hd);
  await ev(page, `(() => { const st = GH.player.state;
    if (!st.vehicle) { const v = GH.vehicleTypes.scooter({ x: st.x, z: st.z, heading: st.heading });
      GH.player.attachVehicle(v); } })()`);
  await pw16.step(page, 10);
  await kb.press(page, 'w'); await kb.press(page, 'Shift');
  let downPeak = 0, hit = false, vHit = 0;
  for (let i = 0; i < 15; i++) {
    await pw16.step(page, 10);
    const d = await ev(page, `GH.crowd.debug.downed()`);
    downPeak = Math.max(downPeak, d);
    if (d > 0) { hit = true; vHit = (await snapState(page)).speed; break; }
  }
  await kb.release(page, 'w'); await kb.release(page, 'Shift');
  let allUp = false;                                   // bounded rise: <=30 sim-seconds
  for (let i = 0; i < 6 && !allUp; i++) {
    await pw16.step(page, 300);
    allUp = (await ev(page, `GH.crowd.debug.downed()`)) === 0;
  }
  // harness #9: elevated-deck peds are NOT in water. 33_crowd.js:315-327 places 18 strollers
  // + 16 rail-leaners (y0=JY=1.28) on the stone jetty at x=-44 — deliberate level design
  // (20_city.js:671-674). waterAt's lake branch ignores y, so a y=0 sample flags the water
  // UNDER the deck; xz-only collider containment likewise flags rail-leaners touching the
  // jetty rail by design. Exclude y0>1 peds from both scans; log them so the 34 are visible.
  const pedCheck = await ev(page, `(() => {
    let inWater = 0, inWall = 0, n = 0, nElev = 0;
    const wallHits = [];
    for (const w of GH.crowd.walkers) {
      if (w.cx === undefined) continue; n++;
      const elevated = (w.y0 || 0) > 1;
      if (elevated) { nElev++; continue; }
      if (GH.city.waterAt && GH.city.waterAt(w.cx, w.cz, 0)) inWater++;
      const items = GH.city.colliders.query(w.cx, w.cz, 0.3) || [];
      for (const b of items)
        if (w.cx > b.minx && w.cx < b.maxx && w.cz > b.minz && w.cz < b.maxz) {
          inWall++; wallHits.push((w.kind || '?') + '@' + w.cx.toFixed(1) + ',' + w.cz.toFixed(1)); break;
        }
    }
    return { n, nElev, inWater, inWall, wallHits };
  })()`);
  const n0 = pedCheck.n;
  const t0 = Date.now();
  let chunks = 0;
  while (Date.now() - t0 < 120000) {
    await pw16.step(page, 240); chunks++;
    if (chunks % 20 === 0) say(`  D6 soak hb: ${chunks} chunks (${chunks * 240} steps), ${((Date.now() - t0) / 1000).toFixed(0)}s wall`);
  }
  const n1 = await ev(page, `GH.crowd.walkers.length`);
  const stable = Math.abs(n1 - n0) <= 2;
  const pass = hit && allUp && pedCheck.inWater === 0 && pedCheck.inWall === 0 && stable;
  const shot = pass ? null : await snap(page, 'd6_crowd_FAIL');
  record('D6', 'crowd: run-through knocks peds, they rise, none in water/wall, count stable', false, pass, [
    `densest bin=(${dens[0].toFixed(0)},${dens[1].toFixed(0)}, n=${dens[2]}); target=${near ? 'ped#' + near.i + ' ' + near.kind : 'centroid (no upright ped)'}; charged from 20m w+Shift`,
    `run-through: hit=${hit} (speed at contact ${vHit.toFixed(1)}m/s), downPeak=${downPeak}, all up within 30s=${allUp}`,
    `peds sampled=${pedCheck.n}: elevated=${pedCheck.nElev} (expect ~34 jetty peds), inWater=${pedCheck.inWater} (expect 0), inside colliders=${pedCheck.inWall} (expect 0)${pedCheck.wallHits && pedCheck.wallHits.length ? ' wallHits=' + JSON.stringify(pedCheck.wallHits).slice(0, 200) : ''}`,
    `2-min soak (${chunks} chunks): walkers ${n0}->${n1} (|d|<=2 => ${stable})`,
    `shot: ${shot}`,
  ]);
}

// D7 — camera stress: blur-halt, resize mid-play, pitch-clamp hold, Escape pause-freeze.
// (Pointer-lock acquire/release is NOT coverable headless with ?nolock=1 — noted, not asserted.)
async function d7cam(page) {
  const notes = [];
  // D7 needs real pointer events: pointerdown/pointermove are gated on !state.paused
  // (main.js 116/128) and the speed recipe leaves paused=true globally. Unpause for
  // this scenario (renders stay stubbed, so no starvation; rAF now advances the sim
  // like a normal run) and re-pause before record() so D8+ stay fast.
  await ev(page, `window.GH.state.paused = false`);
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); }
  await teleport(page, START.x, START.z, START.heading);
  await ev(page, (h) => { GH.player.camera.yaw = h; }, START.heading);
  await pw16.step(page, 30);
  await page.mouse.click(240, 160);   // 480x320 viewport center
  await pw16.step(page, 10);
  const locked = await ev(page, `!!document.pointerLockElement`);
  notes.push(`(a) pointer-lock after canvas click: ${locked ? 'LOCKED' : 'NOT locked (nolock=1 session — lock/unlock path uncovered headless; INFO only)'}`);
  // (b) blur mid-drag halts camera: queued deltas cleared, no residual spin.
  // Baseline MUST be taken at blur time: the drag's own rotation (~45px * ~0.0026
  // rad/px ≈ 0.117 rad) is legitimate pre-blur camera work — run4 attempt #3
  // snapshotted before the drag and false-FAILed on exactly that delta.
  const yA = (await snapState(page)).yaw;
  await page.mouse.move(240, 160); await page.mouse.down();
  await page.mouse.move(262, 169); await page.mouse.move(285, 178);   // 480x320-scaled
  await ev(page, `window.dispatchEvent(new Event('blur'))`);
  const yBlur = (await snapState(page)).yaw;   // residual measured from HERE (post-blur)
  await page.mouse.up();
  await pw16.step(page, 120);
  const yB = (await snapState(page)).yaw;
  const dragWorkedB = Math.abs(yBlur - yA) > 0.05;                    // drag non-vacuous
  const blurHalt = dragWorkedB && Math.abs(yB - yBlur) <= 0.0175;     // no post-blur spin
  notes.push(`(b) blur-halt: yaw pre=${yA.toFixed(3)} atBlur=${yBlur.toFixed(3)} post2s=${yB.toFixed(3)}; dragWorked=${dragWorkedB}(|d|=${Math.abs(yBlur - yA).toFixed(4)}); residual=${Math.abs(yB - yBlur).toFixed(4)} (<=0.0175 => ${blurHalt})`);
  // (c) resize 480x320 -> 800x600 mid-play: no crash, camera still responds
  const errN = globalErrors.length;
  await page.setViewportSize({ width: 800, height: 600 });
  await pw16.step(page, 60);
  await dragMouse(page, 400, 300, 480, 340, 5);
  await pw16.step(page, 30);
  const yC = (await snapState(page)).yaw;
  const dragAfterResize = Math.abs(yC - yB) > 0.02;
  const st800 = await canvasStats(page, '#sh-map');
  await page.setViewportSize({ width: 480, height: 320 });   // back to recipe viewport
  await pw16.step(page, 30);
  notes.push(`(c) resize 800x600: new errors=${globalErrors.slice(errN).length}; drag |dyaw|=${Math.abs(yC - yB).toFixed(3)} responds=${dragAfterResize}; minimap stats=${JSON.stringify(st800).slice(0, 110)}`);
  // (d) pitch held at clamp 5s then released: no drift past clamp.
  // DIAGNOSTICS (attempt #3 anomaly: down-drags from (240,20) worked but up-drags
  // starting at (240,300) did not raise pitch — dragged stayed 0.060): log what
  // element sits at each drag-start point and pitch after each drag loop, so a
  // HUD/touch-UI interception (game input bug) is distinguishable from a harness
  // coordinate problem. T3c in the base suite uses the same patterns.
  const hitTop = await ev(page, `(() => { const e = document.elementFromPoint(240, 20); return e ? (e.id ? '#'+e.id : e.tagName) : 'none'; })()`);
  const hitBot = await ev(page, `(() => { const e = document.elementFromPoint(240, 300); return e ? (e.id ? '#'+e.id : e.tagName) : 'none'; })()`);
  const pStart = (await snapState(page)).pitch;
  for (let i = 0; i < 3; i++) await dragMouse(page, 240, 20, 240, 300, 6);   // 480x320-scaled
  const pDown = (await snapState(page)).pitch;
  let pNow = pDown;
  if (pNow < 1.15) { for (let i = 0; i < 3; i++) await dragMouse(page, 240, 300, 240, 20, 6); pNow = (await snapState(page)).pitch; }
  await pw16.step(page, 300);
  const pHeld = (await snapState(page)).pitch;
  await pw16.step(page, 180);
  const pRel = (await snapState(page)).pitch;
  const clampOk = pHeld <= 1.2501 && Math.abs(pRel - pHeld) < 0.0175;
  notes.push(`(d) pitch clamp: hits top=${hitTop} bottom=${hitBot}; start=${pStart.toFixed(3)} afterDownDrag=${pDown.toFixed(3)} afterUpDrag=${pNow.toFixed(3)}, held 5s=${pHeld.toFixed(4)}, released 3s=${pRel.toFixed(4)} (<=1.2501 & drift<0.0175 => ${clampOk})`);
  // (e) Escape pauses: sim frozen, Escape resumes. WALL-CLOCK waits, not pw16.step:
  // __demoStep ignores state.paused (main.js 363-366), so stepping during "pause"
  // would advance the sim and fake a FAIL. rAF is the pause-gated path (main.js 316)
  // and renders stay stubbed, so 1200 ms wall = 1200 ms of real gated time.
  await kb.press(page, 'Escape'); await pw16.step(page, 10); await kb.release(page, 'Escape');
  const pausedVis = await ev(page, `(() => { const e = document.querySelector('#sh-pausemenu');
    return e ? getComputedStyle(e).display !== 'none' : false; })()`);
  const pA = await snapState(page);
  await kb.press(page, 'w'); await page.waitForTimeout(1200); await kb.release(page, 'w');
  const pB2 = await snapState(page);
  const frozenM = Math.hypot(pB2.x - pA.x, pB2.z - pA.z);
  const frozen = frozenM < 0.01;
  await kb.press(page, 'Escape'); await pw16.step(page, 10); await kb.release(page, 'Escape');
  await kb.press(page, 'w'); await page.waitForTimeout(1200); await kb.release(page, 'w');
  const pC = await snapState(page);
  const resM = Math.hypot(pC.x - pB2.x, pC.z - pB2.z);
  const resumed = resM > 0.5;
  notes.push(`(e) Escape: pausemenu=${pausedVis}; W 1.2s paused moved=${frozenM.toFixed(3)}m (frozen=${frozen}); resumed moved=${resM.toFixed(2)}m (resumed=${resumed})`);
  await ev(page, `window.GH.state.paused = true`);   // re-pause: D8+ keep the fast recipe
  const pass = blurHalt && dragAfterResize && clampOk && pausedVis && frozen && resumed;
  const shot = pass ? null : await snap(page, 'd7_cam_FAIL');
  record('D7', 'camera stress: blur-halt, resize, pitch clamp, Escape pause-freeze', false, pass,
    [...notes, `shot: ${shot}`]);
}

// D8 — mission loop: reward EXACTLY once, delta matches spec, markers clear, no retrigger,
// M toggles during mission.
async function d8mission(page) {
  let s = await snapState(page);
  if (s.activeId) { await ev(page, (id) => { GH.missions.debugComplete(id); }, s.activeId); await pw16.step(page, 30); }
  await ev(page, `window.__d8 = []; GH.missions.onComplete((p) => window.__d8.push({ id: p.id, win: p.win, reward: p.reward }))`);
  const money0 = (await snapState(page)).money;
  let mid = 0;
  // run7 diff (c) / Bug #10-T5: prefer m5 so m4 stays FRESH for T5 (D8 consumes
  // whatever it starts). m2 is consumed below by the M-toggle block either way.
  for (const id of [5, 3, 4, 2, 1]) {
    if (await ev(page, (i) => GH.missions.start(i) === true, id)) { mid = id; break; }
  }
  const started = mid > 0;
  await pw16.step(page, 30);
  const mkDuring = await ev(page, `GH.missions.markers().length`);
  const done = started ? await ev(page, (i) => { GH.missions.debugComplete(i); return GH.missions.doneIds.includes(i); }, mid) : false;
  await pw16.step(page, 120);
  await page.waitForTimeout(400);
  const sFin = await snapState(page);
  const delta = sFin.money - money0;
  const p4 = await ev(page, (i) => (window.__d8 || []).filter((p) => p.id === i), mid);
  // harness #8: count only THIS mission's markers. 40_missions.js markers() has no id-4
  // branch while active (during=0 by design) and its fallback pushes start-beacons for
  // every not-done mission once nothing is active (after=5 legit), so a raw length
  // comparison mis-FAILs. Filter by id: "no marker for the completed mission remains".
  const mkAfter = await ev(page, `GH.missions.markers().filter((m) => m.id === ${mid}).length`);
  await pw16.step(page, 600);                          // 10s idle: no retrigger
  const sLater = await snapState(page);
  const retriggered = started && sLater.activeId === mid;
  // M toggle during a mission
  const started2 = await ev(page, `GH.missions.start(2) === true`);
  await pw16.step(page, 30);
  await kb.press(page, 'm'); await pw16.step(page, 10); await kb.release(page, 'm');
  const mapOpen = await ev(page, `(() => { const e = document.querySelector('#sh-bigmap');
    return e ? getComputedStyle(e).display !== 'none' : false; })()`);
  const actAfterM = (await snapState(page)).activeId;
  await kb.press(page, 'm'); await pw16.step(page, 10); await kb.release(page, 'm');
  if (started2) { await ev(page, `GH.missions.debugComplete(2)`); await pw16.step(page, 30); }
  const once = p4.length === 1;
  // run7 diff (c): expected reward from the mission table, not hardcoded (D8 may now
  // run m5 instead of m4 so m4 stays fresh for T5). debugComplete pays DEFS reward
  // rounded to 1000 (40_missions.js finish()), so tolerance +/-1000 applies to any id.
  const wantReward = await ev(page, (i) => { const m = GH.missions.list().find((x) => x.id === i); return m ? m.reward : 0; }, mid);
  const rewardOk = wantReward > 0 ? Math.abs(delta - wantReward) <= 1000 : delta > 0;
  const pass = started && done && once && rewardOk && mkAfter === 0 && !retriggered && mapOpen &&
    (!started2 || actAfterM === 2);
  const shot = pass ? null : await snap(page, 'd8_mission_FAIL');
  record('D8', 'mission loop: reward once, markers clear, no retrigger, M during mission', false, pass, [
    `started mission ${mid}=${started}; done=${done}; money ${money0}->${sFin.money} delta=${delta} (spec m${mid}: ${wantReward}±1000 => ${rewardOk})`,
    `onComplete payloads id=${mid}: ${p4.length} (expect exactly 1) ${JSON.stringify(p4).slice(0, 150)}`,
    `markers during=${mkDuring} after(id=${mid})=${mkAfter} (expect no id=${mid} markers; start-beacons for remaining missions are legitimate); retriggered after 10s idle=${retriggered}`,
    `start(2)=${started2}; M during mission: bigmap=${mapOpen}, activeId after M=${actAfterM}`,
    `shot: ${shot}`,
  ]);
}

// D9 — HUD consistency: minimap pixel-diff idle vs walking; HUD strings == GH state;
// bigmap position screenshot as evidence.
async function d9hud(page) {
  const s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); }
  await page.waitForTimeout(400);
  const cmp = await ev(page, `(() => {
    const gv = (sel) => { const e = document.querySelector(sel); return e ? e.textContent : null; };
    return { moneyTxt: gv('#sh-money'), healthTxt: gv('#sh-hval'),
      money: GH.missions ? GH.missions.money : null, health: GH.player.state.health };
  })()`);
  const digits = (t) => String(t || '').replace(/[^0-9]/g, '');
  const moneyOk = cmp.money == null || digits(cmp.moneyTxt) === String(Math.round(cmp.money));
  const healthOk = cmp.health == null || Math.abs(Number(digits(cmp.healthTxt)) - cmp.health) <= 1.5;
  const grab = () => ev(page, `(() => {
    const c = document.querySelector('#sh-map'); if (!c) return null;
    const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data;
    const out = []; for (let i = 0; i < d.length; i += 199) out.push(d[i]);
    return out;
  })()`);
  const diffFrac = (a, b) => {
    if (!a || !b || a.length !== b.length) return -1;
    let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 8) n++;
    return n / a.length;
  };
  const g1 = await grab();
  await pw16.step(page, 120);
  const g2 = await grab();
  const idleDiff = diffFrac(g1, g2);
  let dir = 0;
  for (const h of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4])
    if (await clearPath(page, s.x, s.z, h, 20, 0.6)) { dir = h; break; }
  await teleport(page, s.x, s.z, dir);
  await ev(page, (h) => { GH.player.camera.yaw = h; }, dir);
  await kb.press(page, 'w'); await pw16.step(page, 600); await kb.release(page, 'w');
  const g3 = await grab();
  const walkDiff = diffFrac(g1, g3);
  const sAfter = await snapState(page);
  await kb.press(page, 'm'); await pw16.step(page, 20); await kb.release(page, 'm');
  const bigShot = await snapEl(page, '#sh-bigmap', 'd9_bigmap_position');
  await kb.press(page, 'm'); await pw16.step(page, 10); await kb.release(page, 'm');
  const walked = Math.hypot(sAfter.x - s.x, sAfter.z - s.z);
  const pass = moneyOk && healthOk && walked > 5 && walkDiff > Math.max(0.02, idleDiff * 2 + 0.01);
  const shot = pass ? null : await snap(page, 'd9_hud_FAIL');
  record('D9', 'HUD consistency: minimap changes walking, HUD text == GH, bigmap position', false, pass, [
    `money HUD "${cmp.moneyTxt}" vs GH ${cmp.money} => ${moneyOk}; health HUD "${cmp.healthTxt}" vs GH ${cmp.health == null ? '?' : cmp.health.toFixed(1)} => ${healthOk}`,
    `minimap pixel-diff: idle 2s=${(idleDiff * 100).toFixed(2)}% vs 10s walk=${(walkDiff * 100).toFixed(2)}% (player moved ${walked.toFixed(1)}m; need walk > max(2%, 2*idle+1%))`,
    `bigmap shot (player marker should sit at ${sAfter.x.toFixed(0)},${sAfter.z.toFixed(0)}): ${bigShot}`,
    `shot: ${shot}`,
  ]);
}

// D10 — 3-min soak on dry land: counts stable, no unbounded growth (DOM nodes = leak
// proxy), zero new pageerrors, periodic NaN sweeps.
async function d10soak(page) {
  let s = await snapState(page);
  if (!s.onFoot) { await pressE(page); await pw16.step(page, 10); }
  await teleport(page, START.x, START.z, START.heading);   // known-dry spawn point
  const counts = () => ev(page, `(() => ({
    walkers: GH.crowd ? GH.crowd.walkers.length : -1,
    downed: GH.crowd && GH.crowd.debug ? GH.crowd.debug.downed() : -1,
    respawns: (GH.state && GH.state.waterRespawns) || 0,
    doneIds: GH.missions ? GH.missions.doneIds.length : -1,
    dom: document.getElementsByTagName('*').length,
  }))()`);
  const c0 = await counts();
  const errN0 = globalErrors.length;
  const t0 = Date.now();
  const trend = [];
  let i = 0;
  while (Date.now() - t0 < 180000) {
    await pw16.step(page, 240);
    if (i % 7 === 0) trend.push(await counts());
    if (i % 15 === 14) { const bad = await nanScan(page, 'D10'); if (bad.length) break; }
    if (i % 15 === 0 && i > 0) say(`  D10 soak hb: chunk ${i} (${i * 240} steps), ${((Date.now() - t0) / 1000).toFixed(0)}s wall`);   // heartbeat
    i++;
  }
  const c1 = await counts();
  const bad = await nanScan(page, 'D10-final');
  const newErrs = globalErrors.slice(errN0);
  const dw = c1.walkers - c0.walkers, dd = c1.dom - c0.dom;
  const pass = bad.length === 0 && newErrs.length === 0 && Math.abs(dw) <= 2 &&
    Math.abs(dd) <= 60 && c1.respawns === c0.respawns;
  const shot = pass ? null : await snap(page, 'd10_soak_FAIL');
  record('D10', '3-min soak: counts stable, no unbounded growth, zero pageerrors', false, pass, [
    `chunks=${i} over ${((Date.now() - t0) / 1000).toFixed(0)}s wall (paused+rAF-stubbed: sim time = steps/60, longer than wall)`,
    `start ${JSON.stringify(c0)}`,
    `end   ${JSON.stringify(c1)}`,
    `DOM-node trend ${trend.map((t) => t.dom).join(',')} (delta=${dd}, |d|<=60, toast-leak proxy)`,
    `walkers delta=${dw} (|d|<=2); waterRespawns delta=${c1.respawns - c0.respawns} (expect 0 — dry idle); NaN clean=${bad.length === 0}; new pageerrors=${newErrs.length}`,
    `shot: ${shot}`,
  ]);
}

async function main() {
  let g = null, fatal = null;
  try {
    g = await boot();
    const page = g.page;
    globalErrors = g.errors;                      // LIVE ref: pageerror listener pushes into it
    await pw16.step(page, 60);
    const s0 = await snapState(page);
    say('start state: ' + JSON.stringify(s0));
    const bootOk = !!(g.info.city && g.info.player && g.info.missions && g.info.hud) &&
      !s0.onFoot && s0.hasVehicle && Math.hypot(s0.x - START.x, s0.z - START.z) < 8;
    record('T0', 'boot: GH hooks present, player on scooter at start POI', false, bootOk, [
      `info=${JSON.stringify(g.info)}`,
      `pos=(${s0.x.toFixed(1)},${s0.z.toFixed(1)}) onFoot=${s0.onFoot} hasVehicle=${s0.hasVehicle}`,
    ]);
    if (!bootOk) throw new Error('boot sanity failed');
    // DEEP FIRST (user priority: scenarios 1,2,4,5 before anything else if time runs
    // short), then the base mandated suite. record() prints as it goes, so partial
    // results survive a timeout kill.
    if (wantDeep) {
      say('---- DEEP SUITE (hidden-bug hunt) ----');
      await d2water(page); await nanScan(page, 'D2');
      await d4vehicle(page); await nanScan(page, 'D4');
      await d5mash(page); await nanScan(page, 'D5');
      await d3stuck(page); await nanScan(page, 'D3');
      await d7cam(page); await nanScan(page, 'D7');
      await d8mission(page); await nanScan(page, 'D8');
      await d9hud(page); await nanScan(page, 'D9');
      await d6crowd(page); await nanScan(page, 'D6');
      await d10soak(page);
    }
    const wall = wantBase ? await pickWall(page) : null;
    if (wantBase) {
      if (wall) {
        await t1scooter(page, wall); await nanScan(page, 'T1a');
        await t1foot(page, wall); await nanScan(page, 'T1b');
      } else {
        record('T1a', 'scooter rams wall 3s', true, false, ['no suitable wall collider found near start']);
        record('T1b', 'ON FOOT rams wall 3s', true, false, ['no suitable wall collider found near start']);
      }
      await t1car(page); await nanScan(page, 'T1c');
      await h2brake(page); await nanScan(page, 'H2');
      await h3h4(page); await nanScan(page, 'H3H4');
      await t2foot(page); await nanScan(page, 'T2a');
      await t2scooter(page); await nanScan(page, 'T2b');
      await t2cIslet(page); await nanScan(page, 'T2c');
      await t3(page); await nanScan(page, 'T3');
      await t4(page); await nanScan(page, 'T4');
      await t4b(page); await nanScan(page, 'T4b');
      await t5(page); await nanScan(page, 'T5');
      await p1(page); await nanScan(page, 'P1');
      await t6(page); await nanScan(page, 'T6');
      await h5(page); await nanScan(page, 'H5');
    }
    await d1record();
    if (g.errors.length) {
      say(`page/console errors captured: ${g.errors.length}`);
      for (const e of g.errors.slice(0, 12)) say('  ERR ' + e);
    } else say('no page/console errors captured');
  } catch (e) {
    fatal = e;
    say('FATAL: ' + ((e && e.stack) || e));
    try { if (g && g.page) await snap(g.page, 'zz_fatal'); } catch (e2) { /* keep */ }
  } finally {
    try { if (g) { await g.browser.close(); g.srv.close(); } } catch (e) { /* keep */ }
  }
  // ---- summary ----
  const mandated = results.filter((r) => r.mandated);
  const mPass = mandated.filter((r) => r.pass).length;
  const aPass = results.filter((r) => r.pass).length;
  say('================ SUMMARY ================');
  for (const r of results) say(`${r.pass ? 'PASS' : 'FAIL'}  [${r.id}]${r.mandated ? ' *MANDATED*' : ' (extra)   '} ${r.name}`);
  say(`mandated ${mPass}/${mandated.length} pass; all ${aPass}/${results.length}; fatal=${fatal ? 'yes' : 'no'}`);
  const code = (fatal || mPass < mandated.length) ? 1 : 0;
  say(`EXIT ${code}`);
  pw16.exit(code);
}

main().catch((e) => { console.error('HARNESS CRASH', e); pw16.exit(1); });