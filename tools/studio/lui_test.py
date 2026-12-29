# lui_test.py: a dry tank moves neither forward nor backward; down arrow still brakes; with fuel reverse works
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    for ty in ('scooter', 'motor', 'car'):
        r = await T(g, """(()=>{GH.state.dayT=9/24;const S=GH.player.state,F=GH.addons.find(a=>a.id==='fuel');if(S.vehicle)GH.player.detachVehicle();GH.player.teleport(PX,PZ,0);__T.steps(20);
          const v=GH.vehicleTypes['%s']({x:PX,z:PZ,heading:1.57});GH.player.attachVehicle(v);__T.steps(20);
          const go=(k,fuel,v0)=>{F.setFuel(v,fuel);v.state.speed=0;v.state.vx=0;v.state.vz=0;__T.steps(30);const x=v.state.x,z=v.state.z;if(v0){PILOT.hold('ArrowUp',1);F.setFuel(v,2);__T.steps(120);PILOT.relAll();F.setFuel(v,0)}
            const f=()=>v.state.vx*Math.sin(v.state.heading)+v.state.vz*Math.cos(v.state.heading);const s0=f();PILOT.hold(k,1);__T.steps(v0?90:120);const s1=f();PILOT.relAll();return v0?[+s0.toFixed(2),+s1.toFixed(2)]:+Math.hypot(v.state.x-x,v.state.z-z).toFixed(2)};
          const o={tien:go('ArrowUp',0),lui:go('ArrowDown',0),luiCoXang:go('ArrowDown',2),phanh:go('ArrowDown',0,1),dangLui:(()=>{F.setFuel(v,2);v.state.vx=v.state.vz=0;PILOT.hold('ArrowDown',1);__T.steps(90);F.setFuel(v,0);__T.steps(90);const s=v.state.speed;PILOT.relAll();return +s.toFixed(2)})()};GH.player.detachVehicle();if(v.dispose)v.dispose();return o})()""".replace('PX',os.environ.get('PX','890')).replace('PZ',os.environ.get('PZ','-157.5')) % ty)
        ck(ty + ': het xang khong tien', r['tien'] < .2, r); ck(ty + ': het xang khong lui', r['lui'] < .2, r)
        ck(ty + ': con xang van lui duoc', r['luiCoXang'] > .5, r); ck(ty + ': dang troi bam xuong van phanh, khong lui', r['phanh'][0] > 3 and -.2 < r['phanh'][1] < r['phanh'][0] - 2, r)
        ck(ty + ': dang lui thi can xang -> dung han', r['dangLui'] < .1, r)
