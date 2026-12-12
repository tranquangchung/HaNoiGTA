// qwen_devtools_test.cjs — ?dev=1 addon: teleport Nhà thờ Lớn, free-fly, super-speed,
// street search menu, big-map click TP, HUD FPS, menu nhiệm vụ J (nhảy cốt truyện
// ch1m3 -> thắng ngay -> việc vặt 5 -> hủy) + smoke boot trên bản đồ thường.
// Runs on server 160 via rtest.sh.
const W = process.env.W;
const pw16 = require(W + '/tools/pw16.cjs');
const R = [];
const check = (name, ok, info) => { R.push({ name, ok: !!ok, info: info === undefined ? '' : info }); };
(async () => {
  let g; let code = 1;
  try {
    g = await pw16.openGame({ root: W, query: '?dev=1&lowfx=1&nolock=1&map=osm', readyMs: 280000 });
    const { page, errors } = g;
    const E = (fn, a) => page.evaluate(fn, a);
    const S = (n) => pw16.step(page, n);

    await S(30);
    // addon registered + data files loaded
    await page.waitForFunction(() => window.GH && GH.devtools && GH.devtools.lmsReady && GH.devtools.stReady,
      { timeout: 90000 });
    check('addon-loaded', true);

    // 1) teleport to Nhà thờ Lớn via landmark centroid
    const tp = await E(async () => {
      const j = await fetch('assets/osm/landmarks.json').then((r) => r.json());
      const it = j.items.church;
      let cx = 0, cz = 0;
      for (const p of it.ring) { cx += p[0]; cz += p[1]; }
      cx /= it.ring.length; cz /= it.ring.length;
      GH.devtools.goLandmark('church');
      const s = GH.player.state;
      return { name: it.name, cx, cz, px: s.x, pz: s.z, d: Math.hypot(s.x - cx, s.z - cz) };
    });
    check('tp-church', tp.d < 30 && /thờ/i.test(tp.name), `d=${tp.d.toFixed(1)} at(${tp.px.toFixed(0)},${tp.pz.toFixed(0)}) ${tp.name}`);

    // 2) free-fly: F on, hold W, position moves, F off lands player at fly spot
    // LƯU Ý: pw16.step gọi __demoStep = chỉ step(H), KHÔNG gọi frame() của rAF,
    // nên addon.frame(dt) (flyStep) chỉ chạy theo rAF thật -> phải chờ thời gian thực.
    const fly = await (async () => {
      await page.keyboard.press('KeyF');
      const on = await E(() => GH.devtools.fly);
      await page.waitForTimeout(600);
      const p0 = await E(() => (GH.freeCam ? GH.freeCam.p.slice() : null));
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(5000);
      await page.keyboard.up('KeyW');
      const p1 = await E(() => (GH.freeCam ? GH.freeCam.p.slice() : null));
      const moved = p0 && p1 ? Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) : -1;
      const lifted = p1 && p1[1] > 5;
      await page.keyboard.press('KeyF');
      await page.waitForTimeout(600);
      const off = await E(() => ({
        fly: GH.devtools.fly, freeCam: !!GH.freeCam,
        y: GH.player.state.y, onGround: !!GH.player.state.onGround,
        px: GH.player.state.x, pz: GH.player.state.z,
      }));
      return { on, moved, lifted, off, p1: p1 ? p1.slice(0, 2).map((v) => v.toFixed(1)) : null };
    })();
    check('fly-on', fly.on === true);
    check('fly-moved', fly.moved > 5, `moved=${fly.moved.toFixed(1)}m cam=${JSON.stringify(fly.p1)}`);
    check('fly-off-lands', fly.off.fly === false && fly.off.freeCam === false && fly.off.onGround === true,
      `y=${(fly.off.y || 0).toFixed(2)} at(${(fly.off.px || 0).toFixed(0)},${(fly.off.pz || 0).toFixed(0)})`);
    // dung sai 30m: đáp xuống gần tường nhà có thể bị va chạm đẩy ra
    check('fly-land-at-cam', fly.p1 && Math.hypot(fly.off.px - +fly.p1[0], fly.off.pz - +fly.p1[1]) < 30);

    // 3) super-speed toggle G
    const sup = await E(() => { GH.devtools.toggleSpeed(); return { on: GH.devtools.superOn }; });
    await E(() => { GH.devtools.toggleSpeed(); return GH.devtools.superOn; });
    check('super-toggle', sup.on === true);

    // 4) T menu: landmarks listed; diacritic-free street search + Enter teleports
    await page.keyboard.press('KeyT');
    await S(3);
    const menu = await E(() => ({
      open: GH.devtools.menuOpen,
      dom: !!document.getElementById('dt-menu'),
      btns: document.querySelectorAll('#dt-menu button').length,
    }));
    check('menu-open', menu.open && menu.dom && menu.btns >= 10, `btns=${menu.btns}`);
    const before = await E(() => ({ x: GH.player.state.x, z: GH.player.state.z }));
    await page.keyboard.type('phan');
    await page.keyboard.press('Enter');
    await S(5);
    const st = await E(() => {
      const s = GH.player.state;
      const nm = GH.devtools.streetAt(s.x, s.z, 30) || '';
      const norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
      return { open: GH.devtools.menuOpen, moved: Math.hypot(s.x - 0, s.z - 0), nm, onPhan: norm(nm).includes('phan') };
    });
    void before;
    check('menu-street-tp', st.open === false && st.onPhan === true, `street="${st.nm}"`);

    // 5) big map (M) + click to teleport
    await page.keyboard.press('KeyM');
    await S(10);
    const rect = await E(() => {
      const cv = document.getElementById('sh-bigcanvas');
      if (!cv) return null;
      const r = cv.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, open: GH.hud.bigMapOpen };
    });
    let clickTp = { ok: false, info: 'no canvas' };
    if (rect && rect.open) {
      const p0 = await E(() => ({ x: GH.player.state.x, z: GH.player.state.z }));
      await page.mouse.click(rect.x + rect.w * 0.5 + rect.w * 0.18, rect.y + rect.h * 0.5);
      await S(5);
      const p1 = await E(() => ({ x: GH.player.state.x, z: GH.player.state.z }));
      const d = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      clickTp = { ok: d > 10, info: `d=${d.toFixed(1)}m (${p0.x.toFixed(0)},${p0.z.toFixed(0)})→(${p1.x.toFixed(0)},${p1.z.toFixed(0)})` };
    }
    check('bigmap-click-tp', clickTp.ok, clickTp.info);
    await E(() => { if (GH.hud.bigMapOpen) GH.hud.toggleBigMap(false); });

    // 6) HUD: fps EMA > 0 and #dt-hud shows FPS + coords
    await S(30);
    const hud = await E(() => {
      const el = document.getElementById('dt-hud');
      return { fps: GH.devtools.fps, txt: el ? el.textContent : '' };
    });
    check('hud-fps', hud.fps > 0.5, `fps=${hud.fps.toFixed(1)}`);
    check('hud-dom', /FPS \d/.test(hud.txt) && /x -?\d+ z -?\d+/.test(hud.txt), hud.txt.slice(0, 80));

    // 7) menu nhiệm vụ J: nhảy cốt truyện ch1m3 -> "Thắng ngay" -> việc vặt 5 -> "Hủy"
    const mbtn = (src) => E((s) => {
      const b = [...document.querySelectorAll('#dt-mmenu button')]
        .find((x) => new RegExp(s).test(x.textContent.trim()));
      if (!b) return false;
      b.click();
      return true;
    }, src);
    const waitMenu = () => page.waitForFunction(
      () => GH.devtools.missOpen && document.querySelectorAll('#dt-mmenu button').length >= 22,
      { timeout: 30000 });
    await page.keyboard.press('KeyJ');
    await waitMenu();
    const jm = await E(() => {
      const bs = [...document.querySelectorAll('#dt-mmenu button')];
      return {
        story: bs.filter((b) => /^Ch\d+ · \d+\./.test(b.textContent)).length,
        side: bs.filter((b) => /^\d+\. .+\(Ch\d\)/.test(b.textContent)).length,
        acts: bs.filter((b) => /Thắng ngay|Hủy nhiệm vụ/.test(b.textContent)).length,
      };
    });
    check('jmenu-open', jm.story === 5 && jm.side === 15 && jm.acts === 2, JSON.stringify(jm));
    await page.keyboard.press('KeyJ');                       // J đóng lại
    await page.waitForTimeout(250);
    const jc = await E(() => GH.devtools.missOpen || !!document.getElementById('dt-mmenu'));
    check('jmenu-j-close', jc === false);
    await page.keyboard.press('KeyJ');                       // mở lại -> nhảy ch1m3
    await waitMenu();
    const j3 = await mbtn('^Ch1 · 3\\. Kẽ hở');
    await S(10);
    const s3 = await E(() => {
      const i = GH.story.debug.info();
      return { cur: i.cur, phase: i.phase, done: i.done, phay: GH.phay ? GH.phay.busy() : null, menu: GH.devtools.missOpen };
    });
    check('jmenu-jump-ch1m3', j3 === true && s3.cur === 'ch1m3' && s3.phase === 'active'
      && s3.done.indexOf('ch1m1') >= 0 && s3.done.indexOf('ch1m2') >= 0
      && s3.phay === false && s3.menu === false, JSON.stringify(s3));
    await page.keyboard.press('KeyJ');                       // "Thắng ngay" qua nút
    await waitMenu();
    const w = await mbtn('^Thắng ngay$');
    await S(5);
    const w1 = await E(() => {
      const i = GH.story.debug.info();
      return { cur: i.cur, done: i.done, phase: i.phase, phay: GH.phay ? GH.phay.busy() : false };
    });
    check('jmenu-winnow', w === true && w1.done.indexOf('ch1m3') >= 0 && w1.cur === null
      && (w1.phay === true || w1.phase === 'talk' || w1.phase === 'post'), JSON.stringify(w1));
    if (w1.phay) {                                           // drain: post -> comment -> đóng -> thoại thành công
      await page.keyboard.press('Enter');
      await S(200);
      await page.keyboard.press('Escape');
      await S(10);
    }
    for (let i = 0; i < 10; i++) {
      if ((await E(() => GH.story.debug.info().phase)) !== 'talk') break;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
    }
    const idle = await E(() => GH.story.debug.info().phase);
    check('jmenu-win-drain-idle', idle === 'idle', `phase=${idle}`);
    await page.keyboard.press('KeyJ');                       // việc vặt 5 (ch2 race -> tự mở khóa)
    await waitMenu();
    const s5 = await mbtn('^5\\. Đua');
    await S(10);
    const m5 = await E(() => {
      const a = GH.missions.active;
      const l = GH.missions.list();
      return { act: a ? a.id : null, st5: (l.find((m) => m.id === 5) || {}).status, doneCnt: l.filter((m) => m.status === 'done').length, menu: GH.devtools.missOpen };
    });
    check('jmenu-side5', s5 === true && m5.act === 5 && m5.st5 === 'active' && m5.doneCnt >= 3
      && m5.menu === false, JSON.stringify(m5));
    await page.keyboard.press('KeyJ');                       // "Hủy nhiệm vụ" qua nút
    await waitMenu();
    const c5 = await mbtn('^Hủy nhiệm vụ$');
    await S(5);
    const cx = await E(() => ({ act: GH.missions.active ? GH.missions.active.id : null, menu: GH.devtools.missOpen }));
    check('jmenu-cancel', c5 === true && cx.act === null && cx.menu === false, JSON.stringify(cx));

    check('osm-no-errors', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
    await g.browser.close();
    g.srv.close();
    g = null;

    // 8) bản đồ thường (không ?map=osm): menu J + nhảy nhiệm vụ vẫn chạy
    const g2 = await pw16.openGame({ root: W, query: '?dev=1&lowfx=1&nolock=1', readyMs: 280000 });
    try {
      const p2 = g2.page;
      await pw16.step(p2, 30);
      await p2.waitForFunction(() => window.GH && GH.devtools && GH.devtools.missReady, { timeout: 90000 });
      await p2.keyboard.press('KeyJ');
      await p2.waitForFunction(
        () => GH.devtools.missOpen && document.querySelectorAll('#dt-mmenu button').length >= 22,
        { timeout: 30000 });
      const jump = await p2.evaluate(() => GH.devtools.jumpStory('ch1m1'));
      await pw16.step(p2, 10);
      const s1 = await p2.evaluate(() => GH.story.debug.info());
      check('normal-jump-ch1m1', jump === true && s1.cur === 'ch1m1' && s1.phase === 'active',
        `cur=${s1.cur} phase=${s1.phase}`);
      check('normal-no-errors', g2.errors.length === 0, JSON.stringify(g2.errors.slice(0, 3)));
    } finally { try { await g2.browser.close(); g2.srv.close(); } catch {} }

    const fails = R.filter((r) => !r.ok);
    for (const r of R) console.log((r.ok ? 'PASS' : 'FAIL'), r.name, r.info);
    console.log(fails.length === 0 ? 'PASS' : 'FAIL', `(${R.length - fails.length}/${R.length})`);
    code = fails.length === 0 ? 0 : 1;
  } catch (e) { console.log('FATAL', e.message); code = 2; }
  finally { try { if (g) { await g.browser.close(); g.srv.close(); } } catch {} pw16.exit(code); }
})();