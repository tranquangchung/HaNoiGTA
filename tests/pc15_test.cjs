// pc15_test.cjs — PC15 (WAVE 18) no-draw gate: Dinh Liet + Gia Ngu + Cau Go
// wet-market stalls, fountain square, shark-jaw wedge. Boots
// ?dev=1&lowfx=1&nolock=1&map=osm, visits Phố Cầu Gỗ (square area). Asserts:
// instances placed, kind counters, colliders only on ground solids, 0 ground
// solids on any roadway (OBB footprint vs the 8 tile-road segments at the
// site), overhead jaw/canopy clear of roads in plan, draw budget, 0 errors.
// Fail-fast diagnostics pattern from pc06/pc12 tests.
const W = process.env.W;
const pw16 = require(W + '/tools/pw16.cjs');
const R = [];
const check = (name, ok, info) => { R.push({ name, ok: !!ok, info: info === undefined ? '' : info }); };

// tile-road segments at the site (t_-1_-1 decode, world coords, w = full width)
const SEG = [
  [-120.9, -387, -61, -383.7, 6.6],
  [-61, -383.7, 0, -380.9, 6.6],
  [-101.1, -475.7, -68.3, -475.6, 4],
  [-68.3, -475.6, -62.7, -473.2, 4],
  [-62.7, -473.2, -61, -383.7, 3.3],
  [-62.7, -473.2, 0, -471, 6.6],
  [-61.8, -478.6, -62.7, -473.2, 3.3],
  [-57.9, -500, -61.8, -478.6, 3.3],
];
// min (distance to centerline - halfwidth) over all segments
const edgeD = (x, z) => {
  let m = 1e9;
  for (const [ax, az, bx, bz, w] of SEG) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz) - w / 2);
  }
  return m;
};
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
  return out;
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

  await E(() => GH.devtools.goStreet('Phố Cầu Gỗ'));
  await S(10);
  let timedOut = true;
  try {
    await page.waitForFunction(() => window.__phocoPC15 && window.__phocoPC15.built > 0
      && window.__phocoPC15.instances > 0, { timeout: 120000 });
    timedOut = false;
  } catch (e) { /* reported below */ }
  check('square-built', !timedOut, timedOut ? 'no instances within 120 s' : '');
  if (timedOut) {
    const diag = await E(() => ({
      p: !!window.__phoco, c: !!window.__phocoPC15,
      mods: window.__phoco ? window.__phoco.mods : -1,
    }));
    check('diag-registry', false, `__phoco=${diag.p} __phocoPC15=${diag.c} mods=${diag.mods} pageErrs=${errors.slice(0, 3).join(' | ')}`);
  }

  const s = await E(() => {
    const c = window.__phocoPC15 || { built: 0, instances: 0, colliders: 0, errs: -1, colBoxes: [], boxes: [] };
    const p = window.__phoco || { api: { recs: [] }, overBudget: [], errors: ['__phoco-missing'] };
    const recs = p.api.recs.filter((r) => r.mod.id.indexOf('PC15') === 0)
      .map((r) => ({ id: r.mod.id, loaded: r.loaded, draws: r.draws }));
    return {
      built: c.built, instances: c.instances, colliders: c.colliders, errs: c.errs,
      colBoxes: (c.colBoxes || []).map((b) => ({ k: b.k })),
      boxes: (c.boxes || []).map((b) => ({ p: b.p, s: b.s, r: b.r, col: b.col, k: b.k })),
      overBudget: p.overBudget.slice(), phocoErrors: p.errors.slice(), recs,
      hasP: !!window.__phoco, mods: p.mods === undefined ? -1 : p.mods,
    };
  });

  const cnt = (k) => s.boxes.filter((b) => b.k === k).length;
  const fountAt = s.boxes.filter((b) => b.k === 'fount'
    && Math.hypot(b.p[0] + 76, b.p[2] + 374) < 3).length;

  // ground solids: every footprint corner + edge midpoint must clear road edges
  let worst = 1e9;
  for (const b of s.boxes) {
    const y0 = b.p[1] - b.s[1] / 2;
    if (y0 >= 2.0) continue; // overhead (canopy/jaw/teeth/water/spout) handled below
    const cs = corners(b);
    const pairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
    for (const [i, j] of pairs) for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      worst = Math.min(worst, edgeD(cs[i][0] + (cs[j][0] - cs[i][0]) * t, cs[i][1] + (cs[j][1] - cs[i][1]) * t));
    }
  }
  let worstOver = 1e9;
  for (const b of s.boxes) {
    if (b.p[1] - b.s[1] / 2 < 2.0) continue;
    for (const [cx, cz] of corners(b)) worstOver = Math.min(worstOver, edgeD(cx, cz));
  }
  const badCol = s.colBoxes.filter((b) => !['fount', 'bench', 'counter'].includes(b.k));

  check('__phoco-present', s.hasP && s.mods >= 1, `__phoco=${s.hasP} mods=${s.mods}`);
  check('instances>0', s.built === 1 && s.instances >= 225, `built=${s.built} n=${s.instances}`);
  check('kinds', cnt('counter') >= 15 && cnt('top') === cnt('counter') && cnt('post') === 4 * cnt('counter')
    && cnt('panel') === 2 * cnt('counter') && cnt('ridge') === cnt('counter') && cnt('crate') === cnt('counter')
    && cnt('produce') === 2 * cnt('counter') && fountAt >= 2 && cnt('bench') === 4
    && cnt('jaw') === 2 && cnt('tooth') === 4 && cnt('pave') === 1,
    `counter=${cnt('counter')} post=${cnt('post')} panel=${cnt('panel')} fount@=${fountAt} jaw=${cnt('jaw')}`);
  check('colliders-ground-only', s.colliders >= 20 && badCol.length === 0,
    `n=${s.colliders} badOverhead=${badCol.length}`);
  check('off-roadway', worst >= 0.95, `minEdgeDist=${worst.toFixed(2)}`);
  check('overhead-clear', worstOver >= 0.5, `minEdgeDist=${worstOver.toFixed(2)}`);
  check('draw-budget', s.recs.length === 1 && s.recs[0] && s.recs[0].draws >= 1 && s.recs[0].draws <= 6,
    JSON.stringify(s.recs));
  check('overBudget-empty', !s.overBudget.some((x) => x.indexOf('PC15') === 0), JSON.stringify(s.overBudget));
  check('no-module-errors', s.errs === 0 && s.phocoErrors.length === 0,
    `errs=${s.errs} phoco=${JSON.stringify(s.phocoErrors)}`);
  check('no-page-errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  const fails = R.filter((r) => !r.ok);
  for (const r of R) console.log((r.ok ? 'PASS' : 'FAIL'), r.name, r.info);
  console.log(fails.length === 0 ? 'PASS' : 'FAIL', `(${R.length - fails.length}/${R.length})`);
  pw16.exit(fails.length === 0 ? 0 : 1);
})().catch((e) => { console.log('FAIL throw', String((e && e.message) || e).slice(0, 300)); process.exit(1); });