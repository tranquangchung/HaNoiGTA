# VIEC code43 r2 — 5 ảnh ngang tầm mắt: nhận đơn, đón khách, khách ngồi sau,
# trả khách, màn hình tiền. Chạy:
# OUT=anh timeout 90 python3 -u tools/studio/play.py tools/studio/gig_shots.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount

async def rend(g, n=8):
    # __step chi la mô phỏng; camera + renderer.render nam trong frame() = __render().
    # Chua goi no thi canvas con anh render cu (camera khong bat kip teleport).
    await g.js("(()=>{for(let i=0;i<%d;i++)window.__render();return 1})()" % n)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would hold the story busy
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('S0 lên được xe máy', await mount(g))
    # 1. nhận đơn — hộp offer hiện trên màn hình
    ok = False
    for _ in range(4):
        if not await T(g, "__T.mk('hang')"): continue
        if await T(g, "__T.st().phase") == 'offer': ok = True; break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    ck('S1 có đơn offer', ok)
    await g.js("(()=>{__T.steps(20);return 1})()")
    await rend(g)
    await g.shot('nhandon')
    # 2. đón khách — xe ôm: đứng cách điểm đón ~7m, khách vẫy tay + cờ/ô chữ STOP
    await T(g, "(()=>{GH.gig.reject();return 1})()")
    ok2 = False
    for _ in range(4):
        if not await T(g, "__T.mk('ong')"): continue
        if await T(g, "__T.st().phase") == 'offer': ok2 = True; break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    ck('S2 có đơn ong', ok2)
    await g.js("PILOT.tap('KeyY')")
    print('  sau tap: phase=%s order=%s' % (
        await T(g, "__T.st().phase"), bool(await T(g, "!!__T.st().order"))), flush=True)
    await T(g, "(()=>{const o=__T.st().order,a=o.ptA;__T.tp({x:a.x+7,z:a.z});return 1})()")
    await g.js("(()=>{__T.steps(40);return 1})()")
    print('  sau tp+7: %s' % (await T(g, "(()=>{const i=GH.gig.debug.info(),o=GH.gig.state.order;"
          "return [i.phase,o&&o.pax,i.gone,i.brd]})()")), flush=True)
    # freeCam ngang (vuong goc voi duong noi xe->khach) de tren khung ca nguoi lai
    # lan khach dang vẫy; camera sau lưng mac dinh cat khach o mép anh.
    d = await g.js("(()=>{try{"
                   "const ps=window.__pax();const p=ps.find(q=>q.st==='toBike')||ps.find(q=>q.grp&&q.grp.visible);"
                   "if(!p)return 'no-pax';"
                   "const pp=GH.player.group.position;"
                   "const ax=p.grp.position.x,az=p.grp.position.z;"
                   "let dx=pp.x-ax,dz=pp.z-az;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;"
                   "const mx=(ax+pp.x)/2,mz=(az+pp.z)/2;"
                   "GH.freeCam={p:[mx-dz*5.5,pp.y+2.0,mz+dx*5.5],l:[mx,pp.y+0.9,mz]};"
                   "return 'cam ok'}catch(e){return 'ERR '+e.message}})()")
    print('  cam donkhach: %s' % d, flush=True)
    await rend(g)
    await g.shot('donkhach')
    await g.js("(()=>{GH.freeCam=null;return 1})()")
    # 3. khách ngồi sau — tới điểm đón, chờ khách trèo lên (climb ~1s)
    await T(g, "(()=>{const o=__T.st().order,a=o.ptA;__T.tp(a);return 1})()")
    # pax gave up at tp+7 → cần tối đa 12 s (720 frames) đi bộ về điểm đón rồi board lại
    await g.js("(()=>{let n=0;while(n<900&&GH.gig.state.phase!=='toDrop'){window.__step(1/60);n++;}"
               "__T.steps(90);return 1})()")
    print('  sau tp+loop: %s' % (await T(g, "(()=>{const i=GH.gig.debug.info(),o=GH.gig.state.order;"
          "return [i.phase,o&&o.pax,i.gone,i.brd]})()")), flush=True)
    ck('S3 khách đã lên xe', await T(g, "GH.gig.state.phase") == 'toDrop')
    # freeCam ngang xe (cach 4.5m, cao 1.6m): tu phia sau, than nguoi lai che kin khach
    # (dbg10: anh sau lung khong thay khach, anh ngang thay ro). __render de camera kip.
    d = await g.js("(()=>{try{"
                   "const p=window.__pax().find(q=>q.st==='seat');if(!p)return 'no-seat';"
                   "const v=p.veh.group,hd=v.rotation.y;"
                   "GH.freeCam={p:[v.position.x+Math.cos(hd)*4.5,v.position.y+1.6,v.position.z-Math.sin(hd)*4.5],"
                   "l:[v.position.x,v.position.y+0.8,v.position.z]};return 'cam ok'}"
                   "catch(e){return 'ERR '+e.message}})()")
    print('  cam khachsau: %s' % d, flush=True)
    await rend(g)
    await g.shot('khachsau')
    await g.js("(()=>{GH.freeCam=null;return 1})()")
    # 4+5. trả khách + màn hình tiền — tới điểm giao, chờ complete, chụp toast
    b = await T(g, "(()=>{const o=GH.gig.state.order;return o.ptB})()")
    await T(g, "(()=>{__T.tp({x:%s,z:%s});return 1})()" % (b['x'], b['z'] - 6))
    await g.js("(()=>{let n=0;while(n<1200&&GH.gig.state.phase!=='idle'){window.__step(1/60);n++;}return 1})()")
    await g.js("(()=>{__T.steps(10);return 1})()")
    await rend(g)
    await g.shot('trakhach')
    tt = await T(g, "window.__T.toasts().slice(-1)[0]||''")
    ck('S4 toast Đơn xong có tiền', 'Đơn xong' in (tt or ''), tt)
    # chờ toast淡 đi để ảnh tiền không trùng khung với trakhach
    await g.js("(()=>{__T.steps(300);return 1})()")
    await rend(g)
    await g.shot('mantien')
    nfail = sum(1 for _, o in R if not o)
    print('== shots: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)