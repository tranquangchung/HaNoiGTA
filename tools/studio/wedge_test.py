# A bike wedged between a wall and a row of parked bikes must get out with W/S + A/D
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    ok=0
    for x,z,h in ((510.7,-258.2,1.57),(510.7,-258.2,-1.57),(510.7,-257.2,1.77)):
        for key in ('ArrowLeft','ArrowRight'):
            r=await g.js("""(()=>{const s=GH.player.state;GH.player.teleport(%s,%s,%s);if(!s.vehicle)return 'khong co xe';s.vehicle.state.heading=%s;const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(10);const x0=s.x,z0=s.z;let t=0,far=()=>Math.hypot(s.x-x0,s.z-z0);
              // like a person: pump W/S with the turn held until the nose faces the open street, then W alone
              const v=s.vehicle.state,open=()=>{for(let d=1;d<7;d+=.5)if(GH.city.colliders.query(s.x+Math.sin(v.heading)*d,s.z+Math.cos(v.heading)*d,.6).some(o=>!o.soft&&o.maxy>.3))return false;return true};
              for(;t<12&&far()<6;t++){if(open()){PILOT.hold('ArrowUp',1);st(72);PILOT.hold('ArrowUp',0);continue}const k=t%%2?'ArrowDown':'ArrowUp';PILOT.hold(k,1);PILOT.hold('%s',1);for(let i=0;i<72&&!open();i++)st(1);PILOT.hold('%s',0);PILOT.hold(k,0)}return JSON.stringify({giay:+(t*1.2).toFixed(1),di:+far().toFixed(1)})})()"""%(x,z,h,h,key,key))
            good='"di":' in r and float(r.split('"di":')[1].rstrip('}'))>=6; ok+=good; print('WEDGE',x,z,h,key,r)
    print('== wedge: %d/6 %s'%(ok,'PASS' if ok==6 else 'FAIL'))
