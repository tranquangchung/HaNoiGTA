# real top speed of bikes and the car on Long Bien, without and with Shift, by the arrow keys
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{window.S_=GH.player.state;window.key=(c,up)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code:c,key:c,bubbles:true}));return 1})()")
    R = {}
    for ty in ('scooter', 'car', 'motor'):
        for sh in (0, 1):
            r = await T(g, """(()=>{if(S_.vehicle)GH.player.detachVehicle();S_.health=100;const v=GH.vehicleTypes['%s']({x:890,z:-157.5,heading:Math.PI/2});GH.player.attachVehicle(v);
              key('ShiftLeft',!%d);key('ArrowUp');let m=0,t30=0,t60=0,n=0;const hz=60;for(let i=0;i<900;i++){__T.steps(1);const w=S_.vehicle;if(!w)break;w.state.heading=Math.PI/2;const k=w.state.speed*3.6;m=Math.max(m,k);if(!t30&&k>=30)t30=i/hz;if(!t60&&k>=60)t60=i/hz;n=i}
              key('ArrowUp',true);key('ShiftLeft',true);return {max:+m.toFixed(1),t30,t60,n,x:Math.round(S_.x)}})()""" % (ty, sh))
            print('TOCDO', ty, 'shift' if sh else 'thuong', r); R[ty, sh] = r['max']
    ck('V1 car reaches 70 like the bike', R['car', 0] >= 69 and abs(R['car', 0] - R['scooter', 0]) < 1.5, R)
    ck('V2 both reach 80 with Shift, never more', all(78 <= R[t, 1] <= 81 for t in ('scooter', 'car')), R)
    ck('V3 motor reaches 70 no-shift, 80 with Shift', 69 <= R['motor', 0] <= 71 and 78 <= R['motor', 1] <= 81, R)
