// pc12_test.cjs — PC12 (WAVE 18) no-draw gate: O Quan Chuong gate + Hang Dau tower.
// Boots ?dev=1&lowfx=1&nolock=1&map=osm, visits Phố Ô Quan Chưởng (gate) then
// Phố Hàng Đậu (tower). Asserts: instances placed, colliders exist, central
// arch corridor CLEAR (walkable), 0 ground colliders on the roadway, draw
// budget, 0 errors. Fail-fast diagnostics pattern from pc06_test.cjs.
const W = process.env.W;
const pw16 = require(W + '/tools/pw16.cjs');
const R = [];
const check = (name, ok, info) => { R.push({ name, ok: !!ok, info: info === undefined ? '' : info }); };

// gate frame: n = lateral, u = along street (segment 2 dir)
const Cg = { x: 29.3, z: -956.9 };
const NU = { x: 0.5192, z: 0.8567 }, UU = { x: 0.8567, z: -0.5192 };
const POLY = [[-41, -941.5], [22, -952.5], [38.5, -962.5]];
const HW = 3.3;

// true OBB footprint corners (yaw r: local x -> (cos r, -sin r), local z -> (sin r, cos r))
const corners = (b) => {
  const c = Math.cos(b.r), s = Math.sin(b.r);
  const ax = [c, -s], az = [s, c];
  const out = [];
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    out.push([
      b.p[0] + i * (b.s[0] / 2) * ax[0] + j * (b.s[2] / 2) * az[0],
      b.p[2] + i * (b.s[0] / 2) * ax[1] + j * (b.s[2] / 2) * az[1],
    ]);
  }
  return out; // [-x-z, -x+z, +x-z, +x+z]
};
const polyD = (x, z) => {
  let m = 1e9;
  for (let k = 0; k < POLY.length - 1; k++) {
    const [ax, az] = POLY[k], [bx, bz] = POLY[k + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return m;
};

(async () => {
  const g = await pw16.openGame({ root: W, query: '?dev=1&lowfx=1&nolock=1&map=osm', readyMs: 280000 });
  const { page, errors } = g;
  const E = (fn, a) => page.evaluate(fn, a);
  const S = (n) => pw16.step(page, n);

  await S(30);
  await page.waitForFunction(() => window.GH && GH.devtools && GH.devtools.lmsReady && GH.devtools.stReady,
    { timeout: 90000 });
  check('addon-loaded', true);

  // --- gate street
  await E(() => GH.devtools.goStreet('Phố Ô Quan Chưởng'));
  await S(10);
  let timedOut = true;
  try {
    await page.waitForFunction(() => window.__phocoPC12 && window.__phocoPC12.built > 0
      && window.__phocoPC12.instances > 0, { timeout: 120000 });
    timedOut = false;
  } catch (e) { /* reported below */ }
  check('gate-built', !timedOut, timedOut ? 'no instances within 120 s' : '');
  if (timedOut) {
    const diag = await E(() => ({
      p: !!window.__phoco, c: !!window.__phocoPC12,
      mods: window.__phoco ? window.__phoco.mods : -1,
    }));
    check('diag-registry', false, `__phoco=${diag.p} __phocoPC12=${diag.c} mods=${diag.mods} pageErrs=${errors.slice(0, 3).join(' | ')}`);
  }

  // --- tower street (gate unloads past 550 m; tower area is within 400 m here)
  if (!timedOut) {
    await E(() => GH.devtools.goStreet('Phố Hàng Đậu'));
    try {
      await page.waitForFunction(() => window.__phocoPC12 && window.__phocoPC12.colBoxes
        && window.__phocoPC12.colBoxes.some((b) => b.tag === 'tower'), { timeout: 90000 });
      check('tower-built', true);
    } catch (e) { check('tower-built', false); }
  } else check('tower-built', false, 'skipped');

  const s = await E(() => {
    const c = window.__phocoPC12 || { built: 0, instances: 0, colliders: 0, errs: -1, colBoxes: [] };
    const p = window.__phoco || { api: { recs: [] }, overBudget: [], errors: ['__phoco-missing'] };
    const recs = p.api.recs.filter((r) => r.mod.id.indexOf('PC12') === 0)
      .map((r) => ({ id: r.mod.id, loaded: r.loaded, draws: r.draws }));
    return {
      built: c.built, instances: c.instances, colliders: c.colliders, errs: c.errs,
      colBoxes: (c.colBoxes || []).map((b) => ({ lo: b.lo, hi: b.hi, tag: b.tag })),
      boxes: (c.boxes || []).map((b) => ({ p: b.p, s: b.s, r: b.r, col: b.col, tag: b.tag })),
      overBudget: p.overBudget.slice(), phocoErrors: p.errors.slice(), recs,
    };
  });

  // arch corridor: central opening |lat|<3.4, |along|<1.2, y 0..4.5 must be collider-free
  const inCorridor = (b) => {
    let l0 = 1e9, l1 = -1e9, a0 = 1e9, a1 = -1e9;
    for (const [cx, cz] of corners(b)) {
      const dx = cx - Cg.x, dz = cz - Cg.z;
      const l = dx * NU.x + dz * NU.z, a = dx * UU.x + dz * UU.z;
      l0 = Math.min(l0, l); l1 = Math.max(l1, l); a0 = Math.min(a0, a); a1 = Math.max(a1, a);
    }
    const y0 = b.p[1] - b.s[1] / 2, y1 = b.p[1] + b.s[1] / 2;
    return l0 < 3.4 && l1 > -3.4 && a0 < 1.2 && a1 > -1.2 && y0 < 4.5 && y1 > 0;
  };
  const gateCols = s.colBoxes.filter((b) => b.tag === 'gate');
  const towerCols = s.colBoxes.filter((b) => b.tag === 'tower');
  const gateBoxes = s.boxes.filter((b) => b.col);
  const blocked = gateBoxes.filter(inCorridor);
  // off-roadway: every solid box's footprint edges must stay outside hw=3.3 of the street
  let worst = 1e9;
  for (const b of gateBoxes) {
    const cs = corners(b);
    const pairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
    for (const [i, j] of pairs) for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      worst = Math.min(worst, polyD(cs[i][0] + (cs[j][0] - cs[i][0]) * t, cs[i][1] + (cs[j][1] - cs[i][1]) * t));
    }
  }
  for (const b of s.boxes.filter((x) => x.tag === 'tower' && x.col)) {
    for (const [cx, cz] of corners(b)) worst = Math.min(worst, polyD(cx, cz));
  }

  check('instances>0', s.instances >= 17, `built=${s.built} n=${s.instances}`);
  check('colliders>0', gateCols.length >= 5 && towerCols.length >= 2,
    `gate=${gateCols.length} tower=${towerCols.length} total=${s.colliders}`);
  check('arch-corridor-clear', blocked.length === 0, blocked.length ? JSON.stringify(blocked[0]) : '');
  check('off-roadway', worst > HW - 0.05, `minDist=${worst.toFixed(2)} hw=${HW}`);
  check('draw-budget', s.recs.length === 2 && s.recs.every((r) => r.draws >= 1 && r.draws <= 6),
    JSON.stringify(s.recs));
  check('overBudget-empty', !s.overBudget.some((x) => x.indexOf('PC12') === 0), JSON.stringify(s.overBudget));
  check('no-module-errors', s.errs === 0 && s.phocoErrors.length === 0,
    `errs=${s.errs} phoco=${JSON.stringify(s.phocoErrors)}`);
  check('no-page-errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  const fails = R.filter((r) => !r.ok);
  for (const r of R) console.log((r.ok ? 'PASS' : 'FAIL'), r.name, r.info);
  console.log(fails.length === 0 ? 'PASS' : 'FAIL', `(${R.length - fails.length}/${R.length})`);
  pw16.exit(fails.length === 0 ? 0 : 1);
})().catch((e) => { console.log('FAIL throw', String((e && e.message) || e).slice(0, 300)); process.exit(1); });