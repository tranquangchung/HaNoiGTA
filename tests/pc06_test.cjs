// pc06_test.cjs — PC06 (WAVE 18) no-draw gate: Old Quarter signboards.
// Boots ?dev=1&lowfx=1&nolock=1&map=osm, teleports into the Old Quarter
// (Phố Hàng Bạc), waits for the pho_co registry to stream PC06A/B/C, then
// asserts: instances placed, 0 boards on the roadway, draw budget (<=6/rec,
// we use 2), atlas cells taken, LED material registered for night glow.
const W = process.env.W;
const pw16 = require(W + '/tools/pw16.cjs');
const R = [];
const check = (name, ok, info) => { R.push({ name, ok: !!ok, info: info === undefined ? '' : info }); };

(async () => {
  const g = await pw16.openGame({ root: W, query: '?dev=1&lowfx=1&nolock=1&map=osm', readyMs: 280000 });
  const { page, errors } = g;
  const E = (fn, a) => page.evaluate(fn, a);
  const S = (n) => pw16.step(page, n);

  await S(30);
  await page.waitForFunction(() => window.GH && GH.devtools && GH.devtools.lmsReady && GH.devtools.stReady,
    { timeout: 90000 });
  check('addon-loaded', true);

  // teleport into the Old Quarter -> registry streams PC06 groups within 400 m
  await E(() => GH.devtools.goStreet('Phố Hàng Bạc'));
  await S(10);
  let timedOut = true;
  try {
    await page.waitForFunction(() => window.__phocoPC06 && window.__phocoPC06.built > 0
      && window.__phocoPC06.instances > 0, { timeout: 120000 });
    timedOut = false;
  } catch (e) { /* reported below */ }
  check('signs-built', !timedOut, timedOut ? 'no instances within 120 s' : '');

  // fail-fast diagnostics if the module/registry never came alive
  if (timedOut) {
    const diag = await E(() => ({
      p: !!window.__phoco, c: !!window.__phocoPC06,
      mods: window.__phoco ? window.__phoco.mods : -1,
    }));
    check('diag-registry', false, `__phoco=${diag.p} __phocoPC06=${diag.c} mods=${diag.mods} pageErrs=${errors.slice(0, 3).join(' | ')}`);
  }

  // all three group registrations should stream in from this spot
  if (timedOut) {
    check('all-3-groups-loaded', false, 'skipped after signs-built timeout');
  } else try {
    await page.waitForFunction(() => {
      const p = window.__phoco;
      if (!p || !p.api) return false;
      const ids = ['PC06A', 'PC06B', 'PC06C'];
      return ids.every((id) => p.api.recs.some((r) => r.mod.id === id && r.loaded));
    }, { timeout: 90000 });
    check('all-3-groups-loaded', true);
  } catch (e) { check('all-3-groups-loaded', false); }

  const s = await E(() => {
    const c = window.__phocoPC06 || { built: 0, instances: 0, onRoadSkipped: -1, onRoadPlaced: -1, leds: 0, painted: 0, vert: 0, horiz: 0, cells: 0, errs: -1, overflow: -1, dbg: null };
    const p = window.__phoco || { api: { recs: [], atlas: { used: 0 } }, overBudget: [], errors: ['__phoco-missing'] };
    const recs = p.api.recs.filter((r) => r.mod.id.indexOf('PC06') === 0)
      .map((r) => ({ id: r.mod.id, loaded: r.loaded, draws: r.draws }));
    return {
      built: c.built, instances: c.instances, onRoadSkipped: c.onRoadSkipped,
      onRoadPlaced: c.onRoadPlaced, leds: c.leds, painted: c.painted,
      vert: c.vert, horiz: c.horiz, cells: c.cells, errs: c.errs, overflow: c.overflow,
      dbgLed: !!(c.dbg && c.dbg.MAT_LED),
      ledRegistered: !!(c.dbg && c.dbg.nightGlobes && c.dbg.MAT_LED
        && c.dbg.nightGlobes.indexOf(c.dbg.MAT_LED) >= 0),
      emissive: c.dbg && typeof c.dbg.MAT_LED.emissiveIntensity === 'number'
        ? c.dbg.MAT_LED.emissiveIntensity : -1,
      overBudget: p.overBudget.slice(), pageErrs: 0,
      atlasUsed: p.api.atlas.used,
      phocoErrors: p.errors.slice(),
      recs,
    };
  });
  s.pageErrs = errors.length;

  check('instances>0', s.instances > 0, `n=${s.instances} (painted ${s.painted} + led ${s.leds}; vert ${s.vert} horiz ${s.horiz})`);
  check('mix-kinds', s.vert > 0 && s.horiz > 0 && s.leds > 0 && s.painted > 0,
    `vert=${s.vert} horiz=${s.horiz} led=${s.leds} painted=${s.painted}`);
  check('on-roadway=0', s.onRoadPlaced === 0, `skipped=${s.onRoadSkipped}`);
  check('counters-consistent', s.vert + s.horiz === s.instances && s.leds + s.painted === s.instances);
  check('draw-budget', s.recs.length === 3 && s.recs.every((r) => r.loaded && r.draws >= 1 && r.draws <= 6),
    JSON.stringify(s.recs));
  check('overBudget-empty', !s.overBudget.some((x) => x.indexOf('PC06') === 0), JSON.stringify(s.overBudget));
  check('atlas-cells', s.cells >= 7 && s.atlasUsed >= 7, `cells=${s.cells} atlasUsed=${s.atlasUsed}`);
  check('night-registered', s.dbgLed && s.ledRegistered && s.emissive >= 0.04,
    `ledReg=${s.ledRegistered} emissive=${s.emissive}`);
  check('no-module-errors', s.errs === 0 && s.phocoErrors.length === 0,
    `errs=${s.errs} phoco=${JSON.stringify(s.phocoErrors)} overflow=${s.overflow}`);
  check('no-page-errors', s.pageErrs === 0, errors.slice(0, 3).join(' | '));

  const fails = R.filter((r) => !r.ok);
  for (const r of R) console.log((r.ok ? 'PASS' : 'FAIL'), r.name, r.info);
  console.log(fails.length === 0 ? 'PASS' : 'FAIL', `(${R.length - fails.length}/${R.length})`);
  pw16.exit(fails.length === 0 ? 0 : 1);
})().catch((e) => { console.log('FAIL throw', String((e && e.message) || e).slice(0, 300)); process.exit(1); });