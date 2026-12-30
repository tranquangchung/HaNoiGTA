# do buses/cars drive through people? counts bodies overlapping while the vehicle moves
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const T=GH.traffic,P=GH.player,st=n=>{for(let i=0;i<n;i++)__step(1/60)};GH.state.dayT=.4;
      const H={buses:[1.25,4.8],cars:[.9,2.1],scooters:[.35,.9],cyclos:[.5,1.2]},C={},seen=new Set(),now=new Set(),R={};const D=[];let stop=0,mv=0,n=0;
      const hit=(v,k,x,z)=>{const e=T._E?T._E[v.edge]:null;const h=v.h,dx=x-v.x,dz=z-v.z,s=Math.sin(h),c=Math.cos(h);return Math.abs(dx*c-dz*s)<H[k][0]+.15&&Math.abs(dx*s+dz*c)<H[k][1]};
      const spots=[[560,-250],[420,-246],[506,-120]];const t0=performance.now();
      for(const [x,z] of spots){P.teleport(x,z);st(60);const f=GH.player.state.vehicle;for(let i=0;i<1500;i++){st(1);if(i%6)continue;const cw=GH.crowd&&(GH.crowd.walkers||GH.crowd.list)||[];
        for(const k in H)for(const v of T[k]||[]){if(k!=='scooters'){n++;if(v.cur<.3)stop++}if(v.cur<.8)continue;for(const [w,L] of [['peds',T.peds],['crowd',cw]])for(let q=0;q<L.length;q++){const p=L[q],X=p.x!==undefined?p.x:p.cx,Z=p.z!==undefined?p.z:p.cz;if(Math.abs(X-v.x)>6||Math.abs(Z-v.z)>6||!hit(v,k,X,Z))continue;if(Math.hypot(v.x-P.state.x,v.z-P.state.z)>100)continue;const id=k+T[k].indexOf(v)+w+q;if(seen.has(id))continue;seen.add(id);const key=k+'/'+w;C[key]=(C[key]||0)+1;{const c=Math.cos(v.h),s=Math.sin(v.h),dx=X-v.x,dz=Z-v.z;D.push([key,+((dx*s+dz*c)/H[k][1]).toFixed(2),+((dx*c-dz*s)/H[k][0]).toFixed(1),+v.cur.toFixed(1),+(p.kind==='string'?0:p.mv||0).toFixed(1),p.kind||'',+GH.city.offRoad(X,Z).toFixed(1),p===v.passBy?'BO QUA':'',Math.round(X),Math.round(Z)])}}}}}
      // the player standing on foot in front of every bus
      if(!P.state.onFoot){PILOT.tap('KeyE');st(60)}let run=0,tries=0,stopped=0;
      for(const b of (T.buses||[]).slice(0,5)){let ok=0;for(let w=0;w<900&&b.cur<5;w++)st(1);if(b.cur<5)continue;tries++;const X=b.x+Math.sin(b.h)*22,Z=b.z+Math.cos(b.h)*22;P.teleport(X,Z);let over=0,s2=0;for(let i=0;i<300;i++){st(1);const hp=P.state.health;if(hit(b,'buses',P.state.x,P.state.z)&&b.cur>.5)over=1;if(b.cur<.3)s2=1}run+=over;stopped+=s2}
      return JSON.stringify({C,D,dungYen:+(stop/n*100).toFixed(1)+'%',nguoiChoi:{thu:tries,biXuyen:run,xeDung:stopped},hp:P.state.health,giay:Math.round((performance.now()-t0)/1000),crowdKeys:Object.keys(GH.crowd||{}).join().slice(0,200)})})()"""))
