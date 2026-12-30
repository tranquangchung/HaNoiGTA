"""via_he.py: the same Old Quarter corner right after a teleport and after more frames: does the pavement come?"""
import asyncio
async def run(g):
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;1")
    ds = [('pho', 845, -57), ('goc', 868, -46), ('tay', 330, -66)]
    for n, x, z in ds:
        await g.js("GH.player.teleport(%d,%d,0);GH.player.camera.snap=true;ST(165);for(let i=0;i<3;i++)__render();1" % (x, z)); await g.shot(n + '0')
        for k, f in enumerate((6,)):
            await g.js("for(let i=0;i<%d;i++){__step(1/60);__render()};1" % f); await asyncio.sleep(1.5); await g.js("__render();1"); await g.shot(n + str(k + 1))
