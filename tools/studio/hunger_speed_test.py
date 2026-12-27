# VIEC code50 #1: đói không làm chậm xe; đi bộ khi đói >= 2.4 m/s.
# Đói thật (fed=20, health=20 để life.js không đẩy fed lên): giữ ArrowUp 2 s đo
# quãng đường -> >= 2.4 m/s. Rồi lên xe mình (phim E, 1 lần) đo tốc độ cực đại
# 6 s ở fed=20 và fed=100 -> hai số phải gần nhau (đói không chậm xe).
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("""(()=>{
      const s=GH.player.state, sv=GH.startVehicle, out={};
      s.fed=20; s.health=20; s.stMax=25;
      if(!s.onFoot) GH.player.detachVehicle();
      GH.player.teleport(506,-60,0);
      PILOT.hold('ArrowUp',1);
      let ax=0,az=0;
      for(let i=0;i<240;i++){__step(1/60);
        if(i===120){ax=s.x;az=s.z;}
        if(i===239){out.walkM=+Math.hypot(s.x-ax,s.z-az).toFixed(2);}
      }
      PILOT.hold('ArrowUp',0);
      out.walkSpd=+(out.walkM/(119/60)).toFixed(2); out.onFoot=!!s.onFoot; out.fed=+s.fed.toFixed(1);
      if(sv){
        GH.player.teleport(sv.state.x,sv.state.z,sv.state.heading||0);
        PILOT.hold('KeyE',1); __step(1/60); PILOT.hold('KeyE',0); __step(1/60);
      }
      out.mounted=!!s.vehicle;
      if(s.vehicle){
        PILOT.hold('ArrowUp',1);
        let m20=0; for(let i=0;i<360;i++){__step(1/60); m20=Math.max(m20,s.vehicle.state.speed);}
        s.fed=100; s.health=100; s.stMax=100;
        const v2=s.vehicle; v2.state.vx=v2.state.vz=0; v2.state.speed=0;  // same standing start
        let m100=0; for(let i=0;i<360;i++){__step(1/60); m100=Math.max(m100,s.vehicle.state.speed);}
        PILOT.hold('ArrowUp',0);
        out.spdFed20=+m20.toFixed(2); out.spdFed100=+m100.toFixed(2);
        out.same= Math.abs(m20-m100) <= 0.05*Math.max(m20,m100);
      }
      return JSON.stringify(out);
    })()""")
    print('HUNGER', r)