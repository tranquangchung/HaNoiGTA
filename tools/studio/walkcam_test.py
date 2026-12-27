# Task 2 diagnosis: on foot at (497,-176) walk forward, log camera geometry each 20 frames.
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    print('WC', await g.js("""(()=>{const s=GH.player.state,c=GH.player.camera,cam=GH.camera;
      GH.player.teleport(497,-176,0);for(let i=0;i<30;i++)__step(1/60);
      const log=[];const dir=new (GH.THREE.Vector3)();
      PILOT.hold('ArrowUp',1);
      for(let i=0;i<240;i++){__step(1/60);c.update(cam,1/60);
        if(i%40===0){cam.getWorldDirection(dir);
          log.push([i,+s.x.toFixed(1),+s.z.toFixed(1),+c.pitch.toFixed(2),+(cam.position.y-(s.y+1.45)).toFixed(2),+dir.y.toFixed(2),+(c.lookCur.y-(s.y+1.45)).toFixed(2)]);}}
      PILOT.hold('ArrowUp',0);
      return JSON.stringify({log,py:s.y,onFoot:s.onFoot});})()"""))