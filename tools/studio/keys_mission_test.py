# While a mission runs, B at the pump must still sell petrol; near a metro gate E mounts a bike within reach.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js("GH.story.debug.start('ch1m3');1"); await asyncio.sleep(3)   # intro and title card fade in real time
    T = lambda e: g.js("JSON.stringify((()=>{const A=(i)=>GH.addons.find(a=>a.id===i),S=(n)=>{for(let i=0;i<n;i++)__step(1/60)},P=GH.player,H=()=>(document.getElementById('nb-hint')||{}).textContent;%s})())" % e)
    bad = 0
    def ck(n, ok, i):
        nonlocal bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + n, i, flush=True)
    r = json.loads(await T("const v=GH.startVehicle;S(20);for(let i=0;i<8&&(P.state.onFoot||!P.state.vehicle);i++){P.teleport(v.state.x+1,v.state.z,0);S(10);PILOT.mount();S(30)};"
      "const f=A('fuel'),s=f.stations[0];f.setFuel(v,.5);P.state.money=200000;P.teleport(s.x,s.z+3,0);v.state.speed=v.state.vx=v.state.vz=0;S(30);"
      "const h=H(),p=GH.story.debug.info().phase;PILOT.tap('KeyB');S(40);return {foot:P.state.onFoot,p,h:h||'',on:f.refuelling,fuel:f.fuelOf(v),act:GH.story.isActive()}"))
    ck('mission running: B buys petrol', r['act'] and bool(r['on']) and 'B: đổ xăng' in r['h'] and r['fuel'] > .5, r)
    r = json.loads(await T("GH.story.debug.reset();const v=GH.startVehicle,s=A('metro').stations[0];S(10);P.teleport(s.ex,s.ez,0);v.state.speed=v.state.vx=v.state.vz=0;S(20);PILOT.tapE();S(30);"
      "const foot=P.state.onFoot,h=H();PILOT.tapE();S(20);return {foot,h:h||'',back:!P.state.onFoot,menu:!!A('metro').menuOpen}"))
    ck('bike at the metro gate: E mounts it', r['foot'] and r['back'] and not r['menu'] and 'tàu điện' not in (r['h'] or ''), r)
    print('== keys_mission:', 'FAIL' if bad else 'PASS')
