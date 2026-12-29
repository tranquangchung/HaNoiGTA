# ngoixe_test.py: every police bike rider, nail scatterer and dog thief sits ON the saddle (also 2nd, 3rd... bike)
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
M = """(()=>{const V=GH.scene.position.constructor;const f=(g,ch)=>{const s=g.userData.seat;if(!s||!ch)return null;g.updateMatrixWorld(true);
const L=(n)=>{const o=ch.group.getObjectByName(n);return o?g.worldToLocal(o.getWorldPosition(new V())):null};const h=L('Hips'),a=L('HandL'),b=g.userData.bars,k=L('Head');
return {dy:+(h.y-s.y).toFixed(2),dz:+(h.z-s.z).toFixed(2),head:+k.y.toFixed(2),hand:+Math.hypot(a.y-b.y,a.z-b.z).toFixed(2)}};return f})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=9/24;window.S_=GH.player.state;window.SEAT=%s;if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(890,-150,0);__T.steps(30);return 1})()" % M)
    async def cops(tag):
        await T(g, "(()=>{GH.state.paused=false;S_.hp=100;S_.dead=false;const P=GH.police;P.chaseGate=null;P.heatCap=100;if(S_.vehicle)GH.player.detachVehicle();const v=GH.vehicleTypes.scooter({x:890,z:-157.5,heading:1.57});GH.player.attachVehicle(v);GH.pursuit.forceLevel=3;let i=0;for(;i<1800;i++){P.setHeat(3);__T.steps(1);if(P._chasers.filter(c=>c.char&&c.mode!=='out').length>=2&&i>30)break}GH.state.paused=true;return i})()")
        await g.js("new Promise(r=>setTimeout(r,2500))")
        r = await T(g, "(()=>GH.police._chasers.filter(c=>c.char&&c.mode!=='out').map(c=>Object.assign({x:c.x,z:c.z,h:c.heading,sc:+c.group.scale.x.toFixed(2)},SEAT(c.body,c.char))))()")
        print(tag, r); return r
    n = 0
    for t in ('dot1', 'dot2'):
        r = await cops(t); n += len(r)
        ck('%s du nguoi (%d)' % (t, len(r)), len(r) >= 1, r)
        for q in r:
            ck('%s hong tren yen' % t, abs(q.get('dy', 9)) < .12 and abs(q.get('dz', 9)) < .15 and q['head'] < 1.75, q)
            ck('%s tay toi ghi dong' % t, q.get('hand', 9) < .2, q)
        for i, q in enumerate(r[:2]):
            for nm, a in (('ngang', 1.57), ('cheo', .7)):
                b = q['h'] + a; x, z = q['x'], q['z']
                await g.js("(()=>{const c=GH.police._chasers.filter(c=>c.char&&c.mode!=='out')[%d];c.group.scale.setScalar(1);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.freeCam={p:[%f,1.3,%f],l:[%f,.8,%f]};for(let k=0;k<3;k++)__render();return 1})()" % (i, x+math.sin(b)*2.9, z+math.cos(b)*2.9, x, z))
                await g.shot('%s_%d_%s' % (t, i, nm))
        await T(g, "(()=>{GH.state.paused=false;GH.police.setHeat(0);GH.pursuit.forceLevel=0;__T.steps(400);return 1})()")
