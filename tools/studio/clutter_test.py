# A bike pinned among parked bikes and crates must get out by just holding W, S or a turn
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const s=GH.player.state,C=GH.city.colliders,st=n=>{for(let i=0;i<n;i++)__step(1/60)};
      const S=C.items.filter(a=>a.soft&&a.maxy>1&&a.maxx-a.minx+a.maxz-a.minz>4&&a.minx>430&&a.maxx<770&&a.minz>-385&&a.maxz<-50),step=Math.max(1,Math.floor(S.length/14)),R={mem:C.items.filter(a=>a.soft).length,thu:0,thoat:0,mau:0,hong:[]};
      for(let i=0;i<S.length&&R.thu<14;i+=step){const a=S[i],lx=a.maxx-a.minx>a.maxz-a.minz,x=(a.minx+a.maxx)/2,z=(a.minz+a.maxz)/2;
        // stand on the side of the house, nose to the row
        const side=[-1,1].map(k=>{const px=lx?x:(k<0?a.minx-1.1:a.maxx+1.1),pz=lx?(k<0?a.minz-1.1:a.maxz+1.1):z;return {px,pz,w:C.query(px,pz,3).filter(o=>!o.soft&&o.maxy>2).length}}).sort((p,q)=>q.w-p.w)[0];
        GH.player.teleport(side.px,side.pz,0);s.health=100;if(!s.vehicle)break;const v=s.vehicle.state;v.heading=Math.atan2(x-side.px,z-side.pz);st(5);const x0=s.x,z0=s.z;R.thu++;
        PILOT.hold('ArrowUp',1);let t=0;for(;t<480&&Math.hypot(s.x-x0,s.z-z0)<5;t++)st(1);PILOT.hold('ArrowUp',0);R.mau=Math.max(R.mau,Math.round(100-s.health));
        if(Math.hypot(s.x-x0,s.z-z0)>=5)R.thoat++;else R.hong.push([x|0,z|0,+Math.hypot(s.x-x0,s.z-z0).toFixed(1)])}
      // a house wall never gives way
      const H=C.items.filter(a=>a.maxy>4&&a.minx>430&&a.maxx<770&&a.minz>-385&&a.maxz<-50).sort((a,b)=>(b.maxx-b.minx)*(b.maxz-b.minz)-(a.maxx-a.minx)*(a.maxz-a.minz))[0];GH.player.teleport(H.minx-2,(H.minz+H.maxz)/2,1.57);s.vehicle.state.heading=1.57;PILOT.hold('ArrowUp',1);st(420);PILOT.hold('ArrowUp',0);R.tuong=s.x<H.minx||s.x>H.maxx||s.z<H.minz||s.z>H.maxz;return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    if not str(raw).startswith('{'): print('Error',raw); return
    r=json.loads(raw)
    print('CLUTTER',r); print('== clutter: %d/%d %s'%(r['thoat'],r['thu'],'PASS' if r['thu']>5 and r['thoat']>=r['thu']-1 and r['tuong'] else 'FAIL'))
