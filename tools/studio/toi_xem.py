import sys,os,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};GH.player.state.money=500000;window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};window.DI=(x,z,h,lx,lz)=>{const P=GH.player;if(P.state.vehicle)P.detachVehicle();GH.state.dayT=((h-6+24)%24)/24;P.teleport(x,z,Math.atan2(lx-x,lz-z));if(P.camera){P.camera.yaw=Math.atan2(lx-x,lz-z);P.camera.snap=true}ST(60)};1")
    async def lam(n=4):
        for _ in range(n): await asyncio.sleep(.5); await g.js("ST(6);__render();1")
    w=os.environ['VIEC']
    if w=='roi':
        await g.js("DI(196,-146,19.5,Math.cos(0)*0+150,-120);1"); await lam()
        print('KQ', await g.js("JSON.stringify([GH.player.state.x|0,GH.player.state.z|0,GH.scene.children.length])"))
        o=await g.js("(()=>{let r=null;GH.scene.traverse(q=>{if(!r&&q.name&&/roi|puppet|stage/i.test(q.name)){const v=new GH.THREE.Vector3();q.getWorldPosition(v);r=[q.name,v.x|0,v.z|0]}});return JSON.stringify(r)})()"); print('KQ san khau',o)
        for i,(x,z) in enumerate([(183,-124),(150,-120)]):
            await g.js(f"DI(196,-146,19.5,{x},{z});1"); await lam(3); await g.shot('roi_%d'%i)
    if w=='tau':
        await g.js("window.M=GH.addons.find(a=>a.id==='metro');DI(M.stations[0].ex,M.stations[0].ez,10,0,0);PILOT.tap('KeyO');ST(5);PILOT.tap('KeyE');for(let i=0;i<1200&&M.ride&&M.ride.phase!=='run';i++)__step(1/60);1"); await lam(6)
        print('KQ', await g.js("JSON.stringify([!!M.ride,M.ride&&M.ride.phase])")); await g.shot('tau_0'); await g.js("ST(120);1"); await lam(2); await g.shot('tau_1')
    if w=='lan':
        print('KQ', await g.js("JSON.stringify(Object.keys(GH.lan||{}).concat(GH.addons.filter(a=>/lan|tet|season|le/.test(a.id||'')).map(a=>a.id+':'+Object.keys(a.debug||{}).join())))"))
