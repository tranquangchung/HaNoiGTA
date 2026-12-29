# every approach has exactly one signal that faces it, showing that road's colour; pictures from four arms
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, """(()=>{const P=GH.city.lightsPoles.filter(p=>p.sig);const o={j:P.length,heads:0,road:[],wall:[],arms:{}};const E=GH.city.roads.edges,N=GH.city.roads.nodes;
      for(const p of P){o.heads+=p.sig.length;o.arms[p.sig.length]=(o.arms[p.sig.length]||0)+1;for(const q of p.sig){
        const b=GH.city.colliders.query(q.x,q.z,.15).filter(c=>c.maxy>2.5&&c.miny<2&&(c.maxx-c.minx>1||c.maxz-c.minz>1));if(b.length)o.wall.push([Math.round(q.x),Math.round(q.z)]);
        if(Math.hypot(q.x-p.cx,q.z-p.cz)>16)o.road.push([Math.round(q.x),Math.round(q.z)])}}return o})()""")
    print('DEN', r)
    ck('R1 no signal buried in a wall', r and not r['wall'], r['wall'][:12]); ck('R2 all signals stay at their junction', not r['road'], r['road'][:12])
    js = await T(g, "(()=>{const P=GH.city.lightsPoles.filter(p=>p.sig&&p.sig.length===4&&Math.hypot(p.cx-599,p.cz+339)<260);const p=P[0];return [p.cx,p.cz,p.sig.map(q=>q.ry)]})()")
    print('NGATU', js)
    for t, d in (('ngay', 5), ('dem', 15)):
        for k, ry in enumerate(js[2][:4]):
            import math
            ux, uz = math.sin(ry), math.cos(ry); x, z = js[0], js[1]
            await T(g, "(()=>{GH.state.dayT=%d/24;const p=GH.player;if(p.state.vehicle)p.detachVehicle();p.teleport(%f,%f,0);__T.steps(20);return 1})()" % (d, x + ux * 22, z + uz * 22))
            await g.js("(()=>{GH.freeCam={p:[%f,2.6,%f],l:[%f,4.4,%f]};GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');for(let i=0;i<3;i++)__render();return 1})()" % (x + ux * 13 + uz * 1.6, z + uz * 13 - ux * 1.6, x - ux * 8 + uz * 1.6, z - uz * 8 - ux * 1.6))
            await g.shot('%s%d' % (t, k))
