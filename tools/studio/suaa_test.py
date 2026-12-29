# checks for the 29/12 review fixes: dock E next to a scooter, two-house order names, advance order without cash, reroute deadline, cancelled passenger walks off
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('A0 mount', await mount(g))
    # 1. player.update with an E press on foot, at a dock, scooter 1.5 m away
    r = await T(g, """(()=>{const G=GH,p=G.player,ps=p.state,d=G.boats.docks[0],v=ps.vehicle;p.detachVehicle();
      p.teleport(d.land.x,d.land.z,0);v.state.x=d.land.x+1.5;v.state.z=d.land.z;v.state.y=0;
      const I=Object.assign({},G.input);let err='';I.enter=0;I.enterTap=0;
      try{p.update(1/60,I,G);I.enter=1;I.enterTap=1;p.update(1/60,I,G);}catch(e){err=String(e)}
      const o={err,near:Math.hypot(ps.x-d.land.x,ps.z-d.land.z),boat:G.boats.riding,on:ps.onFoot};if(ps.onFoot)p.attachVehicle(v);return o})()""")
    ck('A1 E at dock beside scooter: no error, no boat', r and r['err'] == '' and not r['boat'], r)
    # 2. two-house order
    ck('A2a doi order', await T(g, "(()=>{for(let i=0;i<20;i++){if(GH.gig.debug.forceSp('doi'))return true}return false})()"))
    await g.js("GH.gig.accept();1"); s0 = await T(g, "__T.st().order")
    await T(g, "__T.tp(__T.st().order.ptA)"); await g.js("(()=>{__T.steps(30);return 1})()")
    await T(g, "__T.tp(__T.st().order.ptB)"); await g.js("(()=>{__T.steps(30);return 1})()")
    s1 = await T(g, "__T.st().order"); 
    ck('A2b leg 2 names house two', s1 and s1['leg'] == 2 and s1['spotB'] == s0['spotB2'], (s0['spotB'], s0['spotB2'], s1 and (s1['leg'], s1['spotB'])))
    await g.js("GH.gig.cancel();1")
    # 3. advance order, wallet emptied before pickup
    await g.js("GH.player.state.money=500000;1")
    await T(g, "(()=>{for(let i=0;i<20;i++){if(GH.gig.debug.forceSp('ho'))return true}return false})()")
    await g.js("GH.gig.accept();GH.player.state.money=1000;1")
    await T(g, "__T.tp(__T.st().order.ptA)"); await g.js("(()=>{__T.steps(30);return 1})()")
    m = await T(g, "({m:GH.player.state.money,ph:__T.st().phase})")
    ck('A3 no cash: cancelled, money not negative', m and m['m'] == 1000 and m['ph'] == 'idle', m)
    # 4. reroute adds time
    await g.js("GH.player.state.money=500000;1")
    await T(g, "(()=>{for(let i=0;i<20;i++){if(GH.gig.debug.forceSp('doicho'))return true}return false})()")
    await g.js("GH.gig.accept();1"); await T(g, "__T.tp(__T.st().order.ptA)")
    for _ in range(12):
        await g.js("(()=>{__T.steps(30);return 1})()")
        if await T(g, "__T.st().phase") == 'toDrop': break
    a = await T(g, "__T.st().order"); await g.js("GH.gig.debug.halfNow();1"); await g.js("(()=>{__T.steps(10);return 1})()")
    b = await T(g, "__T.st().order")
    ck('A4 reroute gives more time', a and b and b['switched'] and b['par'] > a['par'] + 20, (a and a['par'], b and (b['par'], b['switched'], b['lenD'])))
    n0 = await T(g, "GH.scene.children.length"); await g.js("GH.gig.cancel();1"); n1 = await T(g, "GH.scene.children.length")
    # two pickup/drop marks go, the customer comes back to the scene root
    ck('A5 cancelled passenger stays in the scene and walks off', n1 is not None and n1 == n0 - 1, (n0, n1, a and a['pax']))
