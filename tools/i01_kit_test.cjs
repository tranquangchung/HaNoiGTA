// i01_kit_test.cjs — I01 functional test: house_kit runtime builder.
// Boots ?map=osm, teleports to two spots where offline smoke placed lots
// (t_-1_3 row x~-140 z~1650; t_2_1 row x~1025 z~530), counts InstancedMeshes
// with userData.houseKit, takes street-level + overhead shots, then does a
// reload cycle (teleport away, back) and asserts colliders do not grow
// (W-tile lifecycle: load AND dispose). PASS = kit meshes at both spots,
// 0 console errors, collider count stable across reload.
const path = require('path');
const W = process.env.W || path.resolve(__dirname, '..');
const pw16 = require(path.join(W, 'tools', 'pw16.cjs'));

const SHOTS = process.env.PFX || 'i01sl2';

const SPOTS = [
  // [name, playerX, playerZ, cam xyz, look xyz]
  ['A', -145, 1645, -152, 4.5, 1630, -138, 3.5, 1665],   // t_-1_3 house row
  ['B', 1025, 520, 1012, 4.5, 505, 1028, 3.5, 540],      // t_2_1 house row
];

async function openQuiet(query, readyMs) {
  const srv = await pw16.serve(W);
  const browser = await pw16.launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const bad404 = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/.test(t)) return; // network 404s tracked via bad404
    errors.push('console: ' + t.slice(0, 300));
  });
  page.on('response', (r) => {
    if (r.status() === 404 && !r.url().includes('/assets/osm/houses/')) bad404.push(r.url().slice(-90));
  });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html${query}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.ready === true', null, { timeout: readyMs, polling: 500 });
  await page.evaluate('window.ghStart && window.ghStart()');
  return { srv, browser, page, errors, bad404 };
}

// Render + present. With rAF held a bare R.render() never reaches the compositor
// (screenshots come back black); warm up shaders then force the pipeline with a
// readPixels sync, like qwen_osm_perf_test.cjs does.
async function renderShot(page, c, l) {
  await page.evaluate(([c, l]) => {
    const R = GH.renderer, sc = GH.scene, cam = GH.camera;
    cam.position.set(c[0], c[1], c[2]); cam.lookAt(l[0], l[1], l[2]); cam.updateMatrixWorld();
    const gl = R.getContext(), px = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    R.info.autoReset = false;
    const draw = (fn) => { R.shadowMap.needsUpdate = true; R.info.reset(); fn(); sync(); };
    const full = () => (GH.post && GH.post.enabled ? GH.post.render() : R.render(sc, cam));
    draw(full); draw(() => R.render(sc, cam)); draw(full); draw(() => R.render(sc, cam));
  }, [c, l]);
}

async function stream(page) {
  for (let k = 0; k < 60; k++) {
    await pw16.step(page, 25);
    const busy = await page.evaluate(() => GH.city.tileStats().loading);
    if (!busy && k >= 3) break;   // a few settle rounds after loading flips false
    await new Promise((r) => setTimeout(r, 150));
  }
}

// stream until the collider count plateaus (3 consecutive equal reads): removes
// unload-lag / buildQ-drain noise from the lifecycle comparison
async function settle(page, maxRounds) {
  let prev = -1, eq = 0;
  for (let k = 0; k < maxRounds; k++) {
    await stream(page);
    const c = await page.evaluate(() => GH.city.tileStats().colliders);
    eq = c === prev ? eq + 1 : 0;
    prev = c;
    if (eq >= 2) return c;
  }
  return prev;
}

async function kitCount(page) {
  return page.evaluate(async () => {
    // visible/visInst = exact replica of the renderer's per-IM frustum cull
    // (three r170 Frustum.intersectsObject uses object.boundingSphere, which
    // the builder computes over all instances) -> per-frame kit draw calls
    let meshes = 0, instances = 0, visible = 0, visInst = 0;
    const THREE = await import('/assets/three/build/three.module.js');
    const cam = GH.camera;
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const fr = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    GH.scene.traverse((o) => {
      if (o.isInstancedMesh && o.userData && o.userData.houseKit) {
        meshes++; instances += o.count;
        if (fr.intersectsObject(o)) { visible++; visInst += o.count; }
      }
    });
    const st = (GH.player && GH.player.state) || {};
    const ts = GH.city.tileStats();
    return { meshes, instances, visible, visInst, colliders: ts.colliders, loaded: ts.loaded,
      cam: [Math.round(GH.camera.position.x), Math.round(GH.camera.position.z)],
      px: st.x ?? null, pz: st.z ?? null, stats: window.__houseKitStats || null };
  });
}

(async () => {
  let g; let code = 1;
  try {
    const t0 = Date.now();
    g = await openQuiet('?nolock=1&map=osm', 900000);
    const loadMs = Date.now() - t0;
    const { page, errors, bad404 } = g;
    // Esc #1 skips the story intro (story yields Esc to main.js, which opens the
    // pause menu); Esc #2 closes that menu again. Either way: no overlay in shots.
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 250));
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 250));
    await page.evaluate(() => { GH.state.paused = true; });
    // flush story placePending (fires on first frame after the intro skip) so it
    // cannot overwrite the first spot teleport
    await pw16.step(page, 30);
    await new Promise((r) => setTimeout(r, 300));

    const res = [];
    for (const [name, px, pz, cx, cy, cz, lx, ly, lz] of SPOTS) {
      await page.evaluate(([x, z, c, l]) => {
        GH.player.teleport(x, z, 0); GH.freeCam = { p: c, l };
        GH.camera.position.set(c[0], c[1], c[2]); GH.camera.lookAt(l[0], l[1], l[2]);
        GH.camera.updateMatrixWorld();
      }, [px, pz, [cx, cy, cz], [lx, ly, lz]]);
      await settle(page, 10);
      const r = await kitCount(page);
      r.name = name;
      // street-level shot
      await renderShot(page, [cx, cy, cz], [lx, ly, lz]);
      r.calls = await page.evaluate(() => GH.renderer.info.render.calls);
      const f0 = path.join(__dirname, SHOTS + '_' + name + '0_street.png');
      await page.screenshot({ path: f0, timeout: 120000 });
      // overhead shot
      await renderShot(page, [px, 280, pz + 2], [px, 0, pz]);
      const f1 = path.join(__dirname, SHOTS + '_' + name + '1_over.png');
      await page.screenshot({ path: f1, timeout: 120000 });
      r.shots = [f0, f1];
      res.push(r);
      console.log('SPOT', JSON.stringify(r));
    }

    // lifecycle: TWO away/back cycles through the SAME foreign window W.
    // UNLOAD_R(3) > LOAD_R(2): tiles at dd==3 linger from the last foreign
    // window, so the lingering set depends on visit history — exact equality
    // only holds when both cycles repeat the SAME window W (identical history
    // shape): back1 and back2 then have identical loaded sets and must match
    // EXACTLY on colliders + kit IMs (W-tile rule: load AND dispose, no growth).
    const warm = res[0].colliders;
    const [an, apx, apz, acx, acy, acz, alx, aly, alz] = SPOTS[0];
    // camera must follow the teleport: city streams around camPos, not the player
    const goto = (x, z, c, l) => page.evaluate(([x, z, c, l]) => {
      GH.player.teleport(x, z, 0);
      if (c) { GH.freeCam = { p: c, l }; GH.camera.position.set(c[0], c[1], c[2]); GH.camera.lookAt(l[0], l[1], l[2]); }
      GH.camera.updateMatrixWorld();
    }, [x, z, c, l]);
    await goto(-1700, -800, [-1707, 4.5, -815], [-1693, 3.5, -785]);
    await settle(page, 12);
    const away1 = await kitCount(page);
    await goto(apx, apz, [acx, acy, acz], [alx, aly, alz]);
    await settle(page, 12);
    const back1 = await kitCount(page);
    await goto(-1700, -800, [-1707, 4.5, -815], [-1693, 3.5, -785]);   // SAME W as cycle 1
    await settle(page, 12);
    const away2 = await kitCount(page);
    await goto(apx, apz, [acx, acy, acz], [alx, aly, alz]);
    await settle(page, 12);
    const back2 = await kitCount(page);
    console.log('LIFECYCLE', JSON.stringify({ warm,
      away1: [away1.colliders, away1.meshes, away1.loaded, away1.cam],
      back1: [back1.colliders, back1.meshes, back1.loaded, back1.cam],
      away2: [away2.colliders, away2.meshes, away2.loaded, away2.cam],
      back2: [back2.colliders, back2.meshes, back2.loaded, back2.cam] }));

    const okA = res[0].instances > 0, okB = res[1].instances > 0;
    const stable = back1.colliders === back2.colliders && back1.meshes === back2.meshes;
    console.log('CHECK', JSON.stringify({ okA, okB, stable, errors: errors.length, bad404: bad404.length }));
    if (errors.length) console.log('ERRORS', JSON.stringify(errors.slice(0, 5)));
    if (bad404.length) console.log('BAD404', JSON.stringify(bad404.slice(0, 5)));
    code = okA && okB && stable && !errors.length && !bad404.length ? 0 : 1;
    console.log('loadMs', loadMs);
    console.log(code ? 'FAIL' : 'PASS');
  } catch (e) { console.log('FATAL', e.message); code = 2; }
  finally { try { await g.browser.close(); g.srv.close(); } catch (e) { /* keep */ } pw16.exit(code); }
})();