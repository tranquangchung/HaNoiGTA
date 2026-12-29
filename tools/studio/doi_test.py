# empty belly: stamina sinks on foot AND on a vehicle, HP and speed stay
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.story.debug.complete('ch1m1');__T.steps(120);window.S_=GH.player.state;window.go=(fed,ride,n)=>{if(S_.vehicle&&!ride)GH.player.detachVehicle();if(ride&&!S_.vehicle)GH.player.attachVehicle(GH.vehicleTypes.scooter({x:890,z:-157.5,heading:1.57}));S_.fed=fed;S_.stamina=80;S_.staminaLock=false;S_.health=90;const r={};__T.steps(n);r.st=+S_.stamina.toFixed(1);r.hp=S_.health;r.fed=S_.fed;return r};return 1})()")
    a = await T(g, "go(0,false,600)"); ck('D1 on foot, belly 0: stamina sinks', 35 <= a['st'] <= 45 and a['hp'] == 90, a)
    b = await T(g, "go(0,true,600)"); ck('D2 on a bike, belly 0: sinks the same', 35 <= b['st'] <= 45 and b['hp'] == 90, b)
    c = await T(g, "go(60,true,600)"); ck('D3 on a bike, fed: stamina untouched', c['st'] == 80, c)
    await g.js("window.key=(c,up)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code:c,key:c,bubbles:true}))&&1")
    b = await T(g, "(()=>{let n=0;while(GH.story.busy()&&n++<60){key('Enter');key('Enter',true);__T.steps(20)}return [n,GH.story.busy()]})()"); print('THOAI', b)
    R = {}
    for fed in (60, 0):
        # the mission talk may open late: close whatever is there right before the ride
        await T(g, "(()=>{for(let k=0;k<40;k++){__T.steps(10);if(GH.story.busy()||GH.state.paused||GH.story.debug.info().phase!=='idle'){key('Enter');key('Enter',true)}}return 1})()")
        R[fed] = await T(g, "(()=>{if(S_.vehicle)GH.player.detachVehicle();GH.player.attachVehicle(GH.vehicleTypes.scooter({x:890,z:-157.5,heading:Math.PI/2}));S_.fed=%d;S_.health=90;S_.stamina=%d;key('ArrowUp');let m=0;for(let i=0;i<480;i++){__T.steps(1);const v=S_.vehicle;if(!v)break;v.state.heading=Math.PI/2;m=Math.max(m,v.state.speed*3.6)}key('ArrowUp',true);const f=GH.addons.find(a=>a.id==='fuel');return {kmh:+m.toFixed(1),fed:Math.round(S_.fed),st:S_.stamina,fuel:S_.vehicle&&f.fuelOf(S_.vehicle),busy:!!(GH.story.busy&&GH.story.busy()),x:Math.round(S_.x)}})()" % (fed, 80 if fed else 0))
    ck('D4 starving never slows the bike', R[0]['kmh'] >= 69 and abs(R[0]['kmh'] - R[60]['kmh']) < 1, R)
