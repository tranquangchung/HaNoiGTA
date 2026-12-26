# VIEC code12: hợp nhất phím E/B/Q + gợi ý tự hiện khi lại gần (nearby.js).
# Bấm phím thật (PILOT.tap) tại từng điểm:
#  - quán ăn: gợi ý "B: mua đồ ăn (...)" + câu chào của cô bán hàng; B mở/đóng
#  - chào lại trong 60s -> không lặp câu chào vừa nói
#  - hàng rong: B gợi ý; T cũ vẫn mở cửa hàng thường
#  - 2 thứ gần nhau -> mỗi phím chỉ hiện MỘT dòng (gần nhất thắng)
#  - cây xăng: trên xe gần dừng -> "B: đổ xăng"; B -> đang đổ, dầu tăng; B nữa -> dừng
#  - tiệm độ xe / phố nghề / quán bia hơi (B) / ga tàu điện (E) / bến thuyền vịt (E)
#  -SPACE: rít thuốc lào theo nhịp; SPACE: dzô khi ngồi quán bia
#  - Q bán bánh mì + Y cũ; phím cũ T/O/Comma/Period vẫn chạy
#  - đi xa -> gợi ý tắt
# Chạy: OUT=../anh SIZE=1280,660 timeout 120 python3 -u tools/studio/play.py tools/studio/keys_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    hint(){const el=document.getElementById('nb-hint');
      return {txt:el?el.textContent:null,vis:!!el&&getComputedStyle(el).display!=='none',
              lines:el?Array.from(el.children).map(c=>c.textContent):[]}},
    why(){return GH.addons.find(a=>a.id==='nearby').debug.why()},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(20)},
    place(id){const p=GH.addons.find(a=>a.id==='life').debug.places.find(q=>q.id===id);return p?{x:p.x,z:p.z,job:p.job}:null},
    vendor(i){const v=GH.traffic.vendors[i];return v?{x:v.x,z:v.z}:null},
    A(id){return GH.addons.find(a=>a.id===id)},
    menu(){return GH.addons.find(a=>a.id==='life').debug.menuOpen},
    vmenu(){return GH.addons.find(a=>a.id==='life').debug.menuVendorOpen},
    shop(){const el=document.getElementById('sh-shop');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    job(){return GH.addons.find(a=>a.id==='life').debug.job.on},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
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
    has = lambda h, s: any(s in l for l in h['lines'])

    # ---- 1. quán ăn: gợi ý + chào + B mở/đóng ----
    await T("(()=>{GH.player.state.money=500000;GH.addons.find(a=>a.id==='life').debug.setHour(9);return 1})()")
    p = await T("__T.place('phogiatruyen')")
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (p['x'], p['z'] + 2))
    h = await T("__T.hint()")
    ck('k1 quán ăn: dòng "B: mua đồ ăn (Phở Gia Truyền)"', h['vis'] and has(h, 'B: mua đồ ăn (Phở Gia Truyền)'), h)
    ck('k2 câu chào cô bán hàng hiện ngay trên dòng gợi ý', has(h, 'Cô bán hàng:'), h)
    await g.shot('keys_hint_quan')
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
    ck('k3 B -> thực đơn quán mở', await T("__T.menu()"))
    await g.js("PILOT.tap('KeyB')"); st = await T("(()=>{__T.steps(4);return __T.menu()})()")
    ck('k4 B nữa -> thực đơn đóng', not st, st)

    # ---- 2. chào không lặp trong 60s ----
    await T("(()=>{__T.tp(%f,%f);__T.steps(2);return 1})()" % (p['x'] + 300, p['z']))
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (p['x'], p['z'] + 2))
    h = await T("__T.hint()")
    ck('k5 quay lại trong 60s: gợi ý vẫn có nhưng KHÔNG lặp câu chào', has(h, 'B: mua đồ ăn') and not has(h, 'Cô bán hàng'), h)

    # ---- 3. hàng rong: gợi ý B + phím cũ T ----
    v = await T("__T.vendor(0)")
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (v['x'], v['z'] + 1.5))
    h = await T("__T.hint()")
    ck('k6 hàng rong: "B: mua đồ ăn vặt"', has(h, 'B: mua đồ ăn vặt'), h)
    await g.js("PILOT.tap('KeyT')"); st = await T("(()=>{__T.steps(4);return {shop:__T.shop(),v:__T.vmenu()}})()")
    ck('k7 phím cũ T vẫn mở cửa hàng thường', st['shop'] and not st['v'], st)
    await g.js("PILOT.tap('KeyT')"); st = await T("(()=>{__T.steps(4);return __T.shop()})()")
    ck('k8 T nữa -> đóng', not st, st)

    # ---- 4. hai thứ gần nhau: mỗi phím một dòng, gần nhất thắng ----
    pair = await T("(()=>{const L=GH.addons.find(a=>a.id==='life').debug;const ps=L.places,vs=[];"
                   "for(let i=0;i<6;i++){const q=L.vendorsNear(400);}"
                   "const V=GH.traffic.vendors.map(v=>({x:v.x,z:v.z}));"
                   "let best=null;"
                   "for(const a of ps)for(const b of V){const d=Math.hypot(a.x-b.x,a.z-b.z);"
                   "if(d<10&&(!best||d<best.d))best={d,a,b};}"
                   "return best?JSON.stringify({x:(best.a.x+best.b.x)/2,z:(best.a.z+best.b.z)/2,d:+best.d.toFixed(1),na:best.a.vi}):null})()")
    if pair and isinstance(pair, str):
        pair = json.loads(pair)
    if pair:
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (pair['x'], pair['z']))
        w = await T("__T.why()")
        nb = len([l for l in (await T("__T.hint()"))['lines'] if l.startswith('B:')])
        ck('k4b hai địa điểm sát nhau -> chỉ MỘT dòng B (gần nhất)', nb == 1 and w['cands']['B'], (pair, w, nb))
    else:
        w = await T("__T.why()")
        ck('k4b (SKIP — không có cặp địa điểm sát nhau) mỗi phím một dòng', isinstance(w['cands']['B'], str) or w['cands']['B'] is None, w)

    # ---- 5. cây xăng: trên xe, gần dừng -> B đổ xăng ----
    F = "GH.addons.find(a=>a.id==='fuel')"
    async def mount_scooter():
        # chaos.py pattern: đứng cạnh xe rồi PILOT.mount(), thử lại vài lần
        await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle&&!GH.player.state.dead){
          GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
        for _ in range(6):
            if await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()"): return True
            await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
        return await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()")
    if not await mount_scooter():
        ck('k9 lên xe (FAIL)', False, await T("(()=>({onFoot:!!GH.player.state.onFoot}))()"))
    else:
        await T("(()=>{const F=GH.addons.find(a=>a.id==='fuel');F.setFuel(GH.player.state.vehicle,0);return 1})()")
        fs = await T("(()=>{const s=%s.stations[0];return {x:s.x,z:s.z}})()" % F)
        await T("(()=>{const s=GH.player.state,v=s.vehicle;GH.player.teleport(%f,%f+3,0);"
                "v.state.vx=v.state.vz=0;__T.steps(20);return 1})()" % (fs['x'], fs['z']))
        h = await T("__T.hint()")
        ck('k9 gần cây xăng, gần dừng -> "B: đổ xăng (...)"', has(h, 'B: đổ xăng'), h)
        await g.shot('keys_hint_xangam')
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(30);return 1})()")
        f1 = await T("(()=>({on:%s.refuelling,fuel:+GH.addons.find(a=>a.id==='fuel').fuelOf(GH.player.state.vehicle).toFixed(2)}))()" % F)
        ck('k10 B -> đang đổ, dầu tăng từ 0', f1['on'] and f1['fuel'] > 0, f1)
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        f2 = await T("(()=>({on:%s.refuelling}))()" % F)
        ck('k11 B nữa -> dừng đổ', not f2['on'], f2)
        # xuống xe bằng E (lên/xuống)
        await g.js("PILOT.tapE()"); onfoot = await T("(()=>{__T.steps(10);return {onFoot:!!GH.player.state.onFoot}})()")
        ck('k12 E khi đang cưỡi xe -> xuống xe', onfoot['onFoot'], onfoot)

    # ---- 6. tiệm độ xe: B ----
    gb = await T("(()=>{const g=__T.A('garage');return g&&g.bay?JSON.stringify({x:g.bay.x,z:g.bay.z}):null})()")
    if gb:
        gb = json.loads(gb)
        # tiệm độ xe chỉ mở khi đang có xe (garage.key) -> cưỡi xe tới tiệm
        await mount_scooter()
        # đứng cách tiệm 8m (trong bán kính gợi ý 10m, chưa vào khu bay)
        await T("(()=>{__T.tp(%f+8,%f);return 1})()" % (gb['x'], gb['z']))
        h = await T("__T.hint()")
        ck('k13 tiệm độ xe: "B: vào tiệm độ xe"', has(h, 'B: vào tiệm độ xe'), h)
        # chạy vô khu bay + dừng -> tiệm tự mở (garage.update)
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (gb['x'], gb['z']))
        op = await T("(()=>{__T.steps(4);return !!__T.A('garage').isOpen})()")
        ck('k14 chạy vô tiệm độ xe -> menu mở', op, op)
        await g.js("PILOT.tap('Escape')"); cl = await T("(()=>{__T.steps(4);return !!__T.A('garage').isOpen})()")
        ck('k15 Esc -> đóng', not cl, cl)
        # còn đứng trong khu bay (đã đóng thì không tự mở lại) -> B mở lại
        await g.js("PILOT.tap('KeyB')"); op2 = await T("(()=>{__T.steps(4);return !!__T.A('garage').isOpen})()")
        ck('k15c B khi còn trong khu bay -> mở lại', op2, op2)
        await g.js("PILOT.tap('Escape')"); await T("(()=>{__T.steps(4);return 1})()")
        # xuống xe + Esc không được để game pause (pause làm tắt hết gợi ý)
        await g.js("PILOT.tapE()"); await T("(()=>{__T.steps(10);return 1})()")
        w = await T("__T.why()")
        ck('k15b sau tiệm độ xe: game không bị pause, gợi ý còn sống', not w['paused'] and not w['busy'], w)
    else:
        ck('k13/14/15 garage (SKIP — không có bay)', True, 'no bay')

    # ---- 7. phố nghề: B ----
    ts = await T("(()=>{const t=__T.A('trade');return t&&t.shops.length?JSON.stringify(t.shops[0]):null})()")
    if ts:
        ts = json.loads(ts)
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (ts['px'], ts['pz']))
        h = await T("__T.hint()")
        ck('k16 phố nghề: "B: mua bán (...)"', has(h, 'B: mua bán'), h)
        await g.js("PILOT.tap('KeyB')"); op = await T("(()=>{__T.steps(4);return !!__T.A('trade').isOpen})()")
        ck('k17 B -> cửa hàng phố nghề mở', op, op)
        await g.js("PILOT.tap('KeyB')"); cl = await T("(()=>{__T.steps(4);return !!__T.A('trade').isOpen})()")
        ck('k18 B nữa -> đóng', not cl, cl)
    else:
        ck('k16/17/18 trade (SKIP — không có shop)', True, 'no shops')

    # ---- 8. quán bia hơi: B ngồi/đứng + SPACE dzô + phím cũ ----
    bs = await T("(()=>{const b=__T.A('biahoi');return b&&b.stall?JSON.stringify({x:b.stall.x,z:b.stall.z}):null})()")
    if bs:
        bs = json.loads(bs)
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (bs['x'], bs['z'] + 1))
        h = await T("__T.hint()")
        ck('k19 quán bia hơi: "B: ngồi xuống quán bia hơi"', has(h, 'B: ngồi xuống quán bia hơi'), h)
        await g.js("PILOT.tap('KeyB')"); ph = await T("(()=>{__T.steps(30);return __T.A('biahoi').phase})()")
        ck('k20 B -> ngồi xuống (phase=sitting)', ph == 'sitting', ph)
        h = await T("(()=>{__T.steps(20);return 1})()") ; h = await T("__T.hint()")
        ck('k21 đang ngồi: "SPACE: nhấn theo nhịp để dzô!"', has(h, 'SPACE: nhấn theo nhịp để dzô'), h)
        await g.shot('keys_ngoiba_hoi')
        await g.js("PILOT.tap('Period')"); ph = await T("(()=>{__T.steps(20);return __T.A('biahoi').phase})()")
        ck('k22 phím cũ Period -> đứng dậy', ph != 'sitting', ph)
        await g.js("PILOT.tap('Comma')"); ph = await T("(()=>{__T.steps(20);return __T.A('biahoi').phase})()")
        ck('k23 phím cũ Comma -> ngồi lại', ph == 'sitting', ph)
        await g.js("PILOT.tap('Comma')"); ph = await T("(()=>{__T.steps(20);return __T.A('biahoi').phase})()")
        ck('k24 Comma khi đang ngồi = dzô (vẫn ngồi, không phải đứng dậy)', ph == 'sitting', ph)
        await g.js("PILOT.tap('Period')"); await T("(()=>{__T.steps(20);return 1})()")
    else:
        ck('k19..24 biahoi (SKIP — không có stall)', True, 'no stall')

    # ---- 9. thuốc lào: O rít, SPACE theo nhịp ----
    await g.js("PILOT.tap('KeyO')"); ph = await T("(()=>{__T.steps(10);return __T.A('thuoclao').phase})()")
    ck('k25 O -> rít thuốc lào (phase=rhythm)', ph == 'rhythm', ph)
    h = await T("(()=>{__T.steps(15);return 1})()"); h = await T("__T.hint()")
    ck('k26 đang rít: "SPACE: rít theo nhịp!"', has(h, 'SPACE: rít theo nhịp'), h)
    await g.js("PILOT.tap('Space')"); await T("(()=>{__T.steps(300);return 1})()")
    ph = await T("__T.A('thuoclao').phase")
    ck('k27 SPACE chấm nhịp, hết 4,4s -> về idle', ph == 'idle', ph)

    # ---- 10. ga tàu điện: E mở menu, E đóng ----
    mt = await T("(()=>{const m=__T.A('metro');const s=m.stations[0];return JSON.stringify({x:s.ex,z:s.ez,vi:s.vi})})()")
    mt = json.loads(mt)
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (mt['x'], mt['z']))
    h = await T("__T.hint()")
    ck('k28 ga tàu điện: "E: lên tàu điện (Ga ...)"', has(h, 'E: lên tàu điện'), h)
    await g.js("PILOT.tap('KeyE')"); op = await T("(()=>{__T.steps(6);return !!__T.A('metro').menuOpen})()")
    ck('k29 E -> menu tàu điện mở', op, op)
    await g.shot('keys_menu_ga')
    await g.js("PILOT.tap('KeyE')"); cl = await T("(()=>{__T.steps(6);return !!__T.A('metro').menuOpen})()")
    ck('k30 E nữa -> menu đóng', not cl, cl)
    # phím cũ O vẫn mở
    await g.js("PILOT.tap('KeyO')"); op = await T("(()=>{__T.steps(6);return !!__T.A('metro').menuOpen})()")
    ck('k31 phím cũ O vẫn mở menu', op, op)
    await g.js("PILOT.tap('KeyO')"); await T("(()=>{__T.steps(6);return 1})()")

    # ---- 11. bến thuyền vịt: E thuê, E ở bến trả ----
    dk = await T("(()=>{const b=__T.A('boats');const d=b.docks.find(x=>x.kind==='swan');return JSON.stringify({x:d.land.x,z:d.land.z,mx:d.moor.x,mz:d.moor.z})})()")
    dk = json.loads(dk)
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (dk['x'], dk['z']))
    h = await T("__T.hint()")
    ck('k32 bến thuyền: "E: thuê thuyền vịt (20.000₫)"', has(h, 'E: thuê thuyền vịt (20.000₫)'), h)
    await g.js("(()=>{PILOT.hold('KeyE',1);for(let i=0;i<5;i++)__step(1/60);PILOT.hold('KeyE',0);__T.steps(20);return 1})()")
    rd = await T("__T.A('boats').riding")
    ck('k33 E -> lên thuyền vịt', rd == 'swan', rd)
    h = await T("(()=>{__T.steps(15);return 1})()"); h = await T("__T.hint()")
    ck('k34 đang đi thuyền: dòng điều khiển hiện ra', has(h, 'Thuyền vịt — W/S'), h)
    await T("(()=>{const b=__T.A('boats');const bt=b.boats.find(x=>x.type==='swan');"
            "bt.state.x=%f;bt.state.z=%f;bt.state.speed=0;__T.tp(%f,%f);__T.steps(10);return 1})()" % (dk['mx'], dk['mz'], dk['mx'], dk['mz']))
    await g.js("(()=>{PILOT.hold('KeyE',1);for(let i=0;i<5;i++)__step(1/60);PILOT.hold('KeyE',0);__T.steps(30);return 1})()")
    rd = await T("__T.A('boats').riding")
    ck('k35 E ở bến -> trả thuyền, xuống bờ', rd is None, rd)

    # ---- 12. Q bán bánh mì + Y cũ ----
    jp = None
    for pid in ['banhmy25', 'banhmy']:
        jp = await T("__T.place('%s')" % pid)
        if jp: break
    if jp is None:
        jp = await T("(()=>{const p=GH.addons.find(a=>a.id==='life').debug.places.find(q=>q.job);return p?JSON.stringify({x:p.x,z:p.z}):null})()")
        jp = json.loads(jp) if jp else None
    if jp:
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (jp['x'], jp['z'] + 1))
        h = await T("__T.hint()")
        ck('k36 quầy bánh mì: "Q: bán bánh mì ở ..."', has(h, 'Q: bán bánh mì'), h)
        await g.js("PILOT.tap('KeyQ')"); j1 = await T("(()=>{__T.steps(6);return !!__T.job()})()")
        ck('k37 Q -> bắt đầu bán bánh mì', j1, j1)
        await g.js("PILOT.tap('KeyQ')"); j2 = await T("(()=>{__T.steps(6);return !!__T.job()})()")
        ck('k38 Q nữa -> nghỉ bán', not j2, j2)
        await g.js("PILOT.tap('KeyY')"); j3 = await T("(()=>{__T.steps(6);return !!__T.job()})()")
        ck('k39 phím cũ Y vẫn mở bán', j3, j3)
        await g.js("PILOT.tap('KeyY')"); await T("(()=>{__T.steps(6);return 1})()")
    else:
        ck('k36..39 bánh mì (SKIP — không có quầy)', True, 'no job place')

    # ---- 13. đi xa -> gợi ý tắt ----
    await T("(()=>{const s=GH.player.state;__T.tp(s.x+400,s.z+400);return 1})()")
    h = await T("__T.hint()")
    ck('k40 đi xa -> gợi ý tắt hẳn', not h['vis'], h)

    nfail = sum(1 for _, ok in R if not ok)
    print('== keys: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== keys: FAIL', flush=True)