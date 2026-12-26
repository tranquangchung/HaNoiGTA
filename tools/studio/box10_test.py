# VIEC code50 #10: tran no 100k + cuu ho ke ra cay gan nhat 0.5L free 1 lan/ngay
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("""(()=>{
      const F=GH.addons.find(a=>a.id==='fuel'), s=GH.player.state;
      for(let i=0;i<60;i++)__step(1/60);
      s.money=0;
      const before=F.debt;
      F.addDebt(500000);
      return JSON.stringify({before, after:F.debt, riding:!!s.vehicle});
    })()""")
    print('BOX10CAP', r)
    r2 = await g.js("""(()=>{
      const F=GH.addons.find(a=>a.id==='fuel'), s=GH.player.state, v=s.vehicle;
      const st=F.stations; let bd=1e9, bs=null;
      for(const q of st){const d=Math.hypot(q.rx-v.state.x,q.rz-v.state.z); if(d<bd){bd=d;bs=q;}}
      F.setFuel(v,0);
      for(let i=0;i<600;i++)__step(1/60);
      return JSON.stringify({p:[Math.round(s.x),Math.round(s.z)],
        st:[Math.round(bs.rx),Math.round(bs.rz)], d0:Math.round(bd),
        fuel:+F.fuelOf(v).toFixed(2), debt:F.debt, money:s.money});
    })()""")
    print('BOX10TOW', r2)
    await g.shot('box10_tow.jpg')
    r3 = await g.js("""(()=>{
      const F=GH.addons.find(a=>a.id==='fuel'), s=GH.player.state, v=s.vehicle;
      const p0=[Math.round(s.x),Math.round(s.z)];
      F.setFuel(v,0);
      for(let i=0;i<600;i++)__step(1/60);
      return JSON.stringify({p0, p1:[Math.round(s.x),Math.round(s.z)],
        fuel:+F.fuelOf(v).toFixed(2), debt:F.debt});
    })()""")
    print('BOX10AGAIN', r3)
    await g.shot('box10_again.jpg')