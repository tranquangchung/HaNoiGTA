// au07_test.cjs — AU07 footprint-clearance boot smoke (WAVE 16, nodraw).
// The fix itself is proven offline (verify_fp.mjs: cell generic footprint
// violations 1225 -> 0 via the real zones.js). This boot proves the patched
// tile flow runs: no page errors, streaming loads tiles around the AU07 cell
// centre, colliders exist, road index smoke. One boot, < 3 min.
const W = process.env.W;
const pw16 = require(W + '/tools/pw16.cjs');
const R = [];
const check = (n, ok, i) => R.push({ n, ok: !!ok, i: i === undefined ? '' : i });
(async () => {
  let g; let code = 1;
  try {
    g = await pw16.openGame({ root: W, query: '?dev=1&lowfx=1&nolock=1&map=osm', readyMs: 120000 });
    const { page, errors } = g;
    await pw16.step(page, 30);
    await page.waitForFunction(() => window.GH && GH.city && GH.city.tileStats, { timeout: 60000 });
    check('boot-ready', true);
    // teleport to the AU07 cell centre (x[-1558.5,129.75) z[-2712.67,-317.33))
    await page.evaluate(() => GH.player.teleport(-714, -1515, 0));
    let st = null;
    try {
      await page.waitForFunction(() => GH.city.tileStats().loaded >= 2, { timeout: 90000 });
    } catch {}
    st = await page.evaluate(() => GH.city.tileStats());
    check('tiles-loaded>0', st.loaded > 0, JSON.stringify(st));
    check('colliders>0', (st.colliders | 0) > 0, 'colliders=' + st.colliders);
    // road index smoke: nearest point on the network must read as onRoad
    const rr = await page.evaluate(() => {
      const n0 = GH.city.roads.nearest(-714, -1515);
      return n0 ? { d: +n0.d.toFixed(2), on: GH.city.roads.onRoad(n0.x, n0.z) } : null;
    });
    check('roads-smoke', !!(rr && rr.on === true), JSON.stringify(rr));
    check('no-errors', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
    const fails = R.filter((r) => !r.ok);
    for (const r of R) console.log(r.ok ? 'PASS' : 'FAIL', r.n, r.i);
    console.log(fails.length === 0 ? 'PASS' : 'FAIL', `(AU07 ${R.length - fails.length}/${R.length})`);
    code = fails.length === 0 ? 0 : 1;
  } catch (e) { console.log('FATAL', e.message); code = 2; }
  finally { try { if (g) { await g.browser.close(); g.srv.close(); } } catch {} pw16.exit(code); }
})();