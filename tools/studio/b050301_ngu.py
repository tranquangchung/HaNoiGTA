# BUG_050301: ngủ ở nhà Minh MIỄN PHÍ (ví 0đ ngủ được, nhà nghỉ vẫn từ chối,
# 50.000đ ở nhà không bị trừ), mục B "Ngủ đến sáng" ở nhà Minh, icon "Nhà Minh"
# trên bản đồ, và biển PHỞ BÒ không còn che tên nhà nghỉ An Bình.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/b050301_ngu.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T=[];
  const _t=GH.hud.toast;
  GH.hud.toast=(vi,en,col,opts)=>{window.__T.push(String(vi));return _t.call(GH.hud,vi,en,col,opts)};
  window.__R={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    tp(x,z,h){const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}
      GH.player.teleport(x,z,h==null?(GH.player.state.heading||0):h);this.steps(12);},
    A(id){return GH.addons.find(a=>a.id===id)},
    T(){const t=window.__T.slice();window.__T.length=0;return t},
    onFoot(){if(!GH.player.state.onFoot&&GH.player.state.vehicle)GH.player.detachVehicle();this.steps(10);},
    ph(){return this.A('phone')},
  };
  window.__eye=(px,pz,cx,cz)=>{GH.freeCam={p:[px,3.2,pz],l:[cx,3.0,cz]};
    if(window.__render)window.__render();GH.renderer.render(GH.scene,GH.camera);return 1};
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
    except Exception:
        print('BADJSON: %s' % s[:300], flush=True)
        return {}

SLEEPJS = """(X,Z,MONEY)=>{const s=GH.player.state;window.__R.onFoot();
 s.money=MONEY;window.__R.tp(X,Z,0);
 const ph=window.__R.ph(),m0=s.money;window.__T.length=0;
 ph.act('sleep');window.__R.steps(30);   // act() không trả về kết quả của sleep()
 const d=ph.debug();
 return JSON.stringify({m0,m:s.money,ok:(d.lastResult||{}).ok===true,last:JSON.stringify(d.lastResult||null),t:window.__T.slice()})}"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js('PILOT.frames(2)')
    await asyncio.sleep(1.3)

    MH = await js(g, "(()=>JSON.stringify(window.__R.ph().minhHouse()))()") or {}
    ck('0 phone.minhHouse() ~ (684,-284)',
       abs(MH.get('x', 0) - 684) < 2 and abs(MH.get('z', 0) + 284) < 2, MH)

    # ---- 1: ví 0đ ngủ ở nhà Minh được, không trừ tiền ----
    r = await js(g, "(" + SLEEPJS + ")(%f,%f,0)" % (MH['x'], MH['z'])) or {}
    ck('1a 0đ ngủ nhà Minh -> OK', r.get('ok') is True, r)
    ck('1b 0đ ngủ nhà Minh -> không trừ tiền', r.get('m') == 0, r)
    ck('1c toast báo ngủ', any('Ngủ' in x for x in r.get('t', [])), r)

    # ---- 2: ví 0đ ở nhà nghỉ (An Bình) bị từ chối ----
    inns = await js(g, "(()=>JSON.stringify((GH.inns||[]).map(n=>({id:n.id,x:n.x,z:n.z}))))()") or []
    if isinstance(inns, str):
        inns = json.loads(inns)
    ck('2a ctx.inns đủ 4 nhà nghỉ', len(inns) == 4, inns)
    ab = [n for n in inns if n['id'] == 'ngha_phoco']
    if ab:
        r = await js(g, "(" + SLEEPJS + ")(%f,%f,0)" % (ab[0]['x'], ab[0]['z'])) or {}
        ck('2b 0đ ở nhà nghỉ -> từ chối', r.get('ok') is False, r)
        ck('2c lý do "Không đủ tiền"', 'Không đủ tiền' in (r.get('last') or '') + ' '.join(r.get('t', [])), r)
        ck('2d không mất tiền', r.get('m') == 0, r)

    # ---- 3: ví 50.000đ ngủ ở nhà không bị trừ ----
    r = await js(g, "(" + SLEEPJS + ")(%f,%f,50000)" % (MH['x'], MH['z'])) or {}
    ck('3a 50k ngủ nhà Minh -> OK', r.get('ok') is True, r)
    ck('3b 50k ngủ nhà Minh -> giữ nguyên 50000đ', r.get('m') == 50000, r)
    # đối chứng: 50k ở nhà nghỉ vẫn trừ 20.000đ
    if ab:
        r = await js(g, "(" + SLEEPJS + ")(%f,%f,50000)" % (ab[0]['x'], ab[0]['z'])) or {}
        ck('3c đối chứng nhà nghỉ 50k -> trừ còn 30000đ', r.get('m') == 30000, r)

    # ---- 4: nút điện thoại ghi "Miễn phí" khi gần nhà Minh ----
    # bedBtn() nằm trong màn 'time' (Thời tiết & Giờ) — act('app:time') -> go('time')
    await g.js("(()=>{const s=GH.player.state;window.__R.onFoot();window.__R.tp(%f,%f,0);"
               "const ph=window.__R.ph();ph.setOpen(true);ph.act('app:time');window.__R.steps(10);return 1})()" % (MH['x'], MH['z']))
    btn = await js(g, "(()=>{const e=document.querySelector('[data-act=\"sleep\"]');"
                       "return JSON.stringify({txt:e?e.textContent:null})})()") or {}
    ck('4a nút ngủ gần nhà ghi "Miễn phí"',
       bool(btn.get('txt')) and 'Miễn phí' in btn['txt'] and '20.000' not in btn['txt'], btn)
    if ab:
        await g.js("(()=>{window.__R.tp(%f,%f+3,0);window.__R.ph().act('app:time');window.__R.steps(10);return 1})()" % (ab[0]['x'], ab[0]['z']))
        btn = await js(g, "(()=>{const e=document.querySelector('[data-act=\"sleep\"]');"
                           "return JSON.stringify({txt:e?e.textContent:null})})()") or {}
        ck('4b đối chứng nút gần nhà nghỉ ghi 20.000đ',
           bool(btn.get('txt')) and '20.000' in btn['txt'], btn)
    await g.js("(()=>{window.__R.ph().setOpen(false);return 1})()")

    # ---- 5: mục B "Ngủ đến sáng" ở nhà Minh (nearby spec) ----
    sp = await js(g, "(()=>JSON.stringify(GH.nearby.debug.specs()))()") or []
    if isinstance(sp, str):
        sp = json.loads(sp)
    ck('5a nearby có spec inn:minh', 'inn:minh' in sp, sp)
    r = await js(g, "(%s)(%f,%f)" % ("(X,Z)=>{const s=GH.player.state;window.__R.onFoot();s.money=0;"
                                      "window.__R.tp(X,Z,0);window.__T.length=0;PILOT.tap('KeyB');window.__R.steps(30);"
                                      "return JSON.stringify({m:s.money,t:window.__T.slice()})}", MH['x'], MH['z'])) or {}
    ck('5b phím B ở nhà (ví 0đ) -> ngủ, không mất tiền',
       r.get('m') == 0 and any('Ngủ' in x for x in r.get('t', [])), r)

    # ---- 6: bản đồ có icon giường "Nhà Minh" ----
    await g.js("(()=>{window.__R.tp(%f,%f+14,0);PILOT.tap('KeyM');window.__R.steps(20);return 1})()" % (MH['x'], MH['z']))
    await snap(g, 'b050301_map')
    await g.js("(()=>{PILOT.tap('KeyM');window.__R.steps(10);return 1})()")

    # ---- 7: mặt tiền nhà nghỉ An Bình — tên đọc rõ, không còn biển PHỞ BÒ ----
    await g.js("(()=>{GH.state.dayT=0.35;for(let i=0;i<90;i++)__step(1/60);return 1})()")
    await g.js("window.__eye(513.9,-189.5,513.9,-177.5)")
    await snap(g, 'b050301_anbinh')

    nfail = sum(1 for _, ok in R if not ok)
    print('== b050301_ngu: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail:
        print('== b050301_ngu: FAIL', flush=True)
        sys.exit(1)