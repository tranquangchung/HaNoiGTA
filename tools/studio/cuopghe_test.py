"""cuopghe_test.py — bài test BẮT BUỘC cho minigame CƯỚP GHẾ XEM BÓNG (ch2m7 / src/addons/tro_cuopghe.js).

Chạy:  SCEN=win python3 tools/studio/play.py tools/studio/cuopghe_test.py
  SCEN = win | lose | replay | abort | reload | all (mặc định all)
Mỗi scenario: trang mới → debug.start('ch2m7') đường tắt → CHƠI BẰNG PHÍM THẬT
(PILOT.policy.ch2_cuopghe) → đúng kết quả tương ứng. Thắng = 4 vòng (5→2 người,
4→1 ghế) + thoại Béo; thua (đứng yên lúc nhạc tắt) = Bà Tư la + chơi lại ĐÚNG
vòng đó (seed mới), nhiệm vụ không hỏng. Mọi scenario kết thúc bằng nhiệm vụ
biến mất (thắng / giveUp / reload) + kiểm tra RESTORE: không còn addon
'cuopghe', GH.freeCam.cuopghe bị xoá, ArrowUp lại di chuyển, camera về gần
người chơi. SCEN=win chụp 5 ảnh: chạy vòng, nhạc tắt NGỒI!, Minh ngồi, vòng
cuối với cụ già, Béo ngồi ghế. Mỗi scenario < 90 s wall (chunk 30 s sim/lệnh JS).
"""
import asyncio, glob, json, os, sys, time
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
from lib import patched

MID = os.environ.get('MID', 'ch2m7')
URL = os.environ['GAME']
SCEN = os.environ.get('SCEN', 'all').lower()
# hộp thoại: không có lựa chọn nào trong m7 — PICK chỉ là an toàn nếu sau này thêm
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
  window.cgLog = [];
  window.CG = {
    bad: false, last: '', replayN: 0, lastSeed: -1,
    __note: (G) => { if (CG.lastSeed < 0) { CG.lastSeed = G.seed; return; }
      if (G.seed !== CG.lastSeed) { CG.lastSeed = G.seed; CG.replayN++; } },
    st: () => { const c = window.__cur(); return c ? c.st : null; },
    G: () => { const s = CG.st(); if (!s || !s.cg) return null;
      return s.cg.handle ? s.cg.handle.G : s.cg.G; },
    tp: (x, z) => { const s = GH.player.state;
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
      const s = c && c.st;
      if (c && f.phase === 'active' && !(s && s.talking))
        PILOT.policy.ch2_cuopghe(c, { bad: !!CG.bad });
      const G = CG.G();
      if (G) {
        CG.__note(G);
        const tag = (s ? s.phase : '?') + '|' + G.phase + '|r' + G.round + '|rp' + CG.replayN;
        if (tag !== CG.last) { CG.last = tag; window.cgLog.push(tag); }
      }
      __step(1/60); return false;
    },
    play: (n, bad) => { CG.bad = !!bad; let sim = 0;
      for (let i = 0; i < n * 60 && !CG.__one(); i++) sim += 1/60; return sim; },
    stepUntil: (src, maxSim) => { const f = new Function('return (' + src + ')');
      let sim = 0;
      for (let i = 0; i < maxSim * 60 && !f(); i++) { if (CG.__one()) break; sim += 1/60; }
      return sim; },
    mounted: () => { const s = CG.st(); return !!(s && s.cg && s.cg.G && s.cg.handle); },
    addonN: () => GH.addons.filter((a) => a && a.id === 'cuopghe').length,
    freeCu: () => !!(GH.freeCam && GH.freeCam.cuopghe),
    rpN: () => CG.replayN,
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

# chẩn đoán 1 lần sau khi mount: CSS bảng nhiệm vụ có ăn không, thẻ radio ẩn
# chưa, fov đã zoom, vòng ghế chiếm bao nhiêu % bề ngang (chiếu torus R~3).
DIAG = r"""(()=>{const o={};
 o.stcss=!!document.getElementById('cg-stcss');
 const p=document.getElementById('st-panel');
 const r=p&&p.getBoundingClientRect();const cs=p&&getComputedStyle(p);
 o.panel=r?[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]:null;
 o.pcs=cs?[cs.left,cs.top,cs.maxWidth,cs.display,cs.visibility,cs.opacity,cs.zIndex]:null;
 const hits=(x,y)=>{const a=[];for(const el of document.body.querySelectorAll('*')){const r=el.getBoundingClientRect();
   if(r.width>0&&r.left<=x&&x<=r.right&&r.top<=y&&y<=r.bottom)a.push(el.tagName+'#'+el.id+'.'+String(el.className).slice(0,18));}
   return a.slice(-5);};
 o.efPanel=hits(110,300); o.efSliver=hits(210,400);
 for(const el of document.body.children){const s=el&&el.style;
   if(s&&s.position==='fixed'&&s.zIndex==='45'){o.radio=[s.display,Math.round(el.getBoundingClientRect().top)];break;}}
 o.fov=GH.camera?GH.camera.fov:null;
 let ring=null;GH.scene.traverse(m=>{if(!ring&&m.isMesh&&m.geometry&&m.geometry.type==='TorusGeometry'&&m.geometry.parameters.radius>2.4&&m.geometry.parameters.radius<3.6)ring=m;});
 if(ring){GH.scene.updateMatrixWorld(true);const bb=new GH.THREE.Box3().setFromObject(ring);const xs=[];
   for(const xx of [bb.min.x,bb.max.x])for(const yy of [bb.min.y,bb.max.y])for(const zz of [bb.min.z,bb.max.z]){
     const v=new GH.THREE.Vector3(xx,yy,zz);v.project(GH.camera);xs.push(v.x);}
   o.ringPct=Math.round((Math.max(...xs)-Math.min(...xs))/2*100);}
 else o.ringPct=null;
 return JSON.stringify(o);})()"""

async def boot(g):
    """Trang mới → story idle → start MID → thoại intro → đi bộ tới vòng ghế → mount."""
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
    # thoại intro (Béo + Bà Tư) → phase 'go': teleport tới mép vòng ghế cho nhanh
    r = await g.js("""(()=>{for(let i=0;i<4000;i++){
      const f=GH.story.debug.info();
      if(f.phase==='card'){PILOT.tap('Enter');__step(1/60);continue;}
      if(PILOT.uiTick(PICK))PILOT.relAll();
      const c=window.__cur();const s=c&&c.st;const ps=GH.player.state;
      if(s&&s.phase==='go'){const v=ps.vehicle;
        if(v){v.state.x=s.cx+3;v.state.z=s.cz;v.state.speed=0;v.state.vx=0;v.state.vz=0;}
        ps.x=s.cx+3;ps.z=s.cz;ps.speed=0;ps.vx=0;ps.vz=0;}
      __step(1/60);
      if(window.CG.mounted())return 'mounted';}
      const s=(window.__cur()||{}).st;return 'stuck:'+(s?s.phase:'nocur');})()""")
    if r != 'mounted':
        check('boot/cuopghe-mounted', False, r); return False
    check('boot/cuopghe-mounted', True)
    check('boot/on-foot', await g.js("!!GH.player.state.onFoot"))
    print('DIAG', await g.js(DIAG))
    return True

async def play_until(g, bad, max_sim=240, chunk=30):
    sim = 0.0
    while sim < max_sim:
        r = await g.js("window.CG.play(%d,%s)" % (chunk, 'true' if bad else 'false'))
        sim += r if isinstance(r, (int, float)) else 0
        j = await info_j(g)
        if j['done'] and j['ph'] == 'idle': return True, sim
        if not j['cur']: return False, sim
    return False, sim

async def info_j(g):
    return json.loads(await g.js("(()=>{const f=GH.story.debug.info();return JSON.stringify({done:f.done.indexOf('%s')>=0,ph:f.phase,cur:!!f.cur});})()" % MID))

async def restore_checks(g, tag):
    check(tag + '/no-addon', (await g.js("window.CG.addonN()")) == 0)
    check(tag + '/no-freecam', not (await g.js("window.CG.freeCu()")))
    mv = await g.js("window.CG.keyOk()")
    check(tag + '/keys', isinstance(mv, (int, float)) and mv > 0.5, 'moved=%.1f' % (mv if isinstance(mv, (int, float)) else -1))
    cd = await g.js("window.CG.camD()")
    check(tag + '/camera', isinstance(cd, (int, float)) and 0 <= cd < 80, 'camD=%.1f' % (cd if isinstance(cd, (int, float)) else -1))

async def shot(g, name):
    # __snapRender BẬT render lại (fmode.js) — phải __renderOff() sau khi chụp,
    # không thì mọi bước __step sau đó render swiftshader → vượt 90 s CDP timeout.
    await g.js('window.__snapRender()')
    await asyncio.sleep(0.6)
    await g.shot(name)
    await g.js('window.__renderOff&&window.__renderOff()')

async def clumsy_until_replay(g, tries=14):
    r = 0
    for _ in range(tries):
        await g.js("window.CG.play(6,true)")
        r = await g.js("window.CG.rpN()")
        if r >= 1: break
    return r

async def scen_win(g):
    if not await boot(g): return
    # ảnh 1: nhạc đang bật, 5 người chạy quanh 4 ghế
    await g.js("window.CG.stepUntil(\"(()=>{const G=window.CG.G();return G&&G.phase==='run'&&G.musicT<G.musicDur*0.55})()\",25)")
    await shot(g, 'cg_1_vong_chay')
    # ảnh 2: nhạc tắt — XB 'NGỒI!' bật lên
    await g.js("window.CG.stepUntil(\"(()=>{const G=window.CG.G();return G&&G.phase==='sit'})()\",20)")
    await shot(g, 'cg_2_nhac_tat')
    # ảnh 3: Minh ngồi xuống ghế trước NPC
    await g.js("window.CG.stepUntil(\"(()=>{const G=window.CG.G();return G&&G.players[0].state==='seated'})()\",20)")
    await shot(g, 'cg_3_minh_ngoi')
    # ảnh 4: vòng cuối — Minh + cụ già, 1 ghế
    await g.js("window.CG.stepUntil(\"(()=>{const G=window.CG.G();return G&&G.round===3&&G.phase==='run'})()\",90)")
    await shot(g, 'cg_4_vong_cuoi')
    # ảnh 5: thắng — Béo đi tới ngồi ghế (cgwin), trước khi thoại hiện ra
    await g.js("window.CG.stepUntil(\"(()=>{const s=window.CG.st();return s&&s.phase==='cgwin'})()\",90)")
    await g.js("window.CG.tick(90)")
    await shot(g, 'cg_5_beo_ngoi')
    won, sim = await play_until(g, False, max_sim=120)
    check('win/mission-done', won, 'sim=%.0f' % sim)
    check('win/no-replay', (await g.js("window.CG.rpN()")) == 0)
    log = json.loads(await g.js("JSON.stringify(window.cgLog)"))
    check('win/reached-final', any('|r3|' in t for t in log), (log[-1] if log else 'no-log'))
    check('win/toast-roundwin', await g.js("window.CG.toastHas('Vòng 1 xong')"))
    await restore_checks(g, 'win')

async def scen_lose(g):
    if not await boot(g): return
    r = await clumsy_until_replay(g)
    check('lose/replayed', r >= 1, 'replays=%s' % r)
    check('lose/toast-batu', await g.js("window.CG.toastHas('Hết ghế rồi')"))
    log = json.loads(await g.js("JSON.stringify(window.cgLog)"))
    # chơi lại ĐÚNG vòng đang thua (vòng 1 = r0), không nhảy vòng
    check('lose/same-round', any(t.startswith('cg|r0|rp') and '|rp0|' not in t for t in log) or any('r0' in t for t in log[-4:]), str(log[-4:]))
    j = await info_j(g)
    check('lose/mission-alive', j['cur'] and not j['done'], j['ph'])
    check('lose/still-mounted', await g.js("window.CG.mounted()"))
    await g.js("GH.story.giveUp(); window.CG.tick(60)")
    await restore_checks(g, 'lose')

async def scen_replay(g):
    if not await boot(g): return
    r = await clumsy_until_replay(g)
    check('replay/occurred', r >= 1, 'replays=%s' % r)
    won, sim = await play_until(g, False)
    check('replay/won-after-replay', won, 'sim=%.0f' % sim)
    log = json.loads(await g.js("JSON.stringify(window.cgLog)"))
    d3 = [t for t in log if '|r3|' in t and int(t.split('|rp')[1]) >= 1]
    check('replay/win-on-new-game', bool(d3), d3[0] if d3 else 'none')
    await restore_checks(g, 'replay')

async def scen_abort(g):
    if not await boot(g): return
    await g.js("window.CG.play(10,false)")
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-pauses', await g.js("!!GH.state.paused"))
    await g.key('Escape'); await asyncio.sleep(0.2)
    check('abort/esc-resumes', not (await g.js("!!GH.state.paused")))
    await g.js("GH.story.giveUp()")
    check('abort/no-addon', (await g.js("window.CG.addonN()")) == 0)
    check('abort/no-freecam', not (await g.js("window.CG.freeCu()")))
    j = await info_j(g)
    check('abort/mission-failed', j['ph'] != 'active' and not j['done'], j['ph'])
    await g.js("window.CG.tick(60)")
    await restore_checks(g, 'abort')

async def scen_reload(g):
    if not await boot(g): return
    await g.js("window.CG.play(6,false)")
    check('reload/mid-game', await g.js("window.CG.mounted()"))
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
    check('reload/no-addon', (await g.js("window.CG.addonN()")) == 0)
    check('reload/no-freecam', not (await g.js("window.CG.freeCu()")))
    mv = await g.js("window.CG.keyOk()")
    check('reload/keys', isinstance(mv, (int, float)) and mv > 0.5, 'moved=%.1f' % (mv if isinstance(mv, (int, float)) else -1))

async def run(g):
    scens = ['win', 'lose', 'replay', 'abort', 'reload'] if SCEN == 'all' else [SCEN]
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