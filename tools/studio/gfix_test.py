# Hotfix verify (3 bug reports): phone traps movement, gig "nhấn Y rồi không biết
# cách giao hàng", crate xấu trên xe. Checks:
#   P: phone opens, hint bar, WASD AND arrows close phone and keep walking
#   G: Y -> toast + #grapTrack tracker; pickup/drop toasts; insulated box on rack
#      (screenshot); complete; ong flow (board toast, ĐANG CHỞ KHÁCH, track hides)
# Chạy: OUT=<dir> timeout 240 python3 -u tools/studio/play.py tools/studio/gfix_test.py
import sys, os, asyncio, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  const col=(GH.addons||[]).find(a=>a&&a.id==='collect');
  if(col&&col.stamps)for(const st of col.stamps){st.x=99999;st.z=99999}
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    st(){const s=GH.gig.state;return JSON.parse(JSON.stringify(s))},
    money(){return GH.player.state.money},
    pos(){const s=GH.player.state;return {x:s.x,z:s.z}},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    home(){const v=GH.startVehicle;GH.player.teleport(v.state.x,v.state.z,0);const vv=GH.player.state.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}this.steps(10)},
    mk(k,avoid){window.__mkErr=null;for(let i=0;i<5;i++){try{this.home();const r=GH.gig.debug.make(k,avoid);if(r===true)return true;if(r===false){window.__mkErr='makeOrder null@'+GH.gig.state.phase+' nxt'+Math.round((GH.gig.state.nextT||0)*10)/10;continue}}catch(e){window.__mkErr=String(e&&e.message||e)+'@'+GH.gig.state.phase}}return window.__mkErr||false},
    // DOM probes
    phoneVis(){const el=document.getElementById('ph-root');return el?getComputedStyle(el).display:'none'},
    keysHint(){const el=document.querySelector('#ph-root .ph-keys');return el?el.textContent:null},
    trackVis(){const el=document.getElementById('grapTrack');return el?getComputedStyle(el).display:'none'},
    trackTxt(){const el=document.getElementById('grapTrack');return el?el.textContent:''},
    sync(){PILOT.frames(0.1)},   // addon frame(dt) -> gig syncTrack()
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def camshot(g, name, n=14):
    """fresh frames with real-time dt so camera settles behind the rider, then capture"""
    for _ in range(n):
        await g.js('window.__render()')
        await asyncio.sleep(0.05)
    await g.shot(name)

async def mkoffer(g, kind):
    for _ in range(4):
        if not await T(g, "__T.mk('%s')" % kind):
            continue
        if await T(g, "__T.st().phase") == 'offer':
            return True
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    return False

async def mount(g):
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__T.steps(10);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): return True
        await g.js("PILOT.mount();(()=>{__T.steps(30);return 1})()")
    return await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);PILOT.relAll();return 1})()")

    # ================= P: phone không nhốt chuyển động =================
    # P0 baseline: đi bộ được khi không mở phone
    p0 = await T(g, "__T.pos()")
    await g.js("(()=>{PILOT.hold('ArrowUp',1);__T.steps(45);PILOT.hold('ArrowUp',0);return 1})()")
    p1 = await T(g, "__T.pos()")
    d0 = math.hypot(p1['x'] - p0['x'], p1['z'] - p0['z'])
    ck('P0 không mở phone: W đi bộ được', d0 > 0.5, (p0, p1, round(d0, 2)))

    # P1: mở phone -> hint bar hiện
    await g.js("(()=>{PILOT.tap('KeyI');__T.steps(4);return 1})()")
    vis = await T(g, "__T.phoneVis()")
    hint = await T(g, "__T.keysHint()")
    ck('P1 I mở phone, thanh gợi ý phím hiện', vis != 'none' and hint and 'mũi tên đi' in hint, (vis, hint))
    await camshot(g, 'gfix_phone')

    # P2: mũi tên = nút di chuyển -> đóng phone ngay và bước tiếp tục
    p0 = await T(g, "__T.pos()")
    await g.js("(()=>{PILOT.hold('ArrowUp',1);__T.steps(45);PILOT.hold('ArrowUp',0);return 1})()")
    vis2 = await T(g, "__T.phoneVis()")
    p1 = await T(g, "__T.pos()")
    d0 = math.hypot(p1['x'] - p0['x'], p1['z'] - p0['z'])
    ck('P2a nhấn mũi tên -> phone đóng ngay', vis2 == 'none', vis2)
    ck('P2b nhấn mũi tên vẫn đi được', d0 > 0.5, (p0, p1, round(d0, 2)))
    await g.js("(()=>{PILOT.tap('KeyI');__T.steps(4);return 1})()")   # mở lại phone cho P3

    # P3: WASD đóng phone VÀ tiếp tục đi (bug chính: mở phone là cứng)
    p2 = await T(g, "__T.pos()")
    await g.js("(()=>{PILOT.hold('ArrowUp',1);return 1})()")           # keydown đầu tiên
    vis3 = await T(g, "__T.phoneVis()")                              # đã đóng chưa?
    await g.js("(()=>{__T.steps(45);PILOT.hold('ArrowUp',0);return 1})()")
    p3 = await T(g, "__T.pos()")
    d1 = math.hypot(p3['x'] - p2['x'], p3['z'] - p2['z'])
    ck('P3a W đang mở phone -> phone đóng ngay', vis3 == 'none', vis3)
    ck('P3b cùng lần nhấn W vẫn đi được', d1 > 0.5, (p2, p3, round(d1, 2)))
    await g.js("(()=>{PILOT.tap('KeyI');__T.steps(4);PILOT.tap('ArrowUp');__T.steps(10);return 1})()")  # mở lại rồi đóng cho sạch

    # ================= G: đơn hàng — biết đường mà giao =================
    ck('G0 lên được xe', await mount(g))

    # G1: Y nhận đơn hang -> toast CỜ XANH + tracker #grapTrack
    ck('G1a0 tạo đơn hang', await mkoffer(g, 'hang'))
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    ck('G1a Y -> toPickup', st['phase'] == 'toPickup', st['phase'])
    ck('G1b toast nhận đơn nói rõ CỜ XANH', any('Nhận đơn' in t and 'CỜ XANH' in t for t in tt), tt)
    await T(g, "__T.sync()")
    tv = await T(g, "__T.trackVis()")
    txt = await T(g, "__T.trackTxt()")
    ck('G1c tracker hiện: ĐANG TỚI LẤY HÀNG + Cờ xanh + khoảng cách',
       tv != 'none' and 'ĐANG TỚI LẤY HÀNG' in txt and 'Cờ xanh' in txt and ('còn' in txt), (tv, txt))
    await g.shot('gfix_track_pickup')

    # G2: tới điểm đón -> toast CỜ VÀNG + tracker ĐANG CHỞ HÀNG + crate
    await T(g, "__T.tp(__T.st().order.ptA)")
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    ck('G2a tới điểm đón -> toDrop + crate trên xe', st['phase'] == 'toDrop' and st['order'].get('crate'), (st['phase'], st['order'].get('crate')))
    ck('G2b toast lấy hàng nói rõ CỜ VÀNG', any('Đã lấy hàng' in t and 'CỜ VÀNG' in t for t in tt), tt)
    await T(g, "__T.sync()")
    txt = await T(g, "__T.trackTxt()")
    ck('G2c tracker: ĐANG CHỞ HÀNG + Cờ vàng', 'ĐANG CHỞ HÀNG' in txt and 'Cờ vàng' in txt, txt)

    # G3: chụp hộp hàng trên giá xe (đứng cách đích 10 m — chưa complete)
    await g.js("(()=>{const o=__T.st().order;__T.tp({x:o.ptB.x+10,z:o.ptB.z});__T.steps(20);return 1})()")
    await camshot(g, 'gfix_crate')

    # G4: giao xong -> tiền + crate biến mất + tracker ẩn
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(60);return 1})()")
    st = await T(g, "__T.st()")
    m1 = await T(g, "__T.money()")
    ck('G4a giao đủ -> idle, có tiền', st['phase'] == 'idle' and m1 > m0, (st['phase'], m0, m1))
    ck('G4b crate đã gỡ khỏi xe', not (st['order'] or {}).get('crate'), st['order'])
    await T(g, "__T.sync()")
    tv = await T(g, "__T.trackVis()")
    ck('G4c xong đơn -> tracker ẩn', tv == 'none', tv)

    # G5: đơn ong — đón khách, chở khách, tracker tắt khi xong
    ck('G5a0 tạo đơn ong', await mkoffer(g, 'ong'))
    await g.js("PILOT.tap('KeyY')")
    tt = await T(g, "__T.toasts()")
    ck('G5a toast đơn ong nói CỜ XANH đón khách', any('đón khách' in t and 'CỜ XANH' in t for t in tt), tt)
    await T(g, "__T.sync()")
    txt = await T(g, "__T.trackTxt()")
    ck('G5b tracker: ĐANG TỚI ĐÓN KHÁCH', 'ĐANG TỚI ĐÓN KHÁCH' in txt, txt)
    await T(g, "__T.tp(__T.st().order.ptA)")
    await g.js("(()=>{__T.steps(240);return 1})()")   # cho khách leo xe
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    ck('G5c khách lên xe -> toDrop', st['phase'] == 'toDrop' and st['order'].get('pax') == 'seat', (st['phase'], st['order'].get('pax')))
    ck('G5d toast đón khách nói CỜ VÀNG', any('Đã đón khách' in t and 'CỜ VÀNG' in t for t in tt), tt)
    await T(g, "__T.sync()")
    txt = await T(g, "__T.trackTxt()")
    ck('G5e tracker: ĐANG CHỞ KHÁCH', 'ĐANG CHỞ KHÁCH' in txt, txt)
    await g.shot('gfix_track_ong')
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(60);return 1})()")
    st = await T(g, "__T.st()")
    m1 = await T(g, "__T.money()")
    await T(g, "__T.sync()")
    tv = await T(g, "__T.trackVis()")
    ck('G5f khách xuống -> idle, tiền vào, tracker ẩn', st['phase'] == 'idle' and m1 > m0 and tv == 'none', (st['phase'], m1 - m0, tv))

    nfail = sum(1 for _, o in R if not o)
    print('== gfix: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gfix: FAIL', flush=True)