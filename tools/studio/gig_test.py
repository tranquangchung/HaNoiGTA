# VIEC code43 — Grap (gig.js) core flows: offer box, Y/N, expiry, complete (hang/ong),
# late, spill, cancel, out-of-fuel, police, minimap route + waving receiver shot.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/gig_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  // cô lập: vài điểm đơn Grap trùng vị trí tem Hà Nội (cả hai đều toạ độ cố định);
  // chạm tem +20.000₫ giữa chừng -> dịch tất cả tem ra xa, test chỉ kiểm tiền đơn.
  const col=(GH.addons||[]).find(a=>a&&a.id==='collect');
  if(col&&col.stamps)for(const st of col.stamps){st.x=99999;st.z=99999}
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    st(){const s=GH.gig.state;return JSON.parse(JSON.stringify(s))},
    money(){return GH.player.state.money},
    bubble(){const el=document.getElementById('grapBubble');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    offerVis(){const el=document.getElementById('grapOffer');return el?getComputedStyle(el).display:null},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    home(){const v=GH.startVehicle;GH.player.teleport(v.state.x,v.state.z,0);const vv=GH.player.state.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}this.steps(10)},
    mk(k,avoid){window.__mkErr=null;for(let i=0;i<5;i++){try{this.home();const r=GH.gig.debug.make(k,avoid);if(r===true)return true;if(r===false){window.__mkErr='makeOrder null@'+GH.gig.state.phase+' nxt'+Math.round((GH.gig.state.nextT||0)*10)/10;continue}}catch(e){window.__mkErr=String(e&&e.message||e)+'@'+GH.gig.state.phase}}return window.__mkErr||false},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    # try/catch trong trang: lỗi JS trả về {__err:...} thay vì làm vỡ cả kịch bản
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def mkoffer(g, kind):
    """tạo đơn và CHẮC chắc đang ở phase offer — sự kiện đường phố ngẫu nhiên
    (nhiệm vụ/hội thoại) có thể nuốt offer giữa mk và lần kiểm tra; thử lại."""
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
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would hold the story busy
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('G0 lên được xe máy', await mount(g))

    # ---- G1/G2: offer hiện, N bỏ đơn ----
    ok = await T(g, "GH.gig.debug.make('hang')")
    st = await T(g, "__T.st()")
    ck('G1 đơn giao hàng hiện ở góc (offer, hộp block)', ok and st['phase'] == 'offer' and await T(g, "__T.offerVis()") == 'block', st and st['phase'])
    await g.js("PILOT.tap('KeyN')")
    st = await T(g, "__T.st()")
    rj = await T(g, "GH.gig.stats()")
    ck('G2 phím N bỏ đơn -> idle, đếm rejected', st['phase'] == 'idle' and rj['rejected'] == 1, (st['phase'], rj['rejected']))

    # ---- G3: hết 12 s không bấm -> đơn bay mất ----
    await T(g, "(()=>{__T.home();return GH.gig.debug.make('ong')})()")
    await g.js("(()=>{__T.steps(800);return 1})()")   # 13.3 s
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    ex = await T(g, "GH.gig.stats()")
    # VIEC code43 r2 #5: wording đổi thành "Chậm tay, đơn sang tài xế khác rồi."
    ck('G3 quá 12 s -> đơn bay mất + toast mới', st['phase'] == 'idle' and ex['expired'] == 1 and any('tài xế khác' in t for t in tt), (st['phase'], ex['expired'], tt))

    # ---- G4: hoàn thành đơn giao hàng: đón -> crate trên xe -> giao, người nhận vẫy ----
    # lưu ý: m0 phải lấy SÁT phút teleport cuối — điểm đón/giao của gig trùng vài
    # vị trí tem Hà Nội (collect.js), chạm tem +20.000₫ giữa chừng làm lệch số dư.
    await T(g, "GH.gig.debug.make('hang')")
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "__T.st()")
    pay = st['order']['pay']
    ck('G4a Y nhận đơn -> toPickup, có người gửi', st['phase'] == 'toPickup' and st['order']['spotA'], st['phase'])
    await T(g, "__T.tp(__T.st().order.ptA)")
    st = await T(g, "__T.st()")
    ck('G4b tới điểm đón -> hàng lên giá xe (crate)', st['phase'] == 'toDrop' and st['order']['crate'], (st['phase'], st['order']['crate']))
    bb = await T(g, "__T.bubble()")
    ck('G4c câu người gửi (F, nguyên văn)', bb and any(x in bb.lower() for x in ['cầm cẩn thận', 'giục năm lần', 'gà này']), bb)
    # đứng cách đích 10 m để chụp người nhận vẫy chào (chưa tới nơi = chưa complete)
    await g.js("(()=>{const o=__T.st().order;__T.tp({x:o.ptB.x+10,z:o.ptB.z});__T.steps(20);return 1})()")
    await g.shot('gig_drop_receiver')
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(60);return 1})()")
    st = await T(g, "__T.st()")
    m1 = await T(g, "__T.money()")
    r1 = await T(g, "GH.gig.stats()")
    ck('G4d giao đủ -> idle, tiền += tiền đơn (+tip)', st['phase'] == 'idle' and m1 - m0 >= pay and m1 - m0 <= pay + 20000 and r1['done'] == 1, (st['phase'], m1 - m0, pay, r1['done']))
    ck('G4e rating 5 sao, 1/20 đơn', (r1['ratings'] or [0])[-1] == 5 and len(r1['ratings']) == 1, r1['ratings'])
    bb = await T(g, "__T.bubble()")
    ck('G4f câu người nhận khi giao (F)', bb and any(x in bb for x in ['còn nóng', 'hết đói', 'Đủ cả']), bb)

    # ---- G5: trễ hạn -30% ----
    ck('G5a0 tạo đơn ong', await mkoffer(g, 'ong'))
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "__T.st()")
    await T(g, "GH.gig.debug.forceLate()")
    await T(g, "__T.tp(__T.st().order.ptA)")
    await g.js("(()=>{__T.steps(180);return 1})()")   # cho khách leo xe
    st = await T(g, "__T.st()")
    ck('G5a khách lên xe (pax seat) -> toDrop', st['phase'] == 'toDrop' and st['order']['pax'] == 'seat', (st['phase'], st['order']['pax']))
    # complete() tính fare với giờ + mưa; exp phải dùng cùng đầu vào (gig.js:445)
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;"
                     "const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());"
                     "return GH.gig.fare('ong',o.lenD,{hours:h,raining:rn,late:true,mult:o.mult}).pay})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(60);return 1})()")
    m1 = await T(g, "__T.money()")
    r1 = await T(g, "GH.gig.stats()")
    ck('G5b trễ -> trả 70%, không tip, 3 sao', abs((m1 - m0) - exp) <= 1000 and (r1['ratings'] or [0])[-1] == 3, (m1 - m0, exp, r1['ratings'][-1:]))

    # ---- G6: đổ hàng -50% + câu F "Nước dùng" ----
    ck('G6a0 tạo đơn hang', await mkoffer(g, 'hang'))
    await g.js("PILOT.tap('KeyY')")
    await T(g, "GH.gig.debug.forceSpill()")
    await T(g, "__T.tp(__T.st().order.ptA)")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;"
                     "const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());"
                     "return GH.gig.fare('hang',o.lenD,{hours:h,raining:rn,spilled:true,mult:o.mult}).pay})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    st = await T(g, "__T.st()")
    r1 = await T(g, "GH.gig.stats()")
    ck('G6 đổ hàng -> nửa tiền, 2 sao', (r1['ratings'] or [0])[-1] == 2 and abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp, r1['ratings'][-1:]))

    # ---- G7: hủy giữa đơn: không tiền, nghỉ 20 s ----
    m0 = await T(g, "__T.money()")
    ck('G7a0 tạo đơn hang', await mkoffer(g, 'hang'))
    await g.js("PILOT.tap('KeyY')")
    await g.js("PILOT.tap('KeyN')")
    s1 = await T(g, "__T.st()"); ck('G7a bấm N một lần chưa mất đơn', s1['phase'] in ('toPickup', 'toDrop'), s1['phase'])
    await g.js("PILOT.tap('KeyN')")
    st = await T(g, "__T.st()")
    r1 = await T(g, "GH.gig.stats()")
    tt = await T(g, "__T.toasts()")
    ck('G7 N giữa đơn -> hủy, không tiền, nghỉ 20 s', st['phase'] == 'idle' and st['cool'] > 15 and m1 == m0 and any('hủy' in t for t in tt), (st['phase'], st['cool'], tt))

    # ---- G8: hết xăng giữa đơn: đơn vẫn chờ, hủy được ----
    # điểm đón có thể rơi ngay gần xe xuất phát → đơn xong ngay; tạo lại nếu gần
    for _ in range(6):
        await T(g, "(()=>{__T.mk('hang');return 1})()")
        await g.js("PILOT.tap('KeyY')")
        far = await T(g, "(()=>{const o=GH.gig.state.order,p=GH.player.state;return !o||Math.hypot(p.x-o.ptA.x,p.z-o.ptA.z)>40})()")
        if far: break
        await g.js("GH.gig.cancel()")
    await T(g, "(()=>{const v=GH.player.state.vehicle;const F=GH.addons.find(a=>a.id==='fuel');F.setFuel(v,0);__T.steps(300);return 1})()")
    st = await T(g, "__T.st()")
    ck('G8 hết xăng -> đơn không tự hủy, vẫn chờ', st['phase'] in ('toPickup', 'toDrop'), st['phase'])
    await g.js("PILOT.tap('KeyN')")
    await g.js("PILOT.tap('KeyN')")
    st = await T(g, "__T.st()")
    ck('G8b hết xăng vẫn hủy được bằng N', st['phase'] == 'idle', st['phase'])

    # ---- G9: đang bị truy nã -> đơn mới không hiện, đơn đang chờ bay mất ----
    diag0 = await T(g, "(()=>{const ok=__T.mk('hang');GH.police.addHeat(1.2,{steal:true,witnessed:true});const s0=GH.police.stars;__T.steps(30);return [ok,s0,GH.police.stars,GH.gig.state.phase]})()")
    ck('G9a 1-2 sao: hộp mời đơn vẫn còn', diag0 and 1 <= diag0[2] < 3 and diag0[3] == 'offer', diag0)
    diag3 = await T(g, "(()=>{GH.police.heatCap=100;GH.police.setHeat(3);__T.steps(30);return [GH.police.stars,GH.gig.state.phase,__T.toasts().slice(-4)]})()")
    ck('G9a2 3 sao bị rượt -> đơn chờ mất, có báo lý do', diag3 and diag3[0] >= 3 and diag3[1] == 'idle' and any('Công an đang đuổi' in t for t in diag3[2]), diag3)
    await T(g, "(()=>{GH.police.setHeat(1);__T.steps(5);return 1})()")
    diag = await T(g, "(()=>{GH.gig.reject();const ok=GH.gig.debug.offerNow();__T.steps(120);return [ok,GH.police.stars,GH.police.heatCap,GH.gig.state.phase]})()")
    ck('G9b đang bị rượt -> không pops đơn mới', diag and diag[3] == 'idle', diag)
    await T(g, "(()=>{GH.police.setHeat(0);return 1})()")

    # ---- G10: đói lả (fed = sàn 20) vẫn nhận + chạy đơn được (VIEC code43 r2 #3) ----
    # đặt cả health vì life.js kéo fed lên theo health (fed là trần no của bụng)
    ok10 = await mkoffer(g, 'hang')
    d10 = await T(g, "(()=>{GH.player.state.fed=20;GH.player.state.health=20;"
                     "GH.gig.accept();__T.steps(10);return [GH.player.state.fed,GH.gig.state.phase]})()")
    ck('G10 đói lả vẫn nhận đơn', ok10 and d10 and d10[0] <= 40 and d10[1] == 'toPickup', d10)
    await g.js("GH.gig.cancel()")

    # ---- G12: 1-2 sao vẫn chạy đơn; 3 sao khách hủy, nguyên văn "còi hú" ----
    await T(g, "(()=>{GH.police.setHeat(0);GH.police.addHeat(1.2,{steal:true,witnessed:true});return 1})()")
    ok12 = await mkoffer(g, 'hang')
    d12 = await T(g, "(()=>{GH.gig.accept();__T.steps(10);return [GH.police.stars,GH.gig.state.phase]})()")
    ck('G12a 1 sao vẫn chạy đơn', ok12 and d12 and d12[0] == 1 and d12[1] == 'toPickup', d12)
    d12b = await T(g, "(()=>{for(let i=0;i<3;i++)GH.police.addHeat(1.2,{steal:true,witnessed:true});"
                      "__T.steps(10);window.__tt=__T.toasts().join('|');"
                      "return [GH.police.stars,GH.gig.state.phase,window.__tt]})()")
    ck('G12b lên 3 sao -> khách hủy, toast còi hú', d12b and d12b[0] >= 3 and d12b[1] == 'idle' and 'còi hú' in d12b[2], d12b)
    await T(g, "(()=>{GH.police.setHeat(0);return 1})()")

    # ---- G11: gục giữa đơn -> đơn hủy, tỉnh ở bệnh viện (đường chết code48) ----
    c11 = await T(g, "GH.gig.stats().cancels")
    ok11 = await mkoffer(g, 'hang')
    d11 = await T(g, "(()=>{GH.gig.accept();GH.player.state.health=0;for(let i=0;i<420;i++)__step(1/60);"
                     "return [GH.gig.state.phase,GH.gig.stats().cancels>%d,!GH.player.state.dead]})()" % c11)
    ck('G11 chết giữa đơn -> đơn hủy, tỉnh lại (bệnh viện)', ok11 and d11 and d11[0] == 'idle' and d11[1] and d11[2], d11)

    nfail = sum(1 for _, o in R if not o)
    print('== gig: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gig: FAIL', flush=True)