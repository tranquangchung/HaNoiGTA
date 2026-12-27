import sys,os
sys.path.insert(0,os.path.join(os.getcwd(),'tools/studio'))
from lib import *
async def run(g):
    await g.js("window.__run=false;1"); await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.4)};for(let i=0;i<30;i++)__step(1/60);if(!GH.player.state.vehicle)PILOT.tapE();1")
    print('P', await g.js("""(()=>{const s=GH.player.state;const v=s.vehicle&&s.vehicle.state;if(!v)return 'nov';const out=[];
      const near=(x,z)=>GH.city.colliders.query(x,z,1.5).slice(0,5).map(c=>[c.minx,c.maxx,c.minz,c.maxz].map(q=>+q.toFixed(1)).join()+' '+(c.name||c.prop||'')+' vis'+c.vis);
      const pts=[[837,-326],[839,-340],[850,-340],[860,-332],[830,-345],[845,-349],[373,-133],[377,-167],[474,-239]];
      for(const [X,Z] of pts){const r=[];for(let k=0;k<8;k++){const H=k*Math.PI/4;let best=0;for(const key of ['ArrowUp','ArrowDown']){v.x=X;v.z=Z;v.heading=H;v.vx=v.vz=v.speed=0;v.y=GH.city.groundY(X,Z);s.x=X;s.z=Z;s.health=100;s.dead=false;if(s.stars)0;PILOT.hold(key,1);let m=0;for(let i=0;i<150;i++){s.health=100;__step(1/60);m=Math.max(m,Math.hypot(v.x-X,v.z-Z))}PILOT.hold(key,0);best=Math.max(best,m)}r.push(+best.toFixed(1))}out.push([X,Z,r.join(' '),Math.min(...r)<1?near(X,Z):0])}
      return JSON.stringify(out)+' veh:'+!!s.vehicle+' paused:'+GH.state.paused})()"""))
    await g.js("(()=>{GH.freeCam={p:[845,26,-310],l:[845,0,-340]};for(let i=0;i<4;i++){__step(1/60);__render()}})()"); await g.shot('p')
