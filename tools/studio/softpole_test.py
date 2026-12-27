# Riding straight at every pole kind: the bike never sits inside the post, never stops,
# never loses health. Also on foot. SPEEDS in m/s.
import json,os,sys,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<8&&GH.player.state.onFoot;i++){const v=GH.startVehicle;GH.player.teleport(v.state.x+1.2,v.state.z,0);PILOT.mount();for(let k=0;k<60;k++)__step(1/60)}return 1})()")
    await g.js('(()=>{for(let i=0;i<300;i++)__step(1/60);return 1})()')   # the story puts a new player near the first giver once
    r=await g.js("""(()=>{const C=GH.city,S=GH.player.state,out=[];const P=C.polePts.filter(p=>p.x>380&&p.x<900&&p.z>-560&&p.z<60);
      const clear=(x,z)=>!C.colliders.query(x,z,1.2).some(o=>x>o.minx-1.2&&x<o.maxx+1.2&&z>o.minz-1.2&&z<o.maxz+1.2);
      let n=0;for(let q=0;q<P.length&&n<36;q+=7){const p=P[q];for(const h of [0,Math.PI/2]){const fx=Math.sin(h),fz=Math.cos(h);let ok=true;for(let d=-9;d<=7;d+=1)if(!clear(p.x+fx*d,p.z+fz*d))ok=false;if(!ok)continue;
        const v=S.vehicle.state,sp=[4,12,21][n%3],off=[0,.15,-.3][n%3];GH.player.teleport(p.x-fx*8+fz*off,p.z-fz*8-fx*off,h);S.health=100;let mi=9,t=0,mvmax=0;
        let lx=v.x,lz=v.z;for(;t<240;t++){v.heading=h;v.vx=fx*sp;v.vz=fz*sp;__step(1/60);
          const al=(p.x-v.x)*fx+(p.z-v.z)*fz,si=(p.x-v.x)*fz-(p.z-v.z)*fx;if(Math.abs(al)<.9)mi=Math.min(mi,Math.abs(si));mvmax=Math.max(mvmax,Math.abs((v.x-lx)*fz-(v.z-lz)*fx));lx=v.x;lz=v.z;if(al<-2)break}
        out.push([Math.round(p.x),Math.round(p.z),sp,+mi.toFixed(2),t<240,S.health,+mvmax.toFixed(2),S.health<100&&GH.state.impact?GH.state.impact.kind:'']);n++}}
      return JSON.stringify(out)})()""")
    d=json.loads(r); bad=[x for x in d if x[3]<.3 or not x[4] or (x[5]<100 and x[7]!='vehicle')]   # traffic may still hit the rider
    print('INFO',r[:900]); print('PASS' if len(d)>=12 and not bad else 'FAIL','%d runs at poles'%len(d),bad)
    await g.js("""(()=>{const p=GH.city.polePts.filter(p=>Math.hypot(p.x-504,p.z+240)<3)[0],S=GH.player.state,h=Math.PI/2,v=S.vehicle.state;GH.player.teleport(p.x-8,p.z,h);for(let t=0;t<200&&v.x<p.x;t++){v.heading=h;v.vx=12;v.vz=0;__step(1/60)}GH.freeCam={p:[p.x-5,2.2,p.z+4],l:[p.x,1,p.z]};__render();__render();return 1})()""")
    await asyncio.sleep(.4); await g.shot('pole')
