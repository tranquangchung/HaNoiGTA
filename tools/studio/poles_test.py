"""poles_test.py - no pole may stand on a carriageway (power poles, street lamps, traffic lights).
  GAME=... python3 tools/studio/play.py tools/studio/poles_test.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    r = json.loads(await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<20;i++)__step(1/60);__one();
      const R=GH.city.roads,E=R.edges.filter(e=>!e.y),N=R.nodes;
      const half=e=>(e.a<100&&e.b<100?(e.kind==='lane'?1.3:3.5):e.kind==='arterial'&&e.skip&&N[e.a].z===N[e.b].z&&!e.y&&Math.abs(N[e.b].x-N[e.a].x)>1&&N[e.a].z>0?8:e.w/2);
      const inRoad=(x,z)=>{let m=1e9,w=null;for(const e of E){const a=N[e.a],b=N[e.b],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;if(l<1)continue;
        const t=((x-a.x)*dx+(z-a.z)*dz)/l;if(t<0||t>1)continue;const d=Math.hypot(a.x+dx*t-x,a.z+dz*t-z)-half(e);if(d<m){m=d;w=e}}return [m,w]};
      const P=[];GH.scene.traverse(o=>{const m=/^LI\\.(wpole)/.exec(o.name);if(m&&o.isInstancedMesh){const a=o.instanceMatrix.array;for(let i=0;i<o.instanceMatrix.count;i++)P.push([m[1],a[i*16+12],a[i*16+14]])}});
      for(const p of GH.city.lightsPoles){if(p.lampOnly)continue;if(p.sig)for(const s of p.sig)P.push(['signal',s.x,s.z]);else P.push(['signal0',p.x,p.z])}
      for(const [k,x,z] of GH.addons.find(a=>a.id==='dressing').groundPoints())if(k==='lamp')P.push([k,x,z]);
      const out={};for(const [k,x,z] of P){const o=out[k]=out[k]||{n:0,bad:0,eg:[]},[d,e]=inRoad(x,z);o.n++;if(d<.15){o.bad++;if(o.eg.length<6)o.eg.push([+x.toFixed(1),+z.toFixed(1),+d.toFixed(2),e.kind,e.w])}}
      return JSON.stringify(out)})()"""))
    bad = 0
    for k, v in r.items():
        bad += v['bad']; print('PASS' if not v['bad'] else 'FAIL', k, v)
    print('== poles:', 'PASS' if not bad else 'FAIL %d' % bad)
