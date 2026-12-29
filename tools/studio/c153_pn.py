# code153 probe: nails auto-repair (repairStep nails.js:647-676). Mount, arm a
# flat, stand stopped at a stall, watch flat/repair inputs for 5 s. Tells us why
# patchshop D2 ("repaired at stall") can stay flat=true.
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
TAG=os.environ.get('TAG','pn')

async def run(g):
    await patched(g, os.environ['GAME']); await g.js("1")
    r = await g.js("""(()=>{window.__run=false;ghStart();
      while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}
      for(let k=0;k<8;k++){PILOT.tap('Enter');PILOT.frames(.5)}
      const N=GH.addons.find(a=>a.id==='nails');
      const s=N.stalls[0];
      const v=GH.startVehicle;
      if(v&&!GH.player.state.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);
        for(let i=0;i<10;i++)__step(1/60)}
      for(let k=0;k<8&&!(GH.player.state.vehicle&&!GH.player.state.onFoot);k++){
        PILOT.mount();for(let i=0;i<60;i++)__step(1/60)}
      GH.player.state.money=100000;
      GH.nails.debug.flat(true);
      // road-projection kerb band, same recipe as patchshop_test D1
      const rp=(function(x,z){const R=GH.city.roads;let bd=1e9,bp=null;
        for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
          const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
          let t=((x-A.x)*dx+(z-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
          const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-x,pz-z);
          if(d<bd){bd=d;bp=[px,pz];}}
        return bp;})(s.x,s.z);
      let kx=rp[0],kz=rp[1];
      for(let k=0;k<3;k++){let ux=kx-s.x,uz=kz-s.z;const L=Math.hypot(ux,uz)||1;
        kx=s.x+ux/L*2.4;kz=s.z+uz/L*2.4;}
      window.__pn={kx,kz,s:{x:s.x,z:s.z}};
      return JSON.stringify({ready:true,kx,kz,s:{x:s.x,z:s.z}});})()""")
    print('PNprep',r)
    await asyncio.sleep(0.3)
    r = await g.js("""(()=>{const {kx,kz,s}=window.__pn;
      const N=GH.addons.find(a=>a.id==='nails');
      GH.player.teleport(kx,kz,0);
      const ps=GH.player.state;
      const vv=ps.vehicle&&ps.vehicle.state;
      if(vv){vv.speed=0;vv.vx=0;vv.vz=0;}
      for(let i=0;i<30;i++)__step(1/60);
      const log=[];
      for(let k=0;k<5;k++){
        for(let i=0;i<60;i++)__step(1/60);
        const ps=GH.player.state,vs=ps.vehicle&&ps.vehicle.state;
        log.push({t:k+1,flat:GH.nails.flat,onFoot:!!ps.onFoot,
          spd:vs?+vs.speed.toFixed(2):null,
          d:+Math.hypot(ps.x-s.x,ps.z-s.z).toFixed(2),
          near35:!!N.nearStall(3.5),money:ps.money});
      }
      return JSON.stringify({s0:{x:s.x,z:s.z},log})})()""")
    print('PNwatch',r)