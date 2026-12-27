# On foot: E beside a parked bike works even with one's own bike 15 m off, and clutter never pins a walker
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const s=GH.player.state,C=GH.city.colliders,st=n=>{for(let i=0;i<n;i++)__step(1/60)},E=()=>{PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)},R={muon:0,lan:0,thoat:0,thu:0,hong:[]};
      const dr=GH.addons.find(a=>a.id==='dressing');st(30);
      for(const [x,z] of [[566,-300],[450,-345],[510,-181],[480,-260]]){let h=null;for(let r=0;r<40&&!h;r+=1.5)for(let k=0;k<16&&!h;k++){const X=x+Math.cos(k*.39)*r,Z=z+Math.sin(k*.39)*r;if(dr.nearScooter(X,Z,1.4))h=[X,Z]}if(!h)continue;
        if(!s.vehicle){s.x=GH.player.ownRide.state.x+1;s.z=GH.player.ownRide.state.z;st(3);E()}if(!s.vehicle)continue;GH.player.teleport(h[0]+15,h[1],0);st(10);E();if(s.vehicle)continue;s.x=h[0];s.z=h[1];s.vx=s.vz=0;st(10);R.lan++;E();if(s.vehicle)R.muon++}
      if(s.vehicle)E();
      const S=C.items.filter(a=>a.soft&&a.minx>430&&a.maxx<770&&a.minz>-385&&a.maxz<-50&&a.maxx-a.minx+a.maxz-a.minz>2.5),step=Math.max(1,S.length/16|0);
      for(let i=0;i<S.length&&R.thu<16;i+=step){const a=S[i],x=(a.minx+a.maxx)/2,z=(a.minz+a.maxz)/2;s.health=100;s.x=a.minx-.5;s.z=z;s.vx=s.vz=0;GH.player.camera.yaw=1.57;st(5);const x0=s.x,z0=s.z;R.thu++;PILOT.hold('ArrowUp',1);let t=0;for(;t<360&&Math.hypot(s.x-x0,s.z-z0)<3;t++){GH.player.camera.yaw=1.57;st(1)}PILOT.hold('ArrowUp',0);
        if(Math.hypot(s.x-x0,s.z-z0)>=3)R.thoat++;else{const wall=C.query(s.x+.7,s.z,.5).some(o=>!o.soft&&o.maxy>.4);if(wall)R.thu--;else R.hong.push([x|0,z|0])}}
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('FOOT',raw); r=json.loads(raw) if str(raw).startswith('{') else None
    print('== footclutter: %s'%('PASS' if r and r['lan']>=3 and r['muon']==r['lan'] and r['thu']>=6 and r['thoat']==r['thu'] else 'FAIL'))
