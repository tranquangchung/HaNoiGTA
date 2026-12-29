"""c160 — tái hiện 9 case lỗi chữ cốt truyện do code158 báo (xem VIEC.md code160).
Mỗi lần chạy MỘT case: CASE=<tên> python3 tools/studio/play.py tools/studio/c160.py
Case: ch2m10_worst ch2m10_giveup ch7m33 ch4m19_hoso ch4m20_intro
      ch1m5_to ch8m40_to ch10m47_to ch10m47_win1
Env: OUT (thư mục ảnh), SIZE, GFX, MID không dùng — case tự định.
"""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

CASE = os.environ.get('CASE', '')

HELP = ("window.__H={st:()=>{const c=window.__cur();return c?c.st:null;},"
"id:()=>{const c=window.__cur();return c?c.def.id:null;},ph:()=>GH.story.debug.info().phase,"
"tp(x,z){const v=GH.startVehicle;if(v){v.state.x=x;v.state.z=z;v.state.speed=0;v.state.vx=v.state.vz=0;}"
"const p=GH.player.state;p.x=x;p.z=z;},"
"steps(n){for(let i=0;i<n;i++)window.__step(1/60);},"
"mount(){const v=GH.startVehicle;if(v)this.tp(v.state.x+1.2,v.state.z);PILOT.mount();},"
"dlg(){const u=PILOT.ui();return u.dlg?{sp:u.dlg.sp,tx:u.dlg.tx,ch:u.dlg.ch}:null;},phay:()=>!!(GH.phay&&GH.phay.busy())};1")

async def boot(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.player.state.money=500000;"+HELP)
    # LOI harness: policy/ch9.js dat window.PICK + voi P.uiTick=(pick)=>_uiTick(window.PICK||pick)
    # -> moi lambda pick bi thay. Tra null de uiTick dung pick minh truyen vao.
    await g.js('window.PICK=null')
    print('boot ok, phase=', await g.js('GH.story.debug.info().phase'))

async def start(g, mid):
    r = await g.js("GH.story.debug.start('%s')" % mid)
    assert r is True, 'debug.start fail: %r' % r
    await g.js("__H.steps(10)")
    print('started', mid, 'id=', await g.js('__H.id()'), 'phase=', await g.js('__H.ph()'))

async def dlg_wait(g):
    # typewriter chạy trong frame(dt): chờ chữ gõ xong (tx ổn định 2 lần đọc)
    prev = None
    for i in range(60):
        d = await g.js('__H.dlg()')
        if d and (d.get('tx') or d.get('ch')):
            if d.get('tx') == prev: return d
            prev = d.get('tx')
        await g.js('PILOT.frames(.3)')
        await asyncio.sleep(.05)
    return None

async def dlg_shot(g, name):
    await dlg_wait(g)
    print('DLG', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False))
    await asyncio.sleep(.2)
    await snap(g, name)

async def to_crew(g):
    """ch10m47: lên xe, tới điểm đón Béo & Còi, chờ cả hai ngồi yên vị (st.crewIn)."""
    await g.js('__H.mount()')
    await g.js("(()=>{const b=__H.st().beo||__H.st().coi;__H.tp(b.grp.position.x+3,b.grp.position.z);})()")
    r = await g.js("for(let i=0;i<900&&!__H.st().crewIn;i++)__step(1/60);JSON.stringify({crewIn:__H.st().crewIn,st:__H.st().beo?__H.st().beo.st:null})")
    print('crew', r)
    assert '"crewIn":true' in (r or ''), 'crew never boarded: %s' % r

async def win1(g):
    """ch10m47: đặt 1 lỗi đã được tha + thắng chặng -> thoại Béo + chọn caption -> Phây -> thoại thắng."""
    await to_crew(g)
    r = await g.js("(()=>{const c=window.__cur();c.st.i=3;c.st.strikes=1;const p=c.st.cps[3];__H.tp(p.x,p.z);return 1})()")
    await g.js("__H.steps(5)")
    # chờ thoại kết (rideFinish cho 2 khách alight rồi mới mở thoại)
    await g.js("for(let i=0;i<1200&&!__H.dlg();i++){PILOT.frames(1/60);__step(1/60)}")
    await dlg_wait(g)
    print('win dlg', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False))
    await snap(g, CASE + '_dlg')          # bằng chứng 6b-1: câu Béo mở thoại kết
    # chọn caption 0 qua uiTick -> lawPost -> Phây modal
    for i in range(40):
        if await g.js('__H.phay()'): break
        await g.js("PILOT.uiTick(()=>0)")
        await asyncio.sleep(.15)
    print('phay busy=', await g.js('__H.phay()'))
    await asyncio.sleep(.2)
    await snap(g, CASE + '_phay')         # caption hiển thị trên modal Phây
    # đăng bài (Enter) -> onDone -> finish -> thoại thắng
    for i in range(60):
        d = await g.js('__H.dlg()')
        if d and d.get('tx'): break
        await g.js("PILOT.uiTick(()=>0)")
        await asyncio.sleep(.15)
    await dlg_wait(g)
    print('SUCC', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False))
    await snap(g, CASE + '_succ')         # bằng chứng 6b-2: câu thoại thắng sau khi đăng

async def case(g):
    if CASE == 'ch2m10_worst':
        await start(g, 'ch2m10')
        await g.js('__H.mount()'); await g.js("__H.steps(30)")
        await g.js("(()=>{const s=__H.st().shopPts[0];__H.tp(s.x,s.z);})()")
        r = await g.js("for(let i=0;i<300&&!__H.st().asking;i++)__step(1/60);JSON.stringify({asking:__H.st().asking,shop:__H.st().shop,worst:__H.st().worstIdx})")
        print('ask', r); assert '"asking":true' in (r or ''), r
        # chờ thoại cãi nhau hiện choices rồi chọn câu tệ nhất
        for i in range(30):
            d = await g.js('__H.dlg()')
            if d and d.get('ch'): break
            w = await g.js('__H.st().worstIdx')
            await g.js("PILOT.uiTick(function(){PILOT.log.push('LPICK w=%s');return %s;})" % (w, w))
            print('loop%d w=%s' % (i, w))
            await asyncio.sleep(.15)
        print('choices', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False)[:400])
        print('pre-tap worst=', await g.js('__H.st().worstIdx'))
        print('loglen before', await g.js('PILOT.log.length'))
        print('tick ret', await g.js("PILOT.uiTick(function(){var w=window.__H.st().worstIdx;PILOT.log.push('PICK w='+w);return w;})"))   # tap Digit(worst+1)
        print('loglen after', await g.js('PILOT.log.length'))
        await g.js("__H.steps(10)")
        print('after tap', await g.js("JSON.stringify({ph:__H.ph(),ask:__H.st()?__H.st().asking:null,shop:__H.st()?__H.st().shop:null,tl:__H.st()?__H.st().timeLeft:null})"))
        print('LOG', await g.js("PILOT.log.slice(-8).join(' | ')"))
        print('LASTTALK', await g.js("String(GH.story.debug.info().lastTalk)"))
        await dlg_shot(g, CASE)
    elif CASE == 'ch2m10_giveup':
        await start(g, 'ch2m10')
        await g.js('__H.mount()'); await g.js('__H.steps(30)')
        await g.js("GH.story.giveUp()")
        await g.js("__H.steps(5)")
        await dlg_shot(g, CASE)
    elif CASE == 'ch7m33':
        await start(g, 'ch7m33')
        await g.js('__H.mount()'); await g.js('__H.steps(30)')
        before = await g.js("JSON.stringify({c:GH.hoso.count('story')})")
        await g.js("(()=>{const s=__H.st();s.seg=2;s.d=999;})()")
        await g.js("__H.steps(3)")
        after = await g.js("JSON.stringify({c:GH.hoso.count('story'),l:GH.hoso.list('story')})")
        print('HOSO before', before, '-> after', after)
        await asyncio.sleep(.2)
        print('DLG', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False), 'phay=', await g.js('__H.phay()'))
        await snap(g, CASE)
    elif CASE == 'ch4m19_hoso':
        r = await g.js("GH.story.debug.complete('ch4m19')")
        assert r is True, r
        for i in range(40):
            if await g.js('__H.phay()'): break
            await g.js("PILOT.frames(.5)"); await asyncio.sleep(.15)
        print('phay busy=', await g.js('__H.phay()'))
        print('HOSO', await g.js("JSON.stringify({c:GH.hoso.count('story'),l:GH.hoso.list('story')})"))
        await asyncio.sleep(.2)
        await snap(g, CASE)               # caption "…người, 1 chó…" trên modal Phây
    elif CASE == 'ch4m20_intro':
        ids = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
        prev = ids[:ids.index('ch4m20')]
        await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(prev))
        await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
        gp = json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60);JSON.stringify(GH.story.debug.info())"))
        print('giver', gp.get('giver'), gp.get('giverPos'), gp.get('phase'))
        q = gp['giverPos']
        await g.js("__H.tp(%f,%f)" % (q['x'] + 1.5, q['z']))
        await g.js("__H.steps(20)")
        print('pos', await g.js("JSON.stringify({x:GH.player.state.x,z:GH.player.state.z,onFoot:GH.player.state.onFoot,near:GH.story.nearGiver(),ph:GH.story.debug.info().phase})"))
        # nói chuyện giver -> thoại intro; bấm tiếp tới line bà bán quà nhắc "…người 1 chó…"
        for i in range(60):
            inf = json.loads(await g.js("JSON.stringify(Object.assign(GH.story.debug.info(),{onFoot:GH.player.state.onFoot,spd:GH.player.state.speed}))"))
            if i % 10 == 0: print('it%d' % i, inf.get('phase'), 'near=', inf.get('nearGiver'), 'foot=', inf.get('onFoot'))
            if inf.get('phase') == 'card': await g.js("PILOT.relAll();PILOT.tap('Enter')")
            elif not inf.get('onFoot') and (inf.get('spd') or 0) < 1: await g.js("PILOT.relAll();PILOT.tapE()")   # spawn tự lên xe -> xuống
            elif inf.get('nearGiver'): await g.js("PILOT.relAll();PILOT.tap('KeyQ')")
            await asyncio.sleep(.15)
            d = await g.js('__H.dlg()')
            if d is None: continue
            if d:
                print('line', json.dumps(d, ensure_ascii=False)[:300])
                if 'chó' in (d.get('tx') or '') and 'người' in (d.get('tx') or ''):
                    break
                await g.js("PILOT.uiTick(()=>0)")
        await dlg_wait(g)
        print('DLG', json.dumps(await g.js('JSON.stringify(__H.dlg())'), ensure_ascii=False))
        await snap(g, CASE)
    elif CASE == 'ch1m5_to':
        await start(g, 'ch1m5')
        await g.js("(()=>{__H.st().time=0.01;})()")
        await g.js("__H.steps(3)")
        await dlg_shot(g, CASE)
    elif CASE == 'ch8m40_to':
        await start(g, 'ch8m40')
        await g.js("(()=>{__H.st().time=0.01;})()")
        await g.js("__H.steps(3)")
        await dlg_shot(g, CASE)
    elif CASE == 'ch10m47_to':
        await start(g, 'ch10m47')
        await to_crew(g)
        await g.js("(()=>{__H.st().time=0.05;})()")
        await g.js("__H.steps(30)")
        print('after', await g.js("JSON.stringify({ph:__H.ph(),t:__H.st()?__H.st().time:null,won:__H.st()?__H.st().won:null})"))
        await dlg_shot(g, CASE)
    elif CASE == 'ch10m47_win1':
        await start(g, 'ch10m47')
        await win1(g)
    else:
        raise SystemExit('CASE không hợp lệ: %r' % CASE)

async def run(g):
    t0 = time.time()
    await boot(g)
    await case(g)
    print('WALL %.1fs' % (time.time() - t0))

