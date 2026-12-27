# item 19 proof: ch1m2 taxi_map — the gold goal beacon only shows on the final leg,
# and standing at the gold goal with turn points still unpassed now says
# "Qua điểm xanh trước" (rate-limited) instead of nothing at all.
# Run: OUT=/tmp/q5_19 timeout 90 python3 tools/studio/play.py tools/studio/q5_19.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:160] if extra else ''))
def tp_js(dst):
    return ("(()=>{const st=window.__cur().st,v=GH.player.state.vehicle;"
            "if(v){v.state.x=%s.x;v.state.z=%s.z;v.state.speed=0;v.state.vx=v.state.vz=0;}"
            "GH.player.state.x=%s.x;GH.player.state.z=%s.z;"
            "for(let i=0;i<30;i++)__step(1/60);})()") % (dst, dst, dst, dst)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    await g.js("window.__T=[];(function(){const h=GH.hud,o=h.toast;h.toast=function(vi,en,col,opts){window.__T.push(String(vi));return o.call(h,vi,en,col,opts);};})()")
    # P0 — mission starts: only the green pickup beacon, no gold goal yet
    pre = await g.js("(()=>{try{GH.story.debug.start('ch1m2');}catch(e){return 'START_ERR '+e;}"
                     "for(let i=0;i<30;i++)__step(1/60);"
                     "const st=window.__cur().st;"
                     "return JSON.stringify({on:GH.story.isActive(),pickPhase:st.pickPhase,leg:st.leg,final:st.final,b:PILOT.beacons().length});})()")
    if not pre or pre[0] != '{': print('P0 RAW', pre); return
    pre = json.loads(pre); print('P0', json.dumps(pre)[:300])
    ck('P0 active — gold goal hidden during pickPhase (1 green beacon)', pre['on'] and pre['pickPhase'] and pre['b'] == 1, pre)
    # P1 — drive to John for real, answer leg 1 (Enter, Enter, 1)
    await g.js(tp_js('st.pick'))
    dlg = json.loads(await g.js("JSON.stringify({phase:GH.story.debug.info().phase,T:window.__T.slice()})"))
    print('P1', json.dumps(dlg)[:220])
    ck('P1 John picked up — leg question opens', dlg['phase'] == 'talk' and any('John đã lên xe' in t for t in dlg['T']), dlg['T'][-1:])
    await g.key('Enter'); await asyncio.sleep(0.15)
    await g.key('Enter'); await asyncio.sleep(0.15)
    await g.key('Digit1')
    leg = json.loads(await g.js("(()=>{for(let i=0;i<10;i++)__step(1/60);const st=window.__cur().st;"
                                "const dW=st.waypoint?Math.hypot(st.waypoint.x-st.dest.x,st.waypoint.z-st.dest.z):-1;"
                                "return JSON.stringify({phase:GH.story.debug.info().phase,pickPhase:st.pickPhase,wp:!!st.waypoint,dW:Math.round(dW),b:PILOT.beacons().length});})()"))
    print('P2', json.dumps(leg)[:220])
    ck('P2 answered — cyan waypoint only, gold still hidden', leg['phase'] == 'active' and not leg['pickPhase'] and leg['wp'] and leg['b'] == 1 and leg['dW'] > 30, leg)
    # P3 — stand at the gold goal with the waypoint unpassed: HUD must explain
    nag = json.loads(await g.js("(()=>{const st=window.__cur().st,v=GH.player.state.vehicle;"
                                "if(v){v.state.x=st.dest.x;v.state.z=st.dest.z;v.state.speed=0;v.state.vx=v.state.vz=0;}"
                                "GH.player.state.x=st.dest.x;GH.player.state.z=st.dest.z;"
                                "window.__T.length=0;for(let i=0;i<120;i++)__step(1/60);"
                                "const near=PILOT.beacons().filter(q=>Math.hypot(q.x-st.dest.x,q.z-st.dest.z)<30).length;"
                                "return JSON.stringify({T:window.__T.slice(),near:near,on:GH.story.isActive(),final:window.__cur().st.final});})()"))
    print('P3', json.dumps(nag)[:320])
    n1 = len([t for t in nag['T'] if 'Qua điểm xanh trước' in t])
    ck('P3 at gold goal — HUD says "Qua điểm xanh trước"', n1 == 1, nag['T'][:3])
    ck('P3 no gold beacon at the goal, mission not silently over', nag['near'] == 0 and nag['on'] and not nag['final'], nag)
    rate = json.loads(await g.js("(()=>{for(let i=0;i<480;i++)__step(1/60);return JSON.stringify(window.__T.slice());})()"))
    n2 = len([t for t in rate if 'Qua điểm xanh trước' in t])
    ck('P3 nag rate-limited (2 in 10 sim s, not per-frame)', n2 == 2, n2)
    # P4 — pass the last waypoint for real: gold beacon appears, then WIN
    fin = json.loads(await g.js("(()=>{const st=window.__cur().st;st.leg=2;st.waypoint={x:st.dest.x+5,z:st.dest.z};"
                                "let seen=null;"
                                "for(let i=0;i<90;i++){__step(1/60);const c=window.__cur();"
                                "if(c&&c.st&&c.st.final&&!seen){seen=PILOT.beacons().filter(q=>Math.hypot(q.x-c.st.dest.x,q.z-c.st.dest.z)<30).length;break;}}"
                                "for(let i=0;i<30;i++)__step(1/60);"
                                "return JSON.stringify({seen:seen,on:GH.story.isActive(),phase:GH.story.debug.info().phase});})()"))
    print('P4', json.dumps(fin)[:220])
    ck('P4 final leg — gold beacon at goal, then WON', fin['seen'] == 1 and not fin['on'] and fin['phase'] == 'post', fin)
    print('q5_19 done')