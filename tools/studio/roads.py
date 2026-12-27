"""Finds road edges that a scooter cannot ride because a collider sits on them.  python3 tools/studio/play.py tools/studio/roads.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    r = await g.js("""(()=>{const c=GH.city,R=c.roads,N=R.nodes,out=[],rad=0.6;
      const n1=(b,a,k)=>b[a]!==undefined?b[a]:b[k];
      const hit=(x,z,y)=>{for(const b of c.colliders.query(x,z,2)||[]){const x0=n1(b,'x0','minx')??b.minX,x1=n1(b,'x1','maxx')??b.maxX,z0=n1(b,'z0','minz')??b.minZ,z1=n1(b,'z1','maxz')??b.maxZ,y0=n1(b,'y0','miny'),y1=n1(b,'y1','maxy');if(y0!==undefined&&y1!==undefined&&(y1<y+0.05||y0>y+1.7))continue;const dx=x-Math.max(x0,Math.min(x1,x)),dz=z-Math.max(z0,Math.min(z1,z));if(dx*dx+dz*dz<rad*rad)return {x0,x1,z0,z1,y0,y1}}return null};
      for(let i=0;i<R.edges.length;i++){const e=R.edges[i],a=N[e.a],b=N[e.b],L=Math.hypot(b.x-a.x,b.z-a.z);if(L<1)continue;const ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,w=(e.w||5)/2-0.7;
        for(let s=0;s<=L;s+=1){let free=false,first=null;for(let o=-w;o<=w;o+=0.5){const x=a.x+ux*s-uz*o,z=a.z+uz*s+ux*o;const y=c.groundY?c.groundY(x,z)||0:0;const h=hit(x,z,y);if(!h){free=true;break}first=first||h}
          const cx=a.x+ux*s,cz=a.z+uz*s,hc=hit(cx,cz,c.groundY?c.groundY(cx,cz)||0:0);
          if(!free)out.push({e:i,kind:e.kind,w:e.w,at:[+cx.toFixed(0),+cz.toFixed(0)],full:1,box:first});else if(hc)out.push({e:i,kind:e.kind,w:e.w,at:[+cx.toFixed(0),+cz.toFixed(0)],full:0,box:hc})}}
      return JSON.stringify(out)})()""")
    if not r.startswith('['): return print(r)
    o = json.loads(r); seen = {}
    for k in o: seen.setdefault((k['e'], k['full']), []).append(k)
    print('edges fully blocked:', len([1 for k in seen if k[1]]), '| edges with an obstacle on the centre line:', len([1 for k in seen if not k[1]]))
    for (e, f), v in sorted(seen.items(), key=lambda t: -t[0][1])[:40]:
        print('FULL ' if f else 'centre', 'edge', e, v[0]['kind'], 'w', v[0]['w'], 'from', v[0]['at'], 'to', v[-1]['at'], {a: round(b, 1) for a, b in v[0]['box'].items() if b is not None})
