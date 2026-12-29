# code153 bug8+9 evidence (nails.js):
#  b8: flat tyre + on foot at the patch stall + X  -> honest toast (no silent no-op)
#      (wrong-vehicle branch nails.js:1065 is code-cited only: no 2nd vehicle handy)
#  b9: open the stall, close it at once with 0 customers -> mandatory feedback toast
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
TAG=os.environ.get('TAG','b89_after')

async def run(g):
    await patched(g, os.environ['GAME']); await g.js("1")
    r = await g.js("""(()=>{window.__run=false;ghStart();
      while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}
      for(let k=0;k<8;k++){PILOT.tap('Enter');PILOT.frames(.5)}
      // toast capture: vi + en of every toast
      window.__tt=[];const h=GH.hud,t0=h.toast;
      h.toast=function(vi,en,c){window.__tt.push({vi:String(vi),en:String(en||'')});return t0.apply(this,arguments)};
      const s=GH.nails.stalls[0];
      return JSON.stringify({stalls:GH.nails.stalls.length,s0:{x:Math.round(s.x),z:Math.round(s.z)},job:GH.nails.job})})()""")
    print('B89boot',r)
    # mount FIRST (at startVehicle), THEN ride to the stall kerb — mounting
    # after the stall teleport walks the player away from the stall again
    r = await g.js("""(()=>{const ps=GH.player.state;
      const v0=GH.startVehicle;
      if(v0&&!ps.vehicle){GH.player.teleport(v0.state.x+1.2,v0.state.z,0);
        for(let i=0;i<10;i++)__step(1/60)}
      for(let k=0;k<8&&!(ps.vehicle&&!ps.onFoot);k++){PILOT.mount();
        for(let i=0;i<60;i++)__step(1/60)}
      if(ps.money<100000)ps.money=100000;
      const s=GH.nails.stalls[0];
      // kerb band 2.4 m from the stall, on the nearest road point
      const R=GH.city.roads;let bd=1e9,bp=null;
      for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];
        const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
        let t=((s.x-A.x)*dx+(s.z-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
        const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-s.x,pz-s.z);
        if(d<bd){bd=d;bp=[px,pz]}}
      let ux=bp[0]-s.x,uz=bp[1]-s.z;const L=Math.hypot(ux,uz)||1;
      const kx=s.x+ux/L*2.4,kz=s.z+uz/L*2.4;
      GH.player.teleport(kx,kz,0);
      const v=ps.vehicle.state;v.speed=0;v.vx=0;v.vz=0;
      for(let i=0;i<20;i++)__step(1/60);          // < 1.4 s repair window
      GH.nails.debug.flat(true);                   // flatV = this vehicle
      window.__tt.length=0;
      PILOT.tap('KeyX');
      for(let i=0;i<10;i++)__step(1/60);
      const N=GH.addons.find(a=>a.id==='nails');
      return JSON.stringify({flat:GH.nails.flat,job:GH.nails.job,
        onStall:N.nearStall(6),dStall:+Math.hypot(ps.x-s.x,ps.z-s.z).toFixed(1),
        stopped:Math.abs(v.speed)<0.1,tt:window.__tt.slice()})})()""")
    print('B8hint',r)
    # on foot at the same stall + X -> bug8 honest toast, then the shot
    r = await g.js("""(()=>{const ps=GH.player.state;
      GH.player.detachVehicle();for(let i=0;i<20;i++)__step(1/60);
      GH.nails.debug.flat(true);   // re-assert: the 1.5 s stop window may have patched it
      const s=GH.nails.stalls[0];
      window.__tt.length=0;
      PILOT.tap('KeyX');
      for(let i=0;i<20;i++)__step(1/60);
      window.__one();window.__one();
      return JSON.stringify({onFoot:!!ps.onFoot,flat:GH.nails.flat,job:GH.nails.job,
        dStall:+Math.hypot(ps.x-s.x,ps.z-s.z).toFixed(1),tt:window.__tt.slice()})})()""")
    print('B8foot',r)
    await asyncio.sleep(0.3)
    await g.shot(TAG+'_b8')
    # bug9: healthy tyres, X opens the stall, X again at once -> zero-customer feedback
    r = await g.js("""(()=>{const N=GH.addons.find(a=>a.id==='nails');
      N.fixFlat();
      const ps=GH.player.state;
      const s=GH.nails.stalls[0];
      GH.player.teleport(ps.x,ps.z,0);for(let i=0;i<5;i++)__step(1/60);
      window.__tt.length=0;
      PILOT.tap('KeyX');for(let i=0;i<12;i++)__step(1/60);   // open (served=0)
      const biz1=GH.nails.biz;
      PILOT.tap('KeyX');for(let i=0;i<12;i++)__step(1/60);   // close at once
      window.__one();window.__one();
      return JSON.stringify({job:GH.nails.job,biz1,biz2:GH.nails.biz,
        dStall:+Math.hypot(ps.x-s.x,ps.z-s.z).toFixed(1),tt:window.__tt.slice()})})()""")
    print('B9biz',r)
    await asyncio.sleep(0.3)
    await g.shot(TAG+'_b9')