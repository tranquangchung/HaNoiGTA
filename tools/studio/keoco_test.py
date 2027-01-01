"""keoco_test.py — bài test BẮT BUỘC cho minigame KÉO CO (ch1m4 / src/addons/tro_keoco.js).

Chạy:  SCEN=win python3 tools/studio/play.py tools/studio/keoco_test.py
  SCEN = win | lose | replay | abort | shots | all (mặc định all)
Mỗi scenario: trang mới → debug.start('ch1m4') (init tự tìm chỗ trống + teleport Minh,
không cần lái xe) → CHƠI BẰNG PHÍM THẬT (PILOT.policy.ch1_keoco) → đúng kết quả.
win: máy bấm chuẩn theo nhịp trống → thắng 2/3 hiệp → nhiệm vụ xong.
lose: máy bấm loạn → trượt chân → thua hiệp quyết định → tự đấu lại (replays>=1),
      nhiệm vụ không hỏng.
abort: chơi giữa chừng rồi giveUp → dọn sạch (addon 'keoco', freeCam), đi lại bình thường.
shots: chụp 3 ảnh — lúc kéo, lúc bị dồn 'HÒ DÔ!', lúc công an ngã ngồi bệt.
Mỗi scenario < 90 s wall (chunk 30 s sim mỗi lệnh JS).
"""
import asyncio, json, os, sys, time
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
from lib import patched

MID = os.environ.get('MID', 'ch1m4')
URL = os.environ['GAME']
SCEN = os.environ.get('SCEN', 'all').lower()
PICK = "(()=>-1)()"   # ch1m4 không có hộp thoại chọn lựa

RES = []
def check(name, ok, extra=''):
    RES.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(extra)) if extra != '' else ''), flush=True)

HELP = r"""
(() => {
  const MID = '__MID__';
  if (!window.PILOT.hooked) {
    window.PILOT.hooked = true;
    const h = GH.hud, t0 = h.toast;
    h.toast = function (vi, en, c) { PILOT.trace.push('TOAST ' + vi); return t0.apply(this, arguments); };
  }
  window.kcLog = [];
  const PICK = __PICK__;
  window.KCH = {
    bad: false, last: '', replayN: 0, lastRp: 0,
    __note: (G) => { if (G.replays !== KCH.lastRp) { KCH.lastRp = G.replays; KCH.replayN++; } },
    st: () => { const c = window.__cur(); return c ? c.st : null; },
    G: () => { const s = KCH.st(); return s && s.kc ? s.kc.G : null; },
    kc: () => { const s = KCH.st(); return s ? s.kc : null; },
    tick: (n) => { for (let i = 0; i < n; i++) {
      const f = GH.story.debug.info();
      if (f.phase === 'card') { PILOT.tap('Enter'); __step(1/60); continue; }
      if (PILOT.uiTick(PICK)) PILOT.relAll();
      __step(1/60); } },
    __one: () => {
      const f = GH.story.debug.info();
      if (f.done.indexOf(MID) >= 0 && f.phase === 'idle') return true;
      if (f.phase === 'card') { PILOT.tap('Enter'); __step(1/60); return false; }
      if (PILOT.uiTick(PICK)) { PILOT.relAll(); __step(1/60); return false; }
      const c = window.__cur();
      if (c && f.phase === 'active') PILOT.policy.ch1_keoco(c, { bad: !!KCH.bad });
      const G = KCH.G();
      if (G) {
        KCH.__note(G);
        const tag = G.phase + '|r' + G.round + '|' + G.myW + '-' + G.opW + '|rp' + G.replays;
        if (tag !== KCH.last) { KCH.last = tag; window.kcLog.push(tag); }
      }
      __step(1/60); return false;
    },
    play: (n, bad) => { KCH.bad = !!bad; let sim = 0;
      for (let i = 0; i < n * 60 && !KCH.__one(); i++) sim += 1/60; return sim; },
    mounted: () => { const s = KCH.st(); return !!(s && s.phase === 'kc' && s.kc && s.kc.G && s.kc.handle); },
    addonN: () => GH.addons.filter((a) => a && a.id === 'keoco').length,
    freeKc: () => !!(GH.freeCam && GH.freeCam.keoco),
    rpN: () => { const G = KCH.G(); return G ? G.replays : 0; },
    keyOk: () => { const p0 = PILOT.pos();
      PILOT.hold('ArrowUp', 1);
      for (let i = 0; i < 120; i++) __step(1/60);
      PILOT.hold('ArrowUp', 0);
      const p1 = PILOT.pos();
      return Math.hypot(p1.x - p0.x, p1.z - p0.z); },
    camD: () => { const s = GH.player.state; return GH.camera ? Math.hypot(GH.camera.position.x - s.x, GH.camera.position.z - s.z) : -1; },
    bike: () => { const v = GH.startVehicle; if (!v || !v.state) return null;
      return { x: v.state.x, z: v.state.z, p: !!(v.group && v.group.parent) }; },
    toastHas: (t) => PILOT.trace.some((x) => x.indexOf(t) >= 0),
  };
})();
""".replace('__MID__', MID).replace('__PICK__', PICK)

async def boot(g):
    """Trang mới → story idle → start MID → chờ kéo co mount (init tự teleport Minh)."""
    await patched(g, URL)
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(0.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js('GH.story.debug.load({introSeen:true,done:[]}); void 0')
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js(open(H + '/fmode.js').read())
    await g.js('FMODE(60,4)')
    await g.js(HELP)
    await g.js("GH.story.debug.start('%s'); 1" % MID)
    await g.js("(()=>{for(let i=0;i<600&&!KCH.mounted();i++){KCH.tick(1);}})()")
    if not await g.js("window.KCH.mounted()"):
        ph = await g.js("(window.KCH.st()||{}).phase||GH.story.debug.info().phase")
        check('boot/keoco-mounted', False, 'phase=%s' % ph); return False
    check('boot/keoco-mounted', True)
    check('boot/on-foot', await g.js("!!GH.player.state.onFoot"))
    await g.js("window.__bh = window.KCH.bike()")   # vị trí xe lúc mount (bài test trả xe)
    return True

async def play_until(g, bad, max_sim=200, chunk=30):
    sim = 0.0
    while sim < max_sim:
        r = await g.js("window.KCH.play(%d,%s)" % (chunk, 'true' if bad else 'false'))
        sim += r if isinstance(r, (int, float)) else 0
        j = await info_j(g)
        if j['done'] and j['ph'] == 'idle': return True, sim
        if not j['cur']: return False, sim
    return False, sim

async def info_j(g):
    return json.loads(await g.js("(()=>{const f=GH.story.debug.info();return JSON.stringify({done:f.done.indexOf('%s')>=0,ph:f.phase,cur:!!f.cur});})()" % MID))

async def restore_checks(g, tag):
    check(tag + '/no-addon', (await g.js("window.KCH.addonN()")) == 0)
    check(tag + '/no-freecam', not (await g.js("window.KCH.freeKc()")))
    mv = await g.js("window.KCH.keyOk()")
    check(tag + '/keys', isinstance(mv, (int, float)) and mv > 0.5, 'moved=%.1f' % (mv if isinstance(mv, (int, float)) else -1))
    cd = await g.js("window.KCH.camD()")
    check(tag + '/camera', isinstance(cd, (int, float)) and 0 <= cd < 80, 'camD=%.1f' % (cd if isinstance(cd, (int, float)) else -1))

async def mash_until_replay(g, tries=14):
    r = 0
    for _ in range(tries):
        await g.js("window.KCH.play(6,true)")
        r = await g.js("window.KCH.rpN()")
        if r >= 1: break
    return r

async def scen_win(g):
    if not await boot(g): return
    won, sim = await play_until(g, False)
    check('win/mission-done', won, 'sim=%.0f' % sim)
    check('win/round-toast', await g.js("window.KCH.toastHas('mình thắng')"))
    log = json.loads(await g.js("JSON.stringify(window.kcLog)"))
    check('win/log', bool(log), (log[-1] if log else 'no-log'))
    bk = json.loads(await g.js("JSON.stringify({bh:window.__bh,sv:window.KCH.bike()})"))
    bh, sv = bk.get('bh'), bk.get('sv')
    ok = bool(bh and sv and sv['p'] and abs(sv['x'] - bh['x']) < 0.5 and abs(sv['z'] - bh['z']) < 0.5)
    check('win/bike-home', ok, 'bh=%s sv=%s' % (bh, sv))   # xe thật về chỗ cũ, còn trong scene (lên đi được, không nhân đôi)
    await restore_checks(g, 'win')

async def scen_lose(g):
    if not await boot(g): return
    r = await mash_until_replay(g)
    check('lose/replayed', r >= 1, 'replays=%s' % r)
    check('lose/toast', await g.js("window.KCH.toastHas('Nghỉ tay một tí')"))
    j = await info_j(g)
    check('lose/mission-alive', j['cur'] and not j['done'], j['ph'])
    check('lose/still-keoco', await g.js("window.KCH.mounted()"))
    await g.js("GH.story.giveUp(); window.KCH.tick(60)")
    await restore_checks(g, 'lose')

async def scen_replay(g):
    if not await boot(g): return
    r = await mash_until_replay(g)
    check('replay/occurred', r >= 1, 'replays=%s' % r)
    await g.js("window.KCH.play(6,true)")     # bấm loạn thêm -> thua tiếp, vẫn không hỏng nhiệm vụ
    j = await info_j(g)
    check('replay/mission-alive', j['cur'] and not j['done'], j['ph'])
    won, sim = await play_until(g, False)
    check('replay/won-after-replay', won, 'sim=%.0f' % sim)
    log = json.loads(await g.js("JSON.stringify(window.kcLog)"))
    win_rp = [t for t in log if t.endswith('rp0') and ('2-0' in t or '2-1' in t or '1-2' not in t)]
    check('replay/win-on-new-game', won and bool(win_rp), (win_rp[0] if win_rp else 'none'))
    await restore_checks(g, 'replay')

async def scen_abort(g):
    if not await boot(g): return
    await g.js("window.KCH.play(8,false)")
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-pauses', await g.js("!!GH.state.paused"))
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-resumes', not (await g.js("!!GH.state.paused")))
    await g.js("GH.story.giveUp()")
    check('abort/no-addon', (await g.js("window.KCH.addonN()")) == 0)
    check('abort/no-freecam', not (await g.js("window.KCH.freeKc()")))
    j = await info_j(g)
    check('abort/mission-failed', j['ph'] != 'active' and not j['done'], j['ph'])
    await g.js("window.KCH.tick(60)")
    await restore_checks(g, 'abort')

async def scen_idle(g):
    if not await boot(g): return
    # VIEC: máy KHÔNG bấm gì trong 60s ở đoạn thử -> không bao giờ thua, ở nguyên tut
    for _ in range(10):
        await g.js("window.KCH.tick(360)")
    r = await g.js("(()=>{const G=window.KCH.G();return JSON.stringify({ph:G?G.phase:'none',tutN:G?G.tutN:-1});})()")
    j = json.loads(r)
    check('idle/still-tut', j['ph'] == 'tut' and j['tutN'] == 0, r)
    j2 = await info_j(g)
    check('idle/mission-alive', j2['cur'] and not j2['done'], j2['ph'])
    check('idle/no-lose-toast', not (await g.js("window.KCH.toastHas('Nghỉ tay')")))
    check('idle/still-keoco', await g.js("window.KCH.mounted()"))
    await g.js("GH.story.giveUp(); window.KCH.tick(60)")
    await restore_checks(g, 'idle')

async def snap(g, n):
    await g.js('window.__snapRender()'); await asyncio.sleep(0.8); await g.shot(n); await g.js('window.__renderOff()')
    print('KQ', n, flush=True)

async def until(g, e, n=3600):
    return await g.js("(()=>{for(let i=0;i<%d;i++){const G=window.KCH.G();if(!G)return 'het';if(%s)return 'ok '+i;KCH.__one();}return 'lau';})()" % (n, e))

async def scen_shots(g):
    if not await boot(g): return
    # VIEC: ảnh ĐOẠN THỬ ngay khi vào trận — 2 phím ← → khổng lồ + chữ hướng dẫn
    await snap(g, 'keoco_0_tut')
    print('KQ 1_kéo', await until(g, "G.phase==='pull'&&G.combo>=2&&G.x>0.15")); await snap(g, 'keoco_1_ken')
    # bot chuẩn thắng quá nhanh (<~12s) nên hiệp có thể hết trước cú 'Hò dô!' đầu
    # (2.5–4.5s) -> tạm thay policy bằng bản "đứng trụ" (không bấm, chỉ giữ ↓ khi bị
    # dồn) để hiệp kéo dài tới limit và bắt được ảnh lúc bị dồn.
    await g.js("window.__kcGood=PILOT.policy.ch1_keoco;PILOT.policy.ch1_keoco=(c)=>{"
               "const kc=c.st&&c.st.kc,G=kc&&kc.G;if(!G)return;"
               "if(G.phase!=='pull'){PILOT.relAll();return;}PILOT.hold('ArrowDown',!!G.shout.on);};1")
    print('KQ 2_don', await until(g, "G.shout.on")); await snap(g, 'keoco_2_don')
    await g.js("PILOT.policy.ch1_keoco=window.__kcGood;1")
    # VIEC: ảnh THẮNG — lúc hết hiệp ta thắng, toast 'Hiệp N: mình thắng!' còn trên màn
    print('KQ 3_thang', await until(g, "G.phase==='end'&&G.myW>G.opW"))
    await snap(g, 'keoco_3_thang')
    print('KQ 4_nga', await until(g, "G.phase==='matchEnd'"))
    # snapRender không tới sim: nhích ~0.75s để animation ngã ngồi bệt chạy được
    # (vẫn trong cửa sổ winT 2.2s trước khi succeed dọn sân)
    await g.js("window.KCH.play(0.75,false)")
    await snap(g, 'keoco_4_nga')
    # thắng nốt -> nhiệm vụ xong, dọn sạch
    await g.js("window.KCH.play(30,false)")
    j = await info_j(g)
    check('shots/mission-done', j['done'], j['ph'])
    await restore_checks(g, 'shots')

async def run(g):
    scens = ['win', 'lose', 'replay', 'abort', 'idle', 'shots'] if SCEN == 'all' else [SCEN]
    for s in scens:
        t0 = time.time()
        print('=== SCEN %s' % s, flush=True)
        try:
            await globals()['scen_' + s](g)
        except Exception as e:
            check(s + '/exception', False, str(e)[:200])
        print('--- %s wall=%.0fs' % (s, time.time() - t0), flush=True)
        for l in list(dict.fromkeys(g.logs))[:8]: print('  log: ' + l[:180])
        g.logs.clear()
    n = len(RES); ok = sum(RES)
    print('SUMMARY %d/%d PASS' % (ok, n), flush=True)
    if ok != n: sys.exit(1)