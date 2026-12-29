"""c152_life_pos.py - dump the 'life' group: mesh count + world positions.
Env: X, Z (teleport spot). Compares before/after the life.js merge."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

DUMP = r"""(()=>{
  const px=%f, pz=%f; const roots=[];
  GH.scene.traverse(o=>{ if((o.name==='life'||o.name==='bia-hoi')&&!roots.includes(o)) roots.push(o); });
  let out=[];
  for(const root of roots){
    let meshes=0, vis=0, near=0, far=99999;
    root.updateWorldMatrix(true,true);
    root.traverse(o=>{ if(o.isMesh){ meshes++; if(o.visible) vis++;
      const e=o.matrixWorld.elements;
      const d=Math.hypot(e[12]-px,e[14]-pz);
      if(d<80) near++; if(d<far) far=d;
    }});
    out.push(root.name+': kids '+root.children.length+' meshes '+meshes+' vis '+vis+' near80 '+near+' minDist '+far.toFixed(1));
  }
  return out.join('\\n')||'NO life/bia-hoi group';
})()"""

async def run(g):
    x, z = float(os.environ.get('X', 599)), float(os.environ.get('Z', -339))
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    await g.js("GH.player.teleport(%f,%f,0);for(let i=0;i<30;i++)__step(1/60);" % (x, z))
    print(await g.js(DUMP % (x, z)))

sc = {'run': run}