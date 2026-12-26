# VIEC code21: tiền & dịch vụ — 2 lỗi logic đã sửa:
#  A. tiệm độ xe (garage.js): hết dịch vụ "Sửa xe & băng bó" trả 30k lại hồi
#     ĐẦY máu người — xe không có damage state, tiệm xe không được chữa người.
#     Kiểm: mở tiệm khi đang cưỡi xe -> không còn nút "Sửa xe", api.repair
#     không còn, máu/tiền không đổi.
#  B. điện thoại (phone.js sleep()): đang cưỡi xe vẫn ngủ được — trừ 20k,
#     nhảy về 07:00, full máu mà vẫn ngồi trên xe. Kiểm: đang trên xe ->
#     từ chối, không mất tiền, giờ không nhảy; bộ xuống -> ngủ bình thường
#     (−20k, 07:00, full máu); hết tiền -> từ chối.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/money21_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    A(id){return GH.addons.find(a=>a.id===id)},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(6)},
    stat(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),onFoot:!!s.onFoot,veh:!!s.vehicle,fed:+(s.fed||0).toFixed(2)}},
    ph(){const p=this.A('phone');const d=p.debug();return {last:d.lastResult,msg:d.msg,dayT:+GH.state.dayT.toFixed(4)}},
    garTxt(){const el=document.getElementById('gar-p');return el&&getComputedStyle(el.parentElement).display!=='none'?el.textContent:null},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    near(){const v=GH.startVehicle,s=GH.player.state;
      if(v&&!s.vehicle&&!s.dead){GH.player.teleport(v.state.x+1.2,v.state.z,0);this.steps(10)}},
    riding(){const s=GH.player.state;return !s.onFoot&&!!s.vehicle&&!s.dead},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def mount_scooter(g, T):
    # keys_test.py pattern: đứng cạnh xe rồi PILOT.mount(), thử lại vài lần
    await g.js("(()=>{__T.near();return 1})()")
    for _ in range(6):
        if await T("__T.riding()"): return True
        await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
    return await T("__T.riding()")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would pause the sim
    await g.js("PILOT.frames(2)")
    await g.js("(()=>{for(let i=0;i<10;i++)__step(1/60);return 1})()")
    for _ in range(40):
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.12)
        if nd and nd.get('n', 0) >= 4: break
    await asyncio.sleep(0.9)
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)

    # ---- A. tiệm độ xe: hết dịch vụ "sửa xe hồi máu" ----
    gb = await T("(()=>{const g=__T.A('garage');return g&&g.bay?JSON.stringify({x:g.bay.x,z:g.bay.z}):null})()")
    if not gb:
        ck('A0 có tiệm độ xe (FAIL)', False, 'no bay')
    else:
        gb = json.loads(gb)
        ok = await mount_scooter(g, T)
        ck('A1 lên được xe máy', ok, await T("__T.stat()"))
        if ok:
            await T("(()=>{const s=GH.player.state;s.money=500000;s.health=40;"
                    "const v=s.vehicle;v.state.vx=v.state.vz=0;return 1})()")
            await T("(()=>{__T.tp(%f,%f);return 1})()" % (gb['x'], gb['z']))
            op = await T("(()=>{__T.steps(8);return !!__T.A('garage').isOpen})()")
            ck('A2 cưỡi xe vào tiệm -> menu mở', op, op)
            txt = await T("__T.garTxt()")
            ck('A3 bảng tiệm KHÔNG còn nút "Sửa xe & băng bó"', txt and 'Sửa xe' not in txt and 'băng bó' not in txt, txt and txt[:300])
            ck('A3b cũng không còn nhóm "Dịch vụ"', txt and 'Dịch vụ' not in txt, txt and txt[:300])
            rep = await T("(()=>typeof __T.A('garage').repair==='undefined')()")
            ck('A4 api.repair đã bị gỡ', rep, rep)
            await g.shot('money21_garage')
            s0 = await T("__T.stat()")
            await T("(()=>{__T.steps(60);return 1})()")   # đứng yên 1 giây: không có gì tự hồi máu
            s1 = await T("__T.stat()")
            ck('A5 máu 40 giữ nguyên, tiền 500.000 giữ nguyên',
               abs(s1['hp'] - 40) < 0.01 and s1['money'] == 500000, (s0, s1))
            await g.js("PILOT.tap('Escape')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- B. điện thoại: ngủ khi đang cưỡi xe ----
    if not ok:
        ck('B* (SKIP — không lên được xe)', True, 'mount failed')
    else:
        st = await T("(()=>{const s=GH.player.state;GH.state.dayT=0.9;s.health=40;s.money=500000;"
                     "return {onFoot:!!s.onFoot,veh:!!s.vehicle}})()")
        ck('B1 vẫn đang cưỡi xe, giờ là 21:36->03:24 đêm (dayT=0.9)', (not st['onFoot']) and st['veh'], st)
        r = await T("(()=>{const p=__T.A('phone');p.act('sleep');const d=p.debug();"
                    "return {last:d.lastResult,dayT:+GH.state.dayT.toFixed(3)}})()")
        tt = await T("__T.toasts()")
        s = await T("__T.stat()")
        ck('B2 đang trên xe -> ngủ bị TỪ CHỐI, không mất 20k, giờ không nhảy',
           r['last'] and r['last']['ok'] is False and s['money'] == 500000 and abs(r['dayT'] - 0.9) < 1e-3,
           (r, s))
        ck('B3 lời nhắn "Đang ngồi trên xe thì không ngủ được!"',
           any('trên xe' in t and 'không ngủ' in t for t in tt), tt)
        await g.shot('money21_sleep_xe')
        # xuống xe rồi mới ngủ được
        await g.js("PILOT.tapE()"); await T("(()=>{__T.steps(10);return 1})()")
        foot = await T("(()=>{const s=GH.player.state;return {onFoot:!!s.onFoot}})()")
        ck('B4 bấm E -> xuống xe', foot['onFoot'], foot)
        # VIEC code48 #5: sleep only near a bed — stand at the nearest inn.
        # VIEC code51 #9: sleep HEALS now — well-fed (fed 80): HP -> 100, belly −25.
        await T("(()=>{const l=GH.addons.find(a=>a.id==='life');const b=l.debug.inns[0];"
                "GH.player.teleport(b.x,b.z,0);GH.player.state.fed=80;__T.steps(1);return 1})()")
        r = await T("(()=>{const p=__T.A('phone');p.act('sleep');const d=p.debug();"
                    "return {last:d.lastResult,dayT:+GH.state.dayT.toFixed(4)}})()")
        s = await T("__T.stat()")
        tt = await T("__T.toasts()")
        ck('B5 bộ xuống, đêm khuya, đủ tiền, no -> ngủ được: −20.000đ, 07:00, máu 40->100, bụng 80->55',
           r['last'] and r['last']['ok'] is True and s['money'] == 480000
           and abs(s['hp'] - 100) < 0.01 and abs(r['dayT'] - 1/24) < 1e-3
           and abs(s['fed'] - 55) < 0.5, (r, s))
        ck('B6 toast "Ngủ một giấc ngon — đã 07:00 sáng"',
           any('07:00' in t for t in tt), tt)
        await g.shot('money21_sleep_sang')
        # hết tiền -> từ chối, không âm ví
        r = await T("(()=>{const s=GH.player.state;GH.state.dayT=0.9;s.money=10000;s.health=30;"
                    "const p=__T.A('phone');p.act('sleep');const d=p.debug();"
                    "return {last:d.lastResult,money:s.money,hp:+s.health.toFixed(2)}})()")
        ck('B7 còn 10k < 20k tiền phòng -> từ chối, không trừ, không hồi máu, ví không âm',
           r['last'] and r['last']['ok'] is False and r['money'] == 10000 and abs(r['hp'] - 30) < 0.01, r)

    nfail = sum(1 for _, o in R if not o)
    print('== money21: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== money21: FAIL', flush=True)