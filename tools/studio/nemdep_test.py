"""nemdep_test.py — bài test BẮT BUỘC cho minigame NÉM DÉP (ch8m39 / src/addons/tro_nemdep.js).

Chạy:  SCEN=win python3 tools/studio/play.py tools/studio/nemdep_test.py
  SCEN = win | lose | replay | abort | faint | reload | all (mặc định all)
Mỗi scenario: trang mới → debug.start('ch8m39') đường tắt (teleport tới làng, đón
cún, kích hoạt nemdep ở cổng) → CHƠI BẰNG PHÍM THẬT (PILOT.policy.ch8_dog) →
đúng kết quả tương ứng. Mọi scenario đều kết thúc bằng việc nhiệm vụ biến mất
(thắng / giveUp / chết / reload) và kiểm tra RESTORE: không còn addon 'nemdep',
GH.freeCam bị xoá, ArrowUp lại di chuyển người chơi, camera về gần người chơi.
Mỗi scenario < 90 s wall (chunk 30 s sim mỗi lệnh JS).
"""
import asyncio, glob, json, os, sys, time
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
from lib import patched

MID = os.environ.get('MID', 'ch8m39')
URL = os.environ['GAME']
SCEN = os.environ.get('SCEN', 'all').lower()
# hộp thoại chọn lựa: luôn chọn phương án TỐT (tránh 'Phanh lại giải thích' = miss+)
PICK = "(d)=>{const i=d.ch?d.ch.findIndex(t=>t.indexOf('Phanh')<0):-1;return i>=0?i:0;}"

RES = []
def check(name, ok, extra=''):
    RES.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(extra)) if extra != '' else ''), flush=True)

HELP = r"""
(() => {
  const MID = '__MID__', PICK = __PICK__;
  if (!window.PILOT.hooked) {
    window.PILOT.hooked = true;
    const h = GH.hud, t0 = h.toast;
    h.toast = function (vi, en, c) { PILOT.trace.push('TOAST ' + vi); return t0.apply(this, arguments); };
  }
  window.ndLog = [];
  window.NDH = {
    bad: false, last: '', replayN: 0, lastSeed: -1,
    __note: (G) => { if (NDH.lastSeed < 0) { NDH.lastSeed = G.seed; return; }
      if (G.seed !== NDH.lastSeed) { NDH.lastSeed = G.seed; NDH.replayN++; } },
    st: () => { const c = window.__cur(); return c ? c.st : null; },
    tp: (x, z) => { const s = GH.player.state, v = s.vehicle;
      if (v) { v.state.x = x; v.state.z = z; v.state.speed = 0; v.state.vx = 0; v.state.vz = 0; }
      s.x = x; s.z = z; s.speed = 0; s.vx = 0; s.vz = 0;
      if (GH.player.camera) GH.player.camera.snap = true; },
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
      if (c && f.phase === 'active') PILOT.policy.ch8_dog(c, { bad: !!NDH.bad });
      const s = c && c.st;
      if (s && s.nd && s.nd.G) {
        const G = s.nd.G; NDH.__note(G);
        const tag = s.phase + '|' + G.phase + '|d' + G.down + '|h' + G.hits + '|rp' + NDH.replayN;
        if (tag !== NDH.last) { NDH.last = tag; window.ndLog.push(tag); }
      }
      __step(1/60); return false;
    },
    play: (n, bad) => { NDH.bad = !!bad; let sim = 0;
      for (let i = 0; i < n * 60 && !NDH.__one(); i++) sim += 1/60; return sim; },
    mounted: () => { const s = NDH.st(); return !!(s && s.phase === 'nemdep' && s.nd && s.nd.G && s.nd.handle); },
    addonN: () => GH.addons.filter((a) => a && a.id === 'nemdep').length,
    freeNem: () => !!(GH.freeCam && GH.freeCam.nemdep),
    rpN: () => NDH.replayN,
    keyOk: () => { const p0 = PILOT.pos();
      PILOT.hold('ArrowUp', 1);
      for (let i = 0; i < 120; i++) __step(1/60);
      PILOT.hold('ArrowUp', 0);
      const p1 = PILOT.pos();
      return Math.hypot(p1.x - p0.x, p1.z - p0.z); },
    camD: () => { const s = GH.player.state; return GH.camera ? Math.hypot(GH.camera.position.x - s.x, GH.camera.position.z - s.z) : -1; },
    toastHas: (t) => PILOT.trace.some((x) => x.indexOf(t) >= 0),
  };
})();
""".replace('__MID__', MID).replace('__PICK__', PICK)

async def boot(g):
    """Trang mới → story idle → start MID → lên xe → làng → cún lên ghế → nemdep mount."""
    await patched(g, URL)
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(0.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js('GH.story.debug.load({introSeen:true,done:[]}); void 0')
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js(open(H + '/fmode.js').read())
    await g.js('FMODE(60,4)')
    await g.js('GH.player.state.money=500000')
    await g.js("GH.story.debug.start('%s'); 1" % MID)
    await g.js(HELP)
    r = await g.js("""(()=>{const ps=GH.player.state; if(!ps.vehicle) return 'noVehicle';
      if(ps.onFoot){const v=ps.vehicle;v.state.x=ps.x;v.state.z=ps.z;v.state.speed=0;v.state.vx=0;v.state.vz=0;}
      for(let i=0;i<30&&ps.onFoot;i++){PILOT.tapE();}
      return ps.onFoot?'stillFoot':'mounted';})()""")
    if r != 'mounted':
        check('boot/mount', False, r); return False
    r = await g.js("(()=>{const s=window.NDH.st(); if(!s||s.cx==null) return 'nost'; window.NDH.tp(s.cx+5,s.cz+5); return 1;})()")
    if r != 1:
        check('boot/village', False, r); return False
    await g.js("window.NDH.tick(40)")
    seat = await g.js("""(()=>{for(let i=0;i<1200;i++){const s=window.NDH.st();
      if(s&&s.h&&s.h.st==='seat')return 1;
      if(s&&s.phase==='nemdep')return 2;
      window.NDH.tick(1);} return 0;})()""")
    if seat != 1:
        ph = await g.js("(window.NDH.st()||{}).phase")
        check('boot/dog-seat', False, '%s phase=%s' % (seat, ph)); return False
    await g.js("""(()=>{const s=window.NDH.st();
      const dx=s.gx-s.cx,dz=s.gz-s.cz,d=Math.max(1,Math.hypot(dx,dz));
      window.NDH.tp(s.gx-dx/d*20,s.gz-dz/d*20); return 1;})()""")
    await g.js("window.NDH.tick(220)")
    if not await g.js("window.NDH.mounted()"):
        ph = await g.js("(window.NDH.st()||{}).phase")
        check('boot/nemdep-mounted', False, 'phase=%s' % ph); return False
    check('boot/nemdep-mounted', True)
    return True

async def play_until(g, bad, max_sim=240, chunk=30):
    sim = 0.0
    while sim < max_sim:
        r = await g.js("window.NDH.play(%d,%s)" % (chunk, 'true' if bad else 'false'))
        sim += r if isinstance(r, (int, float)) else 0
        j = json.loads(await g.js("(()=>{const f=GH.story.debug.info();return JSON.stringify({done:f.done.indexOf('%s')>=0,ph:f.phase,cur:!!f.cur});})()" % MID))
        if j['done'] and j['ph'] == 'idle': return True, sim
        if not j['cur']: return False, sim
    return False, sim

async def info_j(g):
    return json.loads(await g.js("(()=>{const f=GH.story.debug.info();return JSON.stringify({done:f.done.indexOf('%s')>=0,ph:f.phase,cur:!!f.cur});})()" % MID))

async def restore_checks(g, tag):
    check(tag + '/no-addon', (await g.js("window.NDH.addonN()")) == 0)
    check(tag + '/no-freecam', not (await g.js("window.NDH.freeNem()")))
    mv = await g.js("window.NDH.keyOk()")
    check(tag + '/keys', isinstance(mv, (int, float)) and mv > 0.5, 'moved=%.1f' % (mv if isinstance(mv, (int, float)) else -1))
    cd = await g.js("window.NDH.camD()")
    check(tag + '/camera', isinstance(cd, (int, float)) and 0 <= cd < 80, 'camD=%.1f' % (cd if isinstance(cd, (int, float)) else -1))

async def clumsy_until_replay(g, tries=14):
    r = 0
    for _ in range(tries):
        await g.js("window.NDH.play(6,true)")
        r = await g.js("window.NDH.rpN()")
        if r >= 1: break
    return r

async def scen_win(g):
    if not await boot(g): return
    check('win/instr-toast', await g.js("window.NDH.toastHas('Giữ Space')"))
    won, sim = await play_until(g, False)
    check('win/mission-done', won, 'sim=%.0f' % sim)
    log = json.loads(await g.js("JSON.stringify(window.ndLog)"))
    d4 = [t for t in log if '|d4|' in t]
    check('win/down4', bool(d4), (log[-1] if log else 'no-log'))
    check('win/hits<3', all(int(t.split('|h')[1][0]) < 3 for t in d4))
    await restore_checks(g, 'win')

async def scen_lose(g):
    if not await boot(g): return
    r = await clumsy_until_replay(g)
    check('lose/replayed', r >= 1, 'replays=%s' % r)
    check('lose/toast', await g.js("window.NDH.toastHas('Dính ba phát dép')"))
    j = await info_j(g)
    check('lose/mission-alive', j['cur'] and not j['done'], j['ph'])
    check('lose/still-nemdep', await g.js("window.NDH.mounted()"))
    await g.js("GH.story.giveUp(); window.NDH.tick(60)")
    await restore_checks(g, 'lose')

async def scen_replay(g):
    if not await boot(g): return
    r = await clumsy_until_replay(g)
    check('replay/occurred', r >= 1, 'replays=%s' % r)
    won, sim = await play_until(g, False)
    check('replay/won-after-replay', won, 'sim=%.0f' % sim)
    log = json.loads(await g.js("JSON.stringify(window.ndLog)"))
    d4 = [t for t in log if '|d4|' in t and int(t.split('|rp')[1]) >= 1]
    check('replay/win-on-new-game', bool(d4), d4[0] if d4 else 'none')
    await restore_checks(g, 'replay')

async def scen_abort(g):
    if not await boot(g): return
    await g.js("window.NDH.play(10,false)")
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-pauses', await g.js("!!GH.state.paused"))
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-resumes', not (await g.js("!!GH.state.paused")))
    await g.js("GH.story.giveUp()")
    check('abort/no-addon', (await g.js("window.NDH.addonN()")) == 0)
    check('abort/no-freecam', not (await g.js("window.NDH.freeNem()")))
    j = await info_j(g)
    check('abort/mission-failed', j['ph'] != 'active' and not j['done'], j['ph'])
    await g.js("window.NDH.tick(60)")
    await restore_checks(g, 'abort')

async def scen_faint(g):
    if not await boot(g): return
    await g.js("window.NDH.play(8,false)")
    await g.js("GH.player.state.health=0")
    await g.js("window.NDH.tick(30)")
    check('faint/dead', await g.js("!!GH.player.state.dead"))
    # chết = giveUp tự động → minigame phải được dọn ngay (không addon, không freeCam)
    check('faint/no-addon', (await g.js("window.NDH.addonN()")) == 0)
    check('faint/no-freecam', not (await g.js("window.NDH.freeNem()")))
    j = await info_j(g)
    check('faint/mission-failed', not j['done'] and j['ph'] != 'active', j['ph'])
    await g.js("window.NDH.tick(30)")
    await g.js("window.NDH.tick(200)")   # chờ hồi sinh (~2 s màn tối)
    check('faint/revived', await g.js("!GH.player.state.dead && GH.player.state.health>0"))
    await restore_checks(g, 'faint')

async def scen_reload(g):
    if not await boot(g): return
    await g.js("window.NDH.play(6,false)")
    check('reload/mid-game', await g.js("window.NDH.mounted()"))
    await g.send('Page.navigate', url=URL)
    await asyncio.sleep(1)
    if not await g.until('window.ready===true', 60):
        check('reload/boot', False); return
    for f in [H + '/pilot.js'] + sorted(glob.glob(H + '/policy/*.js')):
        await g.js(open(f).read())
    await g.js('window.__run=false; ghStart()')
    await g.js(open(H + '/fmode.js').read())
    await g.js('FMODE(60,4)')
    await g.js(HELP)
    await asyncio.sleep(0.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    j = await info_j(g)
    check('reload/mission-gone', not j['cur'] and not j['done'], j['ph'])
    check('reload/no-addon', (await g.js("window.NDH.addonN()")) == 0)
    check('reload/no-freecam', not (await g.js("window.NDH.freeNem()")))
    mv = await g.js("window.NDH.keyOk()")
    check('reload/keys', isinstance(mv, (int, float)) and mv > 0.5, 'moved=%.1f' % (mv if isinstance(mv, (int, float)) else -1))

async def run(g):
    scens = ['win', 'lose', 'replay', 'abort', 'faint', 'reload'] if SCEN == 'all' else [SCEN]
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