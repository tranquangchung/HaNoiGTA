# code148 probe: where is the camera relative to the chosen scooter after POSE?
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.until('!!GH.scene.environment', 60)
    await g.js("GH.player.teleport(470,-184,1.57);GH.state.dayT=.32;for(let i=0;i<60;i++)__step(1/60)")
    print(await g.js("""(()=>{const T=GH.traffic,p=GH.player.state;let best=null,bd=1e9;
      for(const v of T.scooters){if(v.rig||v.rig2)continue;const d=(v.x-p.x)**2+(v.z-p.z)**2;if(d<bd){bd=d;best=v}}
      window.__S=best;const c=GH.player.camera,a=best.h,D=3;
      GH.player.teleport(best.x+Math.sin(a)*D,best.z+Math.cos(a)*D,a+Math.PI);
      c.fpv=true;c.yaw=a+Math.PI;c.pitch=.1;c.snap=true;
      for(let i=0;i<3;i++)__step(1/60);c.snap=true;__render();
      const cp=GH.camera?GH.camera.position:null;
      return JSON.stringify({s:{x:best.x,z:best.z,h:best.h},p:{x:GH.player.state.x,z:GH.player.state.z},
        fpv:c.fpv,cam:cp?[+cp.x.toFixed(2),+cp.y.toFixed(2),+cp.z.toFixed(2)]:null,
        dCam:cp?+Math.hypot(cp.x-best.x,cp.z-best.z).toFixed(2):null,
        dNow:+Math.hypot(best.x-p.x,best.z-p.z).toFixed(2),
        idx:T.scooters.indexOf(best), near:GH.traffic.dbgNear()})})()"""))