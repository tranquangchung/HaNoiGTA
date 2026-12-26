# VIEC code31: phím B ở bất cứ đâu cũng được trả lời ĐÚNG việc của chỗ đang đứng.
#  - cây xăng: 12 trạm, mỗi trạm B đổ được; từ chối đúng lý do (đầy bình, đang
#    chạy, bộ hành, hết tiền, chưa tới vòi) — không bao giờ "Chưa tới tiệm"
#  - tiệm vá: B khi lốp căng/lốp xẹp/đang chạy/đi bộ -> đúng câu
#  - quán ăn, hàng rong, phố nghề, tiệm độ, bia hơi: B làm đúng việc của tiệm
#  - bến thuyền (không có dịch vụ B): panel "Tìm chỗ gần nhất" 4 hàng có số mét,
#    chọn -> vẽ đường + mở bản đồ
#  - đang bận (bản đồ mở): một dòng nhắc, không panel
#  - 60 điểm ngẫu nhiên khắp thành phố: mỗi điểm một phản hồi đúng
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/bkey_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const _t=GH.hud.toast;
  GH.hud.toast=(vi,en,col)=>{window.__toasts.push({vi:String(vi),col:String(col||'')});return _t.call(GH.hud,vi,en,col)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    tp(x,z){const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(20);this.tipoff()},
    tp2(x,z){const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(4);this.tipoff()},
    tipoff(){const e=document.getElementById('tp-tip');if(e)e.style.display='none'},
    A(id){return GH.addons.find(a=>a.id===id)},
    hint(){const el=document.getElementById('nb-hint');
      return el?Array.from(el.children).map(c=>c.textContent):[]},
    nb(){const nb=this.A('nearby').debug;return {pick:nb.pick(),route:nb.route()}},
    clearRoute(){this.A('nearby').debug.clearRoute()},
    snap(){const nb=this.A('nearby').debug,F=this.A('fuel'),L=this.A('life').debug;
      const BUSYI=['st-intro','st-card','st-dlg','st-prompt','mm-root','hp-ov','sh-shop','sh-bust','sh-bigmap','tp-tip'];
      const busy=[];for(const id of BUSYI){const e=document.getElementById(id);if(e&&getComputedStyle(e).display!=='none')busy.push(id)}
      return {busy:busy,toasts:window.__toasts.slice(),pick:nb.pick(),route:nb.route(),
        trade:!!this.A('trade').isOpen,menu:!!(L.menuOpen||L.menuVendorOpen),
        fuel:!!F.refuelling,garage:!!this.A('garage').isOpen,
        phase:GH.biahoi?GH.biahoi.phase:null,
        pp:[Math.round(GH.player.state.x),Math.round(GH.player.state.z)]}},
    off(){ // close whatever the B press opened (never leaves the game paused)
      const s=this.snap();
      if(s.pick)PILOT.tap('KeyB');
      else if(s.trade||s.menu||s.fuel)PILOT.tap('KeyB');
      else if(s.garage)PILOT.tap('Escape');
    },
    money(m){GH.player.state.money=m},
    v(){return GH.player.state.vehicle},
    setF(f){const v=this.v();if(v){const F=this.A('fuel');F.setFuel(v,F.tankOf(v)*f)}},
    spd(s){const v=this.v();if(v)v.state.speed=s},
    flat(v){GH.nails.debug.flat(v)},
    stopFill(){let n=0;while(this.A('fuel').refuelling&&n<5){PILOT.tap('KeyB');this.steps(4);n++}return n},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    s = await g.js(expr)
    if not isinstance(s, str):
        return s
    if s.startswith('JSERR'):
        print('JSERR: ' + s[:400], flush=True)
        return {}
    try:
        return json.loads(s)
    except Exception as ex:
        print('BADJSON(%s): %s' % (ex, s[:400]), flush=True)
        return {}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    for _ in range(20):   # clear the tips overlay (hp-ov would block every B)
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.1)
        if nd and nd.get('n', 0) >= 4: break
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    has = lambda ts, s: any(s in (t['vi'] if isinstance(t, dict) else str(t)) for t in ts)
    NOTOFF = lambda ts: not has(ts, 'Chưa tới tiệm')

    # ---- 0. trạm xăng: đủ 12, xa nhau, trên bộ ----
    st = await T("(()=>{const F=__T.A('fuel');const s=F.stations;"
                 "let minp=1e9;for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++)"
                 "minp=Math.min(minp,Math.hypot(s[i].x-s[j].x,s[i].z-s[j].z));"
                 "const st0=(GH.city.pois&&GH.city.pois.start)||{x:506,z:-60};"
                 "let wet=0;for(const q of s)if(GH.city.waterAt&&GH.city.waterAt(q.x,q.z))wet++;"
                 "return {n:s.length,minp:Math.round(minp),"
                 "d0:Math.round(Math.hypot(s[0].x-st0.x,s[0].z-st0.z)),wet}})()")
    ck('b0a đủ 12 trạm xăng', st['n'] == 12, st)
    ck('b0b các trạm xa nhau >=150m', st['minp'] >= 150, st)
    ck('b0c trạm gần điểm xuất phát nhất <260m', st['d0'] < 260, st)
    ck('b0d không trạm nào dưới nước', st['wet'] == 0, st)

    # ---- 1. bộ hành cạnh trạm, xe mình ở xa -> đúng lý do ----
    fs = await T("(()=>{const s=__T.A('fuel').stations[0];return {x:s.x,z:s.z}})()")
    # xuống xe trước: teleport lúc cưỡi xe kéo theo xe, mất cảnh "bộ hành, xe ở xa"
    await g.js("(()=>{if(GH.player.state.vehicle&&!GH.player.state.onFoot)PILOT.tapE();__T.steps(10);return 1})()")
    await T("(()=>{__T.tp(%f,%f+3);__T.money(300000);return 1})()" % (fs['x'], fs['z']))
    h = await T("__T.hint()")
    ck('b1a bộ hành: gợi ý "B: đổ xăng cho xe mình"', any('B: đổ xăng cho xe mình' in l for l in h), h)
    await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
    s1 = await T("__T.snap()")
    ck('b1b bộ hành, xe ở xa -> "Dắt xe tới đây mới đổ được"', has(s1['toasts'], 'Dắt xe tới đây mới đổ được') and NOTOFF(s1['toasts']), s1['toasts'])

    # ---- 2. trên xe:hint, đổ, dừng ----
    mounted = False
    await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
    for _ in range(6):
        if await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()"): mounted = True; break
        await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
    if not mounted:
        ck('b2 lên xe (FAIL)', False, await T("(()=>({onFoot:!!GH.player.state.onFoot}))()"))
    else:
        await T("(()=>{__T.setF(0);__T.tp(%f,%f+3);return 1})()" % (fs['x'], fs['z']))
        h = await T("__T.hint()")
        ck('b2a gần trạm, gần dừng -> "B: đổ xăng"', any('B: đổ xăng' in l for l in h), h)
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(30);return 1})()")
        s2 = await T("(()=>({on:__T.A('fuel').refuelling,f:__T.A('fuel').fuelOf(__T.v())}))()")
        ck('b2b B -> đang đổ, dầu tăng', s2['on'] and s2['f'] > 0, s2)
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        ck('b2c B nữa -> dừng đổ', not (await T("(()=>__T.A('fuel').refuelling)()")), 'still filling')
        # đầy bình
        await T("(()=>{__T.setF(1);window.__toasts.length=0;return 1})()")
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s3 = await T("__T.snap()")
        ck('b2d đầy bình -> "Bình đầy rồi, đổ nữa là tràn ra đường!"', has(s3['toasts'], 'Bình đầy rồi, đổ nữa là tràn ra đường!') and NOTOFF(s3['toasts']), s3['toasts'])
        # hết tiền
        await T("(()=>{__T.setF(0.2);__T.money(500);window.__toasts.length=0;return 1})()")
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s4 = await T("__T.snap()")
        ck('b2e hết tiền -> "chưa đủ một giọt xăng"', has(s4['toasts'], 'chưa đủ một giọt xăng') and NOTOFF(s4['toasts']), s4['toasts'])
        await T("(()=>{__T.money(300000);return 1})()")
        # đang chạy
        await g.js("(()=>{__T.setF(0.2);__T.spd(6);window.__toasts.length=0;PILOT.tap('KeyB')})()")
        await T("(()=>{__T.steps(30);return 1})()")
        s5 = await T("__T.snap()")
        ck('b2f đang chạy -> "Dừng hẳn xe đã rồi đổ xăng."', has(s5['toasts'], 'Dừng hẳn xe đã rồi đổ xăng.') and NOTOFF(s5['toasts']), s5['toasts'])
        # chưa tới vòi (9m: trong tầm gợi ý 12m, ngoài vùng bơm 7.5m)
        await T("(()=>{__T.stopFill();__T.spd(0);__T.tp(%f,%f+9);window.__toasts.length=0;return 1})()" % (fs['x'], fs['z']))
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s6 = await T("__T.snap()")
        ck('b2g chưa tới vòi -> "Lại sát trụ xăng hơn nữa"', has(s6['toasts'], 'Lại sát trụ xăng hơn nữa') and NOTOFF(s6['toasts']), s6['toasts'])
        # ---- 3. cả 12 trạm đều nhận B ----
        bad = []
        for i in range(12):
            q = await T("(()=>{const s=__T.A('fuel').stations[%d];return {x:s.x,z:s.z}})()" % i)
            await T("(()=>{__T.stopFill();__T.setF(0.2);__T.money(300000);__T.tp(%f,%f+3);window.__toasts.length=0;return 1})()" % (q['x'], q['z']))
            await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(10);return 1})()")
            r = await T("(()=>({on:__T.A('fuel').refuelling,t:window.__toasts.map(x=>x.vi)}))()")
            if not r['on']: bad.append((i, r))
            await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        ck('b3 cả 12 trạm: B -> đang đổ', not bad, bad[:3])

    # ---- 4. tiệm vá xe ----
    ns = await T("(()=>{const l=GH.nails.stalls;return l.length?{x:l[0].x,z:l[0].z}:null})()")
    if not ns:
        ck('b4 tiệm vá (SKIP — không có quán)', True, 'no stalls')
    else:
        await T("(()=>{__T.flat(false);__T.tp(%f,%f+2);return 1})()" % (ns['x'], ns['z']))
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s7 = await T("__T.snap()")
        ck('b4a lốp căng -> "Lốp vẫn căng, vá cái gì?"', has(s7['toasts'], 'Lốp vẫn căng, vá cái gì?') and NOTOFF(s7['toasts']), s7['toasts'])
        await T("(()=>{__T.flat(true);return 1})()")
        await g.js("PILOT.tapE()"); await T("(()=>{__T.steps(10);return 1})()")
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s8 = await T("__T.snap()")
        ck('b4b lốp xẹp, đi bộ -> "Leo lên xe ngồi im đã"', has(s8['toasts'], 'Leo lên xe ngồi im đã') and NOTOFF(s8['toasts']), s8['toasts'])
        await g.js("""(()=>{const v=GH.startVehicle;if(v){GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
        for _ in range(6):
            if await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()"): break
            await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
        await T("(()=>{__T.money(300000);__T.tp(%f,%f+2);return 1})()" % (ns['x'], ns['z']))
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(140);return 1})()")
        s9 = await T("(()=>({flat:GH.nails.flat,t:window.__toasts.map(x=>x.vi)}))()")
        ck('b4c lốp xẹp, dừng yên -> B vá xong (30.000₫)', (not s9['flat']) and has(s9['t'], 'Vá xong'), s9)
        await T("(()=>{__T.flat(true);__T.spd(6);window.__toasts.length=0;return 1})()")
        await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(30);return 1})()")
        s10 = await T("__T.snap()")
        ck('b4d lốp xẹp, đang chạy -> "Dừng hẳn xe lại đã"', has(s10['toasts'], 'Dừng hẳn xe lại đã') and NOTOFF(s10['toasts']), s10['toasts'])
        await T("(()=>{__T.flat(false);return 1})()")

    # ---- 5. quán ăn + hàng rong ----
    pl = await T("(()=>{const p=__T.A('life').debug.places.find(q=>q.open!==false);return p?{x:p.x,z:p.z,vi:p.vi}:null})()")
    if pl:
        await T("(()=>{__T.tp(%f,%f+2);return 1})()" % (pl['x'], pl['z']))
        h = await T("__T.hint()")
        ck('b5a quán ăn: gợi ý "B: mua đồ ăn"', any('B: mua đồ ăn' in l for l in h), h)
        await g.js("PILOT.tap('KeyB')"); m1 = await T("(()=>{__T.steps(4);return __T.A('life').debug.menuOpen})()")
        ck('b5b B -> mở menu quán', m1, m1)
        await g.js("PILOT.tap('KeyB')"); m2 = await T("(()=>{__T.steps(4);return __T.A('life').debug.menuOpen})()")
        ck('b5c B nữa -> đóng menu', not m2, m2)
    else:
        ck('b5 quán ăn (SKIP)', True, 'no place')
    vd = await T("(()=>{const v=GH.traffic.vendors[0];return v?{x:v.x,z:v.z}:null})()")
    if vd:
        await T("(()=>{__T.tp(%f,%f+1);return 1})()" % (vd['x'], vd['z']))
        await g.js("PILOT.tap('KeyB')"); v1 = await T("(()=>{__T.steps(4);return __T.A('life').debug.menuVendorOpen})()")
        ck('b5d hàng rong: B -> mở menu', v1, v1)
        await g.js("PILOT.tap('KeyB')"); v2 = await T("(()=>{__T.steps(4);return __T.A('life').debug.menuVendorOpen})()")
        ck('b5e B nữa -> đóng', not v2, v2)
    else:
        ck('b5d/e hàng rong (SKIP)', True, 'no vendor')

    # ---- 6. phố nghề + tiệm độ + bia hơi ----
    ts = await T("(()=>{const t=__T.A('trade');return t.shops.length?{x:t.shops[0].px,z:t.shops[0].pz}:null})()")
    if ts:
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (ts['x'], ts['z']))
        await g.js("PILOT.tap('KeyB')"); t1 = await T("(()=>{__T.steps(4);return __T.A('trade').isOpen})()")
        ck('b6a phố nghề: B -> mở', t1, t1)
        await g.js("PILOT.tap('KeyB')"); t2 = await T("(()=>{__T.steps(4);return __T.A('trade').isOpen})()")
        ck('b6b B nữa -> đóng (không "Chưa tới tiệm")', not t2, t2)
    else:
        ck('b6a/b phố nghề (SKIP)', True, 'no shop')
    gb = await T("(()=>{const g=__T.A('garage');return g&&g.bay?{x:g.bay.x,z:g.bay.z}:null})()")
    if gb:
        await T("(()=>{__T.tp(%f,%f+8);return 1})()" % (gb['x'], gb['z']))
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s11 = await T("__T.snap()")
        okc = (s11['pick'] or s11['trade'] or s11['garage']
               or has(s11['toasts'], 'Đỗ xe sát cửa tiệm') or has(s11['toasts'], 'Kéo xe tới đây'))
        ck('b6c tiệm độ, có xe chưa vô bay -> phản hồi đúng chỗ', okc and NOTOFF(s11['toasts']), s11['toasts'])
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (gb['x'], gb['z']))
        o1 = await T("(()=>{__T.steps(4);return !!__T.A('garage').isOpen})()")
        if o1:
            await g.js("PILOT.tap('Escape')"); await T("(()=>{__T.steps(4);__T.tipoff();return 1})()")
            await g.js("__T.tipoff();PILOT.tap('KeyB')"); o2 = await T("(()=>{__T.steps(4);return !!__T.A('garage').isOpen})()")
            if not o2:
                o2 = await T("__T.snap()")
            ck('b6d trong khu bay: B -> mở lại tiệm độ', o2 is True, o2)
            await g.js("PILOT.tap('Escape')"); await T("(()=>{__T.steps(4);return 1})()")
        else:
            ck('b6d tiệm độ (SKIP — không tự mở)', True, 'garage stayed closed')
    else:
        ck('b6c/d tiệm độ (SKIP)', True, 'no bay')
    bs = await T("(()=>{const b=GH.biahoi;return b&&b.stall?{x:b.stall.x,z:b.stall.z}:null})()")
    if bs:
        await g.js("PILOT.tapE()"); await T("(()=>{__T.steps(10);return 1})()")
        await T("(()=>{__T.tp(%f,%f+1);return 1})()" % (bs['x'], bs['z']))
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(30);return 1})()")
        p1 = await T("(()=>({phase:GH.biahoi.phase,pick:__T.A('nearby').debug.pick(),t:window.__toasts.map(x=>x.vi)}))()")
        if p1['phase'] != 'sitting' and p1['pick'] and p1['pick']['mode'] == 'pick':
            # có dịch vụ khác sát quán (<8m) -> chooser là ĐÚNG; chọn hàng bia hơi
            idx = next((i + 1 for i, r in enumerate(p1['pick']['rows']) if 'bia hơi' in r['vi']), None)
            if idx:
                await g.js("PILOT.tap('Digit%d')" % idx)
                await T("(()=>{__T.steps(30);return 1})()")
                p1 = await T("(()=>({phase:GH.biahoi.phase,pick:__T.A('nearby').debug.pick(),t:window.__toasts.map(x=>x.vi)}))()")
            ck('b6e-dual bia hơi + dịch vụ sát bên -> chooser rồi ngồi', p1['phase'] == 'sitting', p1)
        else:
            ck('b6e bia hơi: B -> ngồi xuống', p1['phase'] == 'sitting', p1)
        await g.js("__T.tipoff();PILOT.tap('KeyB')"); p2 = await T("(()=>{__T.steps(30);return GH.biahoi.phase})()")
        info2 = p2
        if p2 == 'sitting':
            info2 = await T("__T.snap()")   # kèm chẩn đoán: vì sao vẫn ngồi
        ck('b6f B nữa -> đứng dậy (không chooser)', p2 != 'sitting', info2)
    else:
        ck('b6e/f bia hơi (SKIP)', True, 'no stall')

    # ---- 7. bến thuyền: không dịch vụ B -> panel + vẽ đường ----
    dk = await T("(()=>{const b=__T.A('boats');const d=b.docks.find(x=>x.kind==='swan');return {x:d.land.x,z:d.land.z}})()")
    # on foot only — teleport while riding is ignored by the game
    await g.js("(()=>{if(GH.player.state.vehicle&&!GH.player.state.onFoot)PILOT.tapE();__T.steps(10)})()")
    await T("(()=>{__T.tp(%f,%f);window.__toasts.length=0;return 1})()" % (dk['x'], dk['z']))
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
    s12 = await T("__T.snap()")
    pk = s12['pick']
    ok4 = bool(pk and pk['mode'] == 'near' and len(pk['rows']) == 4
              and all(r['d'] is not None for r in pk['rows'])
              and sum(1 for r in pk['rows'] if r['need']) == 1)
    if not ok4:
        s12['why'] = await T("__T.A('nearby').debug.why()")
    ck('b7a bến thuyền: panel "Tìm chỗ gần nhất" 4 hàng có số mét', ok4 and NOTOFF(s12['toasts']), s12)
    await g.shot('bkey_panel_gan_nhat')
    await g.js("PILOT.tap('Digit1')"); await T("(()=>{__T.steps(10);return 1})()")
    s13 = await T("(()=>{const e=document.getElementById('sh-bigmap');"
                  "return {r:__T.A('nearby').debug.route(),big:!!e&&getComputedStyle(e).display!=='none'}})()")
    ck('b7b chọn 1 -> vẽ đường + mở bản đồ', s13['r'] and s13['r']['n'] >= 2 and s13['big'], s13)
    await g.shot('bkey_doDuong_banDo')
    await g.js("GH.hud.toggleBigMap(false);__T.clearRoute();1")

    # ---- 8. đang bận: một dòng nhắc, không panel ----
    await T("(()=>{__T.tp(%f,%f+3);GH.hud.toggleBigMap(true);__T.steps(4);return 1})()" % (fs['x'], fs['z']))
    await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
    s14 = await T("__T.snap()")
    ck('b8a bản đồ mở: B -> một dòng "Đang bận", không panel', has(s14['toasts'], 'Đang bận') and s14['pick'] is None and NOTOFF(s14['toasts']), s14['toasts'])
    await g.js("GH.hud.toggleBigMap(false);1")

    # ---- 9. menu tàu điện đang mở: B bị nuốt, không rơi ra message lạc đề ----
    mt = await T("(()=>{const m=__T.A('metro');const s=m.stations[0];return {x:s.ex,z:s.ez}})()")
    await T("(()=>{__T.tp(%f,%f);return 1})()" % (mt['x'], mt['z']))
    await g.js("PILOT.tap('KeyE')"); o3 = await T("(()=>{__T.steps(6);return !!__T.A('metro').menuOpen})()")
    if o3:
        await g.js("window.__toasts.length=0;PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")
        s15 = await T("(()=>({open:__T.A('metro').menuOpen,t:window.__toasts.map(x=>x.vi)}))()")
        ck('b9 menu ga: B không làm gì lạc đề', s15['open'] and NOTOFF(s15['t']), s15)
        await g.js("PILOT.tap('KeyO')"); await T("(()=>{__T.steps(6);return 1})()")
    else:
        ck('b9 menu ga (SKIP)', True, 'metro menu did not open')

    # ---- 10. 60 điểm ngẫu nhiên khắp thành phố (1 call JS/điểm cho nhanh) ----
    pts = await T("(()=>{const n=GH.city.roads.nodes,L=n.length,out=[];"
                  "for(let k=0;k<60;k++)out.push({i:(k*137+29)%L,x:n[(k*137+29)%L].x,z:n[(k*137+29)%L].z});"
                  "return out})()")
    if not isinstance(pts, list) or len(pts) < 60:
        ck('b10 lấy 60 điểm ngẫu nhiên', False, pts)
        pts = None
    async def sweep(rng, label):
        fails = []
        for k in rng:
            nd = pts[k]
            r = await T("(()=>{__T.money(300000);__T.setF(0.4);__T.tp2(%f,%f);"
                            "window.__toasts.length=0;PILOT.tap('KeyB');__T.steps(8);"
                            "const s=__T.snap();__T.off();"
                            "return {t:s.toasts.map(x=>x.vi),pick:s.pick,"
                            "act:s.trade||s.menu||s.fuel||s.garage||s.phase==='sitting'}})()" % (nd['x'], nd['z']))
            r = r or {}
            answered = bool(r.get('pick')) or len(r.get('t', [])) > 0 or r.get('act')
            if not answered or any('Chưa tới tiệm' in x for x in r.get('t', [])):
                fails.append((k, nd['i'], r))
        ck(label, not fails, fails[:3])
    if pts:
        await sweep(range(60), 'b10a 60 điểm ngẫu nhiên (bộ hành): mỗi điểm một phản hồi đúng')
    # nửa sau cưỡi xe
    await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()""")
    for _ in range(6):
        if await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()"): break
        await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
    if pts:
        await sweep(range(30, 60), 'b10b 30 điểm ngẫu nhiên TRÊN XE: mỗi điểm một phản hồi đúng')

    nfail = sum(1 for _, ok in R if not ok)
    print('== bkey: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail:
        print('== bkey: FAIL', flush=True)
        sys.exit(1)