# No tree may stand closer than 1 m to a road edge (elevated edges excluded).
# Prints exactly one line: == trees: PASS | FAIL   (TRDEBUG=1 for detail)
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("""(()=>{try{for(let i=0;i<20;i++)__step(1/60);const R=GH.city.roads,N=R.nodes;
      const clr=(x,z)=>{let b=1e9,k=null;for(const e of R.edges){if(e.y)continue;const a=N[e.a],c=N[e.b],L=(c.x-a.x)**2+(c.z-a.z)**2;if(!L)continue;const t=Math.max(0,Math.min(1,((x-a.x)*(c.x-a.x)+(z-a.z)*(c.z-a.z))/L));const oq=e.w===4.5?3.5:e.w/2;const q=Math.hypot(x-a.x-t*(c.x-a.x),z-a.z-t*(c.z-a.z))-oq;if(q<b){b=q;k=e}}return [b,k]};
      let root=GH.city.group;while(root.parent)root=root.parent;let n=0,bad=0;const list=[];
      root.traverse(o=>{if(o.isInstancedMesh&&/tree|will|kapok|trunk|foli/i.test(o.name)){const M=o.instanceMatrix.array;for(let i=0;i<o.instanceMatrix.count;i++){const x=M[i*16+12],z=M[i*16+14];if(!x&&!z)continue;n++;const [c,e]=clr(x,z);if(c<1.0){bad++;if(list.length<26)list.push(o.name+'@'+x.toFixed(0)+','+z.toFixed(0)+' clr '+c.toFixed(1)+' w'+e.w)}}}});
      return JSON.stringify({n:n,bad:bad,list:list,slits:GH.city.slits})}catch(e){return 'LOI '+e.stack}})()""")
    if str(r).startswith('LOI'):
        print(r); print('== trees: FAIL'); return
    d = json.loads(r)
    if os.environ.get('TRDEBUG'): print(d)
    print('== trees:', 'PASS' if d.get('bad') == 0 and d.get('n', 0) > 0 else 'FAIL')