# what the summoned big bike looks like, three sides, with and without rider
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    for ty in os.environ.get('TYPES', 'motor,scooter').split(','):
        r = await T(g, "(()=>{const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();GH.state.dayT=9/24;const v=GH.vehicleTypes['%s']({x:890,z:-157.5,heading:Math.PI/2});window.V_=v;GH.player.attachVehicle(v);__T.steps(90);let t=0;v.group.traverse(o=>{if(o.isMesh&&o.geometry){const g=o.geometry;t+=(g.index?g.index.count:g.attributes.position.count)/3}});return [v.state.x,v.group.position.y,v.state.z,v.state.heading,Math.round(t)]})()" % ty)
        print('XE', ty, r)
        for n, a in (('ngang', 1.57), ('truoc', 0.5), ('sau', 2.7)):
            b = r[3] + a
            await g.js("(()=>{GH.freeCam={p:[%f,%f,%f],l:[%f,%f,%f]};GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');for(let i=0;i<3;i++)__render();return 1})()" % (r[0]+math.sin(b)*3, r[1]+1.3, r[2]+math.cos(b)*3, r[0], r[1]+.8, r[2]))
            await g.shot(ty + '_' + n)
        await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='');GH.hud.visible(true);GH.freeCam=null;return 1})()")
