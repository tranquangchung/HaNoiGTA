# Grap passenger: rider gets off mid-ride (out of fuel, fuel stop) -> customer climbs back on; no drop without them.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, mount
Q="(()=>{const o=GH.gig.state.order;return o&&{ph:GH.gig.state.phase,st:o.pax,veh:!!GH.player.state.vehicle}})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');__T.steps(60);1"); ck('on the bike', await mount(g))
    st = lambda n: g.js("for(let i=0;i<%d;i++)__step(1/60);1" % n)
    await T(g, "__T.mk('ong')"); await g.js("PILOT.tap('KeyY')")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptA);const v=GH.player.state.vehicle;v.state.speed=0;return 1})()"); await st(420)
    a = await T(g, Q); ck('customer seated', a and a.get('ph')=='toDrop' and a.get('st')=='seat', a)
    await g.js("PILOT.tap('KeyE')"); await st(240)
    b = await T(g, Q); ck('rider off: customer stands beside', b and not b['veh'] and b['st']=='idle', b)
    await g.js("PILOT.tap('KeyE')"); await st(420)
    c = await T(g, Q); ck('rider back on: customer climbs on', c and c['veh'] and c['st']=='seat', c); await g.shot('reboard')
    await g.js("PILOT.tap('KeyE')"); await st(200); await g.js("PILOT.tap('KeyE')"); await st(5)
    m = await T(g, "GH.player.state.money")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()"); await st(120)
    d = await T(g, Q); ck('left behind: no drop, no pay', d and d['ph']=='toDrop' and await T(g,"GH.player.state.money")==m, d)
    await g.js("(()=>{const q=window.__pax().filter(p=>p.name==='Khách'&&!p.gone).pop().grp.position;GH.gig.debug.teleportTo({x:q.x+1,z:q.z+1});return 1})()"); await st(480)
    e = await T(g, Q); ck('picked up again', e and e['st']=='seat', e)
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()"); await st(200)
    ck('delivered and paid', await T(g,"GH.gig.state.phase")!='toDrop' and await T(g,"GH.player.state.money")>m, await T(g,Q))
