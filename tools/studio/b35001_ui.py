# BUG_035001 #1 (toast giữa che nhãn nhiệm vụ + tiền tố đôi), #2 (nhãn toạ độ đè pill TEM),
# #8 (phím B ở nhà nghỉ -> ngủ). Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/b35001_ui.py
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
    rect(id){const e=document.getElementById(id);if(!e)return null;
      const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return null;
      const r=e.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)};},
    A(id){return GH.addons.find(a=>a.id===id)},
    T(){const t=window.__T.slice();window.__T.length=0;return t},
    onFoot(){if(!GH.player.state.onFoot&&GH.player.state.vehicle)GH.player.detachVehicle();this.steps(10);},
  };
  return 'ok';})()"""

def r_ov(a, b):
    return bool(a and b and not (a['r'] <= b['l'] or a['l'] >= b['r'] or a['b'] <= b['t'] or a['t'] >= b['b']))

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

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js('PILOT.frames(2)')
    # st-intro/st-card ẩn bằng setTimeout 720ms thời gian THẬT — chờ cho hết busy
    await asyncio.sleep(1.3)
    busy = await js(g, "(()=>GH.nearby.debug.why().busy)()")
    ck('0 overlay intro/card đã ẩn', busy in ([], '[]'), busy)

    # ---- #8: B ở 4 nhà nghỉ (bộ hành) ngủ được, trừ 20.000đ ----
    inns = await js(g, "(()=>JSON.stringify((GH.inns||[]).map(n=>({id:n.id,x:n.x,z:n.z}))))()") or []
    if isinstance(inns, str):
        inns = json.loads(inns)
    ck('8a ctx.inns có 4 nhà nghỉ', len(inns) == 4, inns)
    await g.js("(()=>{__R.onFoot();return 1})()")
    for i, n in enumerate(inns):
        await g.js("(()=>{GH.player.state.money=300000;__R.T();__R.tp(%f,%f+3);return 1})()" % (n['x'], n['z']))
        r = await js(g, "(()=>{PILOT.tap('KeyB');__R.steps(30);"
                       "return JSON.stringify({m:GH.player.state.money,t:__R.T(),pk:!!GH.nearby.debug.pick(),"
                       "d:Math.round(Math.hypot(GH.inns[%d].x-GH.player.state.x,GH.inns[%d].z-GH.player.state.z))})})()" % (i, i))
        r = r or {}
        ok = (r.get('m') == 280000) and any('Ngủ' in x for x in r.get('t', []))
        ck('8b B nhà nghỉ #%d (%s) -> ngủ, trừ 20000đ' % (i, n['id']), ok, r)

    # ---- 8c: trên xe, B nhắc xuống xe, không mất tiền ----
    await g.js("(()=>{__R.onFoot();const v=GH.startVehicle;if(v){__R.tp(v.state.x,v.state.z,0);PILOT.tapE();__R.steps(20);}return 1})()")
    mounted = await js(g, "(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()")
    ck('8c0 lên được xe cũ (E)', mounted, mounted)
    n0 = inns[0] if inns else None
    if n0:
        await g.js("(()=>{GH.player.state.money=300000;__R.T();__R.tp(%f,%f+3);return 1})()" % (n0['x'], n0['z']))
        r = await js(g, "(()=>{PILOT.tap('KeyB');__R.steps(20);return JSON.stringify({m:GH.player.state.money,t:__R.T()})})()")
        r = r or {}
        ck('8c B trên xe -> nhắc xuống xe, không trừ tiền',
           r.get('m') == 300000 and any('Xuống xe' in x for x in r.get('t', [])), r)

    # ---- #1: nhãn nhiệm vụ không chồng toast giữa + không lặp tiền tố ----
    # sau khi ngủ dayT=0.042 -> sương sớm làm fogBlind() ẩn nhãn dest; về trưa cho chắc
    await g.js("(()=>{GH.state.dayT=0.5;__R.steps(30);return 1})()")
    started = await js(g, "(()=>GH.story.debug.start('ch2m6'))()")
    ck('1a start ch2m6', started is True, started)
    await g.js("(()=>{for(let i=0;i<8;i++){if(GH.story.debug.info().phase==='active')break;PILOT.tap('Enter');__R.steps(24);}return 1})()")
    d = await js(g, "(()=>{const bs=GH.story.debug.beacons();const b=bs&&bs[0];"
                   "const f=GH.scene&&GH.scene.fog;return JSON.stringify({b:b||null,fog:f?f.density:null,ph:GH.story.debug.info().phase})})()")
    if isinstance(d, str):
        d = json.loads(d)
    d = (d or {}).get('b') or {}
    ck('1a2 mission có dest (beacon)', bool(d.get('x') is not None), d)
    await g.js("(()=>{__R.T();__R.tp(%f,%f+12,Math.PI);return 1})()" % (d.get('x', 0), d.get('z', 0)))
    r = await js(g, "(()=>{GH.hud.toast('Nhiệm vụ mới — kiểm tra chồng toast','Mission toast overlap test','#4f8cff');"
                   "__R.steps(45);return JSON.stringify({dest:__R.rect('st-dest'),tb:__R.rect('sh-toasts'),"
                   "txt:(document.getElementById('st-d-n')||{}).textContent||'',t:__R.T()})})()")
    r = r or {}
    ck('1b nhãn nhiệm vụ hiện', bool(r.get('dest')), r)
    ck('1c không chồng toast giữa màn', not r_ov(r.get('dest'), r.get('tb')), r)
    ck('1d tiền tố "Nhiệm vụ ·" đúng một lần',
       bool(r.get('txt')) and 'Nhiệm vụ' in r['txt'] and 'Nhiệm vụ · Nhiệm vụ' not in r['txt'], r.get('txt'))
    await snap(g, 'b35001_toast')
    # kết thúc nhiệm vụ (nhà nghỉ không ngủ được khi đang nhiệm vụ) -> về idle
    await g.js("(()=>{GH.story.debug.fail();for(let i=0;i<12;i++){if(GH.story.debug.info().phase==='idle')break;PILOT.tap('Enter');__R.steps(24);}return 1})()")
    ph = await js(g, "(()=>JSON.stringify(GH.story.debug.info().phase))()")
    ck('1e về idle sau fail', ph == 'idle', ph)

    # ---- #2: pill TEM 2 dòng không bị nhãn toạ độ đè ----
    await g.js("(()=>{__R.onFoot();const v=GH.startVehicle;if(v){__R.tp(v.state.x,v.state.z,0);PILOT.tapE();__R.steps(20);}return 1})()")
    tr = await js(g, "(()=>{const t=__R.A('collect').trials[0];return JSON.stringify({x:t.pts[0][0],z:t.pts[0][1]})})()") or {}
    await g.js("(()=>{__R.tp(%f+30,%f,0);__R.tp(%f,%f,0);__R.steps(30);"
               "const c=__R.A('collect');for(let i=0;i<4;i++)c.frame(0.15);__R.steps(10);return 1})()" % (tr['x'], tr['z'], tr['x'], tr['z']))
    r = await js(g, "(()=>{const c=__R.A('collect');const p=document.getElementById('collect-pill');"
                   "return JSON.stringify({trial:c.trial,pill:__R.rect('collect-pill'),"
                   "co:__R.rect('coords'),txt:(p?p.textContent:'').slice(0,80)})})()")
    r = r or {}
    ck('2a trial bật, pill có dòng Time', r.get('trial') and 'Time' in (r.get('txt') or ''), r)
    ck('2b nhãn toạ độ nằm dưới pill, không chồng', not r_ov(r.get('pill'), r.get('co')), r)
    await snap(g, 'b35001_coords')

    nfail = sum(1 for _, ok in R if not ok)
    print('== b35001_ui: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail:
        print('== b35001_ui: FAIL', flush=True)
        sys.exit(1)