# Lái thuyền như người: phím thật từ bàn phím, đếm giây trong game. K=swan|canoe
import os,sys,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
VK={'ArrowUp':38,'ArrowLeft':37,'ArrowRight':39,'ArrowDown':40,'KeyE':69,'Enter':13}
async def run(g):
    K=os.environ.get('K','swan'); await patched(g, os.environ['GAME'])
    async def k(c,d): await g.send('Input.dispatchKeyEvent',type='keyDown' if d else 'keyUp',code=c,key='Enter' if c=='Enter' else c[-1].lower(),windowsVirtualKeyCode=VK[c])
    async def sim(s): await g.js("(()=>{for(let i=0;i<%d;i++)__step(1/60);for(let i=0;i<3;i++)__render()})()"%int(s*60))
    async def tap(c,t=.15): await k(c,1); await sim(t); await k(c,0); await sim(.1)
    st=lambda: g.js("JSON.stringify((()=>{const s=GH.player.state,v=s.vehicle,c=GH.camera,d=new GH.THREE.Vector3();c.getWorldDirection(d);return {x:+s.x.toFixed(1),z:+s.z.toFixed(1),y:+s.y.toFixed(2),boat:!!(v&&v.isBoat),h:v?+v.state.heading.toFixed(2):0,sp:v?+v.state.speed.toFixed(1):0,look:+d.y.toFixed(2),camUp:+(c.position.y-s.y).toFixed(1),money:s.money}})())")
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};1")
    await g.js("(()=>{const s=GH.player.state;s.money=500000;window.D=GH.addons.find(a=>a.id==='boats').docks.find(d=>d.kind==='%s');for(let i=0;i<60;i++)__step(1/60)})();1"%K)
    if not json.loads(await g.js("JSON.stringify(GH.player.state.onFoot)")): await tap('KeyE'); await sim(.5)
    await g.js("GH.player.teleport(D.land.x,D.land.z,Math.atan2(-D.out.x,-D.out.z));1"); await sim(.3)
    if not json.loads(await st())['boat']: await tap('KeyE')
    await sim(1.5); a=json.loads(await st()); print('LEN',a); await g.shot('that_%s_0'%K)
    async def leg(n,keys,t):
        for c in keys: await k(c,1)
        await sim(t); s=json.loads(await st()); await g.shot('that_%s_%s'%(K,n))
        for c in keys: await k(c,0)
        print(n,s); return s
    b=await leg('1_thang',['ArrowUp'],6)
    c=await leg('2_trai',['ArrowUp','ArrowLeft'],5)
    d=await leg('3_phai',['ArrowUp','ArrowRight'],7)
    e=await leg('4_thang',['ArrowUp'],4)
    D=lambda p,q:((p['x']-q['x'])**2+(p['z']-q['z'])**2)**.5
    import math
    T=lambda p,q:math.degrees(q['h']-p['h'])   # heading is not wrapped, a boat can turn more than half a circle
    ok=[a['boat'],D(a,b)>4,abs(T(b,c))>15,T(b,c)*T(c,d)<0,all(-.35<s['look']<.2 and s['camUp']>1 for s in (a,b,c,d,e))]
    print('thang %.1f m, trai %.0f do, phai %.0f do'%(D(a,b),T(b,c),T(c,d)),'== boat_real %s: %s %s'%(K,'PASS' if all(ok) else 'FAIL',ok))
