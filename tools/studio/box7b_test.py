# VIEC code50 #7: probe dat dia quanh (1036,-128) — nuoc, colliders, duong
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("""(()=>{
      const C=GH.city, out={};
      out.riverX120=Math.round(C.riverX(-120));
      out.w=[[1036,-128],[1044,-120],[1050,-120],[1057,-112],[1060,-120],[900,-120],[510,-181]]
        .map(([x,z])=>[x,z,!!C.waterAt(x,z)]);
      // tall colliders (buildings) near the point vs near the old town spawn
      const tall=(x,z,r)=>C.colliders.query(x,z,r).filter(a=>a.maxy>2&&!a.__rm)
        .slice(0,6).map(a=>[Math.round(a.minx),Math.round(a.minz),Math.round(a.maxy)]);
      out.tallBank=tall(1036,-128,30);
      out.tallSpawn=tall(510,-181,30);
      out.nBank=C.colliders.query(1036,-128,30).filter(a=>!a.__rm).length;
      return JSON.stringify(out);
    })()""")
    print('BOX7B', r)